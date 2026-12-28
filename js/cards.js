// A card for everything that happens. The big screen shows them in its spotlight, one at a time, and
// phones show the ones that concern their own house. Each card is the poster of the stop involved, a
// label, a title and one or two plain lines. Everything a card says comes from the event itself, so a
// card played back a few seconds late still tells the truth about that moment.
import { STOPS, RULES, CARDS, SIDES, REALMS, REALM_STOPS, GOALS, OMENS, OMEN_WORD, goalText, goalShort, passWords, cardVoice, sideOf, twinOf, stopKind, bandStyle, MISTS_POS, diceFor } from './data.js?v=fe77e36f';
import { stopArt } from './art.js?v=fe77e36f';
import { howPic } from './howto.js?v=fe77e36f';
import { goalStrip } from './goals.js?v=fe77e36f';
import { icon, esc, lumen } from './icons.js?v=fe77e36f';

const DECK_STOP = { favor: { above: 3, below: 20 }, fate: { above: 13, below: 25 } };
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const num = (n) => Number(n).toLocaleString('en-US');

// One side of a trade in words: "Spring Waygate, Night Market and 50 coins", or "nothing".
export function tradeList(x) {
  const parts = [...(x.stops || []).map(id => STOPS[id].name), x.cash ? `${num(x.cash)} coins` : '', x.lanterns ? `${x.lanterns} Lantern${x.lanterns > 1 ? 's' : ''}` : '', x.passes ? passWords(x.passes) : ''].filter(Boolean);
  return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0] || 'nothing';
}

// ctx.pos(pid) says where that house's token is standing on the big screen right now.
export function eventCard(state, f, ctx = {}) {
  const P = (id) => state.players.find(p => p.id === id) || { id, name: 'the bank', color: '#c9c3a8', sigil: 'coin' };
  const p = f.p ? P(f.p) : null, s = f.stop !== undefined ? STOPS[f.stop] : null, three = diceFor(state.length) === 3;
  switch (f.k) {
    case 'turn': {
      const at = ctx.pos ? ctx.pos(f.p) : null, here = at !== null && at !== undefined ? STOPS[at] : null;
      return { tone: 'turn', label: f.last ? 'Final round' : `Round ${f.r}`, title: `${p.name}'s turn`, line: here ? `Standing at ${here.name}, in the ${SIDES[sideOf(here.id)].short}.` : '', stop: here ? here.id : 0, who: p };
    }
    case 'twist': return { tone: 'info', label: 'The Twist', title: f.down ? 'Down into the Below' : 'Back up to the Above', line: `${p.name} runs off the end of the strip and comes back in on the left, on the other side.`, pic: f.down ? 'twistdown' : 'twistup', who: p };
    case 'land': {
      if (f.kind === 'free') return { tone: 'offer', label: 'Unclaimed', title: s.name, line: `${p.name} may claim it for ${num(s.price)}, or send it to auction.`, stop: s.id, who: p, amt: num(s.price), unit: true };
      if (f.kind === 'own') return { tone: 'info', label: 'Home ground', title: s.name, line: `${p.name} holds this stop. Nothing to pay.`, stop: s.id, who: p };
      if (f.kind === 'twinfree') return { tone: 'good', label: OMENS.twins.name, title: s.name, line: `${p.name} holds its twin, ${STOPS[twinOf(s.id)].name}, and pays ${P(f.to).name} nothing.`, stop: s.id, who: p };
      if (f.kind === 'opengate') return { tone: 'info', label: OMENS.gates.name, title: s.name, line: `${p.name} may stop here, or step through to any other Waygate.`, stop: s.id, who: p };
      if (f.kind === 'passage') return { tone: 'good', label: 'Free passage', title: s.name, line: `${p.name} pays ${P(f.to).name} nothing. ${f.left ? `${cap(passWords(f.left))} left.` : 'That was the last one.'}`, stop: s.id, who: p };
      if (f.kind === 'fog') return { tone: 'info', label: OMENS.fog.name, title: s.name, line: `${P(f.to).name} is lost in the Mist and collects nothing, so ${p.name} passes free.`, stop: s.id, who: p };
      if (f.kind === 'mortgaged') return { tone: 'info', label: 'Mortgaged', title: s.name, line: `${P(f.to).name} has mortgaged it, so ${p.name} passes free.`, stop: s.id, who: p };
      if (f.kind === 'pass') return { tone: 'info', label: 'Just passing', title: s.name, line: `${p.name} skirts the edge of the fog and walks on.`, stop: s.id, who: p };
      if (f.kind === 'exchange') return { tone: 'info', label: 'The bell rings', title: s.name, line: `${p.name} rings the auction bell. A free stop goes under the hammer.`, stop: s.id, who: p };
      if (f.kind === 'exchange-empty') return { tone: 'good', label: 'The bell rings', title: s.name, line: `Nothing is left to sell, so ${p.name} collects ${RULES.exchangeBonus}.`, stop: s.id, who: p, amt: '+' + RULES.exchangeBonus };
      return { tone: 'info', label: stopKind(s), title: s.name, line: `${p.name} stops here. Nothing to pay.`, stop: s.id, who: p };
    }
    case 'toll': {
      const owner = P(f.to), twin = STOPS[twinOf(s.id)];
      return { tone: 'bad', label: 'Toll', title: s.name, line: `${p.name} pays ${owner.name}.`, detail: f.half ? `Toll ${num(f.full)}, halved for holding its twin, ${twin.name}.` : f.why ? `${cap(f.why)}.` : '', stop: s.id, who: p, to: owner, amt: '−' + num(f.amt) };
    }
    case 'levy': return { tone: 'bad', label: 'Tithe', title: s.name, line: `${p.name} pays the bank.`, detail: f.min ? `The minimum of ${s.min}.` : `${Math.round(s.rate * 100)}% of their worth of ${num(f.worth)}.`, stop: s.id, who: p, amt: '−' + num(f.amt) };
    case 'card': {
      const c = CARDS[f.deck][f.i], side = f.side === 'below' ? 'below' : 'above';
      return { tone: f.deck, label: `${f.deck === 'fate' ? 'Fate' : 'Favor'}, drawn in the ${SIDES[side].short}`, title: c.does, voice: cardVoice(f.deck, f.i, side), line: `Drawn by ${p.name}.`, stop: DECK_STOP[f.deck][side], who: p, long: true };
    }
    case 'buy': return { tone: 'good', label: 'Claimed', title: s.name, line: `${p.name} claims it for ${num(f.amt)}.`, stop: s.id, who: p, stamp: p, amt: '−' + num(f.amt) };
    case 'sold': return { tone: 'good', label: 'Sold at auction', title: s.name, line: `${p.name} wins it for ${num(f.amt)}.`, detail: `List price ${num(s.price)}.`, stop: s.id, who: p, stamp: p, amt: '−' + num(f.amt) };
    case 'nosale': return { tone: 'info', label: 'No sale', title: s.name, line: 'Nobody bid, so it stays unclaimed.', stop: s.id };
    case 'auction': {
      const a = state.auction && state.auction.stop === s.id ? state.auction : null, hi = a && a.high ? P(a.high) : null;
      return { tone: 'auction', label: 'Auction on every phone', title: s.name, line: hi ? `Led by ${hi.name}.` : `Bidding opens at ${RULES.minBid}. List price ${num(s.price)}.`, stop: s.id, who: hi, amt: hi ? num(a.bid) : null, unit: true, clock: !!a };
    }
    case 'build': return { tone: f.down ? 'info' : 'good', label: f.down ? 'Sold off' : f.lv >= 5 ? 'Citadel raised' : 'Lodge raised', title: s.name, line: `${p.name} ${f.down ? 'sells a building here' : 'builds here'}. The toll is now ${num(s.rent[f.lv])}.`, stop: s.id, who: p, pips: f.lv };
    case 'mists': return { tone: 'bad', label: 'Lost in the Mist', title: STOPS[MISTS_POS].name, line: f.why === 'fogwall' ? `${p.name} walked through ${STOPS.find(x => x.type === 'fogwall').name} and surfaces straight above it.` : f.why === 'doubles' ? `A third double in a row. The fog closes in on ${p.name}.` : `${p.name} is lost in the fog.`, detail: `Roll ${three ? 'any pair' : 'doubles'}, pay a guide ${RULES.bail}, or use a Lantern.`, stop: MISTS_POS, who: p };
    case 'stuck': return { tone: 'info', label: 'Still lost', title: STOPS[MISTS_POS].name, line: `No ${three ? 'pair' : 'doubles'} for ${p.name}. That was try ${f.tries} of 3.`, stop: MISTS_POS, who: p };
    case 'free': return { tone: 'good', label: 'Out of the Mist', title: STOPS[MISTS_POS].name, line: f.how === 'doubles' ? `${p.name} rolls ${three ? 'a pair' : 'doubles'} and walks out.` : f.how === 'lantern' ? `${p.name} raises the Lantern and walks out.` : `${p.name} pays a guide ${RULES.bail} and is led out.`, stop: MISTS_POS, who: p };
    case 'gate': return { tone: 'info', label: 'Through the Waygate', title: STOPS[f.to].name, line: `${p.name} steps through from the ${STOPS[f.from].name}.`, stop: f.to, who: p };
    case 'cash': {
      if (f.why === 'omen') {
        // Tonight's omen paying out: the card names the omen and says why this house collects.
        const o = OMENS[f.o] || { name: '' };
        const line = f.o === 'fee' ? `${p.name} let ${f.stop !== undefined ? STOPS[f.stop].name : 'the stop'} go to auction, and gets 20% of the winning bid.` : `${p.name} collects.`;
        return { tone: 'good', label: `Tonight’s ${OMEN_WORD}`, title: o.name, line, stop: f.stop !== undefined ? f.stop : ctx.pos ? ctx.pos(f.p) : 0, who: p, amt: '+' + num(f.amt) };
      }
      if (f.why !== 'stipend') return null;
      return { tone: 'good', label: 'Home again', title: STOPS[0].name, line: `${p.name} comes back up through the Twist and collects the Firstlight Stipend.`, detail: f.extra ? `${num(f.amt - f.extra)}, plus ${f.extra} for being ${f.small ? 'the player worth the least' : 'in the bottom half by worth'}.` : '', stop: 0, who: p, amt: '+' + num(f.amt) };
    }
    case 'goal': {
      // A public goal is reached. What it asked for is read from the game, which fixed it at the start.
      const d = GOALS[f.g], g = (state.goals || []).find(x => x.id === f.g); if (!d) return null;
      // The goal is named by what it asked for, in plain words; its own name comes second.
      return { tone: 'good', label: 'Goal reached', title: g ? goalShort(g) : d.name, long: true, line: `${p.name} ${f.nth > 1 ? 'reaches it too, and takes half the prize' : 'is the first to reach it, and takes the prize'}${f.pot ? `, with ${OMENS.pot.name}` : ''}.`, detail: `${d.name}.` + (f.pot ? ` The pot held ${num(f.pot)}.` : ''), pic: 'win', who: p, stamp: p, amt: '+' + num(f.amt) };
    }
    case 'cardfx': {
      // What a card aimed at the richest house did, with that house named.
      // The card says who was richest as it was turned over and what that house was worth, so nobody has to ask.
      const lead = P(f.to), was = f.worth !== undefined ? `, worth ${num(f.worth)}${f.next ? ` to ${P(f.next).name}’s ${num(f.nextWorth)}` : ''}` : '';
      if (f.kind === 'none') return f.why === 'self'
        ? { tone: 'info', label: 'No effect', title: p.name, line: `${p.name} is the richest player right now${was}.`, detail: 'This card acts on the richest player, so it does nothing for the player who drew it.', stop: ctx.pos ? ctx.pos(f.p) : 0, who: p }
        : { tone: 'info', label: 'No effect', title: 'No richest player', line: `${(f.level || []).map(id => P(id).name).join(' and ')} are level${f.worth !== undefined ? ` on ${num(f.worth)}` : ''}.`, detail: 'With no single richest player, the card does nothing.', stop: ctx.pos ? ctx.pos(f.p) : 0, who: p };
      if (f.kind === 'cap') return { tone: 'info', label: 'Toll ceiling', title: lead.name, line: `${lead.name} is the richest player right now${was}.`, detail: `No stop of ${lead.name} charges more than ${num(f.max)} until the end of round ${f.until}, whoever is richest by then.`, stop: ctx.pos ? ctx.pos(f.to) : 0, who: lead };
      return { tone: 'good', label: 'Free passage', title: `${p.name}`, line: `${lead.name} is the richest player right now${was}.`, detail: `${p.name} takes ${passWords(f.count)} on ${lead.name}’s stops, and keeps them whoever is richest later.`, stop: ctx.pos ? ctx.pos(f.p) : 0, who: p, to: lead, both: true };
    }
    case 'goalsopen': {
      // Half-time, or the set round of a Saga: from here the three goals pay.
      // The three goals are shown beneath in the same plain words as on every turn card.
      return { tone: 'good', label: 'Tonight’s goals', title: 'The goals are open', line: 'First player to each takes the prize. Later players take half.', extra: goalStrip(state), pic: 'win' };
    }
    case 'debt': return { tone: 'bad', label: 'In debt', title: `${p.name} owes ${num(f.amt)}`, line: 'Selling buildings and mortgaging stops to cover it.', stop: ctx.pos ? ctx.pos(f.p) : 0, who: p };
    case 'bankrupt': return { tone: 'bad', label: 'Ruined', title: p.name, line: f.saga ? 'They cannot pay, and the Saga ends with it.' : `The bank takes back every stop. They start again with a Second Wind of ${RULES.grant}.`, stop: 18, who: p };
    case 'trade': {
      const A = P(f.a), B = P(f.b), gave = f.give ? tradeList(f.give) : '', got = f.want ? tradeList(f.want) : '';
      if (f.truce) return { tone: 'good', label: 'Truce', title: `${A.name} and ${B.name}`, line: f.give.passes === f.want.passes ? `${cap(passWords(f.give.passes))} each, on the other’s stops.` : `${B.name} gets ${passWords(f.give.passes)}, ${A.name} ${passWords(f.want.passes)}.`, detail: 'A landing there costs nothing until they are used up.', stop: 18, who: A, to: B, both: true, long: (A.name + B.name).length > 22 };
      return { tone: 'good', label: 'Trade agreed', title: `${A.name} and ${B.name}`, line: f.give ? `${A.name} gives ${gave}.` : 'Stops and coins change hands.', detail: f.want ? `${B.name} gives ${got}.` : '', stop: 18, who: A, to: B, both: true, long: (A.name + B.name).length > 22 };
    }
    case 'notrade': {
      const A = P(f.a), B = P(f.b);
      if (f.why === 'withdrawn') return null;
      if (f.why === 'broken') return { tone: 'bad', label: 'No deal', title: 'The trade fell through', line: `${A.name}'s offer to ${B.name} no longer works.`, detail: f.note || '', stop: 18, who: A, to: B, both: true };
      return { tone: 'bad', label: 'No deal', title: `${B.name} says no`, line: `${B.name} turns down ${A.name}'s offer. Nothing changes hands.`, stop: 18, who: B, long: B.name.length > 12 };
    }
    case 'draw': return { tone: 'info', label: f.deck === 'fate' ? 'Fate' : 'Favor', title: 'A card, face down', line: `${p.name} turns it over.`, stop: f.stop, who: p, facedown: true };
    case 'realm': { const r = REALMS[f.realm], ids = REALM_STOPS[f.realm]; return { tone: 'good', label: 'Whole realm', title: r.name, line: `${p.name} now holds ${ids.length === 2 ? 'both stops' : `all ${ids.length} stops`}. Tolls here are doubled.`, detail: 'Lodges can be built here now.', stop: ids[ids.length - 1], who: p, stamp: p }; }
    case 'lastcall': return { tone: 'bad', label: 'Final round', title: 'The last round is called', line: 'Every player still to play this round takes a turn. Then the richest player wins.', detail: 'Stops and buildings count as well as coins.', pic: 'win' };
    case 'playon': return { tone: 'good', label: 'Play on', title: 'The last round is called off', line: f.to ? `The game runs to round ${num(f.to)} again.` : 'The game has no round limit again.', pic: 'move' };
    default: return null;
  }
}

const tok = (p, size = 22, cls = '') => `<span class="tok ${cls}" style="--pc:${p.color}">${icon(p.sigil, size)}</span>`;
// The card as markup. Wide cards put the poster on the left; tall cards put it on top.
export function cardHtml(c, shape = 'wide') {
  if (!c) return '';
  const side = c.stop !== undefined && c.stop !== null ? sideOf(c.stop) : 'above';
  const pic = c.pic ? howPic(c.pic) : stopArt(c.stop || 0, 'poster');
  const pips = c.pips ? `<span class="ecard-pips">${c.pips >= 5 ? icon('tower', 26) : '<i></i>'.repeat(c.pips)}</span>` : '';
  const people = c.who ? `<span class="ecard-who">${tok(c.who)}${c.to ? `<i class="to ${c.both ? 'both' : ''}"></i>${tok(c.to)}` : ''}</span>` : '';
  return `<article class="ecard ${shape} tone-${c.tone} ${side}${c.long ? ' long' : ''}${c.facedown ? ' facedown' : ''}" style="${bandStyle(STOPS[c.stop])}">
    <div class="ecard-pic">${pic}${c.stamp ? `<span class="ecard-stamp" style="--pc:${c.stamp.color}">${icon(c.stamp.sigil, 34)}</span>` : ''}${pips}</div>
    <div class="ecard-text">${c.tags ? `<span class="ecard-tags"><span class="ecard-label">${esc(c.label)}</span>${c.tags}</span>` : `<span class="ecard-label">${esc(c.label)}</span>`}
      ${c.voice ? `<p class="ecard-voice">${esc(c.voice)}</p>` : ''}<h2>${esc(c.title)}</h2>
      <p class="ecard-line">${people}<span>${esc(c.line || '')}</span></p>${c.detail ? `<p class="ecard-detail">${esc(c.detail)}</p>` : ''}${c.extra || ''}${c.clock ? '<div class="clock"><i></i></div>' : ''}</div>
    ${c.side ? `<div class="ecard-side">${c.side}</div>` : ''}${c.amt ? `<div class="ecard-amt">${c.unit ? lumen(26) : ''}<b>${esc(c.amt)}</b></div>` : ''}
  </article>`;
}
