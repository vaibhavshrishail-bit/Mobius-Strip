// A poster for every stop. Each one is a small flat-colour scene in its realm's own palette: a sky, a sun or
// a lamp, a far ridge, the stop's landmark and a little foreground, the way old travel posters were printed
// in four or five inks. All original. Landmarks are lists of shapes on a 120 x 64 field with the ground at
// the bottom; a shape may carry holes (windows, doors) as extra outlines inside it. The scene around them is
// 120 x 80, so every landmark gets sixteen units of sky above it.
import { STOPS, REALMS } from './data.js?v=e203c5f6';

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
// The four Waygates share one arch; the scene around it tells the season.
const gate = (...sky) => [A(38, 8, 44, 56) + A(47, 19, 26, 45), R(30, 58, 60, 6), R(34, 24, 6, 34), R(80, 24, 6, 34), ...sky];
const rays = (cx, cy, r0, r1, from, to, n) => { const out = []; for (let i = 0; i < n; i++) { const a = from + (to - from) * i / (n - 1), c = Math.cos(a), s = Math.sin(a), w = 1.1; out.push(`M${(cx + c * r0 - s * w).toFixed(1)} ${(cy + s * r0 + c * w).toFixed(1)}L${(cx + c * r1 - s * w).toFixed(1)} ${(cy + s * r1 + c * w).toFixed(1)}L${(cx + c * r1 + s * w).toFixed(1)} ${(cy + s * r1 - c * w).toFixed(1)}L${(cx + c * r0 + s * w).toFixed(1)} ${(cy + s * r0 - c * w).toFixed(1)}z`); } return out; };
const coins = (x, n) => { const out = []; for (let i = 0; i < n; i++) out.push(RR(x, 56 - i * 7, 26, 5.4, 2.6)); return out; };
const FAVOR = [S(60, 32, 24, 10), S(20, 18, 9, 3.8), S(100, 20, 10, 4.2), S(28, 50, 6, 2.5), S(94, 50, 7, 3)];
const FATE = ['M8 36C28 12 92 12 112 36 92 60 28 60 8 36z' + C(60, 36, 15) + C(60, 36, 7), ...rays(60, 36, 31, 38, -Math.PI * 0.82, -Math.PI * 0.18, 5)];

// Landmarks share the print's 120 by 64 coordinate space.
const keep = (x, y, w) => R(x, y, w, 64 - y) + R(x + w/2 - 2, y + 5, 4, 7);
const spire = (x, y) => `M${x-4} 44V${y+12}l4-12 4 12V44Z` + R(x - 1, y + 14, 2, 5);
const ART = {
  // ---- the Above ----
  0: [R(22, 36, 76, 28) + A(50, 42, 20, 22), R(12, 22, 18, 42) + R(19, 32, 4, 8), R(90, 22, 18, 42) + R(97, 32, 4, 8), T(9, 22, 24, 14), T(87, 22, 24, 14), R(32, 30, 7, 6), R(44, 30, 7, 6), R(69, 30, 7, 6), R(81, 30, 7, 6), C(60, 18, 5.5), R(59, 5, 2, 8)],
  1: ['M37 64l12-15 17-4 1-8h8l2 11-16 5 24 11z', R(25, 26, 26, 15) + R(30, 30, 5, 6) + R(40, 29, 6, 12), T(20, 26, 36, 16), R(27, 41, 3, 12), R(45, 41, 3, 8), 'M90 55l-4-26-10-9 13 5 6-21 1 20 11-8-10 16 1 23z'],
  2: [keep(22, 22, 15), keep(73, 16, 16), T(18, 22, 23, 12), T(69, 16, 24, 12), R(37, 33, 36, 31) + A(47, 39, 16, 25), 'M0 64l22-16v16zM89 45l31 16v3H89z', R(38, 29, 6, 4), R(51, 29, 6, 4), R(65, 29, 6, 4)],
  3: FAVOR,
  4: [keep(21, 18, 17), keep(79, 23, 18), R(18, 13, 23, 5), R(76, 18, 24, 5), R(38, 33, 41, 31) + A(49, 38, 19, 26), R(26, 1, 2, 12), 'M28 1l18 3-18 5z', GROUND],
  5: gate(),
  6: ['M31 60l21-9 3-17-19-6-9-12 14 8 13 2 3-18 5 17 14-7 6-10-3 13-14 12 2 17 23 10-30-5z' + R(58, 37, 4, 8), E(60, 62, 38, 2)],
  7: [...coins(10, 4), ...coins(44, 6), ...coins(78, 3), RR(101, 16, 12, 18, 3) + R(104.5, 20, 5, 9), R(105.5, 6, 3, 10), 'M100 16l7-5 7 5z', R(102, 34, 10, 3)],
  8: [keep(13, 26, 14), keep(28, 16, 18), keep(48, 28, 19), keep(69, 8, 18), keep(88, 34, 16), T(24, 16, 26, 13), T(9, 26, 22, 12), R(66, 3, 24, 5), R(8, 59, 102, 5)],
  9: [R(58, 14, 3.6, 50), 'M61.6 16h26l7 5.5-7 5.5h-26z', 'M58 30H34l-7 5.5 7 5.5h24z', RR(4, 46, 52, 6.4, 3.2), RR(40, 55, 78, 6.4, 3.2), RR(70, 42, 46, 5.6, 2.8), RR(0, 57, 32, 5.4, 2.7), RR(10, 34, 14, 5, 2.5)],
  10: ['M19 32h39l10-10h15l14 13v9H19z' + R(69, 26, 10, 7), RR(14, 45, 87, 13, 6) + R(22, 49, 71, 4), R(34, 19, 4, 13), R(40, 22, 4, 10), 'M98 38l13 10v6L98 44z'],
  11: [T(8, 64, 24, 44) + T(13, 62, 14, 26), C(20, 17, 4.4), T(48, 64, 26, 56) + T(54, 62, 14, 30), C(61, 6, 4.6), T(90, 64, 22, 40) + T(95, 62, 12, 22), C(101, 21, 4), 'M43 4L31 26h8l-5 16 15-22h-8l6-16z', 'M84 14l-8 15h5.4l-3.4 11 10.4-15h-5.6l4-11z'],
  12: [D(32, 56, 18) + A(27, 44, 10, 12), D(62, 56, 12), R(10, 56, 68, 8), R(31, 32, 2.2, 7), R(61, 39, 2, 6), 'M92 64c-2.4-14-.4-24 3.6-34h3.2c-3.2 10-5.2 20-3.2 34z', 'M97 30c-10-9-19-7-25-.6 8.6-2 17-.6 25 2.6z', 'M97 30c10-9 18-7 23-.6-8-2-15.4-.6-23 2.6z', 'M97 30c-4.4-11-13-13-19.6-11 8.6 2.4 15 6.6 19.6 13z', 'M97 30c4.4-11 12-13 18-11-7.6 2.4-13.6 6.6-18 13z', R(0, 61, 120, 3)],
  13: FATE,
  14: gate(),
  // Crooked shop windows on either side of a narrow lane.
  15: [
    'M0 64V3L25 7 34 18 30 19 36 64Z' + A(5, 29, 9, 19) + A(17, 29, 9, 19) + R(8, 12, 5, 8) + R(17, 13, 5, 8),
    'M36 54L34 24 42 13 51 25 49 54Z' + R(40, 25, 5, 7) + A(40, 38, 6, 12),
    'M75 54L70 23 79 16 86 22 82 54Z' + R(76, 27, 4, 6) + R(76, 38, 4, 9),
    'M85 64L91 14 87 13 108 -4 120 2V64Z' + R(97, 13, 5, 8) + R(107, 11, 5, 8) + A(94, 30, 9, 18) + A(106, 30, 9, 18),
  ],
  // Gabled cottages, a chimney and the tall village inn.
  16: [
    'M5 55V39L19 20 33 39V55Z' + R(11, 40, 5, 8) + R(22, 40, 5, 8),
    'M35 56V29L55 1 74 29V56Z' + A(50, 36, 10, 20) + C(55, 21, 3.5) + R(40, 32, 5, 9) + R(64, 32, 5, 9),
    R(67, 6, 6, 12), 'M77 54V35L94 16 111 35V54Z' + R(84, 35, 6, 10) + R(96, 35, 6, 10),
  ],
  // A cluster of spires and a vaulted hall above the lake.
  17: [
    'M11 50L20 43H94L115 54H5Z',
    'M17 43V29H15L23 9 31 29H29V43Z' + R(21, 30, 4, 8),
    'M30 43V14H27L39 -13 51 14H48V43Z' + A(35, 18, 4, 10) + A(41, 18, 4, 10) + R(37, 33, 4, 7),
    'M49 43V29L57 18H76L83 29V43Z' + [54, 61, 68, 75].map(x => A(x, 30, 4, 10)).join(''),
    'M59 18V8H57L65 -10 73 8H71V18Z' + R(63, 9, 4, 6),
    'M84 43V24H82L91 4 100 24H98V43Z' + R(89, 27, 4, 9),
  ],
  // ---- the Below ----
  18: [R(12, 58, 96, 6), R(18, 53, 84, 5), R(25, 28, 6.4, 25), R(39.4, 28, 6.4, 25), R(53.8, 28, 6.4, 25), R(68.2, 28, 6.4, 25), R(82.6, 28, 6.4, 25), R(19, 22, 82, 6), T(16, 22, 88, 17) + C(60, 15.5, 3.6)],
  19: ['M31 64L50 9h19l19 55h-9L64 16h-9L40 64z', R(45, 3, 29, 6), R(57, 17, 5, 23), 'M52 40h16l-8 18z', R(5, 50, 28, 5), R(87, 50, 28, 5), R(14, 55, 5, 9), R(101, 55, 5, 9)],
  20: FAVOR,
  21: [tower(10, 33, 17, 31, 2), tower(29, 20, 19, 44, 2), tower(50, 8, 20, 56, 3), tower(72, 23, 17, 41, 2), tower(91, 35, 19, 29, 2), T(50, 8, 20, 8)],
  22: ['M10 64V26L30 6h13v10l-17 17v31zM110 64V26L90 6H77v10l17 17v31z', E(60, 29, 19, 20) + E(60, 29, 15, 16), 'M35 54h50l7 10H28z', E(60, 52, 17, 2)],
  23: gate(),
  24: ['M3 6h32l9 10H18v37h26L34 64H3zM117 6H85l-9 10h26v37H76l10 11h31z', R(18, 27, 17, 5), R(85, 27, 17, 5), R(18, 40, 22, 4), R(80, 40, 22, 4), S(60, 32, 13, 5, 4)],
  25: FATE,
  26: [R(16, 5, 88, 59) + A(24, 12, 32, 44) + A(64, 12, 32, 44), R(12, 56, 96, 8), R(34, 43, 12, 13), R(74, 43, 12, 13), 'M34 24h12l-3 5q13 8-3 14-16-6-3-14z', S(80, 33, 9, 4, 5)],
  27: [RR(2, 53, 84, 8, 4), RR(12, 43, 70, 7, 3.5), RR(0, 33, 62, 7, 3.5), RR(26, 23, 60, 7, 3.5), RR(8, 13, 52, 6.4, 3.2), RR(34, 4, 40, 5.6, 2.8), 'M104 8l13 15h-7.6v22h-10.8V23H91z'],
  28: [D(60, 42, 34) + E(60, 32, 18, 3), R(18, 42, 84, 5), R(25, 48, 70, 4), R(33, 53, 54, 11), R(57, 2, 6, 6)],
  29: ['M8 64l5.4-34h15.2l5.4 34z', 'M86 64l5-30h14l5 30z', C(60, 34, 21) + C(60, 34, 15), S(60, 34, 10.5, 4.2, 4), C(21, 22, 5.4), C(28, 13, 4.2), C(98, 26, 5), C(105, 17, 3.6), R(0, 60, 120, 4)],
  30: [spire(26, 17), spire(42, 11), spire(60, -4), spire(78, 11), spire(94, 17), 'M23 44h74l17 20H6z' + R(31, 49, 58, 4) + R(55, 55, 10, 9)],
  31: ['M24 26h56q10 0 16-8v10q-2 12-18 14h-6l4 12h10v10H34V54h10l4-12h-8q-14-2-16-16z', R(4, 6, 20, 10), R(12, 16, 3.6, 24), C(104, 10, 2.2), C(111, 20, 1.7), C(100, 30, 1.5), S(108, 34, 4, 1.6, 4)],
  32: gate(),
  33: ['M0 5h32v21l14 11v27H0zM120 5H88v21L74 37v27h46z', 'M32 26h56v4q-28 3-56 0z', R(14, 1, 7, 4), R(99, 1, 7, 4)],
  34: [...coins(4, 3), ...coins(35, 6), ...coins(66, 4), 'M108 48l-9-13h5.6V12h6.8v23H117z'],
  35: ['M13 64l9-39L36 9l11 12L60 0l13 21L84 9l14 16 9 39z' + 'M34 64V36l26-18 26 18v28z', 'M42 64V40l18-13 18 13v24z' + R(53, 45, 14, 19), S(60, 37, 7, 3, 4)],
};


// ---------- inks ----------
// sky: the ground colour of the poster. band: a second sky tone. sun: the disc. far: the distant layer.
// rim and body: the two tones of the landmark (lit edge, then mass). win: what shows through windows and
// doors. floor: the ground. spark: small accents.
const INK = {
  // The marsh: fog the colour of pond water, a low sun, black standing water with duckweed on it, cattails in peat brown.
  fen: { sky: '#B9B88C', band: '#D3D1A9', sun: '#F6D98A', far: '#76795A', rim: '#A9A46B', body: REALMS.fen.shadow, win: REALMS.fen.accent, floor: '#27352F', spark: REALMS.fen.accent, weed: '#7F8A45' },
  wood: { sky: REALMS.wood.color, band: REALMS.wood.panel, sun: '#FFFFFF', far: '#86A0B8', rim: '#7890A2', body: REALMS.wood.shadow, win: '#FFE3A6', floor: '#F7FAFF', spark: REALMS.wood.accent },
  glass: { sky: '#FFD790', band: '#FFDFA1', sun: '#FFF3CB', far: REALMS.glass.color, rim: '#E08532', body: REALMS.glass.shadow, win: REALMS.glass.accent, floor: '#C46926', spark: REALMS.glass.accent },
  sky: { sky: REALMS.sky.color, band: '#5777BE', sun: '#FFF0BC', far: '#354E88', rim: '#B4C7F5', body: REALMS.sky.shadow, win: REALMS.sky.accent, floor: '#263A72', spark: REALMS.sky.accent },
  forge: { sky: REALMS.forge.shadow, band: '#76281D', sun: REALMS.forge.accent, far: REALMS.forge.color, rim: '#FFBB78', body: '#361617', win: '#FFBB60', floor: '#241217', spark: REALMS.forge.accent },
  tide: { sky: REALMS.tide.shadow, band: REALMS.tide.color, sun: REALMS.tide.accent, far: '#126479', rim: '#B2FFFF', body: '#10ADBC', win: REALMS.tide.accent, floor: '#02191D', spark: REALMS.tide.accent },
  neon: { sky: REALMS.neon.shadow, band: REALMS.neon.color, sun: REALMS.neon.accent, far: '#65417F', rim: '#C4ACE4', body: '#332247', win: REALMS.neon.accent, floor: REALMS.neon.shadow, spark: '#EB596A' },
  nadir: { sky: REALMS.nadir.color, band: '#493B38', sun: REALMS.nadir.accent, far: '#5D4A3C', rim: REALMS.nadir.accent, body: '#B98238', win: '#FFF6D5', floor: REALMS.nadir.shadow, spark: REALMS.nadir.accent },
  start: { sky: '#fde7a8', band: '#fef3cf', sun: '#fffbe8', far: '#f1c766', rim: '#e7ab2f', body: '#935f0b', win: '#fff3bf', floor: '#c18d24', spark: '#e4572e' },
  favorA: { sky: '#fdeec2', band: '#fff8de', sun: '#fff8de', far: '#f6d98c', rim: '#f2b632', body: '#b87708', win: '#fff8de', floor: '#f6d98c', spark: '#e4572e' },
  favorB: { sky: '#1d1b46', band: '#28255c', sun: '#28255c', far: '#332f73', rim: '#fff1c4', body: '#ffd45e', win: '#1d1b46', floor: '#151336', spark: '#ff9ccb' },
  fateA: { sky: '#f8d7e3', band: '#fdebf1', sun: '#fdebf1', far: '#efb3c9', rim: '#e6649b', body: '#8e1d51', win: '#fff', floor: '#efb3c9', spark: '#f2b632' },
  fateB: { sky: '#2b1031', band: '#3b1744', sun: '#3b1744', far: '#4d1f58', rim: '#ffc4df', body: '#ff7fb9', win: '#2b1031', floor: '#1d0a22', spark: '#ffd45e' },
  levyA: { sky: '#e3e9f1', band: '#f1f4f8', sun: '#ffffff', far: '#c2cddd', rim: '#8ea2c2', body: '#43577a', win: '#ffe08a', floor: '#c2cddd', spark: '#f2b632' },
  levyB: { sky: '#141a2f', band: '#1c2440', sun: '#d9e2f1', far: '#263055', rim: '#e3eaf5', body: '#a9b8d1', win: '#f6c74f', floor: '#0d1222', spark: '#f6c74f' },
  spring: { sky: '#fbe3ea', band: '#fdf1f4', sun: '#fff7e0', far: '#a9d6a0', rim: '#d99a35', body: '#7b4f12', win: '#fff7e0', floor: '#6fb878', spark: '#f29bb8' },
  summer: { sky: '#aedcfb', band: '#dcf0fd', sun: '#fff3b0', far: '#8fcf8a', rim: '#e0ad3d', body: '#8a6415', win: '#fffdf0', floor: '#3f9a5c', spark: '#f5c64c' },
  fall:   { sky: '#3a1d2e', band: '#5c2a33', sun: '#ff9a4d', far: '#2a1522', rim: '#f6d27a', body: '#d6a43a', win: '#ff9a4d', floor: '#1d0f1a', spark: '#f08a33' },
  winter: { sky: '#101a3a', band: '#18274f', sun: '#f1f4ff', far: '#2a3a6b', rim: '#eef3ff', body: '#9db4e8', win: '#8fa8ff', floor: '#e8eefb', spark: '#ffffff' },
  storm: { sky: '#c9dedb', band: '#e0eeec', sun: '#f3f9f8', far: '#9fc4be', rim: '#35a698', body: '#165f57', win: '#ffe08a', floor: '#6fa89f', spark: '#f2b632' },
  reactor: { sky: '#0d2531', band: '#143746', sun: '#b6f3e9', far: '#1b4c5c', rim: '#c2f6ee', body: '#63d9c7', win: '#fff3a6', floor: '#081a23', spark: '#fff3a6' },
  mists: { sky: '#e3e7ee', band: '#f2f4f7', sun: '#ffffff', far: '#c3cbd8', rim: '#97a5ba', body: '#566580', win: '#fff', floor: '#c3cbd8', spark: '#fff' },
  fogwall: { sky: '#1c2035', band: '#272c48', sun: '#3a4164', far: '#30365a', rim: '#eef2f8', body: '#bcc8dd', win: '#1c2035', floor: '#12152a', spark: '#eef2f8' },
  exchange: { sky: '#2b2011', band: '#3d2e17', sun: '#ffd45e', far: '#4f3b1c', rim: '#ffe9a6', body: '#f5c33f', win: '#2b2011', floor: '#1b1409', spark: '#ffe9a6' },
};
const SPECIAL = { 0: 'start', 3: 'favorA', 20: 'favorB', 13: 'fateA', 25: 'fateB', 7: 'levyA', 34: 'levyB', 5: 'spring', 14: 'summer', 23: 'fall', 32: 'winter', 11: 'storm', 29: 'reactor', 9: 'mists', 27: 'fogwall', 18: 'exchange' };
// Iron, silver and gold mark the progression through the last realm.
const METALS = {
  31: { ...INK.nadir, body: '#737681', far: '#554339' },
  33: { ...INK.nadir, body: '#666276', rim: '#DDE2EE', far: '#494258' },
};
export const inkOf = (id) => METALS[id] || INK[SPECIAL[id] || STOPS[id].realm] || INK.start;
// Landmarks whose gaps are sky, not windows: they are drawn without a lit backing.
const OPEN = new Set([1, 3, 6, 7, 9, 11, 13, 20, 25, 27, 34, 35]);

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
// Swamp furniture: a drowned trunk with two broken limbs, and lily pads lying flat on the water at the edges of the poster.
const snag = (x, y, h) => `M${f1(x)} ${y}l1-${f1(h)} 1.6 0 .6 ${f1(h * 0.45)} ${f1(h * 0.3)}-${f1(h * 0.3)} 1.2 1-${f1(h * 0.28)} ${f1(h * 0.34)} .2 ${f1(h * 0.5)}zM${f1(x + 0.6)} ${f1(y - h * 0.62)}l-${f1(h * 0.26)}-${f1(h * 0.2)} .8-1.1 ${f1(h * 0.24)} ${f1(h * 0.14)}z`;
const pads = (r, n) => { let d = ''; for (let i = 0; i < n; i++) { const left = i % 2 === 0, x = left ? 4 + r() * 26 : 90 + r() * 26, y = 62 + r() * 15, w = 2.6 + r() * 1.8; d += E(f1(x), f1(y), f1(w), f1(w * 0.36)); } return d; };
const reedTuft = (x, h) => R(x, 80 - h, 1.2, h) + E(x + 0.6, 80 - h - 2.6, 1.5, 3.4) + R(x + 3.4, 80 - h * 0.72, 1.1, h * 0.72) + E(x + 4, 80 - h * 0.72 - 2.2, 1.3, 3);

// What stands behind and in front of a landmark, by realm or by kind of stop.
function scenery(id, k) {
  const s = STOPS[id], r = rng(id * 7919 + 13), key = SPECIAL[id] || s.realm;
  let back = P(R(0, 0, 120, 80), k.sky), front = '';
  const sun = (x, y, rad, ring = true) => (ring ? P(C(x, y, rad + 5), k.band) : '') + P(C(x, y, rad), k.sun);
  switch (key) {
    case 'fen': {
      // A swamp, not a wood: no hills and no treeline. Fog, a few drowned trunks, and standing water over half the ground.
      const sx = 26 + r() * 68, water = 56;
      back += sun(sx, 37, 10) + P(roll(53, 3, r, 4), k.far) + P(snag(9 + r() * 10, 54, 17) + snag(97 + r() * 12, 54, 13), k.far)
        + P(cloud(-8 + r() * 14, 47, 58) + cloud(62 + r() * 12, 43, 62), k.band)
        + P(R(0, water, 120, 80 - water), k.floor) + P(RR(f1(sx - 9), 59, 18, 1.4, 0.7) + RR(f1(sx - 6), 63, 12, 1.2, 0.6) + RR(f1(sx - 3.5), 66.6, 7, 1, 0.5), k.sun)
        + P(ripples(r, water + 2, 6) + pads(r, 7), k.weed) + P(specks(r, 5, 40, 58, 0.5), k.spark);
      front = P(reedTuft(1 + r() * 3, 25) + reedTuft(9 + r() * 3, 15) + reedTuft(102 + r() * 3, 19) + reedTuft(110 + r() * 3, 27), k.body); break;
    }
    case 'wood':
      back += sun(24 + r() * 72, 16, 9) + P(treeline(50, r), k.far) + P(roll(72, 5, r), k.floor);
      if (id === 4) back += P('M0 12L120 0V61L0 68Z', k.band) + P('M9 14L5 60L17 47L28 13L27 57L47 45L54 8L56 55L76 44L93 5L92 48L104 29L112 5V61H9Z', k.sky);
      if (id === 6) back += P(E(32, 34, 21, 12) + E(57, 25, 25, 16) + E(84, 33, 23, 13), k.spark);
      front = P(T(-3, 80, 9, 12) + T(4, 80, 7, 8) + T(112, 80, 9, 11), k.body); break;
    case 'glass':
      back += sun(22 + r() * 30, 20, 12) + P(roll(54, 12, r, 2), k.far) + P(roll(70, 8, r, 2), k.floor) + P(ripples(r, 70, 3), k.far);
      break;
    case 'sky':
      back += P(R(0, 36, 120, 44), k.band) + P(twinkles(r, 9, 2, 29), k.sun);
      if (id === 15) {
        back += P('M24 64V30L51 34L57 46L69 31L97 36V64Z', k.far)
          + P('M23 80L55 61H68L99 80Z', k.rim) + P(R(49, 70, 14, 2) + R(67, 75, 12, 2), k.band);
        front = P('M21 16Q57 44 99 15', 'none', ' stroke="' + k.body + '" stroke-width="1.6"')
          + P(C(37, 26, 2) + C(52, 30, 2) + C(67, 30, 2) + C(82, 26, 2), k.spark)
          + P(R(76, 40, 18, 2) + R(79, 42, 2, 5) + C(80, 52, 7), k.body) + P(S(80, 52, 5, 2, 4), k.spark);
      } else if (id === 16) {
        back += P(treeline(56, r), k.far) + P(roll(64, 6, r), k.rim) + P(R(0, 68, 120, 12), '#F5F8FF');
        front = P('M0 57L19 32 36 55 19 41Z M29 49L55 11 80 49 55 22Z M74 53L94 27 116 53 94 36Z', '#F5F8FF')
          + P(specks(r, 32, 0, 68, 1), '#FFFFFF') + P('M66 20Q80 15 74 11T83 2Q72 9 78 12T66 20Z', k.rim);
      } else {
        back += sun(91, 22, 14) + P(crag(60, 12, r, 9), k.far) + P(R(0, 68, 120, 12), k.floor);
        front = P(ripples(r, 71, 5), k.band) + P(R(32, 72, 12, 1.5) + R(53, 71, 22, 1.5) + R(58, 75, 13, 1.5) + R(87, 73, 9, 1.5), k.win);
      }
      break;
    case 'forge':
      back += P(C(60, 86, 46), k.band) + P(C(60, 88, 34), k.far) + P(spikes(r, 9, 16), k.far) + P(crag(70, 10, r, 7), k.far) + P(R(0, 74, 120, 6), k.floor) + P(RR(8 + r() * 20, 76.4, 34, 1.6, 0.8) + RR(66 + r() * 16, 77.6, 30, 1.4, 0.7), k.sun);
      front = P(specks(r, 9, 8, 60, 0.8), k.spark); break;
    case 'tide':
      back += P(shafts(r), k.band) + P(roll(62, 10, r, 2), k.far) + P(R(0, 75, 120, 5), k.floor) + P(specks(r, 10, 6, 56, 1.3), k.sun, ' opacity=".55"');
      if (id === 24) back += P(R(49, 0, 22, 80), k.far) + P(R(57, 0, 6, 80), k.sun);
      else back += P(E(60, 46, 26, 6) + E(60, 46, 24, 5), k.sun, ' fill-rule="evenodd"');
      break;
    case 'neon':
      back += P(C(88 - r() * 56, 24, 13), k.band) + P(skyline(34, r), k.far) + P(specks(r, 26, 30, 70, 0.5), k.win, ' opacity=".7"') + P(R(0, 76, 120, 4), k.floor);
      front = P(RR(4, 22, 15, 1, 0.5) + RR(87, 14, 21, 1, 0.5) + RR(98, 64, 17, 1, 0.5), k.sun)
        + P(C(20, 22.5, 1) + C(86, 14.5, 1) + C(116, 64.5, 1), k.spark);
      break;
    case 'nadir':
      back += P('M0 0H120V80H109V45Q109 10 60 10T11 45V80H0Z', k.far)
        + P(spikes(r, 8, 26, false), k.far) + P(R(0, 76, 120, 4), k.floor);
      if (id === 31) back += P('M0 71Q20 58 44 69T91 65L120 58V80H0Z', '#AE512C') + P(specks(r, 20, 22, 59), k.spark);
      if (id === 35) back += P(twinkles(r, 10, 14, 44), k.spark) + P(roll(66, 10, r), k.body);
      if (id === 33) back += P('M44 56L60 80H44ZM76 56L62 80H76Z', k.floor) + P(R(58, 10, 3, 39), k.rim, ' opacity=".32"');
      if (id === 35) front = P(S(60, 53, 7, 3, 4), '#ffffff');
      break;
    case 'start':
      back += P(burst(60, 62, 14), k.band) + P(cloud(6, 14, 28) + cloud(84, 20, 26), k.sun) + P(roll(70, 5, r), k.far) + P(R(0, 77, 120, 3), k.floor); break;
    case 'favorA': case 'favorB': case 'fateA': case 'fateB':
      back += P(burst(60, 48, 12), k.band); break;
    case 'levyA': case 'levyB':
      back += P(R(0, 50, 120, 30), k.band) + P(roll(72, 3, r), k.floor) + (key === 'levyB' ? P(twinkles(r, 6, 4, 30), k.spark) : P(cloud(8, 12, 26) + cloud(70, 8, 22), k.sun)); break;
    // The four seasons round the Waygates. Round trees carry the season: blossom, full leaf, turning leaf, bare under snow.
    case 'spring':
      back += P(R(0, 46, 120, 34), k.band) + sun(98, 18, 7) + P(roll(64, 8, r), k.far) + P(roll(74, 3, r), k.floor)
        + P(R(13, 52, 3, 24) + R(103, 56, 2.6, 20), k.body) + P(C(14.5, 44, 12) + C(104.3, 50, 9), '#f4a6c0') + P(C(10, 40, 4) + C(19, 47, 3) + C(102, 47, 3) + C(107, 52, 2.4), '#fbd3e0');
      front = P(specks(r, 12, 18, 74, 0.9), k.spark); break;
    case 'summer':
      back += P(R(0, 46, 120, 34), k.band) + sun(100, 16, 10) + P(cloud(4, 14, 26) + cloud(26, 30, 18), '#ffffff') + P(roll(64, 8, r), k.far) + P(roll(74, 3, r), k.floor)
        + P(R(13, 54, 3, 22) + R(104, 58, 2.6, 18), k.body) + P(C(14.5, 44, 13) + C(105.3, 50, 10), '#2f8a55') + P(C(10, 40, 4.4) + C(102, 47, 3.2), '#55b477'); break;
    case 'fall':
      back += P(R(0, 50, 120, 30), k.band) + sun(100, 54, 9) + P(roll(66, 8, r), k.far) + P(roll(74, 3, r), k.floor)
        + P(R(13, 52, 3, 24) + R(103, 56, 2.6, 20), '#7a4a2a') + P(C(14.5, 44, 12) + C(104.3, 48, 9), '#e2702a') + P(C(10, 40, 4) + C(19, 47, 3) + C(102, 45, 3), '#f6b04a');
      front = P(specks(r, 10, 20, 74, 1), k.spark); break;
    case 'winter':
      back += P(R(0, 50, 120, 30), k.band) + P('M24 6a12.5 12.5 0 1 0 12 17.5A10.5 10.5 0 0 1 24 6z', k.sun) + P(roll(64, 8, r), k.far) + P(roll(72, 4, r), k.floor)
        + P(R(13.4, 46, 2.2, 28) + 'M14.5 54l-7-8 1.2-1 6.4 6.6zM14.5 50l7-9 1.3 1-6.9 9.4z' + R(103.6, 52, 2, 22) + 'M104.6 60l-6-7 1.1-.9 5.5 5.7zM104.6 57l6-8 1.2.9-5.9 8.4z', '#8ea3d6');
      front = P(specks(r, 22, 4, 70, 0.8), k.spark); break;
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
