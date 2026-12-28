// Televisions are not one thing. This runs the start of the game on the screens different families report:
// 1920 x 1080 at density 1 (Samsung, LG), 960 x 540 at density 2 (Fire TV, Android-based sets), 1280 x 720, a small
// 853 x 480 report, 4K, a browser bar taking part of the height, a television that claims a coarse pointer, a touch
// television, and for contrast a phone on its side, a phone upright and a tablet. Nothing here reads the browser's name.
import { chromium } from 'playwright-core'; import { CHROME } from './lib.mjs';
const SITE = 'http://127.0.0.1:8767/';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  [' + d + ']')); };
const KINDS = [
  { name: '1920 x 1080, density 1 (Samsung, LG)', w: 1920, h: 1080, d: 1, want: 'tv' },
  { name: '960 x 540, density 2 (Fire TV, Android-based sets)', w: 960, h: 540, d: 2, want: 'tv' },
  { name: '960 x 540, density 2, reporting touch', w: 960, h: 540, d: 2, touch: true, want: 'tv' },
  { name: '1280 x 720, density 1 (720p sets)', w: 1280, h: 720, d: 1, want: 'tv' },
  { name: '853 x 480, density 1.5', w: 853, h: 480, d: 1.5, want: 'tv' },
  { name: '853 x 480 claiming a coarse pointer, nothing to touch', w: 853, h: 480, d: 1.5, coarse: true, want: 'tv' },
  { name: '3840 x 2160, density 1 (4K)', w: 3840, h: 2160, d: 1, want: 'tv' },
  { name: '1920 x 940 (a browser bar on screen)', w: 1920, h: 940, d: 1, want: 'tv' },
  { name: '2560 x 1080 (ultrawide)', w: 2560, h: 1080, d: 1, want: 'tv' },
  { name: 'a touch television or touch laptop, 1920 x 1080', w: 1920, h: 1080, d: 1, touch: true, want: 'tv' },
  { name: 'a tablet on its side, 1180 x 820', w: 1180, h: 820, d: 2, touch: true, mobile: true, want: 'tv' },
  { name: 'a phone on its side, 932 x 430', w: 932, h: 430, d: 3, touch: true, mobile: true, want: 'phone' },
  { name: 'a phone upright, 390 x 844', w: 390, h: 844, d: 3, touch: true, mobile: true, want: 'phone' },
];
for (const k of KINDS) {
  const ctx = await browser.newContext({ viewport: { width: k.w, height: k.h }, deviceScaleFactor: k.d, hasTouch: !!k.touch, isMobile: !!k.mobile });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  if (k.coarse) await p.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => /pointer:\s*coarse/.test(q) ? { matches: true, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } : /pointer:\s*fine/.test(q) ? { matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} } : mm(q); });
  // The front page first, as it is opened: a television gets a table by itself, a phone gets the box for the code.
  await p.goto(SITE); await p.waitForFunction(() => window.GC_STARTED);
  if (k.want === 'tv') {
    const opened = await p.waitForSelector('.tour-join .qr svg, .lobby .qr svg', { timeout: 12000 }).then(() => true, () => false); await p.waitForTimeout(500);
    const A = await p.evaluate(() => { const inView = (s) => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent !== null); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 10 && r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }; return { menu: !!document.querySelector('.menu-main'), qr: inView('.tour-join .qr'), code: inView('.tour-code strong'), scroll: document.documentElement.scrollHeight > innerHeight + 2 }; });
    ok(`${k.name}: the front page opens a table by itself, with the code to scan and to type inside the screen and nothing pressed`, opened && !A.menu && A.qr && A.code && !A.scroll, JSON.stringify(A));
    await p.goto(SITE + '?menu=1'); await p.waitForFunction(() => window.GC_STARTED);
  }
  await p.waitForTimeout(500);
  const M = await p.evaluate(() => {
    const big = !!document.querySelector('.menu .menu-main'), host = document.querySelector('[data-go="host"]'), r = host && host.getBoundingClientRect();
    const join = document.querySelector('#table-code'), jr = join && join.getBoundingClientRect();
    return { big, scroll: document.documentElement.scrollHeight > innerHeight + 2 || document.documentElement.scrollWidth > innerWidth + 2, hostIn: !!r && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && r.width > 60,
      hostPx: r ? Math.round(r.height * devicePixelRatio) : 0, joinFirst: !!jr && jr.top < innerHeight && jr.top >= 0, tier: window.GC_BOOT.tier };
  });
  if (k.want === 'tv') {
    ok(`${k.name}: the television menu, on one screen with nothing scrolling and Host game fully in view`, M.big && !M.scroll && M.hostIn, JSON.stringify(M));
    // a pointer (LG's Magic Remote, Fire TV's on-screen cursor, a mouse) presses Host game; the lobby must fit this screen too
    if (k.touch) await p.tap('[data-go="host"]'); else await p.click('[data-go="host"]');
    const up = await p.waitForSelector('.tour-join .qr svg, .lobby .qr svg', { timeout: 12000 }).then(() => true, () => false); await p.waitForTimeout(700);
    const L = await p.evaluate(() => {
      const inView = (s) => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent !== null); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 10 && r.top >= -1 && r.left >= -1 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; };
      const code = document.querySelector('.tour-code strong'), cr = code && code.getBoundingClientRect();
      return { qr: inView('.tour-join .qr'), code: inView('.tour-code strong'), start: inView('[data-act="start"]'), add: inView('[data-act="addRival"]'), leave: inView('[data-tool="gohome"]'), status: inView('.tour-status'), buttons: [...document.querySelectorAll('.tour button, .tv-tools button')].filter(x => x.offsetParent !== null && getComputedStyle(x).visibility !== 'hidden').length, codeShare: cr ? +(cr.height / innerHeight).toFixed(3) : 0, scroll: document.documentElement.scrollHeight > innerHeight + 2 };
    });
    ok(`${k.name}: a pointer press on Host game opens the lobby as a display: the code to scan, the code to type and who starts are inside the screen, and nothing on it is a button`, up && L.qr && L.code && L.status && !L.start && !L.add && !L.leave && L.buttons === 0 && !L.scroll && L.codeShare > 0.04, JSON.stringify(L));
  } else {
    ok(`${k.name}: the join-first page for phones, with the box for the table code in view`, !M.big && M.joinFirst, JSON.stringify(M));
  }
  ok(`${k.name}: no script errors`, errs.length === 0, errs.join(' | '));
  await ctx.close();
}
// ?view=tv and ?view=phone settle an odd screen by hand
{
  const ctx = await browser.newContext({ viewport: { width: 932, height: 430 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  await p.goto(SITE + '?view=tv'); await p.waitForFunction(() => window.GC_STARTED); await p.waitForTimeout(300);
  ok('?view=tv gives the television’s front page (a table, opened by itself) on a screen that would otherwise get the phone page', await p.waitForFunction(() => !!document.querySelector('.tour-panel') && !document.querySelector('.menu-main'), null, { timeout: 12000 }).then(() => true, () => false));
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 1920, height: 1080 } }); const q = await c2.newPage();
  await q.goto(SITE + '?view=phone'); await q.waitForFunction(() => window.GC_STARTED); await q.waitForTimeout(300);
  ok('?view=phone gives the join-first page on a big screen', await q.evaluate(() => !document.querySelector('.menu .menu-main') && !!document.querySelector('#table-code')));
  await c2.close();
}
// Back where Back means "leave this page": one-screen play, and leaving properly
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  await p.goto(SITE); await p.waitForFunction(() => window.GC_STARTED); await p.evaluate(() => { window.__same = 1; });
  const len0 = await p.evaluate(() => history.length);
  await p.waitForSelector('.tour-join .qr svg'); await p.waitForTimeout(400); // the table opened by itself
  await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(600);
  const empty = await p.evaluate(() => ({ same: window.__same === 1, menu: !!document.querySelector('.menu .menu-main'), tour: [...document.querySelectorAll('.tour')].some((el) => !el.closest('.menu-bg')), session: !!window.GC.session })); // the menu has a film of its own now: only a lobby left behind counts
  ok('Back in a lobby with nobody seated returns to the menu, on the same page', empty.same && empty.menu && !empty.tour && !empty.session, JSON.stringify(empty));
  await p.waitForTimeout(400);
  const len1 = await p.evaluate(() => history.length);
  await p.click('[data-go="host"]'); await p.waitForSelector('.tour-join .qr svg'); await p.evaluate(() => window.GC.session.host.act('#host', { k: 'addRival' })); await p.waitForTimeout(300);
  await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(600);
  const asked = await p.evaluate(() => ({ same: window.__same === 1, tour: !!document.querySelector('.tour'), leave: (document.querySelector('.tour-status') || {}).textContent || '', seated: window.GC.session && window.GC.session.host.state.players.length }));
  ok('Back in a lobby with a player seated keeps the table and asks for Back once more before closing it', asked.same && asked.tour && /Back again to close this table/.test(asked.leave) && asked.seated === 1, JSON.stringify(asked));
  await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(600);
  const left = await p.evaluate(() => ({ same: window.__same === 1, menu: !!document.querySelector('.menu .menu-main'), session: !!window.GC.session }));
  ok('Back again while it asks closes the table and returns to the menu', left.same && left.menu && !left.session, JSON.stringify(left));
  await p.waitForTimeout(400);
  const len2 = await p.evaluate(() => history.length);
  ok('hosting and leaving twice does not pile up history entries', len2 - len0 <= 3, `${len0} ${len1} ${len2}`);
  ok('no script errors with Back', errs.length === 0, errs.join(' | '));
  await ctx.close();
}
console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL PASS (${pass})`); await browser.close(); process.exit(fail ? 1 : 0);
