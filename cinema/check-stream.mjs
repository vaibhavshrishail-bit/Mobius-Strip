// Check static asset paths, playlist order, H.264 configuration and cancellation
// against the committed streams. No browser, internet or package installs needed.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { streamFilm } from '../js/film-stream.js';

let resolve, reject, count, codec;
class BufferStub extends EventTarget {
  appendBuffer(data) {
    assert.ok(data.byteLength>0);
    count++;
    queueMicrotask(()=>this.dispatchEvent(new Event('updateend')));
  }
}
class Source extends EventTarget {
  readyState='open';
  addSourceBuffer(type) {
    codec=type;
    return new BufferStub();
  }
  endOfStream() { resolve(); }
}
globalThis.window=globalThis;
globalThis.MediaSource=Source;
URL.createObjectURL=source=>{
  queueMicrotask(()=>source.dispatchEvent(new Event('sourceopen')));
  return 'blob:film-test';
};
URL.revokeObjectURL=()=>{};
const requests=[];
globalThis.fetch=async (path, {signal})=>{
  signal.throwIfAborted();
  requests.push(path);
  const data=await readFile(new URL('../'+path,import.meta.url));
  return {ok:true,arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)};
};
for (const light of [false,true]) {
  const done=new Promise((ok,fail)=>{ resolve=ok; reject=fail; });
  count=0;
  requests.length=0;
  const video={canPlayType:()=>''};
  const stop=streamFilm(video,light,()=>reject(new Error('Stream failure')));
  await done;
  const base='cinema/media/v4/'+(light?'30/':'60/');
  assert.equal(count,21);
  assert.match(codec,/^video\/mp4; codecs="avc1\.64[0-9a-f]{4}"$/);
  assert.deepEqual(requests, ['index.m3u8','init.mp4',...Array.from({length:20},(_,i)=>String(i).padStart(2,'0')+'.m4s')].map(name=>base+name));
  stop();
  console.log('OK',base,codec,count,'buffers');
}
requests.length=0;
const stop=streamFilm({canPlayType:()=>''},false,()=>assert.fail('Abort triggered a retry'));
stop();
await new Promise(r=>setTimeout(r,5));
assert.equal(requests.length,0);
