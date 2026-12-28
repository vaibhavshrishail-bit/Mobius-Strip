// The story of the game: what every house was worth at the end of each round, as a line chart, with
// the turning points numbered on it. Shown on the big screen and on every phone when the game ends.
// The chart sits on a night-coloured card. Lines wear the house colours themselves (see CHART_COLORS),
// each line ends in a leader to its house's sigil token so identity never rests on colour alone, and
// every value is also in the hover readout and in the table behind the chart.
import { STOPS, REALMS, CHART_COLORS, CHART_SURFACE } from './data.js?v=fe77e36f';
import { icon, esc } from './icons.js?v=fe77e36f';

const num = (n) => Number(n).toLocaleString('en-US');
const lineOf = (p) => CHART_COLORS[p.color] || p.color;
function axis(max) {
  const step = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find(s => max / s <= 5) || 100000;
  return { step, top: Math.max(step, Math.ceil(max / step) * step) };
}

// A handful of moments worth pointing at, in the order they happened.
export function turningPoints(state) {
  const st = state.story; if (!st) return [];
  const P = (id) => state.players.find(p => p.id === id), idx = (id) => state.players.findIndex(p => p.id === id), out = [];
  if (st.realm && P(st.realm.p)) out.push({ r: st.realm.r, pi: idx(st.realm.p), text: `${P(st.realm.p).name} completes ${REALMS[st.realm.realm].name}, the first whole realm.` });
  if (st.toll && P(st.toll.p) && P(st.toll.to)) out.push({ r: st.toll.r, pi: idx(st.toll.p), text: `${P(st.toll.p).name} pays ${P(st.toll.to).name} ${num(st.toll.amt)} at ${STOPS[st.toll.stop].name}, the biggest toll of the game.` });
  if (st.bid && P(st.bid.p)) out.push({ r: st.bid.r, pi: idx(st.bid.p), text: `${P(st.bid.p).name} wins ${STOPS[st.bid.stop].name} for ${num(st.bid.amt)}, the highest bid at auction.` });
  if (st.ruins && st.ruins.length && P(st.ruins[0].p)) out.push({ r: st.ruins[0].r, pi: idx(st.ruins[0].p), text: `${P(st.ruins[0].p).name} is ruined${st.ruins.length > 1 ? `, the first of ${st.ruins.length} ruins` : ''}.` });
  if (st.lead && P(st.lead.p)) out.push({ r: st.lead.r, pi: idx(st.lead.p), text: `${P(st.lead.p).name} takes the lead and keeps it to the end.` });
  return out.sort((a, b) => a.r - b.r).slice(0, 5).map((m, i) => ({ ...m, n: i + 1 }));
}

// Geometry shared by the drawing and the hover layer.
function frame(state, compact) {
  const hist = state.story.hist, W = compact ? 360 : 1000, H = compact ? 240 : 455;
  const L = compact ? 44 : 66, Rm = compact ? 38 : 60, T = compact ? 14 : 18, B = compact ? 26 : 32, PW = W - L - Rm, PH = H - T - B;
  const rounds = hist.map(h => h.r), R = Math.max(1, hist.length - 1), max = Math.max(1, ...hist.map(h => Math.max(...h.w))), ax = axis(max);
  return { hist, W, H, L, T, PW, PH, R, ax, rounds, x: (i) => L + (i / R) * PW, y: (v) => T + PH - (v / ax.top) * PH, compact };
}

export function storyHtml(state, compact = false) {
  const st = state.story; if (!st || !st.hist || st.hist.length < 2) return '';
  const f = frame(state, compact), { hist, W, H, L, T, PW, PH, R, ax, x, y } = f, ps = state.players, marks = turningPoints(state);
  const fs = compact ? 11 : 15, lw = compact ? 2 : 3, text = '#aab0d6';
  let g = '';
  for (let v = 0; v <= ax.top; v += ax.step) g += `<line x1="${L}" x2="${L + PW}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" stroke-opacity="${v === 0 ? 0.32 : 0.12}" stroke-width="1"/><text x="${L - 8}" y="${y(v) + fs * 0.35}" text-anchor="end" font-size="${fs}" fill="${text}">${num(v)}</text>`;
  const every = R <= 13 ? 1 : R <= 26 ? 2 : 5;
  hist.forEach((h, i) => { if (i === 0 || i % every === 0 || i === R) { if (i !== R && R - i < every * 0.7) return; g += `<text x="${x(i)}" y="${T + PH + fs + 8}" text-anchor="middle" font-size="${fs}" fill="${text}">${h.r === 0 ? 'Start' : h.r}</text>`; } });
  // Lines, drawn weakest first so the winner's line lies on top.
  const order = ps.map((p, i) => i).sort((a, b) => hist[R].w[a] - hist[R].w[b]);
  for (const i of order) g += `<path d="${hist.map((h, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(h.w[i]).toFixed(1)}`).join('')}" fill="none" stroke="${lineOf(ps[i])}" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round"/>`;
  // Each line ends in a dot, and a leader runs from it to the house's token in the gutter.
  const tr = compact ? 10 : 14, gap = tr * 2 + 3, tx = L + PW + (compact ? 22 : 34);
  const ends = order.slice().reverse().map(i => ({ i, y: y(hist[R].w[i]) }));
  // Tokens sit beside their line ends where they can; where lines finish close together they are spread
  // down the gutter, then pushed back up from the bottom, so the column always stays inside the plot.
  const top = T + tr, bottom = T + PH, room = Math.min(gap, ends.length > 1 ? (bottom - top) / (ends.length - 1) : gap); let prev = -Infinity;
  for (const e of ends) { e.ty = Math.max(e.y, prev + room, top); prev = e.ty; }
  for (let k = ends.length - 1; k >= 0; k--) ends[k].ty = Math.min(ends[k].ty, k === ends.length - 1 ? bottom : ends[k + 1].ty - room);
  for (const e of ends) {
    const p = ps[e.i];
    g += `<path d="M${x(R) + 5} ${e.y.toFixed(1)}L${tx - tr - 2} ${e.ty.toFixed(1)}" stroke="#fff" stroke-opacity=".4" stroke-width="1" fill="none"/><circle cx="${x(R)}" cy="${e.y.toFixed(1)}" r="${compact ? 4 : 5.5}" fill="${lineOf(p)}" stroke="${CHART_SURFACE}" stroke-width="2"/>`;
    g += `<g transform="translate(${tx} ${e.ty.toFixed(1)})"><circle r="${tr}" fill="${p.color}" stroke="#0c0e24" stroke-width="2"/><g transform="translate(${-tr * 0.62} ${-tr * 0.62})" style="color:#1d2038">${icon(p.sigil, tr * 1.24)}</g></g>`;
  }
  // Turning points: a numbered flag on the line of the house it happened to.
  for (const m of marks) {
    const k = Math.max(0, hist.findIndex(h => h.r >= m.r)), px = x(k < 0 ? R : k), py = y(hist[k < 0 ? R : k].w[m.pi]), fr = compact ? 8 : 11, fy = Math.max(T + fr, py - (compact ? 20 : 28));
    g += `<line x1="${px}" x2="${px}" y1="${py}" y2="${fy}" stroke="#fbf6e9" stroke-width="1.5"/><circle cx="${px}" cy="${py}" r="3" fill="#fbf6e9"/><circle cx="${px}" cy="${fy}" r="${fr}" fill="#fbf6e9" stroke="#0c0e24" stroke-width="2"/><text x="${px}" y="${fy + fr * 0.4}" text-anchor="middle" font-size="${fr * 1.25}" font-weight="800" fill="#1d2038">${m.n}</text>`;
  }
  g += `<line class="story-cross" x1="0" x2="0" y1="${T}" y2="${T + PH}" stroke="#fbf6e9" stroke-width="1" visibility="hidden"/>`;
  const legend = ps.map(p => `<li><i style="background:${lineOf(p)}"></i><span class="tok sm" style="--pc:${p.color}">${icon(p.sigil, 13)}</span>${esc(p.name)}</li>`).join('');
  const table = `<table><thead><tr><th>Round</th>${ps.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${hist.map(h => `<tr><th>${h.r === 0 ? 'Start' : h.r}</th>${h.w.map(v => `<td>${num(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return `<section class="story ${compact ? 'compact' : ''}" data-story>
    <header><h3>The story of the game</h3><p>What each player was worth at the end of every round.</p></header>
    <div class="story-plot"><svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="Line chart of every player's worth, round by round. The same numbers are in the table below.">${g}</svg><div class="story-tip" hidden></div></div>
    <ul class="story-legend">${legend}</ul>
    ${marks.length ? `<ol class="story-marks">${marks.map(m => `<li><i>${m.n}</i><span><b>Round ${m.r}.</b> ${esc(m.text)}</span></li>`).join('')}</ol>` : ''}
    <details class="story-table"><summary>Round by round, as a table</summary><div class="scroll">${table}</div></details>
  </section>`;
}

// The hover layer: a hairline that snaps to the nearest round, and one readout listing every house there.
export function wireStory(root, state) {
  const box = root.querySelector('[data-story]'); if (!box || box.dataset.wired || !state.story) return;
  box.dataset.wired = '1';
  const compact = box.classList.contains('compact'), f = frame(state, compact), svg = box.querySelector('svg'), cross = box.querySelector('.story-cross'), tip = box.querySelector('.story-tip'), plot = box.querySelector('.story-plot');
  let at = -1;
  const show = (i) => {
    at = Math.max(0, Math.min(f.R, i)); const h = f.hist[at], px = f.x(at);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    tip.textContent = ''; const head = document.createElement('b'); head.textContent = h.r === 0 ? 'At the start' : `End of round ${h.r}`; tip.appendChild(head);
    state.players.map((p, i2) => ({ p, v: h.w[i2] })).sort((a, b) => b.v - a.v).forEach(({ p, v }) => {
      const row = document.createElement('div'), key = document.createElement('i'), val = document.createElement('strong'), name = document.createElement('span');
      key.style.background = lineOf(p); val.textContent = num(v); name.textContent = p.name; row.append(key, val, name); tip.appendChild(row);
    });
    tip.hidden = false; const left = px / f.W < 0.55;
    tip.style.left = left ? `calc(${(px / f.W) * 100}% + 12px)` : 'auto'; tip.style.right = left ? 'auto' : `calc(${(1 - px / f.W) * 100}% + 12px)`;
  };
  const hide = () => { at = -1; cross.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  const move = (e) => { const r = svg.getBoundingClientRect(), vx = ((e.clientX - r.left) / r.width) * f.W; show(Math.round(((vx - f.L) / f.PW) * f.R)); };
  plot.addEventListener('pointermove', move); plot.addEventListener('pointerdown', move); plot.addEventListener('pointerleave', hide);
  svg.addEventListener('focus', () => show(f.R)); svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { show((at < 0 ? f.R : at) - 1); e.preventDefault(); } else if (e.key === 'ArrowRight') { show((at < 0 ? 0 : at) + 1); e.preventDefault(); } });
}
