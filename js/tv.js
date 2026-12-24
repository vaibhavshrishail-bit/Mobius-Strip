// The big screen is the board and nothing else: the road, the stops, the tokens, one bar that says
// whose turn it is and one row of purses. Every decision is made on a phone.
import { STOPS, N, RULES, GAME_NAME, TAGLINE, AWARDS, HOWTO, stopKind, stopColor, lengthBlurb, hopKind, hopMs } from './data.js';
import { getP, stopsOf, totalDebt, waitingOn, stipendNow } from './engine.js';
import { Board, W, H } from './board.js';
import { fxTime } from './host.js';
import { icon, money, esc, die } from './icons.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export class TV {
  // opts: { act(intent) -> result, joinUrl(code) -> string|null, local: bool, linkKind: string }
  constructor(root, opts) {
    this.root = root; this.opts = opts; this.state = null; this.queue = []; this.running = false; this.lastFx = 0; this.first = true; this.muted = false;
    root.innerHTML = `<div class="stage" id="stage">
      <div class="board"></div>
      <div class="hud">
        <section class="bar turnbar"></section>
        <section class="bar purses"></section>
      </div>
      <div class="floaters"></div>
      <div class="lobby" hidden></div>
      <div class="ending" hidden></div>
      <div class="tv-tools">
        <button class="tool" data-tool="sound" title="Sound">${icon('sound', 22)}</button>
        <button class="tool" data-tool="full" title="Full screen">${icon('expand', 22)}</button>
      </div>
    </div>`;
    this.stage = root.querySelector('.stage');
    this.board = new Board(root.querySelector('.board'));
    this.$houses = root.querySelector('.purses'); this.$main = root.querySelector('.turnbar');
    this.$lobby = root.querySelector('.lobby'); this.$ending = root.querySelector('.ending'); this.$float = root.querySelector('.floaters');
    this.fit = () => {
      const zoom = root.classList.contains('zoom');
      const s = zoom ? 0.56 : Math.min(root.clientWidth / W, root.clientHeight / H) || 0.2;
      this.scale = s; this.stage.style.transform = `scale(${s})`;
      this.stage.style.left = zoom ? '0px' : Math.max(0, (root.clientWidth - W * s) / 2) + 'px';
      this.stage.style.top = zoom ? '0px' : Math.max(0, (root.clientHeight - H * s) / 2) + 'px';
      root.style.setProperty('--sw', W * s + 'px'); root.style.setProperty('--sh', H * s + 'px');
    };
    this.ro = new ResizeObserver(this.fit); this.ro.observe(root); this.fit();
    root.addEventListener('click', (e) => this.click(e));
    this.raf = () => { this.tickClock(); this.rafId = requestAnimationFrame(this.raf); }; this.rafId = requestAnimationFrame(this.raf);
  }

  destroy() { cancelAnimationFrame(this.rafId); this.ro.disconnect(); }

  click(e) {
    const b = e.target.closest('[data-act],[data-tool]'); if (!b) return;
    if (b.dataset.tool === 'full') { const el = document.documentElement; try { (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen()).catch(() => {}); } catch (err) { /* not allowed here */ } return; }
    if (b.dataset.tool === 'sound') { this.muted = !this.muted; b.innerHTML = icon(this.muted ? 'mute' : 'sound', 22); if (!this.muted) this.beep('turn'); return; }
    const a = b.dataset.act; let it = null;
    if (a === 'length') it = { k: 'length', v: b.dataset.v };
    else if (a === 'pace') it = { k: 'pace', v: b.dataset.v };
    else if (a === 'addRival') it = { k: 'addRival' };
    else if (a === 'removeRival') it = { k: 'removeRival', id: b.dataset.id };
    else if (a === 'start') it = { k: 'start' };
    else if (a === 'again') it = { k: 'again' };
    if (it) { this.audio(); const res = this.opts.act(it); if (res && !res.ok) this.toast(res.err); }
  }

  // ---------- sound: a few soft synth cues, unlocked by the host's first click ----------
  audio() { if (this.ac) return this.ac; try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ac = new AC(); } catch (e) { /* no audio */ } return this.ac; }
  beep(kind) {
    const ac = this.ac; if (!ac || this.muted || ac.state !== 'running') return;
    const notes = { dice: [[220, 0, 0.05], [260, 0.07, 0.05], [200, 0.14, 0.05], [300, 0.22, 0.06]], coin: [[880, 0, 0.09], [1320, 0.08, 0.14]], card: [[392, 0, 0.5], [494, 0.06, 0.5], [587, 0.12, 0.6]], turn: [[523, 0, 0.12], [784, 0.1, 0.2]], bad: [[196, 0, 0.25], [147, 0.15, 0.35]], win: [[523, 0, 0.2], [659, 0.15, 0.2], [784, 0.3, 0.2], [1047, 0.45, 0.6]] }[kind] || [];
    const t0 = ac.currentTime;
    for (const [f, at, len] of notes) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = kind === 'dice' ? 'square' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(kind === 'dice' ? 0.04 : 0.08, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.02);
    }
  }

  toast(text) {
    const el = h(`<div class="tv-toast"></div>`); el.textContent = text; this.stage.appendChild(el); setTimeout(() => el.remove(), 2600);
  }

  // ---------- state in ----------
  setState(state) {
    // The host hands over the same state object each time, so remember what was last seen instead of comparing objects.
    const wasPlaying = this.lastPhase === 'playing'; this.state = state;
    if (this.lastV !== state.v) { this.lastV = state.v; this.changedAt = Date.now(); }
    this.lastPhase = state.phase;
    this.board.ensureTokens(state);
    if (this.first || state.phase !== 'playing' || !wasPlaying) { this.first = false; this.lastFx = state.seq; return this.catchUp(); }
    const fresh = state.fx.filter(f => f.n > this.lastFx);
    if (fresh.length) { this.lastFx = fresh[fresh.length - 1].n; this.queue.push(...fresh); }
    if (this.queue.length > 14) this.catchUp();
    if (!this.running) { if (this.queue.length) this.run(); else this.render(); }
    else if (state.auction) this.renderMain();
  }
  // Drop any animation still waiting and show the table exactly as it stands.
  catchUp() {
    const state = this.state; this.queue = []; this.limit = 0; this.now = null;
    this.board.snap(state); this.dice = state.turn && state.turn.dice; this.rolling = false; this.render();
  }

  async run() {
    this.running = true;
    while (this.queue.length) { const f = this.queue.shift(); try { await this.play(f); } catch (e) { /* keep the show going */ } }
    this.running = false; this.limit = 0; this.now = null;
    this.board.snap(this.state); this.render();
  }

  // Each event plays in order. While it plays, the bar tells the story only up to that event.
  async play(f) {
    const s = this.state, t = fxTime(f);
    this.limit = f.n; this.now = f.k; if (f.k === 'turn') this.turnOf = f.p;
    switch (f.k) {
      case 'turn': this.dice = null; this.render(); this.beep('turn'); return wait(t);
      case 'dice': this.dice = f.d; this.rolling = true; this.renderMain(); this.beep('dice'); await wait(t - 250); this.rolling = false; this.renderMain(); return wait(250);
      case 'move': {
        this.renderMain();
        const el = this.board.tokenEls[f.p];
        if (f.jump) { if (el) { el.classList.add('warp'); await wait(380); this.board.setShown(f.p, f.to); await wait(40); el.classList.remove('warp'); } return wait(380); }
        const n = Math.abs(f.steps), dir = Math.sign(f.steps), wrap = (x) => ((x % N) + N) % N;
        for (let i = 1; i <= n; i++) {
          const a = wrap(f.from + dir * (i - 1)), b = wrap(f.from + dir * i), kind = hopKind(a, b), ms = hopMs(kind, n);
          if (kind === 'twist' && el) { el.style.setProperty('--flip', ms + 'ms'); el.classList.add('flip'); }
          await this.board.travel(f.p, a, b, ms);
          if (el) el.classList.remove('flip');
          if (this.board.moving !== f.p) return; // the table caught up while this token was on the road
        }
        this.board.setShown(f.p, f.to); this.board.focus(f.to); return wait(250);
      }
      case 'card': this.renderMain(); this.beep('card'); return wait(t);
      case 'end': this.render(); this.beep('win'); return;
      case 'cash': this.float(f.p, f.amt); this.beep('coin'); this.renderHouses(); return;
      case 'pay': this.float(f.from, -f.amt); if (f.to !== 'bank') this.float(f.to, f.amt); this.renderHouses(); return;
      case 'toll': this.board.pulse(f.stop, 'pulse'); this.renderMain(); this.beep('bad'); return wait(t);
      case 'buy': case 'sold': this.board.update(s); this.board.pulse(f.stop, 'claim'); this.beep('coin'); this.renderMain(); return wait(t);
      case 'auction': this.render(); this.beep('card'); return wait(t);
      case 'bid': this.renderMain(); this.beep('coin'); return;
      case 'build': this.board.update(s); this.board.pulse(f.stop, 'claim'); return;
      case 'bankrupt': this.render(); this.beep('bad'); return wait(t);
      default: this.renderMain(); return t ? wait(t) : undefined;
    }
  }

  float(pid, amt) {
    const row = this.$houses.querySelector(`[data-id="${CSS.escape(pid)}"]`); if (!row || !amt) return;
    const el = h(`<span class="float ${amt > 0 ? 'up' : 'down'}">${amt > 0 ? '+' : '−'}${Math.abs(amt)}</span>`);
    const r = row.getBoundingClientRect(), sr = this.stage.getBoundingClientRect();
    el.style.left = ((r.right - sr.left) / this.scale - 40) + 'px'; el.style.top = ((r.top - sr.top) / this.scale + 6) + 'px';
    this.$float.appendChild(el); setTimeout(() => el.remove(), 1500);
  }

  // ---------- render ----------
  render() {
    const s = this.state; if (!s) return;
    this.board.update(s);
    this.root.dataset.phase = s.phase;
    this.$lobby.hidden = s.phase !== 'lobby'; this.$ending.hidden = s.phase !== 'ended';
    this.root.querySelector('.hud').hidden = s.phase !== 'playing';
    if (s.phase !== 'playing') { this.board.lot(-1); this.board.focus(-1); }
    if (s.phase === 'lobby') return this.renderLobby();
    if (s.phase === 'ended') return this.renderEnding();
    this.renderHouses(); this.renderMain();
  }

  // While events are still playing, the bar and the purses stay with the house whose move is on screen.
  shownTurn() {
    const s = this.state, now = s.turn ? s.turn.p : null;
    if (!this.running || !this.turnOf || !getP(s, this.turnOf)) this.turnOf = now;
    return this.turnOf;
  }

  // One purse per house, and the code for anyone who needs to get back in.
  renderHouses() {
    const s = this.state, waiting = new Set(waitingOn(s)), url = this.opts.local ? null : this.opts.joinUrl(s.code), turn = this.shownTurn();
    if (url && this.qrFor !== url) { this.qrFor = url; this.qr = qrSvg(url); }
    this.$houses.classList.toggle('many', s.players.length > 6);
    this.$houses.innerHTML = s.players.map((p) => {
      const stops = stopsOf(s, p.id).length;
      const note = p.out ? 'folded' : totalDebt(s, p.id) ? 'in debt' : p.inMists ? 'in the Mists' : `${stops} ${stops === 1 ? 'stop' : 'stops'}`;
      return `<div class="purse ${turn === p.id ? 'active' : ''} ${p.out ? 'out' : ''} ${waiting.has(p.id) ? 'waiting' : ''}" data-id="${esc(p.id)}">
        <span class="tok" style="--pc:${p.color}">${icon(p.sigil, 24)}</span>
        <div class="who"><b>${esc(p.name)}</b><span class="cash">${p.out ? '' : money(p.cash)}</span><small class="${/stops?$/.test(note) ? 'plain' : ''}">${esc(note)}</small></div></div>`;
    }).join('') + (this.opts.local ? '' : `<div class="rejoin">${url ? `<div class="qr sm">${this.qr}</div>` : ''}<div><small>Table code</small><b>${esc(s.code)}</b></div></div>`);
  }

  // Whose turn, the dice, and the latest line of the story. During an auction the story gives way to the lot.
  renderMain() {
    const s = this.state; if (!s || s.phase !== 'playing') return;
    const t = s.turn, pid = this.shownTurn(), p = pid ? getP(s, pid) : null, d = this.dice;
    const round = s.maxRounds ? `Round ${s.round} of ${s.maxRounds}` : `Round ${s.round}${stipendNow(s) < RULES.stipend ? `, stipend ${stipendNow(s)}` : ''}`;
    let last = null;
    for (let i = s.log.length - 1; i >= 0 && !last; i--) if (!this.limit || s.log[i].n < this.limit) last = s.log[i];
    let status = '';
    if (p) {
      if (this.now === 'dice') status = 'rolling';
      else if (this.now === 'move') status = 'on the road';
      else if (!t || t.p !== p.id) status = '';
      else if (s.debts.length) status = s.debts.map(x => `${x.from === p.id ? 'owes' : esc(getP(s, x.from).name) + ' owes'} ${x.amt} and is raising funds`).join(', ');
      else if (s.auction) status = 'sent it to auction';
      else if (t.stage === 'buy') status = `deciding on ${esc(STOPS[t.offer].name)}`;
      else if (t.stage === 'gate') status = 'may step through a Waygate';
      else if (t.stage === 'roll') status = p.inMists ? 'lost in the Mists' : (t.rolls ? 'rolled doubles, goes again' : 'to roll');
      else if (t.stage === 'done') status = 'wrapping up';
    }
    let tell;
    if (s.auction) {
      const a = s.auction, st = STOPS[a.stop], hi = a.high ? getP(s, a.high) : null;
      this.board.lot(a.stop);
      tell = `<div class="tell auction" style="--c:${stopColor(st)}"><small>Auction on every phone</small>
        <div class="lotline"><b>${esc(st.name)}</b><span class="amt">${a.high ? money(a.bid) : `opens at ${RULES.minBid}`}</span><span class="by">${hi ? 'led by ' + esc(hi.name) : esc(stopKind(st)) + ', list price ' + st.price}</span></div>
        <div class="clock"><i></i></div></div>`;
    } else {
      this.board.lot(-1);
      tell = `<div class="tell"><small>${esc(round)}</small><p class="headline k-${last ? last.kind : 'info'}">${last ? esc(last.text) : ''}</p></div>`;
    }
    this.$main.innerHTML = `
      <div class="who">${p ? `<span class="tok lg" style="--pc:${p.color}">${icon(p.sigil, 40)}</span><div><h2>${esc(p.name)}</h2><p class="status">${status}<span class="idle"></span></p></div>` : ''}</div>
      <div class="dice ${this.rolling ? 'rolling' : ''}">${d ? die(d[0]) + die(d[1]) : '<span class="die ghost"></span><span class="die ghost"></span>'}<span class="sum">${d && !this.rolling ? d[0] + d[1] : ''}</span></div>
      ${tell}`;
  }

  tickClock() {
    const s = this.state; if (!s) return;
    if (s.phase === 'lobby') return this.showTip();
    const idle = this.$main.querySelector('.idle');
    if (idle) {
      const sec = Math.floor((Date.now() - (this.changedAt || Date.now())) / 1000), left = s.due ? Math.ceil((s.due - Date.now()) / 1000) : null;
      const text = this.running || s.auction ? '' : left != null ? (left <= 20 && left > 0 ? `, ${left} s left` : '') : sec >= 30 ? `, waiting ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '';
      if (idle.textContent !== text) idle.textContent = text;
    }
    if (!s.auction) return;
    const bar = this.$main.querySelector('.clock i'); if (!bar) return;
    const left = Math.max(0, s.auction.ends - Date.now()), full = s.auction.high ? RULES.auctionBidMs : RULES.auctionOpenMs;
    bar.style.width = Math.min(100, left / full * 100) + '%'; bar.parentElement.classList.toggle('late', left < 3000);
  }

  // The lobby teaches the game while people join: one line at a time, changing every few seconds.
  showTip(force) {
    const box = this.$lobby.querySelector('.howto'); if (!box) return;
    const i = Math.floor(Date.now() / 6500) % HOWTO.length; if (!force && this.tipShown === i) return; this.tipShown = i;
    box.innerHTML = `<b>How to play</b><div class="tip">${icon(HOWTO[i][0], 34)}<p>${esc(HOWTO[i][1])}</p></div><span class="dots">${HOWTO.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>`;
  }

  renderLobby() {
    const s = this.state, url = this.opts.local ? null : this.opts.joinUrl(s.code), L = RULES.lengths;
    const seats = s.players.map(p => `<div class="seat"><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 24)}</span><b>${esc(p.name)}</b>${p.bot ? `<small>rival</small><button class="x" data-act="removeRival" data-id="${esc(p.id)}" title="Remove">×</button>` : (p.id === s.captain ? '<small>captain</small>' : '')}</div>`).join('');
    const how = this.opts.local ? 'Add each house on the panel beside the board.'
      : url ? 'Scan with your phone camera to take a seat.'
      : 'Open this page on your phone, choose Join a table, and enter the code.';
    const live = this.opts.online ? this.opts.online() : true;
    const linkNote = this.opts.local ? '' : this.opts.linkKind === 'live' ? (live ? 'Anyone can join from their own phone. No account needed.' : 'Connecting the live link. Phones can join once it is up.') : this.opts.linkKind === 'room' ? 'Phones signed in to this Claude account can join from anywhere.' : this.opts.linkKind === 'tabs' ? (this.opts.inClaude ? 'The live link did not connect, so phones cannot reach this table yet. Close the table and host again.' : 'Preview link: other tabs in this browser can join.') : '';
    this.$lobby.innerHTML = `
      <header>${icon('mobius', 62)}<div><h1>${esc(GAME_NAME)}</h1><p>${esc(TAGLINE)} Claim the stops, raise your outposts, and outlast the other houses.</p></div></header>
      <div class="lobby-grid">
        <div class="join">${this.opts.local ? `<div class="local-note">${icon('table', 80)}<b>One-screen table</b></div>` : `${url ? `<div class="qr">${qrSvg(url)}</div>` : ''}<div class="code"><small>Table code</small><b>${esc(s.code)}</b></div>`}<p>${esc(how)}</p><small class="link-note">${esc(linkNote)}</small></div>
        <div class="seats ${s.players.length > 4 ? 'many' : ''}"><h3>Houses at the table <span>${s.players.length} of ${RULES.maxPlayers}</span></h3><div class="seatgrid">${seats || '<p class="empty">No one seated yet.</p>'}</div></div>
        <div class="setup"><h3>Game length</h3>
          ${Object.entries(L).map(([k, v]) => `<button class="opt ${s.length === k ? 'on' : ''}" data-act="length" data-v="${k}"><b>${v.label}</b><small>${esc(lengthBlurb(k, s.players.length))}</small></button>`).join('')}
          <div class="pace"><span>Turn timer</span>${Object.entries(RULES.paces).map(([k, v]) => `<button class="seg ${(s.pace || 'steady') === k ? 'on' : ''}" data-act="pace" data-v="${k}">${v.label}</button>`).join('')}</div>
          <div class="row"><button class="btn ghost" data-act="addRival" ${s.players.length >= RULES.maxPlayers ? 'disabled' : ''}>Add a rival house</button>
          <button class="btn primary" data-act="start" ${s.players.length < RULES.minPlayers ? 'disabled' : ''}>Start the game</button></div>
          <small class="${s.players.length < RULES.minPlayers ? 'need' : ''}">${s.players.length < RULES.minPlayers ? `Seat at least three houses to begin: ${RULES.minPlayers - s.players.length} more to go. Rival houses count.` : this.opts.local ? '' : 'The first phone to join is table captain and can also start the game.'}</small>
        </div>
      </div>
      <div class="howto"></div>`;
    this.showTip(true);
  }

  renderEnding() {
    const s = this.state, w = getP(s, s.standings[0].id);
    const why = s.endWhy === 'last' ? 'Last house standing' : s.endWhy === 'ruin' ? 'Richest house as the first house falls' : 'Richest house on the Strip';
    const awards = (s.awards || []).map((a) => { const p = getP(s, a.id), d = AWARDS[a.k]; return p && d ? `<div class="award"><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 22)}</span><div><b>${esc(d.name)}</b><small>${esc(p.name)} ${esc(d.line(a.n))}</small></div></div>` : ''; }).join('');
    this.$ending.innerHTML = `<div class="crown"><span class="tok xl" style="--pc:${w.color}">${icon(w.sigil, 64)}</span><small>${why}</small><h1>${esc(w.name)}</h1>${awards ? `<div class="awards">${awards}</div>` : ''}</div>
      <ol class="standings">${s.standings.map((r, i) => { const p = getP(s, r.id); return `<li class="${r.out ? 'out' : ''}"><i>${i + 1}</i><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 22)}</span><b>${esc(p.name)}</b><span>${r.out ? 'folded' : money(r.worth)}</span></li>`; }).join('')}</ol>
      <button class="btn primary" data-act="again">Set up a new game</button>`;
  }
}

// QR as inline SVG, on a light plate so phone cameras read it easily.
export function qrSvg(text) {
  try {
    const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="QR code to join this table"><rect width="100%" height="100%" fill="#f6efdc"/><path d="${d}" fill="#07130f"/></svg>`;
  } catch (e) { return ''; }
}
