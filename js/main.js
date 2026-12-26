// Entry point: the start screen, and the three ways to sit at a table.
import { Host, savedTable } from './host.js?v=414734c7';
import { TV } from './tv.js?v=414734c7';
import { Phone, rulesHtml } from './phone.js?v=414734c7';
import { openLink, LocalBus, makeCode, clientId, store, claudeRoom, stayAwake } from './net.js?v=414734c7';
import { GAME_NAME, TAGLINE, TABLE_SIZE, RULES } from './data.js?v=414734c7';
import { waitingOn, getP } from './engine.js?v=414734c7';
import { miniBoard } from './board.js?v=414734c7';
import { howStrip } from './howto.js?v=414734c7';
import { icon, esc } from './icons.js?v=414734c7';

const app = document.getElementById('app');
const CFG = window.GC_CONFIG || {};
const inClaude = () => !!(window.claude && window.claude.use);
let session = null; // { role, code, stop() }

function joinUrl(code) {
  const base = CFG.publicUrl || (inClaude() ? '' : location.href.split('#')[0]);
  return base ? base + '#join-' + code.toLowerCase() : null;
}
function setHash(h) { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) { try { location.hash = h || ''; } catch (e2) { /* ignore */ } } }
function endSession() { if (session) { try { session.stop(); } catch (e) { /* ignore */ } session = null; } }

// ---------- start screen ----------
function home(note) {
  endSession(); setHash('');
  const saved = savedTable(), mode = saved ? store.get('gc-mode-' + saved.code) : null;
  app.className = 'app at-home';
  app.innerHTML = `<main class="home">
    <header class="masthead"><small>A trading game for the big screen, ${esc(TABLE_SIZE.toLowerCase())}</small>
      <h1>${esc(GAME_NAME)}</h1>
      ${miniBoard()}
      <p>${esc(TAGLINE)} Eighteen stops in the daylight of the Above, their eighteen twins in the dark of the Below directly beneath, and one twist that carries you from one side to the other. Claim the stops, build on them, and collect tolls from every house that passes.</p></header>
    <div class="choices">
      <button class="choice" data-go="host">${icon('table', 34)}<span><b>Host on this screen</b><small>This screen becomes the board, so put it where everyone can see it. Each phone joins with a code and becomes that player's controller.</small></span></button>
      <form class="choice joinbox" id="join-form">${icon('gate', 34)}<span><b>Join with this phone</b><small>Enter the four-letter code from the big screen.</small>
        <span class="codeline"><input id="table-code" inputmode="text" autocapitalize="characters" autocomplete="off" maxlength="4" placeholder="CODE" aria-label="Table code"><button class="btn primary" type="submit">Join</button></span></span></form>
      <button class="choice" data-go="local">${icon('dice', 34)}<span><b>Play on one screen</b><small>Pass one device around, or play alone against two or more rival houses.</small></span></button>
      ${saved && saved.phase !== 'ended' ? `<button class="choice resume" data-go="resume">${icon('lantern', 34)}<span><b>Resume table ${esc(saved.code)}</b><small>${saved.phase === 'lobby' ? 'Still in the lobby' : `Round ${saved.round}`} · ${saved.players.length} houses${mode === 'local' ? ' · one screen' : ''}</small></span></button>` : ''}
    </div>
    ${note ? `<p class="note">${esc(note)}</p>` : ''}
    <claude-share></claude-share>
    <h3>How to play</h3>
    ${howStrip()}
    <details class="rules"><summary>The full rules in words</summary>
      <p>The big screen shows the board. Rolling, buying, bidding, building and trading all happen on your phone. Three to eight houses can play, and houses run by the game can fill empty seats.</p>
      <div class="rulebook">${rulesHtml()}</div></details>
  </main>`;
  const inp = app.querySelector('#table-code');
  inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  app.querySelector('#join-form').addEventListener('submit', (e) => { e.preventDefault(); const code = inp.value.trim().toUpperCase(); if (code.length !== 4) { inp.focus(); return; } startPhone(code); });
  app.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    const go = b.dataset.go; wakeAudio();
    if (go === 'host') startHost();
    else if (go === 'local') startLocal();
    else if (go === 'resume') (mode === 'local' ? startLocal(saved) : startHost(saved));
  }));
}

// Browsers only let sound start inside a tap or click, so the button that opens a table also opens the sound.
let sharedAc = null;
function wakeAudio() {
  try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; if (!sharedAc || sharedAc.state === 'closed') sharedAc = new AC(); if (sharedAc.state !== 'running' && sharedAc.resume) { const r = sharedAc.resume(); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* no audio here */ }
}

function shell(cls, html) { app.className = 'app ' + cls; app.innerHTML = html; }

// ---------- host on the big screen ----------
async function startHost(resume) {
  endSession();
  const code = resume ? resume.code : makeCode();
  shell('at-tv', `<div class="tv" id="tv"><div class="center-msg"><div class="spinner"></div><h2>Opening table ${esc(code)}</h2></div></div><aside class="hostpad" id="hostpad" hidden><button class="padclose" title="Hide">×</button><div class="padwrap" id="hostpadwrap"></div></aside>`);
  const link = await openLink(code);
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
    seatPad.setState(JSON.parse(JSON.stringify(host.state))); padPinned = true; showPad(true);
  };
  drawer.querySelector('.padclose').addEventListener('click', () => { padPinned = false; showPad(false); });
  const tv = new TV(root, { ac: sharedAc, act: (it) => host.act('#host', it), joinUrl, local: false, linkKind: link.kind, linkLost: !!link.lost, inClaude: inClaude(), online: () => link.online(), seat: openSeat });
  host = new Host({ code, link, state: resume || null, onChange: (s) => {
    tv.setState(s);
    if (!seatPad) return;
    seatPad.setState(JSON.parse(JSON.stringify(s)));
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
  if (resume && resume.players.some(p => String(p.id).startsWith('local-'))) { seatPad = new Phone(document.getElementById('hostpadwrap'), { local: true, code, me: () => null, leave: () => { padPinned = false; showPad(false); }, send: async (intent, as) => host.act(as || '#host', intent) }); seatPad.setState(JSON.parse(JSON.stringify(host.state))); }
  store.set('gc-mode-' + code, 'host');
  tv.setState(host.state);
  const back = document.createElement('button'); back.className = 'tool leave-tv'; back.title = 'Close this table'; back.textContent = '×';
  back.addEventListener('click', () => { if (back.dataset.sure) home(); else { back.dataset.sure = '1'; back.textContent = 'Close table?'; setTimeout(() => { delete back.dataset.sure; back.textContent = '×'; }, 3000); } });
  root.querySelector('.tv-tools').appendChild(back);
  let wasOnline = link.online();
  let warned = false;
  const watch = setInterval(() => { const on = link.online(), late = !on && !warned && Date.now() - tv.madeAt >= 5000; if (late) warned = true; if (on) warned = false; if (on !== wasOnline || late) { if (on && !wasOnline) host.broadcast(); wasOnline = on; if (host.state.phase === 'lobby') tv.render(); } }, 1500);
  const sleep = stayAwake();
  const seatTool = document.createElement('button'); seatTool.className = 'tool'; seatTool.title = 'My seat on this screen'; seatTool.textContent = 'Seat';
  seatTool.addEventListener('click', () => { if (drawer.hidden) openSeat(); else { padPinned = false; showPad(false); } });
  root.querySelector('.tv-tools').insertBefore(seatTool, root.querySelector('.tv-tools').firstChild);
  session = { role: 'host', code, host, tv, stop() { sleep(); clearInterval(watch); clearTimeout(padTimer); host.stop(); tv.destroy(); if (seatPad) seatPad.destroy(); link.close(); } };
  setHash('');
}

// ---------- one screen: board and controller side by side ----------
async function startLocal(resume) {
  endSession();
  const code = resume ? resume.code : makeCode();
  shell('at-local', `<div class="split"><div class="tvwrap"><div class="tv" id="tv"></div><button class="tool zoomer" id="zoomer">Follow</button></div><div class="padwrap" id="pad"></div></div>`);
  const link = new LocalBus(), root = document.getElementById('tv');
  let host = null, phone = null;
  const tv = new TV(root, { ac: sharedAc, act: (it) => host.act('#host', it), joinUrl, local: true, linkKind: 'local' });
  let wasPlaying = false;
  host = new Host({ code, link, state: resume || null, onChange: (s) => {
    tv.setState(s); phone && phone.setState(JSON.parse(JSON.stringify(s)));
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
  tv.setState(host.state); phone.setState(JSON.parse(JSON.stringify(host.state)));
  const sleep = stayAwake();
  session = { role: 'local', code, host, tv, phone, stop() { sleep(); clearInterval(followTimer); host.stop(); tv.destroy(); phone.destroy(); } };
}

// ---------- a phone joining someone else's table ----------
async function startPhone(code) {
  endSession();
  code = code.toUpperCase();
  shell('at-phone', `<div class="padwrap solo" id="pad"></div><div class="offline" hidden>Reconnecting to the table…</div>`);
  const cid = clientId(), pending = new Map();
  let state = null, seq = 0, lastHeard = 0, link = null, alive = true;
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
  const hello = () => link && link.send('up', { t: 'hello', c: cid });
  link = await openLink(code);
  if (!alive) { link.close(); return; }
  link.onMessage((dir, m) => {
    if (dir !== 'down' || !m) return;
    lastHeard = Date.now();
    if (m.t === 'state' && m.s && m.s.code === code) {
      if (!state || m.s.v >= state.v || m.s.epoch !== state.epoch) { state = m.s; phone.setState(state); }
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
  home();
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
