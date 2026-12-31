// Down Under Nationals: go-to-whoa. Two cars, one box, and three rounds to win it.
// NatsWhoa.open(game) lays it over the page. It never reads or changes the save: js/systems/nats.js says which car, and is told how it went.
// game: car (from natsSpec), begin() once the player commits, result(outcome) returning {title,note} for the sheet, and onClose(). Classic script: loads after nats-kit.js.
const NatsWhoa=(()=>{
// ---------- Cars and rivals ----------
// The car, from natsSpec. first: hardest push in first gear, m/s2. power: watts per kilo at the wheels. grip: driven tyres off the line. stop: hardest braking, m/s2. lag: seconds for boost to arrive.
// Everyone is matched on pace, as a knockout is, so the others get your car's numbers and differ only in how they drive.
const RIVALS=[
 {round:'Round 1',name:'Macca',look:['XY Falcon GT','sedan','#d4b13a',8,4.8],react:.42,go:.8,stop:.8,slip:.16},
 {round:'Semi final',name:'Deb',look:['Commodore V6','sedan','#2f5d8c',6,4.8],react:.32,go:.88,stop:.86,slip:.1},
 {round:'Final',name:'Davo',look:['Supra Turbo','fastback','#a8231f',6,4.6],react:.25,go:.95,stop:.92,slip:.07}];
const rivalCar=(r,you)=>({...you,name:r.look[0],shape:r.look[1],paint:r.look[2],cyl:r.look[3],len:r.look[4],fwd:false,grip:you.grip*(you.fwd?.92:1)});
const BOX=75,FAR=79,BIG=1.07,PEDAL=1.32,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;

// ---------- The run. No drawing or sound in here, so it can be tested on its own. s is how far the front wheels have gone ----------
function newRun(car,lane,big=0){return {car,lane,big,s:0,v:0,a:0,t:0,tq:0,rpm:950,cut:0,gas:0,brk:0,spin:false,over:0,lock:false,hard:0,pull:0,bite:0,finish:null,out:false,moved:false,pitch:0,rate:0,spun:0,locked:0,steer:0,tyre:[0,0],load:0,tug:0,kick:0,events:[]}}
const maxPush=(c,v)=>Math.min(c.first,c.power/Math.max(1,v)),maxStop=k=>k.car.stop*(k.big?BIG:1);
function step(k,gas,brk,dt,go){let c=k.car;k.gas=gas;k.brk=brk;k.tq+=(gas-k.tq)*Math.min(1,dt/(c.lag&&gas>k.tq?c.lag:.05));
  if(!go){let w=950+gas*(c.limit-900);k.rpm+=(w-k.rpm)*Math.min(1,6*dt);k.kick=k.rpm/c.limit;k.a=0;return settle(k,dt)}
  if(k.finish!==null||k.out&&k.v===0){k.rpm+=(950-k.rpm)*3*dt;k.a=0;return settle(k,dt)}
  k.t+=dt;if(gas>.05)k.moved=true;
  // Rear tyres: ask for more than they hold and they spin until you come well back off it. High revs off the line arrive as an extra kick.
  let want=k.tq*maxPush(c,k.v);if(k.moved){want+=k.kick*gas*2.6;k.kick*=Math.exp(-3.2*dt)}let hook=c.grip*(c.fwd?1-.11*clamp(k.load/6.5):1);k.load+=(Math.max(0,k.a)-k.load)*Math.min(1,7*dt);k.pull=want/hook;k.over=k.pull>1.03?k.over+dt:0;
  if(k.over>.07&&!k.spin){k.spin=true;k.events.push('spin')}if(k.spin&&k.pull<.86)k.spin=false;if(k.spin)k.spun+=dt;
  let push=k.spin?hook*(c.fwd?.72:.68):Math.min(want,hook);
  // Front tyres: squeeze past what they hold and they lock, and a locked tyre stops worse than a turning one.
  let most=maxStop(k);k.bite=brk*PEDAL;k.hard=k.bite>1&&k.v>.5?k.hard+dt:0;if(!k.lock&&k.hard>(k.big?.16:.09)){k.lock=true;k.events.push('lock')}if(k.lock&&(k.bite<.84||k.v<.1))k.lock=false;if(k.lock)k.locked+=dt;
  let hold=k.v>0?(k.lock?most*.66:Math.min(k.bite,1)*most):0,drag=k.v>0?.25+.0032*k.v*k.v:0,was=k.v;k.v=Math.max(0,k.v+(push-hold-drag)*dt);k.a=(k.v-was)/dt;k.s+=(k.v+was)/2*dt;
  let turn=k.v<c.shift?c.limit*.94*k.v/c.shift:c.limit*.62*k.v/c.shift,rev=k.spin?1800+gas*c.limit:Math.max(950+gas*1500*(k.v<4?1:0),turn);k.rpm+=(rev-k.rpm)*Math.min(1,14*dt);k.cut-=dt;if(k.rpm>c.limit){k.rpm-=420;k.cut=.07}
  if(k.v>=c.shift&&!k.up){k.up=true;k.events.push('shift')}
  if(!k.out&&k.s>FAR){k.out=true;k.events.push('over')}if(k.moved&&k.v===0&&k.s>=BOX&&k.s<=FAR){k.finish=k.t;k.events.push('stop')}
  settle(k,dt)}
function settle(k,dt){let rest=clamp(k.a*.0042,-.042,.03);k.spinA=(k.spinA||0)+(k.spin?k.rpm/90:k.lock?0:k.v*3)*dt;k.freeA=(k.freeA||0)+(k.lock&&!k.car.fwd?0:k.v*3)*dt;k.tug+=((k.car.fwd&&k.spin?Math.sin(k.t*7)*.07+Math.sin(k.t*17)*.03:0)-k.tug)*Math.min(1,9*dt);k.steer=-k.tug*4;k.rate+=((rest-k.pitch)*130-k.rate*11)*dt;k.pitch+=k.rate*dt}
// How the others drive: near the tyre's limit off the line, then a brake point worked out from speed. Now and then they leave it too late.
function robot(k,r){if(k.t<r.react)return [0,0];let c=k.car,aim=BOX+1.7+(r.late||0),left=aim-k.s;if(k.out)return [0,.7];if(!k.braking&&left<=k.v*k.v/(2*maxStop(k)*r.stop)+k.v*.02)k.braking=true;
  if(k.braking){if(k.v<.6&&left>1.5)return [.25,0];if(k.s>BOX+.15&&k.v<1.6)return [0,.7];return [0,clamp((k.v*k.v/(2*Math.max(.12,left))-.25-.0032*k.v*k.v)/(maxStop(k)*PEDAL),0,r.late>1.5?1:.74)]}return [clamp((r.go*c.grip*(c.fwd?1-.11*clamp(k.load/6.5):1)-k.kick*2.2)/maxPush(c,k.v),0,1),0]}
const LABEL='Go-to-whoa',CAM={x:.4,y:4.3,z:10,p:.2};
const CSS=`#clock{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;min-width:66px;text-align:center;line-height:1.5}
#map{flex:1;position:relative;min-height:48px}#map::before,#map::after{content:"";position:absolute;left:52px;right:12px;height:2px;background:#4a5361;top:15px}#map::after{top:33px}
#map b{position:absolute;z-index:1;top:8px;bottom:8px;left:calc(52px + (100% - 64px)*.885);width:calc((100% - 64px)*.046);background:#ffb02e;border-radius:2px}
#map i{position:absolute;z-index:2;width:12px;height:12px;border-radius:50%;margin:-5px 0 0 -6px;border:2px solid #fff}#dotHim{top:15px}#dotYou{top:33px}
#map span{position:absolute;left:10px;font-size:13px;line-height:1}#him{top:9px;color:var(--muted)}#me{top:27px}
#lamp{position:absolute;left:50%;top:104px;transform:translateX(-50%);display:flex;gap:12px;padding:10px 14px;border-radius:14px;background:#0e1116e6}#lamp i{width:38px;height:38px;border-radius:50%;background:#2a2f37}#lamp i:first-child{background:#ff4a3d;box-shadow:0 0 18px #ff4a3d}#lamp.go i:first-child{background:#2a2f37;box-shadow:none}#lamp.go i:last-child{background:#4dea8f;box-shadow:0 0 22px #4dea8f}
#deck{flex:none;display:grid;grid-template:"dash" auto "pedal" clamp(150px,25dvh,210px)/minmax(0,1fr);gap:10px;padding:8px 12px 14px;background:linear-gradient(#1b1f26,#0e1116);border-top:3px solid #07080a}
#dash{grid-area:dash;width:100%;max-width:440px;margin:auto;display:block}
.pedal{grid-area:pedal;overflow:hidden}.twin{grid-area:twin;display:none}@media (min-aspect-ratio:1/1){.twin{display:block}}
.pedal i{position:absolute;left:0;right:0;height:0}.pedal .up{bottom:50%;background:linear-gradient(#ff6b3d,#ffb02e)}.pedal .down{top:50%;background:linear-gradient(#b3282a,#ff4a3d)}
.pedal .grip{left:14px;right:14px;top:50%;height:10px;margin-top:-5px;border-radius:5px;background:#e8edf2;box-shadow:0 2px 6px #000a}
.pedal span.t{bottom:auto;top:7px}.pedal::before{content:"";position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:#5d6876}
.pedal span{position:absolute;left:0;right:0;bottom:7px;text-align:center;font-size:13px;color:#fff;pointer-events:none;text-shadow:0 1px 3px #000}
@media (min-aspect-ratio:1/1){#deck{justify-content:center;grid-template:"pedal dash twin" 150px/minmax(110px,220px) minmax(0,440px) minmax(110px,220px)}#dash{height:150px}}
@media (max-height:620px) and (max-aspect-ratio:1/1){#deck{grid-template-rows:auto 140px}#dash{max-width:350px}}
@media (max-height:480px) and (min-aspect-ratio:1/1){#deck{grid-template-rows:112px;padding-block:6px}#dash{height:112px}}`;
const MARKUP=`<div id="app">
<div id="view"><canvas id="scene" aria-label="Two cars on the strip, seen from behind"></canvas>
<div id="hud"><div id="clock">0.0</div><div id="map" aria-hidden="true"><b></b><i id="dotHim"></i><i id="dotYou"></i><span id="him">Macca</span><span id="me">You</span></div><button id="mute" type="button" aria-pressed="true">Sound on</button></div>
<div id="lamp" hidden aria-hidden="true"><i></i><i></i></div><div id="call" role="status"></div>
</div>
<div id="deck"><canvas id="dash" aria-hidden="true"></canvas>
<div class="ctl pedal" role="application" aria-label="Slide up for throttle, down for brake. The up and down arrow keys also work."><i class="up"></i><i class="down"></i><i class="grip"></i><span class="t">Throttle</span><span>Brake</span></div>
<div class="ctl pedal twin" role="application" aria-label="Slide up for throttle, down for brake. The up and down arrow keys also work."><i class="up"></i><i class="down"></i><i class="grip"></i><span class="t">Throttle</span><span>Brake</span></div>
</div>
<div id="menu"><section id="card" aria-labelledby="title"><h1 id="title"></h1><p id="tip"></p><div id="ride"></div><div id="sheet" hidden></div><button id="go" type="button"></button><button id="back" type="button">Not yet</button></section></div></div>`;
function open(game){const page=NatsKit.mount(LABEL,CSS,MARKUP);if(!page)return false;const $=page.$,addEventListener=page.on,requestAnimationFrame=page.frame,view=$('view'),cv=$('scene'),kit=NatsKit.scene(cv,CAM),{g,cam,still,proj,poly,drawCar}=kit,{puff,folk}=NatsKit.sprites(),mix=NatsKit.mix;let W=1,H=1;
let on=gameAudio.soundOn(),au=null;async function wake(){if(!au)au=await NatsKit.voice(page,on)}const burst=(...a)=>NatsKit.burst(au,...a),whoop=()=>NatsKit.whoop(au),beep=(...a)=>NatsKit.beep(au,...a);$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);$('mute').onclick=()=>{on=!on;$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);if(au)au.vol.gain.value=on?.8:0};
// ---------- The strip. The cars run away from you, up the screen: forward is minus z ----------
const PX=20,PZ=11,EX=13,Z0=14,Z1=-112,floor=document.createElement('canvas'),fg=floor.getContext('2d');floor.width=EX*2*PX;floor.height=(Z0-Z1)*PZ;const LANE=2.55,WALL=7.2;
{fg.setTransform(PX,0,0,PZ,EX*PX,-Z1*PZ);fg.fillStyle='#7f7a6d';fg.fillRect(-EX,Z1,EX*2,Z0-Z1);fg.fillStyle='#8d8a84';fg.fillRect(-WALL,Z1,WALL*2,Z0-Z1);
 for(let i=0;i<16000;i++){fg.fillStyle=Math.random()>.5?'#ffffff12':'#00000018';fg.fillRect((Math.random()*2-1)*WALL,Z1+Math.random()*(Z0-Z1),.1,.2)}
 for(let l of[-1,1])for(let s of[-.75,.75]){let x=l*LANE+s;for(let i=0;i<14;i++){let a=-1-Math.random()*9,n=2+Math.random()*16;fg.fillStyle=`rgba(18,17,19,${.06+Math.random()*.1})`;fg.fillRect(x-.13+(Math.random()-.5)*.2,a-n,.26,n)}for(let i=0;i<16;i++){let a=-48-Math.random()*26;fg.fillStyle=`rgba(18,17,19,${.05+Math.random()*.09})`;fg.fillRect(x-.11+(Math.random()-.5)*.25,a-9,.22,9)}}
 fg.fillStyle='#f3f1ea';fg.fillRect(-WALL+.4,Z1,.14,Z0-Z1);fg.fillRect(WALL-.54,Z1,.14,Z0-Z1);for(let z=Z1;z<Z0;z+=4)fg.fillRect(-.07,z,.14,2.2);fg.fillRect(-WALL+.5,-.35,WALL*2-1,.35);
}

const crowd=[];for(let r=0;r<4;r++)for(let sd of[-1,1])for(let z=6;z>-100;z-=1.05)if(Math.random()<.9)crowd.push({x:sd*(WALL+1.5+r*.95),y:.6+r*.72,z:z+Math.random()*.4});for(let r=0;r<6;r++)for(let x=-15;x<15;x+=.85)crowd.push({x:x+Math.random()*.3,y:.6+r*.72,z:-103-r*.95});
for(let p of crowd)Object.assign(p,{n:Math.floor(Math.random()*16),ph:Math.random()*TAU,sp:.8+Math.random()*.6,keen:Math.random()});crowd.sort((a,b)=>a.z-b.z);
const dash=$('dash'),dg=dash.getContext('2d'),SPEC=game.car;let you=newRun(SPEC,1),him=newRun(rivalCar(RIVALS[0],SPEC),-1),mode='menu',bits=[],then=0,owed=0,shown=0,love=.2,jolt=0,round=0,green=0;
const zOf=k=>-(k.s-.12*k.car.len);
function board(x,h,z,w,t,bg,ink){let p=proj(x,h,z);if(cam.z-z<1.5)return;let k=p[2];poly([proj(x,0,z),p],null,'#30353d',Math.max(1,k*.09));g.fillStyle=bg;g.fillRect(p[0]-k*w/2,p[1]-k*.45,k*w,k*.9);g.fillStyle=ink;g.font=`800 ${k*.62}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,p[0],p[1]+k*.03)}
function cone(x,z){if(cam.z-z<1.2)return;let a=proj(x,0,z),k=a[2];g.fillStyle='#e8641f';g.beginPath();g.moveTo(a[0]-k*.2,a[1]);g.lineTo(a[0],a[1]-k*.62);g.lineTo(a[0]+k*.2,a[1]);g.fill();g.fillStyle='#fff';g.fillRect(a[0]-k*.1,a[1]-k*.34,k*.2,k*.11)}
function paint(){cam.s=Math.sin(cam.p);cam.c=Math.cos(cam.p);let D=cv.width/W,q=still?0:jolt*5+(you.spin?1.2:0)+(you.lock?1.6:0),sx=(Math.random()-.5)*q,sy=(Math.random()-.5)*q;g.setTransform(D,0,0,D,sx*D,sy*D);
  let far=proj(0,0,-600)[1],sky=g.createLinearGradient(0,0,0,Math.max(1,far));sky.addColorStop(0,'#5d8fb8');sky.addColorStop(.65,'#e8b98a');sky.addColorStop(1,'#f3cf9c');g.fillStyle=sky;g.fillRect(-9,-9,W+18,H+18);
  let hill=(off,hgt,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(-9,H);for(let x=-9;x<=W+9;x+=9){let w=x/W*3+off;g.lineTo(x,far-hgt*(.55+.3*Math.sin(w*1.7)+.15*Math.sin(w*4.1)))}g.lineTo(W+9,H);g.fill()};hill(0,H*.13,'#6f86a0');hill(2,H*.07,'#5d7058');
  g.fillStyle='#6f7a4d';g.fillRect(-9,far,W+18,H);
  let near=cam.z-1.4;
  poly([proj(-17,0,-102),proj(17,0,-102),proj(17,5,-108.5),proj(-17,5,-108.5)],'#454a52');for(let r=0;r<6;r++){let y=.5+r*.72,z=-102.4-r*.95;poly([proj(-17,y,z),proj(17,y,z),proj(17,y-.6,z),proj(-17,y-.6,z)],r%2?'#4c5058':'#5a5f68')}
  for(let sd of[-1,1])for(let r=3;r>=0;r--){let x=sd*(WALL+1+r*.95),y=.5+r*.72;poly([proj(x,y,near),proj(x,y,-101),proj(x,0,-101),proj(x,0,near)],r%2?'#4c5058':'#5a5f68');poly([proj(x,y,near),proj(x,y,-101),proj(x+sd*.95,y,-101),proj(x+sd*.95,y,near)],'#3d4149')}
  let y0=Math.max(0,Math.floor(far)+1);for(let y=y0;y<H+4;y+=2){let q=(cam.mid-(y+1))/cam.f,dz=cam.y*(cam.c+q*cam.s)/(cam.s-q*cam.c);if(dz<=0)continue;let z=cam.z-dz,k=cam.f/(dz*cam.c+cam.y*cam.s),v=(z-Z1)*PZ;if(v<0||v>=floor.height-1)continue;let sh=clamp(2.2*dz*dz/(cam.f*cam.y)*PZ,1,60);g.drawImage(floor,0,Math.min(v,floor.height-sh-1),floor.width,sh,W/2+(-EX-cam.x)*k,y,EX*2*k,2.6)}
  for(let l of[-1,1]){let x=l*LANE,G=(x0,s0,x1,s1,c)=>{let m=-(cam.z-1.2);s0=Math.max(s0,m);if(s1>s0)poly([proj(x+x0,0,-s0),proj(x+x1,0,-s0),proj(x+x1,0,-s1),proj(x+x0,0,-s1)],c)};G(-1.9,BOX,1.9,FAR,'#ffb02e');G(-1.6,BOX+.4,1.6,FAR-.4,'#23262c');for(let i=0;i<3;i++)G(-1.6,BOX+.95+i*.85,1.6,BOX+1.3+i*.85,'#ffb02e');G(-1.9,FAR,1.9,FAR+.5,'#d8362f')}
  for(let p of crowd){if(p.z>near)break;let q=proj(p.x,p.y,p.z);if(q[0]<-20||q[0]>W+20)continue;let wild=clamp(love*1.35-p.keen*.55),up=wild>.38,b=still?0:Math.abs(Math.sin(shown*(3+wild*5)*p.sp+p.ph))*.34*wild,w=q[2]*.78,h=q[2]*1.3;g.drawImage(folk[p.n*2+(up?1:0)],q[0]-w/2,q[1]-h-b*q[2],w,h)}
  poly([proj(-WALL,0,-101),proj(WALL,0,-101),proj(WALL,1.05,-101),proj(-WALL,1.05,-101)],'#d9d5cb');
  for(let sd of[-1,1]){let a=proj(sd*WALL,0,near),b=proj(sd*WALL,0,-101),c=proj(sd*WALL,1.05,-101),d=proj(sd*WALL,1.05,near);poly([a,b,c,d],'#cfcbc2');poly([d,c,proj(sd*WALL,1.24,-101),proj(sd*WALL,1.24,near)],'#d8362f')}
  // The big sign past the box, then everything nearer than it, back to front.
  let G=-FAR-9;{let a=proj(-WALL,5.6,G),b=proj(WALL,5.6,G),k=a[2];if(cam.z-G>2){for(let sd of[-1,1])poly([proj(sd*WALL,0,G),proj(sd*WALL,5.6,G)],null,'#30353d',Math.max(1.5,k*.22));g.fillStyle='#ffb02e';g.fillRect(a[0],a[1]-k*.8,b[0]-a[0],k*1.9);g.fillStyle='#15120a';g.font=`900 ${k*1.6}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('WHOA!',(a[0]+b[0])/2,a[1]+k*.2)}}
  let things=[];for(let l of[-1,1])for(let e of[-1.95,1.95])for(let z of[-BOX,-FAR])things.push([z,()=>cone(l*LANE+e,z)]);for(let m of[10,20,30])for(let sd of[-1,1])things.push([-BOX+m,()=>board(sd*(WALL-.75),1.75,-BOX+m,1.3,m,'#f3f1ea','#16181d')]);
  for(let k of[you,him]){k.x=k.lane*LANE;k.z=zOf(k);k.h=-Math.PI/2+k.tug;k.time=shown;things.push([k.z+.4,()=>drawCar(k)])}
  let mid=proj(you.x,.7,you.z+.8);for(let p of bits)things.push([p.z,()=>{let q=proj(p.x,p.y,p.z),r=p.r*q[2]*2.3,age=1-p.life/p.full;if(cam.z-p.z<2.5)return;g.globalAlpha=p.a*(Math.hypot(q[0]-mid[0],q[1]-mid[1])<r*.4+mid[2]?.35:1)*Math.min(1,age*7)*Math.min(1,p.life/p.full*1.6);g.drawImage(puff[p.n],q[0]-r/2,q[1]-r/2,r,r);g.globalAlpha=1}]);
  things.sort((a,b)=>a[0]-b[0]);for(let t of things)if(t[0]<near)t[1]();
  g.setTransform(1,0,0,1,0,0)}
// ---------- Dash ----------
function drawDash(){let w=440,h=150,k=dash.width/dash.clientWidth,s=Math.min(dash.clientWidth/w,dash.clientHeight/h);dg.setTransform(1,0,0,1,0,0);dg.clearRect(0,0,dash.width,dash.height);dg.setTransform(k*s,0,0,k*s,k*(dash.clientWidth-w*s)/2,0);
  let m=[];for(let i=0;i<=8;i++)m.push([i/8,i]);NatsKit.dial(dg,78,75,72,you.rpm/8000,{marks:m,red:you.car.limit/8000,name:'rpm × 1000',size:.21,hot:you.cut>0});
  m=[];for(let i=0;i<=6;i++)m.push([i/6,i*20]);NatsKit.dial(dg,236,75,72,you.v*3.6/120,{marks:m,red:1,name:'km/h',size:.2});
  // How hard each end is working. The line is where it lets go.
  dg.font='600 13px system-ui,sans-serif';dg.textAlign='center';(you.car.fwd?[['Fronts',Math.max(you.v>0?you.bite:0,you.pull),you.lock||you.spin],['Rears',you.v>0?you.bite*.35:0,false]]:[['Fronts',you.v>0?you.bite:0,you.lock],['Rears',you.pull,you.spin]]).forEach(([t,v,bad],i)=>{let x=340+i*54;dg.fillStyle='#0b0d11';dg.beginPath();dg.roundRect(x,8,32,112,8);dg.fill();dg.strokeStyle=bad?'#ff6b6b':'#3a424e';dg.lineWidth=bad?4:2;dg.stroke();let l=clamp(v,0,1.32)/1.32*106;if(l>1){dg.fillStyle=bad?'#ff6b6b':v>.86?'#ffb02e':'#6ee7a5';dg.beginPath();dg.roundRect(x+3,117-l,26,l,Math.min(6,l/2));dg.fill()}let y=117-106/1.32;dg.fillStyle='#e8edf2';dg.fillRect(x-4,y-1.5,40,3);dg.fillStyle=bad?'#ff8a80':'#9aa7b4';dg.fillText(t,x+16,140)})}
let ease=1,slow=.016;
function size(){W=Math.max(1,view.clientWidth);H=Math.max(1,view.clientHeight);kit.size(W);let D=Math.min(1.6,devicePixelRatio||1)*ease;cv.width=W*D;cv.height=H*D;cam.f=Math.max(Math.min(W*1.3,H*1.3),H*.8);cam.mid=H*.5;let d=Math.min(2,devicePixelRatio||1);dash.style.height=matchMedia('(min-aspect-ratio:1/1)').matches?'':dash.clientWidth*150/440+'px';dash.width=dash.clientWidth*d;dash.height=dash.clientHeight*d;look(0);paint();drawDash()}

// ---------- Sound, made on the spot ----------
function hum(){if(!au)return;let t=au.c.currentTime,k=you,live=mode!=='menu',c=k.car,r=k.rpm/c.limit,f=k.rpm/120*c.cyl,s=(p,v,q=.04)=>p.setTargetAtTime(v,t,q);
  for(let o of au.osc)s(o.o.frequency,f*o.r,.025);s(au.lp.frequency,260+r*900+k.gas*1900);s(au.eng.gain,live?(k.cut>0?.05:.11+.2*k.gas*r+.05*r):0,k.cut>0?.006:.03);s(au.wh.frequency,2600+r*6200);s(au.wv.gain,live&&c.turbo?.016*k.tq*r:0,.12);
  // Tyres chirp as they near the limit, then howl once they let go.
  let edge=live&&k.v>1&&!k.lock?clamp((k.bite-.8)/.2)*.35:0,q=live?(k.lock?1:k.spin?.8:edge):0,o=live&&(him.lock||him.spin)?.3:0,wob=Math.sin(t*37)*40+Math.sin(t*11)*70;q=Math.max(q,o);s(au.sq[0].f,(k.lock?980:760)+wob);s(au.sq[1].f,(k.lock?1420:1130)-wob);s(au.sq[0].v,q*.05);s(au.sq[1].v,q*.032);s(au.hiss.v,q*.06+(live?k.v*.0012:0));s(au.low.v,k.spin&&live?.14:0);
  s(au.roar.v,(live?.02+love*love*.26:.015)*(1+.18*Math.sin(t*5.3)*love),.18);s(au.roar.b.frequency,780+love*420,.3)}
// A crowd going "ohhh": a stack of voices sliding down together.
function ohh(up){if(!au)return;let c=au.c,t=c.currentTime,l=up?1:1.5;for(let i=0;i<9;i++){let o=c.createOscillator(),b=c.createBiquadFilter(),q=c.createGain(),f=(up?210:260)*(.7+Math.random()*.9),s=t+Math.random()*.16;o.type='sawtooth';b.type='bandpass';b.frequency.value=480+Math.random()*160;b.Q.value=2.5;o.frequency.setValueAtTime(f,s);o.frequency.linearRampToValueAtTime(f*(up?1.35:.68),s+l);q.gain.setValueAtTime(.0001,s);q.gain.linearRampToValueAtTime(.07,s+.18);q.gain.exponentialRampToValueAtTime(.0001,s+l);o.connect(b);b.connect(q);q.connect(au.out);o.start(s);o.stop(s+l+.05)}}

// ---------- Controls ----------
let input={gas:0,brk:0},keys={};
// One thumb: above the middle line is throttle, below it is brake. Sliding off the edge still counts.
const pedals=[...page.root.querySelectorAll('.pedal')];
for(let el of pedals){let id=null,at=e=>{let r=el.getBoundingClientRect(),y=clamp((r.top+r.height/2-e.clientY)/(r.height/2-14),-1,1),v=clamp((Math.abs(y)-.07)/.93);input.gas=y>0?v:0;input.brk=y<0?v:0},off=()=>{id=null;input.gas=input.brk=0};
 el.addEventListener('pointerdown',e=>{e.preventDefault();id=e.pointerId;try{el.setPointerCapture(id)}catch{}at(e)});el.addEventListener('pointermove',e=>{if(e.pointerId===id)at(e)});for(let n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,e=>{if(e.pointerId===id)off()});el.addEventListener('contextmenu',e=>e.preventDefault())}
const KEYS={ArrowUp:'gas',KeyW:'gas',ArrowDown:'brk',KeyS:'brk',Space:'brk'};
addEventListener('keydown',e=>{let k=KEYS[e.code];if(k&&mode!=='menu'){keys[k]=true;e.preventDefault()}});addEventListener('keyup',e=>{let k=KEYS[e.code];if(k)keys[k]=false});addEventListener('blur',()=>keys={});
// Keys squeeze on and bleed off, so tapping holds part pedal.
function readKeys(dt){for(let n of['gas','brk']){if(keys[n]===undefined)continue;input[n]=clamp(input[n]+(keys[n]?2.4:-3.2)*dt);if(!keys[n]&&!input[n])delete keys[n]}}

// ---------- Play ----------
let wait=0,over=0,ohd=false,who=null,won=0,bestTime=null;function call(t,l=1500){let e=$('call');e.textContent=t;e.className='on';clearTimeout(call.t);call.t=setTimeout(()=>e.className='',l)}
function smokeAt(k,front,n=1){let L=k.car.len,z=zOf(k)+(front?-.12:.48)*L;for(let s of[-.75,.75])for(let i=0;i<n;i++){let l=1.6+Math.random()*1.4;bits.push({x:k.lane*LANE+s,y:.2,z:z,vx:(Math.random()-.5)*2.2,vy:.4+Math.random()*.8,vz:front?-k.v*.35:1.6+Math.random()*2,r:.32,life:l,full:l,a:front?.55:.8,n:Math.floor(Math.random()*3)})}}
let due=[0,0];function drift(dt){[you,him].forEach((k,i)=>{let r=k.spin?26:k.lock?20:0;due[i]+=r*ease*dt;while(due[i]>1){due[i]--;if(bits.length<220)smokeAt(k,!k.spin||!!k.car.fwd)}});for(let p of bits){p.life-=dt;let q=Math.exp(-1.7*dt);p.vx=p.vx*q+.5*(1-q);p.vz*=q;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=.95*dt}bits=bits.filter(p=>p.life>0)}
function mark(k,was){if(!(k.spin||k.lock)||was>=k.s)return;let L=k.car.len,o=k.lock||k.car.fwd?0:.6*L;fg.fillStyle=k.lock?'rgba(12,11,13,.42)':'rgba(12,11,13,.5)';for(let s of[-.75,.75])fg.fillRect(k.lane*LANE+s-.12,-(k.s-o),.24,Math.max(.06,k.s-was)+.03)}
function look(dt){let z=zOf(you)+10.4+(mode==='menu'?0:you.v*.03),q=dt?1-Math.exp(-14*dt):1;cam.z+=(z-cam.z)*q+(dt?-you.v*dt*(1-q)*.9:0);cam.x=.4;cam.y=4.3;cam.p=.2}
function stage(){wake();let r=RIVALS[round];who={...r,react:r.react*(.85+Math.random()*.35),late:Math.random()<r.slip?3.4+Math.random()*2:(Math.random()-.5)*1.4};you=newRun(SPEC,1);him=newRun(rivalCar(r,SPEC),-1);bits=[];$('menu').hidden=true;mode='stage';wait=1.9+Math.random()*1.3;over=0;ohd=false;input={gas:0,brk:0};keys={};love=.35;$('lamp').hidden=false;$('lamp').className='';$('him').textContent=r.name;look(0);call(`${r.round}: ${r.name}, ${r.look[0]}`,1800);$('go').blur()}
function heard(k,e){let me=k===you;if(e==='lock'){if(me)love=Math.min(1,love+.15);if(k.s>BOX-16&&!ohd){ohd=true;ohh(true)}}else if(e==='stop'){love=1;whoop();burst(700,.2,.25);if(me)call(him.finish!==null?'In the box, but second':'In the box!')}else if(e==='over'){if(!ohd||me)ohh(false);love=Math.min(1,love+.25);call(me?'Too far!':`${who.name} has gone through!`)}else if(e==='shift'&&me)burst(240,.09,.3,'lowpass')}
const good=k=>k.finish!==null&&!k.out;
function finish(){mode='menu';let win=good(you)&&(!good(him)||you.finish<him.finish),again=!good(you)&&!good(him),last=round===2,left=k=>k.out?'Too far':k.finish===null?'Didn’t stop':k.finish.toFixed(2),row=(n,k,w)=>`<div class="${w?'won':''}"><span>${n}</span><span>${left(k)}</span></div>`;if(good(you))bestTime=Math.min(bestTime??99,you.finish);if(win)won++;
  $('sheet').innerHTML=row('You',you,win)+row(who.name,him,!win&&!again);$('sheet').hidden=false;$('ride').innerHTML='';$('back').hidden=true;$('title').textContent=again?'Rerun':win?(last?'You won the lot':`${who.name}’s out`):`${who.name} goes through`;let tip=again?'Neither of you stopped in the box.':hint(win,false);
  game.round&&game.round({won,time:bestTime});if(again)next=round;else if(win&&!last)next=round+1;else{let said=game.result({won,time:bestTime})||{};ended=true;tip=[said.note,tip].filter(Boolean).join(' ')}
  $('tip').textContent=tip;$('go').textContent=ended?'Back to the pits':again?'Line up again':`${RIVALS[next].round}: ${RIVALS[next].name}`;$('menu').hidden=false}
let next=0,begun=false;
function hint(win,rec){if(you.out)return you.locked>.35?'The fronts were locked. They stop harder still turning.':'Get on the brakes a little sooner.';if(rec)return `Best yet for the ${you.car.name}.`;if(win)return him.out?'Being second to the box can be the smart play.':`Beat by ${(him.finish-you.finish||0).toFixed(2)}.`.replace('Beat by','You had it by');if(you.spun>.7)return 'All that wheelspin was time.';if(you.locked>.4)return 'Locked fronts cost you there.';if(you.crept)return 'You pulled up short and had to creep.';return 'You can brake later than that.'}
function setup(){$('title').textContent='Go-to-whoa';$('tip').textContent='First to stop with the front wheels in the box. Go too far and you’re out.';$('ride').innerHTML=`${carThumb(game.car.id)}<span>${esc(game.car.name)}<small>${game.car.line}</small></span>`;$('sheet').hidden=true;$('go').textContent='Line up';$('back').hidden=false;$('menu').hidden=false}
let ended=false;function leave(){let done=ended;page.close();game.onClose(done)}$('back').onclick=leave;
$('go').onclick=()=>{if(ended)return leave();if(!begun&&!(begun=game.begin()))return;round=next;stage()};
function tick(dt){let go=mode==='run';let w=[you.s,him.s];if(!go){wait-=dt;if(wait<=0){mode='run';go=true;$('lamp').className='go';beep(880,.35);call('Go!',700)}}
  if(you.finish!==null||you.out)step(you,0,you.out?.7:0,dt,go);else step(you,input.gas,input.brk,dt,go);
  if(you.moved&&you.v===0&&you.s>2&&you.s<BOX&&!you.crept){you.crept=true;call('Short! Creep it in')}
  let h=go?robot(him,who):[.35,0];step(him,h[0],h[1],dt,go);mark(you,w[0]);mark(him,w[1]);for(let k of[you,him])for(let e of k.events.splice(0))heard(k,e);
  if(go){let y=you.finish!==null||you.out&&you.v===0,m=him.finish!==null||him.out&&him.v===0;if(y&&m||you.t>16){over+=dt;if(over>1.5)finish()}else if(m&&good(him)&&you.out)over+=dt}}
function frame(ts){let dt=Math.min(.05,(ts-then)/1000||0);then=ts;shown+=dt;readKeys(dt);jolt=Math.max(0,jolt-dt*3);if(mode==='run'){slow+=(dt-slow)*.03;if(slow>.027&&ease>.5){ease-=.25;slow=.016;size()}}
  if(mode==='run'||mode==='stage'){owed+=dt;while(owed>=1/120&&mode!=='menu'){tick(1/120);owed-=1/120}}else owed=0;
  let near=clamp(1-Math.abs(you.s-him.s)/14),mood=mode==='menu'?.18:mode==='stage'?.4:.35+.3*near+.25*clamp((Math.max(you.s,him.s)-45)/30);if(mode==='menu'||mood>love)love+=(mood-love)*Math.min(1,2*dt);else love+=(mood-love)*Math.min(1,.4*dt);
  look(dt);drift(dt);hum();paint();drawDash();let live=mode==='menu'?{gas:0,brk:0}:input;for(let el of pedals){let [f,b,n]=el.children;f.style.height=live.gas*50+'%';b.style.height=live.brk*50+'%';n.style.top=50-(live.gas-live.brk)*42+'%'}$('clock').textContent=(you.finish??you.t).toFixed(2);
  let at=k=>`calc(52px + (100% - 64px)*${clamp((k.s+2)/(FAR+8)).toFixed(4)})`;$('dotYou').style.left=at(you);$('dotHim').style.left=at(him);$('dotYou').style.background=you.car.paint;$('dotHim').style.background=him.car.paint;if(mode==='run'&&you.t>1.2||mode==='menu')$('lamp').hidden=true;requestAnimationFrame(frame)}
setup();size();page.watch(view,size);requestAnimationFrame(frame);
return true}
return {open,newRun,step,robot,RIVALS,rivalCar,BOX,FAR}})();
