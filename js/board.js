// The board is a Möbius strip seen from above: one band with a half twist in it.
// A road drawn off-centre on such a band runs around twice before it closes, so the
// 36 stops sit in two lanes. The outer lane is the first time around (the Overside),
// the inner lane the second (the Underside), and the twist carries you between them.
// A canvas holds the band; DOM tiles hold the stops and tokens so text stays crisp.
import { STOPS, N, REALMS, REALM_STOPS, stopColor, stopGlyph } from './data.js';
import { icon, lumen, esc } from './icons.js';

export const W = 1920, H = 1080;
const C = { x: 127, y: 127, w: 1666, h: 826, r: 104 }; // centre line of the band
const HALF = 97, LANE = 45, TW = 150, SLOTS = N / 2;
const RUN_H = C.w - 2 * C.r, RUN_V = C.h - 2 * C.r, ARC = Math.PI * C.r / 2;
export const LOOP = 2 * RUN_H + 2 * RUN_V + 4 * ARC;
const LEFT = C.x, TOP = C.y, RIGHT = C.x + C.w, BOTTOM = C.y + C.h, MID = C.x + C.w / 2;

// Point on the centre line, s measured from the middle of the twist (bottom centre), clockwise on screen.
export function centre(s) {
  s = ((s % LOOP) + LOOP) % LOOP;
  const r = C.r;
  const arc = (cx, cy, a0, t) => { const a = a0 + t * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a); return { x: cx + r * c, y: cy + r * sn, nx: -c, ny: -sn }; };
  let d = s;
  if (d < RUN_H / 2) return { x: MID - d, y: BOTTOM, nx: 0, ny: -1 };
  d -= RUN_H / 2;
  if (d < ARC) return arc(LEFT + r, BOTTOM - r, Math.PI / 2, d / ARC);
  d -= ARC;
  if (d < RUN_V) return { x: LEFT, y: BOTTOM - r - d, nx: 1, ny: 0 };
  d -= RUN_V;
  if (d < ARC) return arc(LEFT + r, TOP + r, Math.PI, d / ARC);
  d -= ARC;
  if (d < RUN_H) return { x: LEFT + r + d, y: TOP, nx: 0, ny: 1 };
  d -= RUN_H;
  if (d < ARC) return arc(RIGHT - r, TOP + r, Math.PI * 1.5, d / ARC);
  d -= ARC;
  if (d < RUN_V) return { x: RIGHT, y: TOP + r + d, nx: -1, ny: 0 };
  d -= RUN_V;
  if (d < ARC) return arc(RIGHT - r, BOTTOM - r, 0, d / ARC);
  d -= ARC;
  return { x: RIGHT - r - d, y: BOTTOM, nx: 0, ny: -1 };
}
// How flat the band lies at s: 1 flat, 0 edge-on at the pinch, -1 flat again but turned over.
function turn(s) {
  let d = ((s % LOOP) + LOOP) % LOOP; if (d > LOOP / 2) d -= LOOP;
  return Math.abs(d) >= TW ? 1 : Math.cos(Math.PI * (d + TW) / (2 * TW));
}
const flat = (s) => Math.abs(turn(s));
const at = (s, v) => { const p = centre(s); return { x: p.x + p.nx * v, y: p.y + p.ny * v }; };

// ---------- tiles ----------
const CW = 236, CH = 80, VW = 86, VH = 148;
const TOP_X = [234, 477, 720, 964, 1207, 1450], SIDE_Y = [234, 388.5, 543, 697.5];
function slot(k) {
  if (k <= 1) return { o: 'h', side: 'bottom', x0: 567 - 250 * k };
  if (k <= 5) return { o: 'v', side: 'left', y0: SIDE_Y[5 - k] };
  if (k <= 11) return { o: 'h', side: 'top', x0: TOP_X[k - 6] };
  if (k <= 15) return { o: 'v', side: 'right', y0: SIDE_Y[k - 12] };
  return { o: 'h', side: 'bottom', x0: 1117 + 250 * (17 - k) };
}
export function cellOf(i) {
  const k = i % SLOTS, under = i >= SLOTS, g = slot(k), out = under ? -1 : 1;
  if (g.o === 'h') {
    const lane = g.side === 'top' ? TOP - LANE * out : BOTTOM + LANE * out;
    return { o: 'h', side: g.side, x: g.x0, y: lane - CH / 2, w: CW, h: CH, cx: g.x0 + 41, cy: lane, under, k };
  }
  const lane = g.side === 'left' ? LEFT - LANE * out : RIGHT + LANE * out;
  return { o: 'v', side: g.side, x: lane - VW / 2, y: g.y0, w: VW, h: VH, cx: lane, cy: g.y0 + 37, under, k };
}
export const stopPoint = (i) => { const c = cellOf(i); return { x: c.cx, y: c.cy }; };
// Does a forward hop from a to b ride the twist?
export const crossesTwist = (a, b) => (a === SLOTS - 1 && b === SLOTS) || (a === N - 1 && b === 0);

const GOLD = [240, 195, 95], TEAL = [85, 232, 228];
const mix = (t, a = 1) => { const c = GOLD.map((g, i) => Math.round(g + (TEAL[i] - g) * t)); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
// Where along the band's colour run a point sits: brass just after the twist, teal just before it.
function shade(s) {
  let d = ((s % LOOP) + LOOP) % LOOP; if (d > LOOP / 2) d -= LOOP;
  if (Math.abs(d) < TW) return d < 0 ? 1 : 0;
  const along = ((s % LOOP) + LOOP) % LOOP;
  return (along - TW) / (LOOP - 2 * TW);
}

// ---------- the band ----------
export function drawStrip(canvas) {
  const ctx = canvas.getContext('2d');
  const bg = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 1180);
  bg.addColorStop(0, '#0e1c30'); bg.addColorStop(0.6, '#08111f'); bg.addColorStop(1, '#04080f');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(150,190,235,.07)';
  for (let y = 18; y < H; y += 36) for (let x = 18; x < W; x += 36) ctx.fillRect(x, y, 2, 2);

  // Samples around the loop, finer through the twist, with one exactly on the pinch.
  const ss = [];
  for (let s = -TW; s < TW; s += 5) ss.push(s);
  for (let s = TW; s < LOOP - TW; s += 6) ss.push(s);
  ss.push(LOOP - TW);
  const quad = (s0, s1, v0, v1) => {
    const f0 = flat(s0), f1 = flat(s1), a = at(s0, v0 * f0), b = at(s0, v1 * f0), c = at(s1, v1 * f1), d = at(s1, v0 * f1);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
  };
  // Body of the band, then its colour.
  for (let i = 0; i < ss.length - 1; i++) {
    const s0 = ss[i], s1 = ss[i + 1], t = shade((s0 + s1) / 2), lie = flat((s0 + s1) / 2);
    quad(s0, s1, -HALF, HALF); ctx.fillStyle = 'rgba(9,18,32,.86)'; ctx.fill();
    quad(s0, s1, -HALF, HALF); ctx.fillStyle = mix(t, 0.05 + 0.09 * lie); ctx.fill();
  }
  // Rulings: a Möbius strip is a ruled surface, so straight lines across it are its natural grain.
  ctx.lineCap = 'butt';
  for (let s = -TW, n = 0; s < LOOP - TW; s += (Math.abs(s) < TW ? 7.5 : 12), n++) {
    const f = flat(s), a = at(s, -HALF * f), b = at(s, HALF * f);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = mix(shade(s), (n % 5 === 0 ? 0.2 : 0.09) * (shade(s) > 0.5 ? 1.5 : 1)); ctx.lineWidth = 1; ctx.stroke();
  }
  // The two edges, which on this surface are one edge.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const side of [-1, 1]) for (let i = 0; i < ss.length - 1; i++) {
    const a = at(ss[i], side * HALF * flat(ss[i])), b = at(ss[i + 1], side * HALF * flat(ss[i + 1]));
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = mix(shade((ss[i] + ss[i + 1]) / 2), 0.9); ctx.lineWidth = 2.4; ctx.shadowColor = mix(shade(ss[i]), 0.8); ctx.shadowBlur = 10; ctx.stroke();
  }
  ctx.shadowBlur = 0;

  // Realm light under each tile.
  for (const [key, realm] of Object.entries(REALMS)) for (const id of REALM_STOPS[key]) {
    const c = cellOf(id), x = c.x + c.w / 2, y = c.y + c.h / 2, g = ctx.createRadialGradient(x, y, 8, x, y, 150);
    g.addColorStop(0, rgba(realm.color, 0.17)); g.addColorStop(1, rgba(realm.color, 0));
    ctx.fillStyle = g; ctx.fillRect(x - 150, y - 150, 300, 300);
  }

  // Direction marks: chevrons round each bend and along the two strands of the twist.
  const chevron = (p, q, color) => {
    const ang = Math.atan2(q.y - p.y, q.x - p.x), size = 9;
    ctx.beginPath();
    ctx.moveTo(q.x - Math.cos(ang - 0.6) * size, q.y - Math.sin(ang - 0.6) * size); ctx.lineTo(q.x, q.y);
    ctx.lineTo(q.x - Math.cos(ang + 0.6) * size, q.y - Math.sin(ang + 0.6) * size);
    ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.stroke();
  };
  const bends = [RUN_H / 2, RUN_H / 2 + ARC + RUN_V, RUN_H / 2 + 2 * ARC + RUN_V + RUN_H, RUN_H / 2 + 3 * ARC + 2 * RUN_V + RUN_H];
  for (const s0 of bends) for (const [lane, marks] of [[-LANE, [0.33, 0.67]], [LANE, [0.5]]]) for (const f of marks) {
    const s = s0 + ARC * f; chevron(at(s - 4, lane), at(s + 4, lane), mix(shade(s), 0.6));
  }
  for (const lane of [-LANE, LANE]) {
    ctx.beginPath();
    const over = (d) => lane * Math.cos(Math.PI * (d + TW) / (2 * TW)); // this strand swaps lanes across the twist
    for (let d = -TW; d <= TW; d += 5) { const p = at(d, over(d)); if (d === -TW) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
    ctx.setLineDash([3, 9]); ctx.strokeStyle = 'rgba(238,241,248,.5)'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    for (const d of [-96, -52, 52, 96]) chevron(at(d - 4, over(d - 4)), at(d + 4, over(d + 4)), mix(d < 0 ? 1 : 0, 0.85));
  }
}

// A Möbius band in perspective, drawn from its own equation. Used on the start screen.
export function drawWire(canvas, opts = {}) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const R = 1, half = 0.46, tilt = opts.tilt ?? 1.08, spin = opts.spin ?? -0.5, scale = Math.min(w / 3.3, h / 1.85);
  const pt = (t, v) => {
    const a = t + spin, rr = R + v * half * Math.cos(t / 2);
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
export class Board {
  constructor(root) {
    this.root = root; this.stopEls = []; this.tokenEls = {}; this.shown = {};
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; canvas.className = 'map';
    root.appendChild(canvas); drawStrip(canvas);

    const notes = document.createElement('div'); notes.className = 'realm-names'; root.appendChild(notes);
    const note = (text, x, y, rot, color, cls = 'realm-name') => {
      const el = document.createElement('div'); el.className = cls; el.textContent = text;
      el.style.cssText = `left:${x}px;top:${y}px;${color ? `color:${color};` : ''}transform:translate(-50%,-50%) rotate(${rot}deg)`;
      notes.appendChild(el);
    };
    // Each realm is named beside its longest run of tiles: outside the band on the Overside, inside on the Underside.
    for (const [key, realm] of Object.entries(REALMS)) {
      const cells = REALM_STOPS[key].map(cellOf), bySide = {};
      for (const c of cells) (bySide[c.side + (c.side === 'bottom' && c.x > MID ? 'R' : '')] ||= []).push(c);
      const run = Object.values(bySide).sort((a, b) => b.length - a.length)[0], c0 = run[0], under = c0.under;
      const mx = (Math.min(...run.map(c => c.x)) + Math.max(...run.map(c => c.x + c.w))) / 2, my = (Math.min(...run.map(c => c.y)) + Math.max(...run.map(c => c.y + c.h))) / 2;
      const outer = C.x - HALF - 15, inner = C.x + HALF + 14; // distances from the screen edge to just outside and just inside the band
      if (c0.side === 'top') note(realm.name, mx, under ? inner : outer, 0, realm.color);
      else if (c0.side === 'bottom') note(realm.name, mx, under ? H - inner : H - outer, 0, realm.color);
      else if (c0.side === 'left') note(realm.name, under ? inner : outer, my, -90, realm.color);
      else note(realm.name, under ? W - inner : W - outer, my, 90, realm.color);
    }
    note('the twist', MID, BOTTOM - 62, 0, '', 'realm-name twist-note');

    const layer = document.createElement('div'); layer.className = 'stops'; root.appendChild(layer);
    STOPS.forEach((s) => {
      const c = cellOf(s.id), el = document.createElement('div');
      const big = ['start', 'mists', 'exchange', 'fogwall'].includes(s.type);
      el.className = `stop t-${s.type} o-${c.o}${c.under ? ' under' : ''}`; el.dataset.id = s.id;
      el.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px;--c:${stopColor(s)}`;
      el.innerHTML = `<div class="disc">${icon(stopGlyph(s), big ? 36 : 32)}</div><div class="flag" hidden></div>
        <div class="label"><b>${esc(s.name)}</b><span class="sub"></span></div>`;
      layer.appendChild(el); this.stopEls.push(el);
    });
    this.tokens = document.createElement('div'); this.tokens.className = 'tokens'; root.appendChild(this.tokens);
  }

  // Ownership, buildings and prices.
  update(state) {
    const byId = {}; for (const p of state.players) byId[p.id] = p;
    STOPS.forEach((s) => {
      const el = this.stopEls[s.id], o = state.owned[s.id], sub = el.querySelector('.sub'), flag = el.querySelector('.flag');
      const key = o ? `${o.o}|${o.lv}|${o.m}` : (s.price ? 'free' : s.amount ? 'levy' : '');
      if (el.dataset.key === key) return; el.dataset.key = key;
      el.classList.toggle('owned', !!o); el.classList.toggle('mortgaged', !!(o && o.m));
      if (o && byId[o.o]) {
        const owner = byId[o.o];
        flag.innerHTML = icon(owner.sigil, 16); flag.style.background = owner.color; flag.hidden = false;
        el.style.setProperty('--oc', owner.color);
        if (o.m) sub.innerHTML = '<em>mortgaged</em>';
        else if (o.lv >= 5) sub.innerHTML = `<span class="pips citadel">${icon('tower', 18)}</span>`;
        else if (o.lv > 0) sub.innerHTML = `<span class="pips">${'<i></i>'.repeat(o.lv)}</span>`;
        else sub.innerHTML = '';
      } else {
        flag.hidden = true; flag.innerHTML = ''; el.style.removeProperty('--oc');
        sub.innerHTML = s.price ? `${lumen(12)}${s.price}` : s.amount ? `pay ${s.amount}` : '';
      }
    });
  }

  ensureTokens(state) {
    const seen = new Set();
    state.players.forEach((p) => {
      seen.add(p.id);
      let el = this.tokenEls[p.id];
      if (!el) { el = document.createElement('div'); el.className = 'token'; this.tokens.appendChild(el); this.tokenEls[p.id] = el; this.shown[p.id] = p.pos; }
      const key = p.sigil + p.color; if (el.dataset.key !== key) { el.dataset.key = key; el.style.setProperty('--pc', p.color); el.innerHTML = icon(p.sigil, 24); }
      el.classList.toggle('out', !!p.out); el.classList.toggle('lost', !!p.inMists);
      el.classList.toggle('active', !!state.turn && state.turn.p === p.id && state.phase === 'playing');
    });
    for (const id of Object.keys(this.tokenEls)) if (!seen.has(id)) { this.tokenEls[id].remove(); delete this.tokenEls[id]; delete this.shown[id]; }
  }
  // Lay tokens out on the disc of the tile they are shown on.
  layout() {
    const groups = {};
    for (const [id, pos] of Object.entries(this.shown)) (groups[pos] ||= []).push(id);
    for (const [pos, ids] of Object.entries(groups)) {
      const p = stopPoint(Number(pos));
      ids.forEach((id, i) => {
        const el = this.tokenEls[id]; if (!el) return;
        const a = (i / ids.length) * Math.PI * 2 - Math.PI / 2, rr = ids.length > 4 ? 24 : ids.length > 1 ? 20 : 0;
        el.classList.toggle('small', ids.length > 4);
        el.style.left = (p.x + Math.cos(a) * rr) + 'px'; el.style.top = (p.y + Math.sin(a) * rr) + 'px';
        el.style.zIndex = 10 + i;
      });
    }
  }
  snap(state) { for (const p of state.players) this.shown[p.id] = p.pos; this.layout(); }
  setShown(pid, pos) { this.shown[pid] = pos; this.layout(); }
  centerOf(pid) { const el = this.tokenEls[pid]; return el ? { x: parseFloat(el.style.left), y: parseFloat(el.style.top) } : null; }
  pulse(stop, cls = 'pulse') { const el = this.stopEls[stop]; if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  focus(stop) { this.stopEls.forEach((el, i) => el.classList.toggle('focus', i === stop)); }
}
