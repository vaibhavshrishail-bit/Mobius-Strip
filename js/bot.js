// Rival houses: a simple, readable AI that plays by the same intents as people.
import { STOPS, RULES, REALMS, OWNABLE, GATES, WORKS, REALM_STOPS, GOALS, twinOf } from './data.js?v=44ccdc7e';
import { getP, hasDebt, totalDebt, liquidationValue, stopsOf, whyNotBuild, whyNotUnmortgage, unmortgageCost, buildCost, tradeProblem, goalAt, goalPrize, wonGoal, passesOn, gateChoices, neededBy, tollFor, tollFree, underdogBonus, goalAhead, wonList } from './engine.js?v=44ccdc7e';

function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }

// What a stop is worth to this house, given who holds its neighbours. `extra` = stops it would also gain.
export function stopValue(state, pid, id, extra = []) {
  const s = STOPS[id], o = state.owned[id];
  let v = s.price;
  if (o && o.m) v *= 0.6;
  const mineHas = (x) => x !== id && ((state.owned[x] && state.owned[x].o === pid) || extra.includes(x));
  if (s.type === 'hold') {
    const set = REALM_STOPS[s.realm], mine = set.filter(mineHas).length;
    if (mine === set.length - 1) v *= 2.1;
    else if (mine >= 1) v *= 1.3;
    else {
      const owners = set.filter(x => x !== id).map(x => state.owned[x] && state.owned[x].o);
      if (owners.every(x => x && x !== pid && x === owners[0])) v *= 1.35;
    }
  } else if (s.type === 'gate') v *= 1 + 0.22 * GATES.filter(mineHas).length;
  else if (s.type === 'works') v *= 0.8 + 0.3 * WORKS.filter(mineHas).length;
  // A stop is worth a little more when it would shield this house from a rival's twin.
  const tw = state.owned[twinOf(id)];
  if (tw && tw.o !== pid && !tw.m) v *= 1.08;
  return v;
}

// ---------- tonight's goals ----------
// The goals this house has not won yet, with what each would pay it now. Under The Tithe Pot the next goal reached
// carries the pot, so every open goal is worth that much more.
function openGoals(state, pid) {
  if (!state.goals) return [];
  const pot = state.omen === 'pot' ? (state.pot || 0) : 0;
  // Which half of the table a house is in is worked out once for each decision: it means weighing every house.
  let keen = KEEN && KEEN.get(pid);
  if (!keen) { keen = underdogBonus(state, pid) > 0 ? BOT.hunger : 1; if (KEEN) KEEN.set(pid, keen); }
  // Before the goals open, a goal another house already meets is worth the later share: that house is first in line.
  const worth = (g) => { const prize = goalPrize(state, g, pid); if (prize <= 0 || state.goalsOpened || wonList(g).length) return prize; const first = goalAhead(state, g)[0]; return first && first !== pid ? Math.round(prize * RULES.goalLater / 5) * 5 : prize; };
  return state.goals.map(g => ({ g, prize: worth(g) })).filter(x => x.prize > 0).map(x => ({ g: x.g, prize: (x.prize + pot) * keen }));
}
const chasing = (state, pid, id) => openGoals(state, pid).find(x => x.g.id === id);
// What the open goals are worth to this house as things stand: the prize for one it has reached, and a share of
// it for one it is part of the way to. Free passage in hand counts toward Safe Conduct before it is used.
const PART = 0.35;
// A house in the smaller half of the table has more to gain from a prize than from one more stop, and weighs it so.
export const BOT = { hunger: 1.3 };
let KEEN = null;
function goalWorth(state, pid) {
  let v = 0;
  for (const { g, prize } of openGoals(state, pid)) {
    const a = goalAt(state, pid, g); let n = a.n;
    v += n >= a.of ? prize : prize * PART * (n / a.of);
  }
  return v;
}
// How much closer holding a stop would bring this house to its goals, in coins. A stop that would undo progress,
// such as a second stop in a realm under Light Touch, comes out below nothing.
function goalPull(state, pid, id, via) {
  if (!openGoals(state, pid).length) return 0;
  const had = state.owned[id], before = goalWorth(state, pid);
  state.owned[id] = { o: pid, lv: 0, m: false, via };
  try { return goalWorth(state, pid) - before; } finally { if (had) state.owned[id] = had; else delete state.owned[id]; }
}
// The same for a count the goals keep: one more stop let go, one more auction won a certain way.
function countPull(state, pid, keys) {
  const p = getP(state, pid); if (!p || !p.st || !openGoals(state, pid).length) return 0;
  const before = goalWorth(state, pid), old = keys.map(k => p.st[k]);
  keys.forEach(k => { p.st[k] = (p.st[k] || 0) + 1; });
  try { return goalWorth(state, pid) - before; } finally { keys.forEach((k, i) => { if (old[i] === undefined) delete p.st[k]; else p.st[k] = old[i]; }); }
}
// What winning this lot would count for beyond holding the stop: the auction goals look at how it was won.
function hammerPull(state, pid, a) {
  const keys = [];
  if (neededBy(state, a.stop, pid)) keys.push('spoil');
  if (underdogBonus(state, pid) > 0) keys.push('lean');
  return countPull(state, pid, keys) + (chasing(state, pid, 'march') ? chasing(state, pid, 'march').prize * 0.25 : 0);
}
// What a trade would do for this house's goals: stops and free passage change hands, and handing a stop over
// counts for the dealing goals. `gets` and `gives` are the two sides as this house sees them.
function tradePull(state, me, other, gets, gives) {
  if (!openGoals(state, me).length) return 0;
  const p = getP(state, me), q = getP(state, other), before = goalWorth(state, me);
  const undo = []; const set = (obj, k, v) => { const had = Object.prototype.hasOwnProperty.call(obj, k), old = obj[k]; undo.push(() => { if (had) obj[k] = old; else delete obj[k]; }); obj[k] = v; };
  try {
    const st = p.st || {};
    if (gives.stops.length) { set(st, 'swaps', (st.swaps || 0) + 1); if (!(st.partners || []).includes(other)) set(st, 'partners', [...(st.partners || []), other]); if (gives.stops.some(id => state.owned[id].via === 'auction')) set(st, 'flip', (st.flip || 0) + 1); }
    for (const id of gives.stops) set(state.owned, id, { ...state.owned[id], o: other, via: 'trade' });
    for (const id of gets.stops) set(state.owned, id, { ...state.owned[id], o: me, via: 'trade' });
    if (gets.passes) { if (!p.pass) set(p, 'pass', {}); set(p.pass, other, (p.pass[other] || 0) + gets.passes); set(st, 'passDeal', { ...(st.passDeal || {}), [other]: true }); }
    if (gives.passes) { if (!q.pass) set(q, 'pass', {}); set(q.pass, me, (q.pass[me] || 0) + gives.passes); }
    return goalWorth(state, me) - before;
  } finally { while (undo.length) undo.pop()(); }
}
// What free passage on another house's stops is worth: the toll an average landing there would cost, for each
// passage, with later ones counting for less because the game may end before they are used.
function passValue(state, holder, grantor, n) {
  if (!n) return 0;
  const ids = stopsOf(state, grantor).filter(id => !tollFree(state, id)); if (!ids.length) return 0;
  const avg = ids.reduce((a, id) => a + tollFor(state, holder, id, 7), 0) / ids.length;
  let v = 0; for (let k = 0; k < n; k++) v += avg * 0.7 * Math.pow(0.8, k);
  return v;
}

function reserve(state, pid) {
  let worst = 0;
  for (const id of OWNABLE) { const o = state.owned[id]; if (o && o.o !== pid && !o.m && STOPS[id].type === 'hold') worst = Math.max(worst, o.lv > 0 ? STOPS[id].rent[o.lv] : STOPS[id].rent[0] * 2); }
  return Math.max(120, Math.min(600, worst));
}

function manage(state, p) {
  const keep = reserve(state, p.id);
  const mine = stopsOf(state, p.id);
  for (const id of mine) {
    if (!whyNotUnmortgage(state, p.id, id) && p.cash - unmortgageCost(STOPS[id], state) >= keep + 150) return { k: 'unmortgage', stop: id };
  }
  let best = null;
  // While building would close the goals to this house, it waits as long as they are worth more than the building.
  const holdOff = RULES.goalBar === 'built' && !mine.some(id => state.owned[id].lv > 0) ? goalWorth(state, p.id) : 0;
  for (const id of mine) {
    const s = STOPS[id];
    if (s.type !== 'hold' || whyNotBuild(state, p.id, id)) continue;
    if (holdOff > topToll(s.realm) * 0.1 * Math.max(1, (state.maxRounds || state.round + 10) - state.round)) continue;
    if (p.cash - buildCost(s) < keep) continue;
    const lv = state.owned[id].lv, score = (s.rent[lv + 1] - (lv ? s.rent[lv] : s.rent[0] * 2)) / buildCost(s);
    if (!best || score > best.score) best = { id, score };
  }
  return best ? { k: 'build', stop: best.id } : null;
}

// A whole realm is priced by what it can do, not only by what its stops cost: a pair of dear stops is cheap
// to finish and cheap to build on, so its last stop is worth about half its citadel toll to either side.
const topToll = (r) => Math.max(...REALM_STOPS[r].map(id => STOPS[id].rent[5]));

// A rival proposes trades to other rivals. It does not put offers in front of people unless the table is set to
// allow it; it still answers any offer a person makes to it.
const mayAsk = (q) => RULES.rivalOffers === 'all' || !!q.bot;
// Once every few rounds a rival tries to buy the last stop of a realm it nearly holds.
function proposal(state, p) {
  if (state.trades.some(t => t.from === p.id || t.to === p.id)) return null;
  if (p.offerRound != null && state.round - p.offerRound < 3) return null;
  for (const r of Object.keys(REALM_STOPS)) {
    const set = REALM_STOPS[r], mine = set.filter(id => state.owned[id] && state.owned[id].o === p.id);
    if (mine.length !== set.length - 1) continue;
    const want = set.find(id => !mine.includes(id)), o = state.owned[want];
    if (!o || set.some(id => state.owned[id] && state.owned[id].lv > 0)) continue;
    const owner = getP(state, o.o); if (!owner || owner.out || !mayAsk(owner)) continue;
    const total = set.reduce((a, id) => a + STOPS[id].price, 0);
    // Finishing a realm can close the goals to this house. It waits while they are worth more to it than the realm.
    if (RULES.goalBar && goalWorth(state, p.id) > Math.max(total * 0.95, topToll(r) * 0.58)) continue;
    const cash = Math.ceil((STOPS[want].price * 1.4 + Math.max(total * 0.95, topToll(r) * 0.58) + 30) / 10) * 10;
    if (p.cash - cash >= 100) return { k: 'trade', to: owner.id, give: { cash, stops: [], lanterns: 0, passes: 0 }, want: { cash: 0, stops: [want], lanterns: 0, passes: 0 } };
  }
  return null;
}

// What a trade is worth to one side, in coins. `gets` and `gives` are the two sides as that house sees them.
function tradeGain(state, me, other, gets, gives) {
  let gain = gets.cash - gives.cash + 40 * (gets.lanterns - gives.lanterns);
  for (const id of gets.stops) gain += stopValue(state, me, id, gets.stops);
  for (const id of gives.stops) gain -= stopValue(state, me, id);
  // Handing over the stop that finishes the other house's realm gives it far more than the stop.
  const realms = new Set(gives.stops.filter(id => STOPS[id].type === 'hold').map(id => STOPS[id].realm));
  for (const r of realms) {
    const after = REALM_STOPS[r].every(id => gives.stops.includes(id) || (state.owned[id] && state.owned[id].o === other));
    if (after) gain -= Math.max(REALM_STOPS[r].reduce((a, id) => a + STOPS[id].price, 0) * 0.9, topToll(r) * 0.55);
  }
  gain += passValue(state, me, other, gets.passes || 0) - passValue(state, other, me, gives.passes || 0);
  return gain + tradePull(state, me, other, gets, gives);
}
// I am tr.to: I receive tr.give and hand over tr.want.
function judgeTrade(state, me, tr) {
  // A truce and nothing else: what one house saves the other gives up, so it is taken when it is about even.
  const only = (x) => x.passes && !x.cash && !x.stops.length && !x.lanterns;
  if (only(tr.give) && only(tr.want)) return passValue(state, me, tr.from, tr.give.passes) + tradePull(state, me, tr.from, tr.give, tr.want) >= 0.8 * passValue(state, tr.from, me, tr.want.passes);
  return tradeGain(state, me, tr.from, tr.give, tr.want) >= 25;
}

// A deal made for a goal's sake: a truce, a stop sold for what it is worth to the buyer, or a stop bought for what
// its holder would take. It is only offered when it moves this house toward a goal and still leaves it better off,
// and only at terms the other house would say yes to if it weighed things the same way.
const looked = new WeakMap();
// When one house needs another's help to reach a goal, the helper is offered a share of what the goal is worth.
const SHARE = 0.4;
function goalDeal(state, p) {
  if (state.trades.some(t => t.from === p.id || t.to === p.id)) return null;
  if (p.offerRound != null && state.round - p.offerRound < 2) return null;
  if (!openGoals(state, p.id).length) return null;
  // The search is not cheap, so a house that found nothing looks again next round, not next turn.
  if (looked.get(p) === state.round) return null; looked.set(p, state.round);
  const me = p.id, none = { cash: 0, stops: [], lanterns: 0, passes: 0 };
  const locked = (id) => STOPS[id].type === 'hold' && REALM_STOPS[STOPS[id].realm].some(r => state.owned[r] && state.owned[r].lv > 0);
  let best = null;
  // A deal has to move this house toward a goal before anything else about it is worked out.
  const helps = (to, give, want) => tradePull(state, me, to, want, give) >= 40;
  const consider = (to, give, want) => {
    const mine = tradeGain(state, me, to, want, give); if (mine < 25 || (best && mine <= best.mine)) return;
    if (tradeGain(state, to, me, give, want) < 25 || tradeProblem(state, me, to, { give, want })) return;
    best = { mine, it: { k: 'trade', to, give, want } };
  };
  for (const q of state.players) {
    if (q.id === me || q.out || !mayAsk(q)) continue;
    const truce = [{ ...none, passes: 3 }, { ...none, passes: 3 }];
    if (helps(q.id, truce[0], truce[1])) consider(q.id, truce[0], truce[1]);
    // free passage bought outright, for what its giver would take
    if (helps(q.id, none, { ...none, passes: 3 })) {
      const fee = Math.ceil(Math.max(25 - tradeGain(state, q.id, me, none, { ...none, passes: 3 }), SHARE * tradePull(state, me, q.id, { ...none, passes: 3 }, none)) / 10) * 10;
      if (fee >= 10 && fee <= p.cash - 100) consider(q.id, { ...none, cash: fee }, { ...none, passes: 3 });
    }
    for (const id of stopsOf(state, me)) {
      if (locked(id) || !helps(q.id, { ...none, stops: [id] }, none)) continue;
      const ask = Math.floor(Math.min(tradeGain(state, q.id, me, { ...none, stops: [id] }, none) - 25, q.cash - 120) / 10) * 10;
      if (ask >= 10) consider(q.id, { ...none, stops: [id] }, { ...none, cash: ask });
    }
    for (const id of stopsOf(state, q.id)) {
      if (locked(id) || !helps(q.id, none, { ...none, stops: [id] })) continue;
      const offer = Math.ceil(Math.max(25 - tradeGain(state, q.id, me, none, { ...none, stops: [id] }), SHARE * tradePull(state, me, q.id, { ...none, stops: [id] }, none)) / 10) * 10;
      if (offer >= 10 && offer <= p.cash - 100) consider(q.id, { ...none, cash: offer }, { ...none, stops: [id] });
    }
  }
  return best && best.it;
}

// Returns the next intent this rival wants to send, or null if it has nothing to do.
export function botIntent(state, pid) {
  KEEN = new Map();
  try { return decide(state, pid); } finally { KEEN = null; }
}
function decide(state, pid) {
  const p = getP(state, pid);
  if (!p || p.out || state.phase !== 'playing') return null;
  const t = state.turn;

  if (!state.auction) {
    const tr = state.trades.find(x => x.to === pid);
    if (tr) return { k: !tradeProblem(state, tr.from, tr.to, tr) && judgeTrade(state, pid, tr) ? 'tradeAccept' : 'tradeDecline', id: tr.id };
  }
  if (hasDebt(state, pid)) {
    if (state.auction) return null;
    return liquidationValue(state, pid) >= totalDebt(state, pid) ? { k: 'raise' } : { k: 'bankrupt' };
  }
  if (state.auction) {
    const a = state.auction;
    if (a.passed.includes(pid) || a.high === pid) return null;
    const mood = 0.72 + 0.4 * hash(pid + ':' + a.stop + ':' + state.round);
    const next = a.high ? a.bid + RULES.bidStep : RULES.minBid;
    // A goal within reach is worth bidding for, on top of what the stop itself is worth.
    let cap = Math.min(p.cash - reserve(state, pid) * 0.5, (stopValue(state, pid, a.stop) + goalPull(state, pid, a.stop, 'auction')) * mood + hammerPull(state, pid, a));
    // Long Way Round: a stop this house sent to auction is worth winning back for anything under its price, and
    // not a coin more on the goal's account.
    if (a.from === 'decline' && a.by === pid && chasing(state, pid, 'long')) { const under = STOPS[a.stop].price - RULES.bidStep; if (next <= under && countPull(state, pid, ['back']) > 0) cap = Math.max(cap, Math.min(under, p.cash)); }
    if (state.omen === 'onebid') {
      // One bid each: no feeling the way up, so a rival names most of what the lot is worth to it and stands by that.
      if ((a.bidders || []).includes(pid)) return { k: 'pass' };
      const one = Math.floor(cap * (0.78 + 0.14 * hash(pid + ':one:' + a.stop)) / 5) * 5;
      return one >= next ? { k: 'bid', amt: one } : { k: 'pass' };
    }
    if (next > cap) return { k: 'pass' };
    // Open at two fifths of what the stop is worth to this house, then raise by a third of the room left,
    // so a contest between rivals is settled in a handful of bids instead of creeping up ten at a time.
    const want = !a.high ? Math.max(next, Math.floor(cap * 0.4 / 10) * 10) : a.bid + Math.max(RULES.bidStep, Math.floor((cap - a.bid) * 0.34 / 10) * 10);
    return { k: 'bid', amt: Math.min(want, Math.floor(cap)) >= next ? Math.min(want, Math.floor(cap)) : next };
  }
  if (t.p !== pid) return null;

  switch (t.stage) {
    case 'card': return { k: 'flip' };
    case 'roll': {
      if (p.inMists) {
        if (chasing(state, pid, 'mist')) return { k: 'roll' }; // walking out on the dice is tonight's goal
        if (p.lanterns > 0) return { k: 'lantern' };
        const open = OWNABLE.filter(id => !state.owned[id]).length;
        if (open > 5 && p.cash >= RULES.bail + 200) return { k: 'bail' };
        return { k: 'roll' };
      }
      return (t.rolls === 0 && (proposal(state, p) || goalDeal(state, p))) || manage(state, p) || { k: 'roll' };
    }
    case 'buy': {
      const s = STOPS[t.offer], pull = goalPull(state, pid, s.id, 'buy'), v = stopValue(state, pid, s.id) + pull;
      if (pull < 0 && v < s.price * 0.85) return { k: 'decline' }; // it would undo a goal this house is part-way to
      // A stop that is nothing special to this house can be worth more let go: for the goals that pay for passing,
      // for the fee under Finder's Fee, or to keep a purse that is nearly full.
      if (v < s.price * 1.25 && pull <= 0 && p.cash >= s.price) {
        // Walk On By: letting this one go is worth a step toward the prize. Take the step when it beats the stop.
        if (chasing(state, pid, 'walk') && countPull(state, pid, ['walked']) > v - s.price) return { k: 'decline' };
        // Long Way Round: send it to auction and try to win it back for less. About an even chance, weighed against what
        // the stop is worth over its price. A rival tries this twice in a game at most, so a table is not kept bidding all night.
        if (chasing(state, pid, 'long') && ((p.st && p.st.walked) || 0) < 2 && countPull(state, pid, ['back']) * 0.5 > v - s.price) return { k: 'decline' };
        // Under Finder's Fee a stop that is not worth its list price to this house is better let go for the fee.
        if (state.omen === 'fee' && v < s.price) return { k: 'decline' };
      }
      const keep = v >= s.price * 1.25 ? 0 : Math.min(reserve(state, pid), 200);
      return p.cash - s.price >= keep ? { k: 'buy' } : { k: 'decline' };
    }
    case 'gate': {
      const to = gateChoices(state, pid), run = chasing(state, pid, 'runner');
      if (t.open) {
        // Open Gates: weigh ending the move at each Waygate. An unclaimed one is a chance to buy, a rival's costs its toll.
        const cost = (g) => { const o = state.owned[g]; return !o ? (p.cash >= STOPS[g].price + 150 ? -40 : 0) : o.o === pid || tollFree(state, g) ? 0 : tollFor(state, pid, g, 7); };
        const best = to.map(g => [cost(g) - (run ? run.prize * 0.8 : 0), g]).sort((x, y) => x[0] - y[0])[0];
        return best && best[0] < cost(p.pos) ? { k: 'gate', to: best[1] } : { k: 'stay' };
      }
      if (run && to.length) return { k: 'gate', to: to[0] };
      const ahead = to.filter(g => g > p.pos);
      return ahead.length ? { k: 'gate', to: ahead[ahead.length - 1] } : { k: 'stay' };
    }
    case 'done':
      return manage(state, p) || { k: 'endTurn' };
    default:
      return null;
  }
}

// When a player's clock runs out, their steward makes only the move the table is waiting for.
// It never trades, never builds, and only admits ruin once the clock has run out twice.
export function stewardIntent(state, pid, late) {
  const p = getP(state, pid);
  if (!p || p.out || state.phase !== 'playing' || state.auction) return null;
  if (hasDebt(state, pid)) return liquidationValue(state, pid) >= totalDebt(state, pid) ? { k: 'raise' } : (late ? { k: 'bankrupt' } : null);
  const t = state.turn; if (!t || t.p !== pid) return null;
  switch (t.stage) {
    case 'roll': return { k: 'roll' };
    case 'buy': { const s = STOPS[t.offer], v = stopValue(state, pid, s.id), keep = v >= s.price * 1.25 ? 0 : Math.min(reserve(state, pid), 200); return p.cash - s.price >= keep ? { k: 'buy' } : { k: 'decline' }; }
    case 'gate': return { k: 'stay' };
    case 'card': return { k: 'flip' };
    case 'done': return { k: 'endTurn' };
    default: return null;
  }
}

// Short label for what a rival is weighing, for the big screen.
export const realmName = (r) => REALMS[r].name;
