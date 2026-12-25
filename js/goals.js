// Tonight's three public goals and the omen, as markup. The big screen shows the board at the opening and between
// rounds; every phone shows it with that house's own progress.
import { GOALS, OMENS, OMEN_WORD, goalText } from './data.js?v=85a7b8ea';
import { goalAt, getP } from './engine.js?v=85a7b8ea';
import { icon, esc, lumen } from './icons.js?v=85a7b8ea';

const GROUP_ICON = { estate: 'tower', road: 'compass', purse: 'coin' };
const num = (n) => Number(n || 0).toLocaleString('en-US');
// What the omen says, and for the pot, what is in it.
export const omenNote = (state) => { const o = OMENS[state.omen]; return !o ? '' : state.omen === 'pot' && state.pot > 0 ? `${o.text} It holds ${num(state.pot)} now.` : o.text; };
// How far one house has got, in a few words.
export function goalProgress(g, at) {
  if (g.id === 'citadel') return at.n ? `Your tallest building is level ${at.n} of ${at.of}` : 'No buildings yet';
  if (at.of === 1) return 'Not yet';
  return `You have ${num(at.n)} of ${num(at.of)}`;
}
// me: the house whose progress to show, on its own phone. Leave it out on the big screen.
export function goalBoard(state, me = null) {
  if (!state || !state.goals) return '';
  const rows = state.goals.map((g) => {
    const d = GOALS[g.id]; if (!d) return '';
    const by = g.by ? getP(state, g.by) : null, at = me && !by ? goalAt(state, me, g) : null;
    const right = by ? `<span class="gb-by"><span class="tok" style="--pc:${by.color}">${icon(by.sigil, 20)}</span><b>${by.id === me ? 'You' : esc(by.name)}</b></span>` : `<span class="gb-prize">${lumen(22)}<b>${d.prize}</b></span>`;
    return `<li class="gb-goal ${by ? 'won' : 'open'}${by && by.id === me ? ' mine' : ''}" data-goal="${g.id}"><span class="gb-ic">${icon(GROUP_ICON[d.group] || 'star', 26)}</span><div class="gb-text"><b>${esc(d.name)}</b><p>${esc(goalText(g))}</p>${at ? `<small class="gb-at">${esc(goalProgress(g, at))}</small>` : ''}</div>${right}</li>`;
  }).join('');
  const o = OMENS[state.omen];
  return `<section class="goalboard"><h3>Tonight’s goals<span>The first house to reach one takes its prize.</span></h3><ol>${rows}</ol>${o ? `<div class="gb-omen" data-omen="${esc(state.omen)}"><span class="gb-ic">${icon('moon', 26)}</span><div class="gb-text"><small>Tonight’s ${OMEN_WORD}</small><b>${esc(o.name)}</b><p>${esc(omenNote(state))}</p></div></div>` : ''}</section>`;
}
