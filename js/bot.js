// Rival houses: a simple, readable AI that plays by the same intents as people.
import { STOPS, RULES, REALMS, OWNABLE, GATES, WORKS, REALM_STOPS, GOALS, twinOf } from './data.js?v=562b60e1';
import { getP, hasDebt, totalDebt, liquidationValue, stopsOf, whyNotBuild, whyNotUnmortgage, unmortgageCost, buildCost, tradeProblem, goalAt, gateChoices, neededBy, tollFor, tollFree, hasGoal, underdogBonus } from './engine.js?v=562b60e1';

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
// The goals this house can still win, with what each would pay it: the full prize, or half under Second Prize once
// another house has taken the first.
// A house wins one goal a game, so one that has its prize stops chasing. A house in the smaller half of the table
// has more to gain from a prize than from one more stop, and weighs it so.
function openGoals(state, pid) {
  if (!state.goals || hasGoal(state, pid)) return [];
  const hunger = underdogBonus(state, pid) > 0 ? 1.4 : 1;
  return state.goals.filter(g => !g.by || (state.omen === 'second' && !g.by2)).map(g => ({ g, prize: GOALS[g.id].prize * (g.by ? 0.5 : 1) * hunger }));
}
const chasing = (state, pid, id) => openGoals(state, pid).find(x => x.g.id === id);
// How much closer holding a stop would bring this house to a goal, in Lumens. A stop that would undo progress,
// such as a second stop in a realm under Light Touch, comes out below nothing.
function goalPull(state, pid, id, via) {
  const open = openGoals(state, pid); if (!open.length) return 0;
  const had = state.owned[id], before = open.map(x => goalAt(state, pid, x.g)); let pull = 0;
  state.owned[id] = { o: pid, lv: 0, m: false, via };
  try {
    open.forEach((x, i) => { const a = goalAt(state, pid, x.g), b = before[i]; if (a.n > b.n) pull += a.n >= a.of ? x.prize * 0.8 : x.prize * 0.3 * (a.n - b.n) / Math.max(1, a.of - b.n); else if (a.n < b.n) pull -= x.prize * 0.3; });
  } finally { if (had) state.owned[id] = had; else delete state.owned[id]; }
  return pull;
}
// What winning this lot would count for beyond holding the stop: the auction goals look at how it was won.
function hammerPull(state, pid, a, next) {
  const s = STOPS[a.stop], st = getP(state, pid).st || {}; let pull = 0;
  for (const { g, prize } of openGoals(state, pid)) {
    if (g.id === 'gavel') pull += prize * ((st.wins || 0) + 1 >= g.of ? 0.8 : 0.3);
    else if (g.id === 'spoiler' && neededBy(state, a.stop, pid)) pull += prize * 0.8;
    else if (g.id === 'sale' && s.type !== 'hold') pull += prize * 0.8;
    else if (g.id === 'market' && a.from === 'exchange') pull += prize * ((st.market || 0) + 1 >= g.of ? 0.8 : 0.3);
    else if (g.id === 'lean' && underdogBonus(state, pid) > 0) pull += prize * ((st.lean || 0) + 1 >= g.of ? 0.8 : 0.3);
    else if (g.id === 'march') pull += prize * 0.25;
  }
  return pull;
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
  for (const id of mine) {
    const s = STOPS[id];
    if (s.type !== 'hold' || whyNotBuild(state, p.id, id)) continue;
    if (p.cash - buildCost(s) < keep) continue;
    const lv = state.owned[id].lv, score = (s.rent[lv + 1] - (lv ? s.rent[lv] : s.rent[0] * 2)) / buildCost(s);
    if (!best || score > best.score) best = { id, score };
  }
  return best ? { k: 'build', stop: best.id } : null;
}

// A whole realm is priced by what it can do, not only by what its stops cost: a pair of dear stops is cheap
// to finish and cheap to build on, so its last stop is worth about half its citadel toll to either side.
const topToll = (r) => Math.max(...REALM_STOPS[r].map(id => STOPS[id].rent[5]));

// Once every few rounds a rival tries to buy the last stop of a realm it nearly holds.
function proposal(state, p) {
  if (state.trades.some(t => t.from === p.id || t.to === p.id)) return null;
  if (p.offerRound != null && state.round - p.offerRound < 3) return null;
  for (const r of Object.keys(REALM_STOPS)) {
    const set = REALM_STOPS[r], mine = set.filter(id => state.owned[id] && state.owned[id].o === p.id);
    if (mine.length !== set.length - 1) continue;
    const want = set.find(id => !mine.includes(id)), o = state.owned[want];
    if (!o || set.some(id => state.owned[id] && state.owned[id].lv > 0)) continue;
    const owner = getP(state, o.o); if (!owner || owner.out) continue;
    const total = set.reduce((a, id) => a + STOPS[id].price, 0);
    const cash = Math.ceil((STOPS[want].price * 1.4 + Math.max(total * 0.95, topToll(r) * 0.58) + 30) / 10) * 10;
    if (p.cash - cash >= 100) return { k: 'trade', to: owner.id, give: { cash, stops: [], lanterns: 0 }, want: { cash: 0, stops: [want], lanterns: 0 } };
  }
  return null;
}

function judgeTrade(state, me, tr) {
  // I am tr.to: I receive tr.give and hand over tr.want.
  let gain = tr.give.cash - tr.want.cash + 40 * (tr.give.lanterns - tr.want.lanterns);
  for (const id of tr.give.stops) gain += stopValue(state, me, id, tr.give.stops);
  for (const id of tr.want.stops) gain -= stopValue(state, me, id);
  const realms = new Set(tr.want.stops.filter(id => STOPS[id].type === 'hold').map(id => STOPS[id].realm));
  for (const r of realms) {
    const after = REALM_STOPS[r].every(id => tr.want.stops.includes(id) || (state.owned[id] && state.owned[id].o === tr.from));
    if (after) gain -= Math.max(REALM_STOPS[r].reduce((a, id) => a + STOPS[id].price, 0) * 0.9, topToll(r) * 0.55);
  }
  return gain >= 25;
}

// Returns the next intent this rival wants to send, or null if it has nothing to do.
export function botIntent(state, pid) {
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
    const cap = Math.min(p.cash - reserve(state, pid) * 0.5, (stopValue(state, pid, a.stop) + goalPull(state, pid, a.stop, 'auction')) * mood + hammerPull(state, pid, a, next));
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
      return (t.rolls === 0 && proposal(state, p)) || manage(state, p) || { k: 'roll' };
    }
    case 'buy': {
      const s = STOPS[t.offer], pull = goalPull(state, pid, s.id, 'buy'), v = stopValue(state, pid, s.id) + pull;
      if (pull < 0 && v < s.price * 0.85) return { k: 'decline' }; // it would undo a goal this house is part-way to
      // A stop that is nothing special to this house can be worth more let go: for the goals that pay for passing,
      // for the fee under Finder's Fee, or to keep a purse that is nearly full.
      if (v < s.price * 1.25 && pull <= 0 && p.cash >= s.price) {
        const roll = (why) => hash(pid + ':' + why + ':' + s.id + ':' + state.round);
        if (chasing(state, pid, 'walk') && roll('walk') < 0.6) return { k: 'decline' };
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
