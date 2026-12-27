// Tonight's three public goals and the omen, as markup. The big screen shows the board at the opening and between
// rounds; every phone shows it with that house's own progress.
import { GOALS, OMENS, OMEN_WORD, RULES, goalText, goalShort, goalBase } from './data.js?v=4d9e7c9c';
import { goalAt, getP, wonGoal, goalsOpen, goalsOpenAt, barred } from './engine.js?v=4d9e7c9c';
import { icon, esc, lumen } from './icons.js?v=4d9e7c9c';
import { goalAhead, wonList, underdogBonus } from './engine.js?v=4d9e7c9c';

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
// The one line that says how the race is paid, for the head of every goal list. The prize is said here once and not
// on each goal.
export const goalTerms = (state) => { const g = state.goals && state.goals[0]; if (!g) return ''; return `First player ${num(prizeTonight(state, g.id))}, later players ${num(prizeTonight(state, g.id, true))}. A player with a building can’t win one.`; };
const whenShort = (state) => (goalsOpen(state) ? 'Open now' : `Open in round ${goalsOpenAt(state)}`);
const omenBlock = (state) => { const o = OMENS[state.omen]; return o ? `<div class="gb-omen" data-omen="${esc(state.omen)}"><span class="gb-ic">${icon('moon', 26)}</span><div class="gb-text"><small>Tonight’s ${OMEN_WORD}</small><b>${esc(o.name)}</b><p>${esc(omenNote(state))}</p></div></div>` : ''; };
// The goals on a phone, with that house's own progress. Each goal is said in a few plain words; a tap on one opens the
// exact rule and its name. shown: the goal that is open.
export function goalBoard(state, me = null, shown = null) {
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
    else if (me) { const a = goalAt(state, me, g), met = a.of > 0 && a.n >= a.of, lead = ahead[0]; line = `<small class="gb-at${met ? ' met' : ''}">${esc(met ? (open ? 'You meet this' : lead && lead.id !== me ? `Behind ${lead.name}. Stay qualified until round ${goalsOpenAt(state)}` : `First in line. Stay qualified until round ${goalsOpenAt(state)}`) : goalProgress(g, a) + (g.id === 'lean' ? ` · You are in the ${underdogBonus(state, me) > 0 ? 'bottom half now, so a win counts' : 'top half now, so a win would not count'}` : ''))}</small>`; }
    // The first house to reach it is named. After that the goal still pays half to each house that follows.
    const toks = (list) => list.slice(0, 7).map(p => `<span class="tok xs" style="--pc:${p.color}" title="${esc(p.name)}">${icon(p.sigil, 13)}</span>`).join('');
    const who = won.length ? `<span class="gb-won"><em>First: ${esc(me && won[0].id === me ? 'You' : won[0].name)}</em>${toks(won.slice(1))}</span>`
      : ahead.length && me && ahead[0].id === me ? (ahead.length > 1 ? `<span class="gb-won ahead"><em>Next in line:</em>${toks(ahead.slice(1))}</span>` : '')
      : ahead.length ? `<span class="gb-won ahead"><em>Met first: ${esc(ahead[0].name)}</em>${toks(ahead.slice(1))}</span>` : '';
    // On a phone a tap opens the exact rule. On the big screen, between rounds, the plain words and who is first are enough.
    const more = shown === g.id, tap = me !== null;
    return `<li class="gb-goal ${mine ? 'won mine' : 'open'}${won.length ? ' taken' : ''}${more ? ' more' : ''}" data-goal="${g.id}"${tap ? ` data-act="goalMore" role="button" aria-expanded="${more}"` : ''}><span class="gb-ic">${icon(GROUP_ICON[d.group] || 'star', 22)}</span><div class="gb-text"><b>${esc(goalShort(g))}</b>${more ? `<p>${esc(goalText(g))}</p>` : ''}${who}${line}</div>${tap ? `<span class="gb-more" aria-hidden="true">${more ? '−' : '+'}</span>` : ''}</li>`;
  }).join('');
  return `<section class="goalboard${open ? ' is-open' : ''}"><h3><i>Tonight’s goals</i><span><b>${esc(whenShort(state))}.</b> ${esc(goalTerms(state))}</span></h3><ol>${rows}</ol>${omenBlock(state)}</section>`;
}
// The goals and the omen as the game opens on the big screen: each goal in a few plain words, large enough to read
// from the couch. The exact rule for each is on every phone.
export function goalOpening(state) {
  if (!state || !state.goals) return '';
  const rows = state.goals.map((g) => { const d = GOALS[g.id]; return d ? `<li class="go-goal" data-goal="${g.id}"><span class="gb-ic">${icon(GROUP_ICON[d.group] || 'star', 30)}</span><div><b>${esc(goalShort(g))}</b></div></li>` : ''; }).join('');
  return `<section class="goalboard opening-goals"><h3><i>Tonight’s goals</i><span><b>${esc(whenShort(state))}.</b> ${esc(goalTerms(state))}</span></h3><ol>${rows}</ol>${omenBlock(state)}</section>`;
}

// The three goals in one row, for the big screen's turn card: there every turn while the table waits for a roll, so
// nobody has to look at a phone to see where the race stands. Each is a few plain words; a house that is first is
// shown by its token, as on the board.
export function goalStrip(state) {
  if (!state || !state.goals) return '';
  const open = goalsOpen(state), tk = (p) => `<span class="tok xs" style="--pc:${p.color}" title="${esc(p.name)}">${icon(p.sigil, 13)}</span>`;
  const chips = state.goals.map((g) => {
    const d = GOALS[g.id]; if (!d) return '';
    const won = wonList(g).map(id => getP(state, id)).filter(Boolean), ahead = open ? [] : goalAhead(state, g).map(id => getP(state, id)).filter(Boolean);
    const says = won.length ? `${won[0].name} was first. The next player takes ${num(prizeTonight(state, g.id, true))}.` : open ? `Open. ${num(prizeTonight(state, g.id))} to the first player.` : ahead.length ? `${ahead[0].name} is first in line. It opens in round ${goalsOpenAt(state)}.` : `Opens in round ${goalsOpenAt(state)}.`;
    const first = won[0] || ahead[0];
    return `<span class="gchip${won.length ? ' taken' : open ? ' open' : ahead.length ? ' wait ahead' : ' wait'}" data-goal="${g.id}" title="${esc(goalText(g) + ' ' + says)}"><span class="gb-ic">${icon(GROUP_ICON[d.group] || 'star', 18)}</span><b>${esc(goalShort(g))}</b>${first ? `<span class="gchip-by">${tk(first)}<em>${won.length ? 'first' : 'in line'}</em></span>` : ''}</span>`;
  }).join('');
  return `<div class="ecard-goals" aria-label="Tonight’s goals">${chips}</div>`;
}
// Beside the round on the turn card: tonight's omen by name, and whether the goals are open yet.
export function goalTags(state, omenOnly) {
  if (!state || !state.goals) return '';
  const o = OMENS[state.omen];
  return `${o ? `<span class="etag omen" title="${esc(omenNote(state))}">${icon('moon', 16)}${esc(o.name)}</span>` : ''}${omenOnly ? '' : `<span class="etag when${goalsOpen(state) ? ' open' : ''}">${goalsOpen(state) ? 'Goals open' : `Goals from round ${goalsOpenAt(state)}`}</span>`}`;
}
