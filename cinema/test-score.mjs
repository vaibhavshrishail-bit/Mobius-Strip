// Exercise the host's soundtrack independently of video decoding and autoplay permissions.
import assert from 'node:assert/strict';
import {scoreTrack} from '../js/score-track.js';
globalThis.document=new EventTarget();
const elements=[];
globalThis.Audio=class {
  paused=true; readyState=4; currentTime=0;
  constructor(url){this.src=url;elements.push(this);}
  async play(){if(deny)throw Error('autoplay denied');this.paused=false;}
  pause(){this.paused=true;}
  removeAttribute(){this.src=null;}
  load(){}
};
let deny=true,allowed=false;
const settle=()=>new Promise(r=>setImmediate(r));
const track=scoreTrack('tour',()=>allowed,true);
track.sync(9,true);assert.equal(elements.length,0);
allowed=true;track.sync(9,true);await settle();
const music=elements[0];assert(music.paused&&music.loop);deny=false;
document.dispatchEvent(new Event('click'));await settle();
assert(!music.paused);assert.equal(music.currentTime,9);
track.sync(39.8,true);track.sync(.03,true);assert.equal(music.currentTime,.03);
document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));assert(music.paused);
document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));await settle();assert(!music.paused);
allowed=false;track.sync(.2,true);assert(music.paused);
allowed=true;track.sync(.3,false);assert(music.paused);
track.destroy();document.dispatchEvent(new Event('click'));assert.equal(music.src,null);
const end=scoreTrack('winner',()=>true);
end.sync(3,true);await settle();assert(!elements[1].loop);
end.sync(30,false);assert(elements[1].paused);end.sync(0,true);await settle();
assert.equal(elements[1].currentTime,0);end.destroy();assert(elements[1].paused);
console.log('OK: mute, blocked autoplay, retry, seek, loop, background, replay and cleanup');
