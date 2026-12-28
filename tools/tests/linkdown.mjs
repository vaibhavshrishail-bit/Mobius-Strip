// What the big screen says when the live link cannot be opened: (A) the relay does not answer, (B) the browser cannot
// read the full client's code, so the small client is used, and the relay does not answer that either. In both the
// lobby must say so, show no code for a table no phone can reach, and still let a game be played on this screen.
import { chromium } from 'playwright-core'; import { CHROME } from './lib.mjs';
const LIVE = `window.GC_CONFIG = { publicUrl: '', supabaseUrl: 'http://127.0.0.1:8799', supabaseKey: 'sb_publishable_test' };`;
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : '  [' + String(extra).slice(0, 400) + ']')); if (!cond) fails++; };
for (const mode of ['A', 'B']) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.route('**/js/config.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: LIVE }));
  if (mode === 'B') await ctx.addInitScript(() => { const F = window.Function; window.Function = function (...a) { if (a.some(x => /\?\./.test(String(x)))) throw new SyntaxError('test: this browser does not know ?.'); return F(...a); }; window.Function.prototype = F.prototype; });
  const tv = await ctx.newPage(); const errs = []; tv.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await tv.goto('http://127.0.0.1:8765/'); // the table opens by itself
  await tv.waitForSelector('.tour-panel', { timeout: 8000 });
  const first = await tv.evaluate(() => ({ text: document.querySelector('.tour-join').innerText, code: !!document.querySelector('.tour-code'), qr: !!document.querySelector('.tour-join .qr'), client: window.GC.session.host.link.lite ? 'lite' : 'full', full: !!document.querySelector('script[src*="supabase.js"]') }));
  ok(mode + ': the lobby opens at once and says it is connecting, with no code yet', /Connecting/.test(first.text) && !first.code && !first.qr, JSON.stringify(first));
  if (mode === 'B') ok('B: a browser that cannot read the full client is given the small one, and the full one is never fetched', first.client === 'lite' && !first.full, JSON.stringify(first));
  await tv.waitForSelector('.tour-fix', { timeout: 15000 });
  const later = await tv.evaluate(() => ({ text: document.querySelector('.tour-join').innerText, code: !!document.querySelector('.tour-code'), qr: !!document.querySelector('.tour-join .qr'), fits: (() => { const j = document.querySelector('.tour-join').getBoundingClientRect(), p = document.querySelector('.tour-panel').getBoundingClientRect(), r = document.querySelector('.tour-roster').getBoundingClientRect(); return j.left >= p.left && j.right <= p.right && j.bottom <= r.top + 2; })() }));
  ok(mode + ': then it says plainly that phones cannot join, shows no code, and offers Try again and Play on one screen', /cannot join/i.test(later.text) && /Try again/.test(later.text) && /Play on one screen/.test(later.text) && !later.code && !later.qr, JSON.stringify(later));
  ok(mode + ': the message fits inside the join panel', later.fits, JSON.stringify(later));
  ok(mode + ': Play on one screen gives a table with its own controls, where bots are added and the game started', await (async () => { await tv.click('.tour-fix [data-tool="golocal"]'); await tv.waitForFunction(() => window.GC.session && window.GC.session.role === 'local', null, { timeout: 8000 }); await tv.waitForSelector('[data-act="addRival"]', { timeout: 8000 }); for (let i = 0; i < 3; i++) { await tv.click('[data-act="addRival"]'); await tv.waitForTimeout(200); } await tv.click('.tour-start'); await tv.waitForSelector('.turnbar .who h2', { timeout: 9000 }); return true; })().catch(() => false));
  ok(mode + ': no errors', errs.length === 0, errs.join(' | '));
  await ctx.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await browser.close(); process.exit(fails ? 1 : 0);
