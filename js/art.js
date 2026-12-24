// A poster for every stop. Each one is a small flat-colour scene in its realm's own palette: a sky, a sun or
// a lamp, a far ridge, the stop's landmark and a little foreground, the way old travel posters were printed
// in four or five inks. All original. Landmarks are lists of shapes on a 120 x 64 field with the ground at
// the bottom; a shape may carry holes (windows, doors) as extra outlines inside it. The scene around them is
// 120 x 80, so every landmark gets sixteen units of sky above it.
import { STOPS } from './data.js?v=eba13f99';

const R = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const RR = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const E = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0z`;
const C = (cx, cy, r) => E(cx, cy, r, r);
const T = (x, y, w, h) => `M${x} ${y}l${w / 2} ${-h}l${w / 2} ${h}z`;                 // triangle standing on y
const A = (x, y, w, h) => `M${x} ${y + h}v${-(h - w / 2)}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w / 2}z`; // arched door, top at y
const D = (cx, y, r) => `M${cx - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0z`;                 // dome sitting on y
const S = (cx, cy, r, r2, n = 5) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r2 : r; d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`; } return d + 'z'; };
const GROUND = R(0, 61, 120, 3);
const WAVES = 'M0 59q7.5-4 15 0t15 0 15 0 15 0 15 0 15 0 15 0 15 0v5H0z';

// A block with rows of lit windows cut out of it.
const tower = (x, y, w, h, cols) => {
  let d = R(x, y, w, h); const cw = (w - 4) / cols;
  for (let yy = y + 4; yy < 58 && yy < y + h - 5; yy += 6) for (let c = 0; c < cols; c++) d += R(x + 2 + c * cw + 1, yy, cw - 2, 2.6);
  return d;
};
// The four Waygates share one arch; the sky behind it tells the hour.
const gate = (...sky) => [A(38, 8, 44, 56) + A(47, 19, 26, 45), R(30, 58, 60, 6), R(34, 24, 6, 34), R(80, 24, 6, 34), ...sky];
const rays = (cx, cy, r0, r1, from, to, n) => { const out = []; for (let i = 0; i < n; i++) { const a = from + (to - from) * i / (n - 1), c = Math.cos(a), s = Math.sin(a), w = 1.1; out.push(`M${(cx + c * r0 - s * w).toFixed(1)} ${(cy + s * r0 + c * w).toFixed(1)}L${(cx + c * r1 - s * w).toFixed(1)} ${(cy + s * r1 + c * w).toFixed(1)}L${(cx + c * r1 + s * w).toFixed(1)} ${(cy + s * r1 - c * w).toFixed(1)}L${(cx + c * r0 + s * w).toFixed(1)} ${(cy + s * r0 - c * w).toFixed(1)}z`); } return out; };
const coins = (x, n) => { const out = []; for (let i = 0; i < n; i++) out.push(RR(x, 56 - i * 7, 26, 5.4, 2.6)); return out; };
const coral = (x, s) => { const p = [[0, 0], [0, -20], [-10, -30], [-7, -33], [2, -24], [2, -38], [-4, -46], [-0.5, -48.5], [4.5, -41.5], [9.5, -50.5], [13.5, -48.5], [8.5, -38.5], [8.5, -24.5], [17.5, -33.5], [20.5, -30.5], [10.5, -20.5], [10.5, 0]]; return 'M' + p.map(([a, b]) => `${(x + a * s).toFixed(1)} ${(64 + b * s).toFixed(1)}`).join('L') + 'z'; };
const FAVOR = [S(60, 32, 24, 10), S(20, 18, 9, 3.8), S(100, 20, 10, 4.2), S(28, 50, 6, 2.5), S(94, 50, 7, 3)];
const FATE = ['M8 36C28 12 92 12 112 36 92 60 28 60 8 36z' + C(60, 36, 15) + C(60, 36, 7), ...rays(60, 36, 31, 38, -Math.PI * 0.82, -Math.PI * 0.18, 5)];

const ART = {
  // ---- the Above ----
  0: [R(22, 36, 76, 28) + A(50, 42, 20, 22), R(12, 22, 18, 42) + R(19, 32, 4, 8), R(90, 22, 18, 42) + R(97, 32, 4, 8), T(9, 22, 24, 14), T(87, 22, 24, 14), R(32, 30, 7, 6), R(44, 30, 7, 6), R(69, 30, 7, 6), R(81, 30, 7, 6), C(60, 18, 5.5), R(59, 5, 2, 8)],
  1: ['M24 46h58l-7 11H31z', R(44, 36, 18, 10) + R(47.5, 39, 4, 4) + R(54.5, 39, 4, 4), R(74, 20, 2.6, 26), 'M0 25L120 18v2L0 27z', 'M95 46c2-8 10-9 13-3l-5 2 4 1.5-7 3.5z', R(99.5, 49, 1.4, 11), R(103.5, 49, 1.4, 11), 'M106 42l2.4-13h1.6l-1.4 13z', 'M108 29l9 2.2-9 1.6z', WAVES],
  2: [R(14, 34, 30, 16) + A(25, 40, 8, 10), T(10, 34, 38, 12), R(18, 50, 2.6, 14), R(38, 50, 2.6, 14), R(8, 50, 44, 2.6), R(58, 28, 34, 20) + R(63, 34, 7, 7) + R(80, 34, 7, 7), T(54, 28, 42, 13), R(62, 48, 2.6, 16), R(86, 48, 2.6, 16), R(52, 48, 48, 2.6), R(104, 38, 2, 26), R(109.5, 44, 2, 20), R(115, 40, 2, 24), E(105, 34, 2.4, 5.5), E(110.5, 40, 2.4, 5.5), E(116, 36, 2.4, 5.5), R(0, 61, 120, 3)],
  3: FAVOR,
  4: [R(21, 40, 6, 24), C(24, 28, 16), R(57, 34, 7, 30), C(60.5, 21, 20), R(93, 42, 6, 22), C(96, 31, 15), A(40, 50, 7, 14), A(76, 52, 6, 12), GROUND],
  5: gate(D(19, 58, 11), ...rays(19, 58, 14.5, 20, -Math.PI * 0.86, -Math.PI * 0.14, 5), R(0, 58, 32, 2.4)),
  6: [R(13, 20, 4.4, 44), E(15, 15, 12, 10), R(32, 28, 4, 36), E(34, 23, 10, 8.5), 'M54 50h40l-7 11H61z', R(71.5, 32, 5, 18), 'M74 32q-13-16-22 5h3.4q7-13 16.6-2.4z', 'M74 32q13-16 22 5h-3.4q-7-13-16.6-2.4z', C(74, 29, 3), R(104, 30, 4, 34), E(106, 25, 10, 8.5), GROUND],
  7: [...coins(10, 4), ...coins(44, 6), ...coins(78, 3), RR(101, 16, 12, 18, 3) + R(104.5, 20, 5, 9), R(105.5, 6, 3, 10), 'M100 16l7-5 7 5z', R(102, 34, 10, 3)],
  8: [R(30, 30, 60, 34) + A(54, 44, 12, 20) + A(38, 38, 7, 16) + A(75, 38, 7, 16), T(24, 30, 72, 22), T(54, 12, 12, 9), R(12, 42, 18, 22) + A(18, 48, 6, 10), R(90, 42, 18, 22) + A(96, 48, 6, 10), T(9, 42, 24, 9), T(87, 42, 24, 9), GROUND],
  9: [R(58, 14, 3.6, 50), 'M61.6 16h26l7 5.5-7 5.5h-26z', 'M58 30H34l-7 5.5 7 5.5h24z', RR(4, 46, 52, 6.4, 3.2), RR(40, 55, 78, 6.4, 3.2), RR(70, 42, 46, 5.6, 2.8), RR(0, 57, 32, 5.4, 2.7), RR(10, 34, 14, 5, 2.5)],
  10: [C(98, 15, 9.5), ...rays(98, 15, 13, 19, 0, Math.PI * 1.75, 8), 'M6 46l28-13 3.2 7-28 13z', R(20, 48, 3.2, 16), 'M42 46l28-13 3.2 7-28 13z', R(56, 48, 3.2, 16), 'M78 50l28-13 3.2 7-28 13z', R(92, 52, 3.2, 12), 'M26 28l17-8 2 4.4-17 8z', R(34.5, 30, 2, 8), 'M52 26l17-8 2 4.4-17 8z', R(60.5, 28, 2, 8), GROUND],
  11: [T(8, 64, 24, 44) + T(13, 62, 14, 26), C(20, 17, 4.4), T(48, 64, 26, 56) + T(54, 62, 14, 30), C(61, 6, 4.6), T(90, 64, 22, 40) + T(95, 62, 12, 22), C(101, 21, 4), 'M43 4L31 26h8l-5 16 15-22h-8l6-16z', 'M84 14l-8 15h5.4l-3.4 11 10.4-15h-5.6l4-11z'],
  12: [D(32, 56, 18) + A(27, 44, 10, 12), D(62, 56, 12), R(10, 56, 68, 8), R(31, 32, 2.2, 7), R(61, 39, 2, 6), 'M92 64c-2.4-14-.4-24 3.6-34h3.2c-3.2 10-5.2 20-3.2 34z', 'M97 30c-10-9-19-7-25-.6 8.6-2 17-.6 25 2.6z', 'M97 30c10-9 18-7 23-.6-8-2-15.4-.6-23 2.6z', 'M97 30c-4.4-11-13-13-19.6-11 8.6 2.4 15 6.6 19.6 13z', 'M97 30c4.4-11 12-13 18-11-7.6 2.4-13.6 6.6-18 13z', R(0, 61, 120, 3)],
  13: FATE,
  14: gate(C(104, 14, 8.5), ...rays(104, 14, 11.5, 16.5, 0, Math.PI * 1.75, 8)),
  15: ['M0 64V26l12-7 10 4 9 13 14 2 7 13 16 4 12 9z', R(3, 8, 9, 14), T(1, 8, 13, 7), 'M26 34q7 7 14 0z', 'M30 31l4.4-5 4.4 5-4.4 3z', 'M66 14q6.5-6.5 11 0 4.5-6.5 11 0-5.5-2-11 3.4-5.5-5.4-11-3.4z', 'M92 32q4.5-4.5 7.6 0 3.2-4.5 7.6 0-3.8-1.4-7.6 2.4-3.8-3.8-7.6-2.4z', 'M50 28q3.6-3.6 6 0 2.6-3.6 6 0-3-1.1-6 1.9-3-3-6-1.9z'],
  16: [E(50, 21, 36, 13), 'M20 21L5 9v24z', RR(39, 36, 22, 7, 3.5), R(44, 32, 1.8, 5), R(55, 32, 1.8, 5), T(90, 64, 24, 46) + T(96, 62, 12, 26), R(101, 12, 2.2, 8), R(84, 20, 18, 1.8), R(66, 58, 54, 6), R(70, 50, 9, 8), R(81, 53, 6, 5)],
  17: ['M18 64q10-15 32-12 22-4 42 12z', 'M51 54l4.4-34h10l4.4 34z' + R(58, 30, 4.4, 7), R(51.5, 17.5, 18, 3.4), R(54.5, 9, 12, 8.5) + R(57.5, 11, 6, 4.6), T(52.5, 9, 16, 7.5), 'M54 13L6 2v13z', 'M67 13l47-11v13z', WAVES],
  // ---- the Below ----
  18: [R(12, 58, 96, 6), R(18, 53, 84, 5), R(25, 28, 6.4, 25), R(39.4, 28, 6.4, 25), R(53.8, 28, 6.4, 25), R(68.2, 28, 6.4, 25), R(82.6, 28, 6.4, 25), R(19, 22, 82, 6), T(16, 22, 88, 17) + C(60, 15.5, 3.6)],
  19: ['M24 26h56q10 0 16-8v10q-2 12-18 14h-6l4 12h10v10H34V54h10l4-12h-8q-14-2-16-16z', R(4, 6, 20, 10), R(12, 16, 3.6, 24), C(104, 10, 2.2), C(111, 20, 1.7), C(100, 30, 1.5), S(108, 34, 4, 1.6, 4)],
  20: FAVOR,
  21: [D(48, 64, 36) + A(37, 40, 22, 24), R(92, 16, 13, 48), R(89, 13, 19, 4.4), C(98, 7, 4.4), C(107, 3.6, 3.2), 'M48 26c-9-8-4.4-15 0-24 2.2 9 11 13 0 24z', 'M30 34c-6-5-3-10 0-16 1.5 6 7.4 8.6 0 16z', 'M66 34c-6-5-3-10 0-16 1.5 6 7.4 8.6 0 16z'],
  22: [D(60, 60, 46) + D(60, 60, 41.5), R(10, 60, 100, 4), R(33, 44, 10, 16), R(47, 32, 11, 28), T(47, 32, 11, 7), R(62, 40, 10, 20), R(76, 48, 9, 12), C(14, 18, 3.2), C(106, 12, 4.2), C(113, 28, 2.4), C(6, 34, 2.2)],
  23: gate(D(101, 58, 11), ...rays(101, 58, 14.5, 20, -Math.PI * 0.86, -Math.PI * 0.14, 5), R(88, 58, 32, 2.4)),
  24: [coral(20, 1.05), coral(74, 0.78), D(58, 64, 11), E(100, 54, 7, 10), R(98.6, 54, 2.8, 10), C(52, 16, 2.6), C(62, 8, 3.4), C(108, 22, 2.2), GROUND],
  25: FATE,
  26: ['M0 64V12l11-7 12 9 5 50z', 'M120 64V16l-12-9-10 11-5 46z', C(60, 35, 25) + C(60, 35, 19.5), C(60, 35, 15.5) + R(58.6, 22, 2.8, 26) + R(47, 33.6, 26, 2.8), R(0, 60, 120, 4), C(36, 10, 2.2), C(84, 6, 3)],
  27: [RR(2, 53, 84, 8, 4), RR(12, 43, 70, 7, 3.5), RR(0, 33, 62, 7, 3.5), RR(26, 23, 60, 7, 3.5), RR(8, 13, 52, 6.4, 3.2), RR(34, 4, 40, 5.6, 2.8), 'M104 8l13 15h-7.6v22h-10.8V23H91z'],
  28: [R(8, 40, 3, 24), R(37, 40, 3, 24), 'M3 30h42l-4.4 10H7.4z', R(8, 51, 32, 4), R(56, 40, 3, 24), R(85, 40, 3, 24), 'M51 30h42l-4.4 10H55.4z', R(56, 51, 32, 4), R(101, 44, 3, 20), 'M97 34h23v10h-19z', 'M0 11q60 17 120 0v1.8q-60 17-120 0z', E(20, 22.5, 4.2, 5.4), E(44, 25.6, 4.2, 5.4), E(68, 26, 4.2, 5.4), E(92, 24, 4.2, 5.4), E(112.5, 20, 3.6, 4.8)],
  29: ['M8 64l5.4-34h15.2l5.4 34z', 'M86 64l5-30h14l5 30z', C(60, 34, 21) + C(60, 34, 15), S(60, 34, 10.5, 4.2, 4), C(21, 22, 5.4), C(28, 13, 4.2), C(98, 26, 5), C(105, 17, 3.6), R(0, 60, 120, 4)],
  30: [tower(8, 24, 19, 40, 2), tower(33, 9, 23, 55, 3), tower(62, 30, 16, 34, 2), tower(84, 15, 25, 49, 3), R(43.5, 1, 2, 8), R(95.5, 7, 2, 8), GROUND],
  31: [R(0, 0, 120, 5), 'M46 5h28l-3 17h-3l-3 16h-2.5L60 59l-2.5-21H55l-3-16h-3z' + R(52.6, 9, 3.2, 7) + R(58.4, 9, 3.2, 7) + R(64.2, 9, 3.2, 7) + R(57, 25, 2.6, 7) + R(60.6, 25, 2.6, 7), 'M10 5l6.5 17 6.5-17z', 'M95 5l5.5 13 5.5-13z', 'M29 5l4 9 4-9z', 'M82 5l3 7 3-7z', T(12, 64, 14, 11), T(90, 64, 18, 15), T(36, 64, 9, 7), GROUND],
  32: gate('M24 6a12.5 12.5 0 1 0 12 17.5A10.5 10.5 0 0 1 24 6z', S(100, 12, 5, 2, 4), S(110, 30, 3.4, 1.4, 4), S(92, 30, 2.6, 1.1, 4), S(12, 40, 3, 1.2, 4)),
  33: [R(8, 6, 104, 58) + C(60, 35, 24) + C(18, 15, 2.6) + C(102, 15, 2.6) + C(18, 55, 2.6) + C(102, 55, 2.6), C(60, 35, 20.5) + C(60, 35, 16), C(60, 35, 5.4), R(58.4, 19, 3.2, 32), R(44, 33.4, 32, 3.2)],
  34: [...coins(4, 3), ...coins(35, 6), ...coins(66, 4), 'M108 48l-9-13h5.6V12h6.8v23H117z'],
  35: ['M34 44l-6-25 14 11 8-19 10 19 10-19 8 19 14-11-6 25z', R(34, 44, 52, 6.4) + C(60, 47.2, 2) + C(46, 47.2, 1.6) + C(74, 47.2, 1.6), R(24, 53.6, 72, 5.2), R(14, 58.8, 92, 5.2), 'M4 0l5.5 15L15 0z', 'M100 0l6 17 6-17z', 'M22 0l3 8 3-8z', 'M90 0l2.6 7L95 0z'],
};


// ---------- inks ----------
// sky: the ground colour of the poster. band: a second sky tone. sun: the disc. far: the distant layer.
// rim and body: the two tones of the landmark (lit edge, then mass). win: what shows through windows and
// doors. floor: the ground. spark: small accents.
const INK = {
  fen:   { sky: '#f3d9a4', band: '#f8e9c8', sun: '#fff6dc', far: '#cfa56b', rim: '#c9793a', body: '#7a4420', win: '#fff1c4', floor: '#8fb8a8', spark: '#5d8f80' },
  wood:  { sky: '#d9ebbd', band: '#eaf5d4', sun: '#fdf6c4', far: '#8ecb9c', rim: '#3fae79', body: '#176443', win: '#fdf0a8', floor: '#2b8259', spark: '#f1c644' },
  glass: { sky: '#fbe29a', band: '#fdf0c4', sun: '#fffbe6', far: '#f2bd62', rim: '#e59b2b', body: '#8d5510', win: '#bfe9ef', floor: '#e3a53c', spark: '#59b9cc' },
  sky:   { sky: '#b9dcf4', band: '#e4f2fb', sun: '#ffffff', far: '#8ebde4', rim: '#4a90d9', body: '#1e4f90', win: '#ffe9a6', floor: '#e4f2fb', spark: '#f5c64c' },
  forge: { sky: '#2b1511', band: '#3d1e15', sun: '#ff9a3d', far: '#55271b', rim: '#ffb07a', body: '#ff6b3d', win: '#ffd76a', floor: '#190b08', spark: '#ffd76a' },
  tide:  { sky: '#0c2d46', band: '#12405f', sun: '#8eeaf3', far: '#17607f', rim: '#a8f1f8', body: '#2fcfe6', win: '#f6e78f', floor: '#08202f', spark: '#8eeaf3' },
  neon:  { sky: '#25123a', band: '#371a52', sun: '#ffd3ec', far: '#4c2273', rim: '#ffa3d4', body: '#ff4fae', win: '#ffe66d', floor: '#160a25', spark: '#ffe66d' },
  nadir: { sky: '#15123b', band: '#201a57', sun: '#ebe2fd', far: '#2f2874', rim: '#d3c4ff', body: '#a98bff', win: '#f6c74f', floor: '#0c0a24', spark: '#ebe2fd' },
  start: { sky: '#fde7a8', band: '#fef3cf', sun: '#fffbe8', far: '#f1c766', rim: '#e7ab2f', body: '#935f0b', win: '#fff3bf', floor: '#c18d24', spark: '#e4572e' },
  favorA: { sky: '#fdeec2', band: '#fff8de', sun: '#fff8de', far: '#f6d98c', rim: '#f2b632', body: '#b87708', win: '#fff8de', floor: '#f6d98c', spark: '#e4572e' },
  favorB: { sky: '#1d1b46', band: '#28255c', sun: '#28255c', far: '#332f73', rim: '#fff1c4', body: '#ffd45e', win: '#1d1b46', floor: '#151336', spark: '#ff9ccb' },
  fateA: { sky: '#f8d7e3', band: '#fdebf1', sun: '#fdebf1', far: '#efb3c9', rim: '#e6649b', body: '#8e1d51', win: '#fff', floor: '#efb3c9', spark: '#f2b632' },
  fateB: { sky: '#2b1031', band: '#3b1744', sun: '#3b1744', far: '#4d1f58', rim: '#ffc4df', body: '#ff7fb9', win: '#2b1031', floor: '#1d0a22', spark: '#ffd45e' },
  levyA: { sky: '#e3e9f1', band: '#f1f4f8', sun: '#ffffff', far: '#c2cddd', rim: '#8ea2c2', body: '#43577a', win: '#ffe08a', floor: '#c2cddd', spark: '#f2b632' },
  levyB: { sky: '#141a2f', band: '#1c2440', sun: '#d9e2f1', far: '#263055', rim: '#e3eaf5', body: '#a9b8d1', win: '#f6c74f', floor: '#0d1222', spark: '#f6c74f' },
  dawn:  { sky: '#fbcfbd', band: '#fde2cf', sun: '#fff3cf', far: '#f0a995', rim: '#d99a35', body: '#7b4f12', win: '#fff3cf', floor: '#c9836a', spark: '#fff3cf' },
  noon:  { sky: '#cbe6f9', band: '#e6f4fc', sun: '#fffdf0', far: '#a2cdec', rim: '#e0ad3d', body: '#8a6415', win: '#fffdf0', floor: '#8fbf8f', spark: '#f5c64c' },
  dusk:  { sky: '#3b2352', band: '#5a2f63', sun: '#ff8f5a', far: '#2a1a3d', rim: '#f6d27a', body: '#d6a43a', win: '#ff8f5a', floor: '#1c1230', spark: '#ffd76a' },
  midnight: { sky: '#0f1435', band: '#18204c', sun: '#f3e9c2', far: '#1f2a60', rim: '#f6d27a', body: '#d6a43a', win: '#8fa8ff', floor: '#090c22', spark: '#f3e9c2' },
  storm: { sky: '#c9dedb', band: '#e0eeec', sun: '#f3f9f8', far: '#9fc4be', rim: '#35a698', body: '#165f57', win: '#ffe08a', floor: '#6fa89f', spark: '#f2b632' },
  reactor: { sky: '#0d2531', band: '#143746', sun: '#b6f3e9', far: '#1b4c5c', rim: '#c2f6ee', body: '#63d9c7', win: '#fff3a6', floor: '#081a23', spark: '#fff3a6' },
  mists: { sky: '#e3e7ee', band: '#f2f4f7', sun: '#ffffff', far: '#c3cbd8', rim: '#97a5ba', body: '#566580', win: '#fff', floor: '#c3cbd8', spark: '#fff' },
  fogwall: { sky: '#1c2035', band: '#272c48', sun: '#3a4164', far: '#30365a', rim: '#eef2f8', body: '#bcc8dd', win: '#1c2035', floor: '#12152a', spark: '#eef2f8' },
  exchange: { sky: '#2b2011', band: '#3d2e17', sun: '#ffd45e', far: '#4f3b1c', rim: '#ffe9a6', body: '#f5c33f', win: '#2b2011', floor: '#1b1409', spark: '#ffe9a6' },
};
const SPECIAL = { 0: 'start', 3: 'favorA', 20: 'favorB', 13: 'fateA', 25: 'fateB', 7: 'levyA', 34: 'levyB', 5: 'dawn', 14: 'noon', 23: 'dusk', 32: 'midnight', 11: 'storm', 29: 'reactor', 9: 'mists', 27: 'fogwall', 18: 'exchange' };
export const inkOf = (id) => INK[SPECIAL[id] || STOPS[id].realm] || INK.start;
// Landmarks whose gaps are sky, not windows: they are drawn without a lit backing.
const OPEN = new Set([1, 3, 4, 6, 7, 9, 10, 13, 15, 16, 20, 22, 24, 25, 27, 28, 34, 35, 11]);

// ---------- scenery ----------
const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const f1 = (n) => Number(n.toFixed(1));
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
// Rolling ground: a soft line across the poster, closed down to the bottom edge.
const roll = (y, amp, r, n = 3) => { const w = 120 / n; let d = `M0 80V${f1(y + (r() - 0.5) * amp)}`; for (let i = 0; i < n; i++) d += `q${f1(w / 2)} ${f1((r() - 0.5) * amp * 2)} ${f1(w)} ${f1((r() - 0.5) * amp)}`; return d + 'V80z'; };
// Jagged ground: peaks and cliffs.
const crag = (y, amp, r, n = 6) => { let d = `M0 80V${f1(y)}`; for (let i = 1; i <= n; i++) d += `L${f1(i * 120 / n - 6 + r() * 12)} ${f1(y - r() * amp)}`; return d + 'L120 80z'; };
const treeline = (y, r) => { let d = R(0, y, 120, 80 - y); for (let x = -4; x < 126; x += 7 + r() * 5) { const h = 6 + r() * 9; d += r() < 0.5 ? T(x - 4, y + 1, 8 + r() * 3, h + 4) : C(x, y - h * 0.35, 3.6 + r() * 2.6); } return d; };
const skyline = (y, r) => { let d = R(0, y + 14, 120, 80); for (let x = -2; x < 120;) { const w = 6 + r() * 8, h = 8 + r() * 26; d += R(f1(x), f1(y + 14 - h), f1(w), f1(h + 2)); x += w + 1 + r() * 2; } return d; };
const spikes = (r, n, maxH, fromTop = true) => { let d = ''; for (let i = 0; i < n; i++) { const x = r() * 120, w = 5 + r() * 9, h = 6 + r() * maxH; d += fromTop ? `M${f1(x - w / 2)} 0l${f1(w / 2)} ${f1(h)}l${f1(w / 2)} ${f1(-h)}z` : `M${f1(x - w / 2)} 80l${f1(w / 2)} ${f1(-h)}l${f1(w / 2)} ${f1(h)}z`; } return d; };
const cloud = (x, y, w) => RR(x, y, w, 5, 2.5) + RR(x + w * 0.18, y - 3.4, w * 0.5, 5, 2.5) + RR(x + w * 0.5, y - 1.8, w * 0.34, 4, 2);
const specks = (r, n, y0, y1, big = 1.1) => { let d = ''; for (let i = 0; i < n; i++) d += C(f1(r() * 120), f1(y0 + r() * (y1 - y0)), f1(0.5 + r() * big)); return d; };
const twinkles = (r, n, y0, y1) => { let d = ''; for (let i = 0; i < n; i++) d += S(f1(r() * 120), f1(y0 + r() * (y1 - y0)), f1(1.4 + r() * 1.8), 0.6, 4); return d; };
const burst = (cx, cy, n) => { let d = ''; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n, b = a + Math.PI / n; d += `M${cx} ${cy}L${f1(cx + Math.cos(a) * 150)} ${f1(cy + Math.sin(a) * 150)}L${f1(cx + Math.cos(b) * 150)} ${f1(cy + Math.sin(b) * 150)}z`; } return d; };
const ripples = (r, y0, n) => { let d = ''; for (let i = 0; i < n; i++) d += RR(f1(r() * 104), f1(y0 + 2 + i * (78 - y0) / n), f1(8 + r() * 14), 1.1, 0.55); return d; };
const shafts = (r) => { let d = ''; for (let i = 0; i < 3; i++) { const x = 10 + i * 38 + r() * 12, w = 9 + r() * 8; d += `M${f1(x)} 0h${f1(w)}l${f1(-14)} 80h${f1(-w - 6)}z`; } return d; };
const kelp = (x, h) => `M${x} 80q-5 ${-h * 0.25} 0 ${-h * 0.5}t0 ${-h * 0.5}q3.4 ${h * 0.25} 0 ${h * 0.5}t0 ${h * 0.5}z`;
const reedTuft = (x, h) => R(x, 80 - h, 1.2, h) + E(x + 0.6, 80 - h - 2.6, 1.5, 3.4) + R(x + 3.4, 80 - h * 0.72, 1.1, h * 0.72) + E(x + 4, 80 - h * 0.72 - 2.2, 1.3, 3);

// What stands behind and in front of a landmark, by realm or by kind of stop.
function scenery(id, k) {
  const s = STOPS[id], r = rng(id * 7919 + 13), key = SPECIAL[id] || s.realm;
  let back = P(R(0, 0, 120, 80), k.sky), front = '';
  const sun = (x, y, rad, ring = true) => (ring ? P(C(x, y, rad + 5), k.band) : '') + P(C(x, y, rad), k.sun);
  switch (key) {
    case 'fen':
      back += P(R(0, 44, 120, 36), k.band) + sun(26 + r() * 68, 43, 11) + P(crag(60, 5, r, 9), k.far) + P(R(0, 64, 120, 16), k.floor) + P(ripples(r, 64, 5), k.band);
      front = P(reedTuft(3 + r() * 4, 20) + reedTuft(108 + r() * 4, 16), k.body); break;
    case 'wood':
      back += sun(24 + r() * 72, 16, 9) + P(treeline(50, r), k.far) + P(roll(72, 5, r), k.floor);
      front = P(T(-3, 80, 9, 12) + T(4, 80, 7, 8) + T(112, 80, 9, 11), k.body); break;
    case 'glass':
      back += sun(22 + r() * 30, 20, 12) + P(roll(54, 12, r, 2), k.far) + P(roll(70, 8, r, 2), k.floor) + P(ripples(r, 70, 3), k.far);
      break;
    case 'sky':
      back += P(R(0, 48, 120, 32), k.band) + sun(86 + r() * 22, 14, 8, false) + P(cloud(6 + r() * 20, 14 + r() * 6, 30) + cloud(60 + r() * 24, 30 + r() * 6, 26), k.band) + P(crag(66, 16, r, 5), k.far) + P(cloud(-6, 76, 50) + cloud(40, 78, 46) + cloud(84, 76, 44), k.floor);
      break;
    case 'forge':
      back += P(C(60, 86, 46), k.band) + P(C(60, 88, 34), k.far) + P(spikes(r, 9, 16), k.far) + P(crag(70, 10, r, 7), k.far) + P(R(0, 74, 120, 6), k.floor) + P(RR(8 + r() * 20, 76.4, 34, 1.6, 0.8) + RR(66 + r() * 16, 77.6, 30, 1.4, 0.7), k.sun);
      front = P(specks(r, 9, 8, 60, 0.8), k.spark); break;
    case 'tide':
      back += P(shafts(r), k.band) + P(roll(62, 10, r, 2), k.far) + P(R(0, 75, 120, 5), k.floor) + P(specks(r, 10, 6, 56, 1.3), k.sun, ' opacity=".55"');
      front = P(kelp(5 + r() * 4, 26) + kelp(113 - r() * 4, 20) + kelp(11, 14), k.far); break;
    case 'neon':
      back += P(C(88 - r() * 56, 24, 13), k.band) + P(skyline(34, r), k.far) + P(specks(r, 26, 30, 70, 0.5), k.win, ' opacity=".7"') + P(R(0, 76, 120, 4), k.floor) + P(spikes(r, 5, 8), k.far);
      break;
    case 'nadir':
      back += sun(22 + r() * 76, 20, 9) + P(twinkles(r, 9, 4, 44), k.spark) + P(spikes(r, 8, 26, false), k.far) + P(R(0, 76, 120, 4), k.floor);
      break;
    case 'start':
      back += P(burst(60, 62, 14), k.band) + P(cloud(6, 14, 28) + cloud(84, 20, 26), k.sun) + P(roll(70, 5, r), k.far) + P(R(0, 77, 120, 3), k.floor); break;
    case 'favorA': case 'favorB': case 'fateA': case 'fateB':
      back += P(burst(60, 48, 12), k.band); break;
    case 'levyA': case 'levyB':
      back += P(R(0, 50, 120, 30), k.band) + P(roll(72, 3, r), k.floor) + (key === 'levyB' ? P(twinkles(r, 6, 4, 30), k.spark) : P(cloud(8, 12, 26) + cloud(70, 8, 22), k.sun)); break;
    case 'dawn': case 'noon':
      back += P(R(0, 46, 120, 34), k.band) + (key === 'noon' ? P(cloud(6, 16, 26) + cloud(30, 34, 20), k.sun) : '') + P(roll(66, 8, r), k.far) + P(roll(74, 3, r), k.floor); break;
    case 'dusk': case 'midnight':
      back += P(R(0, 50, 120, 30), k.band) + (key === 'midnight' ? P(specks(r, 16, 2, 44, 0.6), k.spark) : '') + P(roll(66, 8, r), k.far) + P(roll(74, 3, r), k.floor); break;
    case 'storm':
      back += P(cloud(0, 12, 44) + cloud(50, 8, 40) + cloud(86, 16, 40) + R(0, 0, 120, 8), k.far) + P(crag(70, 8, r, 6), k.floor); break;
    case 'reactor':
      back += P(C(60, 50, 34), k.band) + P(spikes(r, 7, 12), k.far) + P(R(0, 75, 120, 5), k.floor) + P(specks(r, 8, 8, 60, 0.9), k.spark); break;
    case 'mists': case 'fogwall':
      back += P(RR(-10, 20, 80, 6, 3) + RR(50, 34, 90, 7, 3.5) + RR(-20, 48, 70, 7, 3.5), k.band) + P(R(0, 76, 120, 4), k.floor); break;
    case 'exchange':
      back += P(burst(60, 30, 12), k.band) + P(R(0, 74, 120, 6), k.floor); break;
    default: break;
  }
  return { back, front };
}

let ART_SEQ = 0;
// The poster for a stop. It fills whatever box it is given, keeping the landmark in the middle.
export function stopArt(id, cls = 'art') {
  const shapes = ART[id] || [], k = inkOf(id), { back, front } = scenery(id, k), cid = 'art' + (++ART_SEQ);
  const d = shapes.join('');
  const mark = `<g transform="translate(0 16)">${OPEN.has(id) ? '' : `<path d="${d}" fill="${k.win}"/>`}
    <clipPath id="${cid}"><path d="${d}" clip-rule="evenodd"/></clipPath>
    <path d="${d}" fill="${k.rim}" fill-rule="evenodd"/>
    <g clip-path="url(#${cid})"><path d="${d}" fill="${k.body}" fill-rule="evenodd" transform="translate(2.2 1.1)"/></g></g>`;
  return `<svg class="${cls}" viewBox="0 0 120 80" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${back}${mark}${front}</svg>`;
}
export const HAS_ART = STOPS.every(s => ART[s.id]);
