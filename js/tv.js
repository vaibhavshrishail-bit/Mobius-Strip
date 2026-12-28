import { LobbyFilm } from './lobby-film.js?v=fe77e36f';
// The big screen. In the middle, the board: one strip, the Above on top of it and the Below beneath.
// Along the top, whose turn it is, a spotlight that shows a card for whatever just happened, and the
// table's controls. Along the bottom, every house's purse. Every decision is made on a phone.
import { goalShort, PLAIN, STOPS, N, HALF_N, RULES, REALM_STOPS, GAME_NAME, TAGLINE, AWARDS, RULEBOOK, tableLine, lengthBlurb, hopKind, hopMs, speedX, stopColor, diceFor, minutesLeft, jinglePlays } from './data.js?v=fe77e36f';
import { getP, stopsOf, totalDebt, waitingOn, stipendNow, netWorth, upNext, awardRace, timeLeft, capOn, goalsOpen, underdogBonus } from './engine.js?v=fe77e36f';
import { Board, W, H } from './board.js?v=fe77e36f';
import { fxTime, ROUND_BEAT } from './host.js?v=fe77e36f';
import { confetti, standingsBars, podium } from './alive.js?v=fe77e36f';
import { eventCard, cardHtml } from './cards.js?v=fe77e36f';
import { goalBoard, goalOpening, goalStrip, goalTags, prizeTonight } from './goals.js?v=fe77e36f';
import { howStrip } from './howto.js?v=fe77e36f';
import { Sound, Music, stingOf } from './sound.js?v=fe77e36f';
import { storyHtml, wireStory } from './story.js?v=fe77e36f';
import { icon, money, esc, die, lumen } from './icons.js?v=fe77e36f';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The boot script's record of what this browser can do, its quality tier and its errors. Absent in tests that load the modules alone.
const BOOT = typeof window !== 'undefined' ? window.GC_BOOT : null;
// Redrawing a panel replaces its buttons. If a remote control's focus was on one of them it goes to the same button in
// the new drawing, so a second press of OK lands where the first did; if that button is gone, to the first one there is.
const focusKey = (a) => (a && a.dataset ? ['act', 'tool', 'go', 'v', 'id'].filter(k => a.dataset[k] !== undefined).map(k => `[data-${k}="${a.dataset[k]}"]`).join('') : '');
function keepFocus(root, draw) {
  const a = document.activeElement, key = a && a !== document.body && root.contains(a) ? focusKey(a) : '';
  const out = draw();
  if (key && !root.contains(document.activeElement)) { const b = root.querySelector(key); if (b && !b.disabled) { try { b.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } else if (BOOT && BOOT.dpad) BOOT.focusFirst(); }
  return out;
}
const TIER_NAMES = { auto: 'chosen for this screen', standard: 'Standard', compat: 'Compatibility', basic: 'Basic' };
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

// A big screen is a display: phones join it and the host phone runs it, so it shows nothing to press. ?controls=1 is the
// one exception, for running a table from the screen itself with a remote or a mouse (and for the checks that do so).
const CONTROLS = (() => { try { return /[?&]controls=1\b/.test(location.search); } catch (e) { return false; } })();

export class TV {
  // opts: { act(intent) -> result, joinUrl(code) -> string|null, local: bool, linkKind: string }
  constructor(root, opts) {
    this.root = root; this.opts = opts; this.state = null; this.queue = []; this.running = false; this.lastFx = 0; this.first = true; this.muted = false; this.card = null; this.madeAt = Date.now();
    root.innerHTML = `<div class="stage" id="stage">
      <div class="board"></div>
      <div class="hud">
        <section class="now turnbar"></section>
        <section class="spot"></section>
        <section class="desk"></section>
        <section class="purses"></section>
      </div>
      <div class="floaters"></div>
      <div class="pausedflag" hidden><b>Paused</b><span>Resume from the host phone, or press space here.</span></div>
      <div class="opening" hidden></div>
      <div class="roundbeat" hidden></div>
      <div class="lobby" hidden></div>
      <div class="ending" hidden></div>
      <div class="ceremony" hidden></div>
      <div class="rulesheet" hidden></div>
      <div class="tv-tools">
        <button class="tool" data-tool="text" title="Larger text on the cards and panels">Aa</button>
        <button class="tool" data-tool="calm" title="Calm: fewer moving effects, for a screen that struggles" aria-pressed="false">Calm<span class="more"> mode: fewer moving effects</span></button>
        <button class="tool quality" data-tool="quality" title="Picture quality on this screen: chosen for you, or set by hand">Quality</button>
        <button class="tool" data-tool="rules" title="Rules">${icon('book', 20)}</button>
        <button class="tool" data-tool="sound" title="Sound">${icon('sound', 22)}</button>
        <button class="tool" data-tool="full" title="Full screen">${icon('expand', 22)}</button>
        <button class="tool menu" data-tool="menu" title="Tools" aria-expanded="false">Menu</button>
        <button class="tool last" data-tool="last">Call the last round</button>
        <button class="tool jing" data-tool="jingles" title="Player jingles: every turn, the first round only, or off">Player jingles</button>
      </div>
      <div class="qrsheet" hidden></div>
    </div>`;
    this.stage = root.querySelector('.stage'); if (!opts.local) this.stage.classList.add('hosted');
    // On a display the Menu button stays out of sight until someone moves a pointer or presses a key.
    this.wake = () => { this.stage.classList.add('awake'); clearTimeout(this.wakeT); this.wakeT = setTimeout(() => this.stage.classList.remove('awake'), 6000); };
    if (document.addEventListener) ['mousemove', 'pointerdown', 'keydown'].forEach((k) => document.addEventListener(k, this.wake, true));
    // A display has nothing on it to press, so OK on the remote (or a click anywhere on it) has one job: full screen. A
    // browser only allows full screen from a press on that device, which is why the host phone cannot do it.
    this.fullKey = (e) => {
      if (!this.state || !this.displayOnly() || !BOOT || !BOOT.fs || !BOOT.fs.can || BOOT.fs.on()) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.keyCode !== 13) return;
      const t = e.target; if (t && t.closest && t.closest('button, a, input, select, textarea')) return;
      BOOT.fs.toggle();
    };
    if (document.addEventListener) ['keydown', 'click'].forEach((k) => document.addEventListener(k, this.fullKey));
    // The board is read from across a room, so it starts with its larger text. The Aa button turns that off, and the
    // choice is kept.
    let bigText = true; try { bigText = localStorage.getItem('gc-bigtext') !== 'off'; } catch (e) { /* no storage */ }
    if (bigText) this.stage.classList.add('bigtext');
    root.querySelector('[data-tool="text"]').classList.toggle('on', this.stage.classList.contains('bigtext'));
    // Calm is remembered on this screen: the fog stands still, the last round's edge stops glowing, and no confetti, coin rain or flying dice.
    try { if (localStorage.getItem('gc-calm') === 'on') this.setCalm(true, false); } catch (e) { /* no storage */ }
    // The quality tier this screen was given (or set to by hand): anything below Standard starts calm unless the table has chosen otherwise.
    // Back on a remote closes whatever is open over the board: the rules, the code to scan, the Menu.
    this.onBack = () => {
      if (!this.stage.isConnected) return false;
      const rules = root.querySelector('.rulesheet'), qr = root.querySelector('.qrsheet'), tools = root.querySelector('.tv-tools.open');
      if (rules && !rules.hidden) { rules.hidden = true; return true; }
      if (qr && !qr.hidden) { qr.hidden = true; return true; }
      if (tools) { this.toolsOpen(false); return true; }
      return this.backAtTop();
    };
    if (BOOT) BOOT.backs.push(this.onBack);
    this.tierNow(); if (BOOT) BOOT.onTier = () => { if (this.stage.isConnected) { this.tierNow(); if (this.state) { this.render(); this.reportScreen(); } } };
    this.board = new Board(root.querySelector('.board'));
    this.$houses = root.querySelector('.purses'); this.$now = root.querySelector('.now'); this.$spot = root.querySelector('.spot'); this.$desk = root.querySelector('.desk');
    this.$lobby = root.querySelector('.lobby'); this.$ending = root.querySelector('.ending'); this.$cer = root.querySelector('.ceremony'); this.$float = root.querySelector('.floaters'); this.$opening = root.querySelector('.opening');
    this.fit = () => {
      const zoom = root.classList.contains('zoom');
      const s = zoom ? 0.56 : Math.min(root.clientWidth / W, root.clientHeight / H) || 0.2;
      this.scale = s; this.stage.style.transform = `scale(${s})`;
      this.stage.style.left = zoom ? '0px' : Math.max(0, (root.clientWidth - W * s) / 2) + 'px';
      this.stage.style.top = zoom ? '0px' : Math.max(0, (root.clientHeight - H * s) / 2) + 'px';
      root.style.setProperty('--sw', W * s + 'px'); root.style.setProperty('--sh', H * s + 'px');
    };
    this.ro = new ResizeObserver(this.fit); this.ro.observe(root); this.fit();
    root.addEventListener('click', (e) => { clearTimeout(this.pressTimer); this.pressing = false; const out = this.click(e); if (this.held) { this.held = false; this.render(); } return out; });
    // On the host screen the keyboard runs the show: space pauses, 1 2 3 set the speed.
    this.onKey = (e) => {
      const s = this.state; if (!s || e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Space' && s.phase === 'playing') { e.preventDefault(); this.opts.act({ k: 'pause', on: !s.paused }); }
      else if (['1', '2', '3'].includes(e.key)) this.opts.act({ k: 'speed', v: ['slow', 'normal', 'fast'][Number(e.key) - 1] });
    };
    document.addEventListener('keydown', this.onKey);
    // Sound only starts inside a tap, click or key press, so any of them on this device wakes it (the sound button decides for itself).
    this.onTap = (e) => { if (!(e.target && e.target.closest && e.target.closest('[data-tool="sound"]'))) this.audio(); };
    document.addEventListener('pointerdown', this.onTap, true); document.addEventListener('keydown', this.onTap, true);
    // A button that is being pressed is not redrawn under the pointer (a phone joining would otherwise swallow a click on Start).
    const lift = (ms) => { clearTimeout(this.pressTimer); this.pressTimer = setTimeout(() => { this.pressing = false; if (this.held) { this.held = false; this.render(); } }, ms); };
    root.addEventListener('pointerdown', () => { this.pressing = true; lift(1500); }, true);
    root.addEventListener('pointerup', () => lift(350), true); root.addEventListener('pointercancel', () => lift(0), true); // some phones send the click a moment after the finger lifts
    if (opts.ac) this.audio();
    this.soundIcon();
    this.raf = () => { this.tickClock(); this.rafId = requestAnimationFrame(this.raf); }; this.rafId = requestAnimationFrame(this.raf);
  }

  // What the quality tier means on this screen. Compatibility and Basic start in Calm (the table can still switch it off).
  // A simpler board can still play a lighter film.
  tierNow() {
    const tier = (BOOT && BOOT.tier) || 'standard'; this.tier = tier;
    let chose = null; try { chose = localStorage.getItem('gc-calm'); } catch (e) { /* no storage */ }
    if (!chose) this.setCalm(tier !== 'standard', false);
    const b = this.root.querySelector('[data-tool="quality"]'); if (b) b.textContent = 'Quality: ' + (BOOT && BOOT.tierForced ? TIER_NAMES[tier] : `${TIER_NAMES[tier]} (auto)`);
  }
  nextQuality() {
    if (!BOOT) return;
    const order = ['auto', 'standard', 'compat', 'basic'], now = BOOT.tierForced || 'auto', next = order[(order.indexOf(now) + 1) % order.length];
    clearTimeout(this.toolsTimer); this.toolsTimer = setTimeout(() => this.toolsOpen(false), 12000);
    BOOT.setTier(next); this.tierNow();
    this.toast(next === 'auto' ? `Quality is chosen for this screen again: ${TIER_NAMES[BOOT.tier]}.` : next === 'standard' ? 'Standard: the film and every effect.' : next === 'compat' ? 'Compatibility: the same game with fewer moving effects.' : 'Basic: still board, lighter films.');
  }
  destroy() { this.stopRecap(); clearTimeout(this.wakeT); try { if (this.tune) this.tune.stop(); } catch (e) { /* gone either way */ } if (this.wake && document.removeEventListener) ['mousemove', 'pointerdown', 'keydown'].forEach((k) => document.removeEventListener(k, this.wake, true)); if (this.fullKey && document.removeEventListener) ['keydown', 'click'].forEach((k) => document.removeEventListener(k, this.fullKey)); if (BOOT) { BOOT.onTier = null; const i = BOOT.backs.indexOf(this.onBack); if (i >= 0) BOOT.backs.splice(i, 1); } if (this.film) this.film.destroy(); cancelAnimationFrame(this.rafId); try { this.ro.disconnect(); } catch (e) { /* ignore */ } document.removeEventListener('keydown', this.onKey); document.removeEventListener('pointerdown', this.onTap, true); document.removeEventListener('keydown', this.onTap, true); if (this.ac) this.ac.onstatechange = null; }

  click(e) {
    if (e.target.closest('.opening')) { this.skip && this.skip(); return; }
    if (e.target.closest('.qrsheet')) { this.root.querySelector('.qrsheet').hidden = true; return; }
    const b = e.target.closest('[data-act],[data-tool]'); if (!b) return;
    if (b.dataset.tool === 'film') { this.filmSettings = !this.filmSettings; this.render(); return; }
    if (b.dataset.tool === 'full') {
      if (BOOT && BOOT.fs) { BOOT.fs.toggle(); return; }
      const el = document.documentElement; try { (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen()).catch(() => {}); } catch (err) { /* not allowed here */ } return;
    }
    if (b.dataset.tool === 'menu') return this.toolsOpen(!this.root.querySelector('.tv-tools').classList.contains('open'));
    if (b.dataset.tool === 'qr') return this.showQr();
    if (b.dataset.tool === 'last') return this.callLast();
    if (b.dataset.tool === 'rules') return this.showRules();
    if (b.dataset.tool === 'text') { this.setBigText(!this.stage.classList.contains('bigtext')); this.reportScreen(); return; }
    if (b.dataset.tool === 'calm') { this.setCalm(!this.stage.classList.contains('calm'), true); this.reportScreen(); return; }
    if (b.dataset.tool === 'quality') return this.nextQuality();
    if (b.dataset.tool === 'relink') { if (this.opts.relink) this.opts.relink(); return; }
    if (b.dataset.tool === 'golocal') { if (this.opts.goLocal) this.opts.goLocal(); return; }
    if (b.dataset.tool === 'gohome') { if (b.dataset.sure || !this.state || !this.state.players.length) { if (this.opts.goHome) this.opts.goHome(); } else { b.dataset.sure = '1'; b.textContent = 'Close this table?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Leave'; } }, 3000); } return; }
    if (b.dataset.tool === 'jingles') return this.nextJingles();
    if (b.dataset.tool === 'rulestext') { const el = this.root.querySelector('.rulesheet'); el.classList.toggle('text'); b.textContent = el.classList.contains('text') ? 'Back to the pictures' : 'The full rules in words'; return; }
    if (b.dataset.tool === 'seat') { if (this.opts.seat) this.opts.seat(); return; }
    if (b.dataset.tool === 'sound') { if (this.soundOff()) { this.muted = false; this.audio(); setTimeout(() => this.beep('turn'), 120); } else this.muted = true; this.soundIcon(); this.reportScreen(); return; }
    const a = b.dataset.act; let it = null;
    if (a === 'length') it = { k: 'length', v: b.dataset.v };
    else if (a === 'pace') it = { k: 'pace', v: b.dataset.v };
    else if (a === 'order') it = { k: 'order', v: b.dataset.v };
    else if (a === 'jingles') it = { k: 'jingles', v: b.dataset.v };
    else if (a === 'speed') it = { k: 'speed', v: b.dataset.v };
    else if (a === 'pause') it = { k: 'pause', on: !this.state.paused };
    else if (a === 'addRival') it = { k: 'addRival' };
    else if (a === 'removeRival') it = { k: 'removeRival', id: b.dataset.id };
    else if (a === 'start') it = { k: 'start' };
    else if (a === 'again') it = { k: 'again' };
    else if (a === 'reveal') it = { k: 'reveal' };
    else if (a === 'nightReset') {
      // Two presses, so a stray one cannot wipe the evening's count.
      if (!(this.sureNight && Date.now() - this.sureNight < 5000)) { this.sureNight = Date.now(); b.textContent = 'Press again to clear tonight’s count'; setTimeout(() => { this.sureNight = 0; if (b.isConnected) b.textContent = 'Start the count again'; }, 5000); return; }
      this.sureNight = 0; it = { k: 'nightReset' };
    }
    if (it) { this.audio(); const res = this.opts.act(it); if (res && !res.ok) this.toast(res.err); }
  }

  // ---------- sound: synthesised in sound.js, unlocked by the host's first click ----------
  audio() {
    if (!this.ac) {
      try { const AC = window.AudioContext || window.webkitAudioContext, ac = this.opts.ac || (AC ? new AC() : null); if (ac) { this.ac = ac; this.sound = new Sound(ac); ac.onstatechange = () => this.soundIcon(); } } catch (e) { /* no audio */ }
    }
    // Browsers put sound to sleep until a tap or click, and phones do it again after a call or a trip to another app.
    if (this.ac && this.ac.state !== 'running' && this.ac.resume) { try { const r = this.ac.resume(); if (r && r.then) r.then(() => this.soundIcon(), () => {}); } catch (e) { /* stays quiet */ } }
    return this.ac;
  }
  soundOff() { return this.muted || !this.ac || this.ac.state !== 'running'; }
  // Background music: on unless the host phone or this screen's own setting says otherwise, and only while sound itself is on.
  wantsMusic() { if (this.musicOn === undefined) { let saved = null; try { saved = localStorage.getItem('gc-music'); } catch (e) { /* no storage */ } this.musicOn = saved !== 'off'; } return this.musicOn; }
  setMusic(on) { this.musicOn = !!on; try { localStorage.setItem('gc-music', on ? 'on' : 'off'); } catch (e) { /* no storage */ } this.syncMusic(); }
  syncMusic() {
    const s = this.state, play = this.wantsMusic() && !this.soundOff() && !!s && (s.phase === 'lobby' || s.phase === 'playing');
    try { if (play) { if (!this.tune) this.tune = new Music(this.ac); this.tune.start(); } else if (this.tune) this.tune.stop(); } catch (e) { /* the game goes on without music */ }
  }
  // Calm mode, for a screen that struggles with many moving things at once.
  setCalm(on, save) {
    if (on && this.recap) this.recap.pause();
    this.stage.classList.toggle('calm', on); document.documentElement.classList.toggle('calm', on);
    const b = this.root.querySelector('[data-tool="calm"]'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (save) { try { localStorage.setItem('gc-calm', on ? 'on' : 'off'); } catch (e) { /* no storage */ } this.toast(on ? 'Calm is on: fewer moving effects on this screen.' : 'Calm is off: all the effects are back.'); }
  }
  // House jingles, from the Menu during play: each press steps to the next setting and says which one it is.
  nextJingles() {
    const s = this.state; if (!s) return;
    const keys = Object.keys(RULES.jingles), v = keys[(keys.indexOf(s.jingles || 'every') + 1) % keys.length];
    clearTimeout(this.toolsTimer); this.toolsTimer = setTimeout(() => this.toolsOpen(false), 12000);
    const res = this.opts.act({ k: 'jingles', v }); if (res && !res.ok) return this.toast(res.err);
    this.jingleLabel(v);
  }
  jingleLabel(v) {
    const s = this.state, b = this.root.querySelector('[data-tool="jingles"]'); if (!b || !s) return;
    const text = 'Player jingles: ' + { every: 'every turn', first: 'first round only', off: 'off' }[v || s.jingles || 'every'];
    if (b.textContent !== text) b.textContent = text;
  }
  quiet() { if (this.still === undefined) this.still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); return this.still || this.stage.classList.contains('calm'); }
  // During play the tool buttons fold away behind one Menu button, and close again by themselves.
  toolsOpen(on) {
    const row = this.root.querySelector('.tv-tools'), m = row.querySelector('[data-tool="menu"]');
    row.classList.toggle('open', on); m.textContent = on ? 'Close' : 'Menu'; m.setAttribute('aria-expanded', on ? 'true' : 'false');
    clearTimeout(this.toolsTimer); if (on) this.toolsTimer = setTimeout(() => this.toolsOpen(false), 12000);
    this.sureLast = 0; this.lastLabel(); this.jingleLabel();
  }
  // Calling the last round takes two presses, so a stray one cannot end the game. Once called, the same
  // button calls it off again.
  callLast() {
    const s = this.state; if (!s || s.phase !== 'playing') return;
    clearTimeout(this.toolsTimer); this.toolsTimer = setTimeout(() => this.toolsOpen(false), 12000);
    const send = (it) => { const res = this.opts.act(it); if (res && !res.ok) this.toast(res.err); this.toolsOpen(false); };
    if (s.called) return send({ k: 'lastRound', on: false });
    if (s.maxRounds && s.round >= s.maxRounds) return;
    if (!(this.sureLast && Date.now() - this.sureLast < 6000)) { this.sureLast = Date.now(); clearTimeout(this.sureTimer); this.sureTimer = setTimeout(() => { this.sureLast = 0; this.lastLabel(); }, 6100); return this.lastLabel(); }
    if (Date.now() - this.sureLast < 500) return; // a double press is one press
    send({ k: 'lastRound' });
  }
  lastLabel() {
    const s = this.state, b = this.root.querySelector('[data-tool="last"]'); if (!b || !s) return;
    const final = !!s.maxRounds && s.round >= s.maxRounds, armed = this.sureLast && Date.now() - this.sureLast < 6000;
    b.textContent = s.called ? 'Call off the last round' : final ? 'This is the last round' : armed ? 'Press again: the game ends after this round' : 'Call the last round';
    b.disabled = final && !s.called; b.classList.toggle('armed', !!armed && !s.called && !final);
  }
  // The code to scan, full size, for a phone that is joining late or getting back in.
  showQr(lonely, byPhone) {
    const s = this.state, url = s && !this.opts.local ? this.opts.joinUrl(s.code) : null, el = this.root.querySelector('.qrsheet'); if (!url) return;
    el.innerHTML = `<div class="qrcard"><div class="qr">${qrSvg(url)}</div><div><small>Table code</small><b>${esc(s.code)}</b><p>${lonely ? 'This game was on this screen earlier. Scan to get back in. Not your game? Scan, then choose “Open a new table”.' : 'Scan to join, or to get back in.'}</p><span>${lonely ? 'This closes when someone from the game is back.' : byPhone ? 'The host phone can hide this.' : 'Tap anywhere to close'}</span></div></div>`;
    if (lonely) el.setAttribute('data-lonely', '1'); else el.removeAttribute('data-lonely');
    el.hidden = false;
  }
  // A game that came back to a reloaded screen with none of its people there yet says how to get back in, or how to clear it.
  applyLonely(s) {
    const on = !!(s && s.lonely && s.phase === 'playing' && !this.opts.local); if (on === !!this.lonelyOn) return; this.lonelyOn = on;
    clearTimeout(this.lonelyT); const el = this.root.querySelector('.qrsheet');
    if (on) this.lonelyT = setTimeout(() => { if (this.lonelyOn) this.showQr(true); }, 6000);
    else if (el && el.getAttribute('data-lonely')) { el.hidden = true; el.removeAttribute('data-lonely'); }
  }
  soundIcon() { this.syncMusic(); const b = this.root.querySelector('[data-tool="sound"]'); if (!b) return; const off = this.soundOff(); b.innerHTML = icon(off ? 'mute' : 'sound', 22); b.title = off ? 'Sound is off. Click to turn it on.' : 'Sound is on. Click to turn it off.'; b.setAttribute('aria-label', b.title); }
  beep(name, delay = 0) { const ac = this.ac; if (!ac || !this.sound || this.muted || this.noFx || ac.state !== 'running') return; try { this.sound.play(name, delay); } catch (e) { /* keep the show going */ } }
  sting(stop) { const n = stingOf(stop); if (n) this.beep(n); }

  // How to play on the big screen: the eight pictures first, the full rules in words behind them.
  showRules() {
    const el = this.root.querySelector('.rulesheet'); if (!el) return;
    if (!el.hidden) { el.hidden = true; return; }
    this.toolsOpen(false); // the open Menu would sit over the sheet's own Close button
    el.classList.remove('text');
    el.innerHTML = `<header><h1>How to play</h1><p>${esc(this.state ? tableLine(this.state) : '')}</p><button class="btn ghost" data-tool="rulestext">The full rules in words</button><button class="btn primary" data-tool="rules">Close</button></header>
      ${howStrip('big')}
      <div class="rulebook">${RULEBOOK.map(sec => `<section class="rule"><h4>${esc(sec.title)}</h4><ul>${sec.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>`).join('')}</div>`;
    el.hidden = false;
  }

  toast(text) {
    const el = h(`<div class="tv-toast"></div>`); el.textContent = text; this.stage.appendChild(el); setTimeout(() => el.remove(), 2600);
  }

  // ---------- state in ----------
  // What the host phone asked of this screen: larger text, Calm, sound, and showing the join code again. A setting left
  // at null is the screen's own choice. Whatever the screen ends up showing is reported back (opts.screen), so the host
  // phone's switches always say what is true, and the screen's own buttons and the phone's stay in step.
  applyScreen(sc) {
    if (!sc) return;
    const key = JSON.stringify(sc), first = this.screenKey === undefined; if (key === this.screenKey) return; this.screenKey = key;
    if (typeof sc.big === 'boolean' && sc.big !== this.stage.classList.contains('bigtext')) this.setBigText(sc.big);
    if (typeof sc.calm === 'boolean' && sc.calm !== this.stage.classList.contains('calm')) { this.setCalm(sc.calm, false); try { localStorage.setItem('gc-calm', sc.calm ? 'on' : 'off'); } catch (e) { /* no storage */ } }
    if (typeof sc.mute === 'boolean' && sc.mute !== !!this.muted) { this.muted = sc.mute; if (!sc.mute) this.audio(); this.soundIcon(); }
    if (typeof sc.music === 'boolean' && sc.music !== this.wantsMusic()) this.setMusic(sc.music);
    // Sound effects (dice, coins, jingles) can be off while the music plays, and the other way round.
    this.noFx = sc.fx === false;
    const el = this.root.querySelector('.qrsheet');
    if (sc.qr && sc.qr !== this.qrAsked) { this.qrAsked = sc.qr; if (!first || Date.now() - sc.qr < 60000) this.showQr(false, true); }
    else if (!sc.qr && this.qrAsked) { this.qrAsked = 0; if (el) el.hidden = true; }
  }
  setBigText(on) {
    this.stage.classList.toggle('bigtext', on); const b = this.root.querySelector('[data-tool="text"]'); if (b) b.classList.toggle('on', on);
    if (this.board && this.board.fitNames) this.board.fitNames();
    try { localStorage.setItem('gc-bigtext', on ? 'on' : 'off'); } catch (e) { /* no storage */ }
  }
  // Tell the table what this screen is showing, wherever it differs from what the table has on record.
  reportScreen() {
    const s = this.state, say = this.opts.screen; if (!s || !say) return;
    const sc = s.screen || {}, now = { big: this.stage.classList.contains('bigtext'), calm: this.stage.classList.contains('calm'), mute: !!this.muted, music: this.wantsMusic() };
    for (const k of ['big', 'calm', 'mute', 'music']) if (sc[k] !== now[k]) say(k, now[k]);
  }

  setState(state) {
    // The host hands over the same state object each time, so remember what was last seen instead of comparing objects.
    if (state.phase !== 'ended' && this.recapKey) this.stopRecap();
    const wasPlaying = this.lastPhase === 'playing'; this.state = state;
    // Nobody presses anything on a display, so the screen asks for its sound by itself. A browser that insists on a press
    // first keeps it quiet until then; older television browsers simply start.
    if (!this.askedSound) { this.askedSound = true; if (!this.muted) try { this.audio(); } catch (e) { /* stays quiet */ } }
    this.applyScreen(state.screen); this.applyLonely(state); this.syncMusic(); if (!this.reported) { this.reported = true; setTimeout(() => this.reportScreen(), 0); }
    if (wasPlaying && state.phase === 'ended') this.liveEnd = state.code + ':' + (state.endedAt || 0);
    if (this.lastV !== state.v) { this.lastV = state.v; this.changedAt = Date.now(); }
    this.lastPhase = state.phase;
    this.board.ensureTokens(state);
    this.root.querySelector('.pausedflag').hidden = !(state.paused && state.phase === 'playing');
    this.shaking(state.phase === 'playing' && !state.paused && state.turn && state.shake === state.turn.p && state.turn.stage === 'roll' ? state.shake : null);
    this.stage.classList.toggle('finalround', state.phase === 'playing' && !!state.maxRounds && state.round >= state.maxRounds);
    if (state.phase !== 'playing') { this.first = false; this.lastFx = state.seq; return this.catchUp(); }
    if (this.first || !wasPlaying) {
      // A game that has only just begun plays from its opening; a table picked up part-way shows where things stand.
      this.first = false; const open = state.fx.find(f => f.k === 'open');
      if (!open || state.seq - open.n > 6) { this.lastFx = state.seq; return this.catchUp(); }
      this.lastFx = open.n - 1; this.queue = []; this.card = null; this.dice = null; this.board.snap(state);
    }
    const fresh = state.fx.filter(f => f.n > this.lastFx);
    if (fresh.length) { this.lastFx = fresh[fresh.length - 1].n; this.queue.push(...fresh); }
    if (this.queue.length > 26) this.catchUp();
    if (!this.running) { if (this.queue.length) this.run(); else this.render(); }
    else { this.renderDesk(); if (state.auction) { this.renderSpot(); this.renderHouses(); } }
  }
  // Drop any animation still waiting and show the table exactly as it stands.
  catchUp() {
    const state = this.state; this.queue = []; this.now = null; this.$opening.hidden = true; this.skip && this.skip();
    this.board.snap(state); this.dice = state.turn && state.turn.dice; this.rolling = false; clearInterval(this.tumble); this.tumble = null; this.cashTw = {}; this.cashSeen = {};
    if (state.phase === 'playing') { const last = [...state.fx].reverse().find(f => eventCard(state, f, this.ctx())); this.card = last ? eventCard(state, last, this.ctx()) : null; this.crownLeader(); }
    else { this.leader = undefined; this.board.setLeader(null); this.roundWorth = null; this.finaleRung = false; this.shaking(null); const rb = this.root.querySelector('.roundbeat'); if (rb) rb.hidden = true; }
    this.faceDown = false;
    this.render();
  }

  async run() {
    this.running = true;
    while (this.queue.length) {
      while (this.state.paused && this.state.phase === 'playing') await wait(150);
      const f = this.queue.shift(); if (!f) break;
      try { await this.play(f); } catch (e) { /* keep the show going */ }
    }
    this.running = false; this.now = null;
    this.board.snap(this.state); this.render();
  }
  // A pause in the show that a click can cut short.
  hold(ms) { return new Promise((res) => { const t = setTimeout(done, ms); const self = this; function done() { clearTimeout(t); if (self.skip === done) self.skip = null; res(); } this.skip = done; }); }
  ctx() { return { pos: (pid) => (this.board.shown[pid] !== undefined ? this.board.shown[pid] : (getP(this.state, pid) || {}).pos) }; }
  show(card) { if (!card) return; this.card = this.gloss(card); this.renderSpot(true); }
  // A made-up word gets its plain meaning beside it the first time it comes up in a game.
  gloss(card) {
    const st = card.stop !== undefined && card.stop !== null ? STOPS[card.stop] : null, label = card.label || '';
    const key = label === 'The Twist' ? 'twist' : label === 'Tithe' || (st && st.type === 'levy') ? 'levy' : /Waygate/.test(label) || (st && st.type === 'gate') ? 'gate' : st && st.type === 'start' ? 'start' : null;
    const seen = this.glossed || (this.glossed = new Set()); if (!key || seen.has(key) || !PLAIN[key]) return card; seen.add(key);
    return { ...card, tags: (card.tags || '') + `<span class="etag plain">${esc(PLAIN[key])}</span>` };
  }

  // Each event plays in order: its card goes up in the spotlight, the board acts it out, and the show
  // waits long enough for the table to take it in. The wait scales with the table's speed.
  async play(f) {
    const s = this.state, x = speedX(s), t = fxTime(f, x);
    this.now = f.k; if (f.k === 'turn') this.turnOf = f.p;
    // A house's first homecoming gets its card. After that the coins and the rain say it, and the spotlight stays on the move.
    if (f.k !== 'move' && f.k !== 'auction' && !(f.k === 'cash' && f.again)) this.show(eventCard(s, f, this.ctx()));
    switch (f.k) {
      case 'open': this.glossed = new Set(); this.render(); this.showOpening(f, t); await this.hold(t); clearTimeout(this.openT); this.$opening.hidden = true; return;
      case 'turn': {
        this.dice = null; this.board.focus(-1); this.board.spot(false);
        if (!this.roundWorth) this.roundWorth = Object.fromEntries(s.players.map(p => [p.id, netWorth(s, p.id)]));
        if (f.nr) await this.roundBeat(f);
        // One sound at a time: when the crown moves or the last round begins, the house jingle waits for that sound to finish.
        let late = this.crownLeader() ? 0.6 : 0; this.render();
        if (!this.quiet()) setTimeout(() => { if (this.turnOf === f.p && this.now === 'turn') this.board.beacon(f.p); }, 180);
        if (f.last && !this.finaleRung) { this.finaleRung = true; this.beep('finale', late); late += 1.1; }
        // The table chooses how often the jingles play. Without one, a turn starts with the short chime.
        const who = getP(s, f.p); if (jinglePlays(s.jingles, 'turn', f.r || s.round)) this.jingle(who && who.jingle, late); else this.beep('turn', late);
        return wait(f.nr ? Math.max(0, t - ROUND_BEAT * x) : t);
      }
      case 'dice': {
        // The roll is the moment of the turn, so it happens large in the spotlight: the dice tumble there, settle, and
        // the card names where the player is heading. On a display that is the only place the dice are shown; the turn card says the total.
        this.shaking(null); const who = getP(s, f.p); this.dice = f.d; this.rolling = true; this.renderNow(); this.rollCard(who, f.d, null, false); this.throwDice(f.p, f.d.length); this.beep('dice'); await wait(t * 0.6); this.rolling = false; this.renderNow();
        // The moment the dice settle, the stop this house is heading for lights up and the rest of the board steps
        // back. A roll that moves nobody (still lost in the Mist) leaves the board as it is.
        const go = this.queue[0] && this.queue[0].k === 'move' && this.queue[0].p === f.p ? this.queue[0] : null;
        this.rollCard(who, f.d, go, true); this.beep('settle');
        if (go) { this.board.spot(true); this.board.focus(go.to); }
        return wait(t * 0.4);
      }
      case 'move': {
        this.renderNow(); this.board.spot(true); this.board.focus(f.to); // lit from the start of the move, wherever it began
        const el = this.board.tokenEls[f.p];
        if (f.jump) { if (el) { el.classList.add('warp'); await wait(420 * x); this.board.setShown(f.p, f.to); await wait(60); el.classList.remove('warp'); } this.board.focus(f.to); return wait(Math.max(0, t - 480 * x)); }
        const n = Math.abs(f.steps), dir = Math.sign(f.steps), wrap = (v) => ((v % N) + N) % N, legs = [];
        for (let i = 1; i <= n; i++) {
          const a = wrap(f.from + dir * (i - 1)), b = wrap(f.from + dir * i), kind = hopKind(a, b), ms = hopMs(kind, n) * x;
          // A long card move hurries, and a hop every tenth of a second is only a blur: those stops are glided over.
          legs.push({ a, b, ms, kind, flip: kind === 'twist', hop: kind === 'straight' && !this.quiet() && ms >= 100 });
        }
        // The whole move is one animation (see Board.journey). What happens on the way is set off as each stop begins.
        const begin = (i, leg) => {
          const before = legs[i - 1];
          if (before && before.kind === 'straight') { this.beep('hop'); if (!this.quiet()) this.board.step(f.p, before.b); }
          // The Twist explains itself once for each player. After that the flip on the board is enough.
          if (leg.kind === 'twist') { const seen = this.twisted || (this.twisted = new Set()); if (!seen.has(f.p)) { seen.add(f.p); this.show(eventCard(s, { k: 'twist', p: f.p, down: leg.b >= HALF_N }, this.ctx())); } this.beep(leg.b >= HALF_N ? 'twistdown' : 'twistup'); setTimeout(() => this.board.twistFx(leg.b >= HALF_N), leg.ms * 0.55); }
        };
        if (legs.length) { begin(0, legs[0]); await this.board.journey(f.p, legs, begin); }
        if (this.board.moving !== f.p) return; // the table caught up while this token was on the road
        this.board.setShown(f.p, f.to); this.board.focus(f.to); if (!this.quiet()) this.board.pulse(f.to, 'arrive'); setTimeout(() => this.board.ripple(f.p), 120); if (STOPS[f.to].type !== 'start') this.sting(f.to); return wait(350 * x);
      }
      case 'draw': this.faceDown = true; this.renderNow(); this.beep('card'); return wait(t);
      case 'card': { const el = this.$spot.firstElementChild; if (this.faceDown && el) { el.classList.remove('fresh'); el.classList.add('turned'); this.beep('flip'); } this.faceDown = false; this.renderNow(); if (!el || !el.classList.contains('turned')) this.beep('card'); this.beep(f.deck, 0.3); return wait(t); }
      case 'end': this.render(); this.beep('win'); return;
      case 'cash': this.coins('bank', f.p, f.amt); this.float(f.p, f.amt); if (f.why === 'stipend') { this.coinRain(0); this.beep('home'); this.beep('rain', 0.25); } else if (f.why === 'omen') { this.beep('omen'); this.beep('coin', 0.5); } else if (f.why !== 'goal') this.beep('coin'); this.renderHouses(); return t ? wait(t) : undefined;
      case 'goal': this.renderHouses(); this.beep('goal'); return wait(t);
      case 'goalsopen': {
        // Half-time. The game stops for a few seconds between two turns to say what the second half is for: the three
        // goals and what each pays, anyone already in line, and who is in the bottom half by worth, which is who a
        // comeback is there for.
        this.beep('omen');
        const awards = f.awards || [], low = s.players.filter(p => !p.out && underdogBonus(s, p.id) > 0);
        const cards = s.goals.map(g => {
          const rows = awards.filter(a => a.g === g.id).map(a => {
            const p = getP(s, a.p);
            return `<li><span style="border-left:6px solid ${p.color}">${a.nth === 1 ? '★ ' : ''}${esc(p.name)}</span><b>+${a.amt}</b></li>`;
          }).join('');
          return `<section><h2>${esc(goalShort(g))}</h2><ul>${rows || `<li><span>Open to everyone</span><b>${money(prizeTonight(s, g.id))}</b></li>`}</ul></section>`;
        });
        const lowLine = low.length ? `<p class="half-low"><b>In the bottom half by worth:</b> ${low.map(p => `<span class="tok xs" style="--pc:${p.color}">${icon(p.sigil, 15)}</span>${esc(p.name)}`).join(' ')}</p>` : '';
        this.$opening.innerHTML = `<div class="open-card half"><small>Half-time</small><h1>The goals are open</h1><p>★ The first player to reach a goal takes its prize. Later players take half.</p><div class="prize-table">${cards.join('')}</div>${lowLine}</div>`;
        this.$opening.classList.remove('with-goals');
        this.$opening.hidden = false;
        await this.hold(t);
        this.$opening.hidden = true;
        return;
      }
      case 'cardfx': this.crownLeader(); this.board.update(s); this.renderHouses(); this.beep('favor'); return wait(t); // the crown is on the house the card names
      case 'pay': this.coins(f.from, f.to, f.amt); this.float(f.from, -f.amt); if (f.to !== 'bank') this.float(f.to, f.amt); this.renderHouses(); return;
      case 'toll': case 'levy': this.board.pulse(f.stop, 'pulse'); this.renderNow(); this.beep(f.k, 0.55); return wait(t);
      case 'buy': case 'sold': this.board.update(s); this.board.pulse(f.stop, 'claim'); this.board.lot(-1); this.beep(f.k === 'buy' ? 'claim' : 'sold'); this.renderNow(); return wait(t);
      case 'nosale': this.board.lot(-1); return wait(t);
      case 'auction': this.render(); if (f.from !== 'exchange') this.beep('bell'); return wait(t);
      case 'bid': this.renderSpot(); this.renderHouses(); this.paddle(f.p, f.amt); this.beep('bid'); return;
      case 'build': this.board.update(s); this.board.rise(f.stop, f.down); this.beep(f.down ? 'coin' : 'build'); if (!f.down) this.beep('pop', 0.5); return wait(t);
      case 'bankrupt': this.render(); this.beep('bad'); return wait(t);
      case 'mists': this.renderNow(); this.beep('mists'); return wait(t);
      case 'free': this.renderNow(); this.beep('favor'); return wait(t);
      case 'gate': this.renderNow(); this.beep('gate'); return wait(t);
      case 'debt': this.renderNow(); this.beep('bad'); return wait(t);
      case 'trade': this.board.update(s); this.renderHouses(); this.renderNow(); this.beep('claim'); return wait(t);
      case 'notrade': if (t) this.beep('bid'); return wait(t);
      // A whole realm: every one of its stops lights up and rings, so the table sees which tolls have just doubled.
      case 'realm': { const ids = REALM_STOPS[f.realm] || []; this.board.update(s); this.board.crown(ids); this.renderHouses(); this.beep('home'); this.beep('build', 0.35); await wait(t); this.board.crown([]); return; }
      case 'lastcall': case 'playon': this.renderDesk(); this.beep(f.k === 'lastcall' ? 'bell' : 'favor'); return wait(t);
      default: this.renderNow(); return t ? wait(t) : undefined;
    }
  }

  // Money is seen to move: coins fly from the payer's token to the payee's purse. The bank sits in the spotlight.
  spot(who, purse) {
    if (who === 'bank') return { x: W / 2, y: 150 };
    if (purse) {
      const el = this.$houses.querySelector(`[data-id="${CSS.escape(who)}"] .tok`); if (!el) return null;
      const r = el.getBoundingClientRect(), sr = this.stage.getBoundingClientRect();
      return { x: (r.left + r.width / 2 - sr.left) / this.scale, y: (r.top + r.height / 2 - sr.top) / this.scale };
    }
    const c = this.board.centerOf(who); return c && !Number.isNaN(c.x) ? c : null;
  }
  // ---------- moments ----------
  // A house's own jingle, when its turn begins.
  jingle(id, delay = 0) { const ac = this.ac; if (!ac || !this.sound || this.muted || this.noFx || ac.state !== 'running') return; try { if (this.tune) this.tune.duck(1.4 + delay); this.sound.jingle(id, delay); } catch (e) { /* no sound, no harm */ } }
  // While a house holds its roll button down, the dice on the big screen rattle.
  shaking(pid) {
    if ((pid || null) === (this.shaker || null)) return; this.shaker = pid || null;
    clearInterval(this.rattleTimer); this.rattleTimer = null; this.rattleFaces = null;
    if (pid) {
      const n = diceFor(this.state.length), shake = () => { this.rattleFaces = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6)); this.renderNow(); this.beep('rattle'); };
      shake(); this.rattleTimer = setInterval(shake, 190);
    } else this.renderNow();
  }
  // The dice leave the roller's token and land in the tray.
  throwDice(pid, n) {
    const a = this.spot(pid, false), dice = [...this.$spot.querySelectorAll('.bigdice .die')]; if (this.quiet() || !a || !dice.length) return;
    const sr = this.stage.getBoundingClientRect();
    for (let i = 0; i < Math.min(n, dice.length); i++) {
      const el = h('<i class="flydie"></i>'); this.$float.appendChild(el); setTimeout(() => el.remove(), 560);
      if (!el.animate) continue;
      const r = dice[i].getBoundingClientRect(), end = { x: (r.left + r.width / 2 - sr.left) / this.scale, y: (r.top + r.height / 2 - sr.top) / this.scale };
      const mid = { x: (a.x + end.x) / 2, y: Math.min(a.y, end.y) - 60 }, at = (p, sc, rot) => `translate(${p.x.toFixed(0)}px,${p.y.toFixed(0)}px) scale(${sc}) rotate(${rot}deg)`;
      el.animate([{ transform: at(a, 0.4, 0), opacity: 0 }, { transform: at(a, 0.6, 40), opacity: 1, offset: 0.08 }, { transform: at(mid, 1.2, 300), opacity: 1, offset: 0.55 }, { transform: at(end, 2.4, 540), opacity: 0 }], { duration: 420, delay: i * 45, easing: 'ease-out', fill: 'both' });
    }
  }
  // The dice card in the spotlight. While the dice tumble their faces change; once settled the card shows the total and
  // the picture of the stop the house is heading for.
  rollCard(p, d, go, settled) {
    clearInterval(this.tumble); this.tumble = null; if (!p) return;
    const n = d.length, sum = d.reduce((a, b) => a + b, 0), same = new Set(d).size === 1, any = () => 1 + Math.floor(Math.random() * 6);
    const faces = (list) => list.map(die).join('');
    const side = `<div class="bigdice n${n} ${settled ? 'settled' : 'rolling'}${settled && same ? ' same' : ''}"><span class="faces">${faces(settled ? d : d.map(any))}</span><b class="sum">${settled ? sum : ''}</b></div>`;
    const here = this.board.shown[p.id], stop = settled && go && !go.jump ? go.to : (here === undefined ? p.pos : here);
    const to = settled && go && !go.jump ? STOPS[go.to] : null;
    this.card = { tone: 'roll', label: settled && same ? (n === 3 ? 'Triples' : 'Doubles') : 'The roll', title: settled ? `${p.name} rolls ${sum}` : `${p.name} rolls`, long: p.name.length > 8, line: to ? `On to ${to.name}.` : settled ? '' : `From ${STOPS[stop].name}.`, stop, who: p, side };
    this.renderSpot(!settled);
    if (!settled && !this.quiet()) this.tumble = setInterval(() => { const el = this.$spot.querySelector('.bigdice.rolling .faces'); if (!el) { clearInterval(this.tumble); this.tumble = null; return; } el.innerHTML = faces(d.map(any)); }, 85);
  }
  // The richest house wears the crown. It is only moved between turns, so it does not flicker with every coin.
  crownLeader() {
    const s = this.state; if (!s || s.phase !== 'playing') return false;
    const rows = s.players.filter(p => !p.out).map(p => ({ id: p.id, w: netWorth(s, p.id) })).sort((a, b) => b.w - a.w);
    const lead = rows.length > 1 && rows[0].w > rows[1].w ? rows[0].id : null;
    if (lead === this.leader) return false;
    const first = this.leader === undefined; this.leader = lead; this.board.setLeader(lead);
    if (lead && !first) { this.crownAt = Date.now(); this.beep('crown', 0.1); return true; }
    return false;
  }
  // Between rounds: three seconds of how every house stands, richest on top, each bar sliding to its new place.
  async roundBeat(f) {
    const s = this.state, el = this.root.querySelector('.roundbeat'); if (!el || !s) return;
    const was = this.roundWorth || {}, rows = s.players.filter(p => !p.out).map(p => { const now = netWorth(s, p.id); return { id: p.id, name: p.name, color: p.color, sigil: p.sigil, now, was: was[p.id] === undefined ? now : was[p.id] }; });
    this.roundWorth = Object.fromEntries(rows.map(r => [r.id, r.now]));
    // One line on the awards: which one is being run for this round, and who is in front. And how long is left.
    const race = awardRace(s), rp = race && getP(s, race.id), rd = race && AWARDS[race.k];
    const raceHtml = rp && rd ? `<footer class="rb-race"><small>Award race</small><b>${esc(rd.name)}</b><span class="tok" style="--pc:${rp.color}">${icon(rp.sigil, 20)}</span><span class="who">${esc(rp.name)}, ${esc(rd.line(race.n))} so far</span></footer>` : '';
    const tl = !f.last && timeLeft(s), about = tl ? ` · about ${minutesLeft(tl.ms)} minutes left` : '';
    el.innerHTML = standingsBars(rows, { title: f.last ? 'Final round' : `Round ${f.r}`, note: f.last ? 'When every player has had their turn, the richest player wins.' : s.maxRounds ? `of ${s.maxRounds}${about}` : '', extra: raceHtml }) + (s.goals ? `<aside class="rb-night">${goalBoard(s)}</aside>` : '');
    el.hidden = false; el.classList.remove('go'); void el.offsetWidth; this.beep('round');
    requestAnimationFrame(() => el.classList.add('go'));
    await this.hold(ROUND_BEAT * Math.min(speedX(s), 1.3));
    el.hidden = true; el.classList.remove('go');
  }
  // Coins fall on Firstlight when a house comes home.
  coinRain(stop) {
    const el0 = this.board.stopEls[stop]; if (this.quiet() || !el0) return;
    const r = el0.getBoundingClientRect(), sr = this.stage.getBoundingClientRect(), cx = (r.left + r.width / 2 - sr.left) / this.scale, top = (r.top - sr.top) / this.scale, bottom = (r.bottom - sr.top) / this.scale + 40;
    for (let i = 0; i < 14; i++) {
      const el = h('<i class="coin"></i>'); this.$float.appendChild(el); setTimeout(() => el.remove(), 2200);
      if (!el.animate) continue;
      const x = cx - 46 + (i * 37 % 92), y0 = top - 70 - (i * 53 % 90);
      el.animate([{ transform: `translate(${x}px,${y0}px) scale(.8)`, opacity: 0 }, { transform: `translate(${x}px,${y0 + 30}px) scale(1)`, opacity: 1, offset: 0.15 }, { transform: `translate(${x + (i % 2 ? 8 : -8)}px,${bottom}px) scale(1)`, opacity: 1, offset: 0.85 }, { transform: `translate(${x}px,${bottom + 6}px) scale(.6)`, opacity: 0 }], { duration: 950, delay: i * 70, easing: 'cubic-bezier(.4, 0, .9, .6)', fill: 'both' });
    }
  }
  // A bid: the bidder's house card jumps and a paddle with the amount goes up over it.
  paddle(pid, amt) {
    const row = this.$houses.querySelector(`[data-id="${CSS.escape(pid)}"]`), p = getP(this.state, pid); if (!row || !p) return;
    row.classList.remove('bidjump'); void row.offsetWidth; row.classList.add('bidjump');
    const r = row.getBoundingClientRect(), sr = this.stage.getBoundingClientRect();
    const el = h(`<span class="paddle" style="--pc:${p.color}"><b>${Number(amt).toLocaleString('en-US')}</b></span>`);
    // On the card's own right-hand end, not above it: above is where the Below's realm labels are.
    el.style.left = ((r.right - sr.left) / this.scale - 86) + 'px'; el.style.top = ((r.top - sr.top) / this.scale + 10) + 'px';
    this.$float.appendChild(el); setTimeout(() => el.remove(), 2100);
  }

  coins(from, to, amt) {
    if (this.still === undefined) this.still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const a = this.spot(from, false), b = this.spot(to, true); if (this.still || !a || !b || !amt) return;
    const n = Math.abs(amt) <= 50 ? 3 : Math.abs(amt) <= 200 ? 5 : 8, x = speedX(this.state);
    if (to !== 'bank') (this.cashDue || (this.cashDue = {}))[to] = Date.now() + 850 * x;
    for (let i = 0; i < n; i++) {
      const el = h('<i class="coin"></i>'); this.$float.appendChild(el); setTimeout(() => el.remove(), 2600 * x);
      if (!el.animate) continue;
      const mx = (a.x + b.x) / 2 + (Math.random() - 0.5) * 70, my = Math.min(a.y, b.y) - 50 - Math.random() * 50, at = (p, sc) => `translate(${p.x.toFixed(0)}px,${p.y.toFixed(0)}px) scale(${sc})`;
      el.animate([{ transform: at(a, 0.5), opacity: 0 }, { transform: at(a, 1), opacity: 1, offset: 0.1 }, { transform: at({ x: mx, y: my }, 1.15), opacity: 1, offset: 0.5 }, { transform: at(b, 0.8), opacity: 1, offset: 0.92 }, { transform: at(b, 0.3), opacity: 0 }], { duration: 1100 * x, delay: i * 90 * x, easing: 'ease-in-out', fill: 'both' });
    }
  }

  float(pid, amt) {
    const row = this.$houses.querySelector(`[data-id="${CSS.escape(pid)}"]`); if (!row || !amt) return;
    const el = h(`<span class="float ${amt > 0 ? 'up' : 'down'}">${amt > 0 ? '+' : '−'}${Math.abs(amt)}</span>`);
    const r = row.getBoundingClientRect(), sr = this.stage.getBoundingClientRect();
    el.style.left = ((r.left + r.width / 2 - sr.left) / this.scale) + 'px'; el.style.top = ((r.top - sr.top) / this.scale - 8) + 'px';
    this.$float.appendChild(el); setTimeout(() => el.remove(), 1900);
  }

  // The opening, shown once: what every house starts with, how the game is won, and tonight's goals and omen, since
  // those decide how a house will want to play. Nothing else: the rest is on the board and in the rules.
  showOpening(f, ms) {
    const s = this.state, dealt = f.dealt || {}, any = Object.keys(dealt).length > 0;
    const win = s.maxRounds ? `The richest player after ${s.maxRounds} rounds wins.` : 'The first player to be ruined ends the game, and the richest player wins.';
    const step = (ic, word) => `<li><span>${icon(ic, 54)}</span><b>${word}</b></li>`;
    // First, the whole game in one line. Then, on its own card, what is different tonight.
    const how = `<div class="open-card howwin"><span class="ecard-label">How to win</span>
      <ol class="howsteps">${step('dice', 'Roll')}${step('deed', 'Buy stops')}${step('coin', 'Collect tolls')}${step('crown', 'Be the richest')}</ol>
      <p>${diceFor(s.length) === 3 ? '<b>A Sprint: three dice every turn.</b> ' : ''}${win} Every player starts with <b>${f.cash.toLocaleString('en-US')} coins</b>${any ? ' and three stops' : ''}. <b>${esc(s.players[0].name)} rolls first.</b></p>
      ${any ? `<div class="open-grid ${s.players.length > 4 ? 'many' : ''}">${s.players.map(p => `<div class="open-house"><span class="tok lg" style="--pc:${p.color}">${icon(p.sigil, 30)}</span><b>${esc(p.name)}</b><span class="cash">${money(f.cash)}</span>
        <ul>${(dealt[p.id] || []).slice().sort((a, b) => a - b).map(id => `<li style="--c:${stopColor(STOPS[id])}"><i></i>${esc(STOPS[id].name)}<em>${STOPS[id].price}</em></li>`).join('')}</ul></div>`).join('')}</div>` : ''}</div>`;
    const tonight = s.goals ? `<div class="open-card"><span class="ecard-label">Tonight</span>${goalOpening(s)}</div>` : '';
    this.$opening.innerHTML = how; clearTimeout(this.openT);
    if (tonight) this.openT = setTimeout(() => { if (!this.$opening.hidden && this.state === s) { this.$opening.innerHTML = tonight; this.beep('omen'); } }, Math.max(2500, (ms || 11000) * 0.4));
    this.$opening.classList.toggle('with-goals', !!s.goals);
    this.$opening.hidden = false;
  }

  // ---------- render ----------
  render() {
    const s = this.state; if (!s) return;
    this.board.update(s);
    this.root.dataset.phase = s.phase;
    const reading = s.phase === 'ended' && s.revealed === false;
    if (s.phase !== 'lobby' && this.film) {
      this.film.destroy(); this.film = null; this.filmSettings = false;
    }
    this.$lobby.hidden = s.phase !== 'lobby' || !(this.filmSettings || this.filmBroken); this.$ending.hidden = s.phase !== 'ended' || reading; this.$cer.hidden = !reading; if (!reading) this.cerKey = null;
    this.root.querySelector('.hud').hidden = s.phase !== 'playing';
    if (s.phase !== 'playing') { this.board.lot(-1); this.board.focus(-1); this.board.spot(false); this.$opening.hidden = true; this.root.querySelector('.qrsheet').hidden = true; if (this.root.querySelector('.tv-tools.open')) this.toolsOpen(false); }
    if (s.phase === 'lobby') return this.renderLobby();
    if (s.phase === 'ended') return reading ? this.ceremony() : this.renderEnding();
    this.renderHouses(); this.renderNow(); this.renderSpot(); this.renderDesk();
  }

  // While events are still playing, the panels stay with the house whose move is on screen.
  shownTurn() {
    const s = this.state, now = s.turn ? s.turn.p : null;
    if (!this.running || !this.turnOf || !getP(s, this.turnOf)) this.turnOf = now;
    return this.turnOf;
  }

  // One purse per house.
  renderHouses() {
    const s = this.state, waiting = new Set(waitingOn(s)), turn = this.shownTurn();
    this.$houses.className = 'purses n' + s.players.length;
    const lot = s.auction && !this.queue.some(f => f.k === 'auction') && (this.now === 'auction' || this.now === 'bid' || !this.running) ? s.auction : null;
    // Coins count to their new total instead of jumping. Money on its way in a coin flight is counted as it arrives.
    const seen = this.cashSeen || (this.cashSeen = {}), tw = this.cashTw || (this.cashTw = {}), shownCash = {}, counting = {}, at = Date.now(), x = speedX(s);
    for (const p of s.players) {
      const was = seen[p.id];
      if (was !== undefined && was !== p.cash && !this.quiet()) {
        const from = tw[p.id] ? tw[p.id].now : was, due = p.cash > from && this.cashDue && this.cashDue[p.id] > at ? this.cashDue[p.id] : at;
        tw[p.id] = { from, to: p.cash, now: from, t0: due, ms: Math.min(700, 700 * x) };
        if (!this.cashRaf) this.cashRaf = requestAnimationFrame(() => this.tickCash());
      } else if (was !== p.cash) delete tw[p.id];
      // Read off the clock here as well, so a screen that was hidden for a moment never keeps a stale figure.
      if (tw[p.id]) { const w = tw[p.id], k = (at - w.t0) / Math.max(1, w.ms); if (k >= 1) delete tw[p.id]; else w.now = w.from + (w.to - w.from) * (1 - (1 - Math.max(0, k)) ** 3); }
      seen[p.id] = p.cash; shownCash[p.id] = tw[p.id] ? Math.round(tw[p.id].now) : p.cash; if (tw[p.id]) counting[p.id] = tw[p.id].to > tw[p.id].from ? 'up' : 'down';
    }
    // On a display the desk is gone, so the house that plays next is marked on its own plate.
    const after = this.displayOnly() && !lot ? upNext(s, this.shownTurn(), 1)[0] : null, nextUp = after && after.id !== turn ? after.id : null;
    this.$houses.innerHTML = s.players.map((p) => {
      const stops = stopsOf(s, p.id).length;
      const lid = capOn(s, p.id);
      // While a lot is under the hammer the plates are the scoreboard: who holds the high bid, and who has dropped out.
      const high = lot && lot.high === p.id, dropped = lot && !high && (lot.passed || []).includes(p.id);
      const note = high ? `high bid ${lot.bid.toLocaleString('en-US')}` : dropped ? 'dropped out' : totalDebt(s, p.id) ? 'in debt' : p.inMists ? 'in the Mist' : lid ? `tolls held to ${lid}` : `${stops} ${stops === 1 ? 'stop' : 'stops'}`;
      const lead = this.leader === p.id;
      return `<div class="purse ${nextUp === p.id ? 'isnext ' : ''}${turn === p.id ? 'active' : ''} ${waiting.has(p.id) && !this.running && !s.auction ? 'waiting' : ''} ${lead ? 'lead' : ''} ${lead && this.crownAt && Date.now() - this.crownAt < 1600 ? 'crowned' : ''}${high ? ' bidlead' : ''}${dropped ? ' bidout' : ''}" data-id="${esc(p.id)}">
        <span class="tok" style="--pc:${p.color}">${icon(p.sigil, 26)}${lead ? `<i class="crownmark" title="In the lead">${icon('crown', 18)}</i>` : ''}</span>${nextUp === p.id ? '<i class="nexttag">Next</i>' : ''}
        <div class="who"><b>${esc(p.name)}</b><span class="cash ${counting[p.id] || ''}">${money(shownCash[p.id])}</span><small class="${/stops?$/.test(note) ? 'plain' : ''}">${esc(note)} · worth ${netWorth(s, p.id).toLocaleString('en-US')}</small></div></div>`;
    }).join('');
  }

  tickCash() {
    this.cashRaf = 0; const tw = this.cashTw || {}, at = Date.now(); let live = false;
    for (const [id, w] of Object.entries(tw)) {
      const k = Math.max(0, Math.min(1, (at - w.t0) / Math.max(1, w.ms))), e = 1 - (1 - k) ** 3; w.now = w.from + (w.to - w.from) * e;
      const el = this.$houses.querySelector(`[data-id="${CSS.escape(id)}"] .cash`);
      if (k >= 1) { delete tw[id]; if (el) { el.className = 'cash'; el.innerHTML = money(w.to); } }
      else { live = true; if (el) { const c = 'cash ' + (w.to > w.from ? 'up' : 'down'); if (el.className !== c) el.className = c; el.innerHTML = money(Math.round(w.now)); } }
    }
    if (live) this.cashRaf = requestAnimationFrame(() => this.tickCash());
  }

  // Whose turn it is, what they are doing, and the dice.
  renderNow() {
    const s = this.state; if (!s || s.phase !== 'playing') return;
    const t = s.turn, pid = this.shownTurn(), p = pid ? getP(s, pid) : null, shake = this.rattleFaces && this.shaker === pid ? this.rattleFaces : null, d = shake || this.dice;
    if (this.board.side) this.board.side(s, pid);
    const display = this.displayOnly(); let status = '';
    if (p) {
      if (shake) status = 'shaking the dice';
      else if (this.now === 'dice') status = this.rolling || !this.dice ? 'rolling' : `rolled ${this.dice.reduce((a, b) => a + b, 0)}`;
      else if (this.now === 'move') status = display && this.dice ? `rolled ${this.dice.reduce((a, b) => a + b, 0)}` : 'on the road';
      else if (!t || t.p !== p.id || this.running) status = '';
      else if (s.debts.length) status = s.debts.map(x => `${x.from === p.id ? 'owes' : esc(getP(s, x.from).name) + ' owes'} ${x.amt} and is raising funds`).join(', ');
      else if (s.auction) status = 'sent it to auction';
      else if (t.stage === 'buy') status = `deciding on ${esc(STOPS[t.offer].name)}`;
      else if (t.stage === 'gate') status = t.open ? 'may stop, or step through to any Waygate' : 'may step through a Waygate';
      else if (t.stage === 'card') status = 'has a card to turn over';
      else if (t.stage === 'roll') status = p.inMists ? 'lost in the Mist' : (t.rolls ? `rolled ${diceFor(s.length) === 3 ? 'triples' : 'doubles'}, goes again` : 'to roll');
      else if (t.stage === 'done') status = 'wrapping up';
    }
    // On a display the dice belong to the spotlight card, which shows them large as they are thrown, so this card does not
    // repeat them. Its last row is the way back in for anyone whose phone has left the game. The one time the dice do
    // show here is while a phone is shaking them, before the throw.
    const diceRow = `<div class="dice n${diceFor(s.length)} ${shake ? 'rattle' : ''}${d && !shake && !this.rolling && this.now === 'dice' ? ' landed' : ''}">${d && (shake || !this.rolling) ? d.map(die).join('') : '<span class="die ghost"></span>'.repeat(diceFor(s.length))}<span class="sum">${d && !this.rolling && !shake ? d.reduce((x, y) => x + y, 0) : ''}</span></div>`;
    this.$now.innerHTML = `${display ? this.tableLine() : ''}
      <div class="who">${p ? `<span class="tok xl" style="--pc:${p.color}">${icon(p.sigil, 50)}</span><div><small>Now playing</small><h2>${esc(p.name)}</h2><p class="status">${status}<span class="idle"></span></p></div>` : ''}</div>
      ${display && !shake ? this.backIn() : diceRow}`;
  }
  // The way back into the game, always in the same corner of a display: a code to scan, and the table's four letters for
  // anyone typing it in. A phone that has left (a closed tab, a wrong tap) gets its own seat back either way.
  backIn() {
    const s = this.state, url = this.opts.local || !this.opts.joinUrl ? null : this.opts.joinUrl(s.code);
    if (url && (!this.backQr || this.backQr.url !== url)) this.backQr = { url, svg: qrSvg(url) };
    return `<div class="backin">${url && this.backQr.svg ? `<span class="bq">${this.backQr.svg}</span>` : ''}<div><small>Left the game? Scan to get back in</small><span class="codeline"><i>Code</i><b>${esc(s.code)}</b></span></div></div>`;
  }

  // A table that phones join needs no controls on the big screen: it is a display from its first second, before the
  // first phone has joined as well as after. Only ?controls=1 (see CONTROLS) keeps the screen's own buttons until a
  // phone hosts. (A one-screen game, and a table
  // whose only people sit at the screen itself, keep the full desk.)
  displayOnly() { const s = this.state, c = s && s.captain; const on = !(this.opts || {}).local && (!CONTROLS || (!!c && !/^(local-|#)/.test(String(c)))); const cl = this.stage && this.stage.classList; if (cl && cl.contains && cl.contains('display') !== on) cl.toggle('display', on); return on; }
  // What is left of the desk on a display: the round, the time left, and the code for anyone who needs to get back in.
  tableLine() {
    const s = this.state, tl = s.maxRounds && s.round < s.maxRounds ? timeLeft(s) : null, mins = tl ? minutesLeft(tl.ms) : 0;
    const round = s.maxRounds ? `<b>Round ${s.round}</b> of ${s.maxRounds}${s.round === s.maxRounds ? ', the last' : ''}` : `<b>Round ${s.round}</b>`;
    return `<div class="roundline">${round}${tl ? ` · ${mins} min left` : ''}</div>`;
  }

  // The spotlight: a card for the last thing that happened, or the lot while an auction runs.
  renderSpot(fresh) {
    const s = this.state; if (!s || s.phase !== 'playing') return;
    let card = this.card;
    const live = s.auction && !this.queue.some(f => f.k === 'auction');
    if (live && (this.now === 'auction' || this.now === 'bid' || !this.running)) { card = eventCard(s, { k: 'auction', stop: s.auction.stop }, this.ctx()); this.board.lot(s.auction.stop); }
    else if (!s.auction) this.board.lot(-1);
    // The turn card, which stands while the table waits for a roll, carries tonight's three goals and where each stands.
    // Before the goals open they are shown at the opening and between rounds, and are on every phone; the turn card keeps
    // only the omen's name. Once they are open the race is on the turn card every turn.
    if (card && card.tone === 'turn' && s.goals) card = goalsOpen(s) ? { ...card, tags: goalTags(s), extra: goalStrip(s) } : { ...card, tags: goalTags(s, true) };
    const html = card ? cardHtml(card, 'wide') : `<article class="ecard wide tone-info above empty"><div class="ecard-text"><span class="ecard-label">${esc(GAME_NAME)}</span><h2>${esc(TAGLINE)}</h2></div></article>`;
    if (this.spotHtml === html && !fresh) return;
    this.spotHtml = html; this.$spot.innerHTML = html;
    if (fresh) { const el = this.$spot.firstElementChild; if (el) el.classList.add('fresh'); }
  }

  // The table's own controls: the round, the speed, pause, and the code for anyone who needs to get back in.
  renderDesk() {
    const s = this.state; if (!s || s.phase !== 'playing') return;
    const url = this.opts.local ? null : this.opts.joinUrl(s.code);
    // Time left at this table's own pace, to the nearest five minutes. Not shown in the last round, which says so itself.
    const tl = s.maxRounds && s.round < s.maxRounds ? timeLeft(s) : null, mins = tl ? minutesLeft(tl.ms) : 0;
    const left = tl ? `<span class="left" title="About ${mins} minutes left at this table’s pace">${icon('hourglass', 18)}${mins} min</span>` : '';
    const round = s.maxRounds ? `<b>Round ${s.round}</b><span>of ${s.maxRounds}${s.round === s.maxRounds ? ', the last' : ''}</span>${left}` : `<b>Round ${s.round}</b><span>${stipendNow(s) < RULES.stipend ? `Firstlight Stipend ${stipendNow(s)}` : 'no round limit'}</span>`;
    // Who should get ready. While a move is still being shown, the house whose turn has already begun comes first.
    const shown = this.shownTurn(), ahead = s.turn && shown !== s.turn.p && getP(s, s.turn.p) ? [getP(s, s.turn.p), ...upNext(s, s.turn.p, 2)] : upNext(s, shown, 3);
    const final = !!s.maxRounds && s.round >= s.maxRounds;
    const next = ahead.length ? `<div class="upnext"><small>Next</small><span class="tok" style="--pc:${ahead[0].color}">${icon(ahead[0].sigil, 20)}</span><b>${esc(ahead[0].name)}</b>${ahead.slice(1).map(p => `<i></i><span class="tok" style="--pc:${p.color}" title="${esc(p.name)}">${icon(p.sigil, 20)}</span>`).join('')}</div>`
      : final ? '<div class="upnext end"><small>Next</small><b>The last turn of the game</b></div>' : '';
    const html = `<div class="round">${round}</div>
      <div class="speed"><span>Speed</span>${Object.entries(RULES.speeds).map(([k, v]) => `<button class="seg ${(s.speed || 'slow') === k ? 'on' : ''}" data-act="speed" data-v="${k}">${v.label}</button>`).join('')}<button class="seg pause ${s.paused ? 'on' : ''}" data-act="pause">${s.paused ? 'Resume' : 'Pause'}</button></div>
      ${next}
      ${this.opts.local ? '' : `<div class="rejoin"><div><small>Table code</small><b>${esc(s.code)}</b></div>${url ? '<button class="seg" data-tool="qr">Show QR code</button>' : ''}</div>`}`;
    this.lastLabel(); this.jingleLabel();
    if (this.deskHtml === html) return; if (this.pressing) { this.held = true; return; } this.deskHtml = html; keepFocus(this.$desk, () => { this.$desk.innerHTML = html; });
  }

  tickClock() {
    const s = this.state; if (!s || s.phase !== 'playing') return;
    const idle = this.$now.querySelector('.idle');
    if (idle) {
      const sec = Math.floor((Date.now() - (this.changedAt || Date.now())) / 1000), left = s.due ? Math.ceil((s.due - Date.now()) / 1000) : null;
      const text = this.running || s.auction || s.paused ? '' : left != null ? (left <= 20 && left > 0 ? `, ${left} s left` : '') : sec >= 30 ? `, waiting ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '';
      if (idle.textContent !== text) idle.textContent = text;
    }
    if (!s.auction || s.paused) return;
    const bar = this.$spot.querySelector('.clock i'); if (!bar) return;
    const left = Math.max(0, s.auction.ends - Date.now()), full = s.auction.high ? RULES.auctionBidMs : RULES.auctionOpenMs;
    bar.style.width = Math.min(100, left / full * 100) + '%'; bar.parentElement.classList.toggle('late', left < 3000);
    // Once somebody has bid, the last seconds are called out: going once, going twice.
    const card = this.$spot.querySelector('.ecard'), going = !s.auction.high || this.running ? 0 : left < 2600 ? 2 : left < 5200 ? 1 : 0, key = s.auction.stop + ':' + s.auction.high + ':' + s.auction.bid;
    if (card) { if (going) card.dataset.going = going === 2 ? 'Going twice…' : 'Going once…'; else delete card.dataset.going; }
    if (going && this.goingKey !== key + ':' + going) { this.goingKey = key + ':' + going; this.beep('gavel'); if (going === 2) this.beep('gavel', 0.16); }
  }

  // Back with nothing open. In the lobby it is the Leave button, which asks once more if houses are seated. During a
  // game it opens the Menu, where the table can be closed: Back alone never ends a game. On the result it does nothing.
  backAtTop() {
    const s = this.state; if (!s) return false;
    if (s.phase === 'lobby') {
      const b = [...this.root.querySelectorAll('[data-tool="gohome"]')].find(x => x.offsetParent !== null);
      if (b) { b.click(); try { if (b.isConnected) b.focus(); } catch (e) { /* no focus here */ } return true; }
      if (!this.displayOnly()) return false;
      // A display has no Leave button. Back leaves an empty table at once, and asks once more before closing one with people at it.
      if (!s.players.length || (this.backAsk && Date.now() - this.backAsk < 3000)) { this.backAsk = 0; clearTimeout(this.backT); if (this.opts.goHome) this.opts.goHome(); return true; }
      this.backAsk = Date.now(); this.render(); clearTimeout(this.backT);
      this.backT = setTimeout(() => { this.backAsk = 0; if (this.stage.isConnected && this.state && this.state.phase === 'lobby') this.render(); }, 3100);
      return true;
    }
    if (s.phase === 'playing' && this.root.querySelector('.tv-tools')) { this.toolsOpen(true); return true; }
    return false;
  }

  // A house that has just sat down gets one short arrival animation. It is put on the seat in the page, not into the
  // lobby's markup, so the lobby is never redrawn for it; if the lobby is redrawn for another reason while it plays,
  // the animation is picked up where it was (a negative delay).
  greetSeats(root) {
    try {
      const s = this.state, seen = this.seatSeen || (this.seatSeen = {}), now = Date.now(), first = !this.lobbyDrawn; this.lobbyDrawn = true;
      for (const p of s.players) if (!(p.id in seen)) seen[p.id] = first ? 0 : now;
      for (const id of Object.keys(seen)) if (!s.players.some(p => p.id === id)) delete seen[id];
      if (!root || typeof root.querySelectorAll !== 'function') return;
      const fresh = s.players.filter(p => now - seen[p.id] < 950); if (!fresh.length) return;
      for (const el of root.querySelectorAll('.seat[data-seat]')) {
        const p = fresh.find(x => x.id === el.getAttribute('data-seat')); if (!p || el.hasAttribute('data-arrived')) continue;
        el.style.setProperty('--pc', p.color); el.style.animationDelay = `-${now - seen[p.id]}ms`; el.setAttribute('data-arrived', '');
      }
    } catch (e) { /* a seat that does not animate is still a seat */ }
  }

  renderLobby() {
    const s = this.state, url = this.opts.local ? null : this.opts.joinUrl(s.code), L = RULES.lengths;
    const seated = s.order === 'seated';
    // A house that has won tonight wears its count of wins beside its name, in the film's roster and in the full lobby alike.
    const won = (id) => { const r = s.night && s.night.rows[id]; return r && r.wins ? `<span class="won" title="${r.wins} ${r.wins === 1 ? 'win' : 'wins'} tonight">${icon('crown', 16)}${r.wins}</span>` : ''; };
    const seats = s.players.map((p, i) => `<div class="seat" data-seat="${esc(p.id)}">${seated ? `<i class="nth">${i + 1}</i>` : ''}<span class="tok" style="--pc:${p.color}">${icon(p.sigil, 24)}</span><b>${esc(p.name)}</b>${won(p.id)}${p.bot ? `<small>bot</small>${this.displayOnly() ? '' : `<button class="x" data-act="removeRival" data-id="${esc(p.id)}" title="Remove">×</button>`}` : `${p.id === s.captain ? '<small>host</small>' : ''}<span class="wdice" data-id="${esc(p.id)}"></span>`}</div>`).join('');
    const how = this.opts.local ? 'Add each player on the panel beside the board.'
      : url ? 'Scan with your phone camera to take a seat.'
      : 'Open this page on your phone, choose Join a table, and enter the code.';
    const live = this.opts.online ? this.opts.online() : true;
    // Where the way in stands: local (no phones), live (phones can join), preview (other tabs of this browser only),
    // connecting (the first few seconds), or down / lost (no phone can reach this table, so no code is shown for it).
    const link = this.opts.local ? 'local' : this.opts.linkLost ? 'lost' : this.opts.linkKind === 'live' ? (live ? 'live' : Date.now() - this.madeAt < 9000 ? 'connecting' : 'down') : this.opts.linkKind === 'room' ? 'live' : this.opts.linkKind === 'tabs' ? (this.opts.inClaude ? 'down' : 'preview') : 'lost';
    if (BOOT && this.linkSaid !== link) { this.linkSaid = link; BOOT.note('link', `${link} (${this.opts.linkKind || 'none'}${this.opts.linkClient ? ', ' + this.opts.linkClient + ' client' : ''})`); }
    const seatedNote = `table ${s.code}, ${s.players.length} seated`;
    if (BOOT && this.seatedSaid !== seatedNote) { this.seatedSaid = seatedNote; BOOT.note('lobby', seatedNote); }
    const where = url ? url.replace(/^https?:\/\//, '').replace(/#.*$/, '').replace(/\/(index\.html)?$/, '') : '';
    if (link === 'live' && url && (this.joinAddress !== url || !this.joinGraphic)) {
      this.joinAddress = url; this.joinGraphic = qrSvg(url);
    }
    const qr = link === 'live' && url ? this.joinGraphic : '';
    const linkNote = this.opts.local ? '' : this.opts.linkKind === 'live' ? (live ? 'Anyone can join from their own phone. No account needed.' : Date.now() - this.madeAt < 5000 ? 'Connecting the live link. Phones can join once it is up.' : 'The live link is not answering, so phones cannot join yet. Check this screen’s internet connection. If it stays down, close this table and choose “Play on one screen”.') : this.opts.linkKind === 'room' ? 'Phones signed in to this Claude account can join from anywhere.' : this.opts.linkLost ? 'This browser could not open the live link, so phones cannot join a table hosted here. Host on a laptop or a phone instead, and show that screen on the TV.' : this.opts.linkKind === 'tabs' ? (this.opts.inClaude ? 'The live link did not connect, so phones cannot reach this table yet. Close the table and host again.' : 'Preview link: other tabs in this browser can join.') : '';
    const night = s.night && s.night.games ? s.night : null;
    const tonight = () => {
      const rows = s.players.map(p => ({ p, r: night.rows[p.id] || { wins: 0, played: 0, awards: [] } })).sort((a, b) => b.r.wins - a.r.wins || b.r.awards.length - a.r.awards.length);
      const top = rows.length && rows[0].r.wins > 0 && (rows.length < 2 || rows[0].r.wins > rows[1].r.wins) ? rows[0].p.id : null;
      const card = ({ p, r }) => `<div class="nightcard ${p.id === top ? 'top' : ''}"><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 26)}</span><div class="nm"><b>${esc(p.name)}</b><small>${r.awards.length ? esc(r.awards.slice().reverse().map(k => (AWARDS[k] || {}).name).filter(Boolean).join(' · ')) : r.played ? 'no award yet' : 'new to the table'}</small></div><div class="wins"><b>${r.wins}</b><small>${r.wins === 1 ? 'win' : 'wins'}</small></div></div>`;
      return `<div class="howrow tonight"><h3>Tonight <span>${night.games} ${night.games === 1 ? 'game' : 'games'} played</span><button class="btn ghost sm" data-tool="rules">How to play</button><button class="btn ghost sm" data-act="nightReset">Start the count again</button></h3><div class="nightgrid">${rows.map(card).join('')}</div></div>`;
    };
    // The cinematic lobby is the usual one. It is made here and only here, and if making or filling it fails for any
    // reason (a browser that cannot lay it out, a film that will not load), the plain lobby below takes over at once:
    // the code to join, the seats and Start never depend on the film.
    if (!this.filmSettings && !this.filmBroken) {
      if (this.pressing) { this.held = true; return; }
      try {
        if (!this.film) { this.film = new LobbyFilm(this.stage, { tier: this.tier }); }
        this.film.root.hidden = false;
        const display = this.displayOnly(), asking = !!this.backAsk && Date.now() - this.backAsk < 3000, count = s.players.length, missing = RULES.minPlayers - count, hostP = this.opts.local ? null : s.players.find(p => p.id === s.captain && !p.bot), hostName = hostP ? (hostP.name.length > 16 ? hostP.name.slice(0, 15) + '…' : hostP.name) : '';
        const fix = `<div class="tour-fix"><button data-tool="relink">Try again</button><button data-tool="golocal">Play on one screen</button></div>`;
        const join = link === 'local' ? `<h3>One-screen table</h3><p>${esc(how)}</p>`
          : link === 'connecting' ? `<h3>Opening the table</h3><div class="tour-wait" role="progressbar" aria-label="Connecting"><i></i></div><p>Connecting the live link. The code to join appears here in a moment.</p>`
          : link === 'down' || link === 'lost' ? `<h3>Phones cannot join yet</h3><p>${esc(link === 'lost' ? 'This browser could not open the live link that phones use to reach a table.' : 'The live link is not answering. Check this screen’s internet connection.')}</p>${fix}`
          : link === 'preview' ? `<h3>Join the table</h3><p>${esc(linkNote)}</p><div class="tour-code"><span>Table code</span><strong>${esc(s.code)}</strong></div>`
          : `<h3>${qr ? 'Scan to join' : 'Join the table'}</h3>
             ${qr ? `<div class="qr">${qr}</div>` : ''}
             <div class="tour-code"><span>${qr ? 'or enter' : 'Table code'}</span><strong>${esc(s.code)}</strong></div>
             <p class="tour-url">at <b>${esc(where)}</b></p>`;
        const filmRoot = this.film.root; keepFocus(filmRoot, () => this.film.update(join, `
          <h4>Players seated <span>${count} / ${RULES.maxPlayers}</span></h4>
          <div class="seatgrid">${seats || '<p>Waiting for the first player</p>'}</div>
          ${display ? `<p class="tour-status${missing <= 0 && hostName && !asking ? ' ready' : ''}">${asking ? 'Press Back again to close this table.' : !count ? 'The first phone to join is the host.' : !hostName ? 'Waiting for a phone to host the table.' : missing > 0 ? `<b>${esc(hostName)}</b> is the host. ${missing} more ${missing === 1 ? 'player' : 'players'} to start: join, or add bots from ${esc(hostName)}’s phone.` : `<b>${esc(hostName)}</b> starts the game from their phone.`}</p>
          ${missing <= 0 ? `<p>${esc(L[s.length].label)} · ${seated ? 'As seated' : 'Shuffled order'}</p>` : ''}${BOOT && BOOT.fs && BOOT.fs.can ? '<p class="tour-fs">Press OK on the remote for full screen</p>' : ''}` : `          <div class="tour-actions">
            ${this.opts.seat ? '<button data-tool="seat">Take a seat</button>' : ''}
            <button data-act="addRival" ${count >= RULES.maxPlayers ? 'disabled' : ''}>Add a bot</button>
            <button data-tool="film">Settings</button>
            <button data-tool="gohome">Leave</button>
          </div>
          <button class="tour-start${hostName ? ' by-host' : ''}" data-act="start" ${missing > 0 ? 'disabled' : ''}>${hostName && missing <= 0 ? `<span>${esc(hostName)}</span> starts the game` : 'Start game'}</button>
          <p>${missing > 0 ? `Seat ${missing} more ${missing === 1 ? 'player' : 'players'} to start` : esc(L[s.length].label) + ' · ' + (seated ? 'As seated' : 'Shuffled order')}${this.opts.local ? '' : hostName ? ` · <b>${esc(hostName)}</b>’s phone is the host` : ' · the first phone to join is the host'}</p>`}`)); this.greetSeats(filmRoot);
        // It must really be on the screen. A browser that could not lay the film lobby out leaves it with no size at all.
        const measure = (el) => (el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null), box = measure(this.film.root), room = measure(this.stage);
        if (box && room && room.width > 200 && (box.width < 200 || box.height < 200)) throw new Error('the film lobby has no size on this screen');
        this.$lobby.hidden = true;
        this.renderWarm();
        return;
      } catch (e) {
        this.filmBroken = true; if (BOOT) { BOOT.err('lobby film', e && e.message); BOOT.note('film', 'off: the plain lobby is shown'); }
        try { if (this.film) this.film.destroy(); } catch (e2) { /* it is gone either way */ } this.film = null;
      }
    }
    if (this.film) this.film.root.hidden = true;
    this.$lobby.hidden = false;
    const html = `
      <header><div><h1>${esc(GAME_NAME)}</h1><p>${esc(TAGLINE)}</p></div>${this.filmBroken ? '' : '<button class="btn" data-tool="film">Back to film</button>'}<button class="btn ghost" data-tool="gohome">Leave</button></header>
      <div class="lobby-grid">
        <div class="panel join">${this.opts.local ? `<div class="local-note">${icon('table', 80)}<b>One-screen table</b></div>` : link === 'connecting' ? `<div class="join-wait"><div class="tour-wait" role="progressbar" aria-label="Connecting"><i></i></div><b>Opening the table</b></div>` : link === 'down' || link === 'lost' ? `<div class="join-wait"><b>Phones cannot join yet</b><div class="join-fix"><button class="btn primary" data-tool="relink">Try again</button><button class="btn" data-tool="golocal">Play on one screen</button></div></div>` : `${qr || (link === 'preview' && url) ? `<div class="qr">${qr || qrSvg(url)}</div>` : ''}<div class="code"><small>Table code</small><b>${esc(s.code)}</b></div>`}<p>${esc(link === 'live' && where ? `${how} Or open ${where} and enter the code.` : link === 'connecting' ? 'Connecting the live link. The code to join appears here in a moment.' : link === 'lost' ? 'This browser could not open the live link that phones use to reach a table.' : link === 'down' ? 'The live link is not answering. Check this screen’s internet connection.' : how)}</p><small class="link-note">${esc(link === 'down' || link === 'lost' || link === 'connecting' ? '' : linkNote)}</small>${this.opts.seat ? '<button class="btn ghost sm" data-tool="seat">Take a seat on this screen</button>' : ''}</div>
        <div class="panel seats ${s.players.length > 4 ? 'many' : ''}"><h3>Players at the table <span>${s.players.length} of ${RULES.maxPlayers}</span></h3><div class="seatgrid">${seats || '<p class="empty">No one seated yet.</p>'}</div>
          <button class="btn ghost" data-act="addRival" ${s.players.length >= RULES.maxPlayers ? 'disabled' : ''}>Add a bot</button></div>
        <div class="panel setup"><h3>Game length</h3>
          ${Object.entries(L).map(([k, v]) => `<button class="opt ${s.length === k ? 'on' : ''}" data-act="length" data-v="${k}"><b>${v.label}</b><small>${esc(lengthBlurb(k, s.players.length, s.speed))}</small></button>`).join('')}
          <div class="pace"><span>Turn timer</span>${Object.entries(RULES.paces).map(([k, v]) => `<button class="seg ${(s.pace || 'steady') === k ? 'on' : ''}" data-act="pace" data-v="${k}">${v.label}</button>`).join('')}</div>
          <div class="pace"><span>Speed</span>${Object.entries(RULES.speeds).map(([k, v]) => `<button class="seg ${(s.speed || 'slow') === k ? 'on' : ''}" data-act="speed" data-v="${k}">${v.label}</button>`).join('')}</div>
          <div class="pace"><span>Turn order</span><button class="seg ${seated ? '' : 'on'}" data-act="order" data-v="shuffled">Shuffled</button><button class="seg ${seated ? 'on' : ''}" data-act="order" data-v="seated">As seated</button></div>
          <div class="pace jing"><span>Jingles</span>${Object.entries(RULES.jingles).map(([k, v]) => `<button class="seg ${(s.jingles || 'every') === k ? 'on' : ''}" data-act="jingles" data-v="${k}">${v.label}</button>`).join('')}</div>
          <button class="btn primary big" data-act="start" ${s.players.length < RULES.minPlayers ? 'disabled' : ''}>Start the game</button>
          <small class="${s.players.length < RULES.minPlayers ? 'need' : ''}">${s.players.length < RULES.minPlayers ? `Seat at least three players to begin: ${RULES.minPlayers - s.players.length} more to go. Bots count.` : this.opts.local ? '' : 'The first phone to join is the host phone: it runs the table and starts the game.'}</small>
        </div>
      </div>
      ${night ? tonight() : `<div class="howrow"><h3>How to play <button class="btn ghost sm" data-tool="rules">Bigger, with the full rules</button></h3>${howStrip()}</div>`}`;
    // The pictures carry a fresh id every time they are drawn, so compare without those: the lobby is only rebuilt
    // when something a person can see has changed, not for every practice throw.
    const sig = html.replace(/\bart\d+\b/g, 'art');
    if (this.lobbyHtml !== sig) { if (this.pressing) { this.held = true; return; } this.lobbyHtml = sig; keepFocus(this.$lobby, () => { this.$lobby.innerHTML = html; }); }
    this.greetSeats(this.$lobby);
    this.renderWarm();
  }

  // The awards, read out one at a time before the result: the award and what it is for, then the house it goes
  // to, with that house's jingle. Skip, on this screen or on the host phone, goes straight to the result.
  ceremony() {
    const s = this.state, key = s.code + ':' + (s.endedAt || 0); this.lobbyHtml = '';
    if (this.cerKey === key) return; this.cerKey = key;
    // A screen that was not watching when the game ended (a page opened or reloaded since) shows the result.
    if (this.liveEnd !== key) { setTimeout(() => { if (this.state.phase === 'ended' && this.state.revealed === false) this.opts.act({ k: 'reveal' }); }, 0); return; }
    this.readAwards(key);
  }
  async readAwards(key) {
    const s = this.state, el = this.$cer, pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const list = (s.awards || []).map(a => ({ a, p: getP(s, a.id), d: AWARDS[a.k] })).filter(x => x.p && x.d);
    const on = () => this.cerKey === key && this.state.phase === 'ended' && this.state.revealed === false;
    el.innerHTML = `<header><h2>The awards</h2><p>One for every player, then the result.</p></header><div class="cer-card"></div><div class="cer-dots">${list.map(() => '<i></i>').join('')}</div><button class="skip" data-act="reveal">Skip to the result</button>`;
    const card = el.querySelector('.cer-card'), dots = [...el.querySelectorAll('.cer-dots i')];
    await pause(1200);
    for (let i = 0; i < list.length && on(); i++) {
      const { a, p, d } = list[i];
      card.className = 'cer-card'; card.dataset.i = i;
      card.innerHTML = `<small>Award ${i + 1} of ${list.length}</small><h1>${esc(d.name)}</h1><p class="for">${esc(d.line(a.n))}</p><div class="cer-slot"><p class="goes">goes to…</p><div class="cer-who"><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 64)}</span><b>${esc(p.name)}</b></div></div>`;
      void card.offsetWidth; card.classList.add('in'); this.beep('flip'); dots.forEach((dot, j) => dot.classList.toggle('on', j <= i));
      await pause(RULES.awardMs * 0.4); if (!on()) return;
      card.classList.add('named'); if (jinglePlays(s.jingles, 'award')) this.jingle(p.jingle); else this.beep('turn');
      await pause(RULES.awardMs * 0.6);
    }
    if (on()) this.opts.act({ k: 'reveal' });
  }
  // The practice dice in the lobby: each seated house can shake and throw a pair beside its own name.
  renderWarm() {
    const s = this.state, warm = s.warm || {}; if (!s.warm || !this.warmSeen) this.warmSeen = {}; // a new lobby starts its count of throws again
    for (const el of (this.film && !this.filmSettings ? this.film.root : this.$lobby).querySelectorAll('.wdice')) {
      const id = el.dataset.id, m = warm[id], seen = this.warmSeen[id] || 0, n = diceFor(s.length);
      const key = m ? (m.on ? 'on' : 'n' + m.n) : '';
      if (el.dataset.key === key) continue; el.dataset.key = key;
      if (!m || (!m.on && !m.dice)) { el.innerHTML = ''; el.className = 'wdice'; continue; }
      if (m.on) { el.className = 'wdice rattle'; el.innerHTML = Array.from({ length: n }, (_, i) => die(((i * 2 + (m.n || 0)) % 6) + 1)).join(''); continue; }
      el.className = 'wdice'; el.innerHTML = m.dice.map(die).join('') + `<b>${m.dice.reduce((x, y) => x + y, 0)}</b>`;
      if (m.n > seen) {
        void el.offsetWidth; el.classList.add('thrown'); this.beep('dice'); const p = getP(s, id), heard = jinglePlays(s.jingles, 'try'); if (heard) this.jingle(p && p.jingle, 0.35);
        // The try is also the sound check: if this screen is silent, say so once while there is still time to fix it.
        if (this.soundOff() && !this.saidQuiet) { this.saidQuiet = true; this.toast(`This screen’s sound is off. Its browser wants one press first: press OK on the remote, or the speaker button, to hear the dice${heard ? ' and the jingles' : ''}.`); }
      }
    }
    for (const [id, m] of Object.entries(warm)) this.warmSeen[id] = m.n;
  }
  stopRecap() {
    this.recapKey = null; this.endHtml = null;
    if (this.recap) this.recap.destroy();
    this.recap = null;
  }

  renderEnding() {
    const s = this.state, w = getP(s, s.standings[0].id); this.lobbyHtml = '';
    const why = s.endWhy === 'last' ? 'Last player standing' : s.endWhy === 'ruin' ? 'Richest player as the first player falls' : 'Richest player on the Strip';
    // Every house's row carries its award, if it won one, so the houses that did not win have something of their own.
    const award = (id) => { const a = (s.awards || []).find(x => x.id === id), d = a && AWARDS[a.k]; return d ? `<small class="aw"><em>${esc(d.name)}</em> ${esc(d.line(a.n))}</small>` : ''; };
    const top = s.standings.filter(r => !r.out).slice(0, 3).map(r => getP(s, r.id));
    const html = `<div class="crown"><div class="champ"><span class="tok huge" style="--pc:${w.color}">${icon(w.sigil, 56)}</span><div><small>${why}</small><h1>${esc(w.name)}</h1></div>${top.length >= 3 ? podium(top) : ''}</div>${storyHtml(s)}</div>
      <div class="finish"><ol class="standings ${(s.awards || []).length ? 'with-awards' : ''} n${s.standings.length}">${s.standings.map((r, i) => { const p = getP(s, r.id); return `<li class="${r.out ? 'out' : ''}"><i>${i + 1}</i><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 22)}</span><div class="nm"><b>${esc(p.name)}</b>${award(r.id)}</div><span>${r.out ? 'folded' : money(r.worth)}</span></li>`; }).join('')}</ol>
      <button class="btn primary" data-act="again">Set up a new game</button>${this.displayOnly() && getP(s, s.captain) ? `<p class="end-next"><b>${esc(getP(s, s.captain).name)}</b> sets up the next game from their phone.</p>` : ''}</div>`;
    const match = s.code + ':' + (s.endedAt || 0);
    if (this.endHtml === html && this.recapKey === match) return;
    this.stopRecap();
    this.endHtml = html; keepFocus(this.$ending, () => { this.$ending.innerHTML = html; }); wireStory(this.$ending, s);
    this.recapKey = match;
    // The result is already on screen. The film is optional, even on a slow link.
    let calm = false;
    try { calm = localStorage.getItem('gc-calm') === 'on'; } catch (e) { /* storage unavailable */ }
    const reduced = this.quiet() && (this.still || this.tier === 'standard');
    import('./citadels.js?v=fe77e36f').then(({ mount }) => {
      if (this.recapKey !== match || this.state.phase !== 'ended') return;
      this.recap = mount(this.$ending, s, this.liveEnd === match && !calm && !reduced, this.muted || this.noFx, this.tier !== 'standard');
    }).catch(() => { /* Keep the interactive round chart. */ });
    const key = s.code + ':' + s.round + ':' + w.id + ':' + (s.endedAt || 0); if (this.confettiKey !== key) { this.confettiKey = key; confetti(this.stage, [w.color, '#f2b632', '#fbf6e9', w.color]); this.beep('win'); }
  }
}

// QR as inline SVG, on a light plate so phone cameras read it easily.
export function qrSvg(text) {
  try {
    const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code to join this table"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#0d1020"/></svg>`;
  } catch (e) { return ''; }
}
