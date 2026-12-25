// Tonight's three public goals and the omen, as markup. The big screen shows the board at the opening and between
// rounds; every phone shows it with that house's own progress.
import { GOALS, OMENS, OMEN_WORD, goalText } from './data.js?v=562b60e1';
import { goalAt, getP, hasGoal } from './engine.js?v=562b60e1';
import { icon, esc, lumen } from './icons.js?v=562b60e1';

const GROUP_ICON = { estate: 'tower', road: 'compass', purse: 'coin' };
const num = (n) => Number(n || 0).toLocaleString('en-US');
// What the omen says, and for the pot, what is in it.
export const omenNote = (state) => { const o = OMENS[state.omen]; return !o ? '' : state.omen === 'pot' && state.pot > 0 ? `${o.text} It holds ${num(state.pot)} now.` : o.text; };
// Under Second Prize a goal stays open for one more house, at half the prize.
const halfPrize = (d) => Math.round(d.prize * OMENS.second.share / 5) * 5;
// How far one house has got, in a few words.
export function goalProgress(g, at) {
  if (at.note) return at.note;
  if (at.of === 1) return 'Not yet';
  return `You have ${num(at.n)} of ${num(at.of)}`;
}
// me: the house whose progress to show, on its own phone. Leave it out on the big screen.
export function goalBoard(state, me = null) {
  if (!state || !state.goals) return '';
  const rows = state.goals.map((g) => {
    const d = GOALS[g.id]; if (!d) return '';
    const by = g.by ? getP(state, g.by) : null, by2 = g.by2 ? getP(state, g.by2) : null;
    // A second prize is still to be won while the omen says so and nobody has taken it.
    // A house wins one goal a game, so once it has a prize its phone stops counting toward the others.
    const second = state.omen === 'second' && by && !by2, done = me && hasGoal(state, me), chasing = me && !done && (!by || second);
    const at = chasing ? goalAt(state, me, g) : null;
    const right = by ? `<span class="gb-by"><span class="tok" style="--pc:${by.color}">${icon(by.sigil, 20)}</span><b>${by.id === me ? 'You' : esc(by.name)}</b></span>` : `<span class="gb-prize">${lumen(22)}<b>${d.prize}</b></span>`;
    const more = second ? `<small class="gb-second">Second prize, ${halfPrize(d)}, still to win</small>` : by2 ? `<small class="gb-second">Second: ${by2.id === me ? 'You' : esc(by2.name)}</small>` : '';
    return `<li class="gb-goal ${by ? 'won' : 'open'}${second ? ' half' : ''}${(by && by.id === me) || (by2 && by2.id === me) ? ' mine' : ''}" data-goal="${g.id}"><span class="gb-ic">${icon(GROUP_ICON[d.group] || 'star', 26)}</span><div class="gb-text"><b>${esc(d.name)}</b><p>${esc(goalText(g))}</p>${more}${at ? `<small class="gb-at">${esc(goalProgress(g, at))}</small>` : done && (!by || second) ? '<small class="gb-at done">You have your goal for tonight</small>' : ''}</div>${right}</li>`;
  }).join('');
  const o = OMENS[state.omen];
  return `<section class="goalboard"><h3>Tonight’s goals<span>The first house to reach one takes its prize. One goal a house.</span></h3><ol>${rows}</ol>${o ? `<div class="gb-omen" data-omen="${esc(state.omen)}"><span class="gb-ic">${icon('moon', 26)}</span><div class="gb-text"><small>Tonight’s ${OMEN_WORD}</small><b>${esc(o.name)}</b><p>${esc(omenNote(state))}</p></div></div>` : ''}</section>`;
}
