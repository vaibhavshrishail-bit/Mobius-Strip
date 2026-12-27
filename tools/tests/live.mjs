// The published game, over the real link: a big screen hosts, two phones join (one by the address in the QR code on
// the full client, one by typing the code on the small client older browsers use), a game starts, a phone takes a
// turn, and a phone that reloads keeps its seat. This is the check that answers "is it working right now?".
//   node live.mjs [address]      default: the public site (or SITE_URL)
import { chromium } from 'playwright-core'; import { CHROME } from './lib.mjs';
const SITE = (process.argv[2] || process.env.SITE_URL || 'https://vaibhavshrishail-bit.github.io/Mobius-Strip/').replace(/\/?$/, '/');
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : '  [' + String(extra).slice(0, 300) + ']')); if (!cond) fails++; };
const errors = []; const watch = (page, who) => page.on('pageerror', (e) => errors.push(who + ': ' + String(e).slice(0, 160)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const phoneCtx = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
try {
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); watch(tv, 'big screen');
  await tv.goto(SITE, { waitUntil: 'domcontentloaded' }); await tv.waitForFunction(() => window.GC_STARTED, null, { timeout: 30000 });
  const front = await tv.evaluate(() => ({ build: window.GC_BOOT.build, menu: !!document.querySelector('.menu-main'), scroll: document.documentElement.scrollHeight > innerHeight + 2, failed: !!document.getElementById('gc-fail') }));
  console.log('build', front.build, 'at', SITE);
  ok('the front page on a big screen opens a table by itself: no menu, nothing to press', !front.menu && !front.scroll && !front.failed, JSON.stringify(front));
  const t0 = Date.now();
  const up = await tv.waitForSelector('.tour-code strong, .lobby .code b', { timeout: 30000 }).then(() => true, () => false);
  const code = up ? (await tv.textContent('.tour-code strong, .lobby .code b')).trim() : '', link = await tv.evaluate(() => window.GC_BOOT.notes.link || '');
  ok(`hosting reaches a lobby with a table code over the live link (${Date.now() - t0} ms)`, up && /^[A-Z]{4}$/.test(code) && /^live/.test(link), `code "${code}", link "${link}", lobby says: ${(await tv.evaluate(() => (document.querySelector('.tour-join') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 160)))}`);
  if (!up) throw new Error('no lobby code: the phone link is not answering');

  const a = await (await phoneCtx()).newPage(); watch(a, 'phone A');
  await a.goto(`${SITE}#join-${code}`); const aForm = await a.waitForSelector('#house-name', { timeout: 30000 }).then(() => true, () => false);
  ok('a phone that opens the address in the QR code finds the table', aForm, await a.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 160)));
  const seat = async (page, name) => { await page.fill('#house-name', name); await page.locator('form button[type="submit"], button:has-text("Take your seat")').first().click(); return page.waitForFunction(() => /You are seated as/.test(document.body.innerText), null, { timeout: 20000 }).then(() => true, () => false); };
  ok('it takes a seat', aForm && await seat(a, 'Ada'));

  const b = await (await phoneCtx()).newPage(); watch(b, 'phone B');
  await b.goto(`${SITE}?link=lite&view=phone`); await b.waitForSelector('#table-code', { timeout: 30000 }); await b.fill('#table-code', code); await b.press('#table-code', 'Enter');
  const bForm = await b.waitForSelector('#house-name', { timeout: 30000 }).then(() => true, () => false);
  ok('a phone that types the code finds the table, on the small client for older browsers', bForm && await b.evaluate(() => !performance.getEntriesByType('resource').some((e) => /supabase\.js/.test(e.name))));
  ok('it takes a seat too', bForm && await seat(b, 'Ben'));

  await tv.waitForFunction(() => window.GC.session.host.state.players.length === 2, null, { timeout: 15000 }).catch(() => {});
  // From here the big screen is only looked at. The first phone to sit is the host phone and runs the table.
  ok('the first phone to sit is the host phone', await tv.evaluate(() => { const s = window.GC.session.host.state; return (s.players.find((p) => p.id === s.captain) || {}).name; }) === 'Ada');
  await a.locator('[data-act="addRival"]').first().click(); await sleep(600);
  const seated = await tv.evaluate(() => window.GC.session.host.state.players.map((p) => p.name));
  ok('the big screen lists both phones and a rival', seated.includes('Ada') && seated.includes('Ben') && seated.length === 3, seated.join(', '));
  // the host phone's switches reach the big screen
  await a.evaluate(() => document.querySelectorAll('details.fold').forEach((d) => { d.open = true; }));
  const big0 = await tv.evaluate(() => document.querySelector('.stage').classList.contains('bigtext'));
  await a.locator(`[data-act="screen"][data-what="big"][data-v="${big0 ? '0' : '1'}"]`).first().click();
  const flipped = await tv.waitForFunction((was) => document.querySelector('.stage').classList.contains('bigtext') !== was, big0, { timeout: 10000 }).then(() => true, () => false);
  ok('the host phone switches the big screen’s larger text', flipped);
  await a.evaluate(() => document.querySelectorAll('details.fold').forEach((d) => { d.open = true; }));
  await a.locator(`[data-act="screen"][data-what="big"][data-v="${big0 ? '1' : '0'}"]`).first().click();
  await a.locator('[data-act="speed"][data-v="fast"]').first().click().catch(() => {});
  await a.locator('[data-act="start"]').first().click();
  ok('the game starts', await tv.waitForFunction(() => window.GC.session.host.state.phase === 'playing', null, { timeout: 15000 }).then(() => true, () => false));

  // the first turn that belongs to a phone is taken from that phone
  const turn = await tv.waitForFunction(() => { const s = window.GC.session.host.state, p = s.players.find((x) => x.id === s.turn.p); return s.phase === 'playing' && s.turn.stage === 'roll' && p && !p.bot ? p.name : false; }, null, { timeout: 90000 }).then((h) => h.jsonValue(), () => '');
  ok('the turn comes round to a phone', turn === 'Ada' || turn === 'Ben', turn);
  const phone = turn === 'Ben' ? b : a, before = await tv.evaluate((n) => window.GC.session.host.state.players.find((p) => p.name === n).pos, turn);
  // The card that opens the game on each phone ("You start with…") can arrive a moment after the turn does, and it sits over
  // the dice until its OK is pressed. So: press OK on whatever is up, try the dice, and go round again until the roll is taken.
  const roll = phone.locator('button[data-act="roll"], button:has-text("Roll the dice")').first(); let canRoll = false;
  for (let i = 0; i < 30 && !canRoll; i++) {
    const d = phone.locator('.notice button, .sheet button, [role="alertdialog"] button, .tip button, .coach button').filter({ hasText: /^(OK|Got it)$/ }).first();
    if (await d.isVisible().catch(() => false)) { await d.click({ timeout: 2000 }).catch(() => {}); await sleep(300); continue; }
    canRoll = await roll.click({ timeout: 1500 }).then(() => true, () => false); if (!canRoll) await sleep(500);
  }
  const moved = await tv.waitForFunction(([n, was]) => { const s = window.GC.session.host.state, p = s.players.find((x) => x.name === n); return p.pos !== was || (s.turn.dice && s.turn.p === p.id && s.turn.rolls > 0); }, [turn, before], { timeout: 30000 }).then(() => true, () => false);
  ok(`${turn}'s phone rolls and the big screen moves their token`, canRoll && moved);

  await a.reload(); const back = await a.waitForFunction(() => !!document.querySelector('.tabs, nav') && !document.getElementById('house-name') && /Ada/.test(document.body.innerText), null, { timeout: 30000 }).then(() => true, () => false);
  ok('a phone that reloads comes back in its seat', back, await a.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 120)));
  const bootErrors = await tv.evaluate(() => window.GC_BOOT.errors.map((e) => (e.kind || '') + ' ' + (e.msg || e.message || '')).slice(0, 4));
  ok('no script errors on the big screen or the phones', errors.length === 0 && bootErrors.length === 0, errors.concat(bootErrors).join(' | '));
} catch (e) { ok('the check ran to the end', false, String(e && e.message || e)); }
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await browser.close(); process.exit(fails ? 1 : 0);
