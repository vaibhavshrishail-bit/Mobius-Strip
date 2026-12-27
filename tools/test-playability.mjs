// Run with node tools/test-playability.mjs from the repository root.
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
import { Phone } from '../js/phone.js';
import { SIGILS, PLAYER_COLORS, JINGLES, STOPS, twinOf } from '../js/data.js';
import { fxTime } from '../js/host.js';

const s = E.createGame('PLAY', 72);
const send = (pid, intent) => {
  const result = E.applyIntent(s, pid, intent, 1000);
  assert.ok(result.ok, result.err);
};
for (const [i, id] of ['A','B','C','D'].entries()) {
  send(id, { k:'join', name:'House '+id, sigil:SIGILS[i], color:PLAYER_COLORS[i], jingle:JINGLES[i].id });
}
send('#host', {k:'start'});
const me = s.turn.p, p = E.getP(s, me);
const phone = Object.assign(Object.create(Phone.prototype), {
  io:{local:false, me:()=>me}, state:s, form:{}, busyUntil:0, coached:new Set(), events:{}, still:true, tab:'play'
});
assert.equal(s.omen, 'onebid');
send(me, {k:'roll'});
const stop = s.turn.offer;
assert.equal(STOPS[stop].name, 'Castle Black');
const purchase = structuredClone(s);
send(me, {k:'decline'});
const lot = s.auction.lot;
assert(!E.applyIntent(s,me,{k:'bid',lot:lot-1,amt:75},1000).ok);
assert(!E.applyIntent(s,me,{k:'pass',lot:lot-1},1000).ok);
send(me, {k:'bid',lot,amt:75});
send('A', {k:'bid',lot,amt:85});
assert.equal(E.bidStatus(s,me),'spent');
assert.equal(phone.needOf(p),null);
assert.doesNotMatch(phone.auctionCard(p),/data-act="bid"/);
assert.deepEqual(E.waitingOn(s).sort(),['C','D']);
assert(!E.applyIntent(s,me,{k:'bid',amt:100},1000).ok);
send('C',{k:'pass',lot});
send('D',{k:'pass',lot});
assert.equal(s.auction,null);
assert.equal(s.owned[stop].o,'A');
assert.equal(E.getP(s,'A').cash,1415);
s.omen='twins';
s.owned[twinOf(stop)]={o:me,m:false,lv:0};
assert.equal(E.landingQuote(s,me,stop,7).amount,0);
assert.match(phone.stopCard(stop),/cancels/);
s.owned[twinOf(stop)].m=true;
assert.ok(E.landingQuote(s,me,stop,7).amount>0);
Object.assign(s,purchase);
s.round = E.goalsOpenAt(s);
s.goals = [{id:'seeds',of:1,met:{A:1}}];
s.owned[1]={o:'A',m:false,lv:0};
send(me,{k:'buy'});
const opening = s.fx.find(f=>f.k==='goalsopen');
assert.deepEqual(opening.awards.map(a=>a.p),['A',me]);
assert.equal(s.goals[0].by,'A');
for (const a of opening.awards) assert.equal(E.netWorth(s,a.p),1500 + a.amt + (a.p==='A' ? STOPS[1].price : 0));
assert.equal(fxTime(opening,1),9000);
assert.ok(fxTime(opening,1.7)<=12000);
console.log('Auction eligibility, stale lots, settlement, Twin Tide and grouped goal payouts passed.');
