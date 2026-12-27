// A television's browser from 2020 hosts; three phones in separate modern browser profiles join over a real
// WebSocket relay (no shared tab channel is possible between two different browsers). The code to scan is read back
// off the television's screen and followed. node link.mjs [engine=69]
import { chromium } from 'playwright-core'; import { CHROME } from './lib.mjs';
import fs from 'node:fs'; import jsQR from 'jsqr'; import { PNG } from 'pngjs';
import { launch, sleep } from './cdp.mjs';
const ver = process.argv[2] || '69', SITE = 'http://127.0.0.1:8767/';
let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : '  [' + String(extra).slice(0, 600) + ']')); if (!cond) fails++; };
const noRO = ver === '63', old = await launch(noRO ? 64 : Number(ver) || ver);
const tv = await old.page(); if (noRO) await tv.init('try { delete window.ResizeObserver; } catch (e) {}');
const t0 = Date.now(); await tv.goto(SITE, 300);
const menu = await tv.wait(`!!document.querySelector('.menu [data-go="host"]')`, 8000); const tMenu = Date.now() - t0;
ok(`[Chromium ${old.version.split('/')[1]}] the menu is on the screen (${tMenu} ms), with Host game inside the first screen`, menu && await tv.eval(`(function(){var r=document.querySelector('[data-go="host"]').getBoundingClientRect();return r.top>0&&r.bottom<innerHeight&&document.documentElement.scrollHeight<=innerHeight})()`));
const t1 = Date.now(); await tv.click('[data-go="host"]');
const live = await tv.wait(`!!document.querySelector('.tour-join .qr svg')`, 12000); const tLobby = Date.now() - t1;
const lob = JSON.parse(await tv.eval(`JSON.stringify({code:(document.querySelector('.tour-code strong')||{}).textContent, url:(document.querySelector('.tour-url b')||{}).textContent, link: GC_BOOT.notes.link, kind: GC.session.host.link.kind, lite: !!GC.session.host.link.lite, online: GC.session.host.link.online(), stage: GC_BOOT.stage})`));
ok(`hosting reaches a lobby with a code to scan and a four-letter code in ${tLobby} ms`, live && /^[A-Z]{4}$/.test(lob.code || ''), JSON.stringify(lob));
ok('the television is on the live link through the small client, because its browser cannot read the full one', lob.kind === 'live' && lob.lite && lob.online, JSON.stringify(lob));
// read the code off the screen as a camera would
await tv.shot('shots/oldlink-lobby.png');
const png = PNG.sync.read(fs.readFileSync('shots/oldlink-lobby.png')), qr = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
ok('the code on the television’s screen scans, and leads to this table', qr && qr.data === SITE + '#join-' + lob.code.toLowerCase(), qr ? qr.data : 'not decoded');
ok('the lobby also says where to go to type the code by hand', (lob.url || '') === '127.0.0.1:8767', lob.url);
// three phones, each its own browser profile
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
const errs = [], phones = [];
for (let i = 0; i < 3; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(`phone${i}: ` + String(e).slice(0, 160)));
  // Phones use the full client, as real phones do; the last one is made to use the small client, to cover that pairing too.
  if (i === 0) await p.goto(qr.data); // the scanned address, exactly as read off the screen
  else { await p.goto(SITE + (i === 2 ? '?link=lite' : '')); await p.fill('#table-code', lob.code); await p.click('#join-form button[type="submit"]'); } // typed by hand from the start page
  await p.waitForSelector('#house-name'); await p.fill('#house-name', ['Asha', 'Bo', 'Cy'][i]); await p.click('button[type="submit"]'); await p.waitForSelector('.youare');
  phones.push(p);
}
const seated = await tv.wait(`GC.session.host.state.players.length === 3 && document.querySelectorAll('.tour-roster .seat').length === 3`, 8000);
ok('three phones in three separate browser profiles are seated, and the television shows all three', !!seated, await tv.eval(`document.querySelector('.tour-roster').innerText`));
const kinds = await Promise.all(phones.map(p => p.evaluate(() => { const l = window.GC.session; return document.querySelector('script[src*="supabase.js"]') ? 'full' : 'lite'; })));
ok('one phone came in by the scanned address and two by typing the code; two use the full client and one the small one', kinds.join() === 'full,full,lite', kinds.join());
// a second phone trying the same seat name is just another seat; a refresh keeps the seat
await phones[2].reload(); await phones[2].waitForSelector('.youare');
ok('a phone that reloads comes back to its own seat', await tv.eval(`GC.session.host.state.players.length`) === 3);
await tv.eval(`(function(){var h=GC.session.host;h.act('#host',{k:'speed',v:'fast'});h.act('#host',{k:'pace',v:'off'});h.act('#host',{k:'order',v:'seated'});})()`);
await tv.click('.tour-start'); await tv.wait(`GC.session.host.state.phase === 'playing'`, 5000); await sleep(600); await tv.eval(`(function(){var o=document.querySelector('.opening');if(o&&!o.hidden)o.click();})()`);
const A = phones[0]; for (const p of phones) await p.evaluate(() => { for (let i = 0; i < 3; i++) { const b = document.querySelector('.notice [data-act="noticeOk"]'); if (b) b.click(); } });
await A.bringToFront(); await A.waitForSelector('.pad-body [data-act="roll"]', { timeout: 15000 }); await A.click('.pad-body [data-act="roll"]');
const rolled = await tv.wait(`GC.session.host.state.turn.dice && GC.session.host.state.players[0].pos !== 0`, 8000);
ok('the first house rolls on its phone and its token moves on the television', !!rolled);
await sleep(4500); await tv.shot('shots/oldlink-turn.png');
const end = JSON.parse(await tv.eval(`JSON.stringify({ stage: GC.session.host.state.turn.stage, p: GC.session.host.state.turn.p, errs: GC_BOOT.errors.map(function(e){return e.text}) })`));
// finish the turn whichever way the landing calls for
for (let i = 0; i < 12; i++) { const acted = await A.evaluate(() => { const b = document.querySelector('.pad-body [data-act="buy"]:not([disabled]), .pad-body [data-act="flip"], .pad-body [data-act="stay"], .pad-body [data-act="endTurn"], .pad-body [data-act="roll"]'); if (b) { b.click(); return b.dataset.act; } return ''; }); if (await tv.eval(`GC.session.host.state.turn.p !== GC.session.host.state.players[0].id`)) break; await sleep(900); }
const handed = await tv.wait(`GC.session.host.state.turn.p === GC.session.host.state.players[1].id`, 12000);
ok('the turn is played out and handed to the next house', !!handed, JSON.stringify(end));
await phones[1].bringToFront(); const next = await phones[1].waitForSelector('.pad-body [data-act="roll"]', { timeout: 15000 }).then(() => true, () => false);
ok('the next house’s phone is offered the dice', next);
ok('no errors on the television or the phones', tv.errors.length === 0 && errs.length === 0 && end.errs.length === 0, JSON.stringify(tv.errors.concat(errs, end.errs)));
console.log(`  timings on this machine: menu ${tMenu} ms, lobby with code ${tLobby} ms`);
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await browser.close(); await old.close(); process.exit(fails ? 1 : 0);
