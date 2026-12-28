// Entry point: the start screen, and the three ways to sit at a table.
import { Host, savedTable, savedAge } from './host.js?v=fe77e36f';
import { TV } from './tv.js?v=fe77e36f';
import { Phone, rulesHtml } from './phone.js?v=fe77e36f';
import { openLink, LocalBus, makeCode, clientId, store, claudeRoom, stayAwake } from './net.js?v=fe77e36f';
import { GAME_NAME, TAGLINE, TABLE_SIZE, RULES } from './data.js?v=fe77e36f';
import { waitingOn, getP } from './engine.js?v=fe77e36f';
import { howStrip } from './howto.js?v=fe77e36f';
import { icon, esc } from './icons.js?v=fe77e36f';
import { LobbyFilm } from './lobby-film.js?v=fe77e36f';

const app = document.getElementById('app');
// The boot script's record of this browser: what it can do, its quality tier, the step the page has reached and any
// errors. It also owns the screen that is shown when something cannot start.
const BOOT = window.GC_BOOT || { at() {}, note() {}, err() {}, fail() {}, clearFail() {}, focusFirst() {}, setTier() {}, paint() {}, backs: [], caps: {}, tier: 'standard', build: 'dev' };
const CFG = window.GC_CONFIG || {};
const inClaude = () => !!(window.claude && window.claude.use);
let session = null; // { role, code, stop() }

function joinUrl(code) {
  // The address a phone is sent to is the page itself, without anything this screen was opened with (?debug=1, ?tier=...).
  const base = CFG.publicUrl || (inClaude() ? '' : location.origin + location.pathname);
  return base ? base + '#join-' + code.toLowerCase() : null;
}
function setHash(h) { try { history.replaceState(history.state, '', h ? '#' + h : location.pathname + location.search); } catch (e) { try { location.hash = h || ''; } catch (e2) { /* ignore */ } } }
// The menu's film is put away here too, before anything else starts: a television has one video decoder, and a table's own
// film gets no picture if the menu's is still open when it begins.
function endSession() { dropMenuFilm(); if (session) { try { session.stop(); } catch (e) { /* ignore */ } session = null; } }

// ---------- start screen ----------
// A screen wide enough to be the board gets the game's menu: one screen, nothing to scroll, Host game first. A phone
// gets the way in to somebody else's table first. Either can reach the other's choices.
// A television's browser can report a small page (960 wide, or less) for a very large screen, so width alone does not
// tell a television from a phone held sideways: a wide page counts as a big screen unless it is small and touched.
// Which start page a screen gets is decided by its shape and by how it is pointed at, never by its name. Televisions
// report very different sizes (1920 x 1080, 1280 x 720, or 960 x 540 at double density on Fire TV and Android-based
// sets), and some report a coarse pointer although nothing can touch them. ?view=tv or ?view=phone settles an odd one.
const VIEW = (() => { try { return new URLSearchParams(location.search).get('view'); } catch (e) { return null; } })();
const bigScreen = () => {
  if (VIEW === 'tv' || VIEW === 'phone') return VIEW === 'tv';
  const w = window.innerWidth, h = window.innerHeight; if (w < h * 1.15) return false;
  const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
  const canTouch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
  const handheld = canTouch && mm('(pointer: coarse)') && !mm('(pointer: fine)');
  if (handheld) return w >= 900 && h >= 500; // a tablet on its side hosts well; a phone on its side is still a phone
  return w >= 560;
};
let homeBig = null, homeNote = '';
function fitMenu() {
  const st = app.querySelector('.menu-stage'); if (!st) return;
  const w = app.clientWidth || window.innerWidth, h = app.clientHeight || window.innerHeight, k = Math.min(w / 1920, h / 1080) || 0.2;
  st.style.transform = `scale(${k})`; st.style.left = Math.max(0, (w - 1920 * k) / 2) + 'px'; st.style.top = Math.max(0, (h - 1080 * k) / 2) + 'px';
}
window.addEventListener('resize', () => { if (!app.classList.contains('at-home')) return; if (bigScreen() !== homeBig) home(homeNote); else fitMenu(); });
// Back on a remote closes whatever sheet is open on the menu.
const closeSheet = () => { const sh = app.querySelector('.homesheet'); if (!sh || sh.hidden) return false; sh.hidden = true; sh.innerHTML = ''; const b = app.querySelector('[data-autofocus]'); if (b && document.documentElement.classList.contains('dpad')) b.focus(); return true; };
BOOT.backs.push(() => app.classList.contains('at-home') && closeSheet());
if (BOOT.fs) BOOT.fs.onChange = (on) => { const b = app.querySelector('[data-go="full"]'); if (b) b.textContent = on ? 'Leave full screen' : 'Full screen'; };
// Many screens give a page no Back key at all: on a television's own browser, on Fire TV and Android-based sets and on
// every phone, Back means "leave this page". While a table is open on this screen one history entry is kept in front of
// the page, so that Back arrives here as a step back in history and is treated like a remote's Back: it closes what is
// open, asks before leaving the lobby, or opens the Menu during a game. It never drops a table by accident.
let guardOn = false;
const guardTable = () => { if (guardOn) return; try { history.pushState({ gcTable: 1 }, ''); guardOn = true; } catch (e) { /* no history here */ } };
const unguardTable = () => { const on = guardOn; guardOn = false; try { if (on && history.state && history.state.gcTable) history.back(); } catch (e) { /* nothing to undo */ } };
window.addEventListener('popstate', (e) => {
  if (!session || (session.role !== 'host' && session.role !== 'local')) return;
  if (e.state && e.state.gcTable) { guardOn = true; return; } // stepped onto a kept entry, not off it
  guardOn = false; guardTable();
  if (BOOT.backAt && Date.now() - BOOT.backAt < 400) return; // this Back was already handled as a key press
  if (BOOT.back) BOOT.back();
});

// The menu on a big screen plays the same film as the lobby behind its buttons: the film alone, without the lobby's words
// over it. The still picture underneath shows until the film starts, and stays if this screen cannot play one. The film
// is put away as soon as the menu leaves the page, so nothing keeps feeding a film nobody can see.
let menuFilm = null;
function dropMenuFilm() { const m = menuFilm; menuFilm = null; if (!m) return; try { m.watch.disconnect(); } catch (e) { /* gone */ } try { m.film.destroy(); } catch (e) { /* gone */ } }
function mountMenuFilm() {
  dropMenuFilm();
  const bg = app.querySelector('.menu-bg'); if (!bg || document.querySelector('.calm') || typeof MutationObserver === 'undefined') return;
  try {
    const film = new LobbyFilm(bg, { tier: BOOT.tier }); bg.classList.add('filmed');
    const watch = new MutationObserver(() => { if (!document.documentElement.contains(bg)) dropMenuFilm(); });
    watch.observe(app, { childList: true, subtree: true }); menuFilm = { film, watch };
  } catch (e) { menuFilm = null; if (BOOT.note) BOOT.note('film', 'menu: ' + ((e && e.message) || e)); }
}

function home(note) {
  const hadTable = !!session && session.role !== 'phone'; endSession(); if (hadTable) unguardTable(); setHash(''); BOOT.clearFail(); BOOT.at('menu');
  const saved = savedTable(), mode = saved ? store.get('gc-mode-' + saved.code) : null, big = bigScreen();
  homeBig = big; homeNote = note || '';
  app.className = 'app at-home ' + (big ? 'big' : 'small');
  const resume = saved && saved.phase !== 'ended' ? `<button class="mbtn resume" data-go="resume"><b>Resume table ${esc(saved.code)}</b><small>${saved.phase === 'lobby' ? 'Still in the lobby' : `Round ${saved.round}`} · ${saved.players.length} players${mode === 'local' ? ' · one screen' : ''}</small></button>` : '';
  const joinForm = `<form class="joinline" id="join-form"><label for="table-code">${big ? 'The four-letter code on the big screen' : 'Enter the code from the big screen'}</label>
    <span class="codeline"><input id="table-code" inputmode="text" autocapitalize="characters" autocomplete="off" maxlength="4" placeholder="CODE" aria-label="Table code"><button class="btn primary" type="submit">Join</button></span></form>`;
  // A phone that was in a game a little while ago is offered its seat back first.
  const seat = store.get('gc-last-seat'), back = !big && seat && /^[A-Z]{4}$/.test(seat.code || '') && Date.now() - (seat.at || 0) < 6 * 3600 * 1000
    ? `<section class="hm-back"><button class="mbtn primary" data-go="back" data-code="${esc(seat.code)}"><b>Back to your game</b><small>Table ${esc(seat.code)}${seat.name ? ` · you are ${esc(seat.name)}` : ''}</small></button></section>` : '';
  if (big) {
    app.innerHTML = `<main class="menu">
      <div class="menu-bg" aria-hidden="true"></div>
      <div class="menu-stage">
        <header class="menu-brand"><h1>${esc(GAME_NAME)}</h1><p>${esc(TAGLINE)}</p></header>
        <nav class="menu-main" aria-label="Start">
          <button class="mbtn primary" data-go="host" data-autofocus><b>Host game</b><small>This screen becomes the board. Phones join with a code.</small></button>
          <button class="mbtn" data-go="local"><b>Play on one screen</b><small>Pass one device around, or play against bots.</small></button>
          ${resume}
        </nav>
        <nav class="menu-more" aria-label="More"><button data-go="join">Join with a code</button><button data-go="how">How to play</button><button data-go="settings">Settings</button>${BOOT.fs && BOOT.fs.can ? `<button data-go="full">${BOOT.fs.on() ? 'Leave full screen' : 'Full screen'}</button>` : ''}</nav>
        ${note ? `<p class="menu-note">${esc(note)}</p>` : ''}
        <p class="menu-foot">${esc(TABLE_SIZE)} · the board on this screen, the controls on every phone</p>
        <div class="homesheet" hidden></div>
      </div>
      <claude-share></claude-share>
    </main>`;
    fitMenu(); mountMenuFilm();
  } else {
    app.innerHTML = `<main class="home small">
      <header class="hm-brand"><h1>${esc(GAME_NAME)}</h1><p>${esc(TAGLINE)}</p></header>
      ${back}<section class="hm-join"><h2>${back ? 'Or join another table' : 'Join a table'}</h2>${joinForm}</section>
      ${note ? `<p class="note">${esc(note)}</p>` : ''}
      <section class="hm-host"><h2>Or start one</h2>
        <button class="mbtn" data-go="host"><b>Host on this screen</b><small>This screen becomes the board. Show it on the TV with AirPlay, a cast or a cable.</small></button>
        <button class="mbtn" data-go="local"><b>Play on one screen</b><small>Pass one device around, or play against bots.</small></button>
        ${resume}</section>
      <nav class="hm-more"><button data-go="how">How to play</button><button data-go="settings">Settings</button></nav>
      <claude-share></claude-share>
      <div class="homesheet" hidden></div>
    </main>`;
  }
  const wireJoin = (root) => {
    const form = root.querySelector('#join-form'); if (!form) return;
    const inp = form.querySelector('#table-code');
    inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, ''); });
    form.addEventListener('submit', (e) => { e.preventDefault(); const code = inp.value.trim().toUpperCase(); if (code.length !== 4) { inp.focus(); return; } startPhone(code); });
  };
  wireJoin(app);
  const sheet = (title, body, cls = '') => {
    const sh = app.querySelector('.homesheet');
    sh.innerHTML = `<div class="hs-back" data-go="close"></div><div class="hs-card ${cls}" role="dialog" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button class="btn primary" data-go="close" data-autofocus2>Close</button></header><div class="hs-body">${body}</div></div>`;
    sh.hidden = false; wireJoin(sh);
    const first = sh.querySelector('input, .hs-body button') || sh.querySelector('[data-go="close"]'); if (first && (document.documentElement.classList.contains('dpad') || first.tagName === 'INPUT')) first.focus();
  };
  const settings = () => {
    const forced = BOOT.tierForced || 'auto', names = { auto: 'Chosen for this screen', standard: 'Standard', compat: 'Compatibility', basic: 'Basic' };
    sheet('Settings', `<h3>Picture quality on this screen</h3><div class="hs-segs">${Object.entries(names).map(([k, v]) => `<button class="seg ${forced === k ? 'on' : ''}" data-tier="${k}">${v}</button>`).join('')}</div>
      <p class="hs-hint">${forced === 'auto' ? `This screen was given ${names[BOOT.tier] || 'Standard'}, from what its browser can do.` : 'Set by hand.'} Standard has the film and every effect. Compatibility is the same game with fewer moving effects. Basic uses a still board and lighter films.</p>
      <h3>Diagnostics</h3><div class="hs-segs"><button class="seg ${BOOT.debug ? 'on' : ''}" data-debug="1">Show on this screen</button><button class="seg ${BOOT.debug ? '' : 'on'}" data-debug="0">Off</button></div>
      <p class="hs-hint">Shows what this browser can do, each step of starting up and any errors, large enough to photograph. Build ${esc(BOOT.build || 'dev')}.</p>`, 'narrow');
  };
  app.onclick = (e) => {
    const t = e.target.closest('[data-tier], [data-debug]');
    if (t && app.classList.contains('at-home')) {
      if (t.dataset.tier) BOOT.setTier(t.dataset.tier);
      else { BOOT.debug = t.dataset.debug === '1'; try { localStorage.setItem('gc-debug', BOOT.debug ? 'on' : 'off'); } catch (err) { /* no storage */ } const p = document.getElementById('gc-debug'); if (!BOOT.debug && p) p.remove(); BOOT.paint(); }
      return settings();
    }
    const b = e.target.closest('[data-go]'); if (!b || !app.classList.contains('at-home')) return;
    const go = b.dataset.go; wakeAudio();
    if (go === 'host') startHost();
    else if (go === 'local') startLocal();
    else if (go === 'resume') (mode === 'local' ? startLocal(saved) : startHost(saved));
    else if (go === 'back') startPhone(b.dataset.code);
    else if (go === 'close') closeSheet();
    else if (go === 'join') sheet('Join a table', `<p class="hs-hint">To play from this device, enter the code shown on the screen that is hosting.</p>${joinForm}`, 'narrow');
    else if (go === 'how') {
      const lead = 'The richest player wins: coins, stops and buildings all count. Roll, travel the strip, and claim the stops you land on or send them to auction. Your phone tells you what to do next.';
      if (!big) return sheet('How to play', `<p class="hs-lead">${lead}</p>${howStrip('grid')}<details class="rules"><summary>The full rules in words</summary><div class="rulebook">${rulesHtml()}</div></details>`);
      // On the big screen it is the same sheet the table sees during a game: eight pictures, with the words behind a button.
      const sh = app.querySelector('.homesheet');
      sh.innerHTML = `<div class="rulesheet menu-rules" role="dialog" aria-label="How to play"><header><h1>How to play</h1><p>${lead}</p><button class="btn ghost" data-go="words">The full rules in words</button><button class="btn primary" data-go="close">Close</button></header>${howStrip('big')}<div class="rulebook">${rulesHtml()}</div></div>`;
      sh.hidden = false; if (document.documentElement.classList.contains('dpad')) sh.querySelector('[data-go="close"]').focus();
    }
    else if (go === 'words') { const el = app.querySelector('.menu-rules'); if (el) { el.classList.toggle('text'); b.textContent = el.classList.contains('text') ? 'Back to the pictures' : 'The full rules in words'; } }
    else if (go === 'settings') settings();
    else if (go === 'full') { if (BOOT.fs) BOOT.fs.toggle(); }
  };
  // A remote control starts on Host game. The ring only shows once an arrow key has been pressed.
  if (big) { const b = app.querySelector('[data-autofocus]'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } }
}

// Browsers only let sound start inside a tap or click, so the button that opens a table also opens the sound.
let sharedAc = null;
function wakeAudio() {
  try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; if (!sharedAc || sharedAc.state === 'closed') sharedAc = new AC(); if (sharedAc.state !== 'running' && sharedAc.resume) { const r = sharedAc.resume(); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* no audio here */ }
}

function shell(cls, html) { app.className = 'app ' + cls; app.innerHTML = html; }

// ---------- host on the big screen ----------
// The table is put on the screen in a fixed order, and each step is on record for the diagnostics: the lobby's own
// screen first, then the link for phones (which goes on connecting behind a lobby that says so), then the board and
// the table itself. If any step fails the screen says what failed and offers to try again, to play on one screen, or
// to go back to the menu. It never stops on a half-made board.
let hostRun = 0;
const LONELY_MS = 3 * 3600 * 1000;
let lonelyFor = null;
// Tables this screen saved earlier and can no longer come back to are cleared away when a fresh one opens.
const tidyTables = (keep) => store.keys().forEach((k) => { const m = /^gc-(?:host|mode)-([A-Z]{4})$/.exec(k); if (m && m[1] !== keep) store.del(k); });
async function startHost(resume) {
  endSession(); BOOT.clearFail();
  const run = ++hostRun, code = resume ? resume.code : makeCode();
  const stopped = (why, e) => {
    if (run !== hostRun) return;
    BOOT.err('host', (e && e.message) || why, e && e.stack ? String(e.stack).split('\n')[1] : '');
    endSession();
    const alone = bigScreen() && !WANTS_MENU;
    BOOT.fail(why, { what: 'open the table', retry: () => startHost(resume), local: () => startLocal(), home: () => home(), more: alone ? 'Nothing was lost. This screen tries again by itself every 20 seconds.' : '' });
    // A display has nobody at its buttons, so it keeps trying.
    if (alone) setTimeout(() => { if (run === hostRun && BOOT.failed) startHost(resume); }, 20000);
  };
  BOOT.at('host: opening', 'table ' + code);
  shell('at-tv', `<div class="tv" id="tv"><div class="center-msg opening-table"><div class="spinner"></div><h2>Opening table ${esc(code)}</h2><p>Setting up the board and the link for phones.</p></div></div><aside class="hostpad" id="hostpad" hidden><button class="padclose" title="Hide">×</button><div class="padwrap" id="hostpadwrap"></div></aside>`);
  let link;
  try { BOOT.at('host: link'); link = await openLink(code, { wait: false }); } catch (e) { return stopped('The link that phones use to join could not be set up.', e); }
  if (run !== hostRun || !document.getElementById('tv')) { try { link.close(); } catch (e) { /* ignore */ } return; } // the table was closed while it was opening
  BOOT.note('link', `${link.kind}${link.client_ ? ', ' + link.client_ + ' client' : ''}${link.lost ? ', no live link in this browser' : ''}`);
  try { await startHostWith(link, code, resume, run); } catch (e) { try { link.close(); } catch (e2) { /* ignore */ } return stopped('This screen could not set the table up.', e); }
}
async function startHostWith(link, code, resume, run) {
  BOOT.at('host: board');
  const root = document.getElementById('tv'); root.innerHTML = '';
  let host = null, seatPad = null, padPinned = false, padTimer = null, localSeated = 0;
  // The device that shows the board can seat a house too (handy when a phone hosts over AirPlay).
  // Its controller is a drawer that opens whenever that house has a decision to make.
  const drawer = document.getElementById('hostpad');
  const localWaited = (s) => s.phase === 'playing' && waitingOn(s).some(id => String(id).startsWith('local-') && getP(s, id) && !getP(s, id).bot);
  const showPad = (on) => { const was = drawer.hidden; drawer.hidden = !on; if (on && was) { const body = drawer.querySelector('.pad-body'); if (body) body.scrollTop = 0; } };
  const openSeat = () => {
    if (host.state.phase !== 'lobby' && !host.state.players.some(p => String(p.id).startsWith('local-'))) return tv.toast('Seats on this screen are taken before the game starts.');
    if (!seatPad) seatPad = new Phone(document.getElementById('hostpadwrap'), { local: true, code, me: () => null, leave: () => { padPinned = false; showPad(false); }, send: async (intent, as) => host.act(as || '#host', intent) });
    seatPad.setState(JSON.parse(JSON.stringify({ ...host.state, readyAt:host.busyUntil, hostTime:Date.now() }))); padPinned = true; showPad(true);
  };
  drawer.querySelector('.padclose').addEventListener('click', () => { padPinned = false; showPad(false); });
  const tv = new TV(root, { ac: sharedAc, act: (it) => host.act('#host', it), joinUrl, local: false, linkKind: link.kind, linkClient: link.client_ || '', linkLost: !!link.lost, inClaude: inClaude(), online: () => link.online(), seat: openSeat,
    relink: () => startHost(host ? host.state : resume), goLocal: () => startLocal(), goHome: () => home(), screen: (what, v) => { if (host) host.act('#host', { k: 'screen', what, v }); } });
  BOOT.at('host: table');
  let closing = false;
  const lonely = !!resume && lonelyFor === code; lonelyFor = null; if (!resume) tidyTables(code);
  host = new Host({ code, link, state: resume || null, lonely, onChange: (s) => {
    if (s.closed && !closing) { closing = true; setTimeout(() => { if (session && session.code === code) { store.set('gc-last-host', null); startHost(null); } }, 900); }
    tv.setState(s);
    if (!seatPad) return;
    seatPad.setState(JSON.parse(JSON.stringify({ ...s, readyAt:host.busyUntil, hostTime:Date.now() })));
    // In the lobby the drawer gets out of the way as soon as a house has been seated from it.
    const seated = s.players.filter(p => String(p.id).startsWith('local-')).length;
    if (s.phase === 'lobby' && seated > localSeated) { padPinned = false; showPad(false); }
    localSeated = seated;
    if (s.phase !== 'playing') return;
    clearTimeout(padTimer);
    // The drawer waits for the big screen to finish showing what just happened, then opens for the house that must act.
    const check = () => {
      const now = host.state;
      if (localWaited(now)) { if (Date.now() < host.busyUntil || now.paused) { padTimer = setTimeout(check, 250); return; } padPinned = false; showPad(true); }
      else if (!padPinned) showPad(false);
    };
    if (localWaited(s)) check(); else if (!padPinned) padTimer = setTimeout(check, 1400);
  } });
  session = { role: 'host', code, host, tv, stop() { try { host.stop(); } catch (e) { /* ignore */ } try { tv.destroy(); } catch (e) { /* ignore */ } try { link.close(); } catch (e) { /* ignore */ } } };
  if (resume && resume.players.some(p => String(p.id).startsWith('local-'))) { seatPad = new Phone(document.getElementById('hostpadwrap'), { local: true, code, me: () => null, leave: () => { padPinned = false; showPad(false); }, send: async (intent, as) => host.act(as || '#host', intent) }); seatPad.setState(JSON.parse(JSON.stringify({ ...host.state, readyAt:host.busyUntil, hostTime:Date.now() }))); }
  store.set('gc-mode-' + code, 'host');
  tv.setState(host.state);
  const back = document.createElement('button'); back.className = 'tool leave-tv'; back.title = 'Close this table'; back.textContent = '×';
  back.addEventListener('click', () => { if (back.dataset.sure) home(); else { back.dataset.sure = '1'; back.textContent = 'Close table?'; setTimeout(() => { delete back.dataset.sure; back.textContent = '×'; }, 3000); } });
  root.querySelector('.tv-tools').appendChild(back);
  // The lobby follows the link: connecting, then the code to join the moment it is up, or what to do if it is not.
  let wasOnline = link.online(), wasState = '';
  const watch = setInterval(() => {
    const on = link.online(), st = on ? 'on' : Date.now() - tv.madeAt < 9000 ? 'wait' : 'off';
    if (on && !wasOnline) host.broadcast();
    if (st !== wasState) { wasState = st; if (on) BOOT.at('host: live'); else if (st === 'off') BOOT.at('host: link down'); if (host.state.phase === 'lobby') tv.render(); }
    wasOnline = on;
  }, 500);
  BOOT.at('host: lobby');
  const sleep = stayAwake();
  const seatTool = document.createElement('button'); seatTool.className = 'tool'; seatTool.title = 'My seat on this screen'; seatTool.textContent = 'Seat';
  seatTool.addEventListener('click', () => { if (drawer.hidden) openSeat(); else { padPinned = false; showPad(false); } });
  root.querySelector('.tv-tools').insertBefore(seatTool, root.querySelector('.tv-tools').firstChild);
  guardTable();
  session = { role: 'host', code, host, tv, stop() { sleep(); clearInterval(watch); clearTimeout(padTimer); host.stop(); tv.destroy(); if (seatPad) seatPad.destroy(); link.close(); } };
  setHash('');
}

// ---------- one screen: board and controller side by side ----------
async function startLocal(resume) {
  endSession(); BOOT.clearFail(); BOOT.at('one screen: opening');
  try { await startLocalWith(resume); BOOT.at('one screen: lobby'); }
  catch (e) { BOOT.err('one screen', e && e.message); endSession(); BOOT.fail('This screen could not set the table up.', { what: 'open the table', retry: () => startLocal(resume), home: () => home() }); }
}
async function startLocalWith(resume) {
  const code = resume ? resume.code : makeCode();
  shell('at-local', `<div class="split"><div class="tvwrap"><div class="tv" id="tv"></div><button class="tool zoomer" id="zoomer">Follow</button></div><div class="padwrap" id="pad"></div></div>`);
  const link = new LocalBus(), root = document.getElementById('tv');
  let host = null, phone = null;
  const tv = new TV(root, { ac: sharedAc, act: (it) => host.act('#host', it), joinUrl, local: true, linkKind: 'local' , screen: (what, v) => { if (host) host.act('#host', { k: 'screen', what, v }); } });
  let wasPlaying = false;
  host = new Host({ code, link, state: resume || null, onChange: (s) => {
    tv.setState(s); phone && phone.setState(JSON.parse(JSON.stringify({ ...s, readyAt:host.busyUntil, hostTime:Date.now() })));
    if (s.phase === 'playing' && !wasPlaying && narrow()) setZoom(true);
    wasPlaying = s.phase === 'playing'; follow();
  } });
  store.set('gc-mode-' + code, 'local');
  phone = new Phone(document.getElementById('pad'), {
    local: true, code, me: () => null, leave: () => home(),
    send: async (intent, as) => host.act(as || '#host', intent),
  });
  const zoomer = document.getElementById('zoomer');
  const narrow = () => window.matchMedia('(max-width: 900px)').matches;
  function follow() {
    if (!root.classList.contains('zoom') || !host.state.turn) return;
    const c = tv.board.centerOf(host.state.turn.p); if (!c) return;
    root.scrollTo({ left: c.x * tv.scale - root.clientWidth / 2, top: c.y * tv.scale - root.clientHeight / 2, behavior: 'smooth' });
  }
  const setZoom = (on) => { root.classList.toggle('zoom', on); root.closest('.split').classList.toggle('zoomed', on); zoomer.textContent = on ? 'Whole map' : 'Follow'; tv.fit(); if (on) setTimeout(follow, 60); };
  zoomer.addEventListener('click', () => setZoom(!root.classList.contains('zoom')));
  const followTimer = setInterval(follow, 700);
  tv.setState(host.state); phone.setState(JSON.parse(JSON.stringify({ ...host.state, readyAt:host.busyUntil, hostTime:Date.now() })));
  const sleep = stayAwake();
  guardTable();
  session = { role: 'local', code, host, tv, phone, stop() { sleep(); clearInterval(followTimer); host.stop(); tv.destroy(); phone.destroy(); } };
}

// ---------- a phone joining someone else's table ----------
async function startPhone(code) {
  endSession();
  code = code.toUpperCase();
  shell('at-phone', `<div class="padwrap solo" id="pad"></div><div class="offline" hidden>Reconnecting to the table…</div>`);
  const cid = clientId(), pending = new Map();
  let state = null, seq = 0, lastHeard = 0, link = null, alive = true, seatSaved = 0, seatName = '';
  const io = {
    local: false, code, leave: () => home(),
    me: () => (state && state.alias && state.alias[cid]) || cid,
    send: (intent) => new Promise((resolve) => {
      const n = seq = Math.max(seq + 1, Date.now());
      const job = { resolve, tries: 0, timer: null };
      const push = () => {
        if (!pending.has(n)) return;
        if (job.tries++ >= 6) { pending.delete(n); return resolve({ ok: false, err: 'No answer from the table. Check that the big screen is still open.' }); }
        if (link) link.send('up', { t: 'intent', c: cid, n, i: intent });
        job.timer = setTimeout(push, 1300);
      };
      pending.set(n, job); push();
    }),
  };
  const phone = new Phone(document.getElementById('pad'), io);
  let answered = '';
  const hello = () => link && link.send('up', { t: 'hello', c: cid });
  link = await openLink(code);
  if (!alive) { link.close(); return; }
  link.onMessage((dir, m) => {
    if (dir !== 'down' || !m) return;
    lastHeard = Date.now();
    if (m.t === 'state' && m.s && m.s.code === code) {
      if (!state || m.s.v >= state.v || m.s.epoch !== state.epoch) { state = m.s; phone.setState(state); }
      // Remember this seat, so a phone that leaves by accident (a closed tab, the wrong button) is offered its way back on the start page.
      const mine = state.players.find(p => p.id === io.me());
      if (state.closed) { if ((store.get('gc-last-seat') || {}).code === code) store.del('gc-last-seat'); }
      else if (mine && (!seatSaved || Date.now() - seatSaved > 60000 || seatName !== mine.name)) { seatSaved = Date.now(); seatName = mine.name; store.set('gc-last-seat', { code, name: mine.name, at: seatSaved }); }
      // A big screen that has just come back to a game asks whether anyone from it is there. A phone with a seat answers once.
      if (state.lonely && answered !== state.epoch + ':' + state.lonely && state.players.some(p => p.id === io.me() && !p.bot)) { answered = state.epoch + ':' + state.lonely; hello(); }
      const ack = (state.acks && state.acks[cid]) || 0;
      for (const [n, job] of pending) if (n <= ack) { clearTimeout(job.timer); pending.delete(n); job.resolve({ ok: true }); }
    } else if (m.t === 'beat') { if (!state || m.v !== state.v) hello(); }
    else if (m.t === 'nack' && m.c === cid) {
      const job = pending.get(m.n);
      if (job) { clearTimeout(job.timer); pending.delete(m.n); job.resolve({ ok: false, err: m.err }); } else phone.toast(m.err);
    }
  });
  hello();
  const started = Date.now(), off = app.querySelector('.offline');
  const timer = setInterval(() => {
    if (!state) { hello(); if (Date.now() - started > 11000 && !app.querySelector('.nofind')) { const p = document.createElement('p'); p.className = 'nofind'; p.textContent = link.lost ? 'This browser could not open the live link to the table. Update it, or try another browser on this phone.' : `No table ${code} has answered yet. Check the code on the big screen${link.kind === 'tabs' ? '. In this preview, phones can only reach a table open in another tab of the same browser' : ''}.`; (app.querySelector('.center-msg') || app).appendChild(p); } return; }
    if (off) off.hidden = Date.now() - lastHeard < 9000;
    if (Date.now() - lastHeard > 5000) hello();
  }, 1500);
  const sleep = stayAwake();
  const onShow = () => { if (document.visibilityState === 'visible') hello(); };
  document.addEventListener('visibilitychange', onShow);
  session = { role: 'phone', code, get phone() { return phone; }, stop() { alive = false; sleep(); document.removeEventListener('visibilitychange', onShow); clearInterval(timer); phone.destroy(); link && link.close(); } };
  setHash('join-' + code.toLowerCase());
}

// ---------- boot ----------
function route(data) {
  const m = /^#join-([a-z]{4})$/i.exec(location.hash || '');
  if (m) return startPhone(m[1]);
  if (data && data.role === 'phone' && data.code) return startPhone(data.code);
  if (data && (data.role === 'host' || data.role === 'local') && data.code) {
    const st = store.get('gc-host-' + data.code);
    if (st) return data.role === 'local' ? startLocal(st) : startHost(st);
  }
  if (bigScreen() && !WANTS_MENU) return openOnBigScreen();
  home();
}

// A big screen is a display. Opening the front page puts a table on it straight away, with the code to scan and no
// button to press: the first phone to join is the host phone and runs everything from there. If this screen was
// showing a table a short while ago (a reload, a browser that fell over), it comes back to that table instead.
// ?menu=1 opens the menu, as does Leave in the lobby.
const WANTS_MENU = (() => { try { return new URLSearchParams(location.search).get('menu') === '1'; } catch (e) { return false; } })();
function openOnBigScreen() {
  const saved = savedTable(), mode = saved ? store.get('gc-mode-' + saved.code) : null, age = savedAge();
  const keep = saved && !saved.closed && mode !== 'local' && (saved.phase === 'playing' ? age < LONELY_MS : age < 30 * 60 * 1000 && saved.players.some(p => !p.bot));
  if (!keep) return startHost(null);
  // A game that comes back with people in it waits for one of them. Until then it shows its code, a phone that is not in it
  // may close it, and after three hours alone it makes way for a fresh table. Nothing sets a game aside sooner than that.
  const code = saved.code, people = saved.phase === 'playing' && saved.players.some(p => !p.bot && !String(p.id).startsWith('local-'));
  lonelyFor = people ? code : null;
  startHost(saved);
  if (people) setTimeout(() => { if (session && session.role === 'host' && session.code === code && session.host.state.lonely) { BOOT.note('table', 'set aside ' + code + ': nobody came back to it'); startHost(null); } }, LONELY_MS);
}
window.addEventListener('hashchange', () => { const m = /^#join-([a-z]{4})$/i.exec(location.hash || ''); if (m && !(session && session.role === 'phone' && session.code === m[1].toUpperCase())) startPhone(m[1]); });
window.addEventListener('pagehide', () => { if (session && session.role !== 'phone') try { session.stop(); } catch (e) { /* ignore */ } });

// When a new version of the page is published mid-game, come back to the same table.
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => (session ? { role: session.role, code: session.code } : {}));
if (hot && hot.ready) hot.ready((d) => route(d || {})); else route((hot && hot.data) || {});
claudeRoom();
window.GC = { RULES, get session() { return session; } };
window.GC_STARTED = true;
BOOT.at('started');
