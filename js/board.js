// The board is one road drawn as a figure of eight. The top loop is the Above (daylight),
// the bottom loop is the Below (night), and a single twist on the horizon joins them.
// Tiles line the road like buildings on a street; tokens travel on the road itself.
// A canvas holds the sky, the dark and the road. DOM tiles and tokens keep text crisp.
import { STOPS, N, HALF_N, RULES, SIDES, sideOf, stopColor, stopGlyph, stopKind } from './data.js';
import { rentFor } from './engine.js';
import { icon, lumen, esc } from './icons.js';
import { stopArt } from './art.js';

export const W = 1920, H = 1080;
const MID_X = W / 2, MID_Y = H / 2;
const LANE = 62;                         // thickness of the road
const RL = 60, RR = W - 60, R = 56;      // centre line of the two end runs, and its corner radius
const Y_OUT = 169, Y_IN = 495;           // Above: centre line of the far lane and of the lane by the horizon
const TILE_H = 120, KERB = 6, GAP = 8;
const OUT_X0 = 34, OUT_W = 178;          // ten tiles along each far lane
const INN_X0 = 96, INN_W = 177;          // four and four along each horizon lane, with the twist between
export const GAP_L = INN_X0 + 4 * INN_W + 3 * GAP, GAP_R = W - GAP_L; // the twist sits between these

// ---------- where each stop sits ----------
// Above, in travel order: four tiles right of the twist, ten back along the top, four left of the twist.
// The Below is the same thing mirrored, so stop k + 18 is always directly beneath stop k.
export function cellOf(i) {
  const k = i % HALF_N, below = i >= HALF_N;
  let x, w, lane;
  if (k <= 3) { x = GAP_R + k * (INN_W + GAP); w = INN_W; lane = Y_IN; }
  else if (k <= 13) { x = OUT_X0 + (13 - k) * (OUT_W + GAP); w = OUT_W; lane = Y_OUT; }
  else { x = INN_X0 + (k - 14) * (INN_W + GAP); w = INN_W; lane = Y_IN; }
  let y = lane - LANE / 2 - KERB - TILE_H;
  if (below) { y = H - y - TILE_H; lane = H - lane; }
  return { x, y, w, h: TILE_H, cx: x + w / 2, cy: lane, below, k };
}
export const stopPoint = (i) => { const c = cellOf(i); return { x: c.cx, y: c.cy }; };

// ---------- the road as one closed line ----------
const STEP = 6;
function loopAbove() {
  const pts = [];
  const line = (x0, y0, x1, y1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / STEP)); for (let i = 0; i <= n; i++) pts.push({ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n }); };
  const arc = (cx, cy, a0, a1) => { const n = Math.max(3, Math.round(Math.abs(a1 - a0) * R / STEP)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }); } };
  line(GAP_R, Y_IN, RR - R, Y_IN);
  arc(RR - R, Y_IN - R, Math.PI / 2, 0);
  line(RR, Y_IN - R, RR, Y_OUT + R);
  arc(RR - R, Y_OUT + R, 0, -Math.PI / 2);
  line(RR - R, Y_OUT, RL + R, Y_OUT);
  arc(RL + R, Y_OUT + R, -Math.PI / 2, -Math.PI);
  line(RL, Y_OUT + R, RL, Y_IN - R);
  arc(RL + R, Y_IN - R, Math.PI, Math.PI / 2);
  line(RL + R, Y_IN, GAP_L, Y_IN);
  return pts;
}
// One strand of the twist: an S from the end of one horizon lane to the start of the other.
function strand(y0, y1, n = 44) {
  const pts = [], x0 = GAP_L, x1 = GAP_R, d = (x1 - x0) * 0.5;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push({ x: u * u * u * x0 + 3 * u * u * t * (x0 + d) + 3 * u * t * t * (x1 - d) + t * t * t * x1, y: u * u * u * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t * t * t * y1, t });
  }
  return pts;
}
const LOOP_A = loopAbove(), LOOP_B = LOOP_A.map(p => ({ x: p.x, y: H - p.y }));
const DOWN = strand(Y_IN, H - Y_IN), UP = strand(H - Y_IN, Y_IN);
const PATH = [];
for (const part of [LOOP_A, DOWN, LOOP_B, UP]) for (const p of part) { const q = PATH[PATH.length - 1]; if (!q || Math.hypot(q.x - p.x, q.y - p.y) > 0.5) PATH.push({ x: p.x, y: p.y }); }
if (Math.hypot(PATH[0].x - PATH[PATH.length - 1].x, PATH[0].y - PATH[PATH.length - 1].y) < 0.5) PATH.pop();
const AT = STOPS.map((s) => { const c = cellOf(s.id); let best = 0, bd = Infinity; PATH.forEach((p, j) => { const d = (p.x - c.cx) ** 2 + (p.y - c.cy) ** 2; if (d < bd) { bd = d; best = j; } }); return best; });

// The road between two neighbouring stops, as points to travel through.
export function route(a, b) {
  const dir = b === (a + 1) % N ? 1 : -1, n = PATH.length, pts = [stopPoint(a)];
  for (let j = AT[a], guard = 0; j !== AT[b] && guard < n; guard++) { j = (j + dir + n) % n; pts.push(PATH[j]); }
  pts[pts.length - 1] = stopPoint(b);
  return pts;
}

// ---------- drawing ----------
const SAND = '#efd595', SAND_EDGE = '#a37d2f', NIGHT = '#131b38', NEON = '#45ece2';
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const blend = (h0, h1, t, a = 1) => { const p = hex(h0), q = hex(h1); return `rgba(${Math.round(lerp(p[0], q[0], t))},${Math.round(lerp(p[1], q[1], t))},${Math.round(lerp(p[2], q[2], t))},${a})`; };
const trace = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); };

export function drawBoard(canvas) {
  const ctx = canvas.getContext('2d');
  // The Above: a day sky that brightens toward the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, MID_Y);
  sky.addColorStop(0, '#12386a'); sky.addColorStop(0.5, '#2670b4'); sky.addColorStop(1, '#7cc3ea');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, MID_Y);
  // The Below: the dark under the road, lit from the horizon.
  const deep = ctx.createLinearGradient(0, MID_Y, 0, H);
  deep.addColorStop(0, '#24134d'); deep.addColorStop(0.42, '#0d0c26'); deep.addColorStop(1, '#04050c');
  ctx.fillStyle = deep; ctx.fillRect(0, MID_Y, W, MID_Y);
  // Sun on the horizon behind the twist: warm light above it, its afterglow below.
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, MID_Y); ctx.clip();
  const sun = ctx.createRadialGradient(MID_X, MID_Y + 30, 30, MID_X, MID_Y + 30, 760);
  sun.addColorStop(0, 'rgba(255,236,178,.95)'); sun.addColorStop(0.16, 'rgba(255,224,150,.5)'); sun.addColorStop(0.5, 'rgba(255,214,140,.12)'); sun.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, W, MID_Y); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(0, MID_Y, W, MID_Y); ctx.clip();
  const glow = ctx.createRadialGradient(MID_X, MID_Y - 30, 30, MID_X, MID_Y - 30, 700);
  glow.addColorStop(0, 'rgba(255,79,174,.5)'); glow.addColorStop(0.3, 'rgba(160,90,255,.16)'); glow.addColorStop(1, 'rgba(120,90,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, MID_Y, W, MID_Y); ctx.restore();
  // The horizon itself.
  const hz = ctx.createLinearGradient(0, 0, W, 0);
  hz.addColorStop(0, 'rgba(255,240,200,.25)'); hz.addColorStop(0.5, 'rgba(255,246,220,.95)'); hz.addColorStop(1, 'rgba(255,240,200,.25)');
  ctx.fillStyle = hz; ctx.fillRect(0, MID_Y - 1.5, W, 3);

  ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
  // Above: sunlit stone with a soft shadow beneath it.
  ctx.save(); ctx.shadowColor = 'rgba(8,30,62,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
  trace(ctx, LOOP_A); ctx.strokeStyle = SAND_EDGE; ctx.lineWidth = LANE + 6; ctx.stroke(); ctx.restore();
  // Below: dark road with a neon kerb.
  ctx.save(); ctx.shadowColor = NEON; ctx.shadowBlur = 18;
  trace(ctx, LOOP_B); ctx.strokeStyle = NEON; ctx.lineWidth = LANE + 6; ctx.stroke(); ctx.restore();

  // The twist: two strands cross on the horizon. The road coming down from the Above passes over the
  // road climbing out of the Below, and each takes on its new surface only after the crossing,
  // so the eye can follow one strand straight through.
  const ribbon = (pts, from, to, edgeFrom, edgeTo, over) => {
    const left = [], right = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len, half = (LANE / 2) * (1 - 0.32 * Math.sin(Math.PI * p.t));
      left.push({ x: p.x + nx * half, y: p.y + ny * half }); right.push({ x: p.x - nx * half, y: p.y - ny * half });
    });
    const run = (c0, c1) => { const g = ctx.createLinearGradient(GAP_L, 0, GAP_R, 0); g.addColorStop(0, c0); g.addColorStop(0.66, c0); g.addColorStop(0.96, c1); g.addColorStop(1, c1); return g; };
    const shape = () => { ctx.beginPath(); left.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); right.slice().reverse().forEach(p => ctx.lineTo(p.x, p.y)); ctx.closePath(); };
    if (over) { ctx.save(); ctx.shadowColor = 'rgba(2,6,18,.85)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 5; shape(); ctx.fillStyle = from; ctx.fill(); ctx.restore(); }
    shape(); ctx.fillStyle = run(from, to); ctx.fill();
    ctx.lineCap = 'round'; ctx.strokeStyle = run(edgeFrom, edgeTo); ctx.lineWidth = 3.5;
    trace(ctx, left); ctx.stroke(); trace(ctx, right); ctx.stroke(); ctx.lineCap = 'butt';
  };
  ribbon(UP, NIGHT, SAND, NEON, SAND_EDGE, false);
  ribbon(DOWN, SAND, NIGHT, SAND_EDGE, NEON, true);

  // Road surfaces go on last so their ends meet the twist cleanly.
  trace(ctx, LOOP_A); ctx.strokeStyle = SAND; ctx.lineWidth = LANE; ctx.stroke();
  trace(ctx, LOOP_B); ctx.strokeStyle = NIGHT; ctx.lineWidth = LANE; ctx.stroke();

  // Arrows all the way round, skipping the spots where tokens stand.
  const stations = STOPS.map(s => stopPoint(s.id));
  const arrow = (p, q, color, size = 11, width = 4) => {
    const ang = Math.atan2(q.y - p.y, q.x - p.x);
    ctx.beginPath();
    ctx.moveTo(q.x - Math.cos(ang - 0.62) * size, q.y - Math.sin(ang - 0.62) * size); ctx.lineTo(q.x, q.y);
    ctx.lineTo(q.x - Math.cos(ang + 0.62) * size, q.y - Math.sin(ang + 0.62) * size);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
  };
  const arrowsAlong = (pts, color, every) => {
    let run = every / 2;
    for (let i = 1; i < pts.length - 1; i++) {
      run += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (run < every) continue;
      if (stations.some(s => Math.hypot(s.x - pts[i].x, s.y - pts[i].y) < 40)) continue;
      run = 0; arrow(pts[i - 1], pts[i + 1], color);
    }
  };
  arrowsAlong(LOOP_A, 'rgba(120,88,26,.78)', 58);
  arrowsAlong(LOOP_B, 'rgba(69,236,226,.85)', 58);
  for (const [pts, a, b] of [[DOWN, 'rgba(120,88,26,.9)', 'rgba(69,236,226,.95)'], [UP, 'rgba(69,236,226,.95)', 'rgba(120,88,26,.9)']]) {
    for (const t of [0.15, 0.3, 0.7, 0.86]) { const i = Math.round(t * (pts.length - 1)); arrow(pts[i - 1], pts[i + 1], t < 0.75 ? a : b, 10, 4); }
  }

  // A plate on the road at every stop: this is where tokens stand. Realm stops wear their realm's colour.
  STOPS.forEach((s) => {
    const p = stopPoint(s.id), below = s.id >= HALF_N, realm = s.type === 'hold';
    ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = realm ? stopColor(s) : below ? '#070c1c' : '#fff9ea'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = below ? (realm ? '#eef4ff' : NEON) : (realm ? '#15233c' : '#7a5a1c'); ctx.stroke();
  });
}

// A Möbius band in perspective, drawn from its own equation. Used on the start screen.
const GOLD = [240, 195, 95], TEAL = [85, 232, 228];
const mix = (t, a = 1) => { const c = GOLD.map((g, i) => Math.round(g + (TEAL[i] - g) * t)); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
export function drawWire(canvas, opts = {}) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const half = 0.46, tilt = opts.tilt ?? 1.08, spin = opts.spin ?? -0.5, scale = Math.min(w / 3.3, h / 1.85);
  const pt = (t, v) => {
    const a = t + spin, rr = 1 + v * half * Math.cos(t / 2);
    const x = rr * Math.cos(a), y = rr * Math.sin(a), z = v * half * Math.sin(t / 2);
    return { x: w / 2 + x * scale, y: h / 2 + (y * Math.cos(tilt) - z * Math.sin(tilt)) * scale, depth: y * Math.sin(tilt) + z * Math.cos(tilt) };
  };
  const steps = 150;
  for (let i = 0; i < steps; i++) {
    const t = i / steps * Math.PI * 2, a = pt(t, -1), b = pt(t, 1), near = (a.depth + b.depth) / 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = mix(i / steps, 0.16 + 0.3 * Math.max(0, Math.min(1, (near + 1.1) / 2.2))); ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
  for (let i = 0; i < steps * 2; i++) { // the single edge takes two turns to close
    const t0 = i / steps * Math.PI * 2, t1 = (i + 1) / steps * Math.PI * 2, a = pt(t0, 1), b = pt(t1, 1);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = mix((i / steps) % 1, 0.45 + 0.5 * Math.max(0, Math.min(1, (a.depth + 1.1) / 2.2))); ctx.stroke();
  }
}

// ---------- board DOM ----------
const FOOT = { start: `collect ${RULES.stipend}`, favor: 'draw a card', fate: 'draw a card', mists: 'just passing', exchange: 'rings an auction', fogwall: 'up to the Mists' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Board {
  constructor(root) {
    this.root = root; this.stopEls = []; this.tokenEls = {}; this.shown = {}; this.gone = new Set(); this.moving = null;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; canvas.className = 'map';
    root.appendChild(canvas); drawBoard(canvas);

    // The two sides are named where they meet, either side of the twist.
    for (const side of ['above', 'below']) {
      const el = document.createElement('div'); el.className = 'side-plate ' + side;
      const top = side === 'above' ? Y_IN - LANE / 2 - KERB - TILE_H : H - (Y_IN - LANE / 2 - KERB);
      el.style.cssText = `left:${GAP_L}px;top:${top}px;width:${GAP_R - GAP_L}px;height:${TILE_H}px`;
      el.innerHTML = `${icon(SIDES[side].glyph, 40)}<b>${esc(SIDES[side].name)}</b>`;
      root.appendChild(el);
    }

    const layer = document.createElement('div'); layer.className = 'stops'; root.appendChild(layer);
    STOPS.forEach((s) => {
      const c = cellOf(s.id), el = document.createElement('div');
      el.className = `stop ${sideOf(s.id)} t-${s.type}`; el.dataset.id = s.id;
      el.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;--c:${stopColor(s)}`;
      el.innerHTML = `<div class="band">${icon(stopGlyph(s), 19)}<span>${esc(stopKind(s))}</span></div>${stopArt(s.id)}<b class="name">${esc(s.name)}</b><div class="foot"></div>`;
      layer.appendChild(el); this.stopEls.push(el);
    });
    this.tokens = document.createElement('div'); this.tokens.className = 'tokens'; root.appendChild(this.tokens);
  }

  // Who holds what, what it costs to land there, and what has been built.
  update(state) {
    const byId = {}; for (const p of state.players) byId[p.id] = p;
    STOPS.forEach((s) => {
      const el = this.stopEls[s.id], o = state.owned[s.id], owner = o ? byId[o.o] : null, foot = el.querySelector('.foot');
      let html;
      if (owner) {
        const toll = o.m ? '' : s.type === 'works' ? `${rentFor(state, s.id, 1)}× roll` : String(rentFor(state, s.id));
        const built = o.m ? '' : o.lv >= 5 ? `<span class="pips citadel">${icon('tower', 17)}</span>` : o.lv > 0 ? `<span class="pips">${'<i></i>'.repeat(o.lv)}</span>` : '';
        html = `<span class="holder">${icon(owner.sigil, 17)}</span>${built}${o.m ? '<em>mortgaged</em>' : `<span class="toll">toll ${toll}</span>`}`;
      } else html = s.price ? `<span class="price">${lumen(13)}${s.price}</span>` : s.rate ? `pay ${Math.round(s.rate * 100)}% of worth` : (FOOT[s.type] || '');
      const key = (owner ? owner.color : '') + html;
      if (el.dataset.key === key) return; el.dataset.key = key;
      el.classList.toggle('owned', !!owner); el.classList.toggle('mortgaged', !!(owner && o.m));
      if (owner) el.style.setProperty('--oc', owner.color); else el.style.removeProperty('--oc');
      foot.innerHTML = html;
    });
  }

  ensureTokens(state) {
    const seen = new Set(); this.gone = new Set();
    state.players.forEach((p) => {
      seen.add(p.id); if (p.out) this.gone.add(p.id);
      let el = this.tokenEls[p.id];
      if (!el) { el = document.createElement('div'); el.className = 'token'; this.tokens.appendChild(el); this.tokenEls[p.id] = el; this.shown[p.id] = p.pos; }
      const key = p.sigil + p.color; if (el.dataset.key !== key) { el.dataset.key = key; el.style.setProperty('--pc', p.color); el.innerHTML = icon(p.sigil, 26); }
      el.classList.toggle('out', !!p.out); el.classList.toggle('lost', !!p.inMists);
      el.classList.toggle('active', !!state.turn && state.turn.p === p.id && state.phase === 'playing');
    });
    for (const id of Object.keys(this.tokenEls)) if (!seen.has(id)) { this.tokenEls[id].remove(); delete this.tokenEls[id]; delete this.shown[id]; }
  }
  // Tokens stand on the road in front of their stop: side by side, or in a tight zigzag when it is crowded.
  layout() {
    const groups = {};
    for (const [id, pos] of Object.entries(this.shown)) if (id !== this.moving && !this.gone.has(id)) (groups[pos] ||= []).push(id);
    for (const [pos, ids] of Object.entries(groups)) {
      const p = stopPoint(Number(pos)), n = ids.length, small = n > 4, step = small ? 21 : 44;
      ids.forEach((id, i) => {
        const el = this.tokenEls[id]; if (!el) return;
        el.classList.toggle('small', small);
        el.style.left = (p.x + (i - (n - 1) / 2) * step) + 'px'; el.style.top = (p.y + (small ? (i % 2 ? 9 : -9) : 0)) + 'px';
        el.style.zIndex = 10 + i;
      });
    }
  }
  still() { this.moving = null; for (const el of Object.values(this.tokenEls)) { el.classList.remove('travel', 'flip'); if (el.getAnimations) el.getAnimations().forEach(a => { if (a.id === 'travel') a.cancel(); }); } }
  snap(state) { this.still(); for (const p of state.players) this.shown[p.id] = p.pos; this.layout(); }
  setShown(pid, pos) { if (this.moving === pid) this.moving = null; const el = this.tokenEls[pid]; if (el) el.classList.remove('travel'); this.shown[pid] = pos; this.layout(); }
  // Carry one token along the road from a stop to the next one.
  travel(pid, a, b, ms) {
    const el = this.tokenEls[pid]; if (!el) return wait(ms);
    const pts = route(a, b), d = [0]; let total = 0;
    for (let i = 1; i < pts.length; i++) { total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); d.push(total); }
    const end = pts[pts.length - 1];
    if (this.moving !== pid) { this.moving = pid; this.layout(); }
    this.shown[pid] = b; el.classList.add('travel'); el.classList.remove('small'); el.style.zIndex = 40;
    el.style.left = end.x + 'px'; el.style.top = end.y + 'px';
    if (!el.animate || !total) return wait(ms);
    const anim = el.animate(pts.map((p, i) => ({ left: p.x + 'px', top: p.y + 'px', offset: d[i] / total })), { duration: ms, easing: 'linear' });
    anim.id = 'travel';
    return Promise.race([anim.finished.catch(() => {}), wait(ms + 120)]);
  }
  centerOf(pid) { const el = this.tokenEls[pid]; return el ? { x: parseFloat(el.style.left), y: parseFloat(el.style.top) } : null; }
  pulse(stop, cls = 'pulse') { const el = this.stopEls[stop]; if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  focus(stop) { this.stopEls.forEach((el, i) => el.classList.toggle('focus', i === stop)); }
  lot(stop) { this.stopEls.forEach((el, i) => el.classList.toggle('lot', i === stop)); }
}
