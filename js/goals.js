// Tonight's three public goals and the omen, as markup. The big screen shows the board at the opening and between
// rounds; every phone shows it with that house's own progress.
import { GOALS, OMENS, OMEN_WORD, RULES, goalText, goalBase } from './data.js?v=e203c5f6';
import { goalAt, getP, wonGoal, goalsOpen, goalsOpenAt, barred } from './engine.js?v=e203c5f6';
import { icon, esc, lumen } from './icons.js?v=e203c5f6';
import { goalAhead, wonList } from './engine.js?v=e203c5f6';

const GROUP_ICON = { estate: 'tower', road: 'compass', purse: 'coin' };
const num = (n) => Number(n || 0).toLocaleString('en-US');
// What the omen says, and for the pot, what is in it.
export const omenNote = (state) => { const o = OMENS[state.omen]; return !o ? '' : state.omen === 'pot' && state.pot > 0 ? `${o.text} It holds ${num(state.pot)} now.` : o.text; };
// What a goal pays tonight: the whole prize to the first house, half to a later one, and half as much again
// under Rich Pickings.
export const prizeTonight = (state, id, later = false) => Math.round(goalBase(id, state.length) * (state.omen === 'rich' ? OMENS.rich.share : 1) * (later ? RULES.goalLater : 1) / 5) * 5;
// How far one house has got, in a few words.
export function goalProgress(g, at) {
  if (at.note) return at.note;
  if (at.of === 1) return 'Not yet';
  return `You have ${num(at.n)} of ${num(at.of)}`;
}
// When the goals open, in the words the screens use.
export const goalsWhen = (state) => (goalsOpen(state) ? 'They are open.' : `They open in round ${goalsOpenAt(state)}.`);
// me: the house whose progress to show, on its own phone. Leave it out on the big screen.
export function goalBoard(state, me = null) {
  if (!state || !state.goals) return '';
  const open = goalsOpen(state), shut = me && barred(state, me);
  const rows = state.goals.map((g) => {
    const d = GOALS[g.id]; if (!d) return '';
    const won = wonList(g).map(id => getP(state, id)).filter(Boolean), mine = me && wonGoal(g, me);
    let line = '';
    // Before the goals open, the house that met a goal first is first in line for it.
    const ahead = open ? [] : goalAhead(state, g).map(id => getP(state, id)).filter(Boolean);
    if (mine) line = '<small class="gb-at done">You have won this</small>';
    else if (shut) line = '<small class="gb-at shut">Closed to you while you have buildings</small>';
    else if (me) { const a = goalAt(state, me, g), met = a.of > 0 && a.n >= a.of, lead = ahead[0]; line = `<small class="gb-at${met ? ' met' : ''}">${esc(met ? (open ? 'You meet this' : lead && lead.id !== me ? `You meet this, after ${lead.name}. It pays when the goals open` : 'You met this first. It pays when the goals open') : goalProgress(g, a))}</small>`; }
    // The first house to reach it is named. After that the goal still pays half to each house that follows.
    const toks = (list) => list.slice(0, 7).map(p => `<span class="tok xs" style="--pc:${p.color}" title="${esc(p.name)}">${icon(p.sigil, 13)}</span>`).join('');
    const who = won.length ? `<span class="gb-won"><em>First: ${esc(me && won[0].id === me ? 'You' : won[0].name)}</em>${toks(won.slice(1))}</span>`
      : ahead.length && !(me && ahead[0].id === me && ahead.length === 1) ? `<span class="gb-won ahead"><em>Met first: ${esc(me && ahead[0].id === me ? 'You' : ahead[0].name)}</em>${toks(ahead.slice(1))}</span>` : '';
    return `<li class="gb-goal ${mine ? 'won mine' : 'open'}${won.length ? ' taken' : ''}" data-goal="${g.id}"><span class="gb-ic">${icon(GROUP_ICON[d.group] || 'star', 26)}</span><div class="gb-text"><b>${esc(d.name)}</b><p>${esc(goalText(g))}</p>${who}${line}</div><span class="gb-prize">${lumen(22)}<b>${num(prizeTonight(state, g.id, won.length > 0))}</b>${won.length ? '<small>for the next</small>' : ''}</span></li>`;
  }).join('');
  const o = OMENS[state.omen];
  return `<section class="goalboard${open ? ' is-open' : ''}"><h3>Tonight’s goals<span>${esc(goalsWhen(state))} First to reach one takes the prize, later houses half. Not a house that has built.</span></h3><ol>${rows}</ol>${o ? `<div class="gb-omen" data-omen="${esc(state.omen)}"><span class="gb-ic">${icon('moon', 26)}</span><div class="gb-text"><small>Tonight’s ${OMEN_WORD}</small><b>${esc(o.name)}</b><p>${esc(omenNote(state))}</p></div></div>` : ''}</section>`;
}
