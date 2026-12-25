import { scoreTrack } from './score-track.js?v=atelier1';
// The last orbit. The host draws the same 30-second story on any replay.
// No requests for a render, no player names sent off the host, no writes to game state.
import { STOPS, HALF_N, REALM_STOPS, REALMS } from './data.js?v=562b60e1';
import { icon } from './icons.js?v=562b60e1';

export const seconds = 30;
const {PI, sin, cos, abs, min, max, floor} = Math, TAU = 2*PI;
const cap = x => min(1,max(0,x)), mix = (a,b,t) => a+(b-a)*t;
const ease = t => (t=cap(t), t*t*(3-2*t));
const ramp = (a,b,t) => ease((t-a)/(b-a));
const fmt = n => n.toLocaleString('en-US'), count = (n, word) => fmt(n)+' '+word+(n===1?'':'s');
const gold='#ffce72', cream='#fff4d8', ink='#090e24', brass='#ab6235';
const rng = n => (n=sin(n*137.51+231.9)*41823.81,n-floor(n));

export function score(s) {
  const first=s.standings[0], winner=s.players.find(p=>p.id===first.id);
  const people=s.players.map(p=>({id:p.id,name:p.name,sigil:p.sigil,color:p.color,
    steps:p.st?.steps||0}));
  const win=people.find(p=>p.id===winner.id), idx=people.indexOf(win);
  const distance=max(...people.map(p=>p.steps)), leaders=people.filter(p=>p.steps===distance);
  const hist=(s.story?.hist||[]).filter(h=>h.w?.length===people.length).map(h=>({r:h.r,w:[...h.w]}));
  // A comeback is a deficit against a rival that was overcome by the end.
  let deficit=0, low=0, gain=0, jump=0, riser=0;
  hist.forEach(({w},i)=>{
    const gap=max(...w)-w[idx];
    if(i>0 && i<hist.length-1 && gap>deficit){deficit=gap;low=i;}
    if(i>0) w.forEach((v,j)=>{
      const delta=v-hist[i-1].w[j];
      if(delta>gain){gain=delta;jump=i;riser=j;}
    });
  });
  const comeback=deficit>0 && first.worth>max(...s.standings.slice(1).map(r=>r.worth)) &&
    !first.out && hist[hist.length-1].w[idx]===max(...hist[hist.length-1].w);
  const beat=comeback?{p:idx,i:low,title:'The comeback',detail:win.name+' trailed by '+fmt(deficit)+' lumens in round '+hist[low].r}
    :gain?{p:riser,i:jump,title:'Biggest gain',detail:people[riser].name+' gained '+fmt(gain)+' lumens in round '+hist[jump].r}
    :{p:idx,i:max(0,hist.length-1),title:'Final worth',detail:win.name+' finished with '+fmt(first.worth)+' lumens'};
  const tiles=STOPS.map((stop,i)=>{
    const deed=s.owned?.[i], p=deed && people.find(q=>q.id===deed.o);
    return {i,name:stop.name,price:stop.price||0,realm:stop.realm,p,level:deed?.lv||0,mortgaged:!!deed?.m};
  });
  const held=tiles.filter(d=>d.p===win).sort((a,b)=>b.level-a.level||b.price-a.price);
  const realms=Object.keys(REALM_STOPS).filter(k=>REALM_STOPS[k].every(i=>tiles[i].p===win));
  return {win,people,round:s.round,worth:first.worth,tiles,held,realms,leaders,distance,hist,beat,
    margin:s.standings[1]?.out?null:first.worth-s.standings[1]?.worth,
    total:tiles.filter(d=>d.p).length};
}

// Tiny drawing vocabulary. Coordinates in the film are always 1920 by 1080.
export function painter(c, m, makeCanvas) {
  const stops=(g,...colors)=>{colors.forEach((x,i)=>g.addColorStop(i/(colors.length-1),x));return g;};
  const linear=(x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),...colors);
  const disk=(x,y,r,fill,h=r)=>{c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);c.fillStyle=fill;c.fill();};
  const ring=(x,y,r,col,w=2,h=r)=>{c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);c.strokeStyle=col;c.lineWidth=w;c.stroke();};
  const line=(points,col,w=2,solid=false)=>{
    c.beginPath();for(let i=0;i<points.length;i++){const [x,y]=points[i];if(i)c.lineTo(x,y);else c.moveTo(x,y);}
    if(solid){c.closePath();c.fillStyle=col;c.fill();}
    else{c.lineWidth=w;c.strokeStyle=col;c.stroke();}
  };
  const fill=(points,col)=>line(points,col,0,true);
  const gem=(x,y,r,col=gold)=>fill([[x,y-r],[x+r*.78,y],[x,y+r],[x-r*.78,y]],col);
  const tint=(color,v)=>'#'+[1,3,5].map(i=>Math.round(mix(parseInt(color.slice(i,i+2),16),v>0?255:0,abs(v))).toString(16).padStart(2,'0')).join('');
  const glow=(x,y,r,col,a=1)=>{
    const g=stops(c.createRadialGradient(x,y,0,x,y,r),col,col+'50',col+'00');
    c.save();c.globalAlpha*=a;disk(x,y,r,g);c.restore();
  };
  const label=(v,x,y,size,color=cream,width=1690,serif=false,align='center')=>{
    c.font=serif?'800 '+size+'px Rokkitt, serif':'700 '+size+'px "Sofia Sans Condensed", sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
    c.fillText(String(v),x,y,width);
  };
  // Render the game's own sigils as vector paths, including mixed circle/path marks.
  const shapes=new Map();
  const seal=(p,x,y,r,col=cream)=>{
    if(!shapes.has(p.sigil)) {
      const data=icon(p.sigil), paths=[];
      for(const [,type,attrs] of data.matchAll(/<(path|circle|ellipse)\s([^>]+)/g)){
        const args=Object.fromEntries([...attrs.matchAll(/([a-z-]+)="([^"]+)"/g)].map(a=>[a[1],a[2]]));
        if(type==='path') paths.push([new Path2D(args.d),args['fill-rule']||'nonzero']);
        else {const v=new Path2D();v.ellipse(+args.cx,+args.cy,+(args.r||args.rx),+(args.r||args.ry),0,0,TAU);paths.push([v,'nonzero']);}
      }
      shapes.set(p.sigil,paths);
    }
    c.save();c.translate(x-r,y-r);c.scale(r/12,r/12);c.fillStyle=col;
    for(const [v,rule] of shapes.get(p.sigil)) c.fill(v,rule);
    c.restore();
  };
  // Bake the stationary nebula and stars into one layer. Only motes and orbital lights move.
  const sky=makeCanvas(1920,1080), main=c;
  c=sky.getContext('2d');
  c.fillStyle=linear(0,0,0,1080,'#04091c','#172445','#281d37','#070c20');c.fillRect(0,0,1920,1080);
  for(let j=0;j<170;j++){
    const x=rng(j)*2200-120,y=720-x*.23+sin(x*.004)*95+340*(rng(j+98)-.5);
    glow(x,y,50+260*rng(j+23),['#4486bc','#8e61df','#ffab70'][j%3],.06);
  }
  for(let j=1;j<1800;j++){
    const r=rng(j+403)**7*1.95+.4, x=rng(j)*1920,y=rng(j+108)*1080;
    c.globalAlpha=.2+rng(j+520)*.7;
    disk(x,y,r,j%4?'#ffebc9':'#c2e3ff');if(r>2.2) glow(x,y,14,gold,.5);
  }
  c=main;
  function heaven(t){
    c.drawImage(sky,0,0);
    for(let i=0;i<92;i++){
      const x=rng(i+74)*1930+20*sin(t*.3+i),y=(1230+rng(i+35)*1100-t*(3+12*rng(i)))%1100;
      c.globalAlpha=.45+.35*sin(t*2+i);gem(x,y,1.5+4*rng(i+5),i%3?gold:cream);
    }
    c.globalAlpha=1;
  }
  function sun(x,y,r){
    glow(x,y,4*r,'#ffa340',.75);ring(x,y,r*1.23,gold,2);ring(x,y,r*1.48,'#f5cd8755');
    disk(x,y,r,linear(x,y-r,x,y+r,'#fffdea','#ffdc70','#d57936'));
    for(let i=0;i<36;i++){
      const a=TAU*i/36;line([1.34,i%3?1.47:1.7].map(k=>[x+cos(a)*r*k,y+sin(a)*r*k]),gold,3);
    }
  }
  function enamel(x,y,r,col) {
    const g=stops(c.createRadialGradient(x-r*.38,y-r*.46,r*.04,x,y,r),cream,tint(col,.45),col,tint(col,-.35),tint(col,-.68));
    disk(x,y,r,g);ring(x,y,r,gold,max(1,r*.035));disk(x-r*.33,y-r*.52,r*.14,'#ffffffbc',r*.085);
  }
  // A turned piece with a metal foot and an enamel head.
  function pawn(x,y,r,p,angle) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(r/40,r/40);
    disk(0,0,58,'#0000256a',17);
    const paint=linear(-39,0,39,0,tint(p.color,-.5),tint(p.color,.48),p.color,tint(p.color,-.59));
    for (let j=0;j<=19;j++) {
      const w=48-29*sin(j*.091);
      disk(0,-j*3.1,w,j<2||j===17?brass:j<4||j===18?gold:paint,w*.25);
    }
    enamel(0,-90,38,p.color);seal(p,0,-90,24,ink);c.restore();
  }
  // Two lanes on a single twisted band. The same stop coordinate, advanced by
  // 18, is on the opposite lane. Two circuits restore the original frame.
  function orbit(t){
    const chase=ramp(3.5,6.25,t), f=15.6+(t-5)*.87;
    const yaw=mix(-1.4+t*.22,-(f/HALF_N*TAU)+TAU,chase);
    const scale=mix(.935,1.8,chase), pitch=mix(.392,.6,chase);
    function pos(u,d){
      const b=u/HALF_N*TAU,a=b+yaw;
      const twist=b/2+PI+.89*sin(b);
      const R=620+.84*d*cos(twist),y=.81*d*sin(twist)+57*sin(2*b+.9);
      const z=R*cos(a),k=2600/(2600-z);
      return [960+R*sin(a)*k*scale,410+(z*pitch-y)*k*scale-340*chase,z,k*scale];
    }
    const center=pos(f,80);
    const shift=(531-center[1])*chase;
    c.save();c.translate(0,shift);
    const segments=[], sides=[], towers=[];
    for(const tile of m.tiles) {
      const u=tile.i, point=pos(u+.5,80);
      for(let j=0;j<4;j++){
        const a=u+j*.25-.002,b=a+.254;
        const v=pos(a,161),e=pos(b,161);
        sides.push({z:(v[2]+e[2])/2,draw:()=>{
          const edge=d=>[[v[0],v[1]+d*v[3]],[e[0],e[1]+d*e[3]]];
          fill([...edge(0),...edge(17).reverse()],'#0b0c27');
          line(edge(10),brass,4*point[3]);line(edge(15),gold,1.5*point[3]);
        }});
        segments.push({z:pos(a+.125,80)[2],draw:()=>{
          const sheet=(lo,hi,color,drop=0)=>{
            const ps=[pos(a,lo),pos(b,lo),pos(b,hi),pos(a,hi)].map(([x,y])=>[x,y+drop*point[3]]);
            fill(ps,color);line([...ps,ps[0]],color,1.1);
          };
          const lit=-.20+.14*cos(a/HALF_N*TAU+yaw);
          const base=tile.p?tile.p.color:'#53537d';
          
          sheet(0,161,tint(gold,lit));sheet(5,154,'#29203b');
          const [ax,ay]=pos(a,12),[bx,by]=pos(a,147);
          const col=tint(base,tile.mortgaged?-.6:lit);
          sheet(12,147,linear(ax,ay,bx,by,tint(col,-.32),col,tint(col,.1),tint(col,-.18)));
          sheet(21,23,'#d8b464');sheet(137,139,'#d8b464');
          if(j===1 || j===2){
            const [x,y]=pos(a+.13,134);gem(x,y,3.5*point[3],cream);
          }
          if(j===0) line([pos(a,0),pos(a,155)],cream,1.9*point[3]);
        }});
      }
      towers.push({z:point[2]+4,draw:()=>{
        const [x,y,,k]=point;
        if(!tile.p){gem(x,y,6*k,'#fff0bc88');return;}
        const h=(30+tile.level*9)*(.1+.9*ramp(.1+u*.04,1+u*.04,t));
        if(h<.05)return;
        c.save();c.translate(x,y);c.scale(k,k);
        disk(0,1,29,'#050a2860',10);
        const col=tile.p.color;
        fill([[-19,0],[-19,-h],[19,-h],[19,0],[0,6]],tint(col,-.36));
        fill([[0,6],[0,-h],[19,-h],[19,0]],tint(col,-.62));
        for(let l=0;l<h-18;l+=16) for(let b=-12;b<17;b+=12)c.fillStyle=gold,c.fillRect(b,-l-10,4,7);
        disk(0,-h,25,brass,11);disk(0,-h-4,25,gold,11);disk(0,-h-5,21,col,9);
        line([[0,-h],[0,-h-48]],cream,3);
        fill([[1,-h-47],[37,-h-43+4*sin(t*5+u)],[30,-h-33],[37,-h-22],[1,-h-25]],tint(col,.2));
        seal(tile.p,15,-h-35,9,ink);gem(0,-h-49,4,cream);c.restore();
      }});
    }
    if(chase>0 && m.distance>0){
      const [x,y,z,k]=center;
      towers.push({z:z+135,draw:()=>{
        c.save();c.globalAlpha*=chase;
        for(let i=34;i>0;i--){
          const [u,v]=pos(f-i*.045,80);
          glow(u,v,32,m.leaders[0].color,(1-i/35)*.48);
          disk(u,v,9-i*.23,cream);
        }
        glow(x,y,165,gold,.7);
        pawn(x,y-9*sin(t*PI)**2,26*k,m.leaders[0],.27*sin((f-18)*1.3));
        c.restore();
      }});
    }
    for(const layer of [sides,segments,towers])layer.sort((a,b)=>a.z-b.z).forEach(s=>s.draw());
    c.restore();
  }
  function banner(title,detail,col=gold){
    c.fillStyle=linear(0,627,0,1080,'#05091c00','#060a20da','#06091cff');c.fillRect(0,627,1920,453);
    label(title,960,884,116,cream,1680,true);
    label(detail,960,985,54,col,1650);
  }
  function journey(t){
    const chase=ramp(3.5,6.25,t);
    sun(980+45*sin(t*.54),307-190*chase,72+40*chase);
    orbit(t);
    const tied=m.leaders.length>1;
    c.save();c.globalAlpha*=1-ramp(4.3,4.95,t);
    banner('The final map',count(m.people.length,'house')+'   •   '+count(m.total,'stop')+' held   •   '+count(m.round,'round'));c.restore();
    c.save();c.globalAlpha*=ramp(4.95,5.45,t);
    const names=m.leaders.map(q=>q.name).join('  /  ');
    if(!m.distance) banner('The Twist','The Above meets the Below');
    else if(tied) banner('Joint travelers',names+'   •   '+count(m.distance,'stop')+' each');
    else banner(m.leaders[0].name,'Furthest traveled   •   '+count(m.distance,'stop'),tint(m.leaders[0].color,.53));
    c.restore();
  }
  function fortune(t){
    const {hist,beat,people}=m, star=people[beat.p], first=hist[0],last=hist[hist.length-1];
    label(beat.title,960,224,113,cream,1570,true);
    label(beat.detail,960,321,56,tint(star.color,.56),1660);
    if(hist.length<2) {sun(960,671,133);return;}
    const all=hist.flatMap(h=>h.w), lo=min(...all), hi=max(...all);
    const x=i=>175+1540*(hist[i].r-first.r)/max(1,last.r-first.r),y=v=>870-424*(v-lo)/max(1,hi-lo);
    for(let i=0;i<5;i++)line([[175,446+106*i],[1715,446+106*i]],'#f2dcbb38',2);
    const progress=ramp(.05,3.4,t),end=mix(175,1715,progress);
    c.save();c.beginPath();c.rect(150,390,end-144,512);c.clip();
    for(const j of [...people.keys()].filter(j=>j!==beat.p).concat(beat.p)){
      const col=people[j].color,points=hist.map((h,i)=>[x(i),y(h.w[j])]);
      const focus=j===beat.p;
      if(focus)fill([...points,[1715,900],[175,900]],linear(0,440,0,900,col+'63',col+'00'));
      c.globalAlpha=focus?1:.53;
      line(points,ink,focus?21:10);line(points,col,focus?13:6);
      if(focus)line(points,tint(col,.73),3);
      for(const [u,v] of points)disk(u,v,focus?7:4,col);
    }
    c.restore();
    label('Opening',175,955,42,cream,220,false,'left');label('Round '+last.r,1715,955,42,cream,220,false,'right');
    const u=x(beat.i),v=y(hist[beat.i].w[beat.p]);
    if(u<=end){
      glow(u,v,100,star.color);ring(u,v,35+5*sin(t*5),gold,3);disk(u,v,26,star.color);seal(star,u,v,19,ink);
    }
    if(progress>.98) {const p=y(last.w[beat.p]);glow(1715,p,80,gold,.8);gem(1715,p,19);}
  }
  // Each stop becomes a tower on the rotating model. Its height depends on the
  // real building level. The central seat carries the house flag.
  // A succession of parallax ridges frames the estate. Night lights and flags
  // use the winner's colors. All silhouettes have stable seeds across frames.
  function valley(t,highlight) {
    glow(1330+140*sin(.33*t),435,1090,highlight,.41);
    for(let i=0;i<4;i++){
      const y0=431+140*i,phase=(t*(8+i*8))%44;
      const vertex=j=>{
        const x=j*44-phase,u=x+phase+t*(8+i*8)-phase;
        return [x,y0-104*cos(.004*u+5*i)-67*sin(.023*u+i*.91)-23*sin(.094*u+3*i)];
      };
      const pts=Array.from({length:48},(_,j)=>vertex(j-1));
      fill([...pts,[2030,1080],[-50,1080]],linear(0,y0-180,0,y0+230,['#675283','#433564','#282240','#151530'][i],'#090f25'));
      line(pts,'#d0acf93a',2);
      if(i<3) {
        for(let k=0;k<61;k++){
          const x=(k*42+5000-t*(i+1)*18)%2480-200;
          const y=y0+75+sin(k*6.1)*58;
          const h=20+rng(k+32*i)*98;
          c.fillStyle=['#413257','#2e2549','#181430'][i];c.fillRect(x,y-h,37,300);
          const col=c.fillStyle;
          fill([[x-3,y-h],[x+19,y-1.36*h],[x+40,y-h]],col);
          c.fillStyle=k%5?'#ffc160aa':'#ffda7d';
          for(let j=0;j<4;j++)c.fillRect(x+5+j*7,y-h+12+floor(rng(k+j)*3)*9,3,6);
        }
      }
    }
    c.fillStyle=linear(0,400,0,1070,'#04072100','#060c24d5');c.fillRect(0,400,1920,680);
  }
  // A projecting, rotating coronet with alternating metalwork and inlaid
  // house stones. The reverse half is drawn first and occluded by the front.
  function coronet(t,p) {
    const turn=.85*(1-ramp(.4,2.4,t))+.14*sin((t-2.4)*1.2);
    const downdraft=1-ramp(.15,1.73,t);
    c.save();c.translate(0,-161-312*downdraft+9*sin(8*t)*Math.exp(-max(0,t-1.7)*3));
    const at=(a,y,r=1)=>[sin(a+turn)*(167-y*.24)*r,y+cos(a+turn)*23*r];
    const parts=[];
    for(let j=0;j<10;j++){
      const a=TAU*j/10,b=a-PI/10,d=a+PI/10;
      const h=j%2?-91:-145, top=at(a,h), stone=at(a,-59);
      parts.push({z:cos(a+turn),draw:()=>{
        const brightness=cos(a+turn);
        const base=at(a,-4),v=at(b,-28),w=at(d,-28);
        const luster=linear(0,-139,0,17,'#fffdd2','#ffc665','#9e5419','#fff89e','#c67d2c');
        fill([v,top,w,at(d,0),at(b,0)],brightness<0?'#67342b':luster);
        fill([v,top,base,at(b,0)],brightness<0?'#291938':'#7e401f85');
        line([v,top,w],brightness<0?brass:cream,3);
        line([at(b,-17),at(d,-17)],brass,5);
        line([at(b,-13),at(d,-13)],gold,4);
        if(brightness>0){
          gem(...stone,j%2?12:23,'#59251f');gem(...stone,j%2?9:19,cream);
          gem(...stone,j%2?7:16,p.color);
          glow(...top,40,gold,.86);disk(...top,8,cream);
        }
      }});
    }
    parts.sort((a,b)=>a.z-b.z).forEach(k=>k.draw());
    for(const [h,col,r] of [[5,brass,13],[0,gold,8],[-3,cream,3]]){
      line(Array.from({length:43},(_,i)=>at((i/42-.5)*PI-turn,h)),col,r);
    }
    c.restore();
  }
  function estate(t){
    const {win:w,held}=m, accent=tint(w.color,.62),best=held[0];
    const x=1340,y=729;
    valley(t,w.color);
    glow(x,502,694,w.color,.48);
    sun(x+105-35*t,360,124);
    for(let i=0;i<4;i++)ring(x,y,403+i*35,i?'#ffd28d46':gold,2,140+14*i);
    const rim=linear(950,0,1710,0,brass,cream,brass,gold,brass,cream);
    for(const [dy,rad,col] of [[77,259,ink],[69,272,rim],[59,286,ink],[31,327,rim],[12,350,ink],[6,355,rim],[0,345,'#22213e']]){
      disk(x,y+dy,rad,col,rad*.32);
    }
    ring(x,y,288,w.color,3,94);
    const spire=(u,v,r,h,i)=>{
      const col=tint(w.color,(i%3)*.12-.13),base=v-h,top=base-r*1.45;
      disk(u,v,r*1.3,'#0908249a',r*.42);
      c.fillStyle=linear(u-r,v,u+r,v,tint(col,-.32),tint(col,.28),col,tint(col,-.56),tint(col,-.81));
      c.fillRect(u-r,base,r*2,h);
      for(let j=0;j<3;j++)disk(u,v-j*4,r*1.09,j===1?gold:brass,r*.26);
      for(let j=0;j<h-48;j+=35)for(let k=-2;k<=2;k++){
        const z=u+r*sin(k*.58),b=base+j+22+9*cos(k*.58);
        c.fillStyle=ink;c.fillRect(z-5,b,10,21);
        c.fillStyle=rng(i*58+j+k)>.23?gold:'#615272';c.fillRect(z-3,b+3,6,15);
      }
      disk(u,base+4,r*1.22,brass,r*.32);disk(u,base,r*1.24,cream,r*.32);
      disk(u,base-4,r*1.2,tint(col,-.65),r*.32);
      for(let j=-3;j<3;j++) {
        const edge=k=>[u+1.3*r*sin(k*PI/6),base-5+.32*r*cos(k*PI/6)];
        fill([edge(j),[u,top],edge(j+1)],['#292748','#58577d','#44406c','#252245','#12132d','#191839'][j+3]);
      }
      gem(u,top,9,cream);
      for(let j=1;j<=4;j++) {
        const yy=base-r*.28*j;
        disk(u,yy,r*(1.22-j*.22),j===1?gold:'#a07250',1.7);
      }
      if(!i){
        line([[u,top],[u,top-99]],gold,5);
        fill([[u+2,top-97],[u+128,top-86+8*sin(t*4)],[u+97,top-57],[u+128,top-21+5*sin(t*4)],[u+2,top-32]],w.color);
        seal(w,u+45,top-61,27,ink);gem(u,top-101,11);
      }
    };
    const city=held.map((d,i)=>{
      const a=TAU*i/held.length+t*.43;
      const z=sin(a),k=1/(1-.132*z);
      const r=min(57,550/held.length)*k,h=(93+16*(d.i%4)+d.level*32)*ramp(.1+i*.06,1.66+i*.06,t)*k+5;
      return {z,draw:()=>{
        const u=x+cos(a)*255*k,v=y+z*80*k;
        spire(u,v,r,h,d.i+1);
        if(h>100){
          const yy=v-h+39;
          fill([[u-17,yy-19],[u+17,yy-19],[u+17,yy+20],[u,yy+31],[u-17,yy+20]],ink);
          seal(w,u,yy,15,gold);
        }
      }};
    });
    city.push({z:0,draw:()=>{
      for(const side of [-1,1])spire(x+side*93,y+9,39,62+194*ramp(.1,1.18,t),8);
      spire(x,y,81,90+223*ramp(0,1.55,t),0);
    }});
    city.sort((a,b)=>a.z-b.z).forEach(a=>a.draw());
    // Walls rise around the lit buildings, all resting on the same dais.
    const k=ramp(.66,2.48,t);
    for(let j=-11;j<11;j++){
      const gate=j===0||j===-1;
      const wall=(i,l)=>[x+341*sin(i*PI/22),y+105*cos(i*PI/22)-l*k];
      const hi=gate?26:55;
      fill([wall(j,0),wall(j+1,0),wall(j+1,hi),wall(j,hi)],j%2?'#342947':'#28223b');
      line([wall(j,hi),wall(j+1,hi)],gold,4);
      if(!gate){
        const [u,v]=wall(j+.5,18);
        c.fillStyle=gold;c.fillRect(u-2,v-6*k,4,13*k);
      }
    }
    for(const i of [-9,-5,-1,1,5,9]){
      const u=x+340*sin(i*PI/22),v=y+103*cos(i*PI/22);
      spire(u,v,22,89*k+2,4);
    }
    c.fillStyle=linear(0,0,920,0,'#070b21ef','#070b21bb','#070b2100');c.fillRect(0,120,920,890);
    const left=(str,j,size,col=cream,slab=false)=>label(str,132,j,size,col,678,slab,'left');
    left(w.name,298,85,cream,true);
    left(count(held.length,'stop')+' held',420,73,accent);
    left(count(m.realms.length,'complete realm'),508,56);
    const upgrades=held.filter(d=>d.level>0).length;
    left(count(upgrades,'developed stop'),578,56);
    line([[132,658],[717,658]],'#ffcf7880',2);
    if(best){
      left(best.level?'MOST DEVELOPED':'HIGHEST LIST PRICE',738,38,gold);
      left(best.name,822,75,cream,true);
      left(best.realm?REALMS[best.realm].name:'The Strip',898,44,accent);
    } else {left('Final worth',738,48,gold);left(fmt(m.worth)+' lumens',822,72,cream,true);}
  }
  function fireworks(t,x,y,key,col){
    const u=(t+key*.73)%2.55, spread=270*(1-Math.exp(-2*u));
    glow(x,y,130,cream,1-ramp(0,.39,u));
    c.save();c.globalAlpha*=1-ramp(.48,2.03,u);
    for(let i=0;i<57;i++){
      const a=i*2.4,d=(.45+.7*rng(i+key))*spread,b=x+cos(a)*d,h=y+sin(a)*d+59*u*u;
      line([[b-20*cos(a),h-21*sin(a)-13*u],[b,h]],i%3?col:cream,2.4);disk(b,h,3,gold);
    }
    c.restore();
  }
  function victory(t){
    const {win:w}=m,x=960,y=469;
    valley(t,w.color);
    const rise=ramp(.03,1.37,t);
    for(let i=0;i<22;i++){
      const a=i*TAU/22+.08*t;
      const ray=(phi,r)=>[x+cos(phi)*r,y+sin(phi)*r];
      fill([ray(a,210),ray(a-.08,1120),ray(a+.07,1120)],'#ffd37c0a');
    }
    const fall=ramp(.75,1.95,t);
    for(let i=0;i<96;i++){
      const u=(rng(i)*1920+140*sin(t*1.3+i)),v=((t*(132+rng(i+42)*94)+i*177)%1250)-110;
      c.save();c.translate(u,v);c.rotate(i+t*2.6);c.globalAlpha*=fall*.89;
      c.fillStyle=i%3?gold:w.color;c.fillRect(-5,-8,10*cos(t*4+i),19);c.restore();
    }
    fireworks(t,344,335,0,gold);fireworks(t,1584,320,2,w.color);
    glow(x,y,612,w.color,.72);glow(x,y,430,gold,.46);
    c.save();c.translate(x,y);c.scale(.74+.26*rise,.74+.26*rise);
    for(let i=0;i<84;i++){
      const a=TAU*i/84+t*.09;
      line([214,i%7?237:267].map(d=>[cos(a)*d,sin(a)*d]),i%7?'#ffe8b480':gold,3);
    }
    for(const side of [-1,1]){
      const pt=a=>[side*310*sin(a),263*cos(a)];
      line(Array.from({length:41},(_,i)=>pt(i*.055)),gold,4);
      for(let i=1;i<15;i++){
        const a=i*.15,[b,h]=pt(a),k=ramp(i*.036,.55+i*.036,t);
        for(const dir of [-1,1]){
          c.save();c.translate(b,h);c.rotate(side*(PI/2-a+dir*.72));c.scale(k,k);
          fill([[0,0],[11,-32],[0,-73],[-11,-32]],dir===1?gold:'#d78e44');
          fill([[0,0],[11,-32],[0,-73]],cream);c.restore();
        }
      }
    }
    const gilded=linear(-200,-166,200,160,brass,gold,cream,'#ad621c',cream,gold);
    disk(0,0,208,gilded);disk(0,0,197,ink);ring(0,0,187,gold,4);
    enamel(0,0,170,w.color);disk(0,0,148,'#090f29ac');ring(0,0,147,cream,3);
    seal(w,0,4,121,'#050619');seal(w,0,0,121,cream);
    coronet(t,w);
    c.restore();
    c.fillStyle=linear(0,717,0,1080,'#060a2000','#060a20d9','#060a20');c.fillRect(0,717,1920,363);
    label(w.name,960,854,133,cream,1690,true);
    const extra=m.margin>0?'   •   Won by '+fmt(m.margin):m.margin===0?'   •   Tied on worth':'   •   Last house standing';
    label(fmt(m.worth)+' lumens'+extra,960,976,58,gold,1660);
  }
  return time=>{
    const t=min(seconds,max(0,time)),n=t<15?floor(t/5):t<22?3:4,u=t-(n===4?22:5*n);
    c.save();c.scale(c.canvas.width/1920,c.canvas.height/1080);c.lineJoin='round';c.lineCap='round';
    heaven(t);
    if(n<2)journey(t);
    if(n===2)fortune(u);
    if(n===3)estate(u);
    if(n===4)victory(u);
    c.fillStyle=linear(0,0,0,179,'#030619ed','#03061900');c.fillRect(0,0,1920,179);
    const title=['THE STRIP','THE TRAVELER','THE TURNING POINT','THE WINNING ESTATE','CHAMPION'][n];
    label('Möbius',93,85,58,cream,300,true,'left');
    label(title,960,79,39,gold,850);
    label('0'+(n+1)+'   /   05',1824,79,39,cream,240,false,'right');
    for(let i=0;i<5;i++){
      const x=87+i*351;line([[x,1042],[x+341,1042]],'#ffffff35',5);
      const cue=[0,5,10,15,22,30];
      if(t>cue[i])line([[x,1042],[x+341*cap((t-cue[i])/(cue[i+1]-cue[i])),1042]],gold,5);
    }
    // Brief eclipses mask the camera cuts after the continuous first ten seconds.
    const d=min(abs(t-10),abs(t-15),abs(t-22));
    if(d<.36) {c.fillStyle=ink;c.globalAlpha=1-ramp(0,.36,d);c.fillRect(0,0,1920,1080);}
    c.restore();
  };
}

// Enhance the existing result only after the first frame succeeds. If the browser
// lacks canvas or drops the module request, the original podium and chart remain.
export function mount(root,state,autoplay,sound) {
  const column=root.querySelector('.crown'), plot=column.querySelector('[data-story]');
  const makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const model=score(state);
  const wrap=document.createElement('div');
  wrap.className='last-orbit';
  wrap.innerHTML='<div class="orbit-screen"></div><div class="orbit-bar">'+
    '<button class="btn sm" type="button" data-play>Play recap</button>'+
    '<button class="btn sm" type="button" data-restart>Replay</button>'+
    '<button class="btn sm" type="button" data-size>Expand</button>'+
    '<button class="btn sm" type="button" data-chart>Round chart</button></div>';
  const screen=wrap.querySelector('.orbit-screen'),play=wrap.querySelector('[data-play]'),
    restart=wrap.querySelector('[data-restart]'),size=wrap.querySelector('[data-size]'),chart=wrap.querySelector('[data-chart]');
  const canvas=makeCanvas(1280,720);
  screen.appendChild(canvas);
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',model.win.name+' wins with '+fmt(model.worth)+' lumens. '+
    model.leaders.map(p=>p.name).join(' and ')+' traveled furthest, '+count(model.distance,'stop')+'. '+model.beat.detail+'.');
  const ctx=canvas.getContext('2d',{alpha:false});
  const draw=painter(ctx,model,makeCanvas);
  let time=0,frame=0,last=null,running=false,wide=false,closed=false,slow=0,light=false;
  const track=scoreTrack('winner',sound);
  function expand(on) {
    wide=on;root.classList.toggle('orbit-wide',wide);
    size.textContent=wide?'Show standings':'Expand';
    canvas.width=wide&&!light?1920:light?960:1280;canvas.height=canvas.width*9/16;
    paint();
  }
  function pause(){
    running=false;track.sync(time,false);cancelAnimationFrame(frame);last=null;
    play.textContent=time===seconds?'Play again':time?'Resume':'Play recap';
    restart.hidden=time===seconds;
  }
  function paint(){
    try {draw(time);}
    catch(e){destroy();}
  }
  function tick(now){
    if(closed||!running)return;
    if(last!==null){
      const ms=now-last;
      if(ms<14)return void(frame=requestAnimationFrame(tick));
      time=min(seconds,time+ms/1000);
      slow=ms>38?slow+1:0;
      if(slow>=8 && !light){light=true;canvas.width=960;canvas.height=540;}
    }
    last=now;paint();
    track.sync(time,running && time<seconds);
    if(closed)return;
    if(time>=seconds){pause();if(wide)expand(false);return;}
    frame=requestAnimationFrame(tick);
  }
  function start(){
    if(closed)return;
    pause();if(time>=seconds)time=0;
    running=true;play.textContent='Pause';restart.hidden=false;frame=requestAnimationFrame(tick);
  }
  function showChart(on){
    if(plot)plot.hidden=!on;
    screen.hidden=play.hidden=restart.hidden=size.hidden=on;
    if(on){pause();restart.hidden=true;if(wide)expand(false);}
    else restart.hidden=time===seconds;
    chart.textContent=on?'Show recap':'Round chart';
  }
  function key(e){if(e.key==='Escape' && wide)expand(false);}
  function visible(){last=null;}
  function destroy(){
    closed=true;pause();track.destroy();root.classList.remove('orbit-wide');if(plot)plot.hidden=false;
    document.removeEventListener('keydown',key);
    document.removeEventListener('visibilitychange',visible);wrap.remove();
  }
  draw(0);
  play.onclick=()=>running?pause():start();
  restart.onclick=()=>{time=0;start();};
  size.onclick=()=>expand(!wide);
  chart.onclick=()=>showChart(!screen.hidden);chart.hidden=!plot;
  column.appendChild(wrap);
  document.addEventListener('keydown',key);
  document.addEventListener('visibilitychange',visible);
  showChart(!autoplay && !!plot);
  if(autoplay)start();
  return {destroy,pause};
}
