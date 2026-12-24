// The controller: every action a player takes happens here, so the big screen can stay a board.
// In pass-and-play the same view sits beside the board and switches between the houses on this device.
import { STOPS, RULES, REALMS, REALM_STOPS, SIGILS, SIGIL_NAMES, PLAYER_COLORS, GATES, CARDS, GAME_NAME, HALF_N, SIDES, AWARDS, HOWTO, sideOf, twinOf, stopKind, stopColor, stopGlyph, LEVEL_NAMES, lengthBlurb } from './data.js';
import * as E from './engine.js';
import { fxTime } from './host.js';
import { icon, money, esc, die, lumen } from './icons.js';
import { stopArt } from './art.js';

const TABS = [['play', 'Play', 'dice'], ['deeds', 'Holdings', 'deed'], ['trade', 'Trade', 'swap'], ['table', 'Table', 'table']];

export class Phone {
  // io: { local, code, me() -> pid|null, send(intent, asPid?) -> Promise<{ok, err}>, leave(), status() }
  constructor(root, io) {
    this.root = root; this.io = io; this.state = null; this.tab = 'play'; this.as = null; this.sheet = null;
    this.draft = null; this.lastFx = 0; this.busyUntil = 0; this.form = { name: '', sigil: null }; this.screen = '';
    root.innerHTML = `<div class="pad"><div class="pad-body"></div><nav class="tabs" hidden></nav><div class="sheet" hidden></div><div class="toasts"></div></div>`;
    this.$body = root.querySelector('.pad-body'); this.$tabs = root.querySelector('.tabs'); this.$sheet = root.querySelector('.sheet'); this.$toasts = root.querySelector('.toasts');
    root.addEventListener('click', (e) => this.click(e));
    root.addEventListener('input', (e) => { if (e.target.id === 'house-name') this.form.name = e.target.value; });
    root.addEventListener('submit', (e) => { e.preventDefault(); this.join(); });
    this.clock = setInterval(() => this.tick(), 200);
    this.render();
  }
  destroy() { clearInterval(this.clock); clearTimeout(this.wake); }

  // A short buzz and chime when it is your move. Silent where the phone does not allow it.
  cue() {
    try { if (navigator.vibrate) navigator.vibrate([60, 40, 60]); } catch (e) { /* ignore */ }
    try {
      const ac = this.ac; if (!ac || ac.state !== 'running') return;
      const t0 = ac.currentTime;
      for (const [f, at] of [[660, 0], [990, 0.11]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(0.09, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.22); o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + 0.25); }
    } catch (e) { /* ignore */ }
  }
  toast(text, kind = 'bad') {
    const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = text;
    this.$toasts.appendChild(el); setTimeout(() => el.remove(), 3200);
  }
  async send(intent, as) {
    const res = await this.io.send(intent, as);
    if (res && !res.ok && res.err) this.toast(res.err);
    return res;
  }

  // ---------- who am I ----------
  localSeats() { return this.state ? this.state.players.filter(p => String(p.id).startsWith('local-')) : []; }
  actor() {
    const s = this.state; if (!s) return null;
    if (!this.io.local) return E.getP(s, this.io.me());
    const seats = this.localSeats().filter(p => !p.bot && !p.out);
    return seats.find(p => p.id === this.as) || seats[0] || null;
  }
  isCaptain() { return this.io.local || (this.state && this.state.captain === this.io.me()); }
  capId() { return this.io.local ? '#host' : undefined; }

  setState(state) {
    const prev = this.state; this.state = state;
    const fresh = state.fx.filter(f => f.n > this.lastFx);
    if (fresh.length) {
      this.lastFx = fresh[fresh.length - 1].n;
      if (prev && state.phase === 'playing') {
        const t = fresh.reduce((a, f) => a + fxTime(f), 0);
        if (t) { this.busyUntil = Math.max(Date.now(), this.busyUntil) + Math.min(t, 5200); clearTimeout(this.wake); this.wake = setTimeout(() => this.render(), this.busyUntil - Date.now() + 30); }
        const card = fresh.filter(f => f.k === 'card').pop(); if (card) this.lastCard = card;
      }
    }
    if (this.io.local && state.phase === 'playing') {
      const waiting = E.waitingOn(state), seats = this.localSeats().filter(p => !p.bot && !p.out);
      if (!seats.some(p => p.id === this.as) || (!waiting.includes(this.as) && seats.some(p => waiting.includes(p.id)))) {
        const next = seats.find(p => waiting.includes(p.id)) || seats[0];
        if (next && next.id !== this.as) { this.as = next.id; this.draft = null; }
      }
    }
    if (this.draft && (!E.getP(state, this.draft.to) || E.getP(state, this.draft.to).out)) this.draft = null;
    if (!this.io.local && state.phase === 'playing') {
      const mine = E.waitingOn(state).includes(this.io.me()) && !(state.auction && state.auction.high === this.io.me());
      const key = mine ? (state.auction ? 'a' + state.auction.stop : 't' + state.turn.p + state.turn.rolls + state.round) : '';
      if (mine && key !== this.cued) this.cue(); this.cued = key;
    }
    this.render();
  }

  tick() {
    const s = this.state; if (!s) return;
    // The turn clock: say so when this player's steward is about to move for them.
    const notes = this.root.querySelectorAll('.due');
    if (notes.length) {
      const me = this.actor(), waited = s.phase === 'playing' && s.due && me && !s.auction && E.waitingOn(s).includes(me.id) && Date.now() >= this.busyUntil;
      const left = waited ? Math.ceil((s.due - Date.now()) / 1000) : null;
      const text = left != null && left <= 20 ? (left > 0 ? `Your steward makes this move in ${left} s` : 'Your steward is making this move') : '';
      notes.forEach((el) => { if (el.textContent !== text) { el.textContent = text; el.hidden = !text; } });
      if (text && left <= 15 && this.dueCued !== s.due && !this.io.local) { this.dueCued = s.due; this.cue(); }
    }
    if (!s.auction) return;
    const left = Math.max(0, s.auction.ends - Date.now()), full = s.auction.high ? RULES.auctionBidMs : RULES.auctionOpenMs;
    this.root.querySelectorAll('.clock i').forEach(bar => { bar.style.width = Math.min(100, left / full * 100) + '%'; bar.parentElement.classList.toggle('late', left < 3000); });
  }

  // ---------- events ----------
  join() {
    const name = (this.root.querySelector('#house-name') || {}).value || this.form.name;
    const taken = new Set(this.state.players.map(p => p.sigil));
    const sigil = this.form.sigil && !taken.has(this.form.sigil) ? this.form.sigil : SIGILS.find(x => !taken.has(x));
    if (!E.cleanName(name)) return this.toast('Give your house a name.');
    const id = this.io.local ? 'local-' + Date.now().toString(36) + Math.floor(Math.random() * 99) : undefined;
    this.send({ k: 'join', name, sigil }, id).then((r) => { if (r && r.ok) { this.form = { name: '', sigil: null }; this.screen = ''; this.render(); } });
  }

  click(e) {
    if (!this.ac && !this.io.local) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ac = new AC(); } catch (err) { /* no audio */ } }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, d = b.dataset, me = this.actor(), s = this.state;
    const mine = me ? me.id : undefined;
    switch (a) {
      case 'tab': this.tab = d.tab; this.sheet = null; return this.render();
      case 'as': this.as = d.id; this.draft = null; return this.render();
      case 'sigil': this.form.sigil = d.sigil; this.form.name = (this.root.querySelector('#house-name') || {}).value || this.form.name; this.screen = ''; return this.render();
      case 'join': return this.join();
      case 'claim': return this.send({ k: 'claim', id: d.id });
      case 'leave': return this.io.leave();
      case 'leaveSeat': return this.send({ k: 'leave' }, d.id || mine);
      case 'length': return this.send({ k: 'length', v: d.v }, this.capId());
      case 'pace': return this.send({ k: 'pace', v: d.v }, this.capId());
      case 'addRival': return this.send({ k: 'addRival' }, this.capId());
      case 'removeRival': return this.send({ k: 'removeRival', id: d.id }, this.capId());
      case 'start': return this.send({ k: 'start' }, this.capId());
      case 'again': return this.send({ k: 'again' }, this.capId());
      case 'auto': return this.send({ k: 'auto', id: d.id, on: d.on === '1' }, this.capId() || mine);
      case 'roll': case 'bail': case 'lantern': case 'buy': case 'decline': case 'stay': case 'endTurn': case 'raise': case 'pass':
        return this.send({ k: a }, d.as || mine);
      case 'bankrupt': if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to confirm'; return; } return this.send({ k: 'bankrupt' }, mine);
      case 'bid': return this.send({ k: 'bid', amt: Number(d.amt) }, d.as || mine);
      case 'gate': return this.send({ k: 'gate', to: Number(d.to) }, mine);
      case 'build': case 'sell': case 'mortgage': case 'unmortgage': return this.send({ k: a, stop: Number(d.stop) }, mine);
      case 'stop': this.sheet = { stop: Number(d.stop) }; return this.renderSheet();
      case 'closeSheet': this.sheet = null; return this.renderSheet();
      case 'tradeWith': this.draft = { to: d.id, give: { cash: 0, stops: [], lanterns: 0 }, want: { cash: 0, stops: [], lanterns: 0 } }; return this.render();
      case 'tradeClear': this.draft = null; return this.render();
      case 'tStop': { const side = this.draft[d.side], id = Number(d.stop), i = side.stops.indexOf(id); if (i >= 0) side.stops.splice(i, 1); else side.stops.push(id); return this.render(); }
      case 'tCash': { const side = this.draft[d.side], max = E.getP(s, d.side === 'give' ? mine : this.draft.to).cash; side.cash = Math.max(0, Math.min(max, side.cash + Number(d.by))); return this.render(); }
      case 'tLantern': { const side = this.draft[d.side], max = E.getP(s, d.side === 'give' ? mine : this.draft.to).lanterns; side.lanterns = Math.max(0, Math.min(max, side.lanterns + Number(d.by))); return this.render(); }
      case 'tSend': return this.send({ k: 'trade', to: this.draft.to, give: this.draft.give, want: this.draft.want }, mine).then(r => { if (r && r.ok) { this.draft = null; this.toast('Offer sent.', 'good'); this.render(); } });
      case 'tAccept': return this.send({ k: 'tradeAccept', id: Number(d.id) }, d.as || mine);
      case 'tDecline': return this.send({ k: 'tradeDecline', id: Number(d.id) }, d.as || mine);
      default: return undefined;
    }
  }

  // ---------- render ----------
  render() {
    const s = this.state;
    if (!s) return this.once('wait', () => this.viewConnecting());
    const me = this.actor();
    this.root.dataset.phase = s.phase;
    if (s.phase === 'lobby') {
      this.$tabs.hidden = true;
      if (!this.io.local && !me) { const key = 'join:' + s.players.map(p => p.sigil).join(',') + ':' + this.form.sigil; return this.once(key, () => this.viewJoin()); }
      if (this.io.local) { const key = 'lobbyL:' + s.v + ':' + this.form.sigil; return this.once(key, () => this.viewLobby(me)); }
      this.screen = ''; return this.put(this.viewLobby(me));
    }
    this.screen = '';
    if (!me && s.phase === 'playing') { this.$tabs.hidden = true; return this.put(this.viewSpectator()); }
    if (s.phase === 'ended') { this.$tabs.hidden = true; return this.put(this.viewEnded()); }
    this.$tabs.hidden = false;
    const offers = s.trades.filter(t => t.to === me.id).length, owe = E.hasDebt(s, me.id);
    this.$tabs.innerHTML = TABS.map(([k, label, ic]) => `<button class="${this.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${icon(ic, 22)}<span>${label}</span>${(k === 'trade' && offers) || (k === 'deeds' && owe) ? '<i class="dot"></i>' : ''}</button>`).join('');
    const body = this.tab === 'deeds' ? this.viewDeeds(me) : this.tab === 'trade' ? this.viewTrade(me) : this.tab === 'table' ? this.viewTable(me) : this.viewPlay(me);
    this.put(this.header(me) + body);
    this.renderSheet(); this.tick();
  }
  // Screens with a text field are only rebuilt when something on them changes, so typing is never interrupted.
  once(key, fn) { if (this.screen === key) return; this.screen = key; this.put(fn()); const inp = this.root.querySelector('#house-name'); if (inp && this.form.name) inp.value = this.form.name; }
  put(html) { const y = this.$body.scrollTop; this.$body.innerHTML = html; this.$body.scrollTop = y; }

  viewConnecting() {
    return `<div class="center-msg"><div class="spinner"></div><h2>Looking for table ${esc(this.io.code)}</h2><p>Keep the big screen open on the table.</p><button class="btn ghost" data-act="leave">Back</button></div>`;
  }

  sigilPicker() {
    const taken = new Set(this.state.players.map(p => p.sigil));
    const cur = this.form.sigil && !taken.has(this.form.sigil) ? this.form.sigil : SIGILS.find(x => !taken.has(x));
    return `<div class="sigils">${SIGILS.map((g, i) => `<button type="button" class="sig ${g === cur ? 'on' : ''}" style="--pc:${PLAYER_COLORS[i]}" data-act="sigil" data-sigil="${g}" ${taken.has(g) ? 'disabled' : ''} aria-label="${SIGIL_NAMES[g]}">${icon(g, 30)}</button>`).join('')}</div>`;
  }
  joinForm(label) {
    return `<form class="joinform"><label for="house-name">Name your house</label>
      <input id="house-name" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="House name" enterkeyhint="done">
      <label>Choose a sigil</label>${this.sigilPicker()}
      <button class="btn primary big" type="submit">${label}</button></form>`;
  }
  viewJoin() {
    const s = this.state;
    if (s.players.length >= RULES.maxPlayers) return `<div class="center-msg"><h2>This table is full</h2><button class="btn ghost" data-act="leave">Back</button></div>`;
    return `<div class="brand"><small>Table ${esc(s.code)}</small><h1>${esc(GAME_NAME)}</h1></div>${this.joinForm('Take your seat')}`;
  }
  seatList(removable) {
    const s = this.state;
    return `<ul class="seatlist">${s.players.map(p => `<li><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><small>${p.bot ? 'rival' : p.id === s.captain && !this.io.local ? 'captain' : ''}</small>${removable && p.bot ? `<button class="x" data-act="removeRival" data-id="${esc(p.id)}" aria-label="Remove">×</button>` : removable && this.io.local ? `<button class="x" data-act="leaveSeat" data-id="${esc(p.id)}" aria-label="Remove">×</button>` : ''}</li>`).join('') || '<li class="empty">No houses yet.</li>'}</ul>`;
  }
  viewLobby(me) {
    const s = this.state, cap = this.isCaptain(), L = RULES.lengths;
    const controls = cap ? `<h3>Game length</h3><div class="opts">${Object.entries(L).map(([k, v]) => `<button class="opt ${s.length === k ? 'on' : ''}" data-act="length" data-v="${k}"><b>${v.label}</b><small>${esc(lengthBlurb(k, s.players.length))}</small></button>`).join('')}</div>
      <h3>Turn timer</h3><div class="segs">${Object.entries(RULES.paces).map(([k, v]) => `<button class="seg ${(s.pace || 'steady') === k ? 'on' : ''}" data-act="pace" data-v="${k}">${v.label}</button>`).join('')}</div><p class="hint">When the timer runs out, that player's steward makes a sensible move for them.</p>
      <div class="row"><button class="btn ghost" data-act="addRival" ${s.players.length >= RULES.maxPlayers ? 'disabled' : ''}>Add a rival house</button></div>
      <button class="btn primary big" data-act="start" ${s.players.length < RULES.minPlayers ? 'disabled' : ''}>Start the game</button>${s.players.length < RULES.minPlayers ? `<p class="hint need">Seat at least three houses to begin: ${RULES.minPlayers - s.players.length} more to go. Rival houses count.</p>` : ''}`
      : `<p class="hint">Waiting for ${esc((E.getP(s, s.captain) || {}).name || 'the captain')} to start the game.</p>`;
    if (this.io.local) {
      return `<div class="brand"><small>One-screen table</small><h1>${esc(GAME_NAME)}</h1></div>
        <h3>Houses at the table</h3>${this.seatList(true)}
        ${s.players.length < RULES.maxPlayers ? `<details class="add" ${s.players.filter(p => !p.bot).length ? '' : 'open'}><summary>Add a house</summary>${this.joinForm('Add this house')}</details>` : ''}
        ${controls}<button class="btn link" data-act="leave">Back to the start</button>`;
    }
    return `<div class="brand"><small>Table ${esc(s.code)}</small><h1>${esc(GAME_NAME)}</h1></div>
      <div class="youare"><span class="tok lg" style="--pc:${me.color}">${icon(me.sigil, 34)}</span><div><small>You are seated as</small><b>${esc(me.name)}</b></div></div>
      <h3>Houses at the table</h3>${this.seatList(cap)}${controls}
      <h3>How to play</h3><ul class="howlist">${HOWTO.map(([ic, text]) => `<li>${icon(ic, 20)}<span>${esc(text)}</span></li>`).join('')}</ul>
      <button class="btn link" data-act="leaveSeat">Leave this table</button>`;
  }
  viewSpectator() {
    const s = this.state, seats = s.players.filter(p => !String(p.id).startsWith('bot-') && !p.out);
    return `<div class="brand"><small>Table ${esc(s.code)}</small><h1>Game under way</h1></div>
      <p class="hint">If you were playing on another phone or browser, take your seat back here.</p>
      <ul class="seatlist">${seats.map(p => `<li><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><button class="btn ghost sm" data-act="claim" data-id="${esc(p.id)}">This is me</button></li>`).join('')}</ul>
      <button class="btn link" data-act="leave">Back</button>`;
  }
  viewEnded() {
    const s = this.state, w = E.getP(s, s.standings[0].id);
    const awards = (s.awards || []).map((a) => { const p = E.getP(s, a.id), d = AWARDS[a.k]; return p && d ? `<li><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(d.name)}</b><small>${esc(p.name)} ${esc(d.line(a.n))}</small></li>` : ''; }).join('');
    return `<div class="brand who"><small>${s.endWhy === 'last' ? 'Last house standing' : s.endWhy === 'ruin' ? 'Richest house as the first house falls' : 'Richest house on the Strip'}</small><h1>${esc(w.name)}</h1></div>
      ${awards ? `<h3>Awards</h3><ul class="seatlist wide awardlist">${awards}</ul><h3>Standings</h3>` : ''}
      <ol class="standings">${s.standings.map((r, i) => { const p = E.getP(s, r.id); return `<li class="${r.out ? 'out' : ''}"><i>${i + 1}</i><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><span>${r.out ? 'folded' : money(r.worth)}</span></li>`; }).join('')}</ol>
      ${this.isCaptain() ? '<button class="btn primary big" data-act="again">Set up a new game</button>' : '<p class="hint">The captain can set up a new game.</p>'}
      <button class="btn link" data-act="leave">Leave the table</button>`;
  }

  header(me) {
    const s = this.state, st = STOPS[me.pos], owe = E.totalDebt(s, me.id);
    const seats = this.io.local ? this.localSeats().filter(p => !p.bot && !p.out) : [];
    return `${seats.length > 1 ? `<div class="aswho">${seats.map(p => `<button class="${p.id === me.id ? 'on' : ''}" data-act="as" data-id="${esc(p.id)}" style="--pc:${p.color}">${icon(p.sigil, 16)}${esc(p.name)}</button>`).join('')}</div>` : ''}
      <header class="me" style="--pc:${me.color}">
        <span class="tok lg">${icon(me.sigil, 32)}</span>
        <div class="who"><b>${esc(me.name)}</b><small>${me.out ? 'Folded' : me.inMists ? 'Lost in the Mists' : `${icon(SIDES[sideOf(me.pos)].glyph, 14)}${esc(st.name)}`}</small></div>
        <div class="purse"><span class="cash">${money(me.cash)}</span><small>${owe ? `<em class="bad">owes ${owe}</em>` : `Round ${s.round}${s.maxRounds ? ' of ' + s.maxRounds : ''}`}${me.lanterns ? ` · ${me.lanterns} ${me.lanterns > 1 ? 'Lanterns' : 'Lantern'}` : ''}</small></div>
      </header>`;
  }

  stopCard(id, extra = '') {
    const s = this.state, st = STOPS[id], o = s.owned[id], owner = o ? E.getP(s, o.o) : null;
    let rows = '';
    if (st.type === 'hold') rows = `<table class="tolls">${st.rent.map((r, i) => `<tr class="${o && !o.m && o.lv === i ? 'cur' : ''}"><td>${i === 0 ? 'Toll' : LEVEL_NAMES[i]}</td><td>${i === 0 && o && !o.m && o.lv === 0 && E.ownsRealm(s, o.o, st.realm) ? r * 2 + ' (whole realm)' : r}</td></tr>`).join('')}</table><p class="fine">Whole realm doubles the bare toll. Each building costs ${E.buildCost(st)}.</p>`;
    else if (st.type === 'gate') rows = `<table class="tolls">${RULES.gateRent.map((r, i) => `<tr><td>${i + 1} ${i ? 'Waygates' : 'Waygate'} held</td><td>${r}</td></tr>`).join('')}</table><p class="fine">Land on your own Waygate and you may step through to another one you hold.</p>`;
    else if (st.type === 'works') rows = `<table class="tolls"><tr><td>1 Works held</td><td>${RULES.worksMult[0]} × the roll</td></tr><tr><td>Both held</td><td>${RULES.worksMult[1]} × the roll</td></tr></table>`;
    const tw = twinOf(id), twin = STOPS[tw], where = sideOf(tw) === 'above' ? 'above' : 'beneath';
    if (st.price && twin.price) {
      const me = this.actor(), mine = me && s.owned[tw] && s.owned[tw].o === me.id && !s.owned[tw].m, theirs = me && o && o.o === me.id;
      rows += `<p class="fine twin">${icon('swap', 15)}<span>Twin: <b>${esc(twin.name)}</b>, directly ${where}. ${mine && !theirs ? 'You hold it, so you pay half toll here.' : theirs ? `Holding this stop, you pay half toll at ${esc(twin.name)}.` : 'Whoever holds the twin pays half toll here.'}</span></p>`;
    }
    return `<div class="stopcard" style="--c:${stopColor(st)}"><div class="banner ${sideOf(id)}">${stopArt(id)}</div><div class="top"><span class="glyph">${icon(stopGlyph(st), 26)}</span><div><span class="chip">${esc(stopKind(st))}</span><span class="side ${sideOf(id)}">${icon(SIDES[sideOf(id)].glyph, 14)}${SIDES[sideOf(id)].name}</span><b>${esc(st.name)}</b></div>${st.price ? `<span class="price">${money(st.price)}</span>` : ''}</div>
      <p class="note">${esc(st.note || '')}</p>${owner ? `<p class="owner"><span class="tok sm" style="--pc:${owner.color}">${icon(owner.sigil, 14)}</span>Held by ${esc(owner.name)}${o.m ? ', mortgaged' : ''}</p>` : ''}${rows}${extra}</div>`;
  }

  offerCard(tr, me) {
    const s = this.state, from = E.getP(s, tr.from), list = (x) => [...x.stops.map(id => esc(STOPS[id].name)), x.cash ? `${x.cash} lumens` : '', x.lanterns ? `${x.lanterns} Lantern${x.lanterns > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ') || 'nothing';
    return `<div class="card offer"><h3>${esc(from.name)} offers a trade</h3><p><b>You get:</b> ${list(tr.give)}</p><p><b>You give:</b> ${list(tr.want)}</p>
      <div class="row"><button class="btn primary" data-act="tAccept" data-id="${tr.id}" data-as="${esc(me.id)}" ${s.auction ? 'disabled' : ''}>Accept</button><button class="btn ghost" data-act="tDecline" data-id="${tr.id}" data-as="${esc(me.id)}">Decline</button></div></div>`;
  }

  auctionCard(me) {
    const s = this.state, a = s.auction, st = STOPS[a.stop], hi = a.high ? E.getP(s, a.high) : null, min = a.high ? a.bid + RULES.bidStep : RULES.minBid;
    const who = this.io.local ? this.localSeats().filter(p => !p.bot && !p.out) : [me];
    const rows = who.map(p => {
      let body;
      if (a.high === p.id) body = '<p class="lead">You hold the high bid.</p>';
      else if (a.passed.includes(p.id)) body = '<p class="muted">Passed on this lot.</p>';
      else if (E.hasDebt(s, p.id)) body = '<p class="muted">Settle your debt first.</p>';
      else {
        const opts = [min, min + 40, min + 90].filter((v, i) => i === 0 || v <= p.cash);
        body = `<div class="bids">${opts.map(v => `<button class="btn ${v === min ? 'primary' : 'ghost'}" data-act="bid" data-amt="${v}" data-as="${esc(p.id)}" ${v > p.cash ? 'disabled' : ''}>Bid ${v}</button>`).join('')}<button class="btn ghost" data-act="pass" data-as="${esc(p.id)}">Pass</button></div>${min > p.cash ? '<p class="muted">You cannot cover the next bid.</p>' : ''}`;
      }
      return `<div class="bidder">${who.length > 1 ? `<h4><span class="tok sm" style="--pc:${p.color}">${icon(p.sigil, 14)}</span>${esc(p.name)} <small>${money(p.cash)}</small></h4>` : ''}${body}</div>`;
    }).join('');
    return `<div class="card auction" style="--c:${stopColor(st)}"><small class="eyebrow">Auction</small><h2>${esc(st.name)}</h2><p class="muted">${esc(stopKind(st))} · list price ${st.price}</p>
      <div class="high"><span class="amt">${a.high ? money(a.bid) : 'No bids yet'}</span><span>${hi ? `led by ${esc(hi.name)}` : `opening bid ${RULES.minBid}`}</span></div>
      <div class="clock"><i></i></div>${rows}<button class="btn link" data-act="stop" data-stop="${st.id}">See the tolls</button></div>`;
  }

  viewPlay(me) {
    const s = this.state, t = s.turn, cur = E.getP(s, t.p), mine = t.p === me.id, out = [];
    for (const tr of s.trades.filter(x => x.to === me.id)) out.push(this.offerCard(tr, me));
    const moving = Date.now() < this.busyUntil;

    if (E.hasDebt(s, me.id)) {
      const owe = E.totalDebt(s, me.id), can = E.liquidationValue(s, me.id), d = s.debts.find(x => x.from === me.id);
      out.push(`<div class="card debt"><small class="eyebrow">Debt</small><h2>You owe ${owe}</h2><p>To ${esc(d.to === 'bank' ? 'the bank' : E.getP(s, d.to).name)}. You hold ${me.cash} and could raise ${can} in all.</p>
        ${can >= owe ? `<button class="btn primary big" data-act="raise">Raise the funds for me</button><p class="hint">This mortgages and sells the least valuable things first. To choose yourself, use Holdings.</p>` : `<p class="hint">Even selling everything will not cover this. A trade could still save you.</p><button class="btn danger big" data-act="bankrupt">${s.length === 'saga' ? 'Admit ruin and end the game' : 'Hand over your stops and start again'}</button><p class="hint">${s.length === 'saga' ? 'In a Saga the first house to be ruined ends the game, and the richest house wins.' : `The bank buys back your stops to pay what it can. You stay at the table with a grant of ${RULES.grant}.`}</p>`}<p class="hint due" hidden></p></div>`);
    } else if (s.auction && !moving) {
      out.push(this.auctionCard(me));
    } else if (moving) {
      const d = t.dice;
      out.push(`<div class="card moving"><small class="eyebrow">${mine ? 'On the road' : esc(cur.name)}</small>${d ? `<div class="dice">${die(d[0])}${die(d[1])}</div>` : ''}<p class="muted">Watch the big screen.</p></div>`);
    } else if (mine) {
      if (t.stage === 'roll') {
        if (me.inMists) out.push(`<div class="card act"><small class="eyebrow">Lost in the Mists</small><h2>Find your way out</h2><p class="muted">Roll doubles to walk free. Try ${me.mistTurns + 1} of 3. After the third you pay a guide and move on.</p>
          <button class="btn primary big" data-act="roll">Roll for doubles</button>
          <div class="row"><button class="btn ghost" data-act="bail" ${me.cash < RULES.bail ? 'disabled' : ''}>Pay a guide ${RULES.bail}</button>${me.lanterns ? '<button class="btn ghost" data-act="lantern">Use a Lantern</button>' : ''}</div><p class="hint due" hidden></p></div>`);
        else out.push(`<div class="card act"><small class="eyebrow">${t.rolls ? 'Doubles' : 'Your turn'}</small><button class="btn primary roll" data-act="roll">${icon('dice', 34)}<span>${t.rolls ? 'Roll again' : 'Roll the dice'}</span></button><p class="hint">You can build or trade before you roll.</p><p class="hint due" hidden></p></div>`);
      } else if (t.stage === 'buy') {
        const st = STOPS[t.offer], short = me.cash < st.price;
        out.push(this.stopCard(st.id, `<div class="row"><button class="btn primary" data-act="buy" ${short ? 'disabled' : ''}>Claim for ${st.price}</button><button class="btn ghost" data-act="decline">Send to auction</button></div>${short ? '<p class="hint">You are short. Mortgage something in Holdings, or let it go to auction.</p>' : ''}<p class="hint due" hidden></p>`));
      } else if (t.stage === 'gate') {
        const gates = GATES.filter(g => g !== me.pos && s.owned[g] && s.owned[g].o === me.id);
        out.push(`<div class="card act"><small class="eyebrow">Your Waygate</small><h2>Step through?</h2><p class="muted">Step straight through to another Waygate you hold. No stipend for the shortcut.</p>${gates.map(g => `<button class="btn ghost big" data-act="gate" data-to="${g}">${icon('gate', 20)} ${esc(STOPS[g].name)}<small>in the ${SIDES[sideOf(g)].short}</small></button>`).join('')}<button class="btn primary big" data-act="stay">Stay here</button><p class="hint due" hidden></p></div>`);
      } else if (t.stage === 'done') {
        const canBuild = E.stopsOf(s, me.id).some(id => !E.whyNotBuild(s, me.id, id));
        const idle = !E.canImprove(s, me.id) && !s.trades.some(x => x.to === me.id); // the host ends this turn by itself
        out.push(`<div class="card act"><small class="eyebrow">Your turn</small>${this.lastCard && this.lastCard.p === me.id && this.lastCard.n > s.seq - 12 ? `<p class="drawn">${esc(CARDS[this.lastCard.deck][this.lastCard.i].text)}</p>` : ''}${idle ? '<p class="muted">Nothing left to decide, so your turn ends by itself.</p><button class="btn ghost" data-act="endTurn">End it now</button>' : `<button class="btn primary big" data-act="endTurn">End your turn</button>${canBuild ? '<button class="btn ghost big" data-act="tab" data-tab="deeds">Build first</button>' : ''}<p class="hint due" hidden></p>`}</div>`);
      } else if (t.stage === 'debt') {
        out.push(`<div class="card wait"><p>Waiting for ${esc(s.debts.map(x => E.getP(s, x.from).name).join(', '))} to raise funds.</p></div>`);
      }
    } else {
      const what = s.debts.length ? `${esc(s.debts.map(x => E.getP(s, x.from).name).join(', '))} must raise funds` : t.stage === 'buy' ? `Deciding on ${esc(STOPS[t.offer].name)}` : t.stage === 'roll' ? 'About to roll' : 'Wrapping up';
      out.push(`<div class="card wait"><span class="tok lg" style="--pc:${cur.color}">${icon(cur.sigil, 30)}</span><div><small class="eyebrow">Now playing</small><h2>${esc(cur.name)}</h2><p class="muted">${what}</p></div></div>`);
    }
    if (!s.auction && !(mine && t.stage === 'buy')) out.push(`<button class="here" data-act="stop" data-stop="${me.pos}" style="--c:${stopColor(STOPS[me.pos])}">${icon(stopGlyph(STOPS[me.pos]), 20)}<span>You are at <b>${esc(STOPS[me.pos].name)}</b>, in the ${SIDES[sideOf(me.pos)].short}</span><i>details</i></button>`);
    out.push(`<h3>Chronicle</h3><ul class="log">${s.log.slice(-5).reverse().map(l => `<li class="k-${l.kind}">${esc(l.text)}</li>`).join('')}</ul>`);
    return out.join('');
  }

  viewDeeds(me) {
    const s = this.state, mine = E.stopsOf(s, me.id), build = E.mayBuild(s, me.id), liq = E.mayLiquidate(s, me.id);
    if (!mine.length) return `<div class="center-msg small"><h2>No holdings yet</h2><p>Land on an unclaimed stop to claim it, or win one at auction.</p></div>`;
    const groups = [];
    for (const [key, realm] of Object.entries(REALMS)) { const ids = REALM_STOPS[key].filter(id => mine.includes(id)); if (ids.length) groups.push({ title: realm.name, color: realm.color, ids, whole: E.ownsRealm(s, me.id, key), size: REALM_STOPS[key].length }); }
    const other = mine.filter(id => STOPS[id].type !== 'hold'); if (other.length) groups.push({ title: 'Waygates and Works', color: '#e9c46a', ids: other });
    const btn = (act, id, label, why, ok) => `<button class="btn sm ${act === 'build' || act === 'unmortgage' ? 'primary' : 'ghost'}" data-act="${act}" data-stop="${id}" ${why || !ok ? 'disabled' : ''} title="${esc(why || '')}">${label}</button>`;
    return `<p class="worth">Net worth ${money(E.netWorth(s, me.id))} <small>${build ? 'You can build now.' : liq ? 'You can sell and mortgage now.' : 'Build on your own turn.'}</small></p>` + groups.map(g => `<section class="realm" style="--c:${g.color}"><h3>${esc(g.title)}${g.size ? `<small>${g.whole ? 'whole realm' : `${g.ids.length} of ${g.size}`}</small>` : ''}</h3>
      ${g.ids.map(id => {
        const st = STOPS[id], o = s.owned[id];
        const state = o.m ? 'mortgaged' : st.type === 'hold' ? (o.lv ? LEVEL_NAMES[o.lv].toLowerCase() : 'no buildings') : '';
        const acts = [];
        if (st.type === 'hold' && g.whole && !o.m) { acts.push(btn('build', id, `Build ${E.buildCost(st)}`, E.whyNotBuild(s, me.id, id), build)); if (o.lv) acts.push(btn('sell', id, `Sell +${E.sellValue(st)}`, E.whyNotSell(s, me.id, id), liq)); }
        if (o.m) acts.push(btn('unmortgage', id, `Lift ${E.unmortgageCost(st)}`, E.whyNotUnmortgage(s, me.id, id), build));
        else if (!o.lv) acts.push(btn('mortgage', id, `Mortgage +${E.mortgageValue(st)}`, E.whyNotMortgage(s, me.id, id), liq));
        return `<div class="deed ${o.m ? 'mort' : ''}"><button class="name" data-act="stop" data-stop="${id}"><b>${esc(st.name)}</b><small>${o.m ? 'no toll' : `toll ${st.type === 'works' ? E.rentFor(s, id, 1) + '× roll' : E.rentFor(s, id)}`}${state ? ' · ' + state : ''}</small></button><div class="acts">${acts.join('')}</div></div>`;
      }).join('')}</section>`).join('');
  }

  viewTrade(me) {
    const s = this.state, out = [];
    for (const tr of s.trades.filter(x => x.to === me.id)) out.push(this.offerCard(tr, me));
    for (const tr of s.trades.filter(x => x.from === me.id)) out.push(`<div class="card offer sent"><p>Your offer to <b>${esc(E.getP(s, tr.to).name)}</b> is waiting for an answer.</p><button class="btn ghost" data-act="tDecline" data-id="${tr.id}">Withdraw</button></div>`);
    const others = s.players.filter(p => p.id !== me.id && !p.out);
    if (!this.draft) {
      out.push(`<h3>Propose a trade</h3><div class="pick">${others.map(p => `<button class="btn ghost big" data-act="tradeWith" data-id="${esc(p.id)}"><span class="tok sm" style="--pc:${p.color}">${icon(p.sigil, 14)}</span>${esc(p.name)}<small>${E.stopsOf(s, p.id).length} stops · ${p.cash}</small></button>`).join('')}</div>`);
      return out.join('');
    }
    const d = this.draft, them = E.getP(s, d.to);
    const side = (who, key, title) => {
      const ids = E.stopsOf(s, who.id), x = d[key];
      const chips = ids.map(id => { const st = STOPS[id], o = s.owned[id], locked = st.type === 'hold' && REALM_STOPS[st.realm].some(r => s.owned[r] && s.owned[r].lv > 0); return `<button class="tchip ${x.stops.includes(id) ? 'on' : ''}" style="--c:${stopColor(st)}" data-act="tStop" data-side="${key}" data-stop="${id}" ${locked ? 'disabled title="Sell the buildings in this realm first."' : ''}>${esc(st.name)}${o.m ? ' (mortgaged)' : ''}</button>`; }).join('') || '<p class="muted">No holdings.</p>';
      return `<section class="tside"><h4>${title}</h4><div class="tchips">${chips}</div>
        <div class="stepper"><span>Lumens</span><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="-50">−50</button><b class="num">${x.cash}</b><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="10">+10</button><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="50">+50</button><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="200">+200</button></div>
        ${who.lanterns ? `<div class="stepper"><span>Lanterns</span><button class="btn sm ghost" data-act="tLantern" data-side="${key}" data-by="-1">−</button><b class="num">${x.lanterns}</b><button class="btn sm ghost" data-act="tLantern" data-side="${key}" data-by="1">+</button></div>` : ''}</section>`;
    };
    const empty = (x) => !x.cash && !x.stops.length && !x.lanterns;
    out.push(`<div class="card composer"><h3>Trade with ${esc(them.name)}<button class="x" data-act="tradeClear" aria-label="Cancel">×</button></h3>${side(me, 'give', 'You give')}${side(them, 'want', 'You get')}
      <button class="btn primary big" data-act="tSend" ${(empty(d.give) && empty(d.want)) || s.auction ? 'disabled' : ''}>Send the offer</button>${them.bot ? '<p class="hint">Rival houses answer at once. They rarely give away the last stop of a realm cheaply.</p>' : ''}</div>`);
    return out.join('');
  }

  viewTable(me) {
    const s = this.state, here = {};
    for (const p of s.players) if (!p.out) (here[p.pos] ||= []).push(p);
    const houses = s.players.map(p => `<li class="${p.out ? 'out' : ''}"><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><small>${p.out ? 'folded' : `${E.stopsOf(s, p.id).length} stops · worth ${E.netWorth(s, p.id)}`}${p.bot && !p.out ? ' · rival' : ''}</small><span>${p.out ? '' : money(p.cash)}</span>${this.isCaptain() && !p.out && !String(p.id).startsWith('bot-') && p.id !== me.id ? `<button class="btn sm ghost" data-act="auto" data-id="${esc(p.id)}" data-on="${p.bot ? '0' : '1'}">${p.bot ? 'Hand back' : 'Autopilot'}</button>` : ''}</li>`).join('');
    const road = STOPS.map(st => { const o = s.owned[st.id], owner = o ? E.getP(s, o.o) : null; const side = sideOf(st.id), head = st.id % HALF_N === 0 ? `<h4 class="lane ${side}">${icon(SIDES[side].glyph, 18)}${SIDES[side].name}<small>${SIDES[side].lap}</small></h4>` : ''; return `${head}<button class="roadstop" data-act="stop" data-stop="${st.id}" style="--c:${stopColor(st)}"><span class="glyph">${icon(stopGlyph(st), 16)}</span><b>${esc(st.name)}</b>${(here[st.id] || []).map(p => `<span class="tok sm" style="--pc:${p.color}">${icon(p.sigil, 12)}</span>`).join('')}<span class="own">${owner ? `<span class="tok sm sq" style="--pc:${owner.color}">${icon(owner.sigil, 12)}</span>${o.m ? 'mort.' : o.lv >= 5 ? 'citadel' : o.lv ? '◆'.repeat(o.lv) : ''}` : st.price ? st.price : ''}</span></button>`; }).join('');
    return `<h3>Houses</h3><ul class="seatlist wide">${houses}</ul><h3>The road</h3><div class="road">${road}</div>
      <div class="row end"><button class="btn link" data-act="auto" data-id="${esc(me.id)}" data-on="${me.bot ? '0' : '1'}">${me.bot ? 'Take back control' : 'Let a rival AI play for me'}</button><button class="btn link" data-act="leave">Leave the table</button></div>`;
  }

  renderSheet() {
    if (!this.sheet || !this.state) { this.$sheet.hidden = true; this.$sheet.innerHTML = ''; return; }
    this.$sheet.hidden = false;
    this.$sheet.innerHTML = `<div class="sheet-back" data-act="closeSheet"></div><div class="sheet-body">${this.stopCard(this.sheet.stop)}<button class="btn ghost big" data-act="closeSheet">Close</button></div>`;
  }
}
