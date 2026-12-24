// The big screen: board, houses, dice, auctions, cards and the lobby.
import { STOPS, N, RULES, REALMS, CARDS, GAME_NAME, TAGLINE, stopKind, stopColor, LEVEL_NAMES, lengthBlurb } from './data.js';
import { getP, rentFor, stopsOf, hasRealm, netWorth, totalDebt, waitingOn, stipendNow } from './engine.js';
import { Board, W, H, crossesTwist } from './board.js';
import { fxTime } from './host.js';
import { icon, money, esc, die, lumen } from './icons.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export class TV {
  // opts: { act(intent) -> result, joinUrl(code) -> string|null, local: bool, linkKind: string }
  constructor(root, opts) {
    this.root = root; this.opts = opts; this.state = null; this.queue = []; this.running = false; this.lastFx = 0; this.first = true; this.muted = false;
    root.innerHTML = `<div class="stage" id="stage">
      <div class="board"></div>
      <div class="hud">
        <section class="hud-houses"></section>
        <section class="hud-main"></section>
        <section class="hud-side"></section>
      </div>
      <div class="floaters"></div>
      <div class="cardlay" hidden></div>
      <div class="lobby" hidden></div>
      <div class="ending" hidden></div>
      <div class="tv-tools">
        <button class="tool" data-tool="sound" title="Sound">${icon('sound', 22)}</button>
        <button class="tool" data-tool="full" title="Full screen">${icon('expand', 22)}</button>
      </div>
    </div>`;
    this.stage = root.querySelector('.stage');
    this.board = new Board(root.querySelector('.board'));
    this.$houses = root.querySelector('.hud-houses'); this.$main = root.querySelector('.hud-main'); this.$side = root.querySelector('.hud-side');
    this.$lobby = root.querySelector('.lobby'); this.$ending = root.querySelector('.ending'); this.$card = root.querySelector('.cardlay'); this.$float = root.querySelector('.floaters');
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
    if (this.first || state.phase !== 'playing' || !wasPlaying) {
      this.first = false; this.queue = []; this.lastFx = state.seq; this.board.snap(state);
      this.dice = state.turn && state.turn.dice; this.rolling = false; this.$card.hidden = true; return this.render();
    }
    const fresh = state.fx.filter(f => f.n > this.lastFx);
    if (fresh.length) { this.lastFx = fresh[fresh.length - 1].n; this.queue.push(...fresh); }
    if (this.queue.length > 14) { this.queue = []; this.board.snap(state); this.dice = state.turn && state.turn.dice; this.rolling = false; this.$card.hidden = true; this.render(); }
    if (!this.running) { if (this.queue.length) this.run(); else this.render(); }
    else if (state.auction) this.renderMain();
  }

  async run() {
    this.running = true;
    while (this.queue.length) { const f = this.queue.shift(); try { await this.play(f); } catch (e) { /* keep the show going */ } }
    this.running = false;
    this.board.snap(this.state); this.render();
  }

  async play(f) {
    const s = this.state, t = fxTime(f);
    switch (f.k) {
      case 'turn': this.dice = null; this.render(); this.beep('turn'); return wait(t);
      case 'dice': this.dice = f.d; this.rolling = true; this.renderMain(); this.beep('dice'); await wait(t - 250); this.rolling = false; this.renderMain(); return wait(250);
      case 'move': {
        if (f.jump) { const el = this.board.tokenEls[f.p]; if (el) { el.classList.add('warp'); await wait(380); this.board.setShown(f.p, f.to); await wait(40); el.classList.remove('warp'); } return wait(380); }
        const n = Math.abs(f.steps), dir = Math.sign(f.steps), per = Math.min(150, 1900 / n);
        for (let i = 1; i <= n; i++) {
          const a = ((f.from + dir * (i - 1)) % N + N) % N, b = ((f.from + dir * i) % N + N) % N, el = this.board.tokenEls[f.p];
          if (dir > 0 && el && crossesTwist(a, b)) { el.classList.add('flip'); this.board.setShown(f.p, b); await wait(470); el.classList.remove('flip'); continue; }
          this.board.setShown(f.p, b); await wait(per);
        }
        this.board.focus(f.to); return wait(250);
      }
      case 'card': this.showCard(f); this.beep('card'); await wait(t - 300); this.$card.hidden = true; return wait(300);
      case 'end': this.$card.hidden = true; this.render(); this.beep('win'); return;
      case 'cash': this.float(f.p, f.amt); this.beep('coin'); this.renderHouses(); return;
      case 'pay': this.float(f.from, -f.amt); if (f.to !== 'bank') this.float(f.to, f.amt); this.renderHouses(); return;
      case 'toll': this.board.pulse(f.stop, 'pulse'); this.renderMain(); this.beep('bad'); return wait(t);
      case 'buy': case 'sold': this.board.update(s); this.board.pulse(f.stop, 'claim'); this.beep('coin'); this.renderMain(); return wait(t);
      case 'auction': this.render(); this.beep('card'); return wait(t);
      case 'bid': this.renderMain(); this.beep('coin'); return;
      case 'build': this.board.update(s); this.board.pulse(f.stop, 'claim'); return;
      case 'bankrupt': this.render(); this.beep('bad'); return wait(t);
      default: return t ? wait(t) : undefined;
    }
  }

  float(pid, amt) {
    const row = this.$houses.querySelector(`[data-id="${CSS.escape(pid)}"]`); if (!row || !amt) return;
    const el = h(`<span class="float ${amt > 0 ? 'up' : 'down'}">${amt > 0 ? '+' : '−'}${Math.abs(amt)}</span>`);
    const r = row.getBoundingClientRect(), sr = this.stage.getBoundingClientRect();
    el.style.left = ((r.right - sr.left) / this.scale - 40) + 'px'; el.style.top = ((r.top - sr.top) / this.scale + 6) + 'px';
    this.$float.appendChild(el); setTimeout(() => el.remove(), 1500);
  }

  showCard(f) {
    const c = CARDS[f.deck][f.i], p = getP(this.state, f.p);
    this.$card.className = 'cardlay ' + f.deck; this.$card.hidden = false;
    this.$card.innerHTML = `<div class="bigcard"><div class="deck">${icon(f.deck, 34)}<span>${f.deck === 'fate' ? 'Fate' : 'Favor'}</span></div><p></p><div class="for"></div></div>`;
    this.$card.querySelector('p').textContent = c.text;
    this.$card.querySelector('.for').textContent = p ? `Drawn by ${p.name}` : '';
  }

  // ---------- render ----------
  render() {
    const s = this.state; if (!s) return;
    this.board.update(s);
    this.root.dataset.phase = s.phase;
    this.$lobby.hidden = s.phase !== 'lobby'; this.$ending.hidden = s.phase !== 'ended';
    this.root.querySelector('.hud').hidden = s.phase !== 'playing';
    if (s.phase === 'lobby') return this.renderLobby();
    if (s.phase === 'ended') return this.renderEnding();
    this.renderHouses(); this.renderMain(); this.renderSide();
  }

  renderHouses() {
    const s = this.state, waiting = new Set(waitingOn(s));
    this.$houses.classList.toggle('many', s.players.length > 6);
    this.$houses.innerHTML = `<h3>Houses</h3>` + s.players.map((p) => {
      const stops = stopsOf(s, p.id).length, realms = Object.keys(REALMS).filter(r => STOPS.some(x => x.realm === r) && s.owned && STOPS.filter(x => x.realm === r).every(x => s.owned[x.id] && s.owned[x.id].o === p.id));
      const tags = [p.out ? 'folded' : `${stops} ${stops === 1 ? 'stop' : 'stops'}`];
      if (realms.length) tags.push(realms.length === 1 ? REALMS[realms[0]].short : `${realms.length} realms`);
      if (p.inMists) tags.push('in the Mists'); if (p.bot && !p.out) tags.push('rival'); if (totalDebt(s, p.id)) tags.push('in debt');
      return `<div class="house ${s.turn && s.turn.p === p.id ? 'active' : ''} ${p.out ? 'out' : ''} ${waiting.has(p.id) ? 'waiting' : ''}" data-id="${esc(p.id)}">
        <span class="tok" style="--pc:${p.color}">${icon(p.sigil, 24)}</span>
        <div class="who"><b>${esc(p.name)}</b><small>${esc(tags.join(' · '))}</small></div>
        <div class="cash">${p.out ? '' : money(p.cash)}</div></div>`;
    }).join('');
  }

  renderMain() {
    const s = this.state; if (!s || s.phase === 'lobby') return;
    const t = s.turn, p = t ? getP(s, t.p) : null;
    const roundLine = s.maxRounds ? `Round ${s.round} of ${s.maxRounds}` : `Round ${s.round}${stipendNow(s) < RULES.stipend ? ` · stipend ${stipendNow(s)}` : ''}`;
    const last = s.log[s.log.length - 1];
    const d = this.dice;
    let ctx = '';
    if (s.auction) {
      const a = s.auction, st = STOPS[a.stop], hi = a.high ? getP(s, a.high) : null;
      const inPlay = s.players.filter(q => !q.out && !a.passed.includes(q.id));
      ctx = `<div class="ctx auction" style="--c:${stopColor(st)}">
        <div class="lot"><span class="chip">${esc(stopKind(st))}</span><b>${esc(st.name)}</b><small>list price ${st.price}</small></div>
        <div class="bid"><span class="amt">${a.high ? money(a.bid) : 'No bids yet'}</span><span class="by">${hi ? 'led by ' + esc(hi.name) : `opening bid ${RULES.minBid}`}</span></div>
        <div class="clock"><i></i></div>
        <div class="still">${inPlay.map(q => `<span class="tok sm ${a.high === q.id ? 'lead' : ''}" style="--pc:${q.color}">${icon(q.sigil, 16)}</span>`).join('')}<small>still bidding</small></div>
      </div>`;
    } else if (p && s.phase === 'playing') {
      const st = STOPS[this.board.shown[p.id] ?? p.pos], o = s.owned[st.id], owner = o ? getP(s, o.o) : null;
      let detail = st.note;
      if (st.price && !o) detail = `Unclaimed. Price ${st.price}.`;
      else if (owner) detail = o.m ? `Held by ${owner.name}. Mortgaged, no toll.` : `Held by ${owner.name}. Toll ${st.type === 'works' ? `${rentFor(s, st.id, 1)} × the roll` : rentFor(s, st.id)}${st.type === 'hold' && o.lv ? ' · ' + LEVEL_NAMES[o.lv].toLowerCase() : ''}.`;
      let ask = '';
      if (s.debts.length) ask = s.debts.map(x => `${esc(getP(s, x.from).name)} owes ${x.amt} and is raising funds`).join(' · ');
      else if (t.stage === 'buy') ask = `${esc(p.name)} is deciding: claim it or send it to auction`;
      else if (t.stage === 'gate') ask = `${esc(p.name)} may step through a Waygate`;
      else if (t.stage === 'roll') ask = p.inMists ? `${esc(p.name)} is lost in the Mists` : (t.rolls ? `Doubles. ${esc(p.name)} rolls again` : `${esc(p.name)} to roll`);
      else if (t.stage === 'done') ask = `${esc(p.name)} is wrapping up`;
      ctx = `<div class="ctx place" style="--c:${stopColor(st)}"><span class="chip">${esc(stopKind(st))}</span><b>${esc(st.name)}</b><small>${esc(detail)}</small><em>${ask}<span class="idle"></span></em></div>`;
    }
    this.$main.innerHTML = `
      <div class="round">${esc(roundLine)}</div>
      <div class="turn">${p ? `<span class="tok lg" style="--pc:${p.color}">${icon(p.sigil, 40)}</span><h2>${esc(p.name)}</h2>` : ''}</div>
      <div class="dice ${this.rolling ? 'rolling' : ''}">${d ? die(d[0]) + die(d[1]) : '<span class="die ghost"></span><span class="die ghost"></span>'}${d && !this.rolling ? `<span class="sum">${d[0] + d[1]}</span>` : ''}</div>
      <p class="headline k-${last ? last.kind : 'info'}">${last ? esc(last.text) : ''}</p>
      ${ctx}`;
  }

  tickClock() {
    const s = this.state; if (!s) return;
    const idle = this.$main.querySelector('.idle');
    if (idle) { const sec = Math.floor((Date.now() - (this.changedAt || Date.now())) / 1000); const text = sec >= 30 && !s.auction ? ` · waiting ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : ''; if (idle.textContent !== text) idle.textContent = text; }
    if (!s.auction) return;
    const bar = this.$main.querySelector('.clock i'); if (!bar) return;
    const left = Math.max(0, s.auction.ends - Date.now()), full = s.auction.high ? RULES.auctionBidMs : RULES.auctionOpenMs;
    bar.style.width = Math.min(100, left / full * 100) + '%'; bar.parentElement.classList.toggle('late', left < 3000);
  }

  renderSide() {
    const s = this.state, url = this.opts.local ? null : this.opts.joinUrl(s.code);
    const log = s.log.slice(this.opts.local ? -7 : -6).map(l => `<li class="k-${l.kind}">${esc(l.text)}</li>`).join('');
    this.$side.innerHTML = `
      ${this.opts.local ? '' : `<div class="rejoin">${url ? `<div class="qr sm">${qrSvg(url)}</div>` : ''}<div><small>Table code</small><b>${esc(s.code)}</b><small>${url ? 'Scan to rejoin' : 'Enter on your phone'}</small></div></div>`}
      <h3>Chronicle</h3><ul class="log">${log}</ul>`;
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
      <header>${icon('mobius', 62)}<div><h1>${esc(GAME_NAME)}</h1><p>${esc(TAGLINE)} Claim the Strip, raise your outposts, and outlast the other houses.</p></div></header>
      <div class="lobby-grid">
        <div class="join">${this.opts.local ? `<div class="local-note">${icon('table', 80)}<b>One-screen table</b></div>` : `${url ? `<div class="qr">${qrSvg(url)}</div>` : ''}<div class="code"><small>Table code</small><b>${esc(s.code)}</b></div>`}<p>${esc(how)}</p><small class="link-note">${esc(linkNote)}</small></div>
        <div class="seats ${s.players.length > 4 ? 'many' : ''}"><h3>Houses at the table <span>${s.players.length} of ${RULES.maxPlayers}</span></h3><div class="seatgrid">${seats || '<p class="empty">No one seated yet.</p>'}</div></div>
        <div class="setup"><h3>Game length</h3>
          ${Object.entries(L).map(([k, v]) => `<button class="opt ${s.length === k ? 'on' : ''}" data-act="length" data-v="${k}"><b>${v.label}</b><small>${esc(lengthBlurb(k, s.players.length))}</small></button>`).join('')}
          <div class="row"><button class="btn ghost" data-act="addRival" ${s.players.length >= RULES.maxPlayers ? 'disabled' : ''}>Add a rival house</button>
          <button class="btn primary" data-act="start" ${s.players.length < 2 ? 'disabled' : ''}>Start the game</button></div>
          <small>${this.opts.local ? '' : 'The first phone to join is table captain and can also start the game.'}</small>
        </div>
      </div>`;
  }

  renderEnding() {
    const s = this.state, w = getP(s, s.standings[0].id);
    this.$ending.innerHTML = `<div class="crown"><span class="tok xl" style="--pc:${w.color}">${icon(w.sigil, 76)}</span><small>${s.endWhy === 'last' ? 'Last house standing' : 'Richest house on the Strip'}</small><h1>${esc(w.name)}</h1></div>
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
