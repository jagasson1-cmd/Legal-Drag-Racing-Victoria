// Take a Sickie: the hire kart racing. KartRace.open(game) lays it over the page and close() takes it all away again; nothing here reads or changes the save.
// game: fee (shown), bests and wins ('track tyre': value), pay() at the first start, onBest(key, seconds), onFinal(result) returning a line for the sheet, board(track, tyre) to show everyone's laps, onClose().
// Classic script: loads before the inline game script and uses gameAudio when opened. Styles: css/karts.css. The calendar, fee and records are in js/systems/karts.js.
const KartRace=(()=>{
let running=false,play=null;const picked={track:'club',feel:'grip'};
// ---------- Track: a closed line in metres, seen from above (x right, y down) ----------
const TRACK={half:3.3,edge:.9};
// shift: how far along from the first point the start line sits, in fortieths of a gap. fleet: where the spare karts are parked.
const TRACKS={
  club:{name:'Club',shift:16,fleet:[8.1,-4],points:[[0,18],[0,6],[0,-7],[3.2,-15.5],[11,-18],[16.5,-12.5],[16,-3.5],[21,3],[28.5,1],[31,-7],[35,-15.5],[43,-17],[48,-10.5],[48.5,0],[46.5,11],[39,16.5],[30,14],[22,13.5],[17,19.5],[12,26.5],[4,26]]},
  tight:{name:'Tight',shift:30,fleet:[17,24.5],points:[[0,14],[0,4],[0,-6],[5.7,-12.5],[11.4,-6],[11.4,3],[17.1,9.5],[22.8,3],[22.8,-6],[28.5,-12.5],[34.2,-6],[34.2,6],[32.5,16],[25,20.5],[14,20.5],[4.5,20.5]]},
  fast:{name:'Fast',shift:20,fleet:[14,2],points:[[0,20],[0,5],[0,-10],[6,-22],[19,-26],[31,-20],[36.5,-8],[45,-.5],[57,1.5],[66,10],[66,23],[56,31],[43,30],[31,25],[19,30],[8,31.5],[1.5,28]]}};
// Tyres. G is how hard they hold, push how far past that the steering will go. Everyone in a race has the same set.
const FEEL={grip:{G:10.5,push:1.02},drift:{G:7.6,push:1.5}};
// The others have the same kart. They differ only in how they drive: nerve is corner speed, late is how late they brake, line how closely they keep to the quick way round.
const RIVALS=[{id:'deb',name:'Deb',paint:'#e5483f',nerve:.95,late:.78,line:1,wander:0},{id:'macca',name:'Macca',paint:'#4f97ea',nerve:.82,late:1.05,line:.55,wander:.1,lean:true},{id:'kid',name:'Birthday kid',paint:'#4cc476',nerve:.82,late:.85,line:.35,wander:1}];
const KART={top:14,creep:.3,pull:6,lift:5.5,tight:3,size:.75};
function buildTrack(def){let P=def.points,n=P.length,raw=[];
  for(let i=0;i<n;i++){let [a,b,c,d]=[-1,0,1,2].map(k=>P[(i+k+n)%n]);for(let j=0;j<40;j++){let t=j/40,f=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t);raw.push([f(0),f(1)])}}
  raw.push(...raw.splice(0,def.shift));let len=[0];for(let i=0;i<raw.length;i++){let a=raw[i],b=raw[(i+1)%raw.length];len.push(len[i]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
  let L=len.at(-1),N=Math.round(L*2),ds=L/N,s=[],k=0;for(let i=0;i<N;i++){let at=i*ds;while(len[k+1]<at)k++;let a=raw[k%raw.length],b=raw[(k+1)%raw.length],t=(at-len[k])/(len[k+1]-len[k]);s.push({x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t})}
  s.forEach((p,i)=>{let a=s[(i+N-1)%N],b=s[(i+1)%N],l=Math.hypot(b.x-a.x,b.y-a.y);p.tx=(b.x-a.x)/l;p.ty=(b.y-a.y)/l;p.nx=-p.ty;p.ny=p.tx});
  s.forEach((p,i)=>{let a=s[(i+N-3)%N],b=s[(i+3)%N];p.c=(a.tx*b.ty-a.ty*b.tx)/(6*ds)});quickLine(s,N);return {s,N,ds,L}}
// The quick way round: a line pulled tight inside the track, so it runs out, in and out again through each corner.
function quickLine(S,N){let o=S.map(()=>0),R=9,most=TRACK.half-.95;for(let n=0;n<700;n++)for(let i=0;i<N;i++){let a=(i+N-R)%N,b=(i+R)%N,p=S[i],mx=(S[a].x+S[a].nx*o[a]+S[b].x+S[b].nx*o[b])/2,my=(S[a].y+S[a].ny*o[a]+S[b].y+S[b].ny*o[b])/2;o[i]+=(Math.max(-most,Math.min(most,(mx-p.x)*p.nx+(my-p.y)*p.ny))-o[i])*.4}
 let q=S.map((p,i)=>({x:p.x+p.nx*o[i],y:p.y+p.ny*o[i]}));S.forEach((p,i)=>{p.o=o[i];let a=q[(i+N-4)%N],b=q[i],c=q[(i+4)%N],h1=Math.atan2(b.y-a.y,b.x-a.x),h2=Math.atan2(c.y-b.y,c.x-b.x),d=(Math.hypot(b.x-a.x,b.y-a.y)+Math.hypot(c.x-b.x,c.y-b.y))/2;p.oc=Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1))/d})}
let T=null;
const limit=TRACK.half+TRACK.edge-KART.size,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// ---------- The kart. Heading 0 is up the screen, turning right is positive ----------
function newKart(slot=0){let back=5+slot*4,i=T.N-back,p=T.s[i],o=slot%2?1.25:-1.25;return {x:p.x+p.nx*o,y:p.y+p.ny*o,h:Math.atan2(p.tx,-p.ty),vx:0,vy:0,st:0,i,off:o,along:-back*T.ds,fine:-back*T.ds,slip:0,hit:0,speed:0}}
// stick: x is steering, -1 to 1; y is throttle, 0 to 1. Together they sit inside the D, so more steering always means less throttle.
function step(k,stick,feel,dt){let held=Math.hypot(stick.x,stick.y)>.14,fx=Math.sin(k.h),fy=-Math.cos(k.h),vf=k.vx*fx+k.vy*fy,vr=k.vx*-fy+k.vy*fx;
  let want=held?KART.top*Math.max(KART.creep,Math.pow(clamp(stick.y,0,1),.7)):0;
  vf+=vf<want?Math.min(KART.pull,(want-vf)*2.2)*dt:-Math.min(KART.lift,(vf-want)*3)*dt;
  k.st+=((held?stick.x:0)-k.st)*Math.min(1,14*dt);let v=Math.max(.01,Math.abs(vf)),turn=k.st*Math.min(v/KART.tight,feel.push*feel.G/v),out=Math.atan2(-vr*Math.sign(k.st||1),v);
  if(out>.3)turn*=clamp(1-(out-.3)/.3,0,1);
  // Turning the kart leaves some of its speed going sideways; the tyres can only take so much of that away.
  let px=fx*vf-fy*vr,py=fy*vf+fx*vr;k.h=wrap(k.h+turn*dt);fx=Math.sin(k.h);fy=-Math.cos(k.h);vf=px*fx+py*fy;vr=px*-fy+py*fx;
  vr-=Math.sign(vr)*Math.min(Math.abs(vr),feel.G*dt);k.slip=Math.abs(vr);k.vx=fx*vf-fy*vr;k.vy=fy*vf+fx*vr;k.x+=k.vx*dt;k.y+=k.vy*dt;
  let was=k.i,best=1e9;for(let j=-8;j<=8;j++){let i=(was+j+T.N)%T.N,p=T.s[i],d=(k.x-p.x)**2+(k.y-p.y)**2;if(d<best){best=d;k.i=i}}
  let p=T.s[k.i],moved=k.i-was;if(moved>T.N/2)moved-=T.N;if(moved<-T.N/2)moved+=T.N;k.along+=moved*T.ds;k.fine=k.along+((k.x-p.x)*p.tx+(k.y-p.y)*p.ty);
  let off=(k.x-p.x)*p.nx+(k.y-p.y)*p.ny;k.hit=0;if(Math.abs(off)>limit){let s=Math.sign(off),nx=p.nx*s,ny=p.ny*s,over=Math.abs(off)-limit,vn=k.vx*nx+k.vy*ny;k.x-=nx*over;k.y-=ny*over;
    if(vn>0){k.hit=vn;let vt=(k.vx*p.tx+k.vy*p.ty)*(1-Math.min(.3,.045*vn));k.vx=p.tx*vt-nx*vn*.35;k.vy=p.ty*vt-ny*vn*.35}
    let along=wrap(Math.atan2(p.tx,-p.ty)-k.h);if(Math.abs(along)<1.9)k.h=wrap(k.h+along*Math.min(1,5*dt))}
  k.off=off;k.speed=Math.hypot(k.vx,k.vy);return k}
// Drives one of the others. who: how they drive; field: every kart, so they can go round or, for some, lean on whoever is ahead.
function robot(k,feel,who={nerve:1,late:.7,line:0,wander:0},field=[],time=0){let m=k.mind||(k.mind={o:k.off,seed:(who.name||'').length*1.7}),drift=feel.push>1.2,w=who.wander,mood=w?Math.sin(time*.43+m.seed)*.6+Math.sin(time*1.13+m.seed*2)*.4:0,nerve=who.nerve*(1+w*mood*.2),late=who.late*(1+w*mood*.25),aim=0,busy=false,hold=99;
  // Catching someone: pick the side with more room, or the inside of the next corner, and stay there until past or it's clearly not on.
  let mark=null,near=6;for(let q of field){if(q===k)continue;let gap=q.fine-k.fine;gap-=T.L*Math.round(gap/T.L);if(gap>-1.6&&gap<near&&(q===m.pass||gap>0&&(k.speed>q.speed-.6||gap<2.6)&&Math.abs(q.off-k.off)<2)){near=gap;mark=q}}
  if(mark!==m.pass){m.pass=mark;m.since=time;if(mark){let next=T.s[(k.i+16)%T.N].c;m.side=Math.abs(next)>.05&&Math.abs(mark.off)<1.3?Math.sign(next):mark.off>0?-1:1}}
  if(mark){busy=true;if(time-m.since>4){m.side*=-1;m.since=time}aim=who.lean&&mark.you&&near<3?mark.off:mark.off+m.side*1.6;if(Math.abs(aim)>limit-.3)aim=Math.sign(aim)*(limit-.3);if(near>0&&near<2.5&&Math.abs(mark.off-k.off)<1.15&&!(who.lean&&mark.you))hold=Math.max(3,mark.speed+(near-1.9)*1.5)}
  // Someone alongside gets room, unless it's you and this one likes to lean.
  let beside=field.find(q=>{if(q===k||q===mark||who.lean&&q.you)return false;let gap=q.fine-k.fine;gap-=T.L*Math.round(gap/T.L);return Math.abs(gap)<2.3&&Math.abs(q.off-k.off)<2.2});
  let look=2.8+k.speed*.3,p=T.s[(k.i+Math.round(look/T.ds))%T.N],to=busy?aim:p.o*who.line+w*Math.sin(time*.9+m.seed)*1.3;if(beside){let s=Math.sign(k.off-beside.off)||1;to=s>0?Math.max(to,beside.off+1.6):Math.min(to,beside.off-1.6)}m.o+=(clamp(to,-limit+.35,limit-.35)-m.o)*.035;
  let tx=p.x+p.nx*m.o,ty=p.y+p.ny*m.o,going=k.speed>2?Math.atan2(k.vx,-k.vy):k.h,turn=wrap(Math.atan2(tx-k.x,-(ty-k.y))-(drift?going:k.h)),cap=Math.min(KART.top,hold);
  for(let d=0;d<16;d+=.5){let q=T.s[(k.i+Math.round(d/T.ds))%T.N],c=Math.abs(busy||beside?q.c/Math.max(.5,1-q.c*m.o):q.oc*who.line+q.c*(1-who.line)),v=Math.sqrt(feel.G*nerve/Math.max(c,.001));cap=Math.min(cap,Math.sqrt(v*v+2*KART.lift*late*d))}
  let need=2*Math.sin(turn)/look*k.speed;if(drift)need=need*1.8-wrap(k.h-going)*.6;let most=Math.min(k.speed/KART.tight,feel.push*feel.G/Math.max(.1,k.speed)),x=clamp(need/Math.max(.05,most),-1,1);return {x,y:Math.min(Math.sqrt(1-x*x),Math.pow(cap/KART.top,1/.7))}}
// Karts touching: each is two circles, nose and tail. They push apart, trade some speed, and both lose a little, so leaning on someone never pays.
function bump(a,b){let worst=0;for(let i of[-.45,.45])for(let j of[-.45,.45]){let ax=a.x+Math.sin(a.h)*i,ay=a.y-Math.cos(a.h)*i,bx=b.x+Math.sin(b.h)*j,by=b.y-Math.cos(b.h)*j,dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||.01,over=1.24-d;if(over<=0)continue;dx/=d;dy/=d;a.x-=dx*over/2;a.y-=dy*over/2;b.x+=dx*over/2;b.y+=dy*over/2;
  let v=(a.vx-b.vx)*dx+(a.vy-b.vy)*dy;if(v>0){let q=v*.62;a.vx-=dx*q;a.vy-=dy*q;b.vx+=dx*q;b.vy+=dy*q;worst=Math.max(worst,v)}}
  if(worst){let keep=1-Math.min(.06,worst*.015);for(let k of[a,b]){k.vx*=keep;k.vy*=keep}}return worst}
const MARKUP=`<div id="kr_view">
  <canvas id="kr_game" aria-label="Kart track seen from above"></canvas>
  <div id="kr_hud"><div id="kr_posBox"><span>Place</span><b id="kr_pos">1</b></div><div><span>Lap</span><b id="kr_lap">1</b></div><div><span>Time</span><b id="kr_now">0.00</b></div><div><span>Best</span><b id="kr_best">–</b></div><button id="kr_pause" type="button">Pause</button></div>
  <ol id="kr_order" aria-hidden="true"></ol>
  <canvas id="kr_map" aria-hidden="true"></canvas>
  <div id="kr_flash" role="status"></div>
  <div id="kr_lamps" hidden aria-hidden="true"><i></i><i></i><i></i><span id="kr_round"></span></div>
  <div id="kr_menu"><section id="kr_card" data-at="start" aria-labelledby="kr_title"><h1 id="kr_title">Hire karts</h1><p id="kr_tip"></p><ol id="kr_result" hidden></ol>
    <fieldset class="pick" id="kr_track"><legend>Track</legend></fieldset>
    <fieldset class="pick two" id="kr_feel"><legend id="kr_tyreNote">Tyres</legend><button type="button" data-v="grip">Grip</button><button type="button" data-v="drift">Drift</button></fieldset>
    <button id="kr_go" type="button">Drive</button><button id="kr_times" type="button" hidden>Lap times</button><div id="kr_row"><button id="kr_again" type="button" >Not today</button><button id="kr_sound" type="button" aria-pressed="true">Sound on</button></div></section></div>
</div>
<div id="kr_deck"><div id="kr_pad" role="application" aria-label="Steering pad. Arrow keys also work: up to go, left and right to steer.">
  <svg viewBox="-100 -100 200 106" aria-hidden="true"><path d="M-98 0A98 98 0 0 1 98 0Q98 5 92 5H-92Q-98 5 -98 0Z" fill="#1d2129" stroke="#4a5361" stroke-width="2"/><path d="M-70 0A70 70 0 0 1 70 0" fill="none" stroke="#2f3641" stroke-width="2"/><path d="M0 -84L8 -72H-8ZM-86 -8L-74 -16V0ZM86 -8L74 -16V0Z" fill="#7b8593"/><g id="kr_knob"><circle r="25" fill="#0b0d11" opacity=".5" cy="3"/><circle r="24" fill="#ffb02e"/><circle r="24" fill="none" stroke="#ffe0a3" stroke-width="1.5"/><circle r="13" fill="#e2951a"/></g></svg></div></div>`;
function open(game){if(running)return false;running=true;let alive=true;const stop=new AbortController(),signal=stop.signal,root=document.createElement('div');root.className='kart';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Hire karts');root.innerHTML=MARKUP;
const hidden=[...document.body.children].filter(x=>!x.inert&&x.tagName!=='SCRIPT');for(let x of hidden)x.inert=true;document.body.appendChild(root);document.documentElement.classList.add('kartOpen');
// ---------- Picture ----------
T=buildTrack(TRACKS.club);const $=id=>root.querySelector('#kr_'+id),view=$('view'),cv=$('game'),g=cv.getContext('2d'),mapCv=$('map'),PX=30,pad=9;
let box;const measure=()=>{box={x0:Math.min(...T.s.map(p=>p.x))-pad,x1:Math.max(...T.s.map(p=>p.x))+pad,y0:Math.min(...T.s.map(p=>p.y))-pad,y1:Math.max(...T.s.map(p=>p.y))+pad}};measure();
const hall=document.createElement('canvas'),hg=hall.getContext('2d');
const line=(c,off=0)=>{c.beginPath();T.s.forEach((p,i)=>{let x=p.x+p.nx*off,y=p.y+p.ny*off;i?c.lineTo(x,y):c.moveTo(x,y)});c.closePath()};
function drawKart(c,paint,steer=0,alpha=1){c.save();c.globalAlpha*=alpha;let r=(x,y,w,h,q,f)=>{c.fillStyle=f;c.beginPath();c.roundRect?c.roundRect(x,y,w,h,q):c.rect(x,y,w,h);c.fill()};
  r(-.72,-1,1.5,2.15,.3,'#0006');for(let s of[-1,1]){c.save();c.translate(s*.6,-.62);c.rotate(steer*.42);r(-.13,-.24,.26,.48,.08,'#0c0d10');r(-.05,-.2,.05,.4,.02,'#3a3f47');c.restore();r(s*.62-.17,.34,.34,.56,.09,'#0c0d10');r(s*.62-.04,.4,.06,.44,.02,'#3a3f47')}
  r(-.52,-.98,1.04,.3,.14,paint);r(-.4,-.95,.8,.09,.04,'#fff6');r(-.34,-.8,.68,1.6,.16,'#2a2f37');r(-.62,-.3,.24,.62,.11,paint);r(.38,-.3,.24,.62,.11,paint);r(-.44,.84,.88,.17,.07,'#4b525c');r(.12,.3,.32,.44,.07,'#7d858f');
  r(-.29,-.12,.58,.62,.2,'#12141a');r(-.31,-.06,.62,.34,.17,'#d8dde3');c.strokeStyle='#0c0d10';c.lineWidth=.07;c.beginPath();c.ellipse(0,-.36,.19,.1,steer*.5,0,7);c.stroke();c.strokeStyle='#d8dde3';c.lineWidth=.12;c.lineCap='round';c.beginPath();c.moveTo(-.25,0);c.lineTo(-.17,-.32);c.moveTo(.25,0);c.lineTo(.17,-.32);c.stroke();
  c.fillStyle=paint;c.beginPath();c.arc(0,.1,.235,0,7);c.fill();c.fillStyle='#fff5';c.beginPath();c.arc(-.07,.05,.09,0,7);c.fill();c.fillStyle='#12141a';c.beginPath();c.ellipse(0,-.06,.17,.07,0,0,7);c.fill();c.restore()}
function buildHall(){hall.width=(box.x1-box.x0)*PX;hall.height=(box.y1-box.y0)*PX;let c=hg,H=TRACK.half,E=TRACK.edge,seed=7,rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  c.setTransform(PX,0,0,PX,-box.x0*PX,-box.y0*PX);c.fillStyle='#23262d';c.fillRect(box.x0,box.y0,box.x1-box.x0,box.y1-box.y0);
  c.strokeStyle='#1c1f25';c.lineWidth=.06;for(let x=Math.ceil(box.x0/5)*5;x<box.x1;x+=5){c.beginPath();c.moveTo(x,box.y0);c.lineTo(x,box.y1);c.stroke()}for(let y=Math.ceil(box.y0/5)*5;y<box.y1;y+=5){c.beginPath();c.moveTo(box.x0,y);c.lineTo(box.x1,y);c.stroke()}
  c.lineJoin='round';line(c);c.strokeStyle='#0007';c.lineWidth=2*(H+E)+2.6;c.stroke();line(c);c.strokeStyle='#565c66';c.lineWidth=2*(H+E);c.stroke();line(c);c.strokeStyle='#eceff2';c.lineWidth=2*H;c.stroke();line(c);c.strokeStyle='#3b4048';c.lineWidth=2*H-.26;c.stroke();
  c.lineCap='butt';T.s.forEach((p,i)=>{if(Math.abs(p.c)<.07)return;let s=Math.sign(p.c),q=T.s[(i+1)%T.N],o=H-.12;c.strokeStyle=(i>>1)%2?'#d8362f':'#f3f3f0';c.lineWidth=.62;c.beginPath();c.moveTo(p.x+p.nx*s*o,p.y+p.ny*s*o);c.lineTo(q.x+q.nx*s*o,q.y+q.ny*s*o);c.stroke()});
  for(let i=0;i<5200;i++){let p=T.s[Math.floor(rnd()*T.N)],o=(rnd()*2-1)*(H-.3);c.fillStyle=rnd()>.5?'#ffffff0d':'#0000001f';c.fillRect(p.x+p.nx*o,p.y+p.ny*o,.09,.09)}
  // Rubber laid down by years of hire karts, drifting to the inside of each corner.
  let bend=T.s.map((_,i)=>{let a=0;for(let j=-14;j<=14;j++)a+=T.s[(i+j+T.N)%T.N].c;return clamp(a/29*14,-1.7,1.7)});for(let [w,a] of[[2.6,.10],[1.5,.13]]){c.beginPath();T.s.forEach((p,i)=>{let o=bend[i];i?c.lineTo(p.x+p.nx*o,p.y+p.ny*o):c.moveTo(p.x+p.nx*o,p.y+p.ny*o)});c.closePath();c.strokeStyle=`rgba(8,9,12,${a})`;c.lineWidth=w;c.stroke()}
  let b=T.s[0];c.save();c.translate(b.x,b.y);c.rotate(Math.atan2(b.tx,-b.ty));for(let i=0;i<14;i++)for(let j=0;j<2;j++){c.fillStyle=(i+j)%2?'#f1f1ee':'#15171b';c.fillRect(-H+.13+i*(2*H-.26)/14,j*.45,(2*H-.26)/14,.45)}c.restore();
  for(let at of[.12,.3,.52,.74,.92]){let p=T.s[Math.floor(at*T.N)];c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.tx,-p.ty));c.strokeStyle='#ffffff2e';c.lineWidth=.3;for(let j=0;j<2;j++){c.beginPath();c.moveTo(-.9,.7+j);c.lineTo(0,j);c.lineTo(.9,.7+j);c.stroke()}c.restore()}
  // Tyre walls.
  for(let s of[-1,1]){let o=s*(H+E+.42),run=0,last=null,n=0;T.s.forEach(p=>{let x=p.x+p.nx*o,y=p.y+p.ny*o;if(last)run+=Math.hypot(x-last[0],y-last[1]);if(!last||run>=.8){run=0;let red=(n++>>2)%2;c.fillStyle='#0008';c.beginPath();c.arc(x+.12,y+.16,.46,0,7);c.fill();c.fillStyle=red?'#b52d28':'#d9dcdd';c.beginPath();c.arc(x,y,.42,0,7);c.fill();c.fillStyle=red?'#7f1c1a':'#9aa0a5';c.beginPath();c.arc(x,y,.24,0,7);c.fill();c.fillStyle='#15171b';c.beginPath();c.arc(x,y,.16,0,7);c.fill()}last=[x,y]})}
  // The hire fleet, parked in the middle.
  ['#d8362f','#3f86d8','#3aa564','#a35ad0'].forEach((q,i)=>{c.save();c.translate(TRACKS[track].fleet[0]+(track==='tight'?(i-1.5)*3.9:0),TRACKS[track].fleet[1]+(track==='tight'?0:i*3));c.strokeStyle='#e9ecef55';c.lineWidth=.1;c.strokeRect(-1.7,-1.2,3.4,2.4);c.rotate(-Math.PI/2);drawKart(c,q);c.restore()});
  for(let i=0;i<T.N;i+=52){let {x,y}=T.s[i],r=14;let l=c.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,'#ffe9c238');l.addColorStop(.5,'#ffe9c216');l.addColorStop(1,'#ffe9c200');c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r)}
  c.setTransform(1,0,0,1,0,0);let v=c.createRadialGradient(hall.width/2,hall.height/2,hall.width*.3,hall.width/2,hall.height/2,hall.width*.72);v.addColorStop(0,'#0b0d1100');v.addColorStop(1,'#0b0d11cc');c.fillStyle=v;c.fillRect(0,0,hall.width,hall.height);c.setTransform(PX,0,0,PX,-box.x0*PX,-box.y0*PX)}
let W=1,H=1,D=1;function size(){D=Math.min(2,devicePixelRatio||1);W=view.clientWidth;H=view.clientHeight;cv.width=W*D;cv.height=H*D;mapCv.width=mapCv.height=92*D;paint()}

// ---------- Play ----------
// The whole track at once, standing still, is only for people who ask their device for less motion.
let still=matchMedia('(prefers-reduced-motion: reduce)').matches,cam=still?'still':'turn',feel=picked.feel,track=picked.track,sound=gameAudio.soundOn(),LAPS=3,meet=null,finalBest=null;
// A session: two heats, then a final. Heat places score 4, 3, 2 and 1, and the total sets the grid for the final.
const ROUNDS=[{name:'Heat 1',laps:3},{name:'Heat 2',laps:3},{name:'Final',laps:5}],PLACES=['First','Second','Third','Last'];
let kart=newKart(),karts=[kart],camH=kart.h,camX=kart.x,camY=kart.y,mode='menu',lights=0,race=0,on={feel,track},lap={n:1,time:0},best=null,owed=0,then=0,frames=0,smoke=[];
const show=t=>t===null?'–':t.toFixed(2);
// grid: who starts where, front first. 0 is you, 1 to 3 the others.
function lineUp(grid=[0,1,2,3]){kart=newKart(grid.indexOf(0));Object.assign(kart,{you:true,id:0,name:'You',paint:'#ffb02e'});karts=[kart];RIVALS.forEach((w,i)=>karts.push(Object.assign(newKart(grid.indexOf(i+1)),{who:w,id:i+1,name:w.name,paint:w.paint})));camH=kart.h;camX=kart.x;camY=kart.y}
function useTrack(id){track=id;T=buildTrack(TRACKS[id]);measure();buildHall()}
// Skid marks stay down from one race to the next.
function fresh(){lineUp(meet.grid);LAPS=ROUNDS[meet.round].laps;$('round').textContent=ROUNDS[meet.round].name;lap={n:1,time:0};best=null;smoke=[];race=0;$('best').textContent='–';$('posBox').style.display=$('order').style.display='';lights=2.4;mode='lights';orderAt=0}
const ranking=()=>[...karts].sort((a,b)=>(a.done||1e9)-(b.done||1e9)||b.fine-a.fine);
let orderAt=0;function drawOrder(){let list=ranking();$('pos').textContent=list.indexOf(kart)+1;$('order').innerHTML=list.map(k=>`<li class="${k.you?'me':''}"><i style="background:${k.paint}"></i>${k.name}</li>`).join('')}
function flash(text,good){let e=$('flash');e.textContent=text;e.className='on'+(good?' best':'');clearTimeout(flash.t);flash.t=setTimeout(()=>e.className='',1700)}
function tick(dt){if(mode==='lights'){lights-=dt;if(lights<=0){mode='drive';beep(880,.35)}return}
  let F=FEEL[on.feel],was=kart.fine;race+=dt;for(let k of karts){let x=k.x,y=k.y;step(k,k.you?stick:robot(k,F,k.who,karts,race),F,dt);k.px=x;k.py=y}
  for(let i=0;i<karts.length;i++)for(let j=i+1;j<karts.length;j++){let v=bump(karts[i],karts[j]);if(v>.8&&i===0)thump(v)}
  lap.time+=dt;for(let k of karts){marksFrom(k);if(!k.done&&k.fine>=LAPS*T.L)k.done=race}
  let goal=lap.n*T.L;if(kart.fine>=goal){let part=clamp((goal-was)/Math.max(1e-6,kart.fine-was),0,1),t=lap.time-dt*(1-part);let good=best===null||t<best;if(good)best=t;$('best').textContent=show(best);if(good)game.onBest(on.track+' '+on.feel,+t.toFixed(3));
    if(kart.done)return finish();flash(lap.n===LAPS-1?'Last lap':t.toFixed(2)+(good&&lap.n>1?'  Best lap':''),good&&lap.n>1);if(good&&lap.n>1)beep(990,.18);lap={n:lap.n+1,time:dt*(1-part)}}
  if(kart.hit>1.2)thump(kart.hit)}
function marksFrom(k){if(k.slip<.75)return;let fx=Math.sin(k.h),fy=-Math.cos(k.h);hg.strokeStyle=`rgba(5,6,8,${clamp((k.slip-.4)*.3,.12,.6)})`;hg.lineWidth=.26;for(let s of[-.62,.62]){let ox=-fy*s-fx*.6,oy=fx*s-fy*.6;hg.beginPath();hg.moveTo(k.px+ox,k.py+oy);hg.lineTo(k.x+ox,k.y+oy);hg.stroke()}if(!still&&k.slip>1.3&&Math.random()<.14)smoke.push([k.x-fx*.8,k.y-fy*.8,.55])}
// You're home: the others drive out their race at once, so every time on the sheet is a real one.
function finish(){let F=FEEL[on.feel],t=race,others=karts.slice(1);while(others.some(k=>!k.done)&&t<race+90){t+=1/120;for(let k of others){step(k,robot(k,F,k.who,others,t),F,1/120);if(!k.done&&k.fine>=LAPS*T.L)k.done=t}for(let i=0;i<others.length;i++)for(let j=i+1;j<others.length;j++)bump(others[i],others[j])}
  let list=ranking(),place=list.indexOf(kart),R=ROUNDS[meet.round],final=meet.round===2;list.forEach((k,i)=>{meet.points[k.id]=(meet.points[k.id]||0)+(final?0:4-i);meet.time[k.id]=(meet.time[k.id]||0)+(k.done||999)});
  if(meet.round===0)meet.grid=[...meet.grid].reverse();else if(!final)meet.grid=[0,1,2,3].sort((a,b)=>meet.points[b]-meet.points[a]||meet.time[a]-meet.time[b]);
  mode='menu';rest();hum(true);beep(place===0?990:660,.4);$('result').innerHTML=list.map((k,i)=>`<li class="${k.you?'me':''}"><b>${i+1}</b><i style="background:${k.paint}"></i>${k.name}<span>${!k.done?'Still out':i?'+'+(k.done-list[0].done).toFixed(2):k.done.toFixed(2)}</span>${final?'':`<small>${meet.points[k.id]} ${meet.points[k.id]===1?'pt':'pts'}</small>`}</li>`).join('');drawOrder();paint();
  let spot=['the front','second','third','the back'][meet.grid.indexOf(0)],lapNote=`Best lap ${show(best)}.`;
  if(final){let note=game.onFinal({track:on.track,feel:on.feel,won:place===0,beaten:list.slice(place+1).map(k=>k.who.id)});card('end',place===0?'You won the final':PLACES[place]+' in the final',`${lapNote} ${note||''}`,'Drive home')}else card('between',`${R.name}: ${PLACES[place].toLowerCase()}`,`${lapNote} You start ${meet.round===0?'heat 2':'the final'} from ${spot}.`,meet.round===0?'Heat 2, 3 laps':'Final, 5 laps')}
function paint(){if(!hall.width)return;let turn=cam==='turn',s=turn?clamp(Math.min(W/19,H/21),14,34):Math.min(W/(box.x1-box.x0-7),(H-54)/(box.y1-box.y0-7));g.setTransform(1,0,0,1,0,0);g.fillStyle='#0b0d11';g.fillRect(0,0,cv.width,cv.height);
  if(turn){g.setTransform(D*s,0,0,D*s,D*W/2,D*H*.68);g.rotate(-camH);g.translate(-camX,-camY)}else g.setTransform(D*s,0,0,D*s,D*(W/2-s*(box.x0+box.x1)/2),D*((H+50)/2-s*(box.y0+box.y1)/2));
  g.drawImage(hall,box.x0,box.y0,box.x1-box.x0,box.y1-box.y0);
  for(let p of smoke){g.fillStyle=`rgba(225,228,232,${p[2]*.35})`;g.beginPath();g.arc(p[0],p[1],.9-p[2],0,7);g.fill()}
  for(let k of [...karts].reverse()){g.save();g.translate(k.x,k.y);g.rotate(k.h);if(!turn)g.scale(1.25,1.25);drawKart(g,k.paint||'#ffb02e',k.st);g.restore()}
  mapCv.style.display=turn?'':'none';if(turn){let m=mapCv.getContext('2d'),k=84/Math.max(box.x1-box.x0-10,box.y1-box.y0-10);m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,mapCv.width,mapCv.height);m.setTransform(D*k,0,0,D*k,D*(46-k*(box.x0+box.x1)/2),D*(46-k*(box.y0+box.y1)/2));line(m);m.lineJoin='round';m.strokeStyle='#0b0d11cc';m.lineWidth=5.6;m.stroke();m.strokeStyle='#e4e8ec';m.lineWidth=2.4;m.stroke();m.strokeStyle='#0b0d11';m.lineWidth=1;for(let k of [...karts].reverse()){m.fillStyle=k.paint||'#ffb02e';m.beginPath();m.arc(k.x,k.y,k.you?3:2.4,0,7);m.fill();m.stroke()}}
  $('now').textContent=race.toFixed(2);$('lap').textContent=Math.min(LAPS,lap.n)+'/'+LAPS;if(frames>orderAt){orderAt=frames+12;drawOrder()}let L=$('lamps');L.hidden=!(mode==='lights'||mode==='drive'&&race<.8);L.className=mode==='drive'?'go':'';L.querySelectorAll('i').forEach((e,i)=>e.classList.toggle('on',mode==='lights'&&lights<2.1-i*.7))}
function frame(ts){if(!alive)return;let dt=Math.min(.1,(ts-then)/1000||0);then=ts;frames++;readKeys(dt);if(mode==='drive'||mode==='lights'){owed+=dt;while(owed>=1/120&&mode!=='menu'){tick(1/120);owed-=1/120}if(mode==='menu')owed=0;
    camH=wrap(camH+wrap(kart.h-camH)*(1-Math.exp(-4.5*dt)));let q=1-Math.exp(-16*dt);camX+=(kart.x-camX)*q;camY+=(kart.y-camY)*q;for(let p of smoke)p[2]-=dt*.9;smoke=smoke.filter(p=>p[2]>0);hum();paint()}
  requestAnimationFrame(frame)}

// ---------- Controls: a D lying flat. Up is throttle, round the curve is steering ----------
let stick={x:0,y:0},touch=null,keys={},soft={x:0,y:0};const padEl=$('pad'),knob=$('knob');
function setStick(x,y){y=Math.max(0,y);let m=Math.hypot(x,y);if(m>1){x/=m;y/=m}stick={x,y};knob.setAttribute('transform',`translate(${(x*70).toFixed(1)} ${(-y*70).toFixed(1)})`)}
function fromPointer(e){let r=padEl.getBoundingClientRect(),R=r.width/2;setStick((e.clientX-r.left-R)/(R*.7),(r.top+R-e.clientY)/(R*.7))}
padEl.addEventListener('pointerdown',e=>{e.preventDefault();touch=e.pointerId;try{padEl.setPointerCapture(touch)}catch{}fromPointer(e)});
padEl.addEventListener('pointermove',e=>{if(e.pointerId===touch||(touch===null&&e.pointerType==='mouse'))fromPointer(e)});
const letGo=e=>{if(touch!==null&&e.pointerId!==touch)return;touch=null;setStick(0,0)};padEl.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'&&e.pointerId===touch){touch=null;return}letGo(e)});padEl.addEventListener('pointercancel',letGo);padEl.addEventListener('pointerleave',letGo);
const KEYS={ArrowUp:'u',KeyW:'u',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
addEventListener('keydown',e=>{if(e.code==='Escape'){if(mode!=='menu')pause();else if(at==='pause')go();else if(at==='start')close();return}let k=KEYS[e.code];if(k&&mode!=='menu'){keys[k]=true;e.preventDefault()}},{signal});
addEventListener('keyup',e=>{let k=KEYS[e.code];if(k)keys[k]=false},{signal});addEventListener('blur',()=>{keys={}},{signal});
// Keys are only on or off, so the stick is eased toward them: a tap is a nudge.
function readKeys(dt){let on=keys.u||keys.l||keys.r;if(!on&&!readKeys.was)return;let x=(keys.r?1:0)-(keys.l?1:0),y=keys.u?1:0;if(x&&y){x*=.82;y=.57}let q=Math.min(1,(on?7:14)*dt);soft.x+=(x-soft.x)*q;soft.y+=(y-soft.y)*q;readKeys.was=on||Math.hypot(soft.x,soft.y)>.02;if(!readKeys.was)soft={x:0,y:0};setStick(soft.x,soft.y)}

// ---------- Sound, made on the spot ----------
// It goes through the game's mixer, so the Sound settings apply here too.
let au=null;async function wake(){if(!sound||au)return;let c=await gameAudio.context();if(!c||!alive||au)return;try{let out=c.createGain(),lp=c.createBiquadFilter(),a=c.createOscillator(),b=c.createOscillator(),eng=c.createGain(),n=c.createBufferSource(),buf=c.createBuffer(1,c.sampleRate,c.sampleRate),d=buf.getChannelData(0),bp=c.createBiquadFilter(),sq=c.createGain();for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;out.gain.value=.6;out.connect(gameAudio.bus('engine')||c.destination);a.type='sawtooth';b.type='square';b.detune.value=-1190;lp.type='lowpass';eng.gain.value=0;a.connect(lp);b.connect(lp);lp.connect(eng);eng.connect(out);n.buffer=buf;n.loop=true;bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=5;sq.gain.value=0;n.connect(bp);bp.connect(sq);sq.connect(out);a.start();b.start();n.start();au={c,out,a,b,n,lp,eng,sq}}catch{au=null}}
function hum(quiet=false){if(!au)return;let t=au.c.currentTime,v=kart.speed/KART.top,f=62+v*120+stick.y*14;au.a.frequency.setTargetAtTime(f,t,.05);au.b.frequency.setTargetAtTime(f,t,.05);au.lp.frequency.setTargetAtTime(380+stick.y*700+v*500,t,.06);au.eng.gain.setTargetAtTime(quiet||!sound?0:.07+stick.y*.06,t,.05);au.sq.gain.setTargetAtTime(quiet||!sound?0:clamp((kart.slip-.7)*.07,0,.13),t,.04)}
function beep(f,l){if(!au||!sound)return;let o=au.c.createOscillator(),q=au.c.createGain(),t=au.c.currentTime;o.frequency.value=f;q.gain.setValueAtTime(.14,t);q.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(q);q.connect(gameAudio.bus('effects')||au.c.destination);o.start();o.stop(t+l)}
function thump(v){let t=performance.now();if(t-(thump.at||0)<160)return;thump.at=t;if(!au||!sound)return;let o=au.c.createOscillator(),q=au.c.createGain(),n=au.c.currentTime;o.frequency.setValueAtTime(120,n);o.frequency.exponentialRampToValueAtTime(40,n+.15);q.gain.setValueAtTime(clamp(v*.08,.1,.5),n);q.gain.exponentialRampToValueAtTime(.001,n+.18);o.connect(q);q.connect(gameAudio.bus('effects')||au.c.destination);o.start();o.stop(n+.2)}

// ---------- Menu ----------
let at='start',back='drive';
function card(where,title,tip,go){at=where;$('card').dataset.at=where;$('title').textContent=title;$('tip').textContent=tip;$('tip').hidden=!tip;$('go').textContent=go;$('again').hidden=where==='end';$('times').hidden=!game.board||where!=='start'&&where!=='end';$('again').textContent=where==='start'?'Not today':'Leave';$('result').hidden=where!=='between'&&where!=='end';$('menu').hidden=false;if(frames)$('go').focus({preventScroll:true})}
function home(){mode='menu';meet=null;on={feel,track};rest();hum(true);lineUp();race=0;lap={n:1,time:0};best=null;$('posBox').style.display=$('order').style.display='none';card('start','Take a Sickie','Push up to go. Slide round the curve to steer. Let go to slow down.',`Go karting, ${game.fee}`);showPicks();paint()}
// The fee is paid, and the day used, the first time the lights are asked for. pay() says no if it can't be.
function go(){then=performance.now();if(at==='end')return close();if(at==='start'){if(!game.pay())return close();picked.feel=feel;picked.track=track;on={feel,track};meet={round:0,grid:[0,1,2,3].sort(()=>Math.random()-.5),points:{},time:{}}}
  wake();$('menu').hidden=true;if(at==='pause'){mode=back;return}if(at==='between')meet.round++;fresh()}
function close(){if(!alive)return;alive=false;stop.abort();ro.disconnect();clearTimeout(flash.t);if(au)for(let x of[au.a,au.b,au.n])try{x.stop()}catch{}au=null;hall.width=hall.height=cv.width=cv.height=0;for(let x of hidden)x.inert=false;root.remove();document.documentElement.classList.remove('kartOpen');running=false;game.onClose()}
function pause(){if(mode==='menu')return;back=mode;mode='menu';rest();hum(true);card('pause','Paused',best?`Best lap ${show(best)}`:'','Carry on')}
function rest(){keys={};soft={x:0,y:0};touch=null;setStick(0,0)}
$('track').insertAdjacentHTML('beforeend',Object.entries(TRACKS).map(([id,d])=>{let t=buildTrack(d).s.filter((_,i)=>i%6===0),xs=t.map(p=>p.x),ys=t.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);return `<button type="button" data-v="${id}"><svg viewBox="${x-3} ${y-3} ${Math.max(...xs)-x+6} ${Math.max(...ys)-y+6}" aria-hidden="true"><path d="M${t.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join('L')}Z"/></svg><span>${d.name}</span></button>`}).join(''));
function showPicks(){for(let [id,v] of[['track',track],['feel',feel]])$(id).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));$('track').querySelectorAll('button').forEach(b=>b.querySelector('span').textContent=TRACKS[b.dataset.v].name+(game.wins[b.dataset.v+' '+feel]?' · won':''));let b=game.bests[track+' '+feel];$('tyreNote').textContent=(feel==='grip'?'Tyres: faster, sticks':'Tyres: slower, slides')+(b?`. Your best ${b.toFixed(2)}`:'');$('sound').textContent=sound?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',sound)}
const pick=(id,set)=>$(id).onclick=e=>{let b=e.target.closest('button');if(b){set(b.dataset.v);on={feel,track};lineUp();showPicks();paint()}};
pick('track',v=>{if(v!==track)useTrack(v)});pick('feel',v=>feel=v);
$('go').onclick=go;$('times').onclick=()=>game.board(track,feel);$('again').onclick=close;$('pause').onclick=pause;$('sound').onclick=()=>{gameAudio.toggleMute();sound=gameAudio.soundOn();showPicks();if(sound)wake()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()},{signal});
useTrack(track);home();const ro=new ResizeObserver(size);ro.observe(view);size();requestAnimationFrame(frame);
play={state:()=>({mode,at,meet,track,feel,kart,karts,lap,race,best,frames}),stick:setStick,close};
return true}
return {open,running:()=>running,play:()=>play,TRACKS,FEEL,RIVALS,KART,limit,use:id=>T=buildTrack(TRACKS[id]),step,newKart,robot,bump}})();
