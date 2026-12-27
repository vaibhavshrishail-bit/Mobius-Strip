// Spacing parity on a browser without "gap" in rows and columns (Chromium 66 to 83: 2020 and 2021 televisions).
// Those engines know what gap every box asks for but do not apply it to rows and columns, so the page can be asked,
// box by box, whether the space the design asks for is really there. Everything the big screen draws is visited.
// node spacing.mjs [engine=69] [bigtext]   Fails if a row has bare text beside another item (a margin cannot be
// put on bare text, so the space is simply missing on those browsers). Other shortfalls are listed as notes: some are
// by design (a card squeezing its lines, a negative margin), and they read the same on a current browser.
import { launch, sleep } from './cdp.mjs';
const ver = process.argv[2] === 'new' ? 'new' : Number(process.argv[2]) || 69, BIG = process.argv[3] === 'bigtext', LOCAL = 'http://127.0.0.1:8765/', DEAD = 'http://127.0.0.1:8768/';
const b = await launch(ver), p = await b.page(); console.log(`== ${b.version}${BIG ? ', larger text' : ''}`);
const J = async (expr) => JSON.parse(await p.eval(`JSON.stringify(${expr})`));
const PROBE = `(function(){
  var out=[],all=document.querySelectorAll('body *');
  function nm(n){var c=n.getAttribute&&n.getAttribute('class');return n.tagName.toLowerCase()+(c?'.'+c.trim().split(/\\s+/).slice(0,3).join('.'):'');}
  function path(e){var a=[],k=0;for(;e&&e.tagName&&e.tagName!=='BODY'&&k<3;e=e.parentNode,k++)a.unshift(nm(e));return a.join(' > ');}
  for(var x=0;x<all.length;x++){var el=all[x],cs=getComputedStyle(el);if(cs.display!=='flex'&&cs.display!=='inline-flex')continue;
    var r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;if(el.closest&&el.closest('#gc-debug,#gc-fail'))continue;
    var col=/column/.test(cs.flexDirection),wrap=cs.flexWrap&&cs.flexWrap!=='nowrap',gap=parseFloat(col?cs.rowGap:cs.columnGap)||0;if(gap<1)continue;
    var just=cs.justifyContent||'';var kids=[];
    for(var n=el.firstChild;n;n=n.nextSibling){
      if(n.nodeType===3){if(!/\\S/.test(n.nodeValue))continue;var rg=document.createRange();rg.selectNodeContents(n);var tb=rg.getBoundingClientRect();if(tb.width>0)kids.push({t:1,b:tb,n:'text "'+n.nodeValue.replace(/\\s+/g,' ').trim().slice(0,16)+'"'});}
      else if(n.nodeType===1){var c=getComputedStyle(n);if(c.display==='none'||c.position==='absolute'||c.position==='fixed')continue;var eb=n.getBoundingClientRect();if(eb.width<0.5&&eb.height<0.5)continue;kids.push({t:0,b:eb,n:nm(n)});}
    }
    if(kids.length<2)continue;var sc=el.offsetWidth?r.width/el.offsetWidth:1;
    kids.sort(function(a,b){return col?a.b.top-b.b.top:a.b.left-b.b.left});
    for(var i=1;i<kids.length;i++){var A=kids[i-1].b,Bx=kids[i].b;
      if(wrap&&(col?Bx.left>=A.right-1:Bx.top>=A.bottom-1))continue;
      if(!col&&(Bx.top>=A.bottom-1||A.top>=Bx.bottom-1)&&wrap)continue;
      var d=(col?(Bx.top-A.bottom):(Bx.left-A.right))/sc;
      if(d<gap-1.5)out.push({box:path(el),gap:gap,got:Math.round(d*10)/10,dir:col?'column':'row',wrap:!!wrap,between:kids[i-1].n+' | '+kids[i].n,text:(kids[i-1].t||kids[i].t)?1:0});}
  }
  return out;})()`;
const seen = new Map(); let where = '';
const look = async (label) => { where = label; let list = []; try { list = await J(PROBE); } catch (e) { console.log('probe failed at', label, String(e).slice(0, 120)); } for (const v of list) { const k = v.box + ' :: ' + v.between.replace(/"[^"]*"/g, '""'); if (!seen.has(k)) seen.set(k, { ...v, at: label }); } return list.length; };
const click = (sel) => p.eval(`(function(){var e=[].filter.call(document.querySelectorAll(${JSON.stringify(sel)}),function(x){return x.offsetParent!==null})[0];if(e){e.click();return true}return false})()`);
const START = LOCAL + (BIG ? '?bigtext=default&tier=basic' : '?tier=basic'); // nothing moving, so every box is measured where it comes to rest
await p.size(1920, 1080); await p.goto(START, 1500); await p.wait('window.GC_STARTED && !!document.querySelector(".menu-main")', 8000);
await sleep(700); await look('menu');
for (const g of ['join', 'how', 'settings']) { await click(`[data-go="${g}"]`); await sleep(500); await look('menu: ' + g); await click('button[data-go="close"]'); await sleep(250); }
await click('[data-go="host"]'); await p.wait('!!document.querySelector(".tour-panel")', 8000); await sleep(900); await look('lobby, empty');
for (let i = 0; i < 3; i++) { await click('[data-act="addRival"]'); await sleep(250); } await sleep(1000); await look('lobby, three seated');
for (let i = 0; i < 5; i++) { await click('[data-act="addRival"]'); await sleep(150); } await sleep(1000); await look('lobby, eight seated');
await click('[data-tool="settings"], [data-tool="setup"]'); await sleep(700); await look('lobby: settings'); await click('[data-tool="film"]'); await sleep(500);
await p.eval(`(function(){var h=GC.session.host;h.act('#host',{k:'pace',v:'off'});})()`);
await click('[data-act="start"]'); await p.wait(`GC.session.host.state.phase === 'playing'`, 6000); await sleep(1200); await look('opening');
await click('.opening'); await sleep(600);
const t0 = Date.now(); let n = 0;
while (Date.now() - t0 < 75000) {
  n++; const st = await J(`(function(){var s=GC.session.host.state,t=GC.session.tv;return {stage:s.turn&&s.turn.stage,auction:!!s.auction,now:t.now||'',round:s.round}})()`);
  await look(`play: ${st.auction ? 'auction' : st.stage}${st.now ? ' / ' + st.now : ''}`);
  if (n === 6) { await click('[data-tool="menu"]'); await sleep(400); await look('play: Menu open'); await click('[data-tool="rules"]'); await sleep(500); await look('play: rules sheet'); await p.key('Escape', 'Escape', 27); await sleep(200); await click('[data-tool="qr"], .showqr, [data-tool="showqr"]'); await sleep(400); await look('play: QR sheet'); await p.key('Escape', 'Escape', 27); await p.key('Escape', 'Escape', 27); }
  if (n === 10) await p.eval(`GC.session.host.act('#host',{k:'speed',v:'fast'})`);
  await sleep(450);
}
await p.eval(`(function(){var h=GC.session.host;h.act('#host',{k:'speed',v:'fast'});h.act('#host',{k:'lastRound'});})()`);
for (let i = 0; i < 160; i++) { const ph = await p.eval(`GC.session.host.state.phase`); await look('late play / ceremony'); if (ph === 'ended') break; await sleep(500); }
for (let i = 0; i < 12; i++) { await look('ceremony'); await sleep(500); }
await p.eval(`GC.session.host.act('#host',{k:'reveal'})`); await sleep(2500); await look('result'); await sleep(1500); await look('result');
await p.goto(DEAD + '?tier=basic', 1200); await p.wait('window.GC_STARTED && !!document.querySelector(".menu-main")', 8000); await click('[data-go="host"]'); await sleep(10500); await look('lobby: phones cannot join');
const list = [...seen.values()].sort((a, b) => a.at.localeCompare(b.at));
for (const v of list) console.log(`${v.text ? 'TEXT ' : 'GAP  '}${v.at.padEnd(26).slice(0, 26)} wants ${v.gap}px got ${v.got}px ${v.dir}${v.wrap ? ' wrap' : ''} | ${v.box} | ${v.between}`.slice(0, 330));
console.log(list.length ? `${list.length} places where the space is missing (${list.filter(v => v.text).length} beside bare text)` : 'ALL SPACED');
console.log('pending:', await p.eval(`window.GC_BOOT.gapPending ? window.GC_BOOT.gapPending().length : -1`), '| note:', await p.eval(`window.GC_BOOT.notes.gapfill`), '| errors:', JSON.stringify(p.errors).slice(0, 200));
await b.close(); process.exit(list.some(v => v.text) ? 1 : 0);
