// Host integration with a simulated DOM and media decoder. Run with Node 22+.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { TV } from '../js/tv.js';
import { createGame, applyIntent } from '../js/engine.js';
import { REALMS, REALM_STOPS } from '../js/data.js';

let reduce = false, block = false, connected = true;
globalThis.window = { matchMedia: () => ({matches:reduce}), qrcode:createRequire(import.meta.url)('../js/qrcode.js') };
class NodeStub {
  nodes = new Map();
  style = {};
  dataset = {};
  classList = {toggle() {}};
  paused = true;
  currentTime = 0;
  duration = 40;
  readyState = 4;
  canPlayType() { return 'probably'; }
  appendChild(child) { this.last = child; }
  remove() { this.removed = true; }
  removeAttribute(attr) { delete this[attr]; }
  querySelector(sel) {
    if (!this.nodes.has(sel)) this.nodes.set(sel, new NodeStub());
    return this.nodes.get(sel);
  }
  querySelectorAll() { return Array.from({length:8}, () => new NodeStub()); }
  play() { if (block) return Promise.reject(Error('Autoplay blocked')); this.paused=false; this.onplaying(); return Promise.resolve(); }
  pause() { this.paused=true; this.onpause?.(); }
  load() {}
}
globalThis.document = { createElement:() => new NodeStub() };
const tv = Object.assign(Object.create(TV.prototype), {
  stage:new NodeStub(), root:new NodeStub(), $lobby:new NodeStub(), $ending:new NodeStub(), $cer:new NodeStub(), $opening:new NodeStub(),
  board:{update(){},lot(){},focus(){},spot(){}}, toolsOpen(){}, audio(){},
  state:createGame('TEST',17), opts:{
    linkKind:'live', online:()=>connected, joinUrl:c=>'https://example.org/#join-'+c, act:it=>applyIntent(tv.state,'#host',it)
  }
});
const click = dataset => tv.click({target:{closest:sel=>sel.includes('[data-act]') ? {dataset} : null}});
tv.render();
const film=tv.film, v=film.video;
assert.match(film.join,/viewBox/);
// A table that phones join is a display: its lobby shows nothing to press, and says who starts the game.
assert.doesNotMatch(film.roster,/<button/);
assert.match(film.roster,/first phone to join is the host/);
assert.match(v.src,/60\/index\.m3u8$/);
for (const [idx,id] of Object.keys(REALM_STOPS).entries()) {
  v.currentTime = (idx<4 ? 5.5 : 23.5) + 3*(idx%4); v.ontimeupdate();
  const cap=film.root.querySelector('.tour-caption');
  assert.equal(cap.hidden,false);
  assert.equal(cap.querySelector('h2').textContent,REALMS[id].name);
  if (idx===3) assert.match(cap.querySelector('p').textContent,/Diagon Alley.*Hogsmeade.*Hogwarts/);
}
for (const [time,index] of [[0,-1],[4,0],[16,8],[19,8],[22,4],[34,9],[37,9],[38,-1],[39.99,-1],[0,-1]]) {
  v.currentTime=time; v.ontimeupdate();
  assert.equal(film.index,index);
  const cap=film.root.querySelector('.tour-caption');
  assert.equal(cap.hidden,index===-1);
  if (index>=8) {
    assert.equal(cap.querySelector('h2').textContent,'The Twist');
    assert.match(cap.querySelector('p').textContent,index===8?/to the Below/:/to the Above/);
  }
}
v.currentTime=12;
assert.ok(applyIntent(tv.state,'p1',{k:'join',name:'One'}).ok);
for (let i=1;i<3;i++) click({act:'addRival'});
tv.render();
assert.equal(tv.state.players.length,3);
assert.doesNotMatch(film.roster,/<button/);
assert.match(film.roster,/<b>One<\/b> starts the game from their phone/);
click({act:'addRival'}); tv.render();
assert.equal(tv.state.players.length,4);
assert.equal(film.roster.match(/class="seat"/g).length,4);
assert.doesNotMatch(film.roster,/data-act="start"/);
click({tool:'film'}); assert.equal(film.root.hidden,true); assert.match(tv.$lobby.innerHTML,/Back to film/);
click({tool:'film'}); assert.equal(film.root.hidden,false);
assert.equal(tv.film.video,v); assert.equal(v.currentTime,12);
let frames=0;
v.getVideoPlaybackQuality=()=>({totalVideoFrames:frames,droppedVideoFrames:frames/10});
v.ontimeupdate(); frames=160; v.ontimeupdate();
assert.match(v.src,/30\/index\.m3u8$/); v.onloadedmetadata(); assert.equal(v.currentTime,12);
connected = false; tv.render(); assert.doesNotMatch(film.join,/viewBox/);
v.onerror(); assert.match(v.src,/film-30\.mp4$/); assert.notEqual(v.style.visibility,'hidden');
v.onerror(); assert.equal(v.style.visibility,'hidden');
click({act:'start'}); assert.equal(tv.state.phase,'playing');
for (const method of ['renderHouses','renderNow','renderSpot','renderDesk']) tv[method]=()=>{};
tv.render(); assert.equal(tv.film,null); assert.ok(v.paused && film.root.removed);
tv.state=createGame('LOCAL',15); tv.opts.local=true; reduce=true; tv.render();
assert.match(tv.film.join,/One-screen/); assert.ok(!tv.film.video.src);
block=true; tv.film.button.onclick(); await Promise.resolve(); assert.equal(tv.film.button.textContent,'Play film');
block=false; tv.film.button.onclick(); assert.equal(tv.film.button.textContent,'Pause film');
tv.film.destroy();
console.log('OK: chapters, wrap, lobby joins, setup, fallback, game start, cleanup, local mode and autoplay.');
