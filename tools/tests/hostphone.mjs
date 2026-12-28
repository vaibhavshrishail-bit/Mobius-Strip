// The big screen as a display only. Nothing on it is pressed in this check: the front page opens a table by itself,
// the first phone to sit is the host phone, and that phone does everything the screen's own buttons can do. Also: a
// big screen that reloads comes back to its table, and the host phone can close the table for a fresh one.
import { chromium } from 'playwright-core'; import { CHROME } from './lib.mjs';
const SITE = 'http://127.0.0.1:8767/';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
let fails = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || !extra ? '' : '  [' + String(extra).slice(0, 300) + ']')); if (!cond) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errors = [];
const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const tv = await tvCtx.newPage(); tv.on('pageerror', (e) => errors.push('big screen: ' + String(e).slice(0, 160)));
const phone = async (name, code) => {
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', (e) => errors.push(name + ': ' + String(e).slice(0, 160)));
  await p.goto(`${SITE}#join-${code}`); await p.waitForSelector('#house-name', { timeout: 15000 }); await p.fill('#house-name', name); await p.locator('form button[type="submit"]').first().click();
  await p.waitForFunction(() => /You are seated as/.test(document.body.innerText), null, { timeout: 15000 }); return p;
};
const openFolds = (p) => p.evaluate(() => document.querySelectorAll('details.fold').forEach((d) => { d.open = true; }));
const T = (fn, arg) => tv.evaluate(fn, arg);
try {
  await tv.goto(SITE); const up = await tv.waitForSelector('.tour-code strong', { timeout: 15000 }).then(() => true, () => false);
  const code = up ? (await tv.textContent('.tour-code strong')).trim() : '';
  ok('the front page opens a table by itself and says the first phone to join is the host', up && /first phone to join is the host/.test(await T(() => document.querySelector('.tour-panel').innerText)), code);
  // a table on the big screen is a display from its first second: nothing on it is pressed, before a phone joins or after
  const pressable = () => T(() => [...document.querySelectorAll('button, a[href], input, select')].filter((el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && +cs.opacity > 0.05; }).map((el) => (el.textContent || el.title || el.className || '').trim().slice(0, 24)));
  await tv.mouse.move(400, 300); await tv.mouse.move(700, 500); await sleep(300);
  const before = await pressable();
  ok('with no phone in yet the big screen shows nothing to press: no tool row, no Take a seat, Add a bot, Settings, Leave, Start or Play film, even when the pointer moves', before.length === 0, before.join(' | '));
  const fsAsked = await T(() => { const fs = window.GC_BOOT.fs; if (!fs || !fs.can) return 'cannot'; window.__fs = 0; const was = fs.toggle; fs.toggle = function () { window.__fs++; return was.apply(this, arguments); }; return /OK on the remote for full screen/.test(document.querySelector('.tour-panel').innerText) ? 'hint' : 'no hint'; });
  await tv.keyboard.press('Enter'); await sleep(400);
  ok('the one thing the remote does on a display is full screen: the lobby says so, and OK asks for it', fsAsked === 'cannot' || (fsAsked === 'hint' && await T(() => window.__fs >= 1)), fsAsked);
  await T(() => { try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { /* not in full screen */ } });
  const a = await phone('Ada', code), b = await phone('Ben', code); await sleep(600);
  ok('the first phone to sit is the host phone, and the big screen says whose it is', await T(() => { const s = window.GC.session.host.state; return s.players.find((p) => p.id === s.captain).name; }) === 'Ada' && /Ada is the host|Ada starts the game/.test(await T(() => document.querySelector('.tour-panel').innerText)));
  ok('the host phone says so, and offers the table and big-screen controls; the other phone waits for it', /Your phone is the host/.test(await a.innerText('#app')) && await a.locator('[data-act="start"]').count() > 0 && await a.locator('[data-act="screen"]').count() >= 5 && await b.locator('[data-act="start"], [data-act="screen"], [data-act="closeTable"]').count() === 0 && /Ada’s phone is the host/.test(await b.innerText('#app')));
  const refused = await b.evaluate(async () => { try { const r = await window.GC.session.phone.send({ k: 'screen', what: 'calm', v: true }); return r === false || (r && r.ok === false) ? 'refused' : 'sent'; } catch (e) { return 'refused'; } });
  await sleep(500);
  ok('a phone that is not the host cannot change the big screen', await T(() => !document.querySelector('.stage').classList.contains('calm')), refused);

  // the host phone has gone: another phone takes over (it asks once more first), and hands back
  await b.locator('[data-act="hostTake"]').first().click(); await sleep(300); const askedHost = /Tap again/.test(await b.locator('[data-act="hostTake"]').first().innerText()); await b.locator('[data-act="hostTake"]').first().click();
  const took = await tv.waitForFunction(() => { const s = window.GC.session.host.state; return s.players.find((p) => p.id === s.captain).name === 'Ben'; }, null, { timeout: 8000 }).then(() => true, () => false);
  await sleep(400); const benHosts = await b.locator('[data-act="start"]').count() > 0 && await a.locator('[data-act="start"]').count() === 0;
  await a.locator('[data-act="hostTake"]').first().click(); await sleep(300); await a.locator('[data-act="hostTake"]').first().click();
  await tv.waitForFunction(() => { const s = window.GC.session.host.state; return s.players.find((p) => p.id === s.captain).name === 'Ada'; }, null, { timeout: 8000 }).catch(() => {});
  ok('another phone can take over as host (it asks once more first), and there is still only one host', askedHost && took && benHosts && await T(() => { const s = window.GC.session.host.state; return s.players.find((p) => p.id === s.captain).name; }) === 'Ada');

  // settings and bots from the host phone
  await a.locator('[data-act="addRival"]').first().click(); await sleep(500);
  await openFolds(a); await a.locator('[data-act="length"][data-v="sprint"]').first().click(); await sleep(400);
  ok('the host phone adds a bot and sets the game length', await T(() => { const s = window.GC.session.host.state; return s.players.length === 3 && s.length === 'sprint'; }));
  await openFolds(a); await a.locator('[data-act="screen"][data-what="calm"][data-v="1"]').first().click();
  const calmOn = await tv.waitForFunction(() => document.querySelector('.stage').classList.contains('calm'), null, { timeout: 8000 }).then(() => true, () => false);
  await openFolds(a); await a.locator('[data-act="screen"][data-what="calm"][data-v="0"]').first().click();
  const calmOff = await tv.waitForFunction(() => !document.querySelector('.stage').classList.contains('calm'), null, { timeout: 8000 }).then(() => true, () => false);
  ok('the host phone turns Calm on and off on the big screen', calmOn && calmOff);
  // sound belongs to every seated phone: the music and the sound effects each have a switch, on the host phone and on the others
  ok('every seated phone has the two sound switches, music and sound effects', await a.locator('[data-act="sound"]').count() === 4 && await b.locator('[data-act="sound"]').count() === 4);
  await b.locator('[data-act="sound"][data-what="fx"][data-v="0"]').first().click(); await sleep(500);
  const fxOff = await T(() => window.GC.session.tv.noFx === true && window.GC.session.tv.musicOn !== false);
  await b.locator('[data-act="sound"][data-what="fx"][data-v="1"]').first().click(); await sleep(500);
  ok('a phone that is not the host turns the sound effects off and on, and the music plays on', fxOff && await T(() => window.GC.session.tv.noFx === false));
  await b.locator('[data-act="sound"][data-what="music"][data-v="0"]').first().click(); await sleep(500);
  const musicOff = await T(() => window.GC.session.tv.musicOn === false && window.GC.session.tv.noFx === false);
  await a.locator('[data-act="sound"][data-what="music"][data-v="1"]').first().click(); await sleep(500);
  ok('the background music goes off from one phone and on again from another, and the sound effects stay', musicOff && await T(() => window.GC.session.tv.musicOn === true));

  // the big screen reloads in the lobby: same table, seats kept
  await sleep(4500); await tv.reload(); await tv.waitForSelector('.tour-code strong', { timeout: 15000 });
  ok('a big screen that reloads in the lobby comes back to the same table with its players', (await tv.textContent('.tour-code strong')).trim() === code && await T(() => window.GC.session.host.state.players.length) === 3);

  await openFolds(a); await a.locator('[data-act="speed"][data-v="fast"]').first().click().catch(() => {});
  await T(() => { window.__tokenMoves = []; const was = Element.prototype.animate; Element.prototype.animate = function (frames, opts) { if (this.classList && this.classList.contains('token')) window.__tokenMoves.push({ frames: frames.length, ms: opts && opts.duration }); return was.apply(this, arguments); }; });
  const lobbyOrder = await b.evaluate(() => { const p = document.querySelector('[data-act="practice"]'), w = document.querySelector('.card.warm'); return !!p && !!w && p.nextElementSibling === w && !w.closest('details'); });
  ok('in a phone’s lobby “Try your dice” is right under “Practice a turn”, not folded away', lobbyOrder);
  const said = (await a.innerText('#app') + ' ' + await b.innerText('#app') + ' ' + await tv.innerText('#app')).replace(/\s+/g, ' ');
  ok('people are players and computer seats are bots: no “house” or “rival” on the lobby screens', !/\bhouses?\b|\brivals?\b/i.test(said) && /\bbot\b/i.test(said) && /players/i.test(said), (said.match(/.{0,30}\b(houses?|rivals?)\b.{0,30}/i) || [''])[0]);
  await a.locator('[data-act="start"]').first().click();
  ok('the host phone starts the game', await tv.waitForFunction(() => window.GC.session.host.state.phase === 'playing', null, { timeout: 15000 }).then(() => true, () => false));
  // simpler at first sight: the opening says how to win before anything else, and the start card on a phone is short
  const howFirst = await tv.waitForFunction(() => { const o = document.querySelector('.opening'); return o && !o.hidden && /How to win/.test(o.innerText) && /Roll/.test(o.innerText) && !/Tonight’s goals/.test(o.innerText); }, null, { timeout: 8000 }).then(() => true, () => false);
  const startCard = await a.waitForFunction(() => { const n = document.querySelector('.notice'); return n && !n.hidden && /You start with/.test(n.innerText); }, null, { timeout: 8000 }).then(() => a.evaluate(() => document.querySelector('.notice').innerText), () => '');
  ok('the opening says how to win first, and a phone’s start card leaves the goals for later', howFirst && /richest player/.test(startCard) && !/goals/i.test(startCard), startCard.replace(/\s+/g, ' ').slice(0, 160));
  ok('the phones have four tabs, and how to play is inside Table', await a.evaluate(() => [...document.querySelectorAll('.tabs button')].map((x) => x.textContent.trim()).join(',')) === 'Play,Holdings,Trade,Table');
  const words = await T(() => { const tv = window.GC.session.tv; tv.glossed = new Set(); const c = { tone: 'bad', label: 'Tithe', title: 'x', line: '' }; return [tv.gloss(c).tags || '', tv.gloss(c).tags || '']; });
  ok('a made-up word gets its plain meaning beside it the first time it comes up, and only then', /tithe is a tax/i.test(words[0]) && words[1] === '', words.join(' / '));
  const lit = await T(() => { const tv = window.GC.session.tv, st = window.GC.session.host.state, b = tv.board, pid = st.players[0].id, was = b.shown[pid]; const fake = Object.assign({}, st, { owned: Object.assign({}, st.owned, { 20: { o: pid, m: false, lv: 0 }, 21: { o: 'someone-else', m: false, lv: 0 } }) }); b.shown[pid] = 3; b.sideKey = null; b.side(fake, pid); const out = { above: b.root.classList.contains('on-above'), mine: b.stopEls[20].classList.contains('theirs'), other: b.stopEls[21].classList.contains('theirs') }; b.shown[pid] = was; b.sideKey = null; b.side(st, tv.shownTurn()); return out; });
  ok('the side nobody is on steps back, and the stops of the player whose turn it is stay lit', lit.above && lit.mine && !lit.other, JSON.stringify(lit));

  const tabs = await a.evaluate(() => { const bar = document.querySelector('.tabs').getBoundingClientRect(), bs = [...document.querySelectorAll('.tabs button')].map((x) => x.getBoundingClientRect()); return { n: bs.length, even: bs.every((r) => Math.abs(r.width - bar.width / bs.length) < 2), full: Math.abs(bs[bs.length - 1].right - bar.right) < 2 }; });
  ok('the four tabs share the whole width of the phone evenly', tabs.n === 4 && tabs.even && tabs.full, JSON.stringify(tabs));
  const corner = await tv.waitForFunction(() => { const n = document.querySelector('.now .backin'); return n && n.querySelector('.bq svg') ? { code: n.querySelector('b').textContent, text: n.innerText, dice: document.querySelectorAll('.now .die').length } : false; }, null, { timeout: 30000, polling: 300 }).then((h) => h.jsonValue(), () => ({}));
  ok('the way back into a game is always on the big screen: a code to scan and the table code on the turn card', corner.code === code && /get back in/.test(corner.text || ''), JSON.stringify(corner));
  ok('the dice are in one place on the big screen: the turn card does not repeat the spotlight’s dice', corner.dice === 0);
  await tv.mouse.move(500, 400); await tv.mouse.move(800, 600); await sleep(300); const during = await pressable();
  ok('during a game the big screen still shows nothing to press, even when the pointer moves', during.length === 0, during.join(' | '));
  const fxWords = await b.evaluate(() => { const ph = window.GC.session.phone, st = ph.state, me = st.players.find((p) => p.name === 'Ben'), them = st.players.find((p) => p.name === 'Ada'); return ph.tradeEffects(me, them, { stops: [1, 2], cash: 0 }, { stops: [], cash: 100 }).replace(/<[^>]+>/g, ' '); });
  ok('a trade says in plain words what it changes: a realm that would end up whole, and the coins either way', /You would hold all of .+: its tolls double/.test(fxWords) && /100 coins down/.test(fxWords), fxWords);
  await T(() => { window.GC.session.tv.play({ k: 'goalsopen', awards: [], n: 1e9 }); }); await sleep(800);
  const half = await T(() => { const c = document.querySelector('.opening:not([hidden]) .open-card.half'); return c ? { goals: c.querySelectorAll('.prize-table section').length, text: c.innerText.slice(0, 60) } : null; });
  await T(() => { const t = window.GC.session.tv; if (t.skip) t.skip(); }); await sleep(400);
  ok('half-time stops the game for a moment to show the three goals and what each pays', !!half && half.goals === 3 && /Half-time/.test(half.text), JSON.stringify(half));
  // a move of several stops is ONE animation of the token. One for each stop stood still at every join on a television.
  const upNow = await tv.waitForFunction(() => { const st = window.GC.session.host.state, p = st.players.find((x) => x.id === (st.turn || {}).p), o = document.querySelector('.opening'); return st.phase === 'playing' && p && (!o || o.hidden) && st.turn.stage === 'roll' ? (p.bot ? 'bot' : p.name) : false; }, null, { timeout: 40000, polling: 300 }).then((h) => h.jsonValue(), () => '');
  if (upNow === 'Ada' || upNow === 'Ben') { // a person is first: their phone rolls, once the card that opens the game is out of the way
    const ph = upNow === 'Ada' ? a : b;
    for (let i = 0; i < 12; i++) { const d = ph.locator('.notice button').filter({ hasText: /^(OK|Got it)$/ }).first(); if (await d.isVisible().catch(() => false)) { await d.click({ timeout: 2000 }).catch(() => {}); await sleep(300); continue; } if (await ph.locator('button[data-act="roll"]').first().click({ timeout: 1500 }).then(() => true, () => false)) break; await sleep(400); }
  }
  const move = await tv.waitForFunction(() => { const st = window.GC.session.host.state; return window.__tokenMoves.length && st.turn && st.turn.dice && window.GC.session.tv.board.moving === null ? { moves: window.__tokenMoves.slice(0, 3), x: window.GC.RULES.speeds[st.speed || 'slow'].x } : false; }, null, { timeout: 60000, polling: 200 }).then((h) => h.jsonValue(), () => null);
  ok('a token is carried through all the stops of a move by one animation, not one for each stop', !!move && move.moves[0].ms >= 500 * move.x && move.moves[0].frames >= 3, JSON.stringify(move));

  // the card that opens the game on a phone sits over its tabs until OK is pressed, and can arrive a moment late
  for (let i = 0, on = false; i < 30 && !on; i++) {
    const d = a.locator('.notice button').filter({ hasText: /^(OK|Got it)$/ }).first();
    if (await d.isVisible().catch(() => false)) { await d.click({ timeout: 2000 }).catch(() => {}); await sleep(300); continue; }
    on = await a.locator('nav button, .tabs button').filter({ hasText: 'Table' }).first().click({ timeout: 1500 }).then(() => true, () => false); if (!on) await sleep(500);
  }
  await sleep(400);
  await a.locator('[data-act="screen"][data-what="qr"]').first().click();
  const qrUp = await tv.waitForFunction(() => { const q = document.querySelector('.qrsheet'); return q && !q.hidden && !!q.querySelector('svg') && /host phone can hide/.test(q.innerText); }, null, { timeout: 8000 }).then(() => true, () => false);
  await sleep(300); const hideLabel = /Hide the large join code/.test(await a.locator('[data-act="screen"][data-what="qr"]').first().innerText()); await a.locator('[data-act="screen"][data-what="qr"]').first().click();
  const qrDown = await tv.waitForFunction(() => document.querySelector('.qrsheet').hidden, null, { timeout: 8000 }).then(() => true, () => false);
  ok('during the game the host phone puts the join code on the big screen and takes it off again', qrUp && hideLabel && qrDown);
  await a.locator('[data-act="pause"]').first().click(); const paused = await tv.waitForFunction(() => window.GC.session.host.state.paused === true, null, { timeout: 8000 }).then(() => true, () => false);
  await a.locator('[data-act="pause"]').first().click(); await tv.waitForFunction(() => window.GC.session.host.state.paused === false, null, { timeout: 8000 }).catch(() => {});
  ok('the host phone pauses and resumes the game', paused && await T(() => window.GC.session.host.state.paused === false));

  // a phone that leaves the game by accident (a closed tab, the wrong button) is offered its seat back on the start page
  await b.goto(SITE); const offered = await b.waitForSelector('[data-go="back"]', { timeout: 10000 }).then(() => true, () => false);
  const offer = offered ? (await b.locator('[data-go="back"]').innerText()).replace(/\s+/g, ' ') : ''; if (offered) await b.locator('[data-go="back"]').click();
  const seatBack = await b.waitForFunction(() => !!document.querySelector('.tabs button') && /Ben/.test(document.body.innerText), null, { timeout: 15000 }).then(() => true, () => false);
  ok('a phone that leaves the game is offered “Back to your game” on its start page, and gets its own seat back', offered && offer.indexOf(code) >= 0 && /Ben/.test(offer) && seatBack, offer);

  // the big screen reloads in the middle of the game
  const round = await T(() => window.GC.session.host.state.round); await sleep(4500); await tv.reload();
  const backIn = await tv.waitForFunction(() => window.GC && window.GC.session && window.GC.session.host && window.GC.session.host.state.phase === 'playing', null, { timeout: 15000 }).then(() => true, () => false);
  ok('a big screen that reloads during a game comes back to that game', backIn && await T(() => window.GC.session.host.state.code) === code && await T(() => window.GC.session.host.state.round) >= round);
  await a.waitForFunction(() => !!document.querySelector('[data-act="closeTable"]'), null, { timeout: 15000 }).catch(() => {});

  // a phone that is not in this game sees no way to close it while its people are here, and is refused if it tries
  const guest = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await guest.goto(`${SITE}#join-${code}`); await guest.waitForFunction(() => /Game under way/.test(document.body.innerText), null, { timeout: 15000 });
  await guest.evaluate(async () => { try { await window.GC.session.phone.send({ k: 'closeTable' }); } catch (e) { /* refused */ } }); await sleep(1500);
  ok('a phone that is not in a live game cannot close it', await guest.locator('[data-act="closeTable"]').count() === 0 && await T(() => { const s = window.GC.session.host.state; return s.phase === 'playing' && !s.closed && !s.lonely; }));
  await guest.context().close();

  // the host phone closes the table: two taps, then a fresh table on the big screen
  await a.locator('[data-act="closeTable"]').first().click(); await sleep(400);
  const armed = /Tap again/.test(await a.locator('[data-act="closeTable"]').first().innerText()); await a.locator('[data-act="closeTable"]').first().click();
  const fresh = await tv.waitForFunction((old) => { const c = document.querySelector('.tour-code strong'); return c && c.textContent.trim() !== old && window.GC.session.host.state.players.length === 0; }, code, { timeout: 15000 }).then(() => true, () => false);
  ok('the host phone closes the table (it asks once more first) and the big screen opens a fresh one with a new code', armed && fresh, await T(() => (document.querySelector('.tour-code strong') || {}).textContent));
  ok('the phones are told the table is closed', await b.waitForFunction(() => /This table is closed/.test(document.body.innerText), null, { timeout: 10000 }).then(() => true, () => false));
  ok('opening a fresh table clears the tables this screen saved before', await T(() => Object.keys(localStorage).filter((k) => /^gc-host-/.test(k)).length) === 1);

  // a game comes back to a reloaded screen and none of its people are there
  const code2 = (await tv.textContent('.tour-code strong')).trim(), c = await phone('Cy', code2);
  await c.locator('[data-act="addRival"]').first().click(); await sleep(400); await c.locator('[data-act="addRival"]').first().click(); await sleep(400);
  await c.locator('[data-act="start"]').first().click(); await tv.waitForFunction(() => window.GC.session.host.state.phase === 'playing', null, { timeout: 15000 });
  await c.context().close(); await sleep(5000); await tv.reload();
  await tv.waitForFunction(() => window.GC && window.GC.session && window.GC.session.host && window.GC.session.host.state.phase === 'playing', null, { timeout: 15000 });
  const waits = await T((old) => { const s = window.GC.session.host.state; return s.code === old && !!s.lonely; }, code2);
  const shown = await tv.waitForFunction(() => { const q = document.querySelector('.qrsheet'); return q && !q.hidden && !!q.querySelector('svg') && /Not your game/.test(q.innerText); }, null, { timeout: 12000 }).then(() => true, () => false);
  ok('a game that comes back with none of its people there waits for them and shows its code by itself', waits && shown);
  await sleep(4000);
  ok('it is not set aside by a timer: the game is still there', await T((old) => { const s = window.GC.session.host.state; return s.code === old && s.phase === 'playing' && !s.closed; }, code2));
  const d = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage(); d.on('pageerror', (e) => errors.push('newcomer: ' + String(e).slice(0, 160)));
  await d.goto(`${SITE}#join-${code2}`); await d.waitForSelector('[data-act="closeTable"]', { timeout: 15000 });
  await d.locator('[data-act="closeTable"]').first().click(); await sleep(400); const asked = /Tap again/.test(await d.locator('[data-act="closeTable"]').first().innerText()); await d.locator('[data-act="closeTable"]').first().click();
  const cleared = await tv.waitForFunction((old) => { const el = document.querySelector('.tour-code strong'); return el && el.textContent.trim() !== old && window.GC.session.host.state.players.length === 0; }, code2, { timeout: 15000 }).then(() => true, () => false);
  ok('a phone that is not in that game can clear it for a fresh table (it asks once more first)', asked && cleared);

  // the same, but one of its people comes back: the game carries on and the way to clear it goes
  const code3 = (await tv.textContent('.tour-code strong')).trim(), eCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const e = await eCtx.newPage(); await e.goto(`${SITE}#join-${code3}`); await e.waitForSelector('#house-name', { timeout: 15000 }); await e.fill('#house-name', 'Eve'); await e.locator('form button[type="submit"]').first().click();
  await e.waitForFunction(() => /You are seated as/.test(document.body.innerText), null, { timeout: 15000 });
  await e.locator('[data-act="addRival"]').first().click(); await sleep(400); await e.locator('[data-act="addRival"]').first().click(); await sleep(400);
  await e.locator('[data-act="start"]').first().click(); await tv.waitForFunction(() => window.GC.session.host.state.phase === 'playing', null, { timeout: 15000 });
  await e.close(); await sleep(5000); await tv.reload();
  await tv.waitForFunction(() => window.GC && window.GC.session && window.GC.session.host && window.GC.session.host.state.lonely > 0, null, { timeout: 15000 });
  const e2 = await eCtx.newPage(); await e2.goto(`${SITE}#join-${code3}`);
  const back = await tv.waitForFunction(() => window.GC.session.host.state.lonely === 0, null, { timeout: 15000 }).then(() => true, () => false);
  await sleep(7000);
  ok('when one of its people comes back the game carries on, and the screen stops asking', back && await T((old) => { const s = window.GC.session.host.state, q = document.querySelector('.qrsheet'); return s.code === old && s.phase === 'playing' && !s.closed && (!q || q.hidden || !/Not your game/.test(q.innerText)); }, code3));
  ok('no script errors on the big screen or the phones', errors.length === 0, errors.join(' | '));
} catch (e) { ok('the check ran to the end', false, String(e && e.message || e).slice(0, 300)); }
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
await browser.close(); process.exit(fails ? 1 : 0);
