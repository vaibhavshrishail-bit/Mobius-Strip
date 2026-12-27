import assert from 'node:assert/strict';
import fs from 'node:fs';
import { play } from './match.mjs';
import { SIGILS } from '../js/data.js';
import { honours, painter, sigilParts } from '../js/honours.js';
import { mount } from '../js/citadels.js';

const state=play(136);
const model=honours(state);
assert.equal(model.winner.name,'House Orrin');
assert.equal(model.honor,'The Architect');
assert.deepEqual(model.champions.map(c=>[c.name,...c.titles]),[
  ['House Thane','The Guardian'],['House Kessa','The Dealer'],['House Vesper','The Spoiler']
]);
const first=state.players[0].id, second=state.players[1].id;
const sweep=honours({...state,goals:state.goals.map(g=>({...g,won:[first,second]}))});
assert.equal(sweep.champions.length,1);
assert.equal(sweep.champions[0].titles.length,3);
const none=honours({...state,goals:[]});
assert.equal(none.champions.length,0);
assert.equal(none.omen,'Blind Fog');

const noop=()=>{}, gradient=()=>({addColorStop:noop});
const ctx=new Proxy({canvas:{width:1920,height:1080},measureText:()=>({width:30}),
  createLinearGradient:gradient,createRadialGradient:gradient},{get:(obj,k)=>obj[k]||noop});
globalThis.Path2D=class {ellipse(){}};
for(const sigil of SIGILS)assert(sigilParts(sigil).length, sigil);
const frames=new Map();
let frame=0,video,failSound=false,allowNative=true,lastVideo;
globalThis.requestAnimationFrame=f=>{frames.set(++frame,f);return frame};
globalThis.cancelAnimationFrame=id=>frames.delete(id);
class Node {
  nodes=new Map(); children=[]; classList={remove:noop,toggle:noop}; style={}; paused=true; currentTime=0;
  querySelector(k){if(!this.nodes.has(k))this.nodes.set(k,new Node());return this.nodes.get(k);}
  appendChild(el){this.children.push(el);}
  setAttribute(){} removeAttribute(k){delete this[k];} remove(){this.removed=true;}
  addEventListener(){} load(){} getContext(){return ctx;}
  canPlayType(){return allowNative?'probably':'';}
  async play(){
    if(failSound&&!this.muted)throw Object.assign(Error(),{name:'NotAllowedError'});
    this.paused=false; this.onplaying?.();
  }
  pause(){this.paused=true;this.onpause?.();}
}
globalThis.document={createElement:k=>k==='video'?(video=new Node()):new Node(),addEventListener:noop,removeEventListener:noop};
globalThis.window={AbortController};
for(const m of [none,sweep,model]){
  const draw=painter({width:3840,height:2160,getContext:()=>ctx},m);
  for(const t of [0,1.5,4,6,8,12,14,17.9])draw(t);
}
const next=()=>new Promise(resolve=>setTimeout(resolve,5));
const root=new Node(),column=root.querySelector('.crown'),plot=column.querySelector('[data-story]');
const click=k=>column.children.at(-1).querySelector('[data-'+k+']').onclick();
const calm=mount(root,state,false);
assert(!plot.hidden&&!video.src);
click('chart');click('play');assert.equal(video.paused,false);calm.destroy();
failSound=true;
const live=mount(root,state,true);await next();
assert.match(video.src,/uhd\/index.m3u8$/);
assert(video.muted&&!video.paused);
click('volume');assert(!video.muted);
failSound=false;click('size');click('chart');assert(!plot.hidden&&video.paused);
click('chart');click('restart');video.currentTime=8;video.error=true;video.onerror();
assert.match(video.src,/hd\/index.m3u8$/);video.onloadedmetadata();assert.equal(video.currentTime,8);
video.onended();assert(video.paused);click('play');assert(!video.paused&&video.currentTime===0);
video.onerror(); assert(column.children.at(-2).removed);
live.destroy();assert(!frames.size&&!plot.hidden);

const original=globalThis.fetch;
globalThis.fetch=async url=>new Response(fs.readFileSync(url));
allowNative=false;
let appends=0;
globalThis.MediaSource=window.MediaSource=class extends Blob{
  static isTypeSupported(){return true;}
  readyState='open';
  addEventListener(k,f){if(k==='sourceopen')queueMicrotask(f);}
  addSourceBuffer(mime){
    assert(mime.includes('mp4a.40.2'));
    const listeners={};
    return {addEventListener:(k,f)=>listeners[k]=f,appendBuffer(bytes){
      assert(bytes.byteLength);appends++;queueMicrotask(listeners.updateend);
    }};
  }
  endOfStream(){this.readyState='ended';}
};
const stream=mount(root,state,true,true);
for(let i=0;i<150&&appends<19;i++)await next();
assert.equal(appends,19);
assert(video.muted);stream.destroy();assert(!frames.size);
globalThis.fetch=original;
console.log('Citadels passed: first place, sweep, no claims, 24 sigils, autoplay, controls, fallback, stream and cleanup.');
