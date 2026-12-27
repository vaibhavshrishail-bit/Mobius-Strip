// The host owns the film. Names and match data never leave this device for rendering.
import { honours, painter } from './honours.js?v=acbf30ec';
import { mount as classic } from './finale.js?v=acbf30ec';

const rootURL = 'cinema/citadels/';
const mime = light => 'video/mp4; codecs="avc1.'+(light?'640028':'640033')+', mp4a.40.2"';

async function attach(video, light, signal, ownURL, ready) {
  const base = rootURL + (light?'hd/':'uhd/');
  // A television's browser can say it plays this playlist and then show nothing, with no error: the film never started
  // there, and after twenty seconds the older ending took its place. The lobby film had the same trouble. So the playlist
  // is handed to the browser only on Apple's own media stack (told by its AirPlay event, not by the browser's name), or
  // where MediaSource cannot take this film at all. Everywhere else the fragments go through MediaSource, as below.
  const MS = window.MediaSource, viaSource = !!(MS && MS.isTypeSupported && (MS.isTypeSupported(mime(true)) || MS.isTypeSupported(mime(false))));
  if (video.canPlayType('application/vnd.apple.mpegurl') && (!viaSource || 'WebKitPlaybackTargetAvailabilityEvent' in window)) {
    video.src = base + 'index.m3u8';
    ready();
    return;
  }
  const get = async path => {
    const r = await fetch(base+path,{signal});
    if (!r.ok) throw Error('Missing film fragment');
    return r;
  };
  const read = async path => (await get(path)).arrayBuffer();
  const list = (await (await get('index.m3u8')).text()).split(/\r?\n/).filter(x=>/^\d+\.m4s$/.test(x));
  if (!list.length) throw Error('Empty playlist');
  if (!window.MediaSource || !window.MediaSource.isTypeSupported || !window.MediaSource.isTypeSupported(mime(light))) {
    // Plain MP4 fallback for browsers without multiplexed SourceBuffers.
    if (!light) throw Error('Try HD');
    const parts=[await read('init.mp4')];
    for (const file of list) parts.push(await read(file));
    if (signal.aborted) return;
    video.src=ownURL(new Blob(parts,{type:'video/mp4'}));
    ready();
    return;
  }
  if (signal.aborted) return;
  const source=new MediaSource();
  const opened=new Promise(resolve=>source.addEventListener('sourceopen',resolve,{once:true}));
  video.src=ownURL(source);
  ready();
  await opened;
  if (signal.aborted) return;
  const buffer=source.addSourceBuffer(mime(light));
  for (const file of ['init.mp4',...list]) {
    const bytes=await read(file);
    if (signal.aborted) return;
    await new Promise((resolve,reject)=>{
      buffer.addEventListener('updateend',resolve,{once:true});
      buffer.addEventListener('error',reject,{once:true});
      buffer.appendBuffer(bytes);
    });
  }
  if (!signal.aborted && source.readyState==='open') source.endOfStream();
}

export function mount(root,state,autoplay,muted=false,preferLight=false) {
  const video=document.createElement('video');
  if (!video.canPlayType || !window.AbortController) return classic(root,state,autoplay);
  const model=honours(state), column=root.querySelector('.crown'), plot=column.querySelector('[data-story]');
  const wrap=document.createElement('div');
  wrap.className='last-orbit citadels';
  wrap.innerHTML='<div class="orbit-screen"></div><div class="orbit-bar">'+
    '<button class="btn sm" type="button" data-play>Play finale</button>'+
    '<button class="btn sm" type="button" data-restart>Replay</button>'+
    '<button class="btn sm" type="button" data-volume>Sound on</button>'+
    '<button class="btn sm" type="button" data-size>Expand</button>'+
    '<button class="btn sm" type="button" data-chart>Round chart</button></div>';
  const button=k=>wrap.querySelector('[data-'+k+']');
  const screen=wrap.querySelector('.orbit-screen'),play=button('play'),restart=button('restart'),
    volume=button('volume'),size=button('size'),chart=button('chart');
  const canvas=document.createElement('canvas');
  canvas.width=1920;canvas.height=1080;
  let draw=painter(canvas,model);
  const desc=model.champions.map(p=>p.name+' was first to '+p.titles.join(' and ')).join('. ');
  screen.setAttribute('role','img');
  screen.setAttribute('aria-label',model.winner.name+' wins. '+desc);
  video.playsInline=true;video.preload='auto';video.muted=muted;
  screen.appendChild(video);screen.appendChild(canvas);
  let light=preferLight || !!(navigator.connection && navigator.connection.saveData),closed=false,wide=false,want=false,finished=false;
  let stream=null,url=null,frame=0,timeout=0,previous=-1,sample=null,old=null;
  function controls(){
    play.textContent=finished?'Play again':want?'Pause':video.currentTime?'Resume':'Play finale';
    volume.textContent=video.muted?'Unmute':'Mute';
    restart.hidden=screen.hidden||finished;
  }
  function cancel(){clearTimeout(timeout);cancelAnimationFrame(frame);}
  function pause(){
    if(old)return old.pause();
    want=false;cancel();video.pause();controls();
  }
  function expand(on){
    wide=on;root.classList.toggle('orbit-wide',on);
    size.textContent=on?'Show standings':'Expand';
    const w=wide&&!light?3840:1920;
    if(canvas.width!==w){canvas.width=w;canvas.height=w*9/16;draw=painter(canvas,model);paint(true);}
  }
  function cleanup(){
    if(stream)stream.abort();stream=null;cancel();
    video.onerror=video.onplaying=video.onwaiting=video.onloadedmetadata=video.onended=video.onpause=null;
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url=null;
  }
  function destroy(){
    if(old){old.destroy();old=null;return;}
    if(closed)return;
    closed=true;cleanup();document.removeEventListener('keydown',key);
    root.classList.remove('orbit-wide');wrap.remove();if(plot)plot.hidden=false;
  }
  function fallback(){
    if(closed)return;
    const active=want&&!screen.hidden;
    destroy();
    try{old=classic(root,state,active);}catch(e){ /* The chart and standings are still usable. */ }
  }
  function paint(force=false){
    if(closed)return;
    const at=finished?16.48:video.currentTime;
    if(at===previous&&!force)return;
    previous=at;
    try{draw(at);}catch(e){fallback();}
  }
  function tick(){
    if(!want||closed)return;
    paint();
    if(!light && video.getVideoPlaybackQuality && !document.hidden){
      const q=video.getVideoPlaybackQuality();
      if(!sample)sample=q;
      const frames=q.totalVideoFrames-sample.totalVideoFrames;
      if(frames>=72){
        if(q.droppedVideoFrames-sample.droppedVideoFrames>frames*.08)return load(true,video.currentTime);
        sample=q;
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function failed(){
    if(closed)return;
    if(light)fallback();else load(true,video.currentTime);
  }
  function timer(){
    clearTimeout(timeout);
    if(want)timeout=setTimeout(failed,light?15000:6500);
  }
  function start(){
    if(closed)return;
    want=true;controls();timer();
    const active=stream;
    video.play().catch(err=>{
      if(closed||stream!==active||!want||err.name==='AbortError')return;
      if(err.name!=='NotAllowedError')return failed();
      if(video.muted)return pause();
      video.muted=true;start();
    });
  }
  function load(hd,at=0){
    cleanup();light=hd;previous=-1;sample=null;
    const active=stream=new AbortController();
    const live=()=>!closed&&stream===active;
    video.onloadedmetadata=()=>{if(live()&&at>0)video.currentTime=at;};
    video.onerror=()=>{if(live()&&video.error)failed();};
    video.onwaiting=timer;
    video.onplaying=()=>{
      if(!want)return video.pause();
      cancel();sample=null;controls();tick();
    };
    video.onpause=()=>{if(video.paused&&!video.ended&&video.readyState>=2&&want)pause();};
    video.onended=()=>{
      finished=true;pause();video.currentTime=16.48;paint(true);
      if(wide)expand(false);
    };
    controls();timer();
    attach(video,hd,active.signal,object=>url=URL.createObjectURL(object),()=>{
      if(live()&&want)start();
    }).catch(()=>{if(live())failed();});
  }
  function run(replay){
    if(replay||finished){finished=false;if(video.src)video.currentTime=0;paint(true);}
    want=true;
    if(!stream)load(light);else if(video.src)start();else{controls();timer();}
  }
  function showChart(on){
    if(on){pause();if(wide)expand(false);}
    if(plot)plot.hidden=!on;
    screen.hidden=play.hidden=restart.hidden=volume.hidden=size.hidden=on;
    chart.textContent=on?'Show finale':'Round chart';controls();
  }
  function key(e){if(e.key==='Escape'&&wide)expand(false);}
  play.onclick=()=>want?pause():run(false);
  restart.onclick=()=>run(true);
  volume.onclick=()=>{video.muted=!video.muted;controls();};
  size.onclick=()=>expand(!wide);
  chart.onclick=()=>showChart(!screen.hidden);chart.hidden=!plot;
  column.appendChild(wrap);
  document.addEventListener('keydown',key);
  showChart(!autoplay&&!!plot);
  if(document.fonts && document.fonts.load)document.fonts.load('bold 55px Royal').then(()=>paint(true)).catch(()=>{});
  if(autoplay)run(false);
  return {destroy,pause};
}
