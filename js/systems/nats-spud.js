// Down Under Nationals: Spear a Spud. You drive, Davo hangs out the window, and only the ones in the drum count.
// NatsSpud.open(game) lays it over the page. It never reads or changes the save: js/systems/nats.js says which car, and is told how it went.
// game: car (from natsSpec), begin() once the player commits, result(outcome) returning {title,note} for the sheet, and onClose(). Classic script: loads after nats-kit.js.
const NatsSpud=(()=>{
// ---------- Cars ----------
// The car, from natsSpec. fwd, awd: which wheels push. push: how hard it could go with endless grip, m/s2. grip: tyres on grass, m/s2. swing: resistance to turning, higher is lazier. nose: share of weight on the front.
const FIELD={x:25,z:18,drum:[0,0],near:4.2,time:60,spuds:22,rocks:6,hold:6},TOP=13,REACH={side:-1.95,ahead:.1,r:.85,need:.115};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// ---------- The run. No drawing or sound in here, so it can be tested on its own ----------
function newRun(car,rnd=Math.random){let k={car,x:-3,z:5.5,h:0,vf:0,vr:0,yaw:0,steer:0,rpm:950,cut:0,gas:0,brk:0,spin:false,push:0,slide:0,time:FIELD.time,spear:0,bucket:0,busy:0,bent:0,tip:0,shake:0,hitAt:99,stab:0,roll:0,pitch:0,things:[],events:[],missed:0,rocks:0,dropped:0,over:false,rnd};for(let i=0;i<FIELD.spuds+FIELD.rocks;i++)k.things.push(place(k,i<FIELD.spuds?'spud':'rock'));return k}
function place(k,kind){for(let n=0;n<200;n++){let x=(k.rnd()*2-1)*(FIELD.x-3.6),z=(k.rnd()*2-1)*(FIELD.z-3.6);if(Math.hypot(x,z)<7||Math.hypot(x-k.x,z-k.z)<6||k.things.some(t=>Math.hypot(t.x-x,t.z-z)<2.9))continue;return {kind,x,z,a:k.rnd()*TAU,s:.85+k.rnd()*.35,in:0,seen:false}}return {kind,x:12,z:9,a:0,s:1,in:0}}
// Grip builds with slip, then gives way slowly, as grass does.
const hold=a=>{let q=a/.16;return q/Math.sqrt(1+q*q)*(1-.14*clamp((Math.abs(a)-.25)/.6))};
function step(k,stick,dt){let c=k.car,say=(t,v)=>k.events.push({t,v});k.time=Math.max(0,k.time-dt);let held=Math.hypot(stick.x,stick.y)>.14,want=held?TOP*Math.max(.16,Math.pow(clamp(stick.y),.85)):0;
  // The pad asks for a speed. Asking for a lot at once is what gets the tyres spinning.
  let gas=clamp((want-k.vf)*.34),brake=clamp((k.vf-want-.4)*.5);k.gas+=(gas-k.gas)*Math.min(1,9*dt);k.brk=brake;k.steer+=((held?stick.x:0)-k.steer)*Math.min(1,11*dt);
  let G=c.grip,F=G*c.nose,R=G*(1-c.nose)+.25*k.gas,front=!!c.fwd,ask=k.gas*c.push*(k.vf>10?10/k.vf:1),cap=c.awd?(F+R)*.85:front?F:R;
  if(!k.spin&&ask>cap*1.02)k.spin=true;if(k.spin&&ask<cap*.82)k.spin=false;let drive=k.spin?cap*.84:Math.min(ask,cap),side=k.spin?(front?.5:.3):Math.sqrt(Math.max(.1,1-(drive/cap)**2*.8));
  // Front drive uses up its front grip and pushes wide. Rear drive uses up its rear grip and the tail comes round.
  let half=Math.sqrt(side),capF=F*(c.awd?half:front?side:1)*(1-.45*brake),capR=R*(c.awd?half:front?1:side)*(1-.3*brake),L=c.len*.56,a=L*(1-c.nose),b=L*c.nose,v=Math.max(.01,Math.abs(k.vf)),drift=Math.atan2(k.vr-b*k.yaw,v+.7);
  let lock=k.steer*c.lock*(1-.35*clamp(v/TOP))+clamp(drift*.55,-.4,.4)*clamp(v/3),sf=Math.atan2(k.vr+a*k.yaw,v+.35)-lock,fy=-hold(sf)*capF,ry=-hold(drift)*capR;k.lock=lock;k.wide=Math.abs(sf);k.slide=Math.abs(drift);
  let wasF=k.vf,stop=brake*3.6+(k.vf>0?.45+.012*k.vf*k.vf:0),ax=drive+fy*-Math.sin(lock);k.vf+=(ax+k.yaw*k.vr)*dt;k.vf=k.vf>0?Math.max(0,k.vf-stop*dt):Math.min(0,k.vf+2.5*dt);k.vr+=(fy*Math.cos(lock)+ry-k.yaw*wasF)*dt;k.yaw+=(fy*a*Math.cos(lock)-ry*b)/c.swing*dt;
  // Walking pace: tyres just roll where they point.
  let slow=clamp(1-v/1.6);k.vr*=1-slow*Math.min(1,9*dt);k.yaw+=(k.vf*Math.tan(lock)/L-k.yaw)*slow*Math.min(1,9*dt);k.h=wrap(k.h+k.yaw*dt);
  let fx=Math.cos(k.h),fz=Math.sin(k.h);k.x+=(fx*k.vf-fz*k.vr)*dt;k.z+=(fz*k.vf+fx*k.vr)*dt;k.a=(k.vf-wasF)/dt;k.lat=k.yaw*k.vf;k.hitAt+=dt;
  // Hay bales all round.
  let vx=fx*k.vf-fz*k.vr,vz=fz*k.vf+fx*k.vr,bump=0,bx=FIELD.x-1.5-.5*Math.abs(fx)*c.len*.55,bz=FIELD.z-1.5-.5*Math.abs(fz)*c.len*.55,nx=0,nz=0;if(Math.abs(k.x)>bx){nx=Math.sign(k.x);k.x=nx*bx}if(Math.abs(k.z)>bz){nz=Math.sign(k.z);k.z=nz*bz}
  if(nx||nz){let out=vx*nx+vz*nz;if(out>0){bump=out;vx-=nx*out*1.25;vz-=nz*out*1.25;k.vf=(vx*fx+vz*fz)*.8;k.vr=(-vx*fz+vz*fx)*.8}let facing=fx*nx+fz*nz;if(facing>-.1){k.h=wrap(k.h+wrap(Math.atan2(nz?-nz*.35:(Math.sign(fz)||1),nx?-nx*.35:(Math.sign(fx)||1))-k.h)*Math.min(1,3.2*dt))}}
  let dd=Math.hypot(k.x-FIELD.drum[0],k.z-FIELD.drum[1]);if(dd<1.9){let ux=(k.x-FIELD.drum[0])/dd,uz=(k.z-FIELD.drum[1])/dd,inn=-(vx*ux+vz*uz);k.x+=ux*(1.9-dd);k.z+=uz*(1.9-dd);if(inn>0){bump=Math.max(bump,inn);vx+=ux*inn*1.3;vz+=uz*inn*1.3;k.vf=vx*fx+vz*fz;k.vr=-vx*fz+vz*fx;k.clang=true}}
  if(bump>1.6&&k.hitAt>.7){k.hitAt=0;say(k.clang?'drum':'bale',bump);if(k.spear&&bump>2.4)drop(k)}k.clang=false;
  k.rpm+=((k.spin?2600+k.gas*4200:1100+Math.abs(k.vf)/TOP*(c.limit*.62)+k.gas*900)-k.rpm)*Math.min(1,9*dt);k.cut-=dt;if(k.rpm>c.limit){k.rpm-=400;k.cut=.07}k.freeA=(k.freeA||0)+k.vf*3*dt;k.spinA=(k.spinA||0)+(k.spin?k.rpm/90:k.vf*3)*dt;k.pitch+=(clamp(k.a*.008,-.04,.04)-k.pitch)*Math.min(1,8*dt);
  davo(k,dt,say);if(k.time<=0&&!k.over){k.over=true;say('end')}}
function drop(k){k.spear--;k.dropped++;k.shake=0;let fx=Math.cos(k.h),fz=Math.sin(k.h),x=clamp(k.x+fz*2.2-fx*2,-FIELD.x+2.5,FIELD.x-2.5),z=clamp(k.z-fx*2.2-fz*2,-FIELD.z+2.5,FIELD.z-2.5);k.things.push({kind:'spud',x,z,a:k.rnd()*TAU,s:1,in:0,wait:1});k.events.push({t:'drop'})}
function reachPoint(k){let fx=Math.cos(k.h),fz=Math.sin(k.h);return [k.x+fx*REACH.ahead-fz*REACH.side,k.z+fz*REACH.ahead+fx*REACH.side]}
function davo(k,dt,say){let speed=Math.hypot(k.vf,k.vr);k.busy-=dt;k.stab=Math.max(0,k.stab-dt*4);k.bent=Math.max(0,k.bent-dt);
  // Rough driving shakes them loose, and a full spear is harder to keep hold of.
  if(k.spear){let rough=Math.max(0,speed-8.6)*.12+Math.max(0,Math.abs(k.lat)-3.6)*.2+k.slide*.25*(speed>3);k.shake=Math.max(0,k.shake+(rough*(.3+.14*k.spear)-.24)*dt);if(k.shake>1)drop(k)}else k.shake=0;
  let d=Math.hypot(k.x-FIELD.drum[0],k.z-FIELD.drum[1]);k.home=d<FIELD.near;if(k.home&&speed<3.4&&k.spear){k.tip+=dt;if(k.tip>.24){k.tip=0;k.spear--;k.bucket++;say('tip');if(!k.spear)say('empty')}}
  let [px,pz]=reachPoint(k);for(let t of k.things){if(t.wait>0){t.wait-=dt;continue}let q=Math.hypot(t.x-px,t.z-pz),inside=q<REACH.r;if(inside){t.in+=dt;if(t.in>=REACH.need&&k.busy<=0&&!k.bent&&!t.gone){if(t.kind==='spud'){if(k.spear>=FIELD.hold){if(!t.told){t.told=true;say('full')}continue}t.gone=true;k.spear++;k.busy=.3;k.stab=1;say('got',k.spear)}else{t.gone=true;k.rocks++;k.bent=2.6;k.stab=1;say('rock')}}}else{if(t.in>0&&!t.gone&&t.kind==='spud'&&k.spear<FIELD.hold&&!k.bent){k.missed++;k.stab=1;say('miss')}t.in=0}}
  let n=k.things.length;k.things=k.things.filter(t=>!t.gone);for(let i=k.things.length;i<n;i++)k.things.push(place(k,k.things.filter(t=>t.kind==='rock').length<FIELD.rocks?'rock':'spud'))}
const LABEL='Spear a Spud',CAM={x:0,y:11.5,z:9.2,p:.86};
const CSS=`#hud #clock{line-height:1.7}#clock{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;min-width:54px;text-align:center;line-height:1.5}
#clock.low{color:#ff8a80}#hud .n{flex:1;text-align:center;font-size:13px;line-height:1.1;padding:6px 2px}#hud .n b{display:block;font-size:20px;font-variant-numeric:tabular-nums}
#deck{flex:none;display:grid;place-items:center;padding:8px 10px 12px;background:linear-gradient(#1b1f26,#0e1116);border-top:3px solid #07080a}
#pad{touch-action:none;width:min(400px,100%,calc(34dvh*1.88));border-radius:18px;cursor:pointer}#pad svg{display:block;width:100%;pointer-events:none}
@media (min-aspect-ratio:1/1){#pad{width:min(400px,calc(32dvh*1.88))}}`;
const MARKUP=`<div id="app">
<div id="view"><canvas id="scene" aria-label="Grass paddock seen from above and behind the car"></canvas>
<div id="hud"><div id="clock">0.0</div><div class="n"><span>Spear</span><b id="onSpear">0</b></div><div class="n"><span>Drum</span><b id="inDrum">0</b></div><div class="n"><span>km/h</span><b id="speed">0</b></div><button id="mute" type="button" aria-pressed="true">Sound on</button></div>
<div id="call" role="status"></div>
</div>
<div id="deck"><div id="pad" role="application" aria-label="Driving pad. Up to go, left and right to steer. Arrow keys also work."><svg viewBox="-100 -100 200 106" aria-hidden="true"><path d="M-98 0A98 98 0 0 1 98 0Q98 5 92 5H-92Q-98 5 -98 0Z" fill="#1d2129" stroke="#4a5361" stroke-width="2"/><path d="M-70 0A70 70 0 0 1 70 0" fill="none" stroke="#2f3641" stroke-width="2"/><path d="M0 -84L8 -72H-8ZM-86 -8L-74 -16V0ZM86 -8L74 -16V0Z" fill="#7b8593"/><g id="knob"><circle r="25" fill="#0b0d11" opacity=".5" cy="3"/><circle r="24" fill="#ffb02e"/><circle r="24" fill="none" stroke="#ffe0a3" stroke-width="1.5"/><circle r="13" fill="#e2951a"/></g></svg></div></div>
<div id="menu"><section id="card" aria-labelledby="title"><h1 id="title"></h1><p id="tip"></p><div id="ride"></div><div id="sheet" hidden></div><button id="go" type="button"></button><button id="back" type="button">Not yet</button></section></div></div>`;
function open(game){const page=NatsKit.mount(LABEL,CSS,MARKUP);if(!page)return false;const $=page.$,addEventListener=page.on,requestAnimationFrame=page.frame,view=$('view'),cv=$('scene'),kit=NatsKit.scene(cv,CAM),{g,cam,still,proj,poly,drawCar}=kit,{puff,folk}=NatsKit.sprites(),mix=NatsKit.mix;let W=1,H=1;
let on=gameAudio.soundOn(),au=null;async function wake(){if(!au)au=await NatsKit.voice(page,on)}const burst=(...a)=>NatsKit.burst(au,...a),whoop=()=>NatsKit.whoop(au),beep=(...a)=>NatsKit.beep(au,...a);$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);$('mute').onclick=()=>{on=!on;$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);if(au)au.vol.gain.value=on?.8:0};
// ---------- The paddock. Everything is turned to face the way the car is going, then drawn from above and behind ----------
let eye={x:0,z:0,h:0};const T=(x,z)=>{let dx=x-eye.x,dz=z-eye.z,c=Math.cos(eye.h),s=Math.sin(eye.h);return [-dx*s+dz*c,-(dx*c+dz*s)]},P=(x,y,z)=>{let q=T(x,z);return proj(q[0],y,q[1])};
// Ground shapes are cut off just in front of the lens so nothing folds back on itself.
function land(pts,fill){let q=pts.map(p=>T(p[0],p[1])),lim=cam.z-1.2,o=[];for(let i=0;i<q.length;i++){let a=q[i],b=q[(i+1)%q.length],ia=a[1]<lim,ib=b[1]<lim;if(ia)o.push(a);if(ia!==ib){let t=(lim-a[1])/(b[1]-a[1]);o.push([a[0]+(b[0]-a[0])*t,lim])}}if(o.length>2)poly(o.map(p=>proj(p[0],0,p[1])),fill)}

const spudArt=[0,1].map(r=>{let c=document.createElement('canvas');c.width=64;c.height=52;let q=c.getContext('2d'),l=q.createRadialGradient(26,18,3,32,26,30);l.addColorStop(0,r?'#b9b6ae':'#efcf8c');l.addColorStop(1,r?'#6e6b66':'#a87a35');q.fillStyle=l;q.beginPath();if(r){q.moveTo(6,34);q.lineTo(14,12);q.lineTo(34,6);q.lineTo(54,16);q.lineTo(59,36);q.lineTo(40,47);q.lineTo(16,46);q.closePath()}else q.ellipse(32,27,27,19,-.2,0,7);q.fill();q.fillStyle=r?'#5b585455':'#7d592599';for(let p of r?[[24,30],[42,20]]:[[20,22],[36,33],[45,20],[27,37]]){q.beginPath();q.ellipse(p[0],p[1],3,2,0,0,7);q.fill()}return c});
const tufts=[],bales=[],crowd=[];for(let i=0;i<520;i++)tufts.push([(Math.random()*2-1)*FIELD.x,(Math.random()*2-1)*FIELD.z,.12+Math.random()*.2,Math.random()>.5]);
for(let x=-FIELD.x+1;x<FIELD.x;x+=2.1)for(let s of[-1,1])bales.push([x,s*(FIELD.z-.2),0]);for(let z=-FIELD.z+1.6;z<FIELD.z-1;z+=2.1)for(let s of[-1,1])bales.push([s*(FIELD.x-.2),z,1]);
for(let r=0;r<4;r++)for(let i=0;i<4;i++){let A=FIELD.x+1.6+r*1.1,B=FIELD.z+1.6+r*1.1,len=i%2?B:A;for(let u=-len;u<len;u+=.95)if(Math.random()<.9){let j=u+Math.random()*.3,p=[[j,-B],[A,j],[j,B],[-A,j]][i];crowd.push({x:p[0],z:p[1],y:r*.42,n:Math.floor(Math.random()*16),ph:Math.random()*TAU,sp:.8+Math.random()*.6,keen:Math.random()})}}
const SPEC=game.car;let run=newRun(SPEC),mode='menu',bits=[],ruts=[],last=null,then=0,owed=0,shown=0,love=.2,jolt=0,wait=0;
function box(x,z,turn,w,h,d,top,front,sideCol){let c=Math.cos(turn),s=Math.sin(turn),p=(a,y,b)=>P(x+a*c-b*s,y,z+a*s+b*c),f=[[-w,-d],[w,-d],[w,d],[-w,d]];for(let i=0;i<4;i++){let a=f[i],b=f[(i+1)%4],q=[p(a[0],0,a[1]),p(b[0],0,b[1]),p(b[0],h,b[1]),p(a[0],h,a[1])];if((q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0])<0)poly(q,i%2?sideCol:front)}poly(f.map(v=>p(v[0],h,v[1])),top)}
function drum(){let [x,z]=FIELD.drum,ring=(y,r)=>{let o=[];for(let i=0;i<20;i++)o.push(P(x+Math.cos(i/20*TAU)*r,y,z+Math.sin(i/20*TAU)*r));return o},low=ring(0,.62),high=ring(1.15,.62),l=Math.min(...low.map(p=>p[0])),r=Math.max(...low.map(p=>p[0])),ly=low.reduce((a,p)=>a+p[1],0)/20,hl=Math.min(...high.map(p=>p[0])),hr=Math.max(...high.map(p=>p[0])),hy=high.reduce((a,p)=>a+p[1],0)/20;poly(ring(0,.85),'#0004');poly(low,'#1f5f94');poly([[l,ly],[r,ly],[hr,hy],[hl,hy]],'#2f7fc4');poly([[l+(hl-l)*.5,(ly+hy)/2-3],[r+(hr-r)*.5,(ly+hy)/2-3],[r+(hr-r)*.5,(ly+hy)/2+3],[l+(hl-l)*.5,(ly+hy)/2+3]],'#f3f1ea');poly(high,'#7ab3e0');poly(ring(1.15,.52),'#14202b');
  let n=Math.min(run.bucket,14);for(let i=0;i<n;i++){let a=i*2.4,q=P(x+Math.cos(a)*.09*Math.sqrt(i)*1.1,.8+i*.035,z+Math.sin(a)*.09*Math.sqrt(i)*1.1),s=q[2]*.27;g.drawImage(spudArt[0],q[0]-s/2,q[1]-s*.4,s,s*.8)}}
function davoArt(){let k=run,fx=Math.cos(k.h),fz=Math.sin(k.h),at=(f,s,y)=>P(k.x-.18*k.car.len*0+fx*f-fz*s,y,k.z+fz*f+fx*s),j=Math.sin(k.stab*Math.PI),bob=still?0:Math.sin(shown*19)*.03*clamp(k.vf/5),hand=at(.12,-1.32,1.12-j*.28+bob),tipY=.62-j*.6,tip=at(REACH.ahead,REACH.side-.05,Math.max(.03,tipY+bob)),butt=at(.16,-1.05,1.72-j*.35),chest=at(-.05,-.86,1.16),head=at(.02,-1.1,1.5+bob),u=head[2];
  g.lineCap='round';poly([at(-.25,-.72,.95),chest],null,'#2b3550',u*.5);poly([chest,hand],null,'#d9a27c',u*.15);poly([butt,tip],null,'#7a5a34',Math.max(2.5,u*.075));if(k.bent>0){let e=at(REACH.ahead+.3,REACH.side-.4,.5);poly([tip,e],null,'#aab2ba',Math.max(2,u*.05))}
  for(let i=0;i<k.spear;i++){let t=.94-i*.12,x=butt[0]+(tip[0]-butt[0])*t,y=butt[1]+(tip[1]-butt[1])*t,s=u*.3;g.drawImage(spudArt[0],x-s/2,y-s*.4,s,s*.8)}
  g.fillStyle='#d9a27c';g.beginPath();g.arc(hand[0],hand[1],u*.09,0,7);g.arc(head[0],head[1],u*.17,0,7);g.fill();g.fillStyle='#d8433a';g.beginPath();g.arc(head[0],head[1]-u*.04,u*.18,Math.PI,TAU);g.fill();let peak=at(.36,-1.14,1.53+bob);poly([head,peak],null,'#b5322b',u*.1);g.lineCap='butt'}
function paint(){cam.s=Math.sin(cam.p);cam.c=Math.cos(cam.p);let D=cv.width/W,q=still?0:jolt*6,sx=(Math.random()-.5)*q,sy=(Math.random()-.5)*q;g.setTransform(D,0,0,D,sx*D,sy*D);g.fillStyle='#8a8156';g.fillRect(-9,-9,W+18,H+18);
  let X=FIELD.x,Z=FIELD.z;land([[-X,-Z],[X,-Z],[X,Z],[-X,Z]],'#6f8f3e');for(let x=-X;x<X;x+=6.25)land([[x,-Z],[x+3.125,-Z],[x+3.125,Z],[x,Z]],'#7a9a46');
  let ring=(r,c)=>{let o=[];for(let i=0;i<30;i++)o.push([FIELD.drum[0]+Math.cos(i/30*TAU)*r,FIELD.drum[1]+Math.sin(i/30*TAU)*r]);land(o,c)};ring(FIELD.near,run.home?'#f3f1ea':'#dfe3cf');ring(FIELD.near-.22,run.home?'#8fae58':'#769640');
  for(let r of ruts){let a=T(r[0],r[1]);if(a[1]>cam.z-1.5||Math.abs(a[0])>16||a[1]<-26)continue;let p=proj(a[0],0,a[1]),b=P(r[2],0,r[3]);g.strokeStyle=r[4]?'rgba(84,58,32,.75)':'rgba(66,84,30,.4)';g.lineWidth=p[2]*.2;g.lineCap='round';g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(b[0],b[1]);g.stroke()}g.lineCap='butt';
  for(let t of tufts){let a=T(t[0],t[1]);if(a[1]>cam.z-1.5)continue;let p=proj(a[0],0,a[1]);if(p[0]<-9||p[0]>W+9)continue;g.strokeStyle=t[3]?'#5b7a30':'#8dac57';g.lineWidth=Math.max(1,p[2]*.04);g.beginPath();for(let i=-1;i<2;i++){g.moveTo(p[0]+i*p[2]*.05,p[1]);g.lineTo(p[0]+i*p[2]*.12,p[1]-t[2]*p[2])}g.stroke()}
  // Where Davo can reach: green while he's got time to stab, red when you're going too fast for him.
  if(mode!=='menu'){let v=Math.hypot(run.vf,run.vr),[px,pz]=reachPoint(run),o=[],o2=[];for(let i=0;i<18;i++){let c=Math.cos(i/18*TAU),s=Math.sin(i/18*TAU);o.push(P(px+c*REACH.r,0,pz+s*REACH.r))}let most=2*REACH.r/REACH.need*.62,col=run.bent?'#9aa7b4':v<most*.8?'#b9ff9a':v<most?'#ffb02e':'#ff5a4d';poly([...o,o[0]],null,col,2.5);g.globalAlpha=.16;poly(o,col);g.globalAlpha=1}
  let list=[],lim=cam.z-1.8,add=(x,z,f)=>{let a=T(x,z);if(a[1]<lim&&Math.abs(a[0])<8+Math.abs(a[1]-cam.z)*.9)list.push([a[1],f])};
  for(let t of run.things)add(t.x,t.z,()=>{let p=P(t.x,0,t.z),s=p[2]*.7*t.s,gr=P(t.x,0,t.z);g.fillStyle='#0004';g.beginPath();g.ellipse(gr[0]+s*.08,gr[1]+s*.1,s*.5,s*.3,0,0,7);g.fill();g.save();g.translate(p[0],p[1]-s*.18);g.rotate(Math.sin(t.a)*.6);g.drawImage(spudArt[t.kind==='rock'?1:0],-s/2,-s*.4,s,s*.8);g.restore()});
  for(let b of bales)add(b[0],b[1],()=>box(b[0],b[1],b[2]*Math.PI/2,1,.8,.5,'#e2bd62','#c69a43','#b0852f'));
  for(let p of crowd)add(p.x,p.z,()=>{let q=P(p.x,p.y,p.z),wild=clamp(love*1.35-p.keen*.55),up=wild>.38,b=still?0:Math.abs(Math.sin(shown*(3+wild*5)*p.sp+p.ph))*.34*wild,w=q[2]*.85,h=q[2]*1.4;g.drawImage(folk[p.n*2+(up?1:0)],q[0]-w/2,q[1]-h-b*q[2],w,h)});
  add(FIELD.drum[0],FIELD.drum[1],drum);
  add(run.x,run.z,()=>{let q=T(run.x,run.z),off=.18*run.car.len,d=run.h-eye.h-Math.PI/2;drawCar({...run,x:q[0]+Math.cos(d)*off,z:q[1]+Math.sin(d)*off,h:d,steer:run.lock/.5||0,time:shown,tyre:[0,0]});davoArt()});
  for(let p of bits)add(p.x,p.z,()=>{let q=P(p.x,p.y,p.z);if(p.mud){g.fillStyle=p.mud;let s=q[2]*p.r;g.fillRect(q[0]-s/2,q[1]-s/2,s,s);return}let r=p.r*q[2]*2;g.globalAlpha=p.a*Math.min(1,p.life/p.full*1.6);g.drawImage(puff[p.n],q[0]-r/2,q[1]-r/2,r,r);g.globalAlpha=1});
  list.sort((a,b)=>a[0]-b[0]);for(let l of list)l[1]();
  // Which way to the drum when it's out of sight.
  if(mode==='run'){let a=T(...FIELD.drum),p=proj(a[0],.6,Math.min(a[1],cam.z-2)),off=p[0]<18||p[0]>W-18||p[1]<74||p[1]>H-18||a[1]>cam.z-2;if(off){let an=Math.atan2(a[1]+1,a[0]),cx=W/2,cy=H*.56,r=Math.min((W/2-30)/Math.max(.01,Math.abs(Math.cos(an))),(Math.sin(an)<0?cy-96:H-cy-30)/Math.max(.01,Math.abs(Math.sin(an)))),x=cx+Math.cos(an)*r,y=cy+Math.sin(an)*r;g.save();g.translate(x,y);g.fillStyle='#0e1116d9';g.beginPath();g.arc(0,0,21,0,7);g.fill();g.rotate(an);g.fillStyle=run.spear?'#ffb02e':'#7ab3e0';g.beginPath();g.moveTo(14,0);g.lineTo(-8,-9);g.lineTo(-4,0);g.lineTo(-8,9);g.fill();g.restore()}}
  g.setTransform(1,0,0,1,0,0)}
let ease=1,slow=.016;
function size(){W=Math.max(1,view.clientWidth);H=Math.max(1,view.clientHeight);kit.size(W);let D=Math.min(1.6,devicePixelRatio||1)*ease;cv.width=W*D;cv.height=H*D;cam.f=clamp(Math.min(W*1.02,H*1.05),300,900);cam.mid=H*.55;look(0);paint()}

// ---------- Sound, made on the spot ----------
function hum(){if(!au)return;let t=au.c.currentTime,k=run,live=mode!=='menu',c=k.car,r=k.rpm/c.limit,f=k.rpm/120*c.cyl,s=(p,v,q=.04)=>p.setTargetAtTime(v,t,q),v=Math.hypot(k.vf,k.vr);
  for(let o of au.osc)s(o.o.frequency,f*o.r,.025);s(au.lp.frequency,260+r*900+k.gas*1500);s(au.eng.gain,live?(k.cut>0?.05:.09+.16*k.gas*r+.05*r):0,k.cut>0?.006:.03);s(au.wh.frequency,2600+r*6200);s(au.wv.gain,live&&c.turbo?.012*k.gas*r:0,.12);
  // Grass: a soft rush, and dirt hitting the guards when the wheels spin.
  s(au.hiss.v,live?v*.0022+(k.spin?.05:0)+Math.min(.05,k.slide*v*.01):0);s(au.low.v,live?v*.012+(k.spin?.12:0):0);s(au.roar.v,(live?.02+love*love*.24:.015)*(1+.18*Math.sin(t*5.3)*love),.18);s(au.roar.b.frequency,780+love*420,.3)}
// ---------- Controls: the go-kart pad. Up is throttle, round the curve is steering ----------
let stick={x:0,y:0},touch=null,keys={},soft={x:0,y:0};const padEl=$('pad'),knob=$('knob');
function setStick(x,y){y=Math.max(0,y);let m=Math.hypot(x,y);if(m>1){x/=m;y/=m}stick={x,y};knob.setAttribute('transform',`translate(${(x*70).toFixed(1)} ${(-y*70).toFixed(1)})`)}
function fromPointer(e){let r=padEl.getBoundingClientRect(),s=r.width/200,cy=r.top+(r.height+100*s-6*s)/2;setStick((e.clientX-r.left-r.width/2)/(70*s),(cy-e.clientY)/(70*s))}
padEl.addEventListener('pointerdown',e=>{e.preventDefault();touch=e.pointerId;try{padEl.setPointerCapture(touch)}catch{}fromPointer(e)});padEl.addEventListener('pointermove',e=>{if(e.pointerId===touch)fromPointer(e)});for(let n of['pointerup','pointercancel','lostpointercapture'])padEl.addEventListener(n,e=>{if(e.pointerId===touch){touch=null;setStick(0,0)}});padEl.addEventListener('contextmenu',e=>e.preventDefault());
const KEYS={ArrowUp:'u',KeyW:'u',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
addEventListener('keydown',e=>{let k=KEYS[e.code];if(k&&mode!=='menu'){keys[k]=true;e.preventDefault()}});addEventListener('keyup',e=>{let k=KEYS[e.code];if(k)keys[k]=false});addEventListener('blur',()=>keys={});
function readKeys(dt){let a=keys.u||keys.l||keys.r;if(!a&&!readKeys.was)return;let x=(keys.r?1:0)-(keys.l?1:0),y=keys.u?1:0;if(x&&y){x*=.82;y=.57}let q=Math.min(1,(a?6:12)*dt);soft.x+=(x-soft.x)*q;soft.y+=(y-soft.y)*q;readKeys.was=a||Math.hypot(soft.x,soft.y)>.02;if(!readKeys.was)soft={x:0,y:0};setStick(soft.x,soft.y)}

// ---------- Play ----------
let saidAt=-9;function call(t,l=1500){let e=$('call');e.textContent=t;e.className='on';clearTimeout(call.t);call.t=setTimeout(()=>e.className='',l)}
const SAY={got:['Got him!','Beauty!','That’s one for the chips','Speared!'],miss:['Too quick!','Missed him!','Slow down, will ya!'],rock:['That was a rock, mate.','Rock! Me wrist!'],drop:['There goes one!','Lost one!'],bale:['Mind the hay!','Oi! I’m out here!'],drum:['That’s the drum!'],full:['No more room. Drum!'],empty:['Righto, go again!','All in. Go, go!']};
function heard(e){let l=SAY[e.t],pick=l&&l[Math.floor(Math.random()*l.length)];if(e.t==='got'){burst(420,.12,.8);burst(1500,.06,.4);love=Math.min(1,love+.12);if(e.v===FIELD.hold)pick='Full up! Drum!'}else if(e.t==='rock'){burst(2600,.16,.7);jolt=.5}else if(e.t==='tip'){burst(300,.1,.9,'lowpass');beep(420+run.bucket*22,.09);love=Math.min(1,love+.1)}else if(e.t==='empty'){whoop();love=1}else if(e.t==='bale'){burst(200,.3,.9,'lowpass');jolt=.8;for(let i=0;i<16;i++)bit(run.x+Math.cos(run.h)*2,run.z+Math.sin(run.h)*2,'#e2bd62')}else if(e.t==='drum'){burst(700,.35,.9);jolt=.7}else if(e.t==='miss')burst(1200,.05,.2);
  if(e.t==='end'){beep(330,.7);whoop();call('Time!');mode='done';setTimeout(sheet,1500)}else if(pick&&(e.t!=='miss'||shown-saidAt>1.2)){saidAt=shown;call(pick)}}
function bit(x,z,mud){bits.push({x,z,y:.2,vx:(Math.random()-.5)*4,vz:(Math.random()-.5)*4,vy:1.5+Math.random()*2.5,r:.08+Math.random()*.1,life:.8,full:.8,mud})}
let due=0;function drift(dt){let k=run,c=k.car,fx=Math.cos(k.h),fz=Math.sin(k.h),front=!!c.fwd,ax=(front?.29:-.29)*c.len,pts=[-.7,.7].map(s=>[k.x+fx*ax-fz*s,k.z+fz*ax+fx*s]),back=[-.7,.7].map(s=>[k.x-fx*.29*c.len-fz*s,k.z-fz*.29*c.len+fx*s]);
  if(mode==='run'){due+=(k.spin?34:k.slide>.25&&k.vf>3?14:0)*ease*dt;while(due>1){due--;let p=pts[Math.random()>.5?1:0];bits.push({x:p[0],z:p[1],y:.15,vx:-fx*(3+Math.random()*4)+(Math.random()-.5)*2,vz:-fz*(3+Math.random()*4)+(Math.random()-.5)*2,vy:1.5+Math.random()*2.6,r:.07+Math.random()*.11,life:.75,full:.75,mud:Math.random()>.4?'#5a3f22':'#56752c'});if(Math.random()<.3)bits.push({x:p[0],z:p[1],y:.2,vx:-fx*1.5,vz:-fz*1.5,vy:.5,r:.35,life:1.1,full:1.1,a:.28,n:Math.floor(Math.random()*3)})}
    if(!last)last=[pts,back];if(Math.hypot(pts[0][0]-last[0][0][0],pts[0][1]-last[0][0][1])>.28){let dig=k.spin||k.slide>.25;for(let i of[0,1]){ruts.push([...last[0][i],...pts[i],k.spin]);if(dig&&front)ruts.push([...last[1][i],...back[i],false])}last=[pts,back];if(ruts.length>900)ruts.splice(0,ruts.length-900)}}
  for(let p of bits){p.life-=dt;p.vy-=(p.mud?9:-.2)*dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y=Math.max(.03,p.y+p.vy*dt);if(!p.mud)p.r+=.9*dt}bits=bits.filter(p=>p.life>0)}
function look(dt){let q=dt?1-Math.exp(-4.2*dt):1,m=dt?1-Math.exp(-14*dt):1,tx=run.x+Math.cos(run.h)*run.vf*.1,tz=run.z+Math.sin(run.h)*run.vf*.1;eye.h=wrap(eye.h+wrap(run.h-eye.h)*q);eye.x+=(tx-eye.x)*m;eye.z+=(tz-eye.z)*m;cam.x=0;cam.y=11.5;cam.z=9.2;cam.p=.86}
function start(){wake();run=newRun(SPEC);bits=[];ruts=[];last=null;$('menu').hidden=true;mode='stage';wait=1.8;stick={x:0,y:0};keys={};soft={x:0,y:0};setStick(0,0);look(0);call('Davo’s on the left. Go easy!',1700);$('go').blur()}
function hint(k){if(k.spear)return `${k.spear} still on the spear when time ran out.`;if(k.rocks>1)return 'Davo would like fewer rocks.';if(k.missed>4)return 'Davo needs a slower pass.';if(k.dropped>1)return 'Smoother, and he’ll hang on to them.';return 'Chips are on Davo.'}
function sheet(){let said=game.result({spuds:run.bucket,rocks:run.rocks})||{};ended=true;$('sheet').innerHTML=(said.board||[['You and Davo',run.bucket]]).map(([n,v])=>`<div class="${n==='You'?'won':''}"><span>${n==='You'?'You and Davo':n}</span><span>${v}</span></div>`).join('');mode='menu';$('title').textContent=said.title||'Time';$('tip').textContent=[said.note,hint(run)].filter(Boolean).join(' ');$('ride').innerHTML='';$('sheet').hidden=false;$('go').textContent='Back to the pits';$('back').hidden=true;$('menu').hidden=false}
function setup(){$('title').textContent='Spear a Spud';$('tip').textContent='Put spuds on Davo’s side and don’t rush him. They only count once they’re in the drum.';$('ride').innerHTML=`${carThumb(game.car.id)}<span>${esc(game.car.name)}<small>${game.car.line}</small></span>`;$('sheet').hidden=true;$('go').textContent='Drive';$('back').hidden=false;$('menu').hidden=false}
let ended=false;function leave(){let done=ended;page.close();game.onClose(done)}$('back').onclick=leave;
$('go').onclick=()=>{if(ended)return leave();if(game.begin())start()};
function frame(ts){let dt=Math.min(.05,(ts-then)/1000||0);then=ts;shown+=dt;readKeys(dt);jolt=Math.max(0,jolt-dt*3);if(mode==='run'){slow+=(dt-slow)*.03;if(slow>.027&&ease>.5){ease-=.25;slow=.016;size()}}
  if(mode==='stage'){wait-=dt;if(wait<=0){mode='run';beep(880,.35);call('Go!',700)}}
  if(mode==='run'){let was=run.time;owed+=dt;while(owed>=1/120&&mode==='run'){step(run,stick,1/120);owed-=1/120;for(let e of run.events.splice(0))heard(e)}if(run.time<10&&Math.ceil(was)!==Math.ceil(run.time)&&run.time>0)beep(660,.08)}
  else{owed=0;if(mode==='done'){run.vf*=1-2*dt;run.vr*=1-3*dt;run.yaw*=1-3*dt;run.x+=Math.cos(run.h)*run.vf*dt;run.z+=Math.sin(run.h)*run.vf*dt;run.spin=false;run.rpm+=(950-run.rpm)*2*dt}}
  love+=((mode==='menu'?.18:.34+.05*run.spear+(run.slide>.3&&run.vf>4?.25:0))-love)*Math.min(1,.7*dt);
  look(dt);drift(dt);hum();paint();$('clock').textContent=Math.ceil(run.time);$('clock').classList.toggle('low',mode==='run'&&run.time<10);$('onSpear').textContent=run.spear;$('inDrum').textContent=run.bucket;$('speed').textContent=Math.round(Math.hypot(run.vf,run.vr)*3.6);requestAnimationFrame(frame)}
setup();eye.h=run.h;size();page.watch(view,size);requestAnimationFrame(frame);
return true}
return {open,newRun,step,reachPoint,wrap,FIELD,REACH,TOP}})();
