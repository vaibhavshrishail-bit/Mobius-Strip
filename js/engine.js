// Möbius Strip: rules engine. Pure logic, no DOM. The host screen owns one
// state object and applies intents from players; everyone else renders copies.
import { STOPS, N, HALF_N, RULES, REALMS, CARDS, MISTS_POS, OWNABLE, GATES, WORKS, REALM_STOPS, PLAYER_COLORS, SIGILS, RIVAL_NAMES, AWARDS, JINGLES, LEVEL_NAMES, GOALS, OMENS, goalNeed, roundsFor, twinOf, sideOf, cardText, diceFor, speedX, passWords, goalBase } from './data.js?v=fe77e36f';
export { roundsFor };

let NOW = 0;
const ok = (extra) => ({ ok: true, ...extra });
const err = (msg) => ({ ok: false, err: msg });

// ---------- deterministic randomness (seed lives in the state) ----------
function rnd(state) {
  state.seed = (state.seed + 0x6D2B79F5) | 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rint = (state, n) => Math.floor(rnd(state) * n);
function shuffle(state, arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = rint(state, i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

// ---------- state ----------
export function createGame(code, seed) {
  if (seed === undefined) seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) | 0;
  return {
    v: 1, code, phase: 'lobby', length: 'standard', pace: 'steady', jingles: 'every', order: 'shuffled', goals: null, omen: null, pot: 0, maxRounds: 0, round: 0, captain: null, screen: { big: null, calm: null, mute: null, music: null, fx: null, qr: 0 }, closed: 0,
    players: [], owned: {}, turn: null, auction: null, trades: [], debts: [],
    decks: { fate: [], favor: [] }, log: [], fx: [], seq: 0, tradeSeq: 0,
    acks: {}, seed, bank: 0, standings: null, endWhy: null, awards: null, due: 0, speed: 'normal', paused: false, pausedAt: 0, story: null,
  };
}

// What travels to phones: everything except the hidden decks and the seed.
export const PRESETS = [
  { label: 'First game', length: 'sprint', pace: 'steady', jingles: 'first', speed: 'normal' },
  { label: 'Classic', length: 'standard', pace: 'steady', jingles: 'every', speed: 'normal' },
  { label: 'Epic', length: 'saga', pace: 'off', jingles: 'every', speed: 'normal' }
];
export function publicState(state) {
  const { decks, seed, story, ...rest } = state;
  // The round-by-round story only travels once the game is over, when phones draw it.
  return { ...rest, log: state.log.slice(-14), fx: state.fx.slice(-16), story: state.phase === 'ended' ? story : null };
}

export const getP = (state, id) => state.players.find(p => p.id === id);
const nameOf = (state, id) => (id === 'bank' ? 'the bank' : ((getP(state, id) || {}).name || 'someone'));
const alive = (state) => state.players.filter(p => !p.out);

function say(state, text, kind = 'info', p = null) {
  state.log.push({ n: ++state.seq, text, kind, p });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}
function fx(state, o) {
  state.fx.push({ ...o, n: ++state.seq }); // the running number goes last, so no event's own field can take its place
  if (state.fx.length > 40) state.fx.splice(0, state.fx.length - 40);
}

export function cleanName(s) {
  return String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

// ---------- queries used by rules and by every screen ----------
export const mortgageValue = (s) => Math.floor(s.price * RULES.mortgageRate);
// Under Easy Terms a mortgage is lifted for what it paid, with no interest. `state` may be left out where no game is running.
export const unmortgageCost = (s, state) => (state && state.omen === 'terms' ? mortgageValue(s) : Math.ceil(mortgageValue(s) * (1 + RULES.unmortgageFee)));
export const buildCost = (s) => REALMS[s.realm].build;
export const sellValue = (s) => Math.floor(buildCost(s) * RULES.sellBack);
export const stopsOf = (state, pid) => OWNABLE.filter(id => state.owned[id] && state.owned[id].o === pid);
export const ownsRealm = (state, pid, realm) => REALM_STOPS[realm].every(id => state.owned[id] && state.owned[id].o === pid);
export const hasRealm = (state, pid) => Object.keys(REALM_STOPS).some(r => ownsRealm(state, pid, r));
export const totalDebt = (state, pid) => state.debts.reduce((a, d) => a + (d.from === pid ? d.amt : 0), 0);
export const hasDebt = (state, pid) => state.debts.some(d => d.from === pid);
const diceSum = (t) => (t && t.dice ? t.dice.reduce((a, b) => a + b, 0) : 0);
// Two dice a turn, or three in a Sprint. An average roll is seven, or ten and a half.
export const diceCount = (state) => diceFor(state.length);
const usualRoll = (state) => Math.round(3.5 * diceCount(state));
const spoken = (d) => d.slice(0, -1).join(', ') + ' and ' + d[d.length - 1];

// A mortgaged stop charges nothing. Under Easy Terms it still collects half of what it would unmortgaged.
export const tollFree = (state, id) => { const o = state.owned[id]; return !!(o && o.m) && !omenIs(state, 'terms'); };
export function rentFor(state, id, dice) {
  const o = state.owned[id];
  if (!o) return 0;
  if (!o.m) return openRent(state, id, dice);
  return omenIs(state, 'terms') ? Math.ceil(openRent(state, id, dice) / 2) : 0;
}
// The toll of a held stop, leaving aside whether it is mortgaged.
function openRent(state, id, dice) {
  const s = STOPS[id], o = state.owned[id];
  if (s.type === 'hold') {
    if (o.lv > 0) return s.rent[o.lv];
    return ownsRealm(state, o.o, s.realm) ? s.rent[0] * 2 : s.rent[0];
  }
  if (s.type === 'gate') return RULES.gateRent[GATES.filter(g => state.owned[g] && state.owned[g].o === o.o).length - 1];
  if (s.type === 'works') return (dice || usualRoll(state)) * RULES.worksMult[WORKS.filter(w => state.owned[w] && state.owned[w].o === o.o).length - 1];
  return 0;
}

export function netWorth(state, pid) {
  const p = getP(state, pid); if (!p) return 0;
  let w = p.cash;
  for (const id of stopsOf(state, pid)) {
    const s = STOPS[id], o = state.owned[id];
    w += o.m ? mortgageValue(s) : s.price;
    if (s.type === 'hold') w += o.lv * buildCost(s);
  }
  return w - totalDebt(state, pid);
}
export function liquidationValue(state, pid) {
  const p = getP(state, pid); if (!p) return 0;
  let w = p.cash;
  for (const id of stopsOf(state, pid)) {
    const s = STOPS[id], o = state.owned[id];
    if (!o.m) w += mortgageValue(s);
    if (s.type === 'hold') w += o.lv * sellValue(s);
  }
  return w;
}

// ---------- rules that keep the table close ----------
// The twin shield: hold a stop, unmortgaged, and you pay half toll on the stop directly above or beneath it.
export function shielded(state, pid, id) { const o = state.owned[twinOf(id)]; return !!(o && o.o === pid && !o.m); }
// A Toll Ceiling card caps what the stops of one house may charge, to the end of a set round.
export const capOn = (state, owner) => (state.cap && state.cap.p === owner && state.round <= state.cap.until ? state.cap.max : 0);
export function tollNow(state, id, roll) { const full = rentFor(state, id, roll), o = state.owned[id], lid = o ? capOn(state, o.o) : 0; return lid ? Math.min(full, lid) : full; }
export function tollFor(state, pid, id, roll) {
  const full = tollNow(state, id, roll);
  if (!shielded(state, pid, id)) return full;
  return omenIs(state, 'twins') ? 0 : Math.ceil(full * RULES.shield);
}
// Quote without consuming a pass. The order matters when more than one exemption applies.
export function landingQuote(state, pid, id, roll) {
  const o = state.owned[id];
  if (!o || o.o === pid || tollFree(state, id)) return { amount: 0, reason: 'free' };
  if (omenIs(state, 'fog') && getP(state, o.o).inMists) return { amount: 0, reason: 'fog' };
  const toll = tollFor(state, pid, id, roll);
  if (toll === 0) return { amount: 0, reason: 'twinfree' };
  if (passesOn(state, pid, o.o) > 0) return { amount: 0, reason: 'passage', saved: toll };
  return { amount: toll, reason: shielded(state, pid, id) ? 'half' : 'toll' };
}
// In a few words, why a stop's toll is what it is. Shown wherever a toll is charged or quoted.
export function tollWhy(state, id, roll) {
  const o = state.owned[id]; if (!o) return '';
  const why = openWhy(state, id, roll);
  return o.m && omenIs(state, 'terms') ? `${why}; mortgaged, so half under ${OMENS.terms.name}` : why;
}
function openWhy(state, id, roll) {
  const s = STOPS[id], o = state.owned[id];
  if (s.type === 'gate') { const n = GATES.filter(g => state.owned[g] && state.owned[g].o === o.o).length; return `${n} ${n === 1 ? 'Waygate' : 'Waygates'} held`; }
  if (s.type === 'works') { const n = WORKS.filter(g => state.owned[g] && state.owned[g].o === o.o).length; return `${RULES.worksMult[n - 1]} x the roll${roll ? ' of ' + roll : ''}`; }
  if (o.lv > 0) return LEVEL_NAMES[o.lv].toLowerCase();
  return ownsRealm(state, o.o, s.realm) ? 'whole realm, so doubled' : 'no buildings';
}
// A levy takes a share of everything the house is worth, so the richest house pays the most.
export function levyFor(state, pid, id) { const s = STOPS[id]; return Math.max(s.min, Math.round(netWorth(state, pid) * s.rate / 5) * 5); }
// Extra stipend for the houses at the bottom of the table. Ranked by how many houses are worth strictly more.
export function underdogBonus(state, pid) {
  const live = state.players.filter(q => !q.out), mine = netWorth(state, pid);
  const richer = live.filter(q => q.id !== pid && netWorth(state, q.id) > mine).length;
  if (live.length < 3 || richer < Math.ceil(live.length / 2)) return 0;
  return richer === live.length - 1 ? RULES.underdog.last : RULES.underdog.low;
}

// Timing: when may this player improve, and when may they liquidate?
export function mayBuild(state, pid) {
  const t = state.turn;
  return state.phase === 'playing' && !!t && t.p === pid && (t.stage === 'roll' || t.stage === 'done') && !state.auction && state.debts.length === 0;
}
export function mayLiquidate(state, pid) {
  const t = state.turn;
  if (state.phase !== 'playing' || !t || state.auction) return false;
  if (hasDebt(state, pid)) return true;
  return t.p === pid && (t.stage === 'roll' || t.stage === 'done' || t.stage === 'buy');
}
// Each returns null when allowed, or the reason it is not.
export function whyNotBuild(state, pid, id) {
  const s = STOPS[id], o = state.owned[id];
  if (!s || s.type !== 'hold' || !o || o.o !== pid) return 'Not your holding.';
  if (!ownsRealm(state, pid, s.realm)) return 'Own the whole realm first.';
  const set = REALM_STOPS[s.realm].map(x => state.owned[x]);
  if (set.some(x => x.m)) return 'Lift the mortgages in this realm first.';
  if (o.lv >= RULES.maxLevel) return 'Already a citadel.';
  if (o.lv > Math.min(...set.map(x => x.lv))) return 'Build evenly across the realm.';
  if (getP(state, pid).cash < buildCost(s)) return 'Not enough coins.';
  return null;
}
export function whyNotSell(state, pid, id) {
  const s = STOPS[id], o = state.owned[id];
  if (!s || s.type !== 'hold' || !o || o.o !== pid) return 'Not your holding.';
  if (o.lv <= 0) return 'Nothing built here.';
  const set = REALM_STOPS[s.realm].map(x => state.owned[x]);
  if (o.lv < Math.max(...set.map(x => (x && x.o === pid ? x.lv : 0)))) return 'Sell evenly across the realm.';
  return null;
}
export function whyNotMortgage(state, pid, id) {
  const s = STOPS[id], o = state.owned[id];
  if (!s || !o || o.o !== pid) return 'Not your holding.';
  if (o.m) return 'Already mortgaged.';
  if (s.type === 'hold' && REALM_STOPS[s.realm].some(x => state.owned[x] && state.owned[x].lv > 0)) return 'Sell the buildings in this realm first.';
  return null;
}
export function whyNotUnmortgage(state, pid, id) {
  const s = STOPS[id], o = state.owned[id];
  if (!s || !o || o.o !== pid) return 'Not your holding.';
  if (!o.m) return 'Not mortgaged.';
  if (getP(state, pid).cash < unmortgageCost(s, state)) return 'Not enough coins.';
  return null;
}

// Who is the table waiting for right now?
// One rule for the controller, host, rival houses and the hammer.
export function bidStatus(state, pid) {
  const a = state.auction, p = getP(state, pid);
  if (!a || !p || p.out) return 'closed';
  if (a.high === pid) return 'leading';
  if (a.passed.includes(pid)) return 'passed';
  if (hasDebt(state, pid)) return 'debt';
  if (omenIs(state, 'onebid') && (a.bidders || []).includes(pid)) return 'spent';
  return p.cash < minimumBid(a) ? 'short' : 'ready';
}
export function minimumBid(a) { return a.high ? a.bid + RULES.bidStep : RULES.minBid; }

export function waitingOn(state) {
  if (state.phase !== 'playing' || !state.turn) return [];
  if (state.auction) return alive(state).filter(p => bidStatus(state, p.id) === 'ready').map(p => p.id);
  if (state.debts.length) return [...new Set(state.debts.map(d => d.from))];
  return [state.turn.p];
}

// ---------- the story of the game ----------
// What every house was worth at the end of each round, in seat order, and a few turning points.
// The ending screens draw a chart from this.
function snapshot(state, r) {
  const st = state.story; if (!st) return;
  const w = state.players.map(p => netWorth(state, p.id));
  if (st.hist.length && st.hist[st.hist.length - 1].r === r) st.hist[st.hist.length - 1].w = w; else st.hist.push({ r, w });
}
function noteRealm(state, pid) {
  const st = state.story; if (!st || st.realm) return;
  const realm = Object.keys(REALM_STOPS).find(k => ownsRealm(state, pid, k));
  if (realm) st.realm = { r: state.round, p: pid, realm };
}

// ---------- public goals and the omen ----------
const SIDE_GATES = { above: GATES.filter(g => g < HALF_N), below: GATES.filter(g => g >= HALF_N) };
const bump = (p, key, by = 1) => { if (p && p.st) p.st[key] = (p.st[key] || 0) + by; };
export const omenIs = (state, id) => state.omen === id;
// What a guide out of the Mist costs.
export const bailCost = () => RULES.bail;
// The Waygates a house may step through to from where it stands: on most nights the others it holds, and under
// Open Gates every other one.
export const gateChoices = (state, pid) => { const p = getP(state, pid); return GATES.filter(g => g !== p.pos && (state.turn && state.turn.open ? true : !!state.owned[g] && state.owned[g].o === pid)); };
// Does one other house hold every other stop of this stop's realm? Then whoever holds this one is all that stands
// between that house and a whole realm.
export function neededBy(state, id, pid) {
  const s = STOPS[id]; if (s.type !== 'hold') return null;
  const rest = REALM_STOPS[s.realm].filter(x => x !== id).map(x => state.owned[x] && state.owned[x].o);
  return rest.length && rest[0] && rest[0] !== pid && rest.every(o => o === rest[0]) ? rest[0] : null;
}
// How far a house has got with a goal: n of what it takes. g is an entry of state.goals.
export function goalAt(state, pid, g) {
  const p = getP(state, pid), st = (p && p.st) || {}, mine = p ? stopsOf(state, pid) : [], held = (id) => !!state.owned[id] && state.owned[id].o === pid;
  const realms = {}; for (const id of mine) if (STOPS[id].realm) realms[STOPS[id].realm] = (realms[STOPS[id].realm] || 0) + 1;
  let note = '';
  const n = (() => {
    switch (g.id) {
      case 'twins2': return mine.filter(id => id < HALF_N && held(twinOf(id))).length;
      case 'seeds': if (Object.values(realms).some(c => c > 1)) { note = 'You hold two in one realm'; return 0; } return Object.keys(realms).length;
      case 'keystone': return mine.some(id => REALM_STOPS[STOPS[id].realm] && REALM_STOPS[STOPS[id].realm].length === 3 && realms[STOPS[id].realm] === 1 && neededBy(state, id, pid)) ? 1 : 0;
      case 'ward': return mine.filter(id => { const t = state.owned[twinOf(id)]; return t && t.o !== pid && t.lv > 0; }).length;
      case 'walk': return st.walked || 0;
      case 'pass': return state.players.filter(q => q.id !== pid && !q.out && passesOn(state, pid, q.id) > 0 && (st.passDeal || {})[q.id]).length; // a goal of an earlier build, kept so a table saved then still reads
      case 'long': return st.back || 0;
      case 'spoiler': return st.spoil || 0;
      case 'flip': return st.flip || 0;
      case 'lean': return st.lean || 0;
      case 'march': return st.march || 0;
      default: return 0;
    }
  })();
  return { n: Math.min(n, g.of), of: g.of, raw: n, ...(note ? { note } : {}) };
}
// The one house worth more than every other, or null while two share the lead.
export function richest(state) { const w = alive(state).map(q => [netWorth(state, q.id), q.id]).sort((x, y) => y[0] - x[0]); return w.length > 1 && w[0][0] > w[1][0] ? w[0][1] : null; }
// The same question with its working shown: who is worth most at this moment, by how much, and who is next. Worth is
// coins, plus every stop at its price (half if mortgaged), plus buildings at what they cost, less any debt. If two
// houses are level at the top there is no richest house. Cards read this at the moment they are turned over, and what
// they do stays with the house named then, whoever is richest later.
export function richestNow(state) {
  const w = alive(state).map(q => ({ id: q.id, worth: netWorth(state, q.id) })).sort((x, y) => y.worth - x.worth);
  if (w.length < 2) return { id: null, level: [] };
  if (w[0].worth === w[1].worth) return { id: null, worth: w[0].worth, level: w.filter(x => x.worth === w[0].worth).map(x => x.id) };
  return { id: w[0].id, worth: w[0].worth, next: w[1].id, nextWorth: w[1].worth, level: [] };
}
// The houses this one is at truce with: each has free passage left on the other's stops.
export const passesOn = (state, pid, grantor) => { const p = getP(state, pid); return (p && p.pass && p.pass[grantor]) || 0; };
export const truceWith = (state, pid) => state.players.filter(q => q.id !== pid && !q.out && passesOn(state, pid, q.id) > 0 && passesOn(state, q.id, pid) > 0).map(q => q.id);
// A goal is a race: the first house to reach it takes the whole prize. A house that reaches it later still takes
// half, once, so a house that is behind has something to play for. A house may win as many of the three as it can.
// The houses that have won a goal, first to last. A table saved by an earlier build wrote this another way.
export const wonList = (g) => (g && (g.won || [g.by, g.second].filter(Boolean))) || [];
export const wonGoal = (g, pid) => wonList(g).includes(pid);
export const goalsWon = (state, pid) => (state.goals || []).filter(g => wonGoal(g, pid)).length;
// What a goal would pay this house now: the whole prize to the first house to reach it, and half to each house
// that reaches it later.
// Under Rich Pickings every prize is half as much again.
// The goals are the other way to play, so a house that has built is out of the running for them until it has no
// buildings again. RULES.goalBar can widen that to any house holding a whole realm, or switch it off.
export const barred = (state, pid) => (RULES.goalBar === 'realm' ? Object.keys(REALM_STOPS).some(k => ownsRealm(state, pid, k)) : RULES.goalBar === 'built' ? stopsOf(state, pid).some(id => state.owned[id].lv > 0) : false);
export function goalPrize(state, g, pid) {
  const d = GOALS[g.id]; if (!d || wonGoal(g, pid) || barred(state, pid)) return 0;
  const base = goalBase(g.id, state.length) * (omenIs(state, 'rich') ? OMENS.rich.share : 1), first = !wonList(g).length;
  return Math.round(base * (first ? 1 : RULES.goalLater) / 5) * 5;
}
// After every move: has a house reached a goal it has not won yet? If several have, the one that met it earliest
// is paid first; houses that came to it in the same moment go by whose move it was, then whose turn it is, then the
// order of play. Under The Tithe Pot the next house to reach any goal takes the pot with it.
// The goals open part-way through the game, so the prizes land once there is a table to upset: at half-time, or
// in a Saga, which has no set length, at a fixed round.
export const goalsOpenAt = (state) => (!RULES.goalFrom ? 1 : state.maxRounds ? Math.floor(state.maxRounds * RULES.goalFrom) + 1 : RULES.goalSagaRound);
export const goalsOpen = (state) => state.round >= goalsOpenAt(state);
// Until the goals open, the game notes when each house came to meet each goal, and forgets it if the house stops
// meeting it. A goal that several houses already meet when the goals open pays them in that order, so the first
// to reach it is the first in time, not the first in the order of play.
function markGoals(state) {
  const tick = (state.goalTick = (state.goalTick || 0) + 1); // one count for every look, so "earlier" never depends on what else was logged
  for (const g of state.goals) {
    const met = g.met || (g.met = {});
    for (const p of state.players) {
      const a = p.out ? null : goalAt(state, p.id, g);
      if (a && a.of > 0 && a.n >= a.of) { if (!met[p.id]) met[p.id] = tick; } else if (met[p.id]) delete met[p.id];
    }
  }
}
// The house that met a goal first and can still win it, while the goals are not yet open.
export function goalAhead(state, g) {
  const met = (g && g.met) || {};
  return Object.keys(met).filter(id => { const p = getP(state, id); return p && !p.out && !barred(state, id); }).sort((a, b) => met[a] - met[b]);
}
function checkGoals(state, actor) {
  if (!state.goals || !state.turn) return;
  if (!state.goalsOpened) markGoals(state);
  if (!goalsOpen(state)) return;
  const opening = state.goalsOpened ? null : [];
  if (opening) { state.goalsOpened = state.round; say(state, 'The goals are open. The first player to reach one takes the prize, later players half.', 'warn'); }
  const ps = state.players, at = Math.max(0, ps.findIndex(p => p.id === state.turn.p));
  const turnOrder = [getP(state, actor), ps[at], ...ps.slice(at + 1), ...ps.slice(0, at)].filter((p, i, a) => p && !p.out && a.indexOf(p) === i);
  for (const g of state.goals) {
    // Earliest to meet it first. Houses that came to it in the same moment keep the order of play.
    const met = g.met || {}, when = (p) => met[p.id] || Infinity, order = turnOrder.map((p, i) => [p, i]).sort((a, b) => (when(a[0]) - when(b[0])) || (a[1] - b[1])).map(x => x[0]);
    for (const w of order) {
      if (wonGoal(g, w.id)) continue;
      const prize = goalPrize(state, g, w.id); if (prize <= 0) continue;
      const a = goalAt(state, w.id, g); if (!(a.of > 0 && a.n >= a.of)) continue;
      const d = GOALS[g.id], first = !wonList(g).length;
      g.won = [...wonList(g), w.id]; if (first) { g.by = w.id; g.r = state.round; }
      bump(w, 'goals');
      const pot = omenIs(state, 'pot') && state.pot > 0 ? state.pot : 0; if (pot) state.pot = 0;
      say(state, `${w.name} ${first ? 'is the first to reach' : 'also reaches'} the goal ${d.name} and takes ${prize} from the bank${pot ? `, and ${OMENS.pot.name} with it: ${pot} more` : ''}.`, 'good', w.id);
      // The coins set off first, so they are in the air while the big screen shows the card.
      gain(state, w, prize + pot, 'goal', null, !!opening);
      const award = { k: 'goal', p: w.id, g: g.id, amt: prize + pot, nth: g.won.length, ...(pot ? { pot } : {}) };
      if (opening) opening.push(award);
      else fx(state, award);
      for (const q of state.players) if (q.id !== w.id) memo(state, q, `${w.name} reached the goal ${d.name}`);
      if (state.debts.length) settle(state);
    }
  }
  // Keep all winners in a single event, including when 8 houses qualify for 3 goals.
  if (opening) fx(state, { k: 'goalsopen', awards: opening });
}
// The draw has its own dice, started from the game's seed, so adding it changed nothing about how any game plays out.
function sideDice(seed) { let a = (seed ^ 0x5bd1e995) | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// One goal from each group and one omen. Across the games of one evening nothing comes up twice until all of its
// kind have been used.
function drawNight(state) {
  const r = sideDice(state.seed), seen = state.seen || (state.seen = { goals: [], omens: [] }), n = state.players.length;
  const pick = (ids, used) => { let pool = ids.filter(id => !used.includes(id)); if (!pool.length) { for (const id of ids) { const i = used.indexOf(id); if (i >= 0) used.splice(i, 1); } pool = ids; } const id = pool[Math.floor(r() * pool.length)]; used.push(id); return id; };
  const fits = (x) => !(x.not || []).includes(state.length);
  state.goals = [...new Set(Object.values(GOALS).map(g => g.group))].map(grp => { const id = pick(Object.keys(GOALS).filter(k => GOALS[k].group === grp && fits(GOALS[k])), seen.goals); return { id, of: goalNeed(id, state.length, n), by: null, r: 0 }; });
  state.omen = pick(Object.keys(OMENS).filter(k => fits(OMENS[k])), seen.omens);
  state.pot = 0; state.goalsOpened = 0; state.goalTick = 0; state.cap = null;
}

// ---------- since your last turn ----------
// At a table of eight a house waits a long time between turns. Each house keeps a short account of what
// reached it while it was someone else's turn: money in, money out, and a few lines for anything bigger.
// When its turn comes round the account becomes its recap (shown on its phone) and a new one starts.
const awayFrom = (state, p) => !!p && !p.out && !(state.turn && state.turn.p === p.id);
function tally(state, p, key, amt, toll) {
  if (!awayFrom(state, p) || !(amt > 0)) return;
  const a = p.since || (p.since = { in: 0, out: 0, tolls: 0, notes: [] });
  a[key] += amt; if (toll) a.tolls++;
}
function memo(state, p, text) {
  if (!awayFrom(state, p)) return;
  const a = p.since || (p.since = { in: 0, out: 0, tolls: 0, notes: [] });
  a.notes.push(text); if (a.notes.length > 4) a.notes.shift();
}
// A house that has just taken these stops may now hold a whole realm. That is the biggest swing in the game
// (its tolls double and building opens), so the table is told as an event of its own.
function crown(state, pid, ids) {
  const p = getP(state, pid); if (!p) return;
  for (const key of [...new Set(ids.map(id => STOPS[id].realm).filter(Boolean))]) {
    if (!ownsRealm(state, pid, key)) continue;
    say(state, `${p.name} now holds all of ${REALMS[key].name}. Tolls there are doubled.`, 'good', pid);
    fx(state, { k: 'realm', p: pid, realm: key });
    for (const q of state.players) if (q.id !== pid) memo(state, q, `${p.name} completed ${REALMS[key].name}`);
  }
}

// ---------- money ----------
function gain(state, p, amt, why, more, grouped = false) {
  if (amt <= 0) return;
  p.cash += amt; state.bank -= amt;
  tally(state, p, 'in', amt);
  if (!grouped) fx(state, { k: 'cash', p: p.id, amt, why, ...more });
}
function transfer(state, p, to, amt, why) {
  p.cash -= amt;
  const q = to === 'bank' ? null : getP(state, to);
  if (q && !q.out) q.cash += amt; else state.bank += amt;
  tally(state, p, 'out', amt); if (q && !q.out) tally(state, q, 'in', amt, why === 'toll');
  fx(state, { k: 'pay', from: p.id, to: q && !q.out ? q.id : 'bank', amt, why });
}
function charge(state, p, to, amt, why) {
  if (amt <= 0) return true;
  if (p.cash >= amt && !hasDebt(state, p.id)) { transfer(state, p, to, amt, why); return true; }
  state.debts.push({ from: p.id, to, amt, why });
  say(state, `${p.name} owes ${amt} to ${nameOf(state, to)} and must raise funds.`, 'warn', p.id);
  fx(state, { k: 'debt', p: p.id, amt });
  return false;
}
function settle(state) {
  for (let i = 0; i < state.debts.length;) {
    const d = state.debts[i], p = getP(state, d.from);
    if (p && !p.out && p.cash >= d.amt) {
      transfer(state, p, d.to, d.amt, d.why);
      say(state, `${p.name} pays ${d.amt} to ${nameOf(state, d.to)}.`, 'info', p.id);
      state.debts.splice(i, 1);
    } else i++;
  }
  if (!state.debts.length && state.turn && state.turn.stage === 'debt') proceed(state);
}

// ---------- movement ----------
// In a Saga the stipend fades after round 20, so the game always finds an ending.
export function stipendNow(state) {
  if (state.length !== 'saga' || state.round <= RULES.fadeFrom) return RULES.stipend;
  return Math.max(0, RULES.stipend - RULES.fadeStep * (state.round - RULES.fadeFrom));
}
function advance(state, p, steps) {
  const from = p.pos, lap = from + steps >= N;
  p.pos = (from + steps) % N; if (p.st) p.st.steps += steps;
  fx(state, { k: 'move', p: p.id, from, to: p.pos, steps });
  if (from < HALF_N && from + steps >= HALF_N && !lap) say(state, `${p.name} takes the Twist down into the Below.`, 'info', p.id);
  if (lap) {
    const base = stipendNow(state), bonus = underdogBonus(state, p.id), extra = Math.round(bonus * base / RULES.stipend / 5) * 5;
    if (p.st) p.st.laps++;
    if (base > 0) {
      gain(state, p, base + extra, 'stipend', { extra, small: bonus === RULES.underdog.last, ...(p.st && p.st.laps > 1 ? { again: true } : {}) }); // again: not this house's first homecoming, so the screens need not explain it
      say(state, `${p.name} takes the Twist back up to the Above and collects ${base}${extra ? `, plus ${extra} as ${bonus === RULES.underdog.last ? 'the player worth the least' : 'a player in the bottom half'}` : ''}.`, 'good', p.id);
    } else say(state, `${p.name} takes the Twist back up to the Above. The Firstlight Stipend has run dry.`, 'info', p.id);
  }
}
function gotoForward(state, p, pos) { advance(state, p, ((pos - p.pos + N) % N) || N); }
function jump(state, p, pos) {
  const from = p.pos; p.pos = pos;
  fx(state, { k: 'move', p: p.id, from, to: pos, jump: true });
}
function toMists(state, p, why = 'card') {
  if (p.st) p.st.mists++;
  jump(state, p, MISTS_POS);
  p.inMists = true; p.mistTurns = 0;
  if (state.turn && state.turn.p === p.id) { state.turn.again = false; state.turn.doubles = 0; }
  say(state, `${p.name} is lost in the Mist.`, 'warn', p.id);
  fx(state, { k: 'mists', p: p.id, why });
}

// ---------- turn flow ----------
function newTurn(state, pid, nr = false) {
  const up = getP(state, pid); state.shake = null;
  if (up) { const a = up.since; up.recap = a && (a.in || a.out || a.notes.length) ? a : null; up.since = null; }
  state.turn = { p: pid, stage: 'roll', dice: null, doubles: 0, again: false, rolls: 0, offer: null };
  fx(state, { k: 'turn', p: pid, r: state.round, last: !!state.maxRounds && state.round === state.maxRounds, ...(nr ? { nr: true } : {}) });
}
function proceed(state) {
  const t = state.turn;
  if (!t || state.phase !== 'playing') return;
  if (state.debts.length) { t.stage = 'debt'; return; }
  const p = getP(state, t.p);
  if (p.out) return nextTurn(state);
  if (t.again && !p.inMists) { t.again = false; t.stage = 'roll'; return; }
  t.stage = 'done';
}
function nextTurn(state) {
  const ps = state.players, cur = ps.findIndex(p => p.id === state.turn.p); state.turnsDone = (state.turnsDone || 0) + 1;
  if (alive(state).length <= 1) return endGame(state, 'last');
  let idx = cur, wrapped = false;
  for (let k = 1; k <= ps.length; k++) {
    idx = (cur + k) % ps.length;
    if (cur + k >= ps.length) wrapped = true;
    if (!ps[idx].out) break;
  }
  if (wrapped) {
    snapshot(state, state.round);
    state.round++;
    if (state.maxRounds && state.round > state.maxRounds) { state.round = state.maxRounds; return endGame(state, 'rounds'); }
    if (state.maxRounds && state.round === state.maxRounds) say(state, 'Final round.', 'warn');
    if (state.length === 'saga' && state.round === RULES.fadeFrom + 1) say(state, 'Dusk falls on the Strip. The Firstlight Stipend shrinks every round from here.', 'warn');
  }
  newTurn(state, ps[idx].id, wrapped);
}
// What a house has to show for an award of kind k.
function awardValue(state, k, q) { return k === 'cash' ? q.cash : k === 'stops' ? stopsOf(state, q.id).length : k === 'falls' ? (q.falls || 0) : (q.st && q.st[k]) || 0; }
// For each kind of award, the house that clearly leads it right now. A tie leaves that kind with nobody.
export function awardLeads(state) {
  const live = state.players.filter(q => !q.out), lead = {};
  for (const k of Object.keys(AWARDS)) {
    const vals = live.map(q => ({ id: q.id, n: awardValue(state, k, q) })).sort((a, b) => b.n - a.n);
    if (vals.length && vals[0].n > 0 && (vals.length < 2 || vals[0].n > vals[1].n)) lead[k] = vals[0];
  }
  return lead;
}
// The award race shown between rounds: one award and the house in front for it. A different award each round,
// taken first from the houses furthest behind, so the table hears about more than the leader. The two awards
// that are only settled at the end (stops held, coins in hand) are left out.
export function awardRace(state) {
  if (state.phase !== 'playing') return null;
  const lead = awardLeads(state), worth = Object.fromEntries(state.players.map(p => [p.id, netWorth(state, p.id)]));
  const runs = Object.keys(AWARDS).filter(k => k !== 'cash' && k !== 'stops' && lead[k]).map(k => ({ k, id: lead[k].id, n: lead[k].n }));
  if (!runs.length) return null;
  runs.sort((x, y) => worth[x.id] - worth[y.id]);
  return runs[Math.max(0, state.round - 2) % runs.length]; // the first time it is shown is at the start of round 2
}
// How long the rest of the game should take at the pace this table is actually playing. Before a round has been
// played it leans on the usual figure for the chosen speed; after that the table's own turns count for more and more.
export function timeLeft(state, now = Date.now()) {
  const t = state.turn; if (state.phase !== 'playing' || !state.maxRounds || !t) return null;
  const ps = state.players, n = alive(state).length, cur = ps.findIndex(p => p.id === t.p); if (!n || cur < 0) return null;
  const turns = 0.5 + ps.slice(cur + 1).filter(p => !p.out).length + Math.max(0, state.maxRounds - state.round) * n;
  const usual = (RULES.secondsPerTurn + (speedX(state) - 1) * 10) * 1000, done = state.turnsDone || 0;
  const spent = state.startedAt ? Math.max(0, (state.paused ? (state.pausedAt || now) : now) - state.startedAt - (state.pausedMs || 0)) : 0;
  // The usual pace stands in for one round's worth of turns, so the first minutes do not swing the figure about.
  // Capped at four times the usual pace: a table left closed for an hour and picked up again is not a table of slow players.
  const each = state.startedAt ? Math.min(usual * 4, (usual * (n + 0.5) + spent) / (n + done + 0.5)) : usual;
  return { ms: Math.round(each * turns), turns, each: Math.round(each) };
}
function endGame(state, why) {
  checkGoals(state, state.turn && state.turn.p);
  state.phase = 'ended'; state.endWhy = why;
  state.auction = null; state.debts = []; state.trades = [];
  state.standings = state.players
    .map(p => ({ id: p.id, out: !!p.out, outAt: p.outAt || 0, worth: p.out ? 0 : netWorth(state, p.id) }))
    .sort((a, b) => (a.out - b.out) || (a.out ? b.outAt - a.outAt : b.worth - a.worth));
  const w = getP(state, state.standings[0].id);
  if (state.story) {
    snapshot(state, state.round);
    // The round after which the winner led to the end.
    const h = state.story.hist, wi = state.players.findIndex(p => p.id === w.id); let i = h.length - 1;
    while (i > 0 && h[i - 1].w[wi] >= Math.max(...h[i - 1].w)) i--;
    state.story.lead = i > 1 && i < h.length ? { r: h[i].r, p: w.id } : null;
  }
  // Awards, one a house and no award twice. First each kind goes to the house that clearly leads it, handed out
  // from the bottom of the standings up, so the houses that did not win are served first. Then every house still
  // without one takes the award it has the best claim to among those left: the kind where it stands highest at the
  // table and has something to show for it. A tie for the lead is settled then, for the house lower in the standings.
  const live = state.players.filter(q => !q.out), kinds = Object.keys(AWARDS), val = (k, q) => awardValue(state, k, q), lead = awardLeads(state);
  const given = new Set(), won = {}, upward = [...state.standings].reverse().filter(r => !r.out);
  for (const r of upward) {
    const k = kinds.find(x => lead[x] && lead[x].id === r.id && !given.has(x));
    if (k) { given.add(k); won[r.id] = { k, id: r.id, n: lead[k].n }; }
  }
  // The rest are matched so that nobody is left out: a house takes its best claim, and if another house already holds
  // it, that house moves to its next best when it has one. Taking them one at a time could leave a house with nothing
  // although an award for it was there.
  const claims = (q) => kinds.filter(k => !given.has(k) && val(k, q) > 0).map(k => ({ k, rank: live.filter(o => val(k, o) > val(k, q)).length })).sort((a, b) => a.rank - b.rank).map(x => x.k);
  const holder = {}, place = (q, seen) => { for (const k of claims(q)) { if (seen.has(k)) continue; seen.add(k); if (!holder[k] || place(getP(state, holder[k]), seen)) { holder[k] = q.id; return true; } } return false; };
  for (const r of upward) if (!won[r.id]) place(getP(state, r.id), new Set());
  for (const [k, id] of Object.entries(holder)) won[id] = { k, id, n: val(k, getP(state, id)) };
  state.awards = upward.map(r => won[r.id]).filter(Boolean);
  // The big screen reads the awards out one at a time before it shows the result. Until it has, or somebody skips
  // it, the result is not revealed and the phones wait.
  state.revealed = !state.awards.length; state.endedAt = NOW;
  // Tonight's scoreboard: wins and awards, carried from game to game for as long as this table lasts.
  const night = state.night || (state.night = { games: 0, rows: {} }); night.games++;
  for (const q of state.players) { const r = night.rows[q.id] || (night.rows[q.id] = { wins: 0, played: 0, awards: [] }); r.played++; }
  night.rows[w.id].wins++;
  for (const a of state.awards) night.rows[a.id].awards.push(a.k);
  say(state, why === 'last' ? `${w.name} is the last player standing.` : why === 'ruin' ? `${w.name} is the richest player on the Strip as the first player falls.` : `The final round is over. ${w.name} is the richest player on the Strip.`, 'good', w.id);
  fx(state, { k: 'end', p: w.id });
}

function land(state, p, depth = 0) {
  const s = STOPS[p.pos], t = state.turn;
  // Open Gates: a move that ends on a Waygate may go on through it to any other, and is settled there instead.
  if (s.type === 'gate' && omenIs(state, 'gates') && !t.gated) {
    t.gated = true; t.open = true; t.stage = 'gate';
    say(state, `${OMENS.gates.name}: ${p.name} may step through ${s.name} to any other Waygate.`, 'info', p.id);
    fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'opengate' });
    return;
  }
  switch (s.type) {
    case 'hold': case 'gate': case 'works': {
      const o = state.owned[s.id];
      if (!o) { t.stage = 'buy'; t.offer = s.id; fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'free' }); return; }
      if (o.o === p.id) {
        fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'own' });
        if (s.type === 'gate' && !t.gated && GATES.filter(g => state.owned[g] && state.owned[g].o === p.id).length >= 2) { t.stage = 'gate'; return; }
        say(state, `${p.name} stops at ${s.name}, their own holding.`, 'info', p.id);
        break;
      }
      if (tollFree(state, s.id)) { say(state, `${s.name} is mortgaged. ${p.name} passes free.`, 'info', p.id); fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'mortgaged', to: o.o }); break; }
      const owner = getP(state, o.o), half = shielded(state, p.id, s.id), uncapped = rentFor(state, s.id, diceSum(t)), full = tollNow(state, s.id, diceSum(t)), quote = landingQuote(state, p.id, s.id, diceSum(t));
      const rent = quote.amount;
      const lid = full < uncapped ? `, held to ${full} by the toll ceiling` : '';
      if (quote.reason === 'fog') {
        say(state, `${OMENS.fog.name}: ${owner.name} is lost in the Mist and collects nothing. ${p.name} passes ${s.name} free.`, 'info', p.id);
        fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'fog', to: o.o }); break;
      }
      if (half) bump(p, 'shielded');
      if (quote.reason === 'twinfree') {
        say(state, `${OMENS.twins.name}: ${p.name} holds ${STOPS[twinOf(s.id)].name}, the twin of ${s.name}, and pays ${owner.name} nothing.`, 'info', p.id);
        fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'twinfree', to: o.o }); break;
      }
      if (quote.reason === 'passage') {
        p.pass[owner.id]--; bump(p, 'passes');
        const left = p.pass[owner.id];
        say(state, `Free passage: ${p.name} lands on ${s.name} and pays ${owner.name} nothing${left ? `, with ${passWords(left)} left` : '. That was the last one'}.`, 'info', p.id);
        fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'passage', to: o.o, left, saved: quote.saved }); break;
      }
      say(state, `${p.name} lands on ${s.name} (${tollWhy(state, s.id, diceSum(t))}${lid}): toll ${full}${half ? `, halved to ${rent} for holding its twin, ${STOPS[twinOf(s.id)].name}` : ''}, paid to ${owner.name}.`, 'toll', p.id);
      if (p.st) p.st.paid += rent; if (owner.st) owner.st.tolls += rent; if (s.type === 'gate') bump(owner, 'gateTolls');
      if (state.story && rent > ((state.story.toll || {}).amt || 0)) state.story.toll = { r: state.round, p: p.id, to: o.o, stop: s.id, amt: rent };
      fx(state, { k: 'toll', p: p.id, to: o.o, stop: s.id, amt: rent, full, half, why: tollWhy(state, s.id, diceSum(t)) + (full < uncapped ? `, held to ${full} by the toll ceiling` : '') });
      charge(state, p, o.o, rent, 'toll');
      break;
    }
    case 'levy': {
      const amt = levyFor(state, p.id, s.id), worth = netWorth(state, p.id);
      say(state, `${p.name} pays the ${s.name}: ${amt}, ${amt === s.min ? 'the minimum' : `which is ${Math.round(s.rate * 100)}% of their worth of ${worth}`}.`, 'toll', p.id);
      fx(state, { k: 'levy', p: p.id, stop: s.id, amt, worth, min: amt === s.min });
      if (p.st) p.st.tithes += amt;
      charge(state, p, 'bank', amt, 'levy');
      if (omenIs(state, 'pot')) state.pot = (state.pot || 0) + amt;
      break;
    }
    case 'fate': case 'favor':
      // The card waits face down. Its house turns it over (the host screen does so if nobody taps).
      t.stage = 'card'; t.card = { deck: s.type, depth, at: NOW };
      fx(state, { k: 'draw', p: p.id, deck: s.type, stop: s.id });
      return;
    case 'fogwall':
      say(state, `${p.name} walks through Mistgate and surfaces in the Mist, straight above.`, 'warn', p.id);
      toMists(state, p, 'fogwall');
      break;
    case 'exchange': {
      const free = OWNABLE.filter(id => !state.owned[id]);
      if (free.length) {
        const id = free[rint(state, free.length)];
        say(state, `${p.name} rings the bell at Night Market.`, 'info', p.id);
        fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'exchange' });
        return startAuction(state, id, 'exchange');
      }
      fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'exchange-empty' });
      gain(state, p, RULES.exchangeBonus, 'exchange');
      say(state, `Nothing left to sell at Night Market. ${p.name} collects ${RULES.exchangeBonus}.`, 'good', p.id);
      break;
    }
    case 'mists':
      say(state, `${p.name} skirts the edge of the Mist.`, 'info', p.id);
      fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'pass' });
      break;
    default:
      fx(state, { k: 'land', p: p.id, stop: s.id, kind: 'home' });
      break;
  }
  proceed(state);
}

function drawCard(state, p, deck, depth) {
  if (!state.decks[deck].length) state.decks[deck] = shuffle(state, CARDS[deck].map((_, i) => i));
  const i = state.decks[deck].shift(), c = CARDS[deck][i], e = c.fx;
  const side = sideOf(p.pos);
  say(state, `${p.name} draws ${deck === 'fate' ? 'Fate' : 'Favor'}: ${cardText(deck, i, side)}`, 'card', p.id);
  fx(state, { k: 'card', p: p.id, deck, i, side });
  if (p.st) p.st.cards++;
  const chain = depth < 6;
  switch (e.k) {
    case 'money':
      if (e.amt >= 0) gain(state, p, e.amt, 'card'); else charge(state, p, 'bank', -e.amt, 'card');
      break;
    case 'each':
      for (const q of alive(state)) {
        if (q.id === p.id) continue;
        if (e.amt > 0) charge(state, q, p.id, e.amt, 'card'); else charge(state, p, q.id, -e.amt, 'card');
      }
      break;
    case 'goto': gotoForward(state, p, e.pos); if (chain) return land(state, p, depth + 1); break;
    case 'back': {
      const from = p.pos; p.pos = (from - e.n + N) % N;
      fx(state, { k: 'move', p: p.id, from, to: p.pos, steps: -e.n });
      if (chain) return land(state, p, depth + 1);
      break;
    }
    case 'nearest': {
      const list = e.type === 'gate' ? GATES : WORKS;
      let pos = list.find(g => g > p.pos); if (pos === undefined) pos = list[0];
      gotoForward(state, p, pos); if (chain) return land(state, p, depth + 1);
      break;
    }
    case 'again': advance(state, p, diceSum(state.turn) || usualRoll(state)); if (chain) return land(state, p, depth + 1); break;
    case 'mists': toMists(state, p, 'card'); break;
    case 'lantern': p.lanterns++; break;
    case 'repairs': {
      let amt = 0;
      for (const id of stopsOf(state, p.id)) { const lv = state.owned[id].lv; amt += lv >= 5 ? e.citadel : lv * e.outpost; }
      if (amt) charge(state, p, 'bank', amt, 'card'); else say(state, `${p.name} has nothing to inspect.`, 'info', p.id);
      break;
    }
    case 'perHolding': gain(state, p, stopsOf(state, p.id).length * e.amt, 'card'); break;
    case 'catchup': gain(state, p, hasRealm(state, p.id) ? e.lo : e.hi, 'card'); break;
    // The two cards that act on the house in front: the richest by worth, coins and stops and buildings together.
    // The richest house is read now, as the card is turned over, and the card says who that is and what it is worth.
    // What the card does then stays with that house, even if another overtakes it.
    case 'passage': {
      const top = richestNow(state), lead = top.id ? getP(state, top.id) : null, shown = { worth: top.worth, next: top.next, nextWorth: top.nextWorth };
      if (!lead) { say(state, `No player is richest right now: ${top.level.map(id => getP(state, id).name).join(' and ')} are level${top.worth !== undefined ? ` on ${top.worth}` : ''}. The card does nothing.`, 'info', p.id); fx(state, { k: 'cardfx', kind: 'none', why: 'level', p: p.id, level: top.level, worth: top.worth }); }
      else if (lead.id === p.id) { say(state, `${p.name} is the richest player right now, worth ${top.worth}, so the card does nothing for it.`, 'info', p.id); fx(state, { k: 'cardfx', kind: 'none', why: 'self', p: p.id, to: p.id, ...shown }); }
      else { p.pass = p.pass || {}; const had = p.pass[lead.id] || 0; p.pass[lead.id] = Math.min(RULES.passMax, had + e.n); say(state, `${lead.name} is the richest player right now, worth ${top.worth}. ${p.name} now holds ${passWords(p.pass[lead.id])} on its stops, and keeps them whoever is richest later.`, 'good', p.id); fx(state, { k: 'cardfx', kind: 'passage', p: p.id, to: lead.id, count: p.pass[lead.id] - had, ...shown }); }
      break;
    }
    case 'cap': {
      const top = richestNow(state), lead = top.id ? getP(state, top.id) : null;
      if (!lead) { say(state, `No player is richest right now: ${top.level.map(id => getP(state, id).name).join(' and ')} are level${top.worth !== undefined ? ` on ${top.worth}` : ''}. The card does nothing.`, 'info', p.id); fx(state, { k: 'cardfx', kind: 'none', why: 'level', p: p.id, level: top.level, worth: top.worth }); }
      else { state.cap = { p: lead.id, max: e.max, until: state.round + e.rounds - 1 }; say(state, `${lead.name} is the richest player right now, worth ${top.worth}. Until the end of round ${state.cap.until} no stop of ${lead.name} charges more than ${e.max}, whoever is richest by then.`, 'warn', p.id); fx(state, { k: 'cardfx', kind: 'cap', p: p.id, to: lead.id, max: e.max, until: state.cap.until, worth: top.worth, next: top.next, nextWorth: top.nextWorth }); }
      break;
    }
    default: break;
  }
  proceed(state);
}

function doRoll(state, p) {
  const t = state.turn, n = diceCount(state), d = [];
  for (let i = 0; i < n; i++) d.push(1 + rint(state, 6));
  const sum = d.reduce((x, y) => x + y, 0), kinds = new Set(d).size;
  // With two dice, doubles do both jobs. With three (a Sprint), all three must match to go again,
  // and any two the same walk a house out of the Mist.
  const dbl = kinds === 1, pair = kinds < n;
  t.dice = d; t.rolls++; state.shake = null;
  fx(state, { k: 'dice', p: p.id, d });
  t.gated = false;
  if (p.inMists) {
    if (pair) {
      p.inMists = false; p.mistTurns = 0; t.again = false; if (p.st) p.st.escapes = (p.st.escapes || 0) + 1;
      say(state, `${p.name} rolls ${n === 2 ? 'doubles' : 'a pair'} and walks out of the Mist.`, 'good', p.id);
      fx(state, { k: 'free', p: p.id, how: 'doubles' });
    } else {
      p.mistTurns++;
      if (p.mistTurns < 3) { say(state, `${p.name} rolls ${spoken(d)}. Still lost in the Mist.`, 'info', p.id); fx(state, { k: 'stuck', p: p.id, tries: p.mistTurns }); t.again = false; t.stage = 'done'; return; }
      p.inMists = false; p.mistTurns = 0; t.again = false;
      say(state, `${p.name} pays a guide ${RULES.bail} to be led out of the Mist.`, 'info', p.id);
      fx(state, { k: 'free', p: p.id, how: 'guide' });
      charge(state, p, 'bank', RULES.bail, 'guide');
    }
    advance(state, p, sum);
    return land(state, p);
  }
  if (dbl) {
    t.doubles++;
    if (t.doubles >= 3) {
      say(state, `${p.name} rolls a third ${n === 2 ? 'double' : 'triple'}. The fog closes in.`, 'warn', p.id);
      toMists(state, p, 'doubles'); t.stage = 'done'; return;
    }
    t.again = true; if (p.st) p.st.again++;
  } else t.again = false;
  say(state, `${p.name} rolls ${sum}${dbl ? (n === 2 ? ' on doubles' : ' on triples') : ''}.`, 'info', p.id);
  advance(state, p, sum);
  land(state, p);
}

// ---------- auctions ----------
function startAuction(state, stop, from) {
  state.auction = { stop, high: null, bid: 0, passed: [], bidders: [], lot: state.seq + 1, ends: NOW + RULES.auctionOpenMs, from, by: state.turn.p };
  state.turn.stage = 'auction'; state.turn.offer = null;
  say(state, `${STOPS[stop].name} goes to auction.`, 'auction');
  fx(state, { k: 'auction', stop, from });
}
function auctionSettled(state) { return waitingOn(state).length === 0; }
function finishAuction(state) {
  const a = state.auction, s = STOPS[a.stop];
  state.auction = null;
  const p = a.high ? getP(state, a.high) : null;
  if (p && !p.out && p.cash >= a.bid) {
    // Read as the hammer falls, before the winner pays: whether the winner is one of the smaller houses, and who is richest.
    const small = underdogBonus(state, p.id) > 0, richest = richestNow(state).id;
    transfer(state, p, 'bank', a.bid, 'auction');
    const blocked = neededBy(state, s.id, p.id), others = alive(state).filter(q => q.id !== p.id);
    state.owned[s.id] = { o: p.id, lv: 0, m: false, via: 'auction' };
    if (p.st) { p.st.top = Math.max(p.st.top, a.bid); p.st.wins = (p.st.wins || 0) + 1; }
    // What the goals count: a win at under half the list price, a stop let go and won back for less, the stop
    // another house needed, and the auction a house rang the bell for.
    if (blocked) bump(p, 'spoil');
    if (s.type !== 'hold') bump(p, 'roadsale');
    if (a.from === 'exchange') bump(p, 'market');
    if (small) bump(p, 'lean');
    if (a.from === 'decline' && a.by === p.id && a.bid < s.price) bump(p, 'back'); // sent to auction by this house, and won back for less than its price
    if (richest && richest !== p.id && (a.bidders || []).includes(richest)) bump(p, 'march');
    if (state.story && a.bid > ((state.story.bid || {}).amt || 0)) state.story.bid = { r: state.round, p: p.id, stop: s.id, amt: a.bid };
    noteRealm(state, p.id);
    say(state, `${p.name} wins ${s.name} at auction for ${a.bid}.`, 'good', p.id);
    fx(state, { k: 'sold', p: p.id, stop: s.id, amt: a.bid });
    memo(state, p, `You won ${s.name} at auction for ${a.bid}`);
    crown(state, p.id, [s.id]);
    const finder = a.from === 'decline' && a.by !== p.id && omenIs(state, 'fee') ? getP(state, a.by) : null;
    if (finder && !finder.out) {
      const fee = Math.max(5, Math.round(a.bid * OMENS.fee.share / 5) * 5);
      say(state, `${OMENS.fee.name}: ${finder.name} let ${s.name} go and takes ${fee} of what it sold for.`, 'good', finder.id);
      gain(state, finder, fee, 'omen', { o: 'fee', stop: s.id });
    }
  } else {
    say(state, `No sale. ${s.name} stays unclaimed.`, 'info');
    fx(state, { k: 'nosale', stop: s.id });
  }
  proceed(state);
}
// Called by the host on a timer. Returns true when the state changed.
export function tick(state, now) {
  NOW = now;
  if (state.paused) return false;
  if (state.phase === 'playing' && state.auction && now >= state.auction.ends) { finishAuction(state); if (state.phase === 'playing') checkGoals(state, state.turn && state.turn.p); state.v++; return true; }
  // A phone that drops off the table while its roll button is held must not leave the dice rattling for good.
  if (state.shake && now - (state.shakeAt || 0) > RULES.shakeMs) { state.shake = null; state.v++; return true; }
  // The same in the lobby, where a seated house may try its dice.
  if (state.phase === 'lobby' && state.warm) { let any = false; for (const m of Object.values(state.warm)) if (m.on && now - (m.at || 0) > RULES.shakeMs) { m.on = false; any = true; } if (any) { state.v++; return true; } }
  // If the big screen never reports that the awards have been read out, the result is shown anyway.
  if (state.phase === 'ended' && state.revealed === false && now - (state.endedAt || 0) > RULES.ceremonyMaxMs) { state.revealed = true; state.v++; return true; }
  return false;
}

// ---------- trades ----------
export { passWords };
function normSide(x) {
  x = x || {};
  const stops = [...new Set((Array.isArray(x.stops) ? x.stops : []).map(Number).filter(n => Number.isInteger(n) && STOPS[n] && STOPS[n].price))];
  const passes = RULES.passChoices.includes(Number(x.passes)) ? Number(x.passes) : 0;
  return { cash: Math.max(0, Math.floor(Number(x.cash) || 0)), stops, lanterns: Math.max(0, Math.floor(Number(x.lanterns) || 0)), passes };
}
export function tradeProblem(state, aId, bId, tr) {
  const A = getP(state, aId), B = getP(state, bId);
  if (!A || !B || A.out || B.out || aId === bId) return 'That player is not in the game.';
  const side = (P, x, who, Q) => {
    if (x.cash > P.cash) return `${who} cannot cover ${x.cash}.`;
    // Free passage is a promise about the giver's stops, held by the other house: at most RULES.passMax at a time.
    if (x.passes && passesOn(state, Q.id, P.id) + x.passes > RULES.passMax) return `${Q.name} already holds ${passesOn(state, Q.id, P.id)} free passages from ${who}. The most is ${RULES.passMax}.`;
    if (x.lanterns > P.lanterns) return `${who} does not hold that many Lanterns.`;
    for (const id of x.stops) {
      const o = state.owned[id], s = STOPS[id];
      if (!o || o.o !== P.id) return `${who} no longer owns ${s.name}.`;
      if (s.type === 'hold' && REALM_STOPS[s.realm].some(r => state.owned[r] && state.owned[r].lv > 0)) return `Sell the buildings in ${REALMS[s.realm].name} before trading ${s.name}.`;
    }
    return null;
  };
  const empty = (x) => !x.cash && !x.stops.length && !x.lanterns && !x.passes;
  if (empty(tr.give) && empty(tr.want)) return 'Add something to the trade.';
  return side(A, tr.give, A.name, B) || side(B, tr.want, B.name, A);
}
function doTrade(state, tr) {
  const A = getP(state, tr.from), B = getP(state, tr.to);
  A.cash += tr.want.cash - tr.give.cash; B.cash += tr.give.cash - tr.want.cash;
  A.lanterns += tr.want.lanterns - tr.give.lanterns; B.lanterns += tr.give.lanterns - tr.want.lanterns;
  // A stop won at auction and traded on counts for the house that let it go.
  if (tr.give.stops.some(id => state.owned[id].via === 'auction')) bump(A, 'flip');
  if (tr.want.stops.some(id => state.owned[id].via === 'auction')) bump(B, 'flip');
  for (const id of tr.give.stops) { state.owned[id].o = B.id; state.owned[id].via = 'trade'; }
  for (const id of tr.want.stops) { state.owned[id].o = A.id; state.owned[id].via = 'trade'; }
  // Free passage: the house that receives it may land on the giver's stops that many times without paying.
  const grant = (from, to, n) => { if (!n) return; to.pass = to.pass || {}; to.pass[from.id] = (to.pass[from.id] || 0) + n; if (to.st) (to.st.passDeal = to.st.passDeal || {})[from.id] = true; };
  grant(A, B, tr.give.passes); grant(B, A, tr.want.passes);
  const only = (x) => x.passes && !x.cash && !x.stops.length && !x.lanterns, truce = only(tr.give) && only(tr.want);
  if (truce) { bump(A, 'truces'); bump(B, 'truces'); }
  say(state, truce ? `${A.name} and ${B.name} call a truce: ${tr.give.passes === tr.want.passes ? `${passWords(tr.give.passes)} each` : `${passWords(tr.give.passes)} for ${B.name}, ${passWords(tr.want.passes)} for ${A.name}`}.` : `${A.name} and ${B.name} strike a trade.`, 'good');
  noteRealm(state, A.id); noteRealm(state, B.id);
  // What changed hands travels with the event, so every screen can say it: give is what A handed over, want what A received.
  fx(state, { k: 'trade', a: A.id, b: B.id, give: tr.give, want: tr.want, ...(truce ? { truce: true } : {}) });
  if (A.st) A.st.trades++; if (B.st) B.st.trades++;
  // The trading goals count for the house that hands a stop over, not for the one collecting them.
  for (const [q, other, gave] of [[A, B, tr.give.stops], [B, A, tr.want.stops]]) if (q.st && gave.length) { q.st.swaps = (q.st.swaps || 0) + 1; q.st.partners = q.st.partners || []; if (!q.st.partners.includes(other.id)) q.st.partners.push(other.id); }
  memo(state, A, `You traded with ${B.name}`); memo(state, B, `You traded with ${A.name}`);
  crown(state, A.id, tr.want.stops); crown(state, B.id, tr.give.stops);
}

// ---------- bankruptcy and fundraising ----------
function sellOne(state, p, id) {
  const s = STOPS[id]; state.owned[id].lv--; gain(state, p, sellValue(s), 'sell');
}
function mortgageOne(state, p, id) {
  state.owned[id].m = true; gain(state, p, mortgageValue(STOPS[id]), 'mortgage');
}
// Run the same sale order on an isolated copy. The player can review the outcome before committing.
export function raisePreview(state, pid) {
  const copy = JSON.parse(JSON.stringify(publicState(state))), p = getP(copy, pid), due = totalDebt(copy, pid);
  autoRaise(copy, p, due);
  const lines = [];
  for (const id of stopsOf(state, pid)) {
    const before = state.owned[id], after = copy.owned[id], n = before.lv - after.lv;
    if (n) lines.push(`Sell ${n} building${n > 1 ? 's' : ''} at ${STOPS[id].name} (+${n * sellValue(STOPS[id])})`);
    if (after.m && !before.m) lines.push(`Mortgage ${STOPS[id].name} (+${mortgageValue(STOPS[id])})`);
  }
  return { lines, due, left: p.cash - due };
}
function autoRaise(state, p, need) {
  let guard = 300;
  while (p.cash < need && guard-- > 0) {
    const mine = stopsOf(state, p.id);
    const can = mine.filter(id => !whyNotMortgage(state, p.id, id)).sort((a, b) => STOPS[a].price - STOPS[b].price);
    const loose = can.filter(id => STOPS[id].type !== 'hold' || !ownsRealm(state, p.id, STOPS[id].realm));
    if (loose.length) { mortgageOne(state, p, loose[0]); continue; }
    const built = mine.filter(id => !whyNotSell(state, p.id, id)).sort((a, b) => buildCost(STOPS[a]) - buildCost(STOPS[b]) || state.owned[b].lv - state.owned[a].lv);
    if (built.length) { sellOne(state, p, built[0]); continue; }
    if (can.length) { mortgageOne(state, p, can[0]); continue; }
    break;
  }
}
// A house that cannot pay is ruined, not removed from the table. The bank buys back its buildings and
// its holdings at mortgage value, its creditors are paid what that raises, and the stops go back on
// the market for anyone to claim. In a Saga that ends the game. In a game with a round limit the
// house starts again with a grant and plays on.
function doBankrupt(state, p) {
  for (const id of stopsOf(state, p.id)) {
    const o = state.owned[id], s = STOPS[id];
    const back = (o.lv > 0 ? o.lv * sellValue(s) : 0) + (o.m ? 0 : mortgageValue(s));
    p.cash += back; state.bank -= back; delete state.owned[id];
  }
  for (const d of state.debts.filter(x => x.from === p.id)) {
    const pay = Math.min(p.cash, d.amt); if (pay <= 0) continue;
    const q = d.to === 'bank' ? null : getP(state, d.to);
    p.cash -= pay; if (q && !q.out) { q.cash += pay; tally(state, q, 'in', pay); } else state.bank += pay;
    fx(state, { k: 'pay', from: p.id, to: q && !q.out ? q.id : 'bank', amt: pay, why: 'ruin' });
  }
  state.bank += p.cash; p.cash = 0; p.inMists = false; p.mistTurns = 0; p.falls = (p.falls || 0) + 1;
  state.debts = state.debts.filter(d => d.from !== p.id);
  state.trades = state.trades.filter(t => t.from !== p.id && t.to !== p.id);
  p.pass = {}; for (const q of state.players) if (q.pass) delete q.pass[p.id];
  if (state.story) state.story.ruins.push({ r: state.round, p: p.id });
  fx(state, { k: 'bankrupt', p: p.id, saga: state.length === 'saga' });
  for (const q of state.players) if (q.id !== p.id) memo(state, q, `${p.name} was ruined`);
  if (state.length === 'saga') {
    say(state, `${p.name} is ruined, and the Saga ends with it.`, 'warn', p.id);
    return endGame(state, 'ruin');
  }
  say(state, `${p.name} is ruined. Their stops go back on the market, and they start again with a Second Wind of ${RULES.grant}.`, 'warn', p.id);
  gain(state, p, RULES.grant, 'grant');
  // A ruined house finishes its turn where it stands. A stop still on offer stays on offer: the grant may cover it.
  if (state.turn.p === p.id) { state.turn.again = false; if (state.turn.stage === 'gate') state.turn.stage = 'done'; }
  settle(state);
}

// ---------- lobby ----------
function seat(state, { id, name, sigil, color, jingle, bot }) {
  if (state.players.length >= RULES.maxPlayers) return err('The table is full.');
  if (state.players.some(p => p.id === id)) return ok();
  const used = new Set(state.players.map(p => p.sigil)), usedC = new Set(state.players.map(p => p.color));
  if (!SIGILS.includes(sigil) || used.has(sigil)) sigil = SIGILS.find(s => !used.has(s));
  if (!PLAYER_COLORS.includes(color) || usedC.has(color)) color = PLAYER_COLORS.find(c => !usedC.has(c));
  const usedJ = new Set(state.players.map(p => p.jingle));
  if (!JINGLES.some(j => j.id === jingle) || usedJ.has(jingle)) jingle = (JINGLES.find(j => !usedJ.has(j.id)) || JINGLES[0]).id;
  name = cleanName(name) || `Player ${state.players.length + 1}`;
  if (state.players.some(p => p.name.toLowerCase() === name.toLowerCase())) name = (name.slice(0, 13) + ' ' + (state.players.length + 1));
  state.players.push({ id, name, sigil, color, jingle, cash: 0, pos: 0, inMists: false, mistTurns: 0, lanterns: 0, out: false, bot: !!bot });
  if (!state.captain && !bot) state.captain = id;
  return ok();
}
function startGame(state) {
  if (state.players.length < RULES.minPlayers) return err('Seat at least three players to begin. Bots count.');
  // Turn order is shuffled unless the table asked to play in the order its houses sat down.
  if (state.order !== 'seated') shuffle(state, state.players);
  const L = RULES.lengths[state.length];
  state.maxRounds = roundsFor(state.length, state.players.length); state.round = 1; state.called = null;
  state.owned = {}; state.debts = []; state.trades = []; state.auction = null; state.bank = 0; state.standings = null; state.endWhy = null; state.awards = null; state.due = 0; state.paused = false; state.pausedAt = 0;
  state.log = []; state.fx = [];
  for (const p of state.players) Object.assign(p, { pass: {}, cash: L.cash || RULES.startCash, pos: 0, inMists: false, mistTurns: 0, lanterns: 0, out: false, outAt: 0, falls: 0, since: null, recap: null, st: { tolls: 0, paid: 0, top: 0, mists: 0, laps: 0, built: 0, steps: 0, cards: 0, again: 0, tithes: 0, trades: 0 } });
  drawNight(state);
  state.decks.fate = shuffle(state, CARDS.fate.map((_, i) => i));
  state.decks.favor = shuffle(state, CARDS.favor.map((_, i) => i));
  const dealt = {};
  if (L.deal) {
    // Every house is dealt one cheap, one middling and one dear stop, free. The dear ones are handed out
    // at random; after that the house holding the most so far gets the cheapest of the next tier, so
    // every house opens worth about the same.
    const byPrice = OWNABLE.slice().sort((x, y) => STOPS[x].price - STOPS[y].price || x - y), n = state.players.length, third = Math.ceil(byPrice.length / 3);
    const tiers = [byPrice.slice(2 * third), byPrice.slice(third, 2 * third), byPrice.slice(0, third)].slice(0, L.deal), ids = state.players.map(p => p.id);
    // Several deals are tried and the most even one is kept.
    let best = null;
    for (let attempt = 0; attempt < 24; attempt++) {
      const hand = {}, sum = {}; for (const id of ids) { hand[id] = []; sum[id] = 0; }
      tiers.forEach((tier, k) => {
        const picks = shuffle(state, tier.slice()).slice(0, n).sort((x, y) => STOPS[x].price - STOPS[y].price);
        const order = k === 0 ? shuffle(state, ids.slice()) : ids.slice().sort((x, y) => sum[y] - sum[x]);
        order.forEach((pid, i) => { const id = picks[i]; if (id === undefined) return; hand[pid].push(id); sum[pid] += STOPS[id].price; });
      });
      const spread = Math.max(...ids.map(id => sum[id])) - Math.min(...ids.map(id => sum[id]));
      if (!best || spread < best.spread) best = { hand, spread };
    }
    for (const pid of ids) { dealt[pid] = best.hand[pid]; for (const id of best.hand[pid]) state.owned[id] = { o: pid, lv: 0, m: false }; }
    say(state, `Each player opens with ${(L.cash || RULES.startCash).toLocaleString('en-US')} and ${L.deal} stops: one cheap, one middling, one dear.`, 'info');
  } else say(state, `Each player opens with ${RULES.startCash.toLocaleString('en-US')}. Coming home to ${STOPS[0].name} pays ${RULES.stipend}.${diceCount(state) === 3 ? ' A Sprint: three dice every turn.' : ''}`, 'info');
  state.story = { hist: [], toll: null, bid: null, realm: null, ruins: [], lead: null }; snapshot(state, 0);
  say(state, `Tonight's goals: ${state.goals.map(g => GOALS[g.id].name).join(', ')}. The omen: ${OMENS[state.omen].name}.`, 'info');
  fx(state, { k: 'open', cash: L.cash || RULES.startCash, dealt, tonight: true });
  state.phase = 'playing'; state.warm = null; state.revealed = true; state.startedAt = NOW; state.turnsDone = 0; state.pausedMs = 0;
  say(state, `The Strip opens. ${state.players[0].name} takes the first turn.`, 'good');
  newTurn(state, state.players[0].id);
  return ok();
}
function lobbyIntent(state, pid, it) {
  const isCap = pid === state.captain || pid === '#host';
  switch (it.k) {
    case 'join': return seat(state, { id: pid, name: it.name, sigil: it.sigil, color: it.color, jingle: it.jingle, bot: false });
    case 'profile': {
      const p = getP(state, pid); if (!p) return err('Take a seat first.');
      const nm = cleanName(it.name); if (nm && !state.players.some(q => q !== p && q.name.toLowerCase() === nm.toLowerCase())) p.name = nm;
      if (SIGILS.includes(it.sigil) && !state.players.some(q => q !== p && q.sigil === it.sigil)) p.sigil = it.sigil;
      if (PLAYER_COLORS.includes(it.color) && !state.players.some(q => q !== p && q.color === it.color)) p.color = it.color;
      if (JINGLES.some(j => j.id === it.jingle) && !state.players.some(q => q !== p && q.jingle === it.jingle)) p.jingle = it.jingle;
      return ok();
    }
    case 'leave': {
      const i = state.players.findIndex(p => p.id === pid); if (i < 0) return err('Not seated.');
      state.players.splice(i, 1); if (state.warm) delete state.warm[pid];
      if (state.captain === pid) state.captain = (state.players.find(p => !p.bot) || {}).id || null;
      return ok();
    }
    case 'preset': {
      if (!isCap) return err('Only the host phone can change this.');
      const preset = PRESETS.find(item => item.length === it.v);
      if (!preset) return err('Unknown preset.');
      for (const k of ['length','pace','jingles','speed']) state[k] = preset[k];
      return ok();
    }
    case 'length': if (!isCap) return err('Only the host phone can change this.'); if (!RULES.lengths[it.v]) return err('Unknown length.'); state.length = it.v; return ok();
    case 'pace': if (!isCap) return err('Only the host phone can change this.'); if (!RULES.paces[it.v]) return err('Unknown pace.'); state.pace = it.v; return ok();
    case 'order': if (!isCap) return err('Only the host phone can change this.'); if (!['shuffled', 'seated'].includes(it.v)) return err('Unknown order.'); state.order = it.v; return ok();
    case 'addRival': {
      if (!isCap) return err('Only the host phone can add bots.');
      const taken = new Set(state.players.map(p => p.name));
      const nm = RIVAL_NAMES.find(n => !taken.has(n)) || 'Zed Bot';
      return seat(state, { id: 'bot-' + (++state.tradeSeq) + '-' + rint(state, 1e6).toString(36), name: nm, bot: true });
    }
    case 'removeRival': {
      if (!isCap) return err('Only the host phone can remove bots.');
      const i = state.players.findIndex(p => p.id === it.id && p.bot); if (i < 0) return err('No such bot.');
      state.players.splice(i, 1); return ok();
    }
    case 'warm': {
      // A try of the dice while the table fills. Nothing here counts, and these dice are not the game's dice.
      const p = getP(state, pid); if (!p || p.bot) return err('Take a seat first.');
      const all = state.warm || (state.warm = {}), m = all[pid] || (all[pid] = { on: false, dice: null, n: 0, at: 0 });
      if (it.throw) {
        if (state.wseed === undefined) state.wseed = (state.seed ^ 0x5bd1e995) | 0;
        const next = () => { state.wseed = (Math.imul(state.wseed, 1664525) + 1013904223) | 0; return (state.wseed >>> 8) / 16777216; };
        m.dice = Array.from({ length: diceCount(state) }, () => 1 + Math.floor(next() * 6)); m.n++; m.on = false;
      } else m.on = !!it.on;
      m.at = NOW; return ok();
    }
    case 'nightReset': if (!isCap) return err('Only the host phone can clear the scoreboard.'); state.night = null; return ok();
    case 'start': if (!isCap) return err('Only the host phone can start the game.'); return startGame(state);
    default: return err('The game has not started yet.');
  }
}

// ---------- intents during play ----------
function playIntent(state, pid, it) {
  const p = getP(state, pid), t = state.turn;
  if (!p) return err('You are not seated at this table.');
  if (it.k === 'auto') {
    const target = getP(state, it.id || pid);
    if (!target) return err('No such player.');
    if (target.id !== pid && pid !== state.captain && pid !== '#host') return err('Only the host phone can do that.');
    target.bot = !!it.on; return ok();
  }
  if (p.out) return err('You have folded.');
  const mine = t.p === pid;
  switch (it.k) {
    case 'roll':
      if (!mine || t.stage !== 'roll') return err('It is not time to roll.');
      doRoll(state, p); return ok();
    case 'bail':
      if (!mine || t.stage !== 'roll' || !p.inMists) return err('You are not lost in the Mist.');
      if (p.cash < RULES.bail) return err('Not enough coins for a guide.');
      fx(state, { k: 'free', p: p.id, how: 'guide' });
      transfer(state, p, 'bank', RULES.bail, 'guide'); p.inMists = false; p.mistTurns = 0;
      say(state, `${p.name} pays a guide ${RULES.bail} and leaves the Mist.`, 'info', p.id); return ok();
    case 'lantern':
      if (!mine || t.stage !== 'roll' || !p.inMists) return err('You are not lost in the Mist.');
      if (p.lanterns < 1) return err('You hold no Lantern.');
      p.lanterns--; p.inMists = false; p.mistTurns = 0;
      fx(state, { k: 'free', p: p.id, how: 'lantern' });
      say(state, `${p.name} raises the Lantern and leaves the Mist.`, 'good', p.id); return ok();
    case 'buy': {
      if (!mine || t.stage !== 'buy') return err('Nothing is on offer.');
      const s = STOPS[t.offer];
      if (hasDebt(state, pid)) return err('Settle what you owe first.');
      if (p.cash < s.price) return err('Not enough coins. Mortgage something or send it to auction.');
      transfer(state, p, 'bank', s.price, 'buy');
      state.owned[s.id] = { o: pid, lv: 0, m: false, via: 'buy' }; t.offer = null;
      noteRealm(state, pid);
      say(state, `${p.name} claims ${s.name} for ${s.price}.`, 'good', pid);
      fx(state, { k: 'buy', p: pid, stop: s.id, amt: s.price });
      crown(state, pid, [s.id]);
      proceed(state); return ok();
    }
    case 'decline':
      if (!mine || t.stage !== 'buy') return err('Nothing is on offer.');
      if (p.cash >= STOPS[t.offer].price) bump(p, 'walked'); // it could have afforded the stop, and let it go
      startAuction(state, t.offer, 'decline'); return ok();
    case 'bid': {
      const a = state.auction; if (!a) return err('No auction is running.');
      if (NOW >= a.ends || (it.lot != null && it.lot !== a.lot)) return err('That auction has ended.');
      const status = bidStatus(state, pid);
      if (status === 'spent') return err('One Bid: you have made your bid on this lot.');
      if (status !== 'ready') return err(status === 'short' ? 'You cannot cover the next bid.' : 'You cannot bid on this lot.');
      const amt = Math.floor(Number(it.amt)), min = minimumBid(a);
      if (!(amt >= min)) return err(`Bid at least ${min}.`);
      if (amt > p.cash) return err('You cannot cover that bid.');
      a.high = pid; a.bid = amt; a.ends = NOW + RULES.auctionBidMs; (a.bidders = a.bidders || []).includes(pid) || a.bidders.push(pid);
      fx(state, { k: 'bid', p: pid, amt });
      if (auctionSettled(state)) finishAuction(state);
      return ok();
    }
    case 'pass': {
      const a = state.auction; if (!a) return err('No auction is running.');
      if (NOW >= a.ends || (it.lot != null && it.lot !== a.lot)) return err('That auction has ended.');
      if (a.high === pid) return err('You hold the high bid.');
      if (!a.passed.includes(pid)) a.passed.push(pid);
      if (auctionSettled(state)) finishAuction(state);
      return ok();
    }
    case 'gate': {
      if (!mine || t.stage !== 'gate') return err('No Waygate is open to you.');
      const to = Number(it.to);
      if (!gateChoices(state, pid).includes(to)) return err(t.open ? 'Choose another Waygate.' : 'You can only travel to a Waygate you own.');
      fx(state, { k: 'gate', p: pid, from: p.pos, to });
      jump(state, p, to); bump(p, 'through');
      say(state, `${p.name} steps through to the ${STOPS[to].name}.`, 'info', pid);
      // Under Open Gates the house arrives somewhere that may not be its own, so that stop is settled like any landing.
      if (t.open) { t.open = false; land(state, p); } else proceed(state);
      return ok();
    }
    case 'stay':
      if (!mine || t.stage !== 'gate') return err('No Waygate is open to you.');
      if (t.open) { t.open = false; land(state, p); } else proceed(state);
      return ok();
    case 'flip': {
      if (!mine || t.stage !== 'card' || !t.card) return err('There is no card to turn over.');
      const c = t.card; t.card = null; t.stage = 'done';
      drawCard(state, p, c.deck, c.depth); return ok();
    }
    case 'endTurn':
      if (!mine || t.stage !== 'done') return err('You cannot end your turn yet.');
      nextTurn(state); return ok();
    case 'build': {
      if (!mayBuild(state, pid)) return err('You can build on your own turn, before rolling or after moving.');
      const id = Number(it.stop), why = whyNotBuild(state, pid, id); if (why) return err(why);
      const s = STOPS[id]; transfer(state, p, 'bank', buildCost(s), 'build'); state.owned[id].lv++; if (p.st) p.st.built++;
      say(state, `${p.name} raises ${state.owned[id].lv >= 5 ? 'a citadel' : 'a lodge'} at ${s.name}.`, 'good', pid);
      fx(state, { k: 'build', p: pid, stop: id, lv: state.owned[id].lv });
      return ok();
    }
    case 'unmortgage': {
      if (!mayBuild(state, pid)) return err('You can lift a mortgage on your own turn, before rolling or after moving.');
      const id = Number(it.stop), why = whyNotUnmortgage(state, pid, id); if (why) return err(why);
      const s = STOPS[id]; transfer(state, p, 'bank', unmortgageCost(s, state), 'unmortgage'); state.owned[id].m = false;
      say(state, `${p.name} lifts the mortgage on ${s.name}.`, 'info', pid); return ok();
    }
    case 'sell': {
      if (!mayLiquidate(state, pid)) return err('You can sell buildings on your own turn or when you owe a debt.');
      const id = Number(it.stop), why = whyNotSell(state, pid, id); if (why) return err(why);
      sellOne(state, p, id);
      say(state, `${p.name} sells a building at ${STOPS[id].name}.`, 'info', pid);
      fx(state, { k: 'build', p: pid, stop: id, lv: state.owned[id].lv, down: true });
      settle(state); return ok();
    }
    case 'mortgage': {
      if (!mayLiquidate(state, pid)) return err('You can mortgage on your own turn or when you owe a debt.');
      const id = Number(it.stop), why = whyNotMortgage(state, pid, id); if (why) return err(why);
      mortgageOne(state, p, id);
      say(state, `${p.name} mortgages ${STOPS[id].name}.`, 'info', pid);
      settle(state); return ok();
    }
    case 'raise':
      if (!hasDebt(state, pid)) return err('You owe nothing.');
      autoRaise(state, p, totalDebt(state, pid)); settle(state); return ok();
    case 'bankrupt':
      if (!hasDebt(state, pid)) return err('A player is only ruined when they owe more than they can pay.');
      if (liquidationValue(state, pid) >= totalDebt(state, pid)) return err('You can still cover this. Raise funds first.');
      doBankrupt(state, p); return ok();
    case 'trade': {
      if (state.auction) return err('Wait for the auction to finish.');
      const tr = { give: normSide(it.give), want: normSide(it.want) };
      const why = tradeProblem(state, pid, it.to, tr); if (why) return err(why);
      state.trades = state.trades.filter(x => x.from !== pid);
      state.trades.push({ id: ++state.tradeSeq, from: pid, to: it.to, ...tr });
      p.offerRound = state.round;
      say(state, `${p.name} offers ${nameOf(state, it.to)} a trade.`, 'info', pid);
      fx(state, { k: 'offer', a: pid, b: it.to, id: state.tradeSeq }); return ok();
    }
    case 'tradeAccept': {
      if (state.auction) return err('Wait for the auction to finish.');
      const tr = state.trades.find(x => x.id === it.id && x.to === pid); if (!tr) return err('That offer is gone.');
      state.trades = state.trades.filter(x => x !== tr);
      const why = tradeProblem(state, tr.from, tr.to, tr);
      if (why) { say(state, `${nameOf(state, tr.from)}'s offer to ${p.name} falls through.`, 'info', pid); fx(state, { k: 'notrade', a: tr.from, b: tr.to, why: 'broken', note: why }); state.v++; return err('That trade no longer works. ' + why); }
      doTrade(state, tr); settle(state); return ok();
    }
    case 'tradeDecline': {
      const tr = state.trades.find(x => x.id === it.id && (x.to === pid || x.from === pid)); if (!tr) return err('That offer is gone.');
      state.trades = state.trades.filter(x => x !== tr);
      say(state, tr.to === pid ? `${p.name} turns down ${nameOf(state, tr.from)}'s offer.` : `${p.name} withdraws an offer.`, 'info', pid);
      fx(state, { k: 'notrade', a: tr.from, b: tr.to, why: tr.to === pid ? 'declined' : 'withdrawn' });
      return ok();
    }
    default: return err('Unknown action.');
  }
}

function endedIntent(state, pid, it) {
  if (it.k === 'reveal') {
    if (pid !== state.captain && pid !== '#host') return err('Only the host phone can skip the awards.');
    state.revealed = true; return ok();
  }
  if (it.k !== 'again') return err('The game is over.');
  if (pid !== state.captain && pid !== '#host') return err('Only the host phone can set up a new game.');
  state.phase = 'lobby'; state.turn = null; state.owned = {}; state.round = 0; state.standings = null; state.endWhy = null; state.called = null;
  state.log = []; state.fx = []; state.debts = []; state.trades = []; state.auction = null; state.bank = 0; state.awards = null; state.due = 0; state.paused = false; state.pausedAt = 0; state.story = null; state.revealed = true; state.warm = null; state.goals = null; state.omen = null; state.pot = 0;
  for (const p of state.players) Object.assign(p, { cash: 0, pos: 0, inMists: false, mistTurns: 0, lanterns: 0, out: false, outAt: 0, falls: 0, since: null, recap: null, st: null, pass: {} });
  return ok();
}

// The houses that play after `from`, in order, so the table can see who should get ready. In the last round
// that is only the houses still to play in it: when the round ends, so does the game.
export function upNext(state, from = state.turn && state.turn.p, n = 3) {
  const ps = state.players, cur = ps.findIndex(p => p.id === from), out = []; if (cur < 0 || state.phase !== 'playing') return out;
  const last = !!state.maxRounds && state.round >= state.maxRounds;
  for (let k = 1; k < ps.length && out.length < n; k++) { if (last && cur + k >= ps.length) break; const p = ps[(cur + k) % ps.length]; if (!p.out) out.push(p); }
  return out;
}

// Is there anything this house could still build or redeem on its turn? If not, the turn can end itself.
export function canImprove(state, pid) { return stopsOf(state, pid).some(id => !whyNotBuild(state, pid, id) || !whyNotUnmortgage(state, pid, id)); }
// A line for the chronicle from outside the rules, such as the host's turn clock.
export function note(state, text, kind = 'info', pid = null) { say(state, text, kind, pid); state.v++; }

// The round the captain may call the last. It makes the round now being played the final one, so every house
// ends on the same number of turns, and it can be called off again for as long as the game is still running.
function callLast(state, pid, it) {
  if (pid !== state.captain && pid !== '#host') return err('Only the host phone can call the last round.');
  if (state.phase !== 'playing') return err('There is no game to end yet.');
  if (it.on === false) {
    if (!state.called) return err('Nobody has called the last round.');
    state.maxRounds = state.called.was; state.called = null;
    say(state, state.maxRounds ? `The last round is called off. The game runs to round ${state.maxRounds} again.` : 'The last round is called off. The game has no round limit again.', 'info');
    fx(state, { k: 'playon', to: state.maxRounds });
    return ok();
  }
  if (state.maxRounds && state.round >= state.maxRounds) return err('This is already the last round.');
  const who = getP(state, pid);
  state.called = { was: state.maxRounds || 0, r: state.round };
  state.maxRounds = state.round;
  say(state, `${who ? who.name : 'The table'} calls the last round. When every player has had their turn this round, the richest player wins.`, 'warn');
  fx(state, { k: 'lastcall', r: state.round });
  return ok();
}

// A house that is holding its roll button down is shaking the dice: the big screen rattles them until it lets go.
// This changes nothing in the game. It only says who is shaking.
function shakeIntent(state, pid, it) {
  const t = state.turn;
  if (state.phase !== 'playing' || !t || t.p !== pid || t.stage !== 'roll') { if (state.shake === pid) state.shake = null; return err('It is not your roll.'); }
  state.shake = it.on && !state.paused ? pid : null; state.shakeAt = NOW; return ok();
}

// Speed, jingles and pause belong to the table, not to a turn, so they work in any phase.
function tableIntent(state, pid, it, now) {
  const seated = pid === '#host' || !!getP(state, pid);
  if (it.k === 'speed') {
    if (pid !== state.captain && pid !== '#host') return err('Only the host phone can change the speed.');
    if (!RULES.speeds[it.v]) return err('Unknown speed.');
    state.speed = it.v; return ok();
  }
  // What the big screen shows is the table's business too. The host phone sets it, so nobody has to touch the screen:
  // larger text, Calm, sound, and showing the join code again. null means "as the screen would choose by itself".
  if (it.k === 'screen') {
    const sc = state.screen || (state.screen = { big: null, calm: null, mute: null, music: null, fx: null, qr: 0 });
    // Sound is everyone's: any seated player may turn the background music or the sound effects off, or on again, from
    // their own phone. Turning either on also lifts a mute set at the screen itself.
    if (it.what === 'fx' || it.what === 'music') {
      if (pid !== '#host' && !state.players.some(p => p.id === pid)) return err('Take a seat first.');
      sc[it.what] = !!it.v; if (it.v) sc.mute = false; return ok();
    }
    if (pid !== state.captain && pid !== '#host') return err('Only the host phone can change the big screen.');
    if (it.what === 'big' || it.what === 'calm' || it.what === 'mute' || it.what === 'music') { sc[it.what] = !!it.v; return ok(); }
    if (it.what === 'qr') { sc.qr = it.v === false ? 0 : now; return ok(); }
    return err('Unknown screen setting.');
  }
  // Any seated person can take over as host, for the evening the host phone runs out of battery or goes home.
  if (it.k === 'hostTake') {
    const p = getP(state, pid); if (!p || p.bot) return err('Take a seat first.');
    if (state.captain !== pid) { state.captain = pid; say(state, `${p.name}’s phone is now the host.`, 'warn'); }
    return ok();
  }
  // The host phone can close the table: the big screen opens a fresh one with a new code.
  if (it.k === 'closeTable') {
    if (pid !== state.captain && pid !== '#host') return err('Only the host phone can close the table.');
    state.closed = now; return ok();
  }
  if (it.k === 'jingles') {
    if (pid !== state.captain && pid !== '#host') return err('Only the host phone can change the jingles.');
    if (!RULES.jingles[it.v]) return err('Unknown jingle setting.');
    state.jingles = it.v; return ok();
  }
  if (!seated) return err('You are not seated at this table.');
  if (state.phase !== 'playing') return err('There is nothing to pause yet.');
  const on = !!it.on; if (on === !!state.paused) return ok();
  if (on) { state.paused = true; state.pausedAt = now; state.pausedBy = pid === '#host' ? null : pid; state.shake = null; }
  else {
    const gap = Math.max(0, now - (state.pausedAt || now));
    if (state.auction) state.auction.ends += gap;
    if (state.due) state.due += gap;
    state.pausedMs = (state.pausedMs || 0) + gap;
    if (state.turn && state.turn.card) state.turn.card.at = (state.turn.card.at || now) + gap; // a card lying face down waits out the pause too
    state.paused = false; state.pausedAt = 0; state.pausedBy = null; state.resumedGap = gap;
  }
  return ok();
}

// The one entry point. pid is a seated player id, or '#host' for the host screen itself.
export function applyIntent(state, pid, intent, now = Date.now()) {
  NOW = now;
  if (!intent || typeof intent.k !== 'string') return err('Unknown action.');
  let res;
  try {
    if (intent.k === 'speed' || intent.k === 'jingles' || intent.k === 'pause' || intent.k === 'screen' || intent.k === 'closeTable' || intent.k === 'hostTake') res = tableIntent(state, pid, intent, now);
    else if (intent.k === 'lastRound') res = callLast(state, pid, intent);
    else if (intent.k === 'shake') res = shakeIntent(state, pid, intent);
    else if (state.paused && state.phase === 'playing' && intent.k !== 'auto') res = err('The game is paused.');
    else if (state.phase === 'lobby') res = lobbyIntent(state, pid, intent);
    else if (state.phase === 'playing') res = playIntent(state, pid, intent);
    else res = endedIntent(state, pid, intent);
    if (res.ok && state.phase === 'playing') checkGoals(state, pid);
  } catch (e) {
    res = err('Something went wrong with that action.'); res.crash = String(e && e.stack || e);
  }
  if (res.ok) state.v++;
  return res;
}
