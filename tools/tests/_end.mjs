import { spawn } from 'node:child_process'; import { chromium } from 'playwright-core'; import { CHROME, HERE, PORTS, serve } from './lib.mjs';
const srv = await serve(PORTS.relay), relay = spawn(process.execPath, ['relay.mjs', String(PORTS.ws)], { cwd: HERE, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 800));
const SITE = 'http://127.0.0.1:8767/', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
try {
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); const errs = []; tv.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await tv.goto(SITE + '?bigtext=default'); await tv.waitForSelector('.tour-code strong'); const code = (await tv.textContent('.tour-code strong')).trim();
  const c = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await c.goto(`${SITE}#join-${code}`); await c.waitForSelector('#house-name'); await c.fill('#house-name', 'Vaibhav'); await c.locator('form button[type="submit"]').first().click(); await c.waitForFunction(() => /You are seated as/.test(document.body.innerText));
  for (let i = 0; i < 2; i++) { await c.locator('[data-act="addRival"]').first().click(); await sleep(350); }
  await c.evaluate(() => document.querySelectorAll('details.fold').forEach((d) => { d.open = true; })); await c.locator('[data-act="speed"][data-v="fast"]').first().click().catch(() => {});
  await c.locator('[data-act="start"]').first().click(); await tv.waitForFunction(() => window.GC.session.host.state.phase === 'playing'); await sleep(1500);
  const r = await tv.evaluate(() => { const h = window.GC.session.host, s = h.state, cap = s.captain; const a = h.act(cap, { k: 'auto', id: cap, on: true }); const b = h.act(cap, { k: 'lastRound', on: true }); return [a && a.ok, b && (b.ok || b.err), s.maxRounds, s.round]; });
  console.log('set', JSON.stringify(r));
  const ended = await tv.waitForFunction(() => window.GC.session.host.state.phase === 'ended', null, { timeout: 150000 }).then(() => true, () => false);
  console.log('ended', ended); await sleep(3000);
  await tv.evaluate(() => { const h = window.GC.session.host; try { h.act(h.state.captain, { k: 'reveal' }); } catch (e) {} }); await sleep(6000);
  await tv.screenshot({ path: '/home/claude/vid/end-local.png' });
  console.log('ending', JSON.stringify(await tv.evaluate(() => { const e = document.querySelector('.ending'); const r = (q) => { const x = document.querySelector(q); if (!x) return null; const b = x.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }; return { hidden: e.hidden, cls: e.className, kids: [...e.children].map((k) => k.className).slice(0, 8), film: r('.ending canvas, .ending .finale, .ending .closing'), tools: getComputedStyle(document.querySelector('.tv-tools')).visibility }; })), errs.join('|'));
} catch (e) { console.log('failed', String(e).slice(0, 300)); }
await browser.close(); srv.close(); relay.kill('SIGKILL'); process.exit(0);
