// The controller: every action a player takes happens here, so the big screen can stay a board.
// In pass-and-play the same view sits beside the board and switches between the houses on this device.
import { STOPS, RULES, REALMS, REALM_STOPS, JINGLES, SIGILS, SIGIL_NAMES, PLAYER_COLORS, COLOR_NAMES, GATES, GAME_NAME, HALF_N, SIDES, AWARDS, RULEBOOK, tableLine, sideOf, twinOf, stopKind, bandStyle, stopGlyph, LEVEL_NAMES, lengthBlurb, speedX, diceFor, COLOR_ORDER, jinglePlays, jingleNote, GOALS, OMENS, OMEN_WORD } from './data.js?v=fe77e36f';
import * as E from './engine.js?v=fe77e36f';
import { fxTime } from './host.js?v=fe77e36f';
import { icon, money, esc, die, lumen } from './icons.js?v=fe77e36f';
import { stopArt } from './art.js?v=fe77e36f';
import { howStrip } from './howto.js?v=fe77e36f';
import { eventCard, cardHtml, tradeList } from './cards.js?v=fe77e36f';
import { storyHtml, wireStory } from './story.js?v=fe77e36f';
import { resultFile } from './share.js?v=fe77e36f';
import { Sound } from './sound.js?v=fe77e36f';
import { confetti } from './alive.js?v=fe77e36f';
import { goalBoard, goalsWhen } from './goals.js?v=fe77e36f';
import { goalShort, PLAIN } from './data.js?v=fe77e36f';

const list = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');
// When a house's jingle plays, under each setting the table can choose.
const JWHEN = { every: 'plays when your turn starts', first: 'plays on your turns in the first round', off: 'jingles are off at this table for now' };

// Small choices a player makes for their own phone, kept on the phone.
const ONE_SHOT = ['build', 'practice', 'roll', 'buy', 'decline', 'endTurn', 'bid', 'pass', 'start', 'again', 'join', 'gate', 'stay', 'bail', 'lantern', 'trade', 'tradeAccept', 'tradeDecline', 'raise', 'bankrupt', 'claim', 'leave'];
const pref = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* no storage */ } };
// What a new player is told the first time each thing comes up. Shown once per house per game, and never with Tips off.
const COACH = {
  roll: 'Tap to roll, or hold to shake the dice and let go to throw.',
  buy: 'Claim it and every player who lands here pays you a toll. Or send it to auction, where any player may bid.',
  auction: 'The highest bid when the bar empties wins the stop.',
  build: 'You hold a whole realm, so its tolls are doubled. Build in Holdings to raise them again. A player with a building can’t win tonight’s goals.',
};

const TABS = [['play', 'Play', 'dice'], ['deeds', 'Holdings', 'deed'], ['trade', 'Trade', 'swap'], ['table', 'Table', 'table']];

// The rulebook as markup, used under How to play on the Table tab and in the lobby.
export const rulesHtml = () => RULEBOOK.map(sec => `<section class="rule"><h4>${esc(sec.title)}</h4><ul>${sec.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section>`).join('');
// The same rules for a phone: the eight pictures, then each section of the full text behind a tap.
export const rulesFolded = () => howStrip('grid') + '<h3>The full rules in words</h3>' + RULEBOOK.map(sec => `<details class="ruletext"><summary>${esc(sec.title)}</summary><div class="rule"><ul>${sec.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div></details>`).join('');
// A phone may only buzz once its owner has touched the page; asking earlier just fills the log with refusals.
const canBuzz = () => !!navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive);
// Which events earn a card on the phone of a house they touch.
const MINE = new Set(['buy', 'sold', 'toll', 'levy', 'card', 'mists', 'stuck', 'free', 'build', 'bankrupt', 'trade', 'gate', 'realm']);

export class Phone {
  // io: { local, code, me() -> pid|null, send(intent, asPid?) -> Promise<{ok, err}>, leave(), status() }
  constructor(root, io) {
    this.root = root; this.io = io; this.state = null; this.tab = 'play'; this.as = null; this.sheet = null;
    this.draft = null; this.lastFx = 0; this.busyUntil = 0; this.form = { name: '', sigil: null, color: null }; this.screen = ''; this.editing = false; this.coached = new Set(); this.motionOn = false;
    root.innerHTML = `<div class="pad"><div class="pad-body"></div><div class="need" hidden></div><nav class="tabs" hidden></nav><div class="sheet" hidden></div><div class="notice" hidden></div><div class="toasts"></div></div>`;
    this.$pad = root.querySelector('.pad'); try { this.bigText = localStorage.getItem('gc-phone-text') === 'large'; } catch (e) { this.bigText = false; }
    this.sizeText(); window.addEventListener('resize', this.onResize = () => this.sizeText());
    this.$body = root.querySelector('.pad-body'); this.$need = root.querySelector('.need'); this.$tabs = root.querySelector('.tabs'); this.$sheet = root.querySelector('.sheet'); this.$notice = root.querySelector('.notice'); this.$toasts = root.querySelector('.toasts'); this.notices = []; this.noticeSig = null;
    // While a finger is on the screen the page is not redrawn, or the button under it would be swapped out
    // mid-tap and the tap would do nothing. The redraw is held and done as soon as the finger lifts.
    const lift = (ms) => { clearTimeout(this.pressTimer); this.pressTimer = setTimeout(() => this.release(), ms); };
    root.addEventListener('pointerdown', () => { this.pressing = true; lift(1500); }, true);
    // Holding the roll button shakes the dice on the big screen; letting go throws them (the tap that follows rolls).
    const stopShake = (send) => { clearTimeout(this.holdTimer); if (this.holding) { this.holding = false; if (send) this.send({ k: this.holdKind, on: false }, this.holdAs); } const b = root.querySelector('[data-act="roll"].held, [data-act="warm"].held'); if (b) b.classList.remove('held'); };
    root.addEventListener('pointerdown', (e) => { const b = e.target && e.target.closest && e.target.closest('[data-act="roll"], [data-act="warm"]'); if (!b || b.disabled) return; const warm = b.dataset.act === 'warm'; clearTimeout(this.holdTimer); this.holdTimer = setTimeout(() => { const s = this.state, me = this.actor(); if (!s || s.phase !== (warm ? 'lobby' : 'playing') || !me) return; this.holdAs = me.id; this.holdKind = warm ? 'warm' : 'shake'; this.holding = true; b.classList.add('held'); this.send({ k: this.holdKind, on: true }, this.holdAs); }, 170); }, true);
    root.addEventListener('pointerup', () => stopShake(false), true); root.addEventListener('pointercancel', () => stopShake(true), true); root.addEventListener('pointerleave', () => stopShake(true), true);
    root.addEventListener('pointerup', () => lift(350), true); root.addEventListener('pointercancel', () => lift(0), true); // some phones send the click a moment after the finger lifts
    root.addEventListener('click', (e) => { clearTimeout(this.pressTimer); this.pressing = false; const out = this.click(e); if (this.renderHeld) this.release(); return out; });
    root.addEventListener('input', (e) => { if (e.target.id === 'house-name') this.form.name = e.target.value; });
    root.addEventListener('submit', (e) => { e.preventDefault(); this.join(); });
    this.clock = setInterval(() => this.tick(), 200);
    this.render();
  }
  release() { this.pressing = false; if (this.renderHeld) { this.renderHeld = false; this.render(); } }
  destroy() { clearInterval(this.clock); clearInterval(this.tumble); clearTimeout(this.diceWake); clearTimeout(this.rollBack); cancelAnimationFrame(this.cashRaf || 0); clearTimeout(this.wake); clearTimeout(this.pressTimer); clearTimeout(this.sureTimer); clearTimeout(this.lastTimer); if (this.onResize) window.removeEventListener('resize', this.onResize); if (this.onMotion) window.removeEventListener('devicemotion', this.onMotion); }

  // ---------- sound on the phone: only ever a jingle a player asks to hear ----------
  playJingle(id) {
    this.aloud();
    try {
      if (!this.ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ac = new AC(); }
      if (!this.snd) this.snd = new Sound(this.ac);
      if (this.ac.state !== 'running' && this.ac.resume) this.ac.resume();
      this.snd.jingle(id);
    } catch (e) { /* this phone stays quiet */ }
  }
  // An iPhone with its ring switch on silent mutes every sound a web page makes itself, so a jingle picked there was never
  // heard. While a jingle someone asked for plays, the phone is told this is playback: by the audio session where the
  // browser has one, and otherwise by a silent sound file playing alongside. Both end with the jingle.
  aloud() {
    try {
      const ses = navigator.audioSession; if (ses) ses.type = 'playback';
      if (!this.hush) {
        const n = 4000, b = new Uint8Array(44 + n), dv = new DataView(b.buffer), put = (at, text) => { for (let i = 0; i < text.length; i++) b[at + i] = text.charCodeAt(i); };
        put(0, 'RIFF'); dv.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
        dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); put(36, 'data'); dv.setUint32(40, n, true);
        for (let i = 44; i < b.length; i++) b[i] = 128; // half a second of silence
        let text = ''; for (let i = 0; i < b.length; i++) text += String.fromCharCode(b[i]);
        this.hush = new Audio('data:audio/wav;base64,' + btoa(text)); this.hush.loop = true; this.hush.setAttribute('playsinline', '');
      }
      const p = this.hush.play(); if (p && p.catch) p.catch(() => { /* the jingle still plays where the switch allows */ });
      clearTimeout(this.hushT);
      this.hushT = setTimeout(() => { try { this.hush.pause(); if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* nothing to undo */ } }, 5000);
    } catch (e) { /* the jingle still plays where the switch allows */ }
  }

  // ---------- text size ----------
  // Large text draws the whole pad a little bigger and lays it out in correspondingly less room, so every
  // screen grows together. On a phone too narrow to spare the room it grows as far as it can.
  sizeText() {
    const w = this.root.clientWidth || window.innerWidth || 390, z = this.bigText ? Math.max(1, Math.min(1.18, w / 318)) : 1;
    this.$pad.classList.toggle('large', z > 1.001); this.$pad.style.setProperty('--z', z.toFixed(3));
  }
  // The host phone's switches for the big screen, so nobody has to touch the screen itself.
  screenCtl() {
    if (!this.isCaptain() || this.io.local) return '';
    const sc = (this.state && this.state.screen) || {}, on = (k, dflt) => (typeof sc[k] === 'boolean' ? sc[k] : dflt);
    const two = (what, label, isOn, a, b) => `<div class="segs"><span>${label}</span><button class="seg ${isOn ? 'on' : ''}" data-act="screen" data-what="${what}" data-v="${a}">On</button><button class="seg ${isOn ? '' : 'on'}" data-act="screen" data-what="${what}" data-v="${b}">Off</button></div>`;
    const armed = this.sureClose && Date.now() - this.sureClose < 8000;
    return `<div class="screenctl"><h3>The big screen</h3><p class="hint">Your phone is the host: these change what the big screen shows, so nobody has to touch it. The join code is always in the corner of the big screen during a game; this shows it large for a minute.</p>
      ${two('big', 'Larger text', on('big', true), '1', '0')}
      ${two('calm', 'Calm (fewer effects)', on('calm', false), '1', '0')}
      <button class="btn ghost" data-act="screen" data-what="qr" data-v="${sc.qr ? '0' : '1'}">${sc.qr ? 'Hide the large join code on the big screen' : 'Show the join code large on the big screen'}</button>
      <button class="btn ${armed ? 'danger' : 'link'}" data-act="closeTable">${armed ? 'Tap again: this table closes for everyone' : 'Close this table and open a new one'}</button></div>`;
  }
  // Sound comes from the big screen, and every seated phone has its two switches: the background music, and everything
  // else (dice, coins, jingles). Either can be off without the other.
  soundCtl() {
    if (this.io.local || !this.state) return '';
    const sc = this.state.screen || {}, hush = sc.mute === true, music = !hush && sc.music !== false, fx = !hush && sc.fx !== false;
    const two = (what, label, isOn) => `<div class="segs"><span>${label}</span><button class="seg ${isOn ? 'on' : ''}" data-act="sound" data-what="${what}" data-v="1">On</button><button class="seg ${isOn ? '' : 'on'}" data-act="sound" data-what="${what}" data-v="0">Off</button></div>`;
    return `<div class="soundctl"><h3>Sound on the big screen</h3>${two('music', 'Background music', music)}${two('fx', 'Sound effects', fx)}</div>`;
  }
  // For everyone but the host: a way to take the table over if the host phone has gone.
  hostTakeCtl() {
    const s = this.state; if (!s || this.io.local || this.isCaptain() || !this.actor()) return '';
    const armed = this.sureHost && Date.now() - this.sureHost < 8000, name = (E.getP(s, s.captain) || {}).name;
    return `<button class="btn ${armed ? 'danger' : 'link'} hosttake" data-act="hostTake">${armed ? 'Tap again to make your phone the host' : name ? `${esc(name)}’s phone gone? Take over as host` : 'Make my phone the host'}</button>`;
  }
  textCtl() { return `<div class="textctl"><span>Text on this phone</span><button class="seg ${this.bigText ? '' : 'on'}" data-act="text" data-v="standard">Standard</button><button class="seg ${this.bigText ? 'on' : ''}" data-act="text" data-v="large">Large</button></div>`; }

  // ---------- nothing happens to a house silently ----------
  // Money that reaches or leaves this house when it was not the one acting gets a line on any tab, once the
  // big screen has shown the move. The start of the game and the final round get a popup of their own.
  // `still` is asked just before the line goes up: a note that is no longer true by then is dropped.
  later(text, kind, still) { const wait = Math.max(0, this.busyUntil - Date.now()); setTimeout(() => { if (!still || still()) this.toast(text, kind, 4600); }, wait + 60); }
  noteMine(f, state) {
    if (this.io.local) return; // on one shared screen the big screen's own cards say all of this
    const me = this.io.me(), mine = E.getP(state, me); if (!mine) return;
    const name = (id) => (E.getP(state, id) || { name: 'the bank' }).name;
    if (f.k === 'turn' && f.p !== me && !mine.bot && !mine.out && state.players.filter(p => !p.out).length > 2 && (E.upNext(state, f.p, 1)[0] || {}).id === me) this.later(`You are up next, after ${name(f.p)}.`, 'info', () => this.state && this.state.phase === 'playing' && this.state.turn && this.state.turn.p === f.p);
    if (f.k === 'goalsopen' && f.awards) {
      const won = f.awards.filter(a => a.p === me);
      if (won.length) this.later(`${won.length} goal${won.length === 1 ? '' : 's'} paid · +${won.reduce((n, a) => n + a.amt, 0)}`, 'good');
    }
    if (f.k === 'pay' && f.to === me) {
      const from = E.getP(state, f.from);
      this.later(f.why === 'toll' && from ? `+${f.amt} · ${from.name} pays your toll at ${STOPS[from.pos].name}` : f.why === 'ruin' ? `+${f.amt} · all that ${name(f.from)} could pay you` : `+${f.amt} from ${name(f.from)}`, 'good');
    } else if (f.k === 'pay' && f.from === me && f.to !== 'bank' && state.turn && state.turn.p !== me) {
      this.later(`−${f.amt} to ${name(f.to)}${f.why === 'card' ? ', by their card' : ''}`, 'bad');
    } else if (f.k === 'sold' && f.p !== me && this.bidOn === f.stop) {
      this.later(`${STOPS[f.stop].name} goes to ${name(f.p)} for ${f.amt}`, 'info');
    } else if ((f.k === 'lastcall' || (f.k === 'turn' && f.last)) && !this.finalShown) {
      this.finalShown = true; this.notices.push({ k: 'final', f, me });
    } else if (f.k === 'goal' && GOALS[f.g]) {
      const gg = (state.goals || []).find(x => x.id === f.g), what = gg ? goalShort(gg) : GOALS[f.g].name; // the goal in plain words, as everywhere else
      this.later(f.p === me ? `+${f.amt} · Goal reached: ${what}` : `${name(f.p)} reached a goal: ${what}`, f.p === me ? 'good' : 'info');
    } else if (f.k === 'goalsopen') {
      // The start card no longer lists the goals, so this is where a phone is told them: once, when they begin to pay.
      if (!mine.bot && !mine.out) this.notices.push({ k: 'goals', f, me });
    } else if (f.k === 'cardfx') {
      if (f.kind === 'none') { if (f.p === me) this.later(f.why === 'self' ? 'You are the richest player right now, so the card does nothing for you.' : 'No single player is richest right now, so the card does nothing.', 'info'); }
      else if (f.kind === 'cap') this.later(f.to === me ? `Toll ceiling: you were richest when the card was turned. Your stops charge ${f.max} at most until the end of round ${f.until}.` : `Toll ceiling: ${name(f.to)} was richest when the card was turned. Its stops charge ${f.max} at most until the end of round ${f.until}.`, f.to === me ? 'bad' : 'info');
      else if (f.p === me) this.later(`Free passage: ${f.count} landing${f.count === 1 ? '' : 's'} on the stops of ${name(f.to)}, richest right now. Yours to keep.`, 'good');
      else if (f.to === me) this.later(`You were richest when ${name(f.p)} turned a card: ${name(f.p)} has ${f.count} free landing${f.count === 1 ? '' : 's'} on your stops.`, 'info');
    } else if (f.k === 'land' && f.kind === 'passage' && (f.p === me || f.to === me)) {
      this.later(f.p === me ? `Free passage at ${STOPS[f.stop].name}: you pay nothing. ${f.left ? `${f.left} left with ${name(f.to)}` : 'That was your last one there'}.` : `${name(f.p)} used free passage at ${STOPS[f.stop].name}. ${f.left ? `${f.left} left` : 'None left'}.`, f.p === me ? 'good' : 'info');
    } else if (f.k === 'cash' && f.why === 'omen' && f.p === me && OMENS[f.o]) {
      this.later(`+${f.amt} · ${OMENS[f.o].name}`, 'good');
    } else if (f.k === 'realm' && f.p !== me && REALMS[f.realm]) {
      this.later(`${name(f.p)} now holds all of ${REALMS[f.realm].name}. Tolls there are doubled.`, 'info');
    } else if (f.k === 'playon') {
      this.finalShown = false; this.later('The last round is called off. Play on.', 'info');
    } else if (f.k === 'open') {
      this.finalShown = false; this.plainSeen = {}; this.notices.push({ k: 'open', f, me });
    }
  }
  // Things that show up as a change between two states and not as an event.
  noteChange(prev, state) {
    if (this.io.local || state.phase !== 'playing') return;
    const id = this.io.me(), was = E.getP(prev, id), now = E.getP(state, id); if (!was || !now) return;
    if (prev.phase === 'playing' && !was.bot && now.bot) this.toast('A bot is now playing for you.', 'info', 4600);
    if (prev.phase === 'playing' && was.bot && !now.bot) this.toast('You are back in control.', 'good');
    // outbid: this house held the high bid a moment ago and no longer does
    if (prev.auction && state.auction && prev.auction.stop === state.auction.stop && prev.auction.high === id && state.auction.high !== id) { this.outbid = state.auction.stop; this.cue(); }
    if (!state.auction || state.auction.high === id) this.outbid = null;
    // the turn clock ran out and the steward moved for this house
    const seen = this.lastLog || 0; let top = seen;
    for (const l of state.log) { if (l.n <= seen) continue; top = Math.max(top, l.n); if (seen && l.kind === 'late' && l.p === id) this.later('Time ran out, so your steward made that move.', 'info'); }
    this.lastLog = top;
  }
  // What the table is waiting on this house for, in a few words. Shown on every tab except Play, which already says it.
  needOf(me) {
    const s = this.state; if (!me || s.phase !== 'playing' || me.out) return null;
    if (s.paused) return { text: 'The game is paused', go: 'Resume', tone: 'bad' };
    if (me.bot && !this.io.local) return { text: 'A bot is playing for you', go: 'Take over', tone: 'info' };
    if (E.hasDebt(s, me.id)) return { text: `You owe ${E.totalDebt(s, me.id)}`, go: 'Settle it', tone: 'bad' };
    if (Date.now() < this.busyUntil) return null;
    if (s.auction) { const a = s.auction; return E.bidStatus(s, me.id) !== 'ready' ? null : this.bidding(a, me.id) ? { text: `Auction: ${STOPS[a.stop].name}`, go: 'Bid', tone: 'turn' } : { text: `Auction: ${STOPS[a.stop].name}`, go: 'Join', tone: 'info', quiet: true }; }
    if (s.turn.p !== me.id) return null;
    const st = s.turn.stage;
    if (st === 'done' && !E.canImprove(s, me.id) && !s.trades.some(x => x.to === me.id)) return null; // ends by itself
    return { text: st === 'card' ? 'Your turn: turn your card over' : st === 'roll' ? (me.inMists ? 'Your turn: find your way out of the Mist' : 'Your turn to roll') : st === 'buy' ? `Your turn: ${STOPS[s.turn.offer].name} is unclaimed` : st === 'gate' ? 'Your turn: step through a Waygate?' : 'Your turn: end it when you are ready', go: 'Play', tone: 'turn' };
  }

  // ---------- trade popups ----------
  // An offer and its answer pop up on the phone of each house involved, whatever tab it is on, and stay
  // until tapped. Nobody has to notice a line in the chronicle to learn that a trade went through.
  myIds() { return this.io.local ? this.localSeats().filter(p => !p.bot && !p.out).map(p => p.id) : [this.io.me()]; }
  noteTrade(f) {
    const mine = this.myIds(), has = (id) => mine.includes(id);
    let me = null;
    if (f.k === 'offer') me = has(f.b) ? f.b : null;
    else if (f.k === 'trade') me = has(f.a) ? f.a : has(f.b) ? f.b : null;
    else if (f.why === 'withdrawn') me = has(f.b) ? f.b : null;
    else me = has(f.a) ? f.a : f.why === 'broken' && has(f.b) ? f.b : null;
    if (!me) return;
    this.notices.push({ k: f.k === 'offer' ? 'offer' : f.k === 'trade' ? 'done' : f.why, f, me });
    try { if (canBuzz()) navigator.vibrate(f.k === 'trade' ? [40, 60, 40] : 60); } catch (e) { /* no buzz on this phone */ }
  }
  renderNotice() {
    const el = this.$notice, s = this.state; if (!el) return;
    // an offer's popup goes once that offer has been answered, withdrawn or replaced; all go when the game is not being played
    this.notices = s && s.phase === 'playing' ? this.notices.filter(n => n.k !== 'offer' || s.trades.some(t => t.id === n.f.id)) : [];
    // A live auction is on a clock and no trade can be answered during one, so a popup waits until the lot is sold.
    const n = s && !s.auction ? this.notices[0] : null;
    if (!n) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; } this.noticeSig = null; return; }
    const sig = String(n.f.n); if (sig === this.noticeSig) return; this.noticeSig = sig;
    if (n.k === 'open' || n.k === 'final' || n.k === 'goals') { el.innerHTML = this.tableNotice(n); el.hidden = false; return; }
    const A = E.getP(s, n.f.a) || { name: 'A player', color: '#ccc', sigil: 'coin' }, B = E.getP(s, n.f.b) || { name: 'a player', color: '#ccc', sigil: 'coin' };
    const iAmA = n.me === n.f.a, meP = iAmA ? A : B, other = iAmA ? B : A;
    const tok = (p) => `<span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span>`;
    const pair = `<div class="notice-who">${tok(A)}${icon('swap', 22)}${tok(B)}</div>`;
    const rows = (gave, got) => `<dl class="notice-list"><div><dt>You gave</dt><dd>${esc(tradeList(gave))}</dd></div><div><dt>You got</dt><dd>${esc(tradeList(got))}</dd></div></dl>`;
    const forWho = this.io.local && this.myIds().length > 1 ? `<p class="notice-for">For ${esc(meP.name)}</p>` : '';
    let tone = 'good', label = '', title = '', body = '', actions = '<button class="btn primary big" data-act="noticeOk">OK</button>';
    if (n.k === 'done') {
      label = 'Trade agreed'; title = iAmA ? `${other.name} said yes` : `Trade done with ${other.name}`;
      body = rows(iAmA ? n.f.give : n.f.want, iAmA ? n.f.want : n.f.give);
    } else if (n.k === 'declined') {
      tone = 'bad'; label = 'No deal'; title = `${B.name} said no`; body = '<p>Your offer was turned down. Nothing changed hands.</p>';
      actions = `<button class="btn primary big" data-act="noticeOk">OK</button><button class="btn ghost big" data-act="noticeAgain" data-id="${esc(B.id)}" data-as="${esc(n.me)}">Make another offer</button>`;
    } else if (n.k === 'withdrawn') {
      tone = 'bad'; label = 'Offer withdrawn'; title = `${A.name} took the offer back`; body = '<p>Nothing changed hands.</p>';
    } else if (n.k === 'broken') {
      tone = 'bad'; label = 'No deal'; title = 'The trade fell through'; body = `<p>${esc(n.f.note || 'It no longer works.')} Nothing changed hands.</p>`;
    } else {
      const tr = s.trades.find(t => t.id === n.f.id);
      tone = 'offer'; label = 'Trade offer'; title = `${A.name} offers a trade`;
      body = `<dl class="notice-list"><div><dt>You get</dt><dd>${esc(tradeList(tr.give))}</dd></div><div><dt>You give</dt><dd>${esc(tradeList(tr.want))}</dd></div></dl>${E.getP(s, n.me) ? this.tradeEffects(E.getP(s, n.me), A, tr.give, tr.want) : ''}`;
      actions = `<div class="row"><button class="btn primary" data-act="tAccept" data-id="${tr.id}" data-as="${esc(n.me)}">Accept</button><button class="btn ghost" data-act="tDecline" data-id="${tr.id}" data-as="${esc(n.me)}">Turn down</button></div><button class="btn link" data-act="noticeOk">Decide later</button>`;
    }
    el.innerHTML = `<div class="notice-back"></div><div class="notice-card tone-${tone}" role="alertdialog" aria-modal="true" aria-labelledby="notice-title"><span class="notice-label">${label}</span>${pair}${forWho}<h2 id="notice-title">${esc(title)}</h2>${body}<div class="notice-actions">${actions}</div></div>`;
    el.hidden = false;
  }

  // The two popups that are about the whole table: how this house starts, and that the last round has begun.
  tableNotice(n) {
    const s = this.state, me = E.getP(s, n.me) || {}, wrap = (tone, label, title, body) => `<div class="notice-back"></div><div class="notice-card tone-${tone}" role="alertdialog" aria-modal="true" aria-labelledby="notice-title"><span class="notice-label">${label}</span><h2 id="notice-title">${esc(title)}</h2>${body}<div class="notice-actions"><button class="btn primary big" data-act="noticeOk">OK</button></div></div>`;
    if (n.k === 'goals') {
      const o = OMENS[s.omen];
      return wrap('good', 'Goals', 'The goals are open', `<p>Three ways to earn extra coins. The first player to do one takes the prize; later players take half.</p><div class="notice-night"><ul>${(s.goals || []).filter(g => GOALS[g.id]).map(g => `<li>${esc(goalShort(g))}</li>`).join('')}</ul>${o ? `<p><b>Tonight’s rule change:</b> ${esc(o.text)}</p>` : ''}</div><p class="muted">They stay on your Play screen, under Goals.</p>`);
    }
    if (n.k === 'final') return wrap('bad', 'Final round', 'This is the last round', `<p>When every player has had their turn, the richest player wins. Stops and buildings count as well as coins.</p><p class="muted">You are worth ${money(E.netWorth(s, me.id))} now.</p>`);
    const dealt = (n.f.dealt && n.f.dealt[n.me]) || [], order = s.players.filter(p => !p.out), at = order.findIndex(p => p.id === n.me);
    const nth = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][at] || 'later';
    const stops = dealt.length ? `<dl class="notice-list"><div><dt>Your ${dealt.length} stops to start with</dt><dd>${dealt.map(id => `<span class="nstop" style="${bandStyle(STOPS[id])}">${esc(STOPS[id].name)}</span>`).join('')}</dd></div></dl>` : '';
    return wrap('good', s.length === 'sprint' ? 'Sprint game' : s.length === 'saga' ? 'Saga game' : 'Standard game', `You start with ${Number(n.f.cash).toLocaleString('en-US')} coins`, `${stops}<p>${diceFor(s.length) === 3 ? 'A Sprint: you roll three dice every turn. ' : ''}${at === 0 ? 'You roll first.' : `You roll ${nth}, after ${esc(order[at - 1].name)}.`} ${s.maxRounds ? `The richest player after ${s.maxRounds} rounds wins.` : 'The game ends when the first player is ruined, and the richest player wins.'}</p><p class="muted">Roll, buy stops and collect tolls.</p>`);
  }

  // ---------- tips for new players ----------
  tipsOn() { return pref('gc-tips') !== 'off'; }
  coach(me, kind) {
    if (!me || !this.tipsOn() || this.coached.has(me.id + ':' + kind)) return '';
    return `<div class="coach"><span>${esc(COACH[kind])}</span><button type="button" data-act="coachOk" data-kind="${kind}" data-as="${esc(me.id)}">Got it</button></div>`;
  }
  learned(pid, kind) { if (pid) this.coached.add(pid + ':' + kind); }

  // ---------- shake to roll ----------
  // Off until the player turns it on. Phones only report motion to a page after a tap, and an iPhone asks
  // its owner first, so the switch does the asking and any later tap re-arms it after a reload.
  shakeOn() { return pref('gc-shake') === 'on'; }
  async enableMotion(fromSwitch) {
    if (this.motionOn) return true;
    const DM = window.DeviceMotionEvent;
    if (!DM) { if (fromSwitch) this.toast('This device does not report motion to web pages. Tapping still rolls.'); return false; }
    try {
      if (typeof DM.requestPermission === 'function') { const r = await DM.requestPermission(); if (r !== 'granted') { if (fromSwitch) this.toast('Motion access was not allowed, so a shake will not roll. Tapping still does.'); return false; } }
    } catch (e) { return false; }
    this.onMotion = (e) => this.motion(e); window.addEventListener('devicemotion', this.onMotion); this.motionOn = true; return true;
  }
  // Two sharp jolts within a moment of each other count as a shake; one bump of the table does not.
  motion(e) {
    const a = e.acceleration, g = e.accelerationIncludingGravity; let force;
    if (a && a.x != null) force = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    else if (g && g.x != null) force = Math.abs(Math.hypot(g.x || 0, g.y || 0, g.z || 0) - 9.81);
    else return;
    if (force < 13) return;
    const now = Date.now(), since = now - (this.lastJolt || 0); this.lastJolt = now;
    if (since > 60 && since < 700) this.shaken();
  }
  shaken() {
    const now = Date.now(), s = this.state, me = this.actor();
    if (!this.shakeOn() || now - (this.lastShake || 0) < 1800 || !s || !me) return;
    if (s.phase !== 'playing' || s.paused || s.auction || !s.turn || s.turn.p !== me.id || s.turn.stage !== 'roll' || E.hasDebt(s, me.id) || now < this.busyUntil) return;
    this.lastShake = now; try { if (canBuzz()) navigator.vibrate(40); } catch (e) { /* ignore */ }
    this.learned(me.id, 'roll'); this.rolled(); this.send({ k: 'roll' }, me.id).then((res) => { if (res && !res.ok && !res.dup) { this.rollTap = 0; this.tumbling(false); this.render(); } });
  }
  // The dice are in the air from the moment of the tap. If the table never answers, the roll button comes back.
  rolled() { this.rollTap = Date.now(); clearTimeout(this.rollBack); this.rollBack = setTimeout(() => { if (this.rollTap) { this.rollTap = 0; this.tumbling(false); this.render(); } }, 2600); this.render(); }
  // While dice are tumbling on this phone their faces keep changing.
  tumbling(on) {
    if (!on) { clearInterval(this.tumble); this.tumble = null; return; }
    if (this.tumble) return;
    this.tumble = setInterval(() => { const el = this.root.querySelector('.card.moving .dice.rolling .faces'); if (!el) { clearInterval(this.tumble); this.tumble = null; return; } el.innerHTML = Array.from(el.children, () => die(1 + Math.floor(Math.random() * 6))).join(''); }, 95);
  }

  // A short buzz and chime when it is your move. Silent where the phone does not allow it.
  cue() {
    try { if (canBuzz()) navigator.vibrate([60, 40, 60]); } catch (e) { /* ignore */ }
    try {
      const ac = this.ac; if (!ac || ac.state !== 'running') return;
      const t0 = ac.currentTime;
      for (const [f, at] of [[660, 0], [990, 0.11]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(0.09, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.22); o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + 0.25); }
    } catch (e) { /* ignore */ }
  }
  toast(text, kind = 'bad', ms = 3200) {
    const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = text;
    this.$toasts.appendChild(el); setTimeout(() => el.remove(), ms);
    while (this.$toasts.children.length > 3) this.$toasts.firstElementChild.remove(); // the newest three; older ones are in the log
  }
  async send(intent, as) {
    // A double tap must not act twice: the same one-shot move sent again within a second is dropped quietly.
    if (ONE_SHOT.includes(intent.k)) {
      const key = JSON.stringify(intent) + '|' + (as || ''), now = Date.now();
      if (this.lastSent && this.lastSent.key === key && now - this.lastSent.at < 1000) return { ok: false, dup: true };
      this.lastSent = { key, at: now };
    }
    const res = await this.io.send(intent, as);
    // A turn that ended by itself just as its player tapped End is not an error worth showing.
    if (res && !res.ok && res.err && intent.k !== 'endTurn') this.toast(res.err);
    return res;
  }

  // ---------- who am I ----------
  localSeats() { return this.state ? this.state.players.filter(p => String(p.id).startsWith('local-')) : []; }
  actor() {
    const s = this.state; if (!s) return null;
    if (!this.io.local) return E.getP(s, this.io.me());
    const seats = this.localSeats().filter(p => !p.bot && !p.out);
    return seats.find(p => p.id === this.as) || seats[0] || null;
  }
  isCaptain() { return this.io.local || (this.state && this.state.captain === this.io.me()); }
  capId() { return this.io.local ? '#host' : undefined; }

  setState(state) {
    const prev = this.state; this.state = state;
    const timed = Number.isFinite(state.hostTime) && Number.isFinite(state.readyAt);
    const fromHost = timed ? Math.max(0, state.readyAt - state.hostTime) : 0;
    this.skew = timed ? state.hostTime - Date.now() : 0;
    if (state.phase !== 'playing') this.busyUntil = 0;
    else if (timed && (!prev || !state.fx.some(f => f.n > this.lastFx))) {
      this.busyUntil = Date.now() + fromHost;
      clearTimeout(this.wake);
      if (fromHost) this.wake = setTimeout(() => this.render(), fromHost + 30);
    }
    if (!prev || state.phase !== prev.phase) {
      this.sheet = null; this.renderSheet(); this.tab = 'play'; this.draft = null;
      if (state.phase === 'lobby') this.pins = {};
    }
    const fresh = state.fx.filter(f => f.n > this.lastFx);
    if (fresh.length) {
      this.lastFx = fresh[fresh.length - 1].n;
      if (prev && state.phase === 'playing') {
        const x = speedX(state), t = fresh.reduce((a, f) => a + fxTime(f, x), 0);
        // The dice are shown here only once they have come to rest on the big screen, so no phone gives the roll away early.
        { const from = Math.max(Date.now(), this.busyUntil); let acc = 0; for (const f of fresh) { if (f.k === 'dice') { this.diceAt = from + acc + fxTime(f, x) * 0.6; this.diceFor = f.n; this.rollTap = 0; clearTimeout(this.diceWake); this.diceWake = setTimeout(() => { this.tumbling(false); const me = this.actor(); if (me && f.p === me.id) { try { if (canBuzz()) navigator.vibrate(35); } catch (e) { /* no buzz on this phone */ } } this.render(); }, Math.max(0, this.diceAt - Date.now()) + 20); } acc += fxTime(f, x); } }
        if (t) { this.busyUntil = timed ? Date.now() + fromHost : Math.max(Date.now(), this.busyUntil) + t; if (fresh.some(f => f.k === 'dice')) this.diceUntil = this.busyUntil; clearTimeout(this.wake); this.wake = setTimeout(() => this.render(), this.busyUntil - Date.now() + 30); }
        // The last thing that happened to each house on this device, kept to show as a card once the big screen has played it.
        this.events = this.events || {};
        for (const f of fresh) {
          const who = f.k === 'trade' ? [f.a, f.b] : f.k === 'toll' ? [f.p, f.to] : f.k === 'cash' ? (f.why === 'stipend' ? [f.p] : []) : MINE.has(f.k) ? [f.p] : [];
          for (const id of who) if (id) this.events[id] = f;
          if (f.k === 'turn') delete this.events[f.p];
          if (f.k === 'offer' || f.k === 'trade' || f.k === 'notrade') this.noteTrade(f);
          else this.noteMine(f, state);
        }
      }
    }
    if (this.io.local && state.phase === 'playing') {
      const waiting = E.waitingOn(state), seats = this.localSeats().filter(p => !p.bot && !p.out);
      if (!seats.some(p => p.id === this.as) || (!waiting.includes(this.as) && seats.some(p => waiting.includes(p.id)))) {
        const next = seats.find(p => waiting.includes(p.id)) || seats[0];
        if (next && next.id !== this.as) { this.as = next.id; this.draft = null; }
      }
    }
    if (prev) this.noteChange(prev, state);
    if (this.draft && (!E.getP(state, this.draft.to) || E.getP(state, this.draft.to).out)) this.draft = null;
    if (!this.io.local && state.phase === 'playing') {
      const mine = !state.auction && E.waitingOn(state).includes(this.io.me()); // an auction asks nothing of a house that has not joined it
      const key = mine ? (state.auction ? 'a' + state.auction.stop : 't' + state.turn.p + state.turn.rolls + state.round) : '';
      if (mine && key !== this.cued) this.cue(); this.cued = key;
    }
    this.render();
  }

  tick() {
    const s = this.state; if (!s) return;
    // The turn clock: say so when this player's steward is about to move for them.
    const notes = this.root.querySelectorAll('.due');
    if (notes.length) {
      const me = this.actor(), waited = s.phase === 'playing' && !s.paused && s.due && me && !s.auction && E.waitingOn(s).includes(me.id) && Date.now() >= this.busyUntil;
      const left = waited ? Math.ceil((s.due - Date.now() - (this.skew || 0)) / 1000) : null;
      const text = left != null && left <= 20 ? (left > 0 ? `Your steward makes this move in ${left} s` : 'Your steward is making this move') : '';
      notes.forEach((el) => { if (el.textContent !== text) { el.textContent = text; el.hidden = !text; } });
      if (text && left <= 15 && this.dueCued !== s.due && !this.io.local) { this.dueCued = s.due; this.cue(); }
    }
    if (!s.auction || s.paused) return;
    const left = Math.max(0, s.auction.ends - Date.now() - (this.skew || 0)), full = s.auction.high ? RULES.auctionBidMs : RULES.auctionOpenMs;
    this.root.querySelectorAll('.auction-time').forEach(el => { el.textContent = left ? Math.ceil(left / 1000) + 's' : 'Closing'; });
    if (!left) this.root.querySelectorAll('.auction [data-act="bid"],.auction [data-act="pass"],.auction [data-act="bidJoin"]').forEach(b => { b.disabled = true; });
    this.root.querySelectorAll('.clock i').forEach(bar => { bar.style.width = Math.min(100, left / full * 100) + '%'; bar.parentElement.classList.toggle('late', left < 3000); });
  }

  // ---------- events ----------
  join() {
    const name = (this.root.querySelector('#house-name') || {}).value || this.form.name;
    if (!E.cleanName(name)) return this.toast('Enter your name.');
    if (this.editing) { // a seated player changing their own name, sigil or colour in the lobby
      const { sigil, color, jingle } = this.picks(this.io.me());
      return this.send({ k: 'profile', name, sigil, color, jingle }).then((r) => { if (r && r.ok) { this.editing = false; this.form = { name: '', sigil: null, color: null }; this.screen = ''; this.render(); } });
    }
    const { sigil, color, jingle } = this.picks(null);
    const id = this.io.local ? 'local-' + Date.now().toString(36) + Math.floor(Math.random() * 99) : undefined;
    this.send({ k: 'join', name, sigil, color, jingle }, id).then((r) => { if (r && r.ok) { this.form = { name: '', sigil: null, color: null }; this.screen = ''; this.render(); } });
  }

  click(e) {
    if (!this.ac && !this.io.local) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ac = new AC(); } catch (err) { /* no audio */ } }
    if (this.shakeOn() && !this.motionOn) this.enableMotion(false);
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act, d = b.dataset, me = this.actor(), s = this.state;
    // The second tap of a double tap lands a moment after a move was made, on whatever has been drawn under the finger
    // since (a roll button gives way to the card beneath it). That tap is not a choice, so it does nothing.
    // Only a finger or pointer landing in about the same place counts as that: a quick, deliberate tap elsewhere (a tab,
    // another button) goes through, and so does a press from a keyboard or a remote, which has no place at all.
    const g = this.tapGuard, x = e.clientX || 0, y = e.clientY || 0, placed = x !== 0 || y !== 0;
    if (g && placed && Date.now() < g.until && Math.abs(x - g.x) < 90 && Math.abs(y - g.y) < 90) return undefined;
    this.tapGuard = ONE_SHOT.includes(a) && placed ? { until: Date.now() + 450, x, y } : null;
    const mine = me ? me.id : undefined;
    const lesson = { roll: 'roll', buy: 'buy', decline: 'buy', bid: 'auction', pass: 'auction', build: 'build' }[a]; if (lesson) this.learned(d.as || mine, lesson);
    switch (a) {
      case 'coachOk': this.learned(d.as || mine, d.kind); return this.render();
      case 'tips': setPref('gc-tips', d.v === 'off' ? 'off' : 'on'); return this.render();
      case 'shake': setPref('gc-shake', d.v === 'on' ? 'on' : 'off'); if (d.v === 'on') this.enableMotion(true).then((ok) => { if (!ok) { setPref('gc-shake', 'off'); this.render(); } }); return this.render();
      case 'tab': this.tab = d.tab; this.sheet = null; return this.render();
      case 'as': this.as = d.id; this.draft = null; this.sureAt = 0; return this.render();
      case 'lookMore': this.form.custom = true; this.form.name = (this.root.querySelector('#house-name') || {}).value || this.form.name; this.screen = ''; return this.render();
      case 'sigil': this.form.sigil = d.sigil; this.form.name = (this.root.querySelector('#house-name') || {}).value || this.form.name; this.screen = ''; return this.render();
      case 'color': this.form.color = d.color; this.form.name = (this.root.querySelector('#house-name') || {}).value || this.form.name; this.screen = ''; return this.render();
      case 'edit': this.editing = true; this.form = { name: me ? me.name : '', sigil: me ? me.sigil : null, color: me ? me.color : null, jingle: me ? me.jingle : null }; this.screen = ''; return this.render();
      case 'editDone': this.editing = false; this.form = { name: '', sigil: null, color: null }; this.screen = ''; return this.render();
      case 'rulesOpen': this.sheet = { rules: true }; return this.renderSheet();
      case 'join': return this.join();
      case 'claim': return this.send({ k: 'claim', id: d.id });
      case 'lastRound': {
        if (d.on === '0') { this.sureLast = 0; return this.send({ k: 'lastRound', on: false }, this.capId()); }
        if (!(this.sureLast && Date.now() - this.sureLast < 8000)) { this.sureLast = Date.now(); clearTimeout(this.lastTimer); this.lastTimer = setTimeout(() => { this.sureLast = 0; this.render(); }, 8100); return this.render(); }
        if (Date.now() - this.sureLast < 700) return undefined; // a double tap is one tap
        this.sureLast = 0; return this.send({ k: 'lastRound' }, this.capId());
      }
      case 'leave': return this.io.leave();
      case 'leaveSeat': return this.send({ k: 'leave' }, d.id || mine);
      case 'preset': return this.send({ k: 'preset', v: d.v }, this.capId());
      case 'practice': if (s.phase === 'lobby') { this.sheet = { practice: d.step }; return this.renderSheet(); } return;
      case 'pinGoal': {
        const pins = this.pins || (this.pins = {});
        pins[mine] = pins[mine] === d.goal ? '' : d.goal;
        return this.render();
      }
      case 'length': return this.send({ k: 'length', v: d.v }, this.capId());
      case 'pace': return this.send({ k: 'pace', v: d.v }, this.capId());
      // The host phone runs the big screen: larger text, Calm, sound, and showing the join code again.
      case 'screen': return this.send({ k: 'screen', what: d.what, v: d.v === '1' }, this.capId());
      // The music and the sound effects on the big screen: any seated phone may switch them.
      case 'sound': return this.send({ k: 'screen', what: d.what, v: d.v === '1' }, this.capId());
      case 'hostTake': {
        if (!this.sureHost || Date.now() - this.sureHost > 8000) { this.sureHost = Date.now(); setTimeout(() => this.render(), 8100); this.screen = ''; return this.render(); }
        this.sureHost = 0; return this.send({ k: 'hostTake' }, mine);
      }
      case 'closeTable': {
        if (!this.sureClose || Date.now() - this.sureClose > 8000) { this.sureClose = Date.now(); setTimeout(() => this.render(), 8100); this.screen = ''; return this.render(); }
        this.sureClose = 0; return this.send({ k: 'closeTable' }, this.capId());
      }
      case 'order': return this.send({ k: 'order', v: d.v }, this.capId());
      case 'jingles': return this.send({ k: 'jingles', v: d.v }, this.capId());
      case 'jingle': { // step to the next or previous jingle that no other house has taken, and play it
        const { jingle, freeJ } = this.picks(this.editing ? this.io.me() : null), i = Math.max(0, freeJ.findIndex(j => j.id === jingle)), nx = freeJ[(i + Number(d.d) + freeJ.length) % freeJ.length];
        this.form.jingle = nx.id; this.form.name = (this.root.querySelector('#house-name') || {}).value || this.form.name; this.playJingle(nx.id); this.screen = ''; return this.render();
      }
      case 'jingleplay': return this.playJingle(d.id);
      case 'flip': return this.send({ k: 'flip' }, mine);
      case 'warm': return this.send({ k: 'warm', throw: true }, mine);
      case 'reveal': return this.send({ k: 'reveal' }, this.capId() || mine);
      case 'text': this.bigText = d.v === 'large'; try { localStorage.setItem('gc-phone-text', this.bigText ? 'large' : 'standard'); } catch (e) { /* no storage */ } this.sizeText(); this.screen = ''; return this.render();
      case 'share': return this.shareResult();
      case 'addRival': return this.send({ k: 'addRival' }, this.capId());
      case 'removeRival': return this.send({ k: 'removeRival', id: d.id }, this.capId());
      case 'start': return this.send({ k: 'start' }, this.capId());
      case 'again': return this.send({ k: 'again' }, this.capId());
      case 'auto': return this.send({ k: 'auto', id: d.id, on: d.on === '1' }, this.capId() || mine);
      case 'roll': this.rolled(); return this.send({ k: a }, d.as || mine).then((res) => { if (res && !res.ok && !res.dup) { this.rollTap = 0; this.tumbling(false); this.render(); } return res; });
      case 'bail': case 'lantern': case 'buy': case 'decline': case 'stay': case 'endTurn':
        return this.send({ k: a }, d.as || mine);
      case 'pass': return this.send({ k: a, lot: Number(d.lot) || undefined }, d.as || mine);
      case 'speed': return this.send({ k: 'speed', v: d.v }, this.capId());
      case 'pause': return this.send({ k: 'pause', on: d.on === '1' }, mine || this.capId());
      case 'raise': {
        if (!me || !E.hasDebt(s,mine)) return;
        const plan = E.raisePreview(s,mine);
        if (!this.sheet || this.sheet.raise !== mine || JSON.stringify(plan) !== this.sheet.plan) {
          this.sheet = { raise:mine, plan:JSON.stringify(plan) }; return this.renderSheet();
        }
        this.sheet = null; this.renderSheet(); return this.send({k:'raise'},mine);
      }
      case 'bankrupt':
        // Two separate taps, so a double tap cannot give a house away by accident.
        // The first tap is remembered here, not on the button, so a redraw between the two taps cannot lose it. It lapses after eight seconds.
        if (!(this.sureAt && Date.now() - this.sureAt < 8000)) { this.sureAt = Date.now(); clearTimeout(this.sureTimer); this.sureTimer = setTimeout(() => this.render(), 8100); return this.render(); }
        if (Date.now() - this.sureAt < 700) return undefined;
        this.sureAt = 0; return this.send({ k: 'bankrupt' }, mine);
      case 'bidJoin': { const a = this.state.auction; if (a) { this.bidding(a, d.as || mine); this.joined.ids.add(d.as || mine); this.bidOn = a.stop; } return this.render(); }
      case 'goalMore': this.goalShown = this.goalShown === d.goal ? null : d.goal; return this.render();
      case 'bid': return this.send({ k: 'bid', lot: Number(d.lot) || undefined, amt: Number(d.amt) }, d.as || mine);
      case 'gate': return this.send({ k: 'gate', to: Number(d.to) }, mine);
      case 'build': case 'sell': case 'mortgage': case 'unmortgage': {
        const st = STOPS[Number(d.stop)], o = s.owned[st.id] || {};
        if (a === 'build' && !E.barred(s,mine) && (s.goals || []).some(g => !E.wonGoal(g,mine))) {
          if (!this.sheet || this.sheet.build !== st.id || this.sheet.pid !== mine || this.sheet.ver !== s.v) {
            this.sheet = {build:st.id, pid:mine, ver:s.v}; return this.renderSheet();
          }
          this.sheet = null; this.renderSheet();
        }
        const done = a === 'build' ? `${o.lv >= 4 ? 'Citadel' : 'Lodge'} built on ${st.name} · −${E.buildCost(st)}` : a === 'sell' ? `Building sold on ${st.name} · +${E.sellValue(st)}` : a === 'mortgage' ? `${st.name} mortgaged · +${E.mortgageValue(st)}. ${s.omen === 'terms' ? `Under ${OMENS.terms.name} it still collects half its toll.` : 'It collects no toll until the mortgage is lifted.'}` : `Mortgage lifted on ${st.name} · −${E.unmortgageCost(st, s)}`;
        return this.send({ k: a, stop: st.id }, mine).then(r => { if (r && r.ok) this.toast(done, 'good', a === 'mortgage' ? 4600 : 3200); });
      }
      case 'stop': this.sheet = { stop: Number(d.stop) }; return this.renderSheet();
      case 'closeSheet': this.sheet = null; return this.renderSheet();
      case 'wantStop':
        this.sheet = null; this.tab = 'trade'; this.renderSheet();
      // Both paths open a draft. Sending it is always a separate action.
      case 'tradeWith': this.draft = { to: d.id, give: { cash: 0, stops: [], lanterns: 0, passes: 0 }, want: { cash: 0, stops: a === 'wantStop' ? [Number(d.stop)] : [], lanterns: 0, passes: 0 } }; return this.render();
      case 'tradeClear': this.draft = null; return this.render();
      case 'tStop': { const side = this.draft[d.side], id = Number(d.stop), i = side.stops.indexOf(id); if (i >= 0) side.stops.splice(i, 1); else side.stops.push(id); return this.render(); }
      case 'tCash': { const side = this.draft[d.side], max = E.getP(s, d.side === 'give' ? mine : this.draft.to).cash; side.cash = Math.max(0, Math.min(max, side.cash + Number(d.by))); return this.render(); }
      case 'tLantern': { const side = this.draft[d.side], max = E.getP(s, d.side === 'give' ? mine : this.draft.to).lanterns; side.lanterns = Math.max(0, Math.min(max, side.lanterns + Number(d.by))); return this.render(); }
      // Free passage: none, or 1, 3 or 5 landings on the giver's stops with no toll. A truce sets the same both ways.
      case 'tMore': { if (this.draft) this.draft.more = true; return this.render(); }
      case 'tPass': { this.draft[d.side].passes = Number(d.n) || 0; return this.render(); }
      case 'tTruce': { this.draft.give.passes = this.draft.want.passes = Number(d.n) || 0; return this.render(); }
      case 'tSend': return this.send({ k: 'trade', to: this.draft.to, give: this.draft.give, want: this.draft.want }, mine).then(r => { if (r && r.ok) { this.draft = null; this.toast('Offer sent.', 'good'); this.render(); } });
      case 'noticeOk': this.notices.shift(); this.noticeSig = null; return this.render();
      case 'noticeAgain': this.notices.shift(); this.noticeSig = null; if (this.io.local && d.as) this.as = d.as; this.tab = 'trade'; this.draft = { to: d.id, give: { cash: 0, stops: [], lanterns: 0, passes: 0 }, want: { cash: 0, stops: [], lanterns: 0, passes: 0 } }; return this.render();
      case 'tAccept': return this.send({ k: 'tradeAccept', id: Number(d.id) }, d.as || mine);
      case 'tDecline': { const tr = s.trades.find(x => x.id === Number(d.id)), own = tr && tr.from === (d.as || mine); return this.send({ k: 'tradeDecline', id: Number(d.id) }, d.as || mine).then(r => { if (r && r.ok) this.toast(own ? 'Offer withdrawn.' : 'Offer turned down.', 'good'); }); }
      default: return undefined;
    }
  }

  // ---------- render ----------
  render() {
    if (this.pressing) { this.renderHeld = true; return; }
    const s = this.state;
    this.renderNotice();
    if (!s) return this.once('wait', () => this.viewConnecting());
    const me = this.actor();
    if (this.sheet && this.sheet.practice && s.phase !== 'lobby') { this.sheet = null; this.renderSheet(); }
    this.root.dataset.phase = s.phase;
    this.root.querySelector('.pad').classList.toggle('night', !!me && s.phase === 'playing' && sideOf(me.pos) === 'below');
    if (s.phase !== 'playing' || !me) { this.$need.hidden = true; this.root.querySelector('.pad').classList.remove('has-need'); }
    if (s.closed) { this.$tabs.hidden = true; this.$need.hidden = true; return this.once('closed', () => `<div class="brand"><small>Table ${esc(s.code)}</small><h1>${esc(GAME_NAME)}</h1></div><div class="card"><h2>This table is closed</h2><p>The big screen is showing a new code: scan it to join the next table.</p><button class="btn primary big" data-act="leave">Back to the start</button></div>`); }
    if (s.phase === 'lobby') {
      this.$tabs.hidden = true; this.coached.clear(); this.finalShown = false;
      const taken = s.players.map(p => p.sigil + p.color).join(',') + ':' + this.form.sigil + this.form.color;
      // The line under "Choose a jingle" follows the table's setting without redrawing a form someone is typing in.
      const jw = this.root.querySelector('.jwhen'), jt = JWHEN[s.jingles || 'every']; if (jw && jw.textContent !== jt) jw.textContent = jt;
      if (!this.io.local && !me) return this.once('join:' + taken, () => this.viewJoin());
      if (!this.io.local && this.editing) return this.once('edit:' + taken, () => this.viewEdit(me));
      if (this.io.local) return this.once('lobbyL:' + s.v + ':' + this.form.sigil + this.form.color, () => this.viewLobby(me));
      this.screen = ''; return this.put(this.viewLobby(me));
    }
    // The ending is drawn once per result, so the chart's readout is not wiped by a repeated update.
    if (s.phase === 'ended') { this.$tabs.hidden = true; const key = 'end:' + s.v; if (this.screen !== key) { this.put(this.viewEnded()); this.screen = key; if (!this.awaiting()) { wireStory(this.$body, s); this.readyResult(); const w = s.standings && E.getP(s, s.standings[0].id), ck = s.code + ':' + s.round + ':' + (s.endedAt || 0); if (w && this.confettiKey !== ck && !this.io.local && w.id === this.io.me()) { this.confettiKey = ck; confetti(this.$pad, [w.color, '#f2b632', '#fbf6e9']); } } } return; }
    this.screen = '';
    if (!me && s.phase === 'playing') { this.$tabs.hidden = true; return this.put(this.viewSpectator()); }
    this.$tabs.hidden = false;
    const offers = s.trades.filter(t => t.to === me.id).length, owe = E.hasDebt(s, me.id);
    const need = this.tab === 'play' ? null : this.needOf(me);
    this.$tabs.innerHTML = TABS.map(([k, label, ic]) => `<button class="${this.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}">${icon(ic, 22)}<span>${label}</span>${(k === 'trade' && offers) || (k === 'deeds' && owe) || (k === 'play' && need && !need.quiet) ? '<i class="dot"></i>' : ''}</button>`).join('');
    const needHtml = need ? `<button class="needbar tone-${need.tone}" data-act="tab" data-tab="play"><span>${esc(need.text)}</span><b>${esc(need.go)}</b></button>` : '';
    if (this.$need.innerHTML !== needHtml) this.$need.innerHTML = needHtml; this.$need.hidden = !need; this.root.querySelector('.pad').classList.toggle('has-need', !!need);
    const body = this.tab === 'deeds' ? this.viewDeeds(me) : this.tab === 'trade' ? this.viewTrade(me) : this.tab === 'table' || this.tab === 'rules' ? this.viewTable(me) : this.viewPlay(me);
    this.put(this.header(me) + body);
    this.renderSheet(); this.tick();
  }
  // Screens with a text field are only rebuilt when something on them changes, so typing is never interrupted.
  once(key, fn) { if (this.screen === key) return; this.screen = key; this.put(fn()); const inp = this.root.querySelector('#house-name'); if (inp && this.form.name) inp.value = this.form.name; }
  put(html) {
    const s = this.state || {}, t = s.turn || {}, p = this.state && this.actor(), el = this.$body;
    const key = [s.phase, p && p.id, this.tab, this.tab === 'play' && [s.round,t.p,t.stage,s.auction && s.auction.lot].join(':')].join('/');
    const same = key === this.bodyKey, y = same ? el.scrollTop : 0;
    const opened = {};
    const foldKey = (d,i) => d.dataset.fold || d.className + i;
    if (same) el.querySelectorAll('details').forEach((d,i) => { opened[foldKey(d,i)] = d.open; });
    this.bodyKey = key;
    el.innerHTML = html;
    // What has to be pressed now stays in view at the bottom of the screen while the rest scrolls behind it. A card too
    // tall for that (most of the screen) is left where it falls, or its top could never be reached.
    const main = el.querySelector('.mainact'); if (main) main.classList.toggle('stick', main.offsetHeight < el.clientHeight * 0.62);
    if (same) el.querySelectorAll('details').forEach((d,i) => { if (foldKey(d,i) in opened) d.open = opened[foldKey(d,i)]; });
    el.scrollTop = y;
  }

  viewConnecting() {
    return `<div class="center-msg"><div class="spinner"></div><h2>Looking for table ${esc(this.io.code)}</h2><p>Keep the big screen open on the table.</p><button class="btn ghost" data-act="leave">Back</button></div>`;
  }

  // The sigil and colour this form would use, skipping any that another house has taken.
  picks(except) {
    const others = this.state.players.filter(p => p.id !== except);
    const takenS = new Set(others.map(p => p.sigil)), takenC = new Set(others.map(p => p.color));
    // A look nobody chose yet is drawn at random from what is free, once per form, so six phones do not all open on the same sigil.
    if (!this.form.dice) this.form.dice = [Math.random(), Math.random(), Math.random()];
    const any = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
    const freeS = SIGILS.filter(x => !takenS.has(x)), freeC = PLAYER_COLORS.filter(x => !takenC.has(x));
    // The draw is kept while it stays free, so the look shown beside the name does not change when another house sits down.
    const soft = this.form.soft || (this.form.soft = {});
    const sigil = this.form.sigil && !takenS.has(this.form.sigil) ? this.form.sigil : soft.sigil && !takenS.has(soft.sigil) ? soft.sigil : any(freeS, this.form.dice[0]);
    const color = this.form.color && !takenC.has(this.form.color) ? this.form.color : soft.color && !takenC.has(soft.color) ? soft.color : any(freeC, this.form.dice[1]);
    const takenJ = new Set(others.map(p => p.jingle)), free = JINGLES.filter(j => !takenJ.has(j.id));
    const jingle = this.form.jingle && !takenJ.has(this.form.jingle) ? this.form.jingle : soft.jingle && !takenJ.has(soft.jingle) ? soft.jingle : (any(free, this.form.dice[2]) || JINGLES[0]).id;
    soft.sigil = sigil; soft.color = color; soft.jingle = jingle;
    return { takenS, takenC, sigil, color, jingle, freeJ: free };
  }
  sigilPicker(except) {
    const { takenS, takenC, sigil, color, jingle, freeJ } = this.picks(except);
    const ci = PLAYER_COLORS.indexOf(color), jn = JINGLES.find(j => j.id === jingle) || JINGLES[0];
    const jingles = `<label>Choose a jingle <small class="jwhen">${JWHEN[(this.state || {}).jingles || 'every']}</small></label><div class="jingles"><button type="button" class="seg step" data-act="jingle" data-d="-1" aria-label="Previous jingle">‹</button><button type="button" class="seg name" data-act="jingleplay" data-id="${jn.id}" aria-label="Play ${esc(jn.name)}">${icon('sound', 18)}<b>${esc(jn.name)}</b><small>${freeJ.findIndex(j => j.id === jn.id) + 1} of ${freeJ.length}</small></button><button type="button" class="seg step" data-act="jingle" data-d="1" aria-label="Next jingle">›</button></div>`;
    return `<label>Choose a sigil <small>${esc(SIGIL_NAMES[sigil] || '')}</small></label><div class="sigils" style="--pc:${color}">${SIGILS.map(g => `<button type="button" class="sig ${g === sigil ? 'on' : ''}" data-act="sigil" data-sigil="${g}" ${takenS.has(g) ? 'disabled' : ''} aria-label="${SIGIL_NAMES[g]}">${icon(g, 26)}</button>`).join('')}</div>
      <label>Choose a colour <small>${esc(COLOR_NAMES[ci] || '')}</small></label><div class="swatches">${COLOR_ORDER.map(i => { const c = PLAYER_COLORS[i]; return `<button type="button" class="swatch ${c === color ? 'on' : ''}" style="--pc:${c}" data-act="color" data-color="${c}" ${takenC.has(c) ? 'disabled' : ''} aria-label="${COLOR_NAMES[i]}" title="${COLOR_NAMES[i]}"></button>`; }).join('')}</div>
      ${jingles}`;
  }
  // A new house needs only a name: its sigil, colour and jingle are picked for it from those still free, shown beside
  // the name, and can be changed before sitting down or at any time in the lobby. full: the pickers are open.
  joinForm(label, except = null, full = false) {
    const open = full || this.form.custom, pk = this.picks(except), ci = PLAYER_COLORS.indexOf(pk.color), jn = JINGLES.find(j => j.id === pk.jingle) || JINGLES[0];
    const look = open ? this.sigilPicker(except) : `<div class="lookrow"><span class="tok lg" style="--pc:${pk.color}">${icon(pk.sigil, 30)}</span><span class="lookname"><b>${esc(SIGIL_NAMES[pk.sigil] || '')}, ${esc((COLOR_NAMES[ci] || '').toLowerCase())}</b><small>${esc(jn.name)} jingle</small></span><button type="button" class="btn sm ghost" data-act="lookMore">Make it yours</button></div>`;
    return `<form class="joinform${open ? '' : ' quick'}"><label for="house-name">Your name</label>
      <input id="house-name" maxlength="16" autocomplete="off" autocapitalize="words" placeholder="Your name" enterkeyhint="done">
      ${look}
      <button class="btn primary big" type="submit">${label}</button></form>${this.io.local ? '' : this.textCtl()}`;
  }
  viewEdit(me) {
    return `<div class="brand"><small>Table ${esc(this.state.code)}</small><h1>Your seat</h1></div>${this.joinForm('Save', me.id, true)}<button class="btn link" data-act="editDone">Cancel</button>`;
  }
  viewRules() {
    const sw = (act, on) => `<button class="seg ${on ? 'on' : ''}" data-act="${act}" data-v="on">On</button><button class="seg ${on ? '' : 'on'}" data-act="${act}" data-v="off">Off</button>`;
    return `<p class="tableline">${esc(tableLine(this.state))}</p>
      <div class="tablectl prefs"><div class="segs"><span>Tips for new players</span>${sw('tips', this.tipsOn())}</div><div class="segs"><span>Shake to roll</span>${sw('shake', this.shakeOn())}</div><p class="hint">These two are for this phone only. A shake rolls the dice on your turn; tapping always works too.</p></div>
      ${rulesFolded()}`;
  }
  viewJoin() {
    const s = this.state;
    if (s.players.length >= RULES.maxPlayers) return `<div class="center-msg"><h2>This table is full</h2><button class="btn ghost" data-act="leave">Back</button></div>`;
    return `<div class="brand"><small>Table ${esc(s.code)}</small><h1>${esc(GAME_NAME)}</h1></div>${this.joinForm('Take your seat')}`;
  }
  seatList(removable) {
    const s = this.state;
    const nth = s.phase === 'lobby' && s.order === 'seated';
    return `<ul class="seatlist">${s.players.map((p, i) => `<li>${nth ? `<i class="nth">${i + 1}</i>` : ''}<span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><small>${p.bot ? 'bot' : p.id === s.captain && !this.io.local ? 'host' : ''}</small>${removable && p.bot ? `<button class="x" data-act="removeRival" data-id="${esc(p.id)}" aria-label="Remove">×</button>` : removable && this.io.local ? `<button class="x" data-act="leaveSeat" data-id="${esc(p.id)}" aria-label="Remove">×</button>` : ''}</li>`).join('') || '<li class="empty">No players yet.</li>'}</ul>`;
  }
  viewLobby(me) {
    const s = this.state, cap = this.isCaptain(), L = RULES.lengths;
    const launch = `<div class="launch-desk"><b>${s.players.length} of ${RULES.maxPlayers} players seated</b>
      ${cap ? `<div class="row"><button class="btn primary" data-act="start" ${s.players.length < RULES.minPlayers ? 'disabled' : ''}>Start game</button><button class="btn ghost" data-act="addRival" ${s.players.length >= RULES.maxPlayers ? 'disabled' : ''}>Add a bot</button></div>` : ''}
      <p class="hint">${s.players.length < RULES.minPlayers ? `Seat ${RULES.minPlayers - s.players.length} more to start. Bots count.` : 'Ready to play.'}</p></div>`;
    const practice = `<button class="btn ghost big" data-act="practice" data-step="roll">Practice a turn on this device</button>`;
    const controls = cap ? `<div class="segs presets">${E.PRESETS.map(x => `<button class="seg ${['length','pace','jingles','speed'].every(k=>x[k] === s[k]) ? 'on' : ''}" data-act="preset" data-v="${x.length}">${x.label}</button>`).join('')}</div>
      <p class="hint">${L[s.length].label} · ${esc(lengthBlurb(s.length, s.players.length, s.speed))} · ${RULES.paces[s.pace || 'steady'].label}</p>
      <details class="fold"><summary>Game settings</summary><h3>Game length</h3><div class="opts">${Object.entries(L).map(([k, v]) => `<button class="opt ${s.length === k ? 'on' : ''}" data-act="length" data-v="${k}"><b>${v.label}</b><small>${esc(lengthBlurb(k, s.players.length, s.speed))}</small></button>`).join('')}</div>
      <h3>Turn timer</h3><div class="segs">${Object.entries(RULES.paces).map(([k, v]) => `<button class="seg ${(s.pace || 'steady') === k ? 'on' : ''}" data-act="pace" data-v="${k}">${v.label}</button>`).join('')}</div><p class="hint">When the timer runs out, that player's steward makes a sensible move for them.</p>
      <h3>Speed of the big screen</h3><div class="segs">${this.speedSegs()}</div>
      <h3>Player jingles</h3><div class="segs">${this.jingleSegs()}</div><p class="hint">${esc(jingleNote(s.jingles))}</p>
      <h3>Turn order</h3><div class="segs"><button class="seg ${s.order === 'seated' ? '' : 'on'}" data-act="order" data-v="shuffled">Shuffled</button><button class="seg ${s.order === 'seated' ? 'on' : ''}" data-act="order" data-v="seated">As seated</button></div><p class="hint">${s.order === 'seated' ? 'Players take turns in the order listed above, which is the order they sat down. Join in the order you sit round the room.' : 'The order is drawn at random when the game starts.'}</p>
      </details>`
      : `<p class="hint">${esc((E.getP(s, s.captain) || {}).name || 'The host')}’s phone is the host. Waiting for them to start the game.</p>${this.hostTakeCtl()}`;
    if (this.io.local) {
      return `<div class="brand"><small>One-screen table</small><h1>${esc(GAME_NAME)}</h1></div>
        <h3>Players at the table</h3>${this.seatList(true)}
        ${s.players.length < RULES.maxPlayers ? `<details class="add" ${s.players.filter(p => !p.bot).length ? '' : 'open'}><summary>Add a player</summary>${this.joinForm('Add this player')}</details>` : ''}
        ${launch}${controls}${practice}<button class="btn link" data-act="leave">Back to the start</button>`;
    }
    return `<div class="brand"><small>Table ${esc(s.code)}</small><h1>${esc(GAME_NAME)}</h1></div>
      <div class="youare"><span class="tok lg" style="--pc:${me.color}">${icon(me.sigil, 34)}</span><div><small>You are seated as</small><b>${esc(me.name)}</b></div><button class="btn ghost sm" data-act="edit">Change</button></div>
      ${cap ? '<p class="hostline">Your phone is the host: it runs the table and the big screen.</p>' : ''}${launch}${controls}${practice}${this.warmCard(me)}
      ${this.seatList(cap)}
      ${this.soundCtl()}
      ${cap ? `<details class="fold" data-fold="screen"><summary>The big screen</summary>${this.screenCtl()}</details>` : ''}
      <details class="fold"><summary>Preview tonight’s table</summary>${this.nightList()}</details>
      <h3>How to play</h3><p class="tableline">${esc(tableLine(s))}</p>${howStrip('grid')}
      <button class="btn ghost big" data-act="rulesOpen">${icon('book', 20)} The full rules in words</button>
      ${this.textCtl()}
      <button class="btn link" data-act="leaveSeat">Leave this table</button>`;
  }
  // While the table fills, a seated house can try its dice. They rattle and land beside its name on the big
  // screen, with its jingle, so the gesture and the sound are both known before the first real roll.
  warmCard(me) {
    const m = (this.state.warm || {})[me.id], thrown = m && m.dice;
    return `<div class="card warm"><div><b>Try your dice</b><p>Hold to shake them on the big screen, let go to throw. It does not count.</p></div><button class="btn primary" data-act="warm">Hold, then let go</button>${thrown ? `<p class="threw"><span class="dice">${m.dice.map(die).join('')}</span> You threw ${m.dice.reduce((x, y) => x + y, 0)}.${jinglePlays(this.state.jingles, 'try') ? ' Listen for your jingle on the big screen.' : ''}</p>` : ''}</div>`;
  }
  // Tonight's scoreboard: wins and awards so far at this table, once a game has been played.
  nightList() {
    const s = this.state, n = s.night; if (!n || !n.games) return '';
    const rows = s.players.map(p => ({ p, r: n.rows[p.id] || { wins: 0, played: 0, awards: [] } })).sort((a, b) => b.r.wins - a.r.wins || b.r.awards.length - a.r.awards.length);
    return `<h3>Tonight <small class="count">${n.games} ${n.games === 1 ? 'game' : 'games'} played</small></h3><ul class="seatlist wide awardlist nightlist">${rows.map(({ p, r }) => `<li><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><small>${r.wins} ${r.wins === 1 ? 'win' : 'wins'}${r.awards.length ? ' · ' + esc(r.awards.slice().reverse().map(k => (AWARDS[k] || {}).name).filter(Boolean).join(', ')) : ''}</small></li>`).join('')}</ul>`;
  }
  jingleSegs() { const s = this.state; return Object.entries(RULES.jingles).map(([k, v]) => `<button class="seg ${(s.jingles || 'every') === k ? 'on' : ''}" data-act="jingles" data-v="${k}">${v.label}</button>`).join(''); }
  speedSegs() { const s = this.state; return Object.entries(RULES.speeds).map(([k, v]) => `<button class="seg ${(s.speed || 'slow') === k ? 'on' : ''}" data-act="speed" data-v="${k}">${v.label}</button>`).join(''); }
  // The result as a picture. It is drawn as soon as the ending appears, because a phone only opens its share
  // sheet straight from a tap: by then the picture has to be ready.
  readyResult() {
    const s = this.state, key = s.code + ':' + s.v; if (this.resultKey === key) return; this.resultKey = key; this.result = null;
    const site = (location.host + location.pathname).replace(/\/(index\.html)?$/, '');
    resultFile(s, { site: /^(localhost|127\.|\[::1\])/.test(location.host) ? '' : site }).then((f) => { if (this.resultKey === key) this.result = f; }, () => {});
  }
  shareResult() {
    const f = this.result, s = this.state, w = s && s.standings && E.getP(s, s.standings[0].id);
    if (!f) { this.readyResult(); return this.toast('The picture is still being drawn. Tap again in a moment.', 'info'); }
    const text = w ? `${w.name} won our game of ${GAME_NAME}.` : GAME_NAME;
    try {
      if (f instanceof File && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: GAME_NAME, text }).catch(() => {});
    } catch (e) { /* this browser cannot share files: fall through and save it */ }
    const url = URL.createObjectURL(f), a = document.createElement('a'); a.href = url; a.download = 'mobius-result.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    this.toast('Saved the picture. Share it from your photos or downloads.', 'good');
    return undefined;
  }
  // What reached this house while the others were playing, shown once, above its first roll of the turn.
  sinceCard(a) {
    const rows = [];
    if (a.in) rows.push(`<li class="good"><b>+${Number(a.in).toLocaleString('en-US')}</b><span>came in${a.tolls ? ` · ${a.tolls} ${a.tolls === 1 ? 'toll' : 'tolls'}` : ''}</span></li>`);
    if (a.out) rows.push(`<li class="bad"><b>−${Number(a.out).toLocaleString('en-US')}</b><span>went out</span></li>`);
    for (const n of a.notes || []) rows.push(`<li><b>·</b><span>${esc(n)}</span></li>`);
    return rows.length ? `<div class="card since"><small class="eyebrow">Since your last turn</small><ul>${rows.join('')}</ul></div>` : '';
  }
  // The card for the last thing that happened to this house, told from its own side of the table.
  myCard(me) {
    const f = this.events && this.events[me.id]; if (!f || f.n < this.state.seq - 40) return '';
    const c = eventCard(this.state, f, { pos: (id) => (E.getP(this.state, id) || {}).pos }); if (!c) return '';
    if (f.k === 'toll' && f.to === me.id) { c.tone = 'good'; c.label = 'Toll collected'; c.amt = '+' + f.amt; }
    return cardHtml(this.plainTag(c, f.n), 'tall');
  }
  // A made-up word gets its plain meaning beside it the first time it comes up in a game: on this phone's own cards, and
  // on the first stop card of that kind it opens.
  plainKey(st, label) { return label === 'The Twist' ? 'twist' : label === 'Tithe' || (st && st.type === 'levy') ? 'levy' : /Waygate/.test(label || '') || (st && st.type === 'gate') ? 'gate' : st && st.type === 'start' ? 'start' : null; }
  plainFirst(key, mark) { if (!key || !PLAIN[key]) return false; const seen = this.plainSeen || (this.plainSeen = {}); if (seen[key] === undefined) seen[key] = mark; return seen[key] === mark; }
  plainTag(c, n) { const st = c.stop !== undefined && c.stop !== null ? STOPS[c.stop] : null, key = this.plainKey(st, c.label); return this.plainFirst(key, 'e' + n) ? { ...c, tags: (c.tags || '') + `<span class="etag plain">${esc(PLAIN[key])}</span>` } : c; }
  plainLine(st) { const key = this.plainKey(st, ''); return this.plainFirst(key, 's' + this.state.round + ':' + st.id) ? `<p class="plainword">${esc(PLAIN[key])}.</p>` : ''; }
  viewSpectator() {
    const s = this.state, seats = s.players.filter(p => !String(p.id).startsWith('bot-') && !p.out);
    return `<div class="brand"><small>Table ${esc(s.code)}</small><h1>Game under way</h1></div>
      <p class="hint">If you were playing on another phone or browser, take your seat back here.</p>
      <ul class="seatlist">${seats.map(p => `<li><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><button class="btn ghost sm" data-act="claim" data-id="${esc(p.id)}">This is me</button></li>`).join('')}</ul>
      ${s.lonely ? `<div class="card lonely"><p>Not your game? Nobody from it has come back to this screen yet.</p><button class="btn ${this.sureClose && Date.now() - this.sureClose < 8000 ? 'danger' : 'ghost'}" data-act="closeTable">${this.sureClose && Date.now() - this.sureClose < 8000 ? 'Tap again: this game closes and a new table opens' : 'Open a new table on the big screen'}</button></div>` : ''}
      <button class="btn link" data-act="leave">Back</button>`;
  }
  // True while the big screen is still reading the awards out. If that screen goes quiet (closed, asleep, off
  // the network), the phone stops waiting by itself once the reading must be long over.
  awaiting() {
    const s = this.state; if (!s || s.phase !== 'ended' || s.revealed !== false) return false;
    const k = s.code + ':' + (s.endedAt || 0);
    if (this.cerKey !== k) { this.cerKey = k; clearTimeout(this.cerTimer); this.cerTimer = setTimeout(() => { this.cerOver = k; this.screen = ''; this.render(); }, 1200 + (s.awards || []).length * RULES.awardMs + 9000); }
    return this.cerOver !== k;
  }
  viewEnded() {
    const s = this.state, w = E.getP(s, s.standings[0].id);
    // The big screen reads the awards out before the result. Until it has, this phone gives nothing away.
    if (this.awaiting()) return `<div class="brand who"><small>The game is over</small><h1>The awards</h1></div>
      <div class="card reading"><h2>Watch the big screen</h2><p class="muted">The awards are being read out, one for every player. The result comes right after.</p></div>
      ${this.isCaptain() ? '<button class="btn ghost big" data-act="reveal">Skip to the result</button>' : ''}`;
    const awards = (s.awards || []).map((a) => { const p = E.getP(s, a.id), d = AWARDS[a.k]; return p && d ? `<li><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(d.name)}</b><small>${esc(p.name)} ${esc(d.line(a.n))}</small></li>` : ''; }).join('');
    const meId = this.io.local ? null : this.io.me(), own = (s.awards || []).find(a => a.id === meId), od = own && AWARDS[own.k];
    const mineAward = od ? `<div class="card myaward"><small class="eyebrow">Your award</small><h2>${esc(od.name)}</h2><p>You ${esc(od.line(own.n))}.</p></div>` : '';
    return `<div class="brand who"><small>${s.endWhy === 'last' ? 'Last player standing' : s.endWhy === 'ruin' ? 'Richest player as the first player falls' : 'Richest player on the Strip'}</small><h1>${esc(w.name)}</h1></div>
      ${mineAward}${storyHtml(s, true)}
      ${awards ? `<h3>Awards</h3><ul class="seatlist wide awardlist">${awards}</ul>` : ''}<h3>Standings</h3>
      <ol class="standings">${s.standings.map((r, i) => { const p = E.getP(s, r.id); return `<li class="${r.out ? 'out' : ''}"><i>${i + 1}</i><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><span>${r.out ? 'folded' : money(r.worth)}</span></li>`; }).join('')}</ol>
      <button class="btn ghost big share" data-act="share">${icon('share', 20)} Share the result</button>
      ${this.isCaptain() ? '<button class="btn primary big" data-act="again">Set up a new game</button>' : `<p class="hint">${esc((E.getP(s, s.captain) || {}).name || 'The host')} can set up a new game from their phone.</p>`}
      <button class="btn link" data-act="leave">Leave the table</button>`;
  }

  // True the first time the roll button is drawn for a turn, so it can step forward once and then sit still.
  arrived(key) { if (this.rollKey === key) return false; this.rollKey = key; return true; }
  stillPhone() { if (this.still === undefined) this.still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); return this.still; }
  tickCash() {
    this.cashRaf = 0; const w = this.cashTw; if (!w) return;
    const k = Math.max(0, Math.min(1, (Date.now() - w.t0) / w.ms)); w.now = w.from + (w.to - w.from) * (1 - (1 - k) ** 3);
    const el = this.root.querySelector('header.me .purse .cash');
    if (k >= 1) { this.cashTw = null; if (el) { el.className = 'cash'; el.innerHTML = money(w.to); } return; }
    if (el) el.innerHTML = money(Math.round(w.now));
    this.cashRaf = requestAnimationFrame(() => this.tickCash());
  }
  header(me) {
    const s = this.state, owe = E.totalDebt(s, me.id);
    // While the big screen is still playing a move out, the header keeps the stop and the coins from before it, and
    // then counts the coins to their new total. The phone never runs ahead of the table.
    const held = this.held || (this.held = {}), was = held[me.id], busy = s.phase === 'playing' && Date.now() < this.busyUntil && !!was;
    if (!busy) {
      if (was && was.cash !== me.cash && s.phase === 'playing' && !this.stillPhone()) { this.cashTw = { id: me.id, from: this.cashTw && this.cashTw.id === me.id ? this.cashTw.now : was.cash, to: me.cash, t0: Date.now(), ms: 650 }; this.cashTw.now = this.cashTw.from; if (!this.cashRaf) this.cashRaf = requestAnimationFrame(() => this.tickCash()); }
      held[me.id] = { pos: me.pos, cash: me.cash, worth: E.netWorth(s, me.id) };
    }
    // The count is read off the clock here too, so a screen that was asleep or hidden never shows a stale figure.
    let tw = this.cashTw && this.cashTw.id === me.id ? this.cashTw : null;
    if (tw) { const k = (Date.now() - tw.t0) / tw.ms; if (k >= 1 || tw.to !== me.cash) { this.cashTw = null; tw = null; } else tw.now = tw.from + (tw.to - tw.from) * (1 - (1 - Math.max(0, k)) ** 3); }
    const cash = busy ? was.cash : tw ? Math.round(tw.now) : me.cash, st = STOPS[busy ? was.pos : me.pos];
    const seats = this.io.local ? this.localSeats().filter(p => !p.bot && !p.out) : [];
    return `${seats.length > 1 ? `<div class="aswho">${seats.map(p => `<button class="${p.id === me.id ? 'on' : ''}" data-act="as" data-id="${esc(p.id)}" style="--pc:${p.color}">${icon(p.sigil, 16)}${esc(p.name)}</button>`).join('')}</div>` : ''}
      <header class="me" style="--pc:${me.color}">
        <span class="tok lg">${icon(me.sigil, 32)}</span>
        <div class="who"><b>${esc(me.name)}</b><small>${me.out ? 'Folded' : me.inMists ? 'Lost in the Mist' : `${icon(SIDES[sideOf(me.pos)].glyph, 14)}${esc(st.name)}`}</small></div>
        <div class="purse"><small>Worth ${(busy ? was.worth : held[me.id].worth).toLocaleString('en-US')}</small><span class="cash${tw ? (tw.to > tw.from ? ' up' : ' down') : ''}">${money(cash)}</span><small>${owe ? `<em class="bad">owes ${owe}</em>` : `Round ${s.round}${s.maxRounds ? ' of ' + s.maxRounds + (s.round === s.maxRounds ? ', the last' : '') : ''}`}${me.lanterns ? ` · ${me.lanterns} ${me.lanterns > 1 ? 'Lanterns' : 'Lantern'}` : ''}</small></div>
      </header>`;
  }

  purchaseHint(me, st) {
    const s = this.state, projected = { ...s, owned: { ...s.owned, [st.id]: { o: me.id, m: false, lv: 0 } } };
    const n = E.diceCount(s), low = E.tollNow(projected, st.id, n), high = E.tollNow(projected, st.id, 6*n);
    const notes = [];
    if (me.cash >= st.price && !E.barred(s,me.id)) for (const g of s.goals || []) {
      if (E.wonGoal(g,me.id)) continue;
      const now = E.goalAt(s,me.id,g), after = E.goalAt(projected,me.id,g);
      if (after.n !== now.n) notes.push(`Claiming it counts toward a goal: ${goalShort(g)} (${after.n} of ${now.of}).`);
      if (g.id === 'walk' && now.n < now.of) notes.push(`Sending it to auction counts toward a goal: ${goalShort(g)} (${now.n+1} of ${now.of}).`);
    }
    return `<p class="buy-line">${me.cash >= st.price ? (me.cash-st.price) + ' cash left' : (st.price-me.cash) + ' short'} · Base toll ${low}${low === high ? '' : '–' + high}</p>${notes.map(n => `<p class="hint goalhint">${esc(n)}</p>`).join('')}`;
  }

  stopCard(id, extra = '') {
    const s = this.state, st = STOPS[id], o = s.owned[id], owner = o ? E.getP(s, o.o) : null;
    let rows = '';
    if (st.type === 'hold') rows = `<table class="tolls">${st.rent.map((r, i) => `<tr class="${o && !o.m && o.lv === i ? 'cur' : ''}"><td>${i === 0 ? 'Toll' : LEVEL_NAMES[i]}</td><td>${i === 0 && o && !o.m && o.lv === 0 && E.ownsRealm(s, o.o, st.realm) ? r * 2 + ' (whole realm)' : r}</td></tr>`).join('')}</table><p class="fine">Whole realm doubles the bare toll. Each building costs ${E.buildCost(st)}.</p>`;
    else if (st.type === 'gate') rows = `<table class="tolls">${RULES.gateRent.map((r, i) => `<tr><td>${i + 1} ${i ? 'Waygates' : 'Waygate'} held</td><td>${r}</td></tr>`).join('')}</table><p class="fine">Land on your own Waygate and you may step through to another one you hold.</p>`;
    else if (st.type === 'works') rows = `<table class="tolls"><tr><td>1 Works held</td><td>${RULES.worksMult[0]} × the roll</td></tr><tr><td>Both held</td><td>${RULES.worksMult[1]} × the roll</td></tr></table>`;
    const meNow = this.actor(); let land = '';
    if (meNow && s.phase === 'playing') {
      if (st.type === 'levy') land = `Land here now and you pay ${E.levyFor(s, meNow.id, id)}.`;
      else if (st.price && !o) land = `Land here and you may claim it for ${st.price}, or send it to auction.`;
      else if (o && o.o === meNow.id) land = E.tollFree(s, id) ? 'Yours, and mortgaged: it charges no toll.' : `Yours${o.m ? ', and mortgaged' : ''}. Others pay ${st.type === 'works' ? E.tollNow(s, id, 1) + ' x their roll' : E.tollNow(s, id)} (${E.tollWhy(s, id)}${E.capOn(s, meNow.id) ? `, held to ${E.capOn(s, meNow.id)} by the toll ceiling` : ''}).`;
      else if (o && E.tollFree(s, id)) land = 'Mortgaged, so landing here costs nothing.';
      else if (o) {
        const n = E.diceCount(s), q = E.landingQuote(s, meNow.id, id, n), max = E.landingQuote(s, meNow.id, id, n * 6).amount;
        land = q.reason === 'passage' ? `Free passage from ${E.getP(s, o.o).name} (${E.passesOn(s, meNow.id, o.o)} left).`
          : q.reason === 'fog' ? 'Free while the owner is in the Mists.'
          : q.reason === 'twinfree' ? 'Your twin cancels this toll under the current omen.'
          : `You pay ${q.amount}${max !== q.amount ? '–' + max + ' depending on your roll' : ''}${q.reason === 'half' ? ' with your twin discount' : ''}.`;
      }
      if (land && !extra) rows = `<p class="landline">${esc(land)}</p>` + rows;
    }
    const tw = twinOf(id), twin = STOPS[tw], where = sideOf(tw) === 'above' ? 'above' : 'beneath';
    if (st.price && twin.price) {
      rows += `<p class="fine twin">${icon('swap', 15)}<span>Twin: <b>${esc(twin.name)}</b>, directly ${where}. An unmortgaged twin ${s.omen === 'twins' ? 'cancels' : 'halves'} the toll.</span></p>`;
    }
    return `<div class="stopcard" style="${bandStyle(st)}"><div class="banner ${sideOf(id)}">${stopArt(id, 'poster')}</div><div class="top"><span class="glyph">${icon(stopGlyph(st), 26)}</span><div><span class="chip">${esc(stopKind(st))}</span><span class="side ${sideOf(id)}">${icon(SIDES[sideOf(id)].glyph, 14)}${SIDES[sideOf(id)].name}</span><b>${esc(st.name)}</b></div>${st.price ? `<span class="price">${money(st.price)}</span>` : ''}</div>
      ${this.plainLine(st)}${extra}${extra ? '<details class="fold"><summary>Tolls and property details</summary>' : ''}<p class="note">${esc(st.note || '')}</p>${owner ? `<p class="owner"><span class="tok sm" style="--pc:${owner.color}">${icon(owner.sigil, 14)}</span>Held by ${esc(owner.name)}${o.m ? ', mortgaged' : ''}</p>` : ''}${rows}${extra ? '</details>' : ''}</div>`;
  }

  // What a trade would change, in plain words, for the person reading it: the coins either way, and any realm that
  // would end up whole in one pair of hands (its tolls double and it can be built on), which is the part of a trade that
  // is easy to miss. `get` is what comes to me, `give` what leaves me; `them` is the other player.
  tradeEffects(me, them, get, give) {
    const s = this.state, lines = [], net = (get.cash || 0) - (give.cash || 0);
    const after = (id) => (get.stops.includes(id) ? me.id : give.stops.includes(id) ? them.id : (s.owned[id] || {}).o);
    for (const [key, realm] of Object.entries(REALMS)) {
      const ids = REALM_STOPS[key]; if (!ids.some(id => get.stops.includes(id) || give.stops.includes(id))) continue;
      const mine = ids.every(id => after(id) === me.id), theirs = ids.every(id => after(id) === them.id);
      if (mine && !E.ownsRealm(s, me.id, key)) lines.push({ good: true, text: `You would hold all of ${realm.name}: its tolls double, and you can build there.` });
      else if (theirs && !E.ownsRealm(s, them.id, key)) lines.push({ warn: true, text: `${them.name} would hold all of ${realm.name}: its tolls double, and ${them.name} can build there.` });
      else if (E.ownsRealm(s, me.id, key) && !mine) lines.push({ warn: true, text: `You would no longer hold all of ${realm.name}, so its tolls go back to normal.` });
      else { const n = ids.filter(id => after(id) === me.id).length; lines.push({ text: n ? `You would hold ${n} of the ${ids.length} stops in ${realm.name}.` : `You would hold no stop in ${realm.name} any more.` }); }
    }
    if (net) lines.push({ text: `You end up ${Math.abs(net).toLocaleString('en-US')} coins ${net > 0 ? 'better off' : 'down'}, at ${(me.cash + net).toLocaleString('en-US')}.` });
    return lines.length ? `<ul class="tfx">${lines.map(l => `<li class="${l.warn ? 'warn' : l.good ? 'good' : ''}">${esc(l.text)}</li>`).join('')}</ul>` : '';
  }

  offerCard(tr, me) {
    const s = this.state, from = E.getP(s, tr.from), list = (x) => esc(tradeList(x));
    const both = tr.give.passes && tr.want.passes && !tr.give.cash && !tr.want.cash && !tr.give.stops.length && !tr.want.stops.length && !tr.give.lanterns && !tr.want.lanterns;
    if (both) return `<div class="card offer"><h3>${esc(from.name)} offers a truce</h3><p><b>You get:</b> ${list(tr.give)} on ${esc(from.name)}’s stops</p><p><b>You give:</b> ${list(tr.want)} on yours</p><p class="muted">A landing there costs nothing until they are used up.</p>
      <div class="row"><button class="btn primary" data-act="tAccept" data-id="${tr.id}" data-as="${esc(me.id)}" ${s.auction ? 'disabled' : ''}>Accept</button><button class="btn ghost" data-act="tDecline" data-id="${tr.id}" data-as="${esc(me.id)}">Decline</button></div></div>`;
    return `<div class="card offer"><h3>${esc(from.name)} offers a trade</h3><dl class="deal"><div><dt>You get</dt><dd>${list(tr.give)}</dd></div><div><dt>You give</dt><dd>${list(tr.want)}</dd></div></dl>${this.tradeEffects(me, from, tr.give, tr.want)}
      <div class="row"><button class="btn primary" data-act="tAccept" data-id="${tr.id}" data-as="${esc(me.id)}" ${s.auction ? 'disabled' : ''}>Accept</button><button class="btn ghost" data-act="tDecline" data-id="${tr.id}" data-as="${esc(me.id)}">Decline</button></div></div>`;
  }

  // Has this house joined the bidding on the lot under the hammer? Joining is a tap on this phone; a house that has
  // already bid is in. Nobody is asked to answer an auction they do not want.
  bidding(a, pid) {
    const key = `${a.lot}:${a.stop}:${a.by}:${this.state.round}`;
    if (!this.joined || this.joined.key !== key) { this.joined = { key, ids: new Set() }; this.bidOn = null; }
    const yes = this.joined.ids.has(pid) || a.high === pid || (a.bidders || []).includes(pid);
    if (yes) this.bidOn = a.stop;
    return yes;
  }
  auctionCard(me) {
    const s = this.state, a = s.auction, st = STOPS[a.stop], hi = a.high ? E.getP(s, a.high) : null, min = E.minimumBid(a), one = s.omen === 'onebid';
    const who = this.io.local ? this.localSeats().filter(p => !p.bot && !p.out) : [me];
    let anyIn = false;
    const rows = who.map(p => {
      let body;
      const isIn = this.bidding(a, p.id), status = E.bidStatus(s, p.id);
      if (status === 'leading') body = '<p class="lead">You hold the high bid.</p>';
      else if (status === 'passed') body = '<p class="muted">Out of this one.</p>';
      else if (status === 'debt') body = '<p class="muted">Settle your debt first.</p>';
      else if (status === 'short' || status === 'closed') body = '<p class="muted">You cannot cover the next bid.</p>';
      else if (status === 'spent') body = `<p class="muted">Your one bid is in${hi ? `, and ${esc(hi.name)} has bid more` : ''}.</p>`;
      else if (!isIn) body = `<button class="btn primary big join" data-act="bidJoin" data-as="${esc(p.id)}" ${min > p.cash ? 'disabled' : ''}>Join the bidding</button>${min > p.cash ? '<p class="muted">You cannot cover the next bid.</p>' : ''}`;
      else {
        // Under One Bid there is no raising later, so the choices run up to the list price instead of a step or two above the last bid.
        const r5 = (v) => Math.round(v / 5) * 5, opts = one ? [...new Set([min, ...[0.25, 0.5, 0.75, 1].map(x => r5(st.price * x)).filter(v => v > min)])].filter((v, i) => i === 0 || v <= p.cash) : [min, min + 40, min + 90].filter((v, i) => i === 0 || v <= p.cash);
        body = `${!this.io.local && this.outbid === a.stop && hi ? `<p class="lead outbid">${esc(hi.name)} has outbid you at ${a.bid}.</p>` : ''}${this.coach(p, 'auction')}<div class="bids">${opts.map(v => `<button class="btn ${v === min ? 'primary' : 'ghost'}" data-act="bid" data-lot="${a.lot}" data-amt="${v}" data-as="${esc(p.id)}" ${v > p.cash ? 'disabled' : ''}>Bid ${v}<small style="display:block">${p.cash-v} left</small></button>`).join('')}<button class="btn ghost" data-act="pass" data-lot="${a.lot}" data-as="${esc(p.id)}">Pass on this lot</button></div>${one ? `<p class="muted onebid">${esc(OMENS.onebid.name)}: you bid once on this lot, so bid what it is worth to you.</p>` : ''}${min > p.cash ? '<p class="muted">You cannot cover the next bid.</p>' : ''}`;
      }
      if (isIn || a.high === p.id) anyIn = true;
      return `<div class="bidder">${who.length > 1 ? `<h4><span class="tok sm" style="--pc:${p.color}">${icon(p.sigil, 14)}</span>${esc(p.name)} <small>${money(p.cash)}</small></h4>` : ''}${body}</div>`;
    }).join('');
    const high = `<div class="high"><b class="auction-time"></b><span class="amt${a.high ? '' : ' none'}">${a.high ? money(a.bid) : 'No bids yet'}</span><span>${hi ? `led by ${esc(hi.name)}` : `opening bid ${RULES.minBid}`}</span></div>`;
    // A house that has not joined sees the lot in a few lines and one button. The full card is for the bidders.
    if (!anyIn) return `<div class="card auction slim" style="${bandStyle(st)}"><div class="lotpic">${stopArt(st.id, 'poster')}</div><small class="eyebrow">Auction</small><h2>${esc(st.name)}</h2><p class="muted">${esc(stopKind(st))} · list price ${st.price}</p>${high}<div class="clock"><i></i></div>${rows}<button class="btn link" data-act="stop" data-stop="${st.id}">See the tolls</button></div>`;
    return `<div class="card auction" style="${bandStyle(st)}"><div class="lotpic">${stopArt(st.id, 'poster')}</div><small class="eyebrow">Auction</small><h2>${esc(st.name)}</h2><p class="muted">${esc(stopKind(st))} · list price ${st.price}</p>
      ${high}<div class="clock"><i></i></div>${rows}<button class="btn link" data-act="stop" data-stop="${st.id}">See the tolls</button></div>`;
  }

  viewPlay(me) {
    const s = this.state, t = s.turn, cur = E.getP(s, t.p), mine = t.p === me.id, out = [];

    const moving = Date.now() < this.busyUntil;
    const nextUp = !me.out && s.turn && s.turn.p !== me.id && s.players.filter(p => !p.out).length > 2 && (E.upNext(s, s.turn.p, 1)[0] || {}).id === me.id; // this house plays after the one playing now
    if (s.paused) out.push(`<div class="card paused"><h2>Paused</h2><p class="muted">${s.pausedBy && E.getP(s, s.pausedBy) ? esc(E.getP(s, s.pausedBy).name) + ' paused the game.' : 'The game is paused at the big screen.'} Clocks are stopped.</p><button class="btn big" data-act="pause" data-on="0">Resume the game</button></div>`);


    if (me.bot && !this.io.local && !s.paused) out.push(`<div class="card auto"><h2>A bot is playing for you</h2><p class="muted">It takes your turns, bids and answers offers until you take over again.</p><button class="btn primary big" data-act="auto" data-id="${esc(me.id)}" data-on="0">Take back control</button></div>`);
    const before = out.length;
    if (s.paused) {
      // Nothing can be decided while the game is paused, so the phone offers only Resume.
    } else if (E.hasDebt(s, me.id)) {
      const owe = E.totalDebt(s, me.id), can = E.liquidationValue(s, me.id), d = s.debts.find(x => x.from === me.id);
      out.push(`<div class="card debt"><small class="eyebrow">Debt</small><h2>You owe ${owe}</h2><p>To ${esc(d.to === 'bank' ? 'the bank' : E.getP(s, d.to).name)}. You hold ${me.cash} and could raise ${can} in all.</p>
        ${can >= owe ? `<button class="btn primary big" data-act="raise">Raise the funds for me</button><p class="hint">This mortgages and sells the least valuable things first. To choose yourself, use Holdings.</p>` : `<p class="hint">Even selling everything will not cover this. A trade could still save you.</p><button class="btn danger big" data-act="bankrupt">${this.sureAt && Date.now() - this.sureAt < 8000 ? 'Tap again to confirm' : s.length === 'saga' ? 'Admit ruin and end the game' : 'Hand over your stops and start again'}</button><p class="hint">${s.length === 'saga' ? 'In a Saga the first player to be ruined ends the game, and the richest player wins.' : `The bank buys back your stops to pay what it can. You stay at the table with a grant of ${RULES.grant}.`}</p>`}<p class="hint due" hidden></p></div>`);
    } else if (s.auction && !moving) {
      out.push(this.auctionCard(me));
    } else if (moving) {
      // The dice stay on this card for the move they rolled. Anything else being shown on the big screen has no dice.
      const d = Date.now() < (this.diceUntil || 0) ? t.dice : null, rolling = !!d && Date.now() < (this.diceAt || 0);
      out.push(`<div class="card moving"><small class="eyebrow">${rolling ? (mine ? 'Rolling' : esc(cur.name) + ' rolls') : mine ? (d ? 'On the road' : 'On the big screen') : esc(cur.name)}</small>${d ? `<div class="dice ${rolling ? 'rolling' : 'landed'}"><span class="faces">${rolling ? d.map(() => die(1 + Math.floor(Math.random() * 6))).join('') : d.map(die).join('')}</span><b class="sum">${rolling ? '' : d.reduce((a, b) => a + b, 0)}</b></div>` : ''}<p class="muted">Watch the big screen.</p>${!mine && nextUp ? '<p class="upnext"><b>You are up next</b></p>' : ''}</div>`);
      if (rolling) this.tumbling(true);
    } else if (mine) {
      if (t.stage === 'roll' && this.rollTap && Date.now() - this.rollTap < 2500) {
        out.push(`<div class="card moving"><small class="eyebrow">Rolling</small><div class="dice rolling"><span class="faces">${Array.from({ length: diceFor(s.length) }, () => die(1 + Math.floor(Math.random() * 6))).join('')}</span><b class="sum"></b></div><p class="muted">Watch the big screen.</p></div>`);
        this.tumbling(true);
      } else if (t.stage === 'roll') {
        const three = diceFor(s.length) === 3;
        if (!t.rolls && me.recap && !this.io.local) out.push(this.sinceCard(me.recap));
        if (me.inMists) out.push(`<div class="card act"><small class="eyebrow">Lost in the Mist</small><h2>Find your way out</h2><p class="muted">Roll ${three ? 'any pair' : 'doubles'} to walk free. Try ${me.mistTurns + 1} of 3. After the third you pay a guide and move on.</p>
          <button class="btn primary big" data-act="roll">Roll for ${three ? 'a pair' : 'doubles'}</button>
          <div class="row"><button class="btn ghost" data-act="bail" ${me.cash < RULES.bail ? 'disabled' : ''}>Pay a guide ${RULES.bail}</button>${me.lanterns ? '<button class="btn ghost" data-act="lantern">Use a Lantern</button>' : ''}</div><p class="hint due" hidden></p></div>`);
        else { const canBuildNow = E.stopsOf(s, me.id).some(id => !E.whyNotBuild(s, me.id, id)); out.push(`<div class="card act"><small class="eyebrow">${t.rolls ? (three ? 'Triples' : 'Doubles') : 'Your turn'}</small>${this.coach(me, 'roll')}<button class="btn primary roll${this.arrived(`${s.round}:${me.id}:${t.rolls}`) ? ' enter' : ''}" data-act="roll">${icon('dice', 34)}<span>${t.rolls ? 'Roll again' : 'Roll the dice'}</span></button><p class="hint">${this.shakeOn() ? 'Shake your phone to roll, or tap. ' : ''}You can build or trade before you roll.</p>${canBuildNow ? this.coach(me, 'build') + '<button class="btn ghost big" data-act="tab" data-tab="deeds">Build first</button>' : ''}<p class="hint due" hidden></p></div>`); }
      } else if (t.stage === 'card') {
        const deck = t.card && t.card.deck === 'favor' ? 'Favor' : 'Fate';
        out.push(`<div class="card act flipcard"><small class="eyebrow">Your turn</small><button class="cardback ${deck.toLowerCase()}" data-act="flip" aria-label="Turn the ${deck} card over"><i>${icon(deck === 'Fate' ? 'fate' : 'favor', 54)}</i><b>${deck}</b></button><button class="btn primary big" data-act="flip">Turn it over</button><p class="hint">It turns itself over if you leave it.</p></div>`);
      } else if (t.stage === 'buy') {
        const st = STOPS[t.offer], short = me.cash < st.price;
        out.push(this.stopCard(st.id, `${this.purchaseHint(me, st)}<div class="row"><button class="btn primary" data-act="buy" ${short ? 'disabled' : ''}>Claim for ${st.price}</button><button class="btn ghost" data-act="decline">Send to auction</button></div>${short ? '<p class="hint">You are short. Mortgage something in Holdings, or let it go to auction.</p>' : ''}<p class="hint due" hidden></p>`));
      } else if (t.stage === 'gate') {
        // On most nights these are the other Waygates this house holds. Under Open Gates they are all the others, and
        // each says whose it is, because the house will be settled wherever it arrives.
        const gates = E.gateChoices(s, me.id), whose = (g) => { const o = s.owned[g]; return !o ? 'unclaimed' : o.o === me.id ? 'yours' : E.tollFree(s, g) ? 'mortgaged' : `${E.getP(s, o.o).name}, toll ${E.landingQuote(s, me.id, g, 7).amount}`; };
        out.push(`<div class="card act"><small class="eyebrow">${t.open ? esc(OMENS.gates.name) : 'Your Waygate'}</small><h2>Step through?</h2><p class="muted">${t.open ? 'Stop here, or step through to any other Waygate and be settled there instead.' : 'Step straight through to another Waygate you hold.'} No Firstlight Stipend for the shortcut.</p>${gates.map(g => `<button class="btn ghost big" data-act="gate" data-to="${g}">${icon('gate', 20)} ${esc(STOPS[g].name)}<small>in the ${SIDES[sideOf(g)].short}${t.open ? ` · ${esc(whose(g))}` : ''}</small></button>`).join('')}<button class="btn primary big" data-act="stay">Stay here</button><p class="hint due" hidden></p></div>`);
      } else if (t.stage === 'done') {
        const canBuild = E.stopsOf(s, me.id).some(id => !E.whyNotBuild(s, me.id, id));
        const idle = !E.canImprove(s, me.id) && !s.trades.some(x => x.to === me.id); // the host ends this turn by itself
        out.push(`<div class="card act"><small class="eyebrow">Your turn</small>${idle ? '<p class="muted">Nothing left to decide, so your turn ends by itself.</p><button class="btn ghost" data-act="endTurn">End it now</button>' : `${canBuild ? this.coach(me, 'build') : ''}<button class="btn primary big" data-act="endTurn">End your turn</button>${canBuild ? '<button class="btn ghost big" data-act="tab" data-tab="deeds">Build first</button>' : ''}<p class="hint due" hidden></p>`}</div>`);
      } else if (t.stage === 'debt') {
        out.push(`<div class="card wait"><p>Waiting for ${esc(s.debts.map(x => E.getP(s, x.from).name).join(', '))} to raise funds.</p></div>`);
      }
    } else {
      const what = s.debts.length ? `${esc(s.debts.map(x => E.getP(s, x.from).name).join(', '))} must raise funds` : t.stage === 'buy' ? `Deciding on ${esc(STOPS[t.offer].name)}` : t.stage === 'card' ? 'Has a card to turn over' : t.stage === 'roll' ? 'About to roll' : 'Wrapping up';
      out.push(`<div class="card wait"><span class="tok lg" style="--pc:${cur.color}">${icon(cur.sigil, 30)}</span><div><small class="eyebrow">Now playing</small><h2>${esc(cur.name)}</h2><p class="muted">${what}</p>${nextUp ? '<p class="upnext"><b>You are up next</b></p>' : ''}</div></div>`);
    }
    // Whatever this house has to press now goes to the bottom of the screen, under the thumb: the dice, a decision, a bid, a debt.
    // A card with nothing on it to press (the dice on their way, a wait) stays up under the header where it is read.
    if (!s.paused && out.length > before && (mine || E.hasDebt(s, me.id) || (s.auction && !moving)) && /<button/.test(out[out.length - 1])) out[out.length - 1] = out[out.length - 1].replace(/class="/, 'class="mainact ');
    if (!s.auction && !moving && !s.paused) {
      if (!(mine && (t.stage === 'card' || t.stage === 'buy'))) {
        const last = this.myCard(me); if (last) out.push(last);
      }
      for (const tr of s.trades.filter(x => x.to === me.id)) out.push(this.offerCard(tr, me));
    }
    if (!s.paused && !moving && !s.auction && !(mine && t.stage === 'buy')) out.push(`<button class="here" data-act="stop" data-stop="${me.pos}" style="${bandStyle(STOPS[me.pos])}">${icon(stopGlyph(STOPS[me.pos]), 20)}<span>You are at <b>${esc(STOPS[me.pos].name)}</b>, in the ${SIDES[sideOf(me.pos)].short}</span><i>details</i></button>`);
    if (s.auction || s.paused) return out.join('');
    if (s.goals && !moving) {
      const pin = (this.pins || {})[me.id], goal = s.goals.find(g => g.id === pin);
      const progress = goal && E.goalAt(s, me.id, goal);
      const overview = goal ? esc(goalShort(goal)) + ' · ' + (E.wonGoal(goal, me.id) ? 'Won' : E.barred(s,me.id) ? 'Blocked by buildings' : progress.n + '/' + progress.of)
        : 'Goals · ' + (E.goalsOpen(s) ? E.goalsWon(s,me.id) + ' of ' + s.goals.length + ' won' : 'pay from round ' + E.goalsOpenAt(s));
      out.push(`<details class="fold" data-fold="goals"><summary>${overview}</summary><div class="card goals">${goalBoard(s, me.id, this.goalShown || null)}</div>
        <p class="hint">Pin one goal to follow on this phone.</p><div class="pins">${s.goals.map(g => `<button class="btn ghost sm" data-act="pinGoal" data-goal="${g.id}" aria-pressed="${g.id === pin}">${g.id === pin ? 'Unpin: ' : ''}${esc(goalShort(g))}</button>`).join('')}</div></details>`);
    }
    if (!moving) out.push(`<details class="fold" data-fold="history"><summary>Recent moves</summary><ul class="log">${s.log.slice(-5).reverse().map(l => `<li class="k-${l.kind}">${esc(l.text)}</li>`).join('')}</ul></details>`);
    return out.join('');
  }

  viewDeeds(me) {
    const s = this.state, mine = E.stopsOf(s, me.id), build = E.mayBuild(s, me.id), liq = E.mayLiquidate(s, me.id);
    if (!mine.length) return `<div class="center-msg small"><h2>No holdings yet</h2><p>Land on an unclaimed stop to claim it, or win one at auction.</p></div>`;
    const groups = [];
    for (const [key, realm] of Object.entries(REALMS)) { const ids = REALM_STOPS[key].filter(id => mine.includes(id)); if (ids.length) groups.push({ title: realm.name, ids, whole: E.ownsRealm(s, me.id, key), size: REALM_STOPS[key].length }); }
    const other = mine.filter(id => STOPS[id].type !== 'hold'); if (other.length) groups.push({ title: 'Waygates and Works', color: '#e9c46a', ids: other });
    // The first building closes tonight's goals to this house, so say so before it is built, not after.
    const stillOpen = (s.goals || []).filter(g => !E.wonGoal(g, me.id) && GOALS[g.id]).map(g => goalShort(g));
    const warn = stillOpen.length && !E.barred(s, me.id) && groups.some(g => g.whole) ? `<p class="hint goalwarn">A player with a building can’t win tonight’s goals. Still open to you: ${esc(stillOpen.join('; '))}.</p>` : '';
    const btn = (act, id, label, why, ok) => `<button class="btn sm ${act === 'build' || act === 'unmortgage' ? 'primary' : 'ghost'}" data-act="${act}" data-stop="${id}" ${why || !ok ? 'disabled' : ''} title="${esc(why || '')}">${label}</button>`;
    return `<p class="worth">Net worth ${money(E.netWorth(s, me.id))} <small>${build ? 'You can build now.' : liq ? 'You can sell and mortgage now.' : 'Build on your own turn.'}</small></p>` + (groups.some(g => g.size && !g.whole) ? '<p class="whynot realmhint">Hold every stop of a realm to double its tolls and build there.</p>' : '') + warn + groups.map(g => `<section class="realm" style="${g.size ? bandStyle(STOPS[g.ids[0]]) : `--c:${g.color}`}"><h3>${esc(g.title)}${g.size ? `<small>${g.whole ? 'whole realm' : `${g.ids.length} of ${g.size}`}</small>` : ''}</h3>
      ${g.ids.map(id => {
        const st = STOPS[id], o = s.owned[id];
        const state = o.m ? 'mortgaged' : st.type === 'hold' ? (o.lv ? LEVEL_NAMES[o.lv].toLowerCase() : 'no buildings') : '';
        const acts = [], whys = [];
        const add = (act, label, why, ok) => { acts.push(btn(act, id, label, why, ok)); if (ok && why) whys.push(why); };
        if (st.type === 'hold' && g.whole && !o.m) { add('build', `Build ${E.buildCost(st)}`, E.whyNotBuild(s, me.id, id), build); if (o.lv) add('sell', `Sell +${E.sellValue(st)}`, E.whyNotSell(s, me.id, id), liq); }
        if (o.m) add('unmortgage', `Lift ${E.unmortgageCost(st, s)}`, E.whyNotUnmortgage(s, me.id, id), build);
        else if (!o.lv) add('mortgage', `Mortgage +${E.mortgageValue(st)}`, E.whyNotMortgage(s, me.id, id), liq);
        const whyOff = (build || liq) ? whys.find(Boolean) : '';
        return `<div class="deed ${o.m ? 'mort' : ''}"><button class="name" data-act="stop" data-stop="${id}"><b>${esc(st.name)}</b><small>${E.tollFree(s, id) ? 'no toll' : `toll ${st.type === 'works' ? E.tollNow(s, id, 1) + '× roll' : E.tollNow(s, id)}`}${state ? ' · ' + state : ''}</small></button><div class="acts">${acts.join('')}</div>${whyOff ? `<p class="whynot">${esc(whyOff)}</p>` : ''}</div>`;
      }).join('')}</section>`).join('');
  }

  viewTrade(me) {
    const s = this.state, out = [];
    for (const tr of s.trades.filter(x => x.to === me.id)) out.push(this.offerCard(tr, me));
    for (const tr of s.trades.filter(x => x.from === me.id)) out.push(`<div class="card offer sent"><p>Your offer to <b>${esc(E.getP(s, tr.to).name)}</b> is waiting for an answer.</p><button class="btn ghost" data-act="tDecline" data-id="${tr.id}">Withdraw</button></div>`);
    const others = s.players.filter(p => p.id !== me.id && !p.out);
    if (!this.draft) {
      out.push(`<h3>Propose a trade</h3><div class="pick">${others.map(p => `<button class="btn ghost big" data-act="tradeWith" data-id="${esc(p.id)}"><span class="tok sm" style="--pc:${p.color}">${icon(p.sigil, 14)}</span>${esc(p.name)}<small>${E.stopsOf(s, p.id).length} ${E.stopsOf(s, p.id).length === 1 ? 'stop' : 'stops'} · ${p.cash.toLocaleString('en-US')} coins</small></button>`).join('')}</div>`);
      return out.join('');
    }
    const d = this.draft, them = E.getP(s, d.to);
    // What is already promised: on the "give" side the passages they hold on my stops, on the "get" side mine on theirs.
    const held = (key) => (key === 'give' ? E.passesOn(s, them.id, me.id) : E.passesOn(s, me.id, them.id));
    const passTimes = (n) => (n === 1 ? 'once' : `${['', '', 'two', 'three', 'four', 'five'][n]} times`);
    // Truces and free passage open from one button, so a plain swap of stops and coins stays a short form.
    const more = !!(d.more || d.give.passes || d.want.passes);
    const side = (who, key, title) => {
      const ids = E.stopsOf(s, who.id), x = d[key];
      const chips = ids.map(id => { const st = STOPS[id], o = s.owned[id], locked = st.type === 'hold' && REALM_STOPS[st.realm].some(r => s.owned[r] && s.owned[r].lv > 0); return `<button class="tchip ${x.stops.includes(id) ? 'on' : ''}" style="${bandStyle(st)}" data-act="tStop" data-side="${key}" data-stop="${id}" ${locked ? 'disabled title="Sell the buildings in this realm first."' : ''}>${esc(st.name)}${o.m ? ' (mortgaged)' : ''}</button>`; }).join('') || '<p class="muted">No holdings.</p>';
      return `<section class="tside"><h4>${title}</h4><div class="tchips">${chips}</div>
        <div class="stepper"><span>Coins</span><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="-50">−50</button><b class="num">${x.cash}</b><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="10">+10</button><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="50">+50</button><button class="btn sm ghost" data-act="tCash" data-side="${key}" data-by="200">+200</button></div>
        ${more ? `<div class="stepper passrow"><span>Free passage</span>${[0, ...RULES.passChoices].map(n => `<button class="btn sm ${x.passes === n ? 'primary' : 'ghost'}" data-act="tPass" data-side="${key}" data-n="${n}" ${n && held(key) + n > RULES.passMax ? 'disabled' : ''}>${n || 'None'}</button>`).join('')}</div>` : ''}
        ${x.passes ? `<p class="hint passhint">${key === 'give' ? `${esc(them.name)} may land on your stops ${passTimes(x.passes)} and pay no toll.` : `You may land on ${esc(them.name)}’s stops ${passTimes(x.passes)} and pay no toll.`}${held(key) ? ` ${key === 'give' ? 'They hold' : 'You hold'} ${held(key)} already.` : ''}</p>` : ''}
        ${who.lanterns ? `<div class="stepper"><span>Lanterns</span><button class="btn sm ghost" data-act="tLantern" data-side="${key}" data-by="-1">−</button><b class="num">${x.lanterns}</b><button class="btn sm ghost" data-act="tLantern" data-side="${key}" data-by="1">+</button></div>` : ''}</section>`;
    };
    const empty = (x) => !x.cash && !x.stops.length && !x.lanterns && !x.passes;
    const truce = `<div class="truce"><span>Truce</span>${RULES.passChoices.map(n => `<button class="btn sm ${d.give.passes === n && d.want.passes === n ? 'primary' : 'ghost'}" data-act="tTruce" data-n="${n}" ${Math.max(held('give'), held('want')) + n > RULES.passMax ? 'disabled' : ''}>${n} each</button>`).join('')}<small>Free passage both ways: land on each other’s stops that many times and pay nothing.</small></div>`;
    out.push(`<div class="card composer"><h3>Trade with ${esc(them.name)}<button class="x" data-act="tradeClear" aria-label="Cancel">×</button></h3>${more ? truce : ''}${side(me, 'give', 'You give')}${side(them, 'want', 'You get')}
      ${more ? '' : '<button class="btn ghost big tmore" data-act="tMore">Add a truce or free passage</button>'}
      ${empty(d.give) && empty(d.want) ? '' : `<div class="deal-box"><h4>The offer, in short</h4><dl class="deal"><div><dt>You give</dt><dd>${esc(tradeList(d.give))}</dd></div><div><dt>You get</dt><dd>${esc(tradeList(d.want))}</dd></div></dl>${this.tradeEffects(me, them, d.want, d.give)}</div>`}
      <button class="btn primary big" data-act="tSend" ${(empty(d.give) && empty(d.want)) || s.auction ? 'disabled' : ''}>Send the offer</button>${s.auction ? '<p class="hint">Offers wait until the auction is over.</p>' : empty(d.give) && empty(d.want) ? '<p class="hint">Tap a stop or add coins on either side first.</p>' : ''}${them.bot ? '<p class="hint">Bots answer at once. They rarely give away the last stop of a realm cheaply.</p>' : ''}</div>`);
    return out.join('');
  }

  // The Table tab: the big screen's speed and pause, and every house's standing. The board itself is on the big
  // screen, so the phone does not repeat it.
  viewTable(me) {
    const s = this.state;
    const top = E.richest(s); // the house worth most right now, as the big screen's crown shows
    const houses = s.players.map(p => `<li class="${p.out ? 'out' : ''}"><span class="tok" style="--pc:${p.color}">${icon(p.sigil, 20)}</span><b>${esc(p.name)}</b><small>${p.out ? 'folded' : `${E.stopsOf(s, p.id).length} ${E.stopsOf(s, p.id).length === 1 ? 'stop' : 'stops'} · worth ${E.netWorth(s, p.id).toLocaleString('en-US')}`}${!p.out && top === p.id ? ' · richest' : ''}${p.bot && !p.out ? ' · bot' : ''}${!p.out && E.capOn(s, p.id) ? `<em class="passnote">Toll ceiling: no more than ${E.capOn(s, p.id)} until the end of round ${s.cap.until}, set when this player was richest</em>` : ''}${p.id !== me.id && !p.out && (E.passesOn(s, me.id, p.id) || E.passesOn(s, p.id, me.id)) ? `<em class="passnote">Free passage: you ${E.passesOn(s, me.id, p.id)} on theirs, they ${E.passesOn(s, p.id, me.id)} on yours</em>` : ''}</small><span>${p.out ? '' : money(p.cash)}</span>${this.isCaptain() && !p.out && !String(p.id).startsWith('bot-') && p.id !== me.id ? `<button class="btn sm ghost" data-act="auto" data-id="${esc(p.id)}" data-on="${p.bot ? '0' : '1'}">${p.bot ? 'Hand back' : 'Autopilot'}</button>` : ''}</li>`).join('');
    const ctl = `<div class="tablectl">${this.isCaptain() ? `<div class="segs"><span>Speed</span>${this.speedSegs()}</div><div class="segs jing"><span>Jingles</span><div class="trio">${this.jingleSegs()}</div></div>` : `<p class="hint">Speed of the big screen: ${RULES.speeds[s.speed || 'slow'].label}. The host phone can change it.</p>`}<button class="btn ${s.paused ? 'primary' : ''}" data-act="pause" data-on="${s.paused ? '0' : '1'}">${s.paused ? 'Resume the game' : 'Pause the game'}</button></div>`;
    // The host phone can make the round now being played the last one, and call that off again.
    const final = !!s.maxRounds && s.round >= s.maxRounds, armed = this.sureLast && Date.now() - this.sureLast < 8000;
    const last = !this.isCaptain() || s.phase !== 'playing' ? '' : s.called ? `<div class="lastctl"><button class="btn" data-act="lastRound" data-on="0">Call off the last round</button><p class="hint">You called this round the last. Calling it off puts the game back to ${s.called.was ? 'round ' + s.called.was : 'no round limit'}.</p></div>`
      : final ? '' : `<div class="lastctl"><button class="btn ${armed ? 'danger' : 'ghost'}" data-act="lastRound" data-on="1">${armed ? 'Tap again: the game ends after this round' : 'Call the last round'}</button><p class="hint">Need to stop early? Every player finishes this round, then the richest player wins, with the usual chart and awards.</p></div>`;
    // How to play, and this phone's own settings, used to be a fifth tab. They are a fold here now.
    const rules = `<details class="fold" data-fold="rules"${this.tab === 'rules' ? ' open' : ''}><summary>How to play</summary>${this.viewRules()}</details>`;
    return `${ctl}${this.soundCtl()}${last}<h3>Players</h3><ul class="seatlist wide">${houses}</ul>${rules}${this.io.local ? '' : this.textCtl()}${this.screenCtl()}${this.hostTakeCtl()}
      <div class="row end"><button class="btn link" data-act="auto" data-id="${esc(me.id)}" data-on="${me.bot ? '0' : '1'}">${me.bot ? 'Take back control' : 'Let a bot play for me'}</button><button class="btn link" data-act="leave">Leave the table</button></div>`;
  }

  renderSheet() {
    if (!this.sheet || !this.state) { this.$sheet.hidden = true; this.$sheet.innerHTML = ''; return; }
    this.$sheet.hidden = false;
    const s = this.state, me = this.actor(), sheet = this.sheet;
    const close = () => { this.sheet = null; this.renderSheet(); };
    let inner;
    if (sheet.practice) inner = this.practiceTurn(sheet.practice);
    else if (sheet.raise) {
      if (!me || me.id !== sheet.raise || !E.hasDebt(s, me.id) || s.paused) return close();
      const plan = JSON.parse(sheet.plan);
      if (JSON.stringify(E.raisePreview(s,me.id)) !== sheet.plan) return close();
      inner = `<h2>Raise funds</h2><p>${me.cash} in cash · ${plan.due} owed</p>
        ${plan.lines.map(line => `<p>${esc(line)}</p>`).join('')}
        <b>${plan.left} left after payment</b><button class="btn primary big" data-act="raise" ${plan.left < 0 ? 'disabled' : ''}>Confirm and pay</button>`;
    } else if (sheet.build != null) {
      const id = sheet.build, st = STOPS[id];
      if (!me || me.id !== sheet.pid || sheet.ver !== s.v || E.whyNotBuild(s,me.id,id)) return close();
      const projected = {...s, owned:{...s.owned,[id]:{...s.owned[id],lv:s.owned[id].lv+1}}};
      inner = `<h2>Build at ${esc(st.name)}?</h2><b>Base toll ${E.tollNow(s,id)} → ${E.tollNow(projected,id)} · ${me.cash-E.buildCost(st)} cash left</b>
        <p>While you have buildings, you cannot win new goals. You keep any prizes already won.</p>
        <p>${s.goals.filter(g=>!E.wonGoal(g,me.id)).map(g=>esc(goalShort(g))).join(' · ')}</p>
        <button class="btn primary big" data-act="build" data-stop="${id}">Build for ${E.buildCost(st)}</button>`;
    } else inner = this.sheet.rules ? `<p class="tableline">${esc(tableLine(this.state))}</p><div class="rulebook">${rulesHtml()}</div>` : this.stopCard(this.sheet.stop);
    const id = sheet.stop, deed = s.owned && s.owned[id];
    if (deed && me && !me.out && !s.paused && !s.auction && !this.draft && deed.o !== me.id && !(REALM_STOPS[STOPS[id].realm] || []).some(n => s.owned[n] && s.owned[n].lv)) {
      inner += `<button class="btn primary" data-act="wantStop" data-stop="${id}" data-id="${esc(deed.o)}">Draft a trade for this stop</button>`;
    }
    if (this.shownSheet === sheet && this.$sheet.firstChild && (sheet.rules || sheet.practice)) return;
    const old = this.$sheet.querySelector('.sheet-body'), scroll = old && this.shownSheet === sheet ? old.scrollTop : 0;
    this.shownSheet = sheet;
    this.$sheet.innerHTML = `<div class="sheet-back" data-act="closeSheet"></div><div class="sheet-body">${inner}<button class="btn ghost big" data-act="closeSheet">${sheet.practice ? 'Back to lobby' : 'Close'}</button></div>`;
    this.$sheet.querySelector('.sheet-body').scrollTop = scroll;
  }

  practiceTurn(step) {
    const st = STOPS[4], cash = RULES.startCash, bid = 75;
    const next = (to, label, style = 'primary') => `<button class="btn ${style} big" data-act="practice" data-step="${to}">${label}</button>`;
    const title = '<small class="eyebrow">Practice · Only on this device</small>';
    if (step === 'roll') return title + `<h2>Finish with the highest net worth</h2><p>Count cash, property and buildings, less debts. Goals earn extra cash.</p><b>Cash ${cash} · Worth ${cash}</b>${next('buy','Roll the dice')}`;
    if (step === 'buy') return title + `<h2>You rolled 4 · ${esc(st.name)}</h2><p>Claim it and collect a base toll of ${st.rent[0]} when another player lands here. Or let everyone bid, including you.</p>${next('claim','Claim for '+st.price)}${next('auction','Send to auction','ghost')}`;
    if (step === 'auction') return title + `<h2>A bot bids 65</h2><p>Highest bid wins. Pass and you’re out for this lot.</p>${next('won','Bid '+bid)}${next('pass','Pass','ghost')}`;
    const paid = step === 'claim' ? st.price : step === 'won' ? bid : 0;
    return title + `<h2>${step === 'won' ? 'Your bid wins' : paid ? 'Property claimed' : 'The bot wins'}</h2><b>Cash ${cash-paid} · Worth ${cash-paid+(paid ? st.price : 0)}</b><p>${paid ? 'The stop counts at its list price. Collect the whole realm to double the base toll.' : 'You keep your cash. Landing here can now cost you a toll.'}</p>${next('roll','Try another turn','ghost')}`;
  }
}
