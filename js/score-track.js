// Optional accompaniment. The picture always owns the clock and never waits for audio.
export function scoreTrack(name,enabled,loop=false) {
  const silent={sync(){},destroy(){}};
  if(!enabled||typeof Audio==='undefined') return silent;
  let music, blocked=false, pending=false, dead=false, time=0, running=false;
  function resume() {blocked=false;sync(time,running);}
  function visibility() {sync(time,running);}
  function sync(t,play) {
    time=t;running=play;
    if(dead)return;
    if(!play||document.hidden||!enabled()) {
      if(music&&!music.paused)music.pause();
      blocked=false;
      return;
    }
    if(blocked||pending)return;
    try {
      if(!music) {
        music=new Audio('cinema/atelier/music/'+name+'.m4a');
        music.loop=loop;music.volume=.48;
        music.onloadedmetadata=()=>{if(!dead)music.currentTime=time;};
      }
      if(music.readyState&&!music.seeking&&Math.abs(music.currentTime-time)>.28)music.currentTime=time;
      if(!music.paused||(!loop&&music.ended))return;
      pending=true;
      Promise.resolve(music.play()).catch(e=>{blocked=e.name!=='AbortError';}).finally(()=>{pending=false;});
    }catch{blocked=true;pending=false;}
  }
  document.addEventListener('click',resume);
  document.addEventListener('visibilitychange',visibility);
  return {sync,destroy(){
    dead=true;
    document.removeEventListener('click',resume);
    document.removeEventListener('visibilitychange',visibility);
    if(music){music.onloadedmetadata=null;music.pause();music.removeAttribute('src');music.load();}
  }};
}
