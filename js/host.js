// The host screen owns the game. It applies intents from phones, runs rival houses and
// auction clocks, and sends the latest state back out.
import { createGame, applyIntent, tick, publicState, getP } from './engine.js';
import { botIntent } from './bot.js';
import { store, claudeDb } from './net.js';
import { N, HALF_N } from './data.js';

// How long each event plays on the big screen. Rivals wait for these before acting.
export function fxTime(f) {
  switch (f.k) {
    case 'dice': return 1150;
    case 'move': {
      if (f.jump) return 800;
      let twists = 0;
      if (f.steps > 0) for (let i = 1; i <= f.steps; i++) if ((f.from + i) % HALF_N === 0) twists++;
      return Math.min(1900, Math.abs(f.steps) * 150) + 250 + twists * 330;
    }
    case 'card': return 3800;
    case 'toll': case 'buy': return 750;
    case 'sold': case 'nosale': return 950;
    case 'auction': return 500;
    case 'turn': return 450;
    case 'mists': return 650;
    case 'bankrupt': return 1600;
    default: return 0;
  }
}

export class Host {
  constructor({ code, link, state, onChange }) {
    this.code = code; this.link = link;
    this.state = state || createGame(code);
    this.state.alias = this.state.alias || {};
    this.state.epoch = Math.random().toString(36).slice(2, 8);
    this.onChange = onChange || (() => {});
    this.busyUntil = 0; this.nextBot = 0; this.lastFx = this.state.seq;
    this.savedAt = 0; this.dbAt = 0; this.dbBusy = false;
    link.onMessage((dir, msg) => { if (dir === 'up') this.hear(msg); });
    this.timers = [setInterval(() => this.clock(), 250), setInterval(() => this.beat(), 4000)];
    store.set('gc-last-host', { code, at: Date.now() });
    this.broadcast();
  }

  hear(m) {
    if (!m || typeof m !== 'object' || typeof m.c !== 'string') return;
    if (m.t === 'hello') return this.broadcast();
    if (m.t !== 'intent' || !Number.isFinite(m.n)) return;
    if (m.n <= (this.state.acks[m.c] || 0)) return this.broadcast();
    this.state.acks[m.c] = m.n;
    const it = m.i || {};
    const res = it.k === 'claim' ? this.claim(m.c, it.id) : applyIntent(this.state, this.state.alias[m.c] || m.c, it, Date.now());
    if (!res.ok) this.link.send('down', { t: 'nack', c: m.c, n: m.n, err: res.err });
    this.changed();
  }

  // A phone that lost its seat (new browser, cleared storage) can take it back by name.
  claim(c, id) {
    const p = getP(this.state, id);
    if (!p || String(id).startsWith('bot-')) return { ok: false, err: 'That seat cannot be claimed.' };
    for (const k of Object.keys(this.state.alias)) if (this.state.alias[k] === id || k === c) delete this.state.alias[k];
    if (c !== id) this.state.alias[c] = id;
    p.bot = false; this.state.v++;
    return { ok: true };
  }

  // Used by the host screen itself and by pass-and-play controllers.
  act(pid, intent) {
    const res = applyIntent(this.state, pid, intent, Date.now());
    if (res.ok) this.changed();
    return res;
  }

  changed() {
    let add = 0;
    for (const f of this.state.fx) if (f.n > this.lastFx) { add += fxTime(f); this.lastFx = f.n; }
    if (add) this.busyUntil = Math.max(this.busyUntil, Date.now()) + add;
    this.persist(); this.broadcast(); this.onChange(this.state);
  }
  broadcast() { this.link.send('down', { t: 'state', s: publicState(this.state) }); }
  beat() { this.link.send('down', { t: 'beat', v: this.state.v }); this.persist(true); }

  clock() {
    const now = Date.now(), s = this.state;
    if (tick(s, now)) return this.changed();
    if (s.phase !== 'playing' || now < this.nextBot) return;
    const bidding = !!s.auction;
    if (now < this.busyUntil + (bidding ? 0 : 350)) return;
    for (const p of s.players) {
      if (!p.bot || p.out) continue;
      const it = botIntent(s, p.id); if (!it) continue;
      this.nextBot = now + (bidding ? 900 + Math.random() * 1100 : 600 + Math.random() * 500);
      const res = applyIntent(s, p.id, it, now);
      if (res.ok) this.changed();
      return;
    }
  }

  persist(lazy) {
    const now = Date.now();
    if (now - this.savedAt > (lazy ? 4000 : 800)) { this.savedAt = now; store.set('gc-host-' + this.code, this.state); }
    if (now - this.dbAt > 15000 && !this.dbBusy && this.state.v !== this.dbV) {
      this.dbAt = now; this.dbBusy = true; const v = this.state.v;
      claudeDb().then(db => db && db.doc('tables/' + this.code).set({ v, round: this.state.round, phase: this.state.phase, at: now, state: JSON.stringify(this.state) }))
        .then(() => { this.dbV = v; }).catch(() => {}).finally(() => { this.dbBusy = false; });
    }
  }

  stop() { this.timers.forEach(clearInterval); store.set('gc-host-' + this.code, this.state); }
}

export function savedTable() {
  const last = store.get('gc-last-host');
  if (!last || !last.code || Date.now() - last.at > 36 * 3600 * 1000) return null;
  const state = store.get('gc-host-' + last.code);
  if (!state || !state.players || !state.players.length) return null;
  return state;
}
