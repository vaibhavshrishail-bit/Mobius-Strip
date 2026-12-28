// Read the settled game only. The engine decides ties, pre-opening priority and eligibility.
import { GOALS, OMENS, LEVEL_NAMES } from './data.js?v=3141e7c0';
import { wonList } from './engine.js?v=3141e7c0';
import { icon } from './icons.js?v=3141e7c0';

export function honours(game) {
  const players = game.players;
  const winner = players.find(p => p.id === game.standings[0].id);
  const champions = [];
  for (const g of game.goals || []) {
    const first = players.find(p => p.id === wonList(g)[0]);
    if (!first || !GOALS[g.id]) continue;
    let card = champions.find(c => c.id === first.id);
    if (!card) {
      card = {id:first.id, name:first.name, color:first.color, sigil:first.sigil, titles:[]};
      champions.push(card);
    }
    card.titles.push(GOALS[g.id].name);
  }
  const peak = LEVEL_NAMES.indexOf('Citadel');
  const deeds = Object.values(game.owned || {});
  const alone = metric => metric(winner)>0 && players.every(p => p===winner || metric(winner)>metric(p));
  let honor = '';
  if (alone(p => deeds.filter(d => d.o===p.id && d.lv===peak).length)) honor='The Architect';
  else if ((champions.find(c => c.id===winner.id) || {titles:[]}).titles.length >= 2) honor='Master of Goals';
  else if (alone(p => (p.st || {}).trades || 0)) honor='The Deal Maker';
  else if (alone(p => (p.st || {}).tolls || 0)) honor='The Tollkeeper';
  else if (alone(p => (p.st || {}).wins || 0)) honor='The Auctioneer';
  else if (alone(p => (p.st || {}).steps || 0)) honor='The Voyager';
  return {winner, champions, honor, omen:(OMENS[game.omen] || {}).name || ''};
}

// The same filled paths and circles used by the game tokens. Respect cutouts.
export function sigilParts(sigil) {
  const parts=[];
  for (const [,type,attrs] of icon(sigil).matchAll(/<(path|circle|ellipse)\s([^>]+)/g)) {
    const a=Object.fromEntries([...attrs.matchAll(/([a-z-]+)="([^"]+)"/g)].map(m=>[m[1],m[2]]));
    const path=type==='path'?new Path2D(a.d):new Path2D();
    if (type!=='path') path.ellipse(+a.cx,+a.cy,+(a.r||a.rx),+(a.r||a.ry),0,0,Math.PI*2);
    parts.push([path,a['fill-rule']||'nonzero']);
  }
  return parts;
}

// The expensive parts of the shot live in the local film. Only the heraldry changes with play.
const {PI,sin,cos,exp}=Math
const sat=v=>Math.min(1,Math.max(v,0))
function ease(a,b,t){let u=sat((t-a)/(b-a));return u*u*(3-2*u)}
export function painter(canvas,game) {

 const ctx=canvas.getContext('2d'),S=canvas.width/1920
 const paths=[...game.champions,game.winner].map(o=>sigilParts(o.sigil))
 function grad(g,...colors){colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
 function gold(y,h){return grad(ctx.createLinearGradient(0,y-h,0,y),'#ffe3a4','#fff9e8','#fbd697','#dc974d','#ffdf96')}
 function line(x,y,u,v,color,w=.9){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()}
 function glow(x,y,a,b,col,k=1){
  if(k<.002)return
  ctx.save();ctx.globalAlpha*=sat(k);ctx.translate(x,y);ctx.scale(a,b)
  ctx.fillStyle=grad(ctx.createRadialGradient(0,0,0,0,0,1),col,col+'72',col+'26',col+'0b',col+'00')
  ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 function flare(x,y,k){
  glow(x,y,135,48,'#ff9a3f',k*.49);glow(x,y,118,2,'#ffe0a4',k)
  glow(x,y,4,26,'#fff6d4',k);glow(x,y,9,9,'#fffbea',k)
 }
 function type(msg,Y,em,space,max,col,hi){
  let a=Array.from(msg.toUpperCase())
  ctx.save();ctx.font='bold '+em+'px Royal,serif';ctx.textAlign='center'
  let widths=a.map(q=>ctx.measureText(q).width),W=widths.reduce((a,b)=>a+b,0)+(a.length-1)*space
  ctx.scale(Math.min(1,max/W),1)
  let x=-W/2
  for(let i=0;i<a.length;i++){
   let xx=x+widths[i]*.5;x+=widths[i]+space
   ctx.fillStyle='rgba(0,0,0,.75)';ctx.fillText(a[i],xx,Y+1.8)
   ctx.fillStyle=col||gold(Y,.65*em);ctx.fillText(a[i],xx,Y)
   if(hi!=null){let k=exp(-(((xx-hi)/93)**2));if(k>.025){
    ctx.save();ctx.globalAlpha*=k;ctx.shadowBlur=S*16;ctx.shadowColor='#ffbb44';ctx.fillStyle='#fffff5';ctx.fillText(a[i],xx,Y);ctx.restore()
   }}
  }
  ctx.restore()
 }
 function gem(x,y,r){
  ctx.save();ctx.translate(x,y);ctx.rotate(PI/4);ctx.fillStyle='#f6d38b';ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
 }
 function circle(r,col,w=1){ctx.beginPath();ctx.arc(0,0,r,0,2*PI);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
 function seal(p,i,time){
  glow(0,0,246,246,p.color,.25)
  ctx.fillStyle=grad(ctx.createRadialGradient(0,-19,4,0,0,101),'#192430','#040915','#191422')
  ctx.beginPath();ctx.arc(0,0,101,0,PI*2);ctx.fill()
  glow(0,0,112,112,p.color,.34)
  circle(102,gold(102,204),2);circle(95,'#ffc573',.66);circle(122,'#d6a969',.81);circle(129,'#a47848',.4)
  for(let j=0;j<96;j++){
   let a=PI*j/48+time*.046;const X=cos(a),Y=sin(a),r=j%4?110:117
   line(X*106,Y*106,X*r,Y*r,'#d8a55e',j%4 ? .87 : 1.7)
  }
  for(let j=0;j<4;j++)gem(122*cos(j*PI/2),122*sin(j*PI/2),3.6)
  ctx.save();ctx.scale(5.9,5.9);ctx.translate(-12,-12);ctx.fillStyle=gold(21,18);ctx.shadowBlur=S*18;ctx.shadowColor=p.color+'96';for(const part of paths[i])ctx.fill(...part);ctx.restore()
  let a=time*1.07-2.1
  flare(102*cos(a),102*sin(a),.95)
 }
 return function draw(t){
  ctx.clearRect(0,0,canvas.width,canvas.height)
  if(t>7.52&&t<11.24)return
  ctx.save();ctx.scale(S,S);ctx.translate(960,0)
  if(t<=7.52){
   const n=game.champions.length; const a=ease(.18,1.37,t)*ease(6.9,5.84,t)
   ctx.save();ctx.globalAlpha=a
   type(n===0?"The Final Turn":n===1?"Goal Champion":"Goal Champions",206+18*(1-a),69,9+t*.41,1110,null,(t-1.39)*620)
   for(let d of [-1,1]){
    line(0,244,d*322*a,244,grad(ctx.createLinearGradient(0,244,d*322,244),'#ffdb91','#e4a55c00'))
    gem(d*16,244,2.1)
   }gem(0,244,4.5);ctx.restore()
   if(!n){
    ctx.save(); ctx.globalAlpha=ease(1,2.8,t)*ease(7.1,5.7,t)
    type(game.omen?"Tonight’s Omen":"Möbius",478,38,9,1200,"#ffe6b7")
    type(game.omen||"The Last Orbit",640,130,9,1570,null,(t-3.4)*437)
    ctx.restore()
   }
   for(let i=0;i<n;i++){
    let p=game.champions[i],start=[1.03,1.82,2.66][i],u=t-start,q=ease(0,.98,u),k=ease(7.39-i*.12,6.3-i*.12,t)
    if(u<=0||k<=0)continue
    ctx.save();ctx.globalAlpha=ease(0,.79,u)*k;ctx.translate((i-(n-1)/2)*(n===2?690:531+4*t),499+39*(1-q)-48*(1-k))
    ctx.save();let sc=.78+.21*q+u*.009;ctx.scale(sc,sc);seal(p,i,u);ctx.restore()
    ctx.globalAlpha*=ease(.3,1.21,u)
    type(p.name,244,55,4,482,null,(u-1.15)*550)
    p.titles.forEach((title,j)=>type(title,307+j*49,32,3.4,n===3?486:660,'#ffebc3'))
    ctx.restore()
   }
  }else{
   const u=t-11.24,q=ease(0,1.55,u),fade=ease(17.92,16.64,t)
   ctx.save();ctx.globalAlpha=fade*ease(0,.8,u)
   glow(0,898,1160,238,'#030611',.89)
   ctx.translate(0,21*(1-q))
   let p=game.winner
   glow(0,723,221,104,p.color,.24)
   for(let d of [-1,1]){
    line(d*48,723,d*(48+211*q),723,grad(ctx.createLinearGradient(d*44,0,d*252,0),'#ffeab5','#ffbe4f00'))
    gem(d*49,723,3.1)
   }
   ctx.save();ctx.translate(0,723);ctx.scale(3.3,3.3);ctx.translate(-12,-12);ctx.fillStyle=gold(22,20);ctx.shadowColor='#fcbe5d';ctx.shadowBlur=23*S;for(const part of paths[paths.length-1])ctx.fill(...part);ctx.restore()
   flare(0,723,exp(-(((u-.72)/.46)**2)))
   ctx.globalAlpha=fade*ease(.26,1.38,u)
   type(p.name,891,153,13+u*1.64,1490,null,(u-2.01)*489)
   ctx.globalAlpha=fade*ease(1.01,1.99,u)
   type(game.honor?'Victor   ·   '+game.honor:'Victor of Möbius',969,38,7,1050,'#ffe6b7')
   ctx.restore()
  }
  ctx.restore()
 }
}
