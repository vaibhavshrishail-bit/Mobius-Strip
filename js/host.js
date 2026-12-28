// The host screen owns the game. It applies intents from phones, runs rival houses and
// auction clocks, and sends the latest state back out.
import { createGame, applyIntent, tick, publicState, getP, waitingOn, canImprove, note } from './engine.js?v=fe77e36f';
import { botIntent, stewardIntent } from './bot.js?v=fe77e36f';
import { store, claudeDb } from './net.js?v=fe77e36f';
import { moveMs, RULES, speedX } from './data.js?v=fe77e36f';

// The pause between rounds, when the big screen shows how every house stands.
export const ROUND_BEAT = 2800;
// How long each event plays on the big screen at Normal speed. Rivals wait for these before acting,
// and phones use them to know when the big screen has caught up.
export function fxBase(f) {
  switch (f.k) {
    case 'open': return (Object.keys(f.dealt || {}).length ? 9000 : 4000) + (f.tonight ? 7000 : 0); // tonight's goals and omen are read with the opening, and they decide how a house plays, so they get the time
    case 'turn': return 1000 + (f.nr ? ROUND_BEAT : 0);
    case 'dice': return 1500;
    case 'move': return f.jump ? 1200 : moveMs(f.from, f.steps) + 350;
    case 'land': return f.kind === 'free' ? 1700 : f.kind === 'pass' || f.kind === 'home' ? 1300 : f.kind === 'passage' ? 2400 : 1600;
    case 'card': return 5200;
    case 'toll': case 'levy': return f.amt <= 50 ? 950 : 2400;
    case 'buy': return 1450;
    case 'sold': return 1900;
    case 'nosale': return 1800;
    case 'auction': return 900;
    case 'build': return 1500;
    case 'mists': return 2000;
    case 'stuck': case 'free': case 'gate': return 1600;
    case 'cash': return f.why === 'stipend' ? (f.again ? 1300 : 2200) : f.why === 'exchange' ? 1600 : f.why === 'omen' ? 2200 : 0;
    case 'goal': return 3000;
    case 'goalsopen': return f.awards && f.awards.length ? 9000 : 7000; // half-time is read, not glanced at
    case 'cardfx': return 3000;
    case 'debt': return 2000;
    case 'trade': return 3400;
    case 'notrade': return f.why === 'withdrawn' ? 0 : 2000;
    case 'bankrupt': return 3400;
    case 'lastcall': return 3600;
    case 'draw': return 1100;
    case 'realm': return 3800;
    case 'playon': return 2400;
    default: return 0;
  }
}
export const fxTime = (f, x = 1) => {
  const time = Math.round(fxBase(f) * x);
  return f.k === 'goalsopen' ? Math.min(12000, Math.max(f.awards && f.awards.length ? 8000 : 6000, time)) : time;
};

export class Host {
  constructor({ code, link, state, onChange, lonely }) {
    this.code = code; this.link = link;
    this.state = state || createGame(code);
    this.state.alias = this.state.alias || {};
    this.state.lonely = lonely ? Date.now() : 0;
    this.state.epoch = Math.random().toString(36).slice(2, 8);
    this.onChange = onChange || (() => {});
    this.busyUntil = 0; this.nextBot = 0; this.lastFx = this.state.seq;
    this.savedAt = 0; this.dbAt = 0; this.dbBusy = false;
    this.waitKey = null; this.late = false; this.away = {};
    link.onMessage((dir, msg) => { if (dir === 'up') this.hear(msg); });
    this.timers = [setInterval(() => this.clock(), 250), setInterval(() => this.beat(), 4000)];
    this.openedAt = Date.now(); this.heard = 0;
    // While a game waits alone for its people, the time it was last alive is kept, so reloading the screen cannot keep it for ever.
    const prev = store.get('gc-last-host'); this.lastSeen = this.state.lonely && prev && prev.code === code ? (prev.seen || prev.at || 0) : 0;
    this.mark(this.openedAt);
    this.broadcast();
  }

  hear(m) {
    if (!m || typeof m !== 'object' || typeof m.c !== 'string') return;
    this.heard = Date.now(); // a phone is out there
    const who = getP(this.state, this.state.alias[m.c] || m.c), seated = !!who && !who.bot;
    // A game that came back on a reloaded screen is "lonely" until someone who is in it turns up.
    if (seated && this.state.lonely) { this.state.lonely = 0; this.state.v++; this.changed(); }
    if (m.t === 'hello') return this.broadcast();
    if (m.t !== 'intent' || !Number.isFinite(m.n)) return;
    if (m.n <= (this.state.acks[m.c] || 0)) return this.broadcast();
    this.state.acks[m.c] = m.n;
    const it = m.i || {};
    // While a game is lonely, a phone that is not in it may close it for a fresh table. Once anyone from the game is back, only the host phone can.
    const res = it.k === 'claim' ? this.claim(m.c, it.id) : it.k === 'closeTable' && this.state.lonely && !seated ? this.setAside() : applyIntent(this.state, this.state.alias[m.c] || m.c, it, Date.now());
    if (!res.ok) this.link.send('down', { t: 'nack', c: m.c, n: m.n, err: res.err }); else delete this.away[this.state.alias[m.c] || m.c];
    this.changed();
  }

  setAside() { this.state.closed = Date.now(); this.state.v++; return { ok: true }; }
  mark(now) { if (!(this.state.lonely && this.lastSeen)) this.lastSeen = now; store.set('gc-last-host', { code: this.code, at: this.openedAt, seen: this.lastSeen }); }

  // A phone that lost its seat (new browser, cleared storage) can take it back by name.
  claim(c, id) {
    const p = getP(this.state, id);
    if (!p || String(id).startsWith('bot-')) return { ok: false, err: 'That seat cannot be claimed.' };
    for (const k of Object.keys(this.state.alias)) if (this.state.alias[k] === id || k === c) delete this.state.alias[k];
    if (c !== id) this.state.alias[c] = id;
    p.bot = false; this.state.lonely = 0; this.state.v++;
    return { ok: true };
  }

  // Used by the host screen itself and by pass-and-play controllers.
  act(pid, intent) {
    const res = applyIntent(this.state, pid, intent, Date.now());
    if (res.ok) { delete this.away[pid]; this.changed(); }
    return res;
  }

  changed() {
    let add = 0;
    const x = speedX(this.state); let lot = false;
    for (const f of this.state.fx) if (f.n > this.lastFx) { add += fxTime(f, x); this.lastFx = f.n; if (f.k === 'auction') lot = true; }
    if (add) this.busyUntil = Math.max(this.busyUntil, Date.now()) + add;
    // An auction's clock starts once the big screen has shown the lot, not while it is still playing the move that led there.
    if (lot && this.state.auction && !this.state.auction.high) this.state.auction.ends = Math.max(Date.now(), this.busyUntil) + (this.peopleBidding() ? RULES.auctionOpenMs : 3500 * x);
    if (this.state.resumedGap) { const gap = this.state.resumedGap; delete this.state.resumedGap; if (this.busyUntil > Date.now() - gap) this.busyUntil += gap; this.nextBot += gap; }
    this.setDue();
    this.persist(); this.broadcast(); this.onChange(this.state);
  }
  // The turn clock. Whenever the people being waited on change, a fresh deadline starts once the big
  // screen has finished showing what just happened. Someone whose steward has already moved for them
  // twice in a row is treated as away and gets a short clock until they act again.
  setDue() {
    const s = this.state, pace = RULES.paces[s.pace] || RULES.paces.steady;
    const who = s.phase === 'playing' && !s.auction && s.turn ? waitingOn(s).filter(id => { const p = getP(s, id); return p && !p.bot; }) : [];
    const key = who.length ? [who.join(','), s.turn.p, s.turn.stage, s.turn.rolls, s.round, s.debts.length, pace.secs].join('|') : '';
    if (key === this.waitKey) return;
    this.waitKey = key; this.late = false;
    const secs = !key || !pace.secs ? 0 : who.every(id => this.away[id] >= 2) ? Math.min(pace.secs, 15) : pace.secs;
    s.due = secs ? Math.max(Date.now(), this.busyUntil) + secs * 1000 : 0;
  }
  // Is anyone who could still bid a person? When only rival houses are left in an auction it is hurried along.
  peopleBidding() { const s = this.state; return !!s.auction && waitingOn(s).some(id => { const p = getP(s, id); return p && !p.bot; }); }
  broadcast() { this.link.send('down', { t: 'state', s: { ...publicState(this.state), hostTime: Date.now(), readyAt: this.busyUntil } }); }
  beat() { this.link.send('down', { t: 'beat', v: this.state.v }); this.persist(true); }

  clock() {
    const now = Date.now(), s = this.state, x = speedX(s);
    if (s.paused) return;
    if (tick(s, now)) return this.changed();
    if (s.phase !== 'playing') return;
    // A turn with nothing left to decide ends by itself.
    const t = s.turn;
    if (t && t.stage === 'done' && !s.auction && !s.debts.length && now > this.busyUntil + 900 * x) {
      const p = getP(s, t.p);
      if (p && !p.bot && !canImprove(s, p.id) && !s.trades.some(x => x.to === p.id)) { if (applyIntent(s, p.id, { k: 'endTurn' }, now).ok) this.changed(); return; }
    }
    // A card left face down turns itself over, so a house that is not looking at its phone never holds the table up.
    if (t && t.stage === 'card' && t.card && !s.auction && !s.debts.length && now > Math.max(this.busyUntil, t.card.at || 0) + RULES.flipMs * Math.min(x, 1.2)) {
      const p = getP(s, t.p);
      if (p && !p.bot) { if (applyIntent(s, p.id, { k: 'flip' }, now).ok) this.changed(); return; }
    }
    // The clock has run out: each steward makes the one move the table is waiting for.
    if (s.due && now > s.due && !s.auction) {
      let moved = false;
      for (const id of waitingOn(s)) {
        const p = getP(s, id), it = p && !p.bot ? stewardIntent(s, id, this.late) : null;
        if (!it) continue;
        note(s, `Time is up. ${p.name}'s steward makes the move.`, 'late', id);
        if (applyIntent(s, id, it, now).ok) { this.away[id] = (this.away[id] || 0) + 1; moved = true; }
      }
      if (moved) return this.changed();
      const secs = (RULES.paces[s.pace] || RULES.paces.steady).secs || 60;
      this.late = true; s.due = now + secs * 1000; this.broadcast();
      return;
    }
    if (now < this.nextBot) return;
    const bidding = !!s.auction, people = bidding && this.peopleBidding();
    if (now < this.busyUntil + (bidding ? 0 : 250 * x)) return;
    for (const p of s.players) {
      if (!p.bot || p.out) continue;
      const it = botIntent(s, p.id); if (!it) continue;
      this.nextBot = now + (bidding ? (people ? 900 + Math.random() * 1100 : (500 + Math.random() * 400) * x) : (350 + Math.random() * 350) * x);
      const res = applyIntent(s, p.id, it, now);
      // With no person left to bid, the hammer falls soon after the last rival bid.
      if (res.ok && s.auction && !this.peopleBidding()) s.auction.ends = Math.min(s.auction.ends, now + 3000 * x);
      if (res.ok) this.changed();
      return;
    }
  }

  persist(lazy) {
    const now = Date.now();
    if (now - this.savedAt > (lazy ? 4000 : 800)) { this.savedAt = now; store.set('gc-host-' + this.code, this.state); this.mark(now); }
    if (now - this.dbAt > 15000 && !this.dbBusy && this.state.v !== this.dbV) {
      this.dbAt = now; this.dbBusy = true; const v = this.state.v;
      claudeDb().then(db => db && db.doc('tables/' + this.code).set({ v, round: this.state.round, phase: this.state.phase, at: now, state: JSON.stringify(this.state) }))
        .then(() => { this.dbV = v; }).catch(() => {}).finally(() => { this.dbBusy = false; });
    }
  }

  stop() { this.timers.forEach(clearInterval); store.set('gc-host-' + this.code, this.state); }
}

// How long ago the table this screen last showed was still being saved (it is saved every few seconds while open).
export function savedAge() { const last = store.get('gc-last-host'); return last && last.code ? Date.now() - (last.seen || last.at || 0) : Infinity; }
export function savedTable() {
  const last = store.get('gc-last-host');
  if (!last || !last.code || Date.now() - last.at > 36 * 3600 * 1000) return null;
  const state = store.get('gc-host-' + last.code);
  if (!state || !state.players || !state.players.length) return null;
  return state;
}
