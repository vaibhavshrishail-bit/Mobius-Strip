// The result of a finished game as one picture, for the family chat: who won, how the game went round by
// round, and where every house finished. Drawn on a canvas in the game's own inks and typefaces.
// Nothing from the board's stops or realms is in it, only the houses and their numbers.
import { GAME_NAME, RULES, AWARDS } from './data.js?v=3141e7c0';
import { icon } from './icons.js?v=3141e7c0';

const W = 1080, H = 1350, INK = '#1d2038', DAY = '#bfe1e6', NIGHT = '#1c1f45', ROAD = '#e6d9a8', ROAD_N = '#3d4375', BONE = '#fbf6e9', GOLD = '#f2b632', MUTED = '#aab0d6';
const num = (n) => Number(n).toLocaleString('en-US');
const UI = "'Sofia Sans Condensed', 'Arial Narrow', Arial, sans-serif", SLAB = "Rokkitt, Georgia, serif";

// A sigil as a small picture, so any shape the icon set holds can be stamped on the canvas.
function sigilImage(name) {
  const svg = icon(name, 96).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, INK).replace(/ class="[^"]*"/, '').replace(' aria-hidden="true"', '');
  return new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
}
function token(c, x, y, r, color, img) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill(); c.lineWidth = Math.max(3, r * 0.11); c.strokeStyle = INK; c.stroke();
  if (img) { const s = r * 1.16; c.drawImage(img, x - s / 2, y - s / 2, s, s); }
}
// Text that never runs past its room: it is cut with an ellipsis instead.
function fit(c, text, room) {
  if (c.measureText(text).width <= room) return text;
  let t = text; while (t.length > 1 && c.measureText(t + '…').width > room) t = t.slice(0, -1);
  return t + '…';
}
const endLine = (s) => s.endWhy === 'last' ? 'Last player standing' : s.endWhy === 'ruin' ? 'Richest player as the first player falls' : 'Richest player on the Strip';

export async function resultCanvas(state, opts = {}) {
  const s = state, ps = s.players, rows = (s.standings || []).map(r => ({ ...r, p: ps.find(p => p.id === r.id) })).filter(r => r.p);
  if (!rows.length) return null;
  try { if (document.fonts && document.fonts.load) await Promise.all([document.fonts.load(`800 60px Rokkitt`), document.fonts.load(`700 40px 'Sofia Sans Condensed'`), document.fonts.load(`600 40px 'Sofia Sans Condensed'`)]); } catch (e) { /* fall back to system faces */ }
  const imgs = {}; await Promise.all(ps.map(async p => { imgs[p.id] = await sigilImage(p.sigil); }));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.textBaseline = 'alphabetic';
  // sky over night, with the strip and its Twist between them
  const SPLIT = 250, LANE = 22;
  c.fillStyle = DAY; c.fillRect(0, 0, W, SPLIT); c.fillStyle = NIGHT; c.fillRect(0, SPLIT, W, H - SPLIT);
  c.beginPath(); c.arc(W - 132, 104, 62, 0, Math.PI * 2); c.fillStyle = '#fbf0c3'; c.fill(); c.beginPath(); c.arc(W - 132, 104, 43, 0, Math.PI * 2); c.fillStyle = '#f6c94c'; c.fill();
  const X0 = 700, X1 = 900, edge = (x, k) => SPLIT + k * Math.cos(Math.PI * Math.min(1, Math.max(0, (x - X0) / (X1 - X0))));
  const face = (k, fill) => { c.beginPath(); c.moveTo(-10, SPLIT); for (let x = -10; x <= W + 10; x += 4) c.lineTo(x, edge(x, k)); c.lineTo(W + 10, SPLIT); c.closePath(); c.fillStyle = fill; c.fill(); };
  face(-LANE, ROAD); face(LANE, ROAD_N);
  c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round';
  for (const k of [-LANE, LANE]) { c.beginPath(); for (let x = -10; x <= W + 10; x += 4) (x === -10 ? c.moveTo(x, edge(x, k)) : c.lineTo(x, edge(x, k))); c.stroke(); }
  c.beginPath(); c.moveTo(-10, SPLIT); c.lineTo(W + 10, SPLIT); c.stroke();
  // the name of the game and how it ended
  c.fillStyle = INK; c.font = `800 104px ${SLAB}`; c.fillText(GAME_NAME, 60, 122);
  c.font = `700 40px ${UI}`; c.fillText(endLine(s), 64, 186);
  // the winner
  const win = rows[0], wy = 372;
  token(c, 124, wy, 62, win.p.color, imgs[win.p.id]);
  c.fillStyle = BONE; c.font = `800 82px ${SLAB}`; c.fillText(fit(c, win.p.name, W - 230 - 60), 214, wy + 4);
  c.fillStyle = GOLD; c.font = `800 46px ${SLAB}`; c.fillText(win.out ? 'folded' : `${num(win.worth)} coins`, 216, wy + 58);
  // the story of the game: what each house was worth at the end of every round
  const hist = s.story && s.story.hist && s.story.hist.length >= 2 ? s.story.hist : null;
  let y0 = 470;
  if (hist) {
    const L = 64, T = y0 + 52, PW = W - 128, PH = 250, R = hist.length - 1, top = Math.max(100, ...hist.flatMap(h => h.w));
    const step = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find(v => top / v <= 4) || 100000, max = Math.ceil(top / step) * step;
    const x = (i) => L + 70 + (PW - 70) * (i / R), y = (v) => T + PH - PH * (v / max);
    c.fillStyle = BONE; c.font = `800 34px ${SLAB}`; c.fillText('The story of the game', L, y0 + 24);
    c.font = `600 24px ${UI}`; c.textAlign = 'right';
    for (let v = 0; v <= max; v += step) { c.strokeStyle = v === 0 ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.13)'; c.lineWidth = 2; c.beginPath(); c.moveTo(L + 70, y(v)); c.lineTo(L + PW, y(v)); c.stroke(); c.fillStyle = MUTED; c.fillText(num(v), L + 58, y(v) + 8); }
    c.textAlign = 'center'; const every = R <= 12 ? 1 : R <= 26 ? 2 : 5;
    hist.forEach((h, i) => { if (i === 0 || i === R || (i % every === 0 && R - i >= every * 0.7)) c.fillText(h.r === 0 ? 'Start' : String(h.r), x(i), T + PH + 32); });
    c.textAlign = 'left';
    const order = ps.map((p, i) => i).sort((a, b) => hist[R].w[a] - hist[R].w[b]); // the winner's line is drawn last, on top
    for (const i of order) {
      c.beginPath(); hist.forEach((h, k) => (k ? c.lineTo(x(k), y(h.w[i])) : c.moveTo(x(k), y(h.w[i])))); c.strokeStyle = ps[i].color; c.lineWidth = 6; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.arc(x(R), y(hist[R].w[i]), 9, 0, Math.PI * 2); c.fillStyle = ps[i].color; c.fill(); c.lineWidth = 3; c.strokeStyle = NIGHT; c.stroke();
    }
    y0 = T + PH + 70;
  }
  // where every house finished
  const room = H - 96 - y0, rowH = Math.min(70, Math.floor(room / rows.length)), tr = Math.min(25, rowH * 0.38);
  rows.forEach((r, i) => {
    const y = y0 + i * rowH + rowH / 2;
    if (i === 0) { c.fillStyle = 'rgba(242,182,50,.16)'; c.fillRect(48, y - rowH / 2 + 3, W - 96, rowH - 6); }
    c.fillStyle = MUTED; c.font = `800 ${Math.round(rowH * 0.5)}px ${SLAB}`; c.textAlign = 'center'; c.fillText(String(i + 1), 84, y + rowH * 0.17); c.textAlign = 'left';
    token(c, 150, y, tr, r.p.color, imgs[r.p.id]);
    c.textAlign = 'right'; c.fillStyle = r.out ? MUTED : GOLD; c.font = `800 ${Math.round(rowH * 0.56)}px ${SLAB}`; const worth = r.out ? 'folded' : num(r.worth); c.fillText(worth, W - 64, y + rowH * 0.19); const ww = c.measureText(worth).width;
    c.textAlign = 'left'; c.fillStyle = BONE; c.font = `700 ${Math.round(rowH * 0.58)}px ${UI}`; const room = W - 64 - ww - 30 - 196, name = fit(c, r.p.name, room); c.fillText(name, 196, y + rowH * 0.19);
    // its award, if it won one, in the room left beside the name
    const aw = (s.awards || []).find(a => a.id === r.p.id), ad = aw && AWARDS[aw.k], nw = c.measureText(name).width;
    if (ad) { c.fillStyle = i === 0 ? '#f4e2ad' : MUTED; c.font = `600 ${Math.round(rowH * 0.4)}px ${UI}`; const left = room - nw - 22; if (left > 120) c.fillText(fit(c, ad.name, left), 196 + nw + 22, y + rowH * 0.17); }
  });
  // what kind of game it was, and where to play it
  const L = RULES.lengths[s.length] || RULES.lengths.standard, when = opts.date || new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  c.fillStyle = MUTED; c.font = `600 28px ${UI}`; c.fillText(`${L.label} game · ${s.round} ${s.round === 1 ? 'round' : 'rounds'} · ${rows.length} players · ${when}`, 64, H - 40);
  if (opts.site) { c.textAlign = 'right'; c.fillText(opts.site, W - 64, H - 40); c.textAlign = 'left'; }
  return cv;
}

// The picture as a file a phone can hand to its share sheet.
export async function resultFile(state, opts) {
  const cv = await resultCanvas(state, opts); if (!cv) return null;
  const blob = await new Promise((res) => (cv.toBlob ? cv.toBlob(res, 'image/png') : res(null)));
  if (!blob) return null;
  try { return new File([blob], 'mobius-result.png', { type: 'image/png' }); } catch (e) { return blob; }
}
