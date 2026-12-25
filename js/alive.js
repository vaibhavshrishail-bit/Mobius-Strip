// Small moments that make the screens feel alive without getting in the way of the game:
// confetti for the ending, and the picture of the table that is shown between rounds.
import { icon, esc } from './icons.js?v=2ce88a87';

// No extras when the device asks for less motion, or when the big screen has been set to Calm.
const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.classList.contains('calm');

// A burst of confetti over `root`, in the given colours, that cleans up after itself.
export function confetti(root, colors, n = 90) {
  if (!root || still()) return null;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  let seed = 4242; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let html = '';
  for (let i = 0; i < n; i++) {
    const c = colors[i % colors.length], x = rnd() * 100, d = rnd() * 0.9, t = 2.6 + rnd() * 1.8, w = 8 + rnd() * 9, drift = (rnd() - 0.5) * 220, spin = (rnd() < 0.5 ? -1 : 1) * (360 + rnd() * 720);
    html += `<i style="left:${x.toFixed(1)}%;width:${w.toFixed(0)}px;height:${(w * (0.4 + rnd() * 0.5)).toFixed(0)}px;background:${c};animation-delay:${d.toFixed(2)}s;animation-duration:${t.toFixed(2)}s;--dx:${drift.toFixed(0)}px;--spin:${spin.toFixed(0)}deg"></i>`;
  }
  box.innerHTML = html; root.appendChild(box); setTimeout(() => box.remove(), 6200);
  return box;
}

// The table between rounds: every house as a bar of what it is worth, richest on top. Each row starts where the
// house stood a round ago and slides to where it stands now, so the eye sees who rose and who fell.
// rows: [{ id, name, color, sigil, now, was }]
export function standingsBars(rows, { title, note, extra }) {
  const max = Math.max(1, ...rows.map(r => Math.max(r.now, r.was))), H = 58;
  const before = [...rows].sort((a, b) => b.was - a.was), after = [...rows].sort((a, b) => b.now - a.now);
  const row = (r) => { const i0 = before.indexOf(r), i1 = after.indexOf(r), up = r.now - r.was;
    return `<div class="rb-row" style="--y0:${i0 * H}px;--y1:${i1 * H}px;--w0:${(r.was / max * 100).toFixed(1)}%;--w1:${(r.now / max * 100).toFixed(1)}%;--pc:${r.color}">
      <span class="tok">${icon(r.sigil, 22)}</span><b>${esc(r.name)}</b><div class="rb-bar"><i></i></div><span class="rb-n">${r.now.toLocaleString('en-US')}</span><small class="${up > 0 ? 'up' : up < 0 ? 'down' : ''}">${up > 0 ? '+' + up.toLocaleString('en-US') : up < 0 ? '−' + Math.abs(up).toLocaleString('en-US') : ''}</small></div>`; };
  return `<div class="rb-card"><header><h2>${esc(title)}</h2>${note ? `<p>${esc(note)}</p>` : ''}</header><div class="rb-rows" style="height:${rows.length * H}px">${rows.map(row).join('')}</div>${extra || ''}</div>`;
}

// The three best houses on their steps.
export function podium(top) {
  const step = (r, n) => r ? `<div class="pod p${n}"><span class="tok" style="--pc:${r.color}">${icon(r.sigil, n === 1 ? 34 : 26)}</span><b>${esc(r.name)}</b><i>${n}</i></div>` : '';
  return `<div class="podium" aria-hidden="true">${step(top[1], 2)}${step(top[0], 1)}${step(top[2], 3)}</div>`;
}
