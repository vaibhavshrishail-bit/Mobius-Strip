// How to play, in pictures. Small flat drawings, one per step, in the same inks as the board.
// Each is 200 x 120. The words that go with them live in data.js (HOWTO).
import { HOWTO } from './data.js?v=e203c5f6';
import { esc } from './icons.js?v=e203c5f6';

const INK = '#1d2038', BONE = '#fbf6e9', DAY = '#bfe1e6', NIGHT = '#1c1f45', ROAD = '#f2cf63', ROAD_N = '#454c9c', GOLD = '#f2b632', RED = '#e2553a', BLUE = '#4a90d9', GREEN = '#3fae79';
const o = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;
const pips = { 1: [[0, 0]], 2: [[-6, -6], [6, 6]], 3: [[-7, -7], [0, 0], [7, 7]], 4: [[-6, -6], [6, -6], [-6, 6], [6, 6]], 5: [[-7, -7], [7, -7], [0, 0], [-7, 7], [7, 7]], 6: [[-6, -8], [6, -8], [-6, 0], [6, 0], [-6, 8], [6, 8]] };
const die = (x, y, rot, n, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect x="-17" y="-17" width="34" height="34" rx="7" fill="#fff" ${o}/>${pips[n].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="3.3" fill="${INK}"/>`).join('')}</g>`;
const pawn = (x, y, c, r = 13) => `<circle cx="${x}" cy="${y + 3}" r="${r}" fill="${INK}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${o}/>`;
const coin = (x, y, r = 8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${GOLD}" ${o}/><path d="M${x} ${y - r * 0.45}v${r * 0.9}" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
// A stop tile: paper with a colour band. up = the band sits at the bottom (an Above tile).
const tile = (x, y, w, h, c, up = true, night = false) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${night ? '#2c3168' : BONE}" ${o}/><rect x="${x}" y="${up ? y + h - 12 : y}" width="${w}" height="12" fill="${c}" ${o}/>`;
const house = (x, y, s = 1) => `<path d="M${x - 6 * s} ${y}v${-7 * s}l${6 * s} ${-6 * s}l${6 * s} ${6 * s}v${7 * s}z" fill="${BONE}" ${o} stroke-width="2.8"/>`;
const strip = (x0, x1, y, h = 22, night = false) => `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${h}" fill="${night ? ROAD_N : ROAD}"/><path d="M${x0} ${y}H${x1}M${x0} ${y + h}H${x1}" ${o} fill="none" stroke-width="3"/>`;
const chev = (x, y, c = INK) => `<path d="M${x - 4} ${y - 6}l6 6l-6 6" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>`;
const badge = (x, y, t, fill = RED, color = '#fff') => `<circle cx="${x}" cy="${y}" r="17" fill="${fill}" ${o}/><text x="${x}" y="${y + 7}" text-anchor="middle" font-family="Rokkitt, Georgia, serif" font-weight="800" font-size="20" fill="${color}">${t}</text>`;
const arrow = (x0, y, x1) => `<path d="M${x0} ${y}H${x1}M${x1 - 10} ${y - 9}l10 9l-10 9" fill="none" ${o} stroke-width="5"/>`;

// The Twist, drawn as on the board: the strip turns over about its fold. Each face narrows to nothing where the
// strip is edge-on and opens again on the other side, so the two faces change places and nothing overlaps.
// A sun stands over the turn and a moon under it, as on the board. These pictures are also cropped to other
// shapes on the event cards, so everything that matters stays inside x 12 to 188 and y 16 to 104.
const TW = { x0: 78, x1: 160, mid: 60, lane: 26 };
const twY = (x, k) => TW.mid + k * Math.cos(Math.PI * Math.min(1, Math.max(0, (x - TW.x0) / (TW.x1 - TW.x0))));
const twLine = (k, a = -6, b = 206) => { let d = ''; for (let x = a; x <= b; x += 2) d += `${d ? 'L' : 'M'}${x} ${twY(x, k).toFixed(1)}`; return d; };
const TWIST = `<rect width="200" height="60" fill="${DAY}"/><rect y="60" width="200" height="60" fill="${NIGHT}"/>
  <circle cx="119" cy="29" r="11" fill="#fbf0c3"/><circle cx="119" cy="29" r="7" fill="#f6c94c"/><path d="M122 84a8 8 0 1 0 3 15a6 6 0 0 1-3-15z" fill="#e8e2f6"/>
  <path d="${twLine(-TW.lane)}L206 60L-6 60z" fill="${ROAD}"/><path d="${twLine(TW.lane)}L206 60L-6 60z" fill="${ROAD_N}"/>
  <path d="${twLine(-TW.lane)}${twLine(TW.lane)}M-6 60H206" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
// A house riding the Twist: it stands on its own face of the strip and a dotted trail follows that face across.
const twRide = (down, c = RED) => { const k = (down ? -1 : 1) * TW.lane / 2, y = TW.mid - k, ink = down ? INK : '#dfe3ff';
  return `${pawn(44, TW.mid + k, c, 9)}<path d="${twLine(k, 60, 174)}" fill="none" stroke="${ink}" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round"/><path d="M171 ${y - 6}l7 6l-7 6" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`; };
const label = (x, y, t, size = 22, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Rokkitt, Georgia, serif" font-weight="800" font-size="${size}" fill="${INK}">${t}</text>`;
const PICS = {
  // Roll and move in one picture: the dice are on the phone, and the token only ever goes left to right.
  go: () => `<rect width="200" height="120" fill="${DAY}"/>${tile(92, 16, 46, 52, '#BFD7E5')}${tile(146, 16, 46, 52, '#F3AD50')}${strip(0, 200, 68, 34)}${chev(142, 85)}${chev(194, 85)}<circle cx="112" cy="85" r="11" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="5 5" opacity=".55"/>${pawn(168, 85, RED, 12)}${arrow(104, 111, 178)}<rect x="12" y="8" width="64" height="118" rx="11" fill="${BONE}" ${o}/><rect x="33" y="16" width="22" height="5" rx="2.5" fill="${INK}"/>${die(36, 52, -12, 5, 0.86)}${die(54, 84, 14, 3, 0.86)}`,
  // The goals: a race to a flag. The first house there takes the prize, the next takes half.
  goals: () => `<rect width="200" height="120" fill="#d9efe1"/>${strip(0, 200, 76, 30)}${chev(72, 91)}${chev(124, 91)}<path d="M156 22V76" ${o} fill="none" stroke-width="4"/><path d="M156 22l32 10l-32 11z" fill="${GOLD}" ${o} stroke-width="3"/>${pawn(44, 91, GREEN, 11)}${pawn(98, 91, BLUE, 11)}${pawn(156, 91, RED, 13)}${coin(124, 30, 10)}${coin(140, 46, 10)}${coin(118, 52, 10)}${badge(70, 50, '½', GOLD, INK)}`,
  roll: () => `<rect width="200" height="120" fill="#f6dc8f"/><rect x="62" y="12" width="76" height="130" rx="12" fill="${BONE}" ${o}/><rect x="88" y="20" width="24" height="5" rx="2.5" fill="${INK}"/>${die(88, 64, -12, 5)}${die(116, 88, 14, 3)}<path d="M150 46l12-8M154 60h14M150 74l12 8M50 46l-12-8M46 60H32M50 74l-12 8" ${o} fill="none"/>`,
  move: () => `<rect width="200" height="120" fill="${DAY}"/>${tile(14, 16, 50, 52, '#44562F')}${tile(75, 16, 50, 52, '#BFD7E5')}${tile(136, 16, 50, 52, '#F3AD50')}${strip(0, 200, 68, 34)}${chev(69, 85)}${chev(130, 85)}${chev(192, 85)}<circle cx="39" cy="85" r="12" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="5 5" opacity=".55"/>${pawn(161, 85, RED)}${arrow(58, 108, 150)}`,
  claim: () => `<rect width="200" height="120" fill="#dfeaf2"/><g transform="rotate(-5 78 62)"><rect x="40" y="12" width="78" height="98" rx="6" fill="${BONE}" ${o}/><rect x="40" y="12" width="78" height="18" fill="#BFD7E5" ${o}/><circle cx="64" cy="58" r="13" fill="#26323D"/><circle cx="92" cy="54" r="16" fill="#6f8ea6"/><rect x="61" y="66" width="5" height="16" fill="#26323D"/><rect x="89" y="64" width="6" height="18" fill="#26323D"/><path d="M52 92h54M52 100h36" ${o} stroke-width="3" opacity=".5" fill="none"/></g><g transform="rotate(12 150 60)"><path d="M126 46h38l12 14l-12 14h-38z" fill="${GOLD}" ${o}/><circle cx="165" cy="60" r="3.4" fill="${INK}"/><text x="143" y="67" text-anchor="middle" font-family="Rokkitt, Georgia, serif" font-weight="800" font-size="19" fill="${INK}">110</text></g>`,
  toll: () => `<rect width="200" height="120" fill="#f8d7e3"/>${tile(18, 30, 62, 70, '#A13528')}<rect x="18" y="66" width="62" height="22" fill="${RED}" ${o}/>${pawn(49, 50, BLUE, 14)}<path d="M66 40q44-44 84 0" fill="none" stroke="${INK}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>${coin(86, 26)}${coin(108, 17)}${coin(130, 26)}${pawn(158, 56, RED, 20)}<path d="M150 56l6 6l11-12" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  build: () => `<rect width="200" height="120" fill="#cfe8fa"/>${tile(16, 40, 50, 56, '#2257AD')}${tile(75, 40, 50, 56, '#2257AD')}${tile(134, 40, 50, 56, '#2257AD')}${house(33, 40)}${house(49, 40)}${house(100, 40, 1.5)}${house(151, 40)}${house(167, 40)}${badge(176, 20, '×2', GOLD, INK)}`,
  twin: () => `<rect width="200" height="60" fill="${DAY}"/><rect y="60" width="200" height="60" fill="${NIGHT}"/>${tile(64, 4, 60, 44, '#BFD7E5', true)}<rect x="64" y="72" width="60" height="44" rx="4" fill="#3d4490" stroke="#dfe3ff" stroke-width="3.5"/><rect x="64" y="72" width="60" height="12" fill="#074A54" stroke="#dfe3ff" stroke-width="3.5"/><rect x="0" y="48" width="200" height="12" fill="${ROAD}"/><rect x="0" y="60" width="200" height="12" fill="${ROAD_N}"/><path d="M0 48H200M0 60H200M0 72H200" stroke="${INK}" stroke-width="3" fill="none"/>${pawn(94, 22, RED, 11)}<path d="M94 86l-7 7l7 7l7-7z" fill="${RED}" stroke="#dfe3ff" stroke-width="2.5"/><path d="M142 24v64M135 32l7-9l7 9M135 80l7 9l7-9" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${badge(172, 92, '½', GOLD, INK)}`,
  twist: () => `${TWIST}${twRide(false)}${coin(24, 98, 9)}<text x="40" y="106" font-family="Rokkitt, Georgia, serif" font-weight="800" font-size="24" fill="${GOLD}">+200</text>`,
  twistdown: () => `${TWIST}${twRide(true)}`,
  twistup: () => `${TWIST}${twRide(false)}`,
  win: () => `<rect width="200" height="120" fill="#fde7a8"/>${[0, 1, 2].map(i => `<rect x="30" y="${98 - i * 9}" width="36" height="8" rx="4" fill="${GOLD}" ${o} stroke-width="3"/>`).join('')}${[0, 1, 2, 3, 4, 5].map(i => `<rect x="82" y="${98 - i * 9}" width="36" height="8" rx="4" fill="${GOLD}" ${o} stroke-width="3"/>`).join('')}${[0, 1, 2, 3].map(i => `<rect x="134" y="${98 - i * 9}" width="36" height="8" rx="4" fill="${GOLD}" ${o} stroke-width="3"/>`).join('')}${pawn(48, 64, BLUE, 12)}${pawn(100, 36, RED, 13)}${pawn(152, 55, GREEN, 12)}<path d="M84 16l8 7l8-10l8 10l8-7l-3 12H87z" fill="${GOLD}" ${o} stroke-width="3"/><rect x="0" y="108" width="200" height="12" fill="${ROAD}"/><path d="M0 108H200" stroke="${INK}" stroke-width="3"/>`,
};
export const howPic = (key) => `<svg class="howpic" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(PICS[key] || PICS.roll)()}</svg>`;
// The steps as a strip of picture cards.
export const howStrip = (cls = '') => `<ol class="howpics ${cls}">${HOWTO.map((h, i) => `<li><div class="pic">${howPic(h.pic)}<i>${i + 1}</i></div><b>${esc(h.head)}</b><span>${esc(h.text)}</span></li>`).join('')}</ol>`;
