// The two films on a browser that behaves like the television did: it says it plays HLS playlists, and then never shows
// a frame of one. (Here the playlist is simply never delivered to the video element; the pieces still arrive when the
// page fetches them itself.) The lobby film must play anyway and must run on past its own length without seeking back to
// the start, and the ending must play its own film, not fall back to the older ending.
import { spawn } from 'node:child_process'; import { chromium } from 'playwright-core'; import { CHROME } from './lib.mjs';
const SITE = 'http://127.0.0.1:8767/';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : '  [' + String(extra).slice(0, 300) + ']')); if (!cond) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript(() => { const real = HTMLMediaElement.prototype.canPlayType; HTMLMediaElement.prototype.canPlayType = function (t) { return /mpegurl/i.test(t) ? 'maybe' : real.call(this, t); }; });
  const tv = await ctx.newPage(); tv.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  await tv.route('**/*.m3u8', (route) => (route.request().resourceType() === 'media' ? new Promise(() => {}) : route.continue()));
  await tv.goto(SITE); await tv.waitForSelector('.tour video', { timeout: 15000 });
  const h264 = await tv.evaluate(() => !!(window.MediaSource && MediaSource.isTypeSupported('video/mp4; codecs="avc1.640028"')));
  if (!h264) { console.log('SKIP this browser has no H.264, so no film can be judged here'); console.log('\nALL PASS'); await browser.close(); process.exit(0); }
  const playing = await tv.waitForFunction(() => { const v = document.querySelector('.tour video'); return v && !v.paused && v.currentTime > 1.5; }, null, { timeout: 20000 }).then(() => true, () => false);
  ok('the lobby film starts by itself on a browser that only claims to play playlists', playing && await tv.evaluate(() => /^blob:/.test(document.querySelector('.tour video').currentSrc)), await tv.evaluate(() => window.GC_BOOT.notes.film));
  // run it past its own length, fast, and count the times it had to seek
  const loop = await tv.evaluate(() => new Promise((done) => { const v = document.querySelector('.tour video'); let seeks = 0, stalls = 0, last = v.currentTime, lastAt = performance.now(); v.addEventListener('seeking', () => seeks++); v.playbackRate = 8; const t = setInterval(() => { const now = performance.now(); if (v.currentTime === last && now - lastAt > 1500) { stalls++; lastAt = now; } if (v.currentTime !== last) { last = v.currentTime; lastAt = now; } if (v.currentTime > 47 || now > 60000) { clearInterval(t); v.playbackRate = 1; done({ at: Math.round(v.currentTime), seeks, stalls, film: Math.round(window.GC.session.tv.film.filmTime()) }); } }, 200); }));
  ok('the lobby film runs on past its own 40 seconds without seeking back to the start, so nothing freezes at the loop', loop.at > 44 && loop.seeks === 0 && loop.stalls === 0 && loop.film < 12, JSON.stringify(loop));
  const kept = await tv.evaluate(() => { const v = document.querySelector('.tour video'), b = v.buffered; return b.length ? Math.round(b.end(b.length - 1) - b.start(0)) : -1; });
  ok('only a little of the film is kept in memory at a time', kept > 4 && kept < 40, kept + ' seconds buffered');

  // a table, played to its end, to see which ending shows
  const code = (await tv.textContent('.tour-code strong')).trim();
  const c = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await c.goto(`${SITE}#join-${code}`); await c.waitForSelector('#house-name', { timeout: 15000 }); await c.fill('#house-name', 'Ada'); await c.locator('form button[type="submit"]').first().click(); await c.waitForFunction(() => /You are seated as/.test(document.body.innerText));
  for (let i = 0; i < 2; i++) { await c.locator('[data-act="addRival"]').first().click(); await sleep(350); }
  await c.evaluate(() => document.querySelectorAll('details.fold').forEach((d) => { d.open = true; })); await c.locator('[data-act="speed"][data-v="fast"]').first().click().catch(() => {});
  await c.locator('[data-act="start"]').first().click(); await tv.waitForFunction(() => window.GC.session.host.state.phase === 'playing', null, { timeout: 15000 }); await sleep(1500);
  await tv.evaluate(() => { const h = window.GC.session.host, cap = h.state.captain; h.act(cap, { k: 'auto', id: cap, on: true }); h.act(cap, { k: 'lastRound', on: true }); });
  const ended = await tv.waitForFunction(() => window.GC.session.host.state.phase === 'ended', null, { timeout: 150000 }).then(() => true, () => false);
  await sleep(2500); await tv.evaluate(() => { const h = window.GC.session.host; try { h.act(h.state.captain, { k: 'reveal' }); } catch (e) { /* already shown */ } });
  const film = await tv.waitForFunction(() => { const v = document.querySelector('.ending .citadels video'); return v && !v.paused && v.currentTime > 1; }, null, { timeout: 30000 }).then(() => true, () => false);
  ok('the ending plays its own film on that browser, not the older ending', ended && film && await tv.evaluate(() => /^blob:/.test(document.querySelector('.ending .citadels video').currentSrc)), await tv.evaluate(() => (document.querySelector('.ending') || {}).innerText.replace(/\s+/g, ' ').slice(0, 160)));
  ok('with no button to switch them, the ending on a display shows the film and the round chart together', await tv.evaluate(() => { const vis = (q) => { const e = document.querySelector(q); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 100 && r.height > 60 && r.bottom <= innerHeight + 2; }; return vis('.ending .orbit-screen') && vis('.ending .crown > .story') && /sets up the next game/.test(document.querySelector('.ending').innerText); }));
  ok('the ending on a display has nothing to press: the host phone sets up the next game', await tv.evaluate(() => [...document.querySelectorAll('.ending button, .tv-tools button')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden'; }).length === 0));
  // the menu on a big screen plays the same film behind its buttons, and puts it away when the menu is left
  const menu = await ctx.newPage(); menu.on('pageerror', (e) => errors.push('menu: ' + String(e).slice(0, 160)));
  await menu.route('**/*.m3u8', (route) => (route.request().resourceType() === 'media' ? new Promise(() => {}) : route.continue()));
  await menu.goto(SITE + '?menu=1'); await menu.waitForSelector('.menu-bg video', { timeout: 15000 });
  const menuPlays = await menu.waitForFunction(() => { const v = document.querySelector('.menu-bg video'); return v && !v.paused && v.currentTime > 1; }, null, { timeout: 30000, polling: 250 }).then(() => true, () => false);
  const bare = await menu.evaluate(() => [...document.querySelectorAll('.menu-bg .tour > *:not(video)')].every((el) => getComputedStyle(el).display === 'none') && !!document.querySelector('.menu-main [data-go="host"]'));
  ok('the menu on a big screen plays the film behind its buttons, without the lobby’s words over it', menuPlays && bare, await menu.evaluate(() => (window.GC_BOOT.notes || {}).film || ''));
  await menu.locator('.menu-main [data-go="host"]').click(); await menu.waitForSelector('.tour-code strong', { timeout: 15000 });
  ok('leaving the menu puts its film away: one film on the page, the lobby’s', await menu.evaluate(() => document.querySelectorAll('video').length === 1 && !document.querySelector('.menu-bg')));
  await menu.close();
  ok('no script errors', errors.length === 0, errors.join(' | '));
} catch (e) { ok('the check ran to the end', false, String(e && e.message || e).slice(0, 300)); }
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await browser.close(); process.exit(fails ? 1 : 0);
