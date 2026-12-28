// The board is one strip of road seen from the side. The Above stands on top of it, the Below hangs
// beneath it, and every stop sits in the same column as its twin. Travel is always left to right.
// At the right-hand end the strip makes its half twist: a token riding the top goes off the edge and
// comes back in on the left along the underside, and the other way round.
// An SVG holds the two skies and the strip, so it stays sharp at any size. Tiles and tokens are DOM.
import { STOPS, N, HALF_N, RULES, REALMS, REALM_STOPS, SIDES, sideOf, bandStyle, stopGlyph } from './data.js?v=ec1a66da';
import { tollNow, tollFree } from './engine.js?v=ec1a66da';
import { icon, lumen, esc } from './icons.js?v=ec1a66da';
import { stopArt } from './art.js?v=ec1a66da';

export const W = 1920, H = 1080;
const X0 = 34, PITCH = 98, TILE_W = 92;       // eighteen columns, one per pair of twins
const TILE_H = 246, LANE = 64;                // a tile, and one face of the strip (the road gave 20px of each face to the stops)
export const ROAD_Y = 594;                    // the fold: the top face is above this line, the underside below it
const TOP_Y = ROAD_Y - LANE - TILE_H, LOW_Y = ROAD_Y + LANE;
export const TWIST_X = X0 + HALF_N * PITCH - 4;      // where the tiles end and the twist begins
const DAY = '#bfe1e6', NIGHT = '#1c1f45', INK = '#1d2038', ROAD_DAY = '#e6d9a8', ROAD_NIGHT = '#3d4375', BONE = '#fbf6e9';

// ---------- where each stop sits ----------
export function cellOf(i) {
  const k = i % HALF_N, below = i >= HALF_N, x = X0 + k * PITCH;
  return { x, y: below ? LOW_Y : TOP_Y, w: TILE_W, h: TILE_H, cx: x + TILE_W / 2, cy: ROAD_Y + (below ? LANE / 2 : -LANE / 2), below, k };
}
export const stopPoint = (i) => { const c = cellOf(i); return { x: c.cx, y: c.cy }; };

// One strand of the twist: a face of the strip turning over, from its own lane across to the other one. The
// crossing is finished just inside the right-hand edge, so both faces are seen arriving on the far side.
const TW0 = TWIST_X + 4, TW1 = W - 6;
function strand(down, n = 28) {
  const dir = down ? -1 : 1, pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ x: TW0 + t * (TW1 - TW0), y: ROAD_Y + dir * (LANE / 2) * Math.cos(Math.PI * t), t }); }
  return pts;
}
// The road between two neighbouring stops, as points to travel through. Across the twist the list holds a
// break: the token leaves by the right-hand edge and comes back in on the left.
export function route(a, b) {
  const fwd = b === (a + 1) % N, lo = fwd ? a : b, hi = fwd ? b : a;
  if (hi % HALF_N !== 0) return [stopPoint(a), stopPoint(b)];
  // lo is the last stop of one side (17 or 35) and hi the first stop of the other (18 or 0).
  const out = [stopPoint(lo), ...strand(lo < HALF_N).map(p => ({ x: p.x, y: p.y })), { x: W + 50, y: stopPoint(hi).y }, { x: -44, y: stopPoint(hi).y, jump: true }, stopPoint(hi)];
  if (fwd) return out;
  const back = out.map(p => ({ x: p.x, y: p.y })).reverse(); back[2].jump = true; // the break moves with the direction of travel
  return back;
}

// ---------- the printed board ----------
const path = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
// The twist is the strip turning over about its fold. Each face narrows to nothing where the strip is edge-on
// and opens again on the other side of the fold, so the two faces change places without overlapping.
// `edge` is the outer edge of a face, `strand` (above) the middle of it, where a token rides.
function edge(down, n = 28) {
  const dir = down ? -1 : 1, pts = [{ x: TW0 - 3, y: ROAD_Y + dir * LANE }];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ x: TW0 + t * (TW1 - TW0), y: ROAD_Y + dir * LANE * Math.cos(Math.PI * t) }); }
  pts.push({ x: W + 8, y: ROAD_Y - dir * LANE });
  return pts;
}
function face(down, fill, arrow) {
  // The arrow sits where the face has opened out again, level with the arrows of the lane it has become.
  return `<path d="${path(edge(down))}L${W + 8} ${ROAD_Y}L${TW0 - 3} ${ROAD_Y}z" fill="${fill}"/>
    <path d="M${W - 23} ${ROAD_Y + (down ? 1 : -1) * LANE / 2 - 9}l8 9l-8 9" fill="none" stroke="${arrow}" stroke-opacity=".55" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function boardSvg() {
  const top = ROAD_Y - LANE, bot = ROAD_Y + LANE;
  let s = `<svg class="map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">`;
  s += `<rect width="${W}" height="${ROAD_Y}" fill="${DAY}"/><rect y="${ROAD_Y}" width="${W}" height="${H - ROAD_Y}" fill="${NIGHT}"/>`;
  // A sun over the twist and a moon under it, printed flat.
  s += `<g class="sun"><circle cx="${W - 62}" cy="${TOP_Y + 62}" r="44" fill="#fbf0c3"/><circle cx="${W - 62}" cy="${TOP_Y + 62}" r="30" fill="#f6c94c"/></g>`;
  s += `<path class="moon" d="M${W - 48} ${LOW_Y + 122}a34 34 0 1 0 14 64a27 27 0 0 1-14-64z" fill="#e8e2f6"/>`;
  for (const [x, y, r] of [[W - 100, LOW_Y + 112, 3], [W - 20, LOW_Y + 206, 2.4], [W - 106, LOW_Y + 200, 2], [W - 24, LOW_Y + 100, 2], [16, LOW_Y + 40, 2.2], [20, LOW_Y + 170, 1.8], [12, LOW_Y + 270, 2.4], [W - 70, H - 30, 2]]) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#e8e2f6"/>`;
  // The strip itself: the day face on top, the night face beneath, one fold between them.
  s += `<rect x="-4" y="${top}" width="${TW0 + 4}" height="${LANE}" fill="${ROAD_DAY}"/><rect x="-4" y="${ROAD_Y}" width="${TW0 + 4}" height="${LANE}" fill="${ROAD_NIGHT}"/>`;
  s += `<path d="M-4 ${top}H${TW0}M-4 ${bot}H${TW0}M-4 ${ROAD_Y}H${TW0}" stroke="${INK}" stroke-width="3" fill="none"/>`;
  // The twist: each face keeps its colour as the strip turns over, so the eye can follow the top going
  // under and the underside coming up. They reach the edge having changed places.
  s += face(false, ROAD_NIGHT, '#dfe3ff') + face(true, ROAD_DAY, INK);
  s += `<path d="${path(edge(false))}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="${path(edge(true))}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M${TW0 - 3} ${ROAD_Y}H${W + 8}" stroke="${INK}" stroke-width="3" fill="none"/>`;
  // One cell per stop on each face, with an arrow at every join: the same direction on both.
  for (let k = 0; k <= HALF_N; k++) {
    const x = X0 + k * PITCH - 3;
    for (const [cy, col] of [[ROAD_Y - LANE / 2, INK], [ROAD_Y + LANE / 2, '#dfe3ff']]) {
      s += `<path d="M${x - 5} ${cy - 9}l8 9l-8 9" fill="none" stroke="${col}" stroke-opacity=".55" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  }
  return s + '</svg>';
}

// A small picture of the board for the start page and the lobby: a few posters above a strip, their twins below.
export function miniBoard(ids = [1, 4, 8, 10, 12, 15, 16, 17]) {
  const row = (off) => ids.map(i => `<div class="mb-tile ${off ? 'below' : 'above'}" style="${bandStyle(STOPS[i + off])}">${stopArt(i + off, 'poster')}</div>`).join('');
  return `<div class="miniboard" aria-hidden="true"><div class="mb-row">${row(0)}</div><div class="mb-strip"><i></i><i></i></div><div class="mb-row">${row(HALF_N)}</div></div>`;
}

// ---------- board DOM ----------
// A word or two under the stops nobody can own, kept short so they can be set large.
const FOOT = { start: `collect ${RULES.stipend}`, favor: 'draw a card', fate: 'draw a card', mists: 'just passing', exchange: 'auction', fogwall: 'to the Mist' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Where up to eight tokens stand inside one cell of the road.
const SPOTS = [
  [[0, 0]],
  [[-22, 0], [22, 0]],
  [[-22, -14], [22, -14], [0, 15]],
  [[-21, -15], [21, -15], [-21, 15], [21, 15]],
  [[-29, -15], [0, -15], [29, -15], [-15, 15], [15, 15]],
  [[-29, -15], [0, -15], [29, -15], [-29, 15], [0, 15], [29, 15]],
  [[-33, -15], [-11, -15], [11, -15], [33, -15], [-22, 15], [0, 15], [22, 15]],
  [[-33, -15], [-11, -15], [11, -15], [33, -15], [-33, 15], [-11, 15], [11, 15], [33, 15]],
];
const SIZES = ['s1', 's2', 's3', 's3', 's5', 's5', 's7', 's7'];

// Small cut-paper buildings in the existing 34px band. No overlays on the artwork or toll.
export function skyline(level) {
  if (!level) return '';
  const fort = level >= 5;
  const lodge = '<i><svg viewBox="0 0 14 20" aria-hidden="true"><path fill="#fff1ce" d="M1 9h12v10H1z"/><path fill="#cc8659" stroke="none" d="M9 9h4v9H9z"/><path fill="var(--oc)" d="M.5 10 7 2l6.5 8z"/><path fill="#28334f" stroke="none" d="M5 13h4v6H5z"/></svg></i>';
  const fortArt = '<svg viewBox="0 0 36 26" width="36" height="26" aria-hidden="true"><path fill="#ffedbe" d="M10 24V9h16v15z"/><path fill="var(--oc)" d="M9 10 18 1l9 9z"/><path fill="#ce9465" d="M2 24V8h3v3h3V8h3v16zm23 0V8h3v3h3V8h3v16z"/><path fill="#28334f" d="M15 24v-6q3-6 6 0v6zm2-12h2v2h-2z"/></svg>';
  return `<span class="pips estate${fort ? ' citadel' : ''}" role="img" aria-label="${fort ? 'Citadel' : level + (level === 1 ? ' lodge' : ' lodges')}">${fort ? fortArt : lodge.repeat(level)}</span>`;
}

export class Board {
  constructor(root) {
    this.root = root; this.stopEls = []; this.tokenEls = {}; this.shown = {}; this.gone = new Set(); this.moving = null;
    root.insertAdjacentHTML('beforeend', boardSvg());

    // The two sides are named where the strip twists.
    for (const side of ['above', 'below']) {
      const el = document.createElement('div'); el.className = 'side-plate ' + side;
      el.style.cssText = `left:${TWIST_X + 4}px;top:${side === 'above' ? TOP_Y + 122 : LOW_Y + 40}px;width:${W - TWIST_X - 8}px`;
      el.innerHTML = `<small>The</small><b>${esc(SIDES[side].short)}</b>`;
      root.appendChild(el);
    }
    const tw = document.createElement('div'); tw.className = 'twist-plate'; tw.style.cssText = `left:${TWIST_X + 4}px;top:${ROAD_Y - LANE - 34}px;width:${W - TWIST_X - 8}px`;
    tw.innerHTML = '<b>The Twist</b>'; root.appendChild(tw);

    // A ribbon over each realm, so the group can be read as one thing: its name, and a tick over every member.
    const ribbons = document.createElement('div'); ribbons.className = 'ribbons'; root.appendChild(ribbons);
    for (const [key, realm] of Object.entries(REALMS)) {
      const ids = REALM_STOPS[key], a = cellOf(ids[0]), b = cellOf(ids[ids.length - 1]), below = a.below;
      const el = document.createElement('div'); el.className = 'ribbon ' + (below ? 'below' : 'above');
      el.style.cssText = `left:${a.x}px;top:${below ? LOW_Y + TILE_H + 4 : TOP_Y - 28}px;width:${b.x + b.w - a.x}px;${bandStyle(STOPS[ids[0]])}`;
      el.title = realm.blurb;
      el.innerHTML = ids.map(id => `<i style="left:${cellOf(id).x - a.x}px;width:${TILE_W}px"></i>`).join('') + `<b>${icon(realm.glyph, 15)}${esc(realm.name)}</b>`;
      ribbons.appendChild(el);
    }

    const layer = document.createElement('div'); layer.className = 'stops'; root.appendChild(layer);
    STOPS.forEach((s) => {
      const c = cellOf(s.id), el = document.createElement('div');
      el.className = `stop ${sideOf(s.id)} t-${s.type}${s.realm ? ' r-' + s.realm : ''}${s.price ? '' : ' unheld'}`; el.dataset.id = s.id;
      el.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;${bandStyle(s)}`;
      const band = `<div class="band">${icon(stopGlyph(s), 20)}<span class="built"></span></div>`, art = `<div class="pic">${stopArt(s.id, 'poster')}</div>`, text = `<b class="name"><span class="nm">${s.name.split(' ').map(w => `<i>${esc(w)}</i>`).join(' ')}</span></b><div class="foot"></div>`;
      el.innerHTML = c.below ? band + text + art : art + text + band;
      // Fog drifts over the Mist all game long, and thickens while a house is lost in it.
      if (s.type === 'mists') { el.insertAdjacentHTML('beforeend', '<div class="fog" aria-hidden="true"><i></i><i></i><i></i></div>'); this.mistEl = el; }
      layer.appendChild(el); this.stopEls.push(el);
    });
    // A light that runs along a lane when a house comes round the Twist onto it.
    this.sweep = document.createElement('div'); this.sweep.className = 'sweep'; this.sweep.style.cssText = `left:0;width:${TWIST_X}px;height:${LANE}px`; root.appendChild(this.sweep);
    this.tokens = document.createElement('div'); this.tokens.className = 'tokens'; root.appendChild(this.tokens);
    this.fitNames();
    // Fit again whenever a font arrives (the large-text face is only fetched when that switch is first used).
    try { if (document.fonts) { document.fonts.ready.then(() => this.fitNames()); document.fonts.addEventListener('loadingdone', () => this.fitNames()); } } catch (e) { /* older browsers: the first fit stands */ }
  }

  // Letters come out a little wider or narrower from one device to the next. A word of a stop's name never
  // breaks in two: if the widest word would not fit its tile on this screen, that one name is set smaller.
  fitNames() {
    for (const el of this.stopEls) {
      const name = el.querySelector('.name'); if (!name) continue;
      name.style.fontSize = '';
      const cs = getComputedStyle(name), room = name.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), words = name.querySelectorAll('i');
      let size = parseFloat(cs.fontSize);
      for (let pass = 0; pass < 4 && room > 0; pass++) {
        let widest = 0; words.forEach((w) => { widest = Math.max(widest, w.offsetWidth); });
        if (widest <= room - 1) break;
        size = Math.max(10, size * (room - 3.5) / widest); name.style.fontSize = size.toFixed(2) + 'px';   // a little under, so it is not on the edge
      }
    }
  }

  // Who holds what, what it costs to land there, and what has been built.
  update(state) {
    const byId = {}; for (const p of state.players) byId[p.id] = p;
    if (this.mistEl) this.mistEl.classList.toggle('fogged', state.phase === 'playing' && state.players.some(p => p.inMists && !p.out));
    STOPS.forEach((s) => {
      const el = this.stopEls[s.id], o = state.owned[s.id], owner = o ? byId[o.o] : null, foot = el.querySelector('.foot'), built = el.querySelector('.built');
      let html, pips = '';
      if (owner) {
        const dark = tollFree(state, s.id); // mortgaged, and collecting nothing
        const toll = dark ? '' : s.type === 'works' ? `${tollNow(state, s.id, 1)}× roll` : String(tollNow(state, s.id));
        pips = o.m ? '' : skyline(o.lv);
        html = `<span class="holder">${icon(owner.sigil, 18)}</span>${dark ? '<em>no toll</em>' : `<span class="toll ${s.type === 'works' ? 'words' : toll.length > 3 ? 'long' : ''}">${s.type === 'works' ? '' : '<small>toll</small>'}${toll}</span>`}`;
      } else html = s.price ? `<span class="price">${lumen(14)}${s.price}</span>` : s.rate ? `<span class="plain">pay ${Math.round(s.rate * 100)}%</span>` : `<span class="plain">${FOOT[s.type] || ''}</span>`;
      const key = (owner ? owner.color : '') + html + pips;
      if (el.dataset.key === key) return; el.dataset.key = key;
      el.classList.toggle('owned', !!owner); el.classList.toggle('mortgaged', !!(owner && o.m));
      if (owner) el.style.setProperty('--oc', owner.color); else el.style.removeProperty('--oc');
      el.classList.toggle('developed', !!pips);
      el.classList.toggle('fortified', !!pips && o.lv >= 5);
      foot.innerHTML = html; built.innerHTML = pips;
    });
  }

  ensureTokens(state) {
    const seen = new Set(); this.gone = new Set();
    state.players.forEach((p) => {
      seen.add(p.id); if (p.out) this.gone.add(p.id);
      let el = this.tokenEls[p.id];
      if (!el) { el = document.createElement('div'); el.className = 'token'; this.tokens.appendChild(el); this.tokenEls[p.id] = el; this.shown[p.id] = p.pos; }
      const key = p.sigil + p.color; if (el.dataset.key !== key) { el.dataset.key = key; el.style.setProperty('--pc', p.color); el.innerHTML = icon(p.sigil, 26); }
      el.title = p.name;
      el.classList.toggle('out', !!p.out); el.classList.toggle('lost', !!p.inMists);
      el.classList.toggle('active', !!state.turn && state.turn.p === p.id && state.phase === 'playing');
    });
    for (const id of Object.keys(this.tokenEls)) if (!seen.has(id)) { this.tokenEls[id].remove(); delete this.tokenEls[id]; delete this.shown[id]; }
  }
  // Tokens stand in their stop's cell of the road: one in the middle, more in tidy rows.
  layout() {
    const groups = {};
    for (const [id, pos] of Object.entries(this.shown)) if (id !== this.moving && !this.gone.has(id)) (groups[pos] || (groups[pos] = [])).push(id);
    for (const [pos, ids] of Object.entries(groups)) {
      const p = stopPoint(Number(pos)), n = Math.min(ids.length, 8), spots = SPOTS[n - 1];
      ids.forEach((id, i) => {
        const el = this.tokenEls[id]; if (!el) return;
        const [dx, dy] = spots[i % spots.length];
        el.classList.remove('s1', 's2', 's3', 's5', 's7'); el.classList.add(SIZES[n - 1]);
        el.style.left = (p.x + dx) + 'px'; el.style.top = (p.y + dy) + 'px'; el.style.zIndex = 10 + i;
      });
    }
  }
  still() { this.moving = null; this.trip = 0; (this.tripTimers || []).forEach(clearTimeout); this.tripTimers = []; for (const el of Object.values(this.tokenEls)) { el.classList.remove('travel', 'flip'); if (el.getAnimations) el.getAnimations().forEach(a => { if (a.id === 'travel') a.cancel(); }); } }
  snap(state) { this.still(); for (const p of state.players) this.shown[p.id] = p.pos; this.layout(); }
  setShown(pid, pos) { if (this.moving === pid) this.moving = null; const el = this.tokenEls[pid]; if (el) el.classList.remove('travel'); this.shown[pid] = pos; this.layout(); }
  // Carry one token through every stop of a move in ONE animation of transform. A move used to be a chain of short
  // animations, one for each stop, each started when the one before reported its end. A television reports that late, so
  // the token stood still for a frame or three at every stop: that was the judder. One animation has no joins. The
  // graphics layer carries it from the first stop to the last, and the taps and marks along the way are only decoration,
  // set off by timers that cannot hold the token up.
  // legs: [{ a, b, ms, hop, flip }] in order. onLeg(i, leg) is called as leg i begins, for every leg after the first.
  journey(pid, legs, onLeg) {
    const el = this.tokenEls[pid], whole = legs.reduce((n, l) => n + l.ms, 0);
    if (!el || !legs.length) return wait(whole);
    const to = legs[legs.length - 1].b, end = stopPoint(to), trip = (this.tripCount = (this.tripCount || 0) + 1);
    (this.tripTimers || []).forEach(clearTimeout); this.tripTimers = []; this.trip = trip;
    if (this.moving !== pid) { this.moving = pid; this.layout(); }
    this.shown[pid] = to; el.classList.add('travel'); el.classList.remove('s2', 's3', 's5', 's7'); el.classList.add('s1'); el.style.zIndex = 40;
    el.style.left = end.x + 'px'; el.style.top = end.y + 'px';
    let starts = 0;
    legs.forEach((leg, i) => { if (i && onLeg) this.tripTimers.push(setTimeout(() => { if (this.trip === trip && this.moving === pid) onLeg(i, leg); }, starts)); starts += leg.ms; });
    if (!el.animate || !whole) return wait(whole);
    const mix = (from, to2, k) => from + (to2 - from) * k, smooth = (t) => t * t * (3 - 2 * t), frames = [];
    // In the air for most of a stop, down with a little give, then up again: [lift, wide, tall] at t along one stop.
    const hopAt = (t) => {
      if (t < 0.7) { const up = Math.sin(Math.PI * t / 0.86); return [-15 * up, 1 + 0.05 * up, 1 + 0.06 * up]; }
      const up = Math.sin(Math.PI * 0.7 / 0.86);
      if (t < 0.86) { const k = (t - 0.7) / 0.16; return [mix(-15 * up, 0, k), mix(1 + 0.05 * up, 1.07, k), mix(1 + 0.06 * up, 0.9, k)]; }
      const k = (t - 0.86) / 0.14; return [0, mix(1.07, 1, k), mix(0.9, 1, k)];
    };
    const HOP_T = [0, 0.12, 0.25, 0.37, 0.5, 0.62, 0.7, 0.78, 0.86, 0.93, 1];
    let t0 = 0;
    legs.forEach((leg) => {
      const pts = route(leg.a, leg.b), d = [0]; let len = 0;
      for (let i = 1; i < pts.length; i++) { if (!pts[i].jump) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); d.push(len); }
      const last = pts[pts.length - 1];
      const at = (u) => { // the point a distance u along this stretch of road
        for (let i = 1; i < pts.length; i++) if (!pts[i].jump && u <= d[i]) { const k = (u - d[i - 1]) / ((d[i] - d[i - 1]) || 1); return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k }; }
        return last;
      };
      // Through the Twist the token turns over (it thins to a sliver and opens again) instead of hopping.
      const shape = (t) => (leg.flip ? [0, 1, mix(1, 0.12, t < 0.5 ? smooth(t * 2) : smooth((1 - t) * 2))] : leg.hop ? hopAt(t) : [0, 1, 1]);
      const put = (t, q) => { const h = shape(t); frames.push({ offset: Math.min(1, Math.max(0, (t0 + t * leg.ms) / whole)), transform: `translate3d(${(q.x - end.x).toFixed(2)}px, ${(q.y - end.y + h[0]).toFixed(2)}px, 0) scale(${h[1].toFixed(3)}, ${h[2].toFixed(3)})` }); };
      const cuts = []; for (let i = 1; i < pts.length; i++) if (pts[i].jump) cuts.push({ t: len ? d[i] / len : 1, from: pts[i - 1], to: pts[i] });
      const ts = leg.flip ? Array.from({ length: 17 }, (_, k) => k / 16) : leg.hop ? HOP_T : [0, 1]; let c = 0;
      ts.forEach((t, k) => {
        // where the road breaks (the token leaves by one edge and comes back in by the other) the position jumps in one frame
        while (c < cuts.length && cuts[c].t <= t) { put(cuts[c].t, cuts[c].from); put(cuts[c].t, cuts[c].to); c++; }
        if (k || !frames.length) put(t, t === 1 ? last : at(t * len)); // a stop's first frame is the one before it's last
      });
      t0 += leg.ms;
    });
    const anim = el.animate(frames, { duration: whole, easing: 'linear' });
    anim.id = 'travel';
    return anim.finished ? Promise.race([anim.finished.catch(() => {}), wait(whole + 150)]) : wait(whole);
  }
  // A ring on the road where a token has just come to rest.
  ripple(pid) {
    const c = this.centerOf(pid); if (!c || Number.isNaN(c.x)) return;
    const el = document.createElement('i'); el.className = 'ripple'; el.style.left = c.x + 'px'; el.style.top = c.y + 'px';
    this.tokens.appendChild(el); setTimeout(() => el.remove(), 900);
  }
  // A mark left on the road at a stop the moving token has just hopped over. It fades in a moment.
  step(pid, pos) {
    const c = pos === undefined ? this.centerOf(pid) : stopPoint(pos), el0 = this.tokenEls[pid]; if (!c || Number.isNaN(c.x) || !el0) return;
    const el = document.createElement('i'); el.className = 'stepmark'; el.style.left = c.x + 'px'; el.style.top = c.y + 'px'; el.style.setProperty('--pc', el0.style.getPropertyValue('--pc') || '#fff');
    this.tokens.insertBefore(el, this.tokens.firstChild); setTimeout(() => el.remove(), 1100);
  }
  // A ring that closes in on the token of the house whose turn has just begun, so the table finds it at once.
  beacon(pid) {
    const c = this.centerOf(pid); if (!c || Number.isNaN(c.x)) return;
    const el = document.createElement('i'); el.className = 'beacon'; el.style.left = c.x + 'px'; el.style.top = c.y + 'px';
    this.tokens.appendChild(el); setTimeout(() => el.remove(), 1300);
  }
  centerOf(pid) { const el = this.tokenEls[pid]; return el ? { x: parseFloat(el.style.left), y: parseFloat(el.style.top) } : null; }
  pulse(stop, cls = 'pulse') { const el = this.stopEls[stop]; if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  // The stop in play, and its twin when the pair matters: both can be held, so holding one halves the toll on the other.
  // The side the house whose turn it is stands on. The other side steps back a little, but that house's own stops stay
  // lit wherever they are.
  side(state, pid) {
    const p = pid ? state.players.find((x) => x.id === pid) : null;
    const pos = p && !p.out ? (this.shown[pid] !== undefined ? this.shown[pid] : p.pos) : -1, on = pos < 0 ? '' : pos >= HALF_N ? 'below' : 'above';
    const theirs = p ? STOPS.filter((s) => state.owned[s.id] && state.owned[s.id].o === pid).map((s) => s.id) : [], key = on + '|' + theirs.join(',');
    if (key === this.sideKey) return; this.sideKey = key;
    this.root.classList.toggle('on-above', on === 'above'); this.root.classList.toggle('on-below', on === 'below');
    this.stopEls.forEach((el, i) => el.classList.toggle('theirs', theirs.indexOf(i) >= 0));
  }
  focus(stop) { const pair = stop >= 0 && STOPS[stop].price && STOPS[(stop + HALF_N) % N].price; this.stopEls.forEach((el, i) => { el.classList.toggle('focus', i === stop); el.classList.toggle('twin', !!pair && i === (stop + HALF_N) % N); }); }
  lot(stop) { this.stopEls.forEach((el, i) => el.classList.toggle('lot', i === stop)); }
  // While a move is being played out, every stop but the one in play (and its twin, and a lot at auction) steps back.
  spot(on) { this.root.classList.toggle('dimmed', !!on); }
  // A building has just gone up (or come down) on this stop.
  rise(stop, down) { const el = this.stopEls[stop]; if (!el) return; const c = down ? 'fall' : 'rise'; el.classList.remove('rise', 'fall'); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), 1000); }
  // A house has come round the Twist: the turn itself flashes, and a light runs along the lane it arrives on.
  twistFx(down) {
    this.root.classList.remove('twisting'); void this.root.offsetWidth; this.root.classList.add('twisting'); clearTimeout(this.twistTimer); this.twistTimer = setTimeout(() => this.root.classList.remove('twisting'), 1300);
    const sw = this.sweep; sw.style.top = (down ? ROAD_Y : ROAD_Y - LANE) + 'px'; sw.classList.remove('go', 'night'); void sw.offsetWidth; sw.classList.toggle('night', !!down); sw.classList.add('go');
  }
  // The richest house wears a crown on its token.
  setLeader(pid) { for (const [id, el] of Object.entries(this.tokenEls)) el.classList.toggle('lead', id === pid); }
  // A whole realm has just been completed: its stops stand out together and ring once.
  crown(ids) { this.stopEls.forEach((el, i) => { const on = ids.includes(i); el.classList.toggle('crowned', on); if (on) this.pulse(i, 'claim'); }); this.root.classList.toggle('crowning', ids.length > 0); }
}
