// Run with Node 22 or newer. No credentials or room connection needed.
import assert from 'node:assert/strict';
import { score, painter, mount, seconds } from '../js/finale.js';
import { play } from './match.mjs';
import { TV } from '../js/tv.js';
import { SIGILS } from '../js/data.js';

const moments=new Set(),winners=new Set();
for(let seats=3;seats<=8;++seats){
  for(let seed=1;seed<=30;++seed){
    const state=play(seed,seats),before=JSON.stringify(state), recap=score(state);
    assert.equal(recap.win.id,state.standings[0].id);
    assert.equal(recap.worth,state.standings[0].worth);
    assert.equal(recap.distance,Math.max(...state.players.map(p=>p.st.steps)));
    assert.equal(recap.total,Object.keys(state.owned).length);
    assert.equal(recap.held.length,Object.values(state.owned).filter(d=>d.o===recap.win.id).length);
    assert.deepEqual(recap,score(state));
    assert.equal(JSON.stringify(state),before);
    moments.add(recap.beat.title);winners.add(recap.win.name);
  }
}
assert(moments.has('Biggest gain') && moments.has('The comeback') && winners.size>3);
const equal=play(3);
equal.players.forEach(q=>q.st.steps=99);equal.story=null;equal.owned={};
equal.standings[1].worth=equal.standings[0].worth;
assert.equal(score(equal).leaders.length,4);
assert.equal(score(equal).margin,0);assert.equal(score(equal).held.length,0);
assert.equal(score(equal).beat.title,'Final worth');
console.log('180 matches, two types of highlights, ties, empty estates and missing history passed.');

// Simulate the browser for playback lifecycle and fallback tests.
const noop=()=>{};
const ctx = new Proxy({canvas:{width:1280,height:720},
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
  {get:(target,key)=>target[key]||noop});
globalThis.Path2D=class {ellipse(){}};
class Element {
  dataset={}; nodes={}; classList={remove:noop,toggle:noop,contains:()=>false};
  appendChild(child){this.added=child;}
  querySelector(k){return this.nodes[k]??=new Element();}
  addEventListener(){} remove(){this.removed=true;}
  getContext(){return ctx;}
  setAttribute(){}
}
const handlers=new Map(), queue=new Map();let id=0;
globalThis.document={createElement:()=>new Element(),addEventListener:(k,f)=>handlers.set(k,f),
  removeEventListener:k=>handlers.delete(k),documentElement:new Element()};
globalThis.window={matchMedia:()=>({matches:true})};
globalThis.requestAnimationFrame=f=>{queue.set(++id,f);return id;};
globalThis.cancelAnimationFrame=i=>queue.delete(i);
function step(t){assert.equal(queue.size,1);const f=queue.get(id);queue.delete(id);f(t);}
for(const sigil of SIGILS){
  const model=score(equal);model.win.sigil=sigil;
  const draw=painter(ctx,model,()=>new Element());
  for(const t of [0,7,13,17,21,23,26,29.9,30]) draw(t);
}
const game=play(4), root=new Element(),col=root.querySelector('.crown'),plot=col.querySelector('[data-story]');
const handle=mount(root,game,true),wrap=col.added,button=k=>wrap.querySelector('[data-'+k+']').onclick();
assert(plot.hidden);step(0);step(5010);step(12000);step(16100);step(22000);step(seconds*1000);
assert.equal(queue.size,0);
button('restart');step(0);step(4000);button('play');assert.equal(queue.size,0);
button('play');step(5000);button('size');handlers.get('keydown')({key:'Escape'});
button('chart');assert(!plot.hidden);assert.equal(queue.size,0);button('chart');
assert(plot.hidden);handle.destroy();assert(!plot.hidden);assert.equal(handlers.size,0);
const calm=mount(root,game,false);assert(!plot.hidden);assert.equal(queue.size,0);calm.destroy();
const tv=Object.assign(Object.create(TV.prototype),{state:game,$ending:root,stage:new Element(),beep:noop,quiet:()=>false,liveEnd:game.code+':'+game.endedAt});
game.revealed=true;tv.renderEnding();
assert(root.innerHTML.includes('Set up a new game'));
assert(root.innerHTML.includes(score(game).win.name));
await import('../js/finale.js?v=atelier1');await new Promise(resolve=>setTimeout(resolve,10));
assert(tv.recap);step(0);const before=tv.recap;tv.renderEnding();assert.equal(before,tv.recap);
tv.stopRecap();assert.equal(queue.size,0);assert.equal(handlers.size,0);
tv.renderEnding();tv.stopRecap();await new Promise(resolve=>setTimeout(resolve,10));
assert(!tv.recap);assert.equal(queue.size,0);
console.log('Sigils, results, playback, pause, replay, expand, chart, reduced motion and cleanup passed.');
