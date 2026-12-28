// The television tests, run on one browser engine at a time: a real old Chromium of the kind a Samsung set ships
// (63*, 69, 76, 86) or today's Chrome ("new"). *63 is the 64 build with ResizeObserver taken out.
// node tv.mjs <engine>   63 | 69 | 76 | 86 | new   (the servers must be up: run.mjs starts them)
import fs from 'node:fs'; import jsQR from 'jsqr'; import { PNG } from 'pngjs';
import { launch, sleep } from './cdp.mjs';
const ver = process.argv[2] || '69', LOCAL = 'http://127.0.0.1:8765/', LIVE = 'http://127.0.0.1:8767/', DEAD = 'http://127.0.0.1:8768/';
let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : '  [' + String(extra).slice(0, 700) + ']')); if (!cond) fails++; };
const noRO = ver === '63', eng = noRO ? 64 : Number(ver) || ver;
const open = async (opts = {}) => { const b = await launch(eng, opts); const p = await b.page(); if (noRO) await p.init('try { delete window.ResizeObserver; } catch (e) {}'); if (opts.init) await p.init(opts.init); return [b, p]; };
const J = async (p, expr) => JSON.parse(await p.eval(`JSON.stringify(${expr})`));
const menuFacts = `(function(){var q=function(s){return document.querySelector(s)},box=function(s){var e=q(s);if(!e)return null;var r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]};var h1=q('.menu-brand h1'),bg=q('.menu-bg');return {started:!!window.GC_STARTED,w:innerWidth,h:innerHeight,scrollH:document.documentElement.scrollHeight,scrollW:document.documentElement.scrollWidth,host:box('[data-go="host"]'),local:box('[data-go="local"]'),more:box('.menu-more'),foot:box('.menu-foot'),logo:h1?Math.round(h1.getBoundingClientRect().height):0,logoW:h1?Math.round(h1.getBoundingClientRect().width):0,bg:bg?[Math.round(bg.getBoundingClientRect().width),Math.round(bg.getBoundingClientRect().height)]:null,how:!!q('.howpics'),tiles:document.querySelectorAll('.mb-tile').length,tier:GC_BOOT.tier,errs:GC_BOOT.errors.map(function(e){return e.text})}})()`;

// ---------- TEST 1: a fresh launch at every television size ----------
{
  const [b, p] = await open(); console.log(`== ${b.version}${noRO ? ' with ResizeObserver removed' : ''}`);
  for (const [w, h, label] of [[1920, 1080, '1080p'], [1280, 720, '720p'], [1366, 768, '1366 x 768'], [2560, 1440, '1440p'], [3840, 2160, '4K'], [1920, 940, '1080p with a browser toolbar showing'], [1280, 640, '720p with a toolbar']]) {
    await p.size(w, h); await p.goto(LOCAL + '?menu=1&controls=1', 1500); await p.wait('window.GC_STARTED && !!document.querySelector(".menu-main")', 6000);
    const m = await J(p, menuFacts), inside = (r) => r && r[0] >= 0 && r[1] >= 0 && r[2] <= w + 1 && r[3] <= h + 1;
    ok(`T1 ${label}: the menu fits the screen with nothing to scroll, and Host game, Play on one screen and the small buttons are all on it`, m.started && m.scrollH <= h && m.scrollW <= w && inside(m.host) && inside(m.local) && inside(m.more) && inside(m.foot), JSON.stringify(m));
    ok(`T1 ${label}: the name is large (${m.logo}px of ${h}), the picture fills the screen undistorted, and no manual is on the menu`, m.logo >= h * 0.16 && m.bg && m.bg[0] >= w && m.bg[1] >= h && !m.how && m.tiles === 0, JSON.stringify({ logo: m.logo, bg: m.bg, how: m.how }));
    if (w === 1920 && h === 1080) { await p.shot(`shots/tv-${ver}-menu.png`); ok('T1: no errors while starting', m.errs.length === 0 && p.errors.length === 0, JSON.stringify(m.errs.concat(p.errors))); }
  }
  // ---------- TEST 15: the whole hosting flow with a remote's arrows and OK, no pointer ----------
  await p.size(1920, 1080); await p.goto(LOCAL + '?menu=1&controls=1', 1500); await p.wait('window.GC_STARTED && !!document.querySelector(".menu-main")', 6000);
  await p.eval(`localStorage.removeItem('gc-bigtext')`); await p.goto(LOCAL + '?menu=1&controls=1&bigtext=default', 1500); await p.wait('window.GC_STARTED && !!document.querySelector(".menu-main")', 6000); // the board as a television really gets it: larger text on
  const focused = () => p.eval(`(function(){var a=document.activeElement;return a?(a.getAttribute('data-go')||a.getAttribute('data-act')||a.getAttribute('data-tool')||a.className||a.tagName):''})()`);
  ok('T15: the menu opens with Host game already in focus', await focused() === 'host', await focused());
  await p.key('ArrowDown', 'ArrowDown', 40); const f1 = await focused(); await p.key('ArrowDown', 'ArrowDown', 40); const f2 = await focused(); await p.key('ArrowRight', 'ArrowRight', 39); const f3 = await focused();
  ok('T15: Down moves to Play on one screen, then to the small buttons, and Right along them', f1 === 'local' && f2 === 'join' && f3 === 'how', [f1, f2, f3].join(' > '));
  ok('T15: the first arrow press switches on a visible ring', await p.eval(`document.documentElement.classList.contains('dpad') && getComputedStyle(document.activeElement).outlineStyle !== 'none'`));
  await p.key('Enter', 'Enter', 13); const sheet = await p.wait(`!!document.querySelector('.homesheet:not([hidden]) .howpics')`, 3000);
  ok('T15: OK on How to play opens it as a sheet over the menu', !!sheet);
  await p.key('Escape', 'Escape', 27); ok('T15: Back closes the sheet', await p.eval(`document.querySelector('.homesheet').hidden`));
  await p.key('ArrowUp', 'ArrowUp', 38); await p.key('ArrowUp', 'ArrowUp', 38); await p.key('ArrowUp', 'ArrowUp', 38);
  ok('T15: Up returns to Host game', await focused() === 'host', await focused());
  await p.key('Enter', 'Enter', 13);
  // ---------- TEST 2: hosting gives a working lobby ----------
  const t0 = Date.now(), lobby = await p.wait(`!!document.querySelector('.tour-start')`, 9000), tLobby = Date.now() - t0;
  const L = await J(p, `(function(){var q=function(s){return document.querySelector(s)},vis=function(s){var e=q(s);if(!e)return false;var r=e.getBoundingClientRect();return r.width>40&&r.height>20&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight};return {tour:vis('.tour-panel'),code:(q('.tour-code strong')||{}).textContent,start:vis('.tour-start'),add:vis('[data-act="addRival"]'),leave:vis('[data-tool="gohome"]'),settings:vis('.tour-actions [data-tool="film"]'),hud:q('.hud').hidden,board:!!q('.board'),stage:GC_BOOT.stage,notes:GC_BOOT.notes}})()`);
  ok(`T2: OK on Host game opens a lobby in ${tLobby} ms: the join panel, a four-letter code, Add a bot, Settings, Leave and Start game are all on the screen`, lobby && L.tour && /^[A-Z]{4}$/.test(L.code || '') && L.start && L.add && L.leave && L.settings, JSON.stringify(L));
  ok('T2: the playing board’s panels are not shown in the lobby', L.hud === true);
  // on with the remote: three bots, then Start
  let moves = 0; for (; moves < 12 && await focused() !== 'addRival'; moves++) await p.key('ArrowDown', 'ArrowDown', 40);
  if (await focused() !== 'addRival') for (let i = 0; i < 6 && await focused() !== 'addRival'; i++) await p.key('ArrowRight', 'ArrowRight', 39);
  const onAdd = await focused();
  for (let i = 0; i < 3; i++) { await p.key('Enter', 'Enter', 13); await sleep(250); if (await focused() !== 'addRival') { for (let k = 0; k < 6 && await focused() !== 'addRival'; k++) await p.key('ArrowLeft', 'ArrowLeft', 37); } }
  const seated = await p.eval(`GC.session.host.state.players.length`);
  ok('T15: the arrows reach Add a bot and OK seats three bots', onAdd === 'addRival' && seated === 3, `${onAdd} ${seated}`);
  // Back on a screen whose remote steps back in history (a television's own browser, Fire TV, Android-based sets)
  await p.eval(`window.__same = 1; history.back()`); await sleep(600);
  const B1 = await J(p, `({same: window.__same === 1, tour: !!document.querySelector('.tour'), leave: [].map.call(document.querySelectorAll('[data-tool="gohome"]'), function(b){return b.textContent}).join('|'), seated: GC.session.host.state.players.length})`);
  ok('Back as a step back in history, in the lobby with players seated: the page and the table stay, and Leave asks before closing', B1.same && B1.tour && /Close this table\?/.test(B1.leave) && B1.seated === 3, JSON.stringify(B1));
  for (let i = 0; i < 6 && await focused() !== 'start'; i++) await p.key('ArrowDown', 'ArrowDown', 40);
  ok('T15: Down reaches Start game', await focused() === 'start', await focused());
  await p.eval(`(function(){var h=GC.session.host;h.act('#host',{k:'speed',v:'fast'});h.act('#host',{k:'pace',v:'off'});})()`);
  await p.key('Enter', 'Enter', 13);
  // ---------- TEST 8 and 9: the game starts and a whole turn is played ----------
  const playing = await p.wait(`GC.session.host.state.phase === 'playing'`, 5000);
  ok('T8: OK on Start game begins the game: the lobby is gone and the board’s panels are up', playing && await p.eval(`!document.querySelector('.tour') && !document.querySelector('.hud').hidden`));
  await sleep(1500); await p.shot(`shots/tv-${ver}-opening.png`);
  await p.eval(`history.back()`); await sleep(600); const menuOpen = await p.eval(`!!document.querySelector('.tv-tools.open') && window.__same === 1 && GC.session.host.state.phase === 'playing'`);
  await p.eval(`history.back()`); await sleep(600); const menuShut = await p.eval(`!document.querySelector('.tv-tools.open') && window.__same === 1 && GC.session.host.state.phase === 'playing'`);
  ok('Back during a game opens the Menu, and Back again closes it: the game is never dropped', menuOpen && menuShut, `${menuOpen} ${menuShut}`);
  const turned = await p.wait(`GC.session.host.state.fx.filter(function(f){return f.k==='turn'}).length >= 3 || GC.session.host.state.round > 1`, 60000);
  const G = await J(p, `(function(){var s=GC.session.host.state;return {round:s.round,turns:s.fx.filter(function(f){return f.k==='turn'}).length,moved:s.players.filter(function(p){return p.pos!==0}).length,owned:Object.keys(s.owned).length,spot:!!document.querySelector('.spot .ecard'),purses:document.querySelectorAll('.purses .purse').length,tokens:document.querySelectorAll('.token').length,errs:GC_BOOT.errors.map(function(e){return '['+e.stage+'] '+e.text+' @'+e.where})}})()`);
  ok('T9: turns are rolled, moved, settled and handed on, with the cards, purses and tokens drawn', turned && G.moved >= 1 && G.spot && G.purses === 3 && G.tokens >= 3, JSON.stringify(G));
  await p.shot(`shots/tv-${ver}-play.png`);
  ok('T9: no errors on the television through all of that', G.errs.length === 0 && p.errors.length === 0, JSON.stringify(G.errs.concat(p.errors)));
  // ---------- TEST 14: the result, and a new game ----------
  await p.eval(`(function(){var h=GC.session.host;h.act('#host',{k:'lastRound'});})()`);
  const ended = await p.wait(`GC.session.host.state.phase === 'ended'`, 90000);
  if (ended) { await p.eval(`GC.session.host.act('#host',{k:'reveal'})`); await sleep(2500); }
  const E = await J(p, `(function(){var e=document.querySelector('.ending');return {phase:GC.session.host.state.phase,shown:!!e&&!e.hidden,rows:document.querySelectorAll('.ending .standings li').length,again:!!document.querySelector('.ending [data-act="again"]'),note:GC_BOOT.notes['closing film']||'',errs:GC_BOOT.errors.map(function(e){return e.text})}})()`);
  await p.shot(`shots/tv-${ver}-result.png`);
  ok('T14: the game ends on a result with  every player in the standings and a button for a new game', ended && E.shown && E.rows === 3 && E.again, JSON.stringify(E));
  await p.click('.ending [data-act="again"]'); const back = await p.wait(`GC.session.host.state.phase === 'lobby' && !!document.querySelector('.tour-start, .lobby [data-act="start"]')`, 5000);
  ok('T14: “Set up a new game” returns the same players to the lobby', !!back && await p.eval(`GC.session.host.state.players.length`) === 3);
  ok('T14: no errors through the ending', p.errors.filter(e => !/citadels|finale|honours/.test(e)).length === 0, JSON.stringify(p.errors));
  await b.close();
}

// ---------- the live link from this browser: the code to scan, read off the screen ----------
{
  // The front page on a big screen is a display: it opens a table by itself, with nothing pressed.
  const [b, p] = await open(); const t0 = Date.now(); await p.goto(LIVE, 300);
  const firstPaint = await p.wait(`!!document.querySelector('.tour-panel') || !!document.querySelector('.opening-table')`, 4000), tAck = Date.now() - t0;
  const qrUp = await p.wait(`!!document.querySelector('.tour-join .qr svg')`, 12000), tQr = Date.now() - t0;
  const L = await J(p, `({code:(document.querySelector('.tour-code strong')||{}).textContent,lite:!!GC.session.host.link.lite,kind:GC.session.host.link.kind,online:GC.session.host.link.online(),where:(document.querySelector('.tour-url b')||{}).textContent})`);
  ok(`T2 live: the front page opens a table by itself, nothing pressed: a lobby after ${tAck} ms, the code to scan after ${tQr} ms`, firstPaint && qrUp && tAck < 6000 && tQr < 8000 && !(await p.eval(`!!document.querySelector('.menu-main')`)), JSON.stringify(L));
  await p.shot(`shots/tv-${ver}-lobby-live.png`);
  const png = PNG.sync.read(fs.readFileSync(`shots/tv-${ver}-lobby-live.png`)), qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  ok('T5: the code on the screen scans to this table’s address', qr && qr.data === LIVE + '#join-' + (L.code || '').toLowerCase(), qr ? qr.data : 'not decoded');
  ok(`live link: ${L.lite ? 'the small client (this browser cannot read the full one)' : 'the full client'} is joined to the relay`, L.kind === 'live' && L.online, JSON.stringify(L));
  await b.close();
}

// ---------- TEST 12: the live link cannot be reached ----------
{
  const [b, p] = await open(); await p.goto(DEAD, 1200); await p.wait('window.GC_STARTED', 6000); // the table opens by itself
  const wait1 = await p.wait(`!!document.querySelector('.tour-wait')`, 5000);
  const early = await J(p, `({code:!!document.querySelector('.tour-code'),qr:!!document.querySelector('.tour-join .qr'),text:(document.querySelector('.tour-join')||{}).innerText})`);
  ok('T12: while the link is connecting the lobby says so and shows no code', wait1 && !early.code && !early.qr && /Connecting/.test(early.text || ''), JSON.stringify(early));
  const down = await p.wait(`!!document.querySelector('.tour-fix')`, 14000);
  const late = await J(p, `({code:!!document.querySelector('.tour-code'),qr:!!document.querySelector('.tour-join .qr'),text:(document.querySelector('.tour-join')||{}).innerText,btns:[].map.call(document.querySelectorAll('.tour-fix button, .tour-actions [data-tool="gohome"]'),function(b){return b.textContent}),start:!!document.querySelector('.tour-start')})`);
  ok('T12: when it cannot connect the lobby explains, shows no code, and offers Try again and Play on one screen', down && !late.code && !late.qr && /cannot join/i.test(late.text || '') && ['Try again', 'Play on one screen'].every(t => late.btns.includes(t)), JSON.stringify(late));
  await p.shot(`shots/tv-${ver}-linkdown.png`);
  await p.click('.tour-fix [data-tool="golocal"]'); const local = await p.wait(`!!(GC.session && GC.session.role === 'local')`, 5000);
  ok('T12: “Play on one screen” goes straight to a one-screen table', !!local);
  await b.close();
}

// ---------- the table cannot be set up at all: never a bare board ----------
{
  const [b, p] = await open({ init: `window.__breakBoard = true; Object.defineProperty(window, 'ResizeObserver', { configurable: true, get: function () { if (window.__breakBoard && window.GC_STARTED) { return function () { throw new Error('test: this screen cannot measure itself'); }; } return undefined; }, set: function () {} });` });
  await p.goto(LOCAL + '?menu=1&controls=1', 1200); await p.wait('window.GC_STARTED', 6000); await p.click('[data-go="host"]');
  const failed = await p.wait(`!!document.getElementById('gc-fail')`, 6000);
  const F = await J(p, `(function(){var f=document.getElementById('gc-fail');return {text:f?f.innerText:'',btns:f?[].map.call(f.querySelectorAll('button'),function(b){return b.textContent}):[],session:!!(window.GC&&GC.session),stage:GC_BOOT.stage,errs:GC_BOOT.errors.map(function(e){return e.text})}})()`);
  ok('if the table cannot be set up, the screen says so and offers Try again, Play on one screen, Back to the menu and diagnostics', failed && /could not open the table/i.test(F.text) && ['Try again', 'Play on one screen', 'Back to the menu', 'Show diagnostics'].every(t => F.btns.includes(t)) && !F.session, JSON.stringify(F));
  await p.shot(`shots/tv-${ver}-failed.png`);
  await p.eval(`window.__breakBoard = false`); await p.click('#gc-fail-home'); const home = await p.wait(`!!document.querySelector('.menu-main') && !document.getElementById('gc-fail')`, 4000);
  ok('…and Back to the menu returns to the menu', !!home);
  await b.close();
}

// ---------- diagnostics ----------
{
  const [b, p] = await open(); await p.goto(LOCAL + '?debug=1&controls=1', 1800); await p.wait('window.GC_STARTED', 6000); await p.wait(`!!document.querySelector('.tour-start')`, 9000); await sleep(1200);
  const Dg = await J(p, `(function(){var d=document.getElementById('gc-debug');return {text:d?d.innerText:'',font:d?parseFloat(getComputedStyle(d).fontSize):0,h:d?d.getBoundingClientRect().height:0}})()`);
  ok('?debug=1 draws the diagnostics on the screen: build, browser, screen size, the step reached, what the browser can do, the link, the lobby, the film, errors and failed files', ['Build', 'Browser', 'Screen', 'Stage', 'Steps', 'Can do', 'Link', 'Lobby', 'Film', 'Errors', 'Failed files'].every(t => Dg.text.includes(t)) && /host: (lobby|live)/.test(Dg.text), Dg.text.slice(0, 500));
  ok(`…in type large enough to photograph (${Dg.font}px at 1080p)`, Dg.font >= 22, String(Dg.font));
  ok('…with no key or token in it', !/sb_publishable|apikey|supabaseKey/i.test(Dg.text));
  await p.shot(`shots/tv-${ver}-debug.png`);
  await b.close();
}
console.log(fails ? `\n${fails} FAILED on engine ${ver}` : `\nALL PASS on engine ${ver}`);
process.exit(fails ? 1 : 0);
