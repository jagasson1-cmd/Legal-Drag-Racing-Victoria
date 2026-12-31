// Down Under Nationals: the burnout pad. Smoke, coolant, two tyres and a minute on the clock, marked the way a real burnout comp does it.
// NatsBurnout.open(game) lays it over the page. It never reads or changes the save: js/systems/nats.js says which car, and is told how it went.
// game: car (from natsSpec), begin() once the player commits, result(outcome) returning {title,note} for the sheet, and onClose(). Classic script: loads after nats-kit.js.
const NatsBurnout=(()=>{
// ---------- Cars. Shapes and colours are copied from the game's js/data/car-profiles.js, so any car there can be used here ----------
// The car, from natsSpec: heat is how fast it cooks, smoke how much it makes, turn how quickly it swings in radians a second, push how hard it drives, awd that every wheel is driven.
const PAD={x:21,z:9.5,gate:3.4,open:60,most:95},COOL=[.022,.028],BOIL=122;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;

// ---------- The run. No drawing or sound in here, so it can be tested on its own ----------
// dir is the gear: 1 is first, -1 is reverse. h is the way the car is trying to travel, so in reverse the nose points against it.
function newRun(car,rad=0){return {car,rad,dir:car.fwd?-1:1,backs:0,went:0,x:-17,z:0,h:0,vx:0,vz:0,yaw:0,rpm:950,loose:false,held:0,cut:0,temp:car.warm||82,tyre:[car.worn||0,car.worn||0],smoke:0,time:0,crowd:12,first:null,on:0,sum:0,lapse:0,lapses:0,still:0,stops:0,hits:0,hitAt:-9,spin:0,way:0,rot:[0,0],swaps:0,close:0,closeNow:false,cells:new Set,entry:0,fresh:3,peak:0,steer:0,gas:0,events:[],over:null}}
// Wheels that push from behind the way you're going swing the car round. Wheels that pull from in front just drag it wide.
const pushing=k=>!!k.car.fwd===(k.dir<0);
function shift(k,to){if(to===k.dir)return true;if(Math.hypot(k.vx,k.vz)>3.2||k.gas>.3)return false;let L=k.car.len;k.x-=Math.cos(k.h)*.36*L;k.z-=Math.sin(k.h)*.36*L;k.h+=Math.PI;k.dir=to;k.loose=false;k.held=0;k.went=0;return true}
function step(k,gas,steer,dt){let c=k.car,say=e=>k.events.push(e);k.time+=dt;k.gas=gas;k.steer+=(steer-k.steer)*Math.min(1,11*dt);
  let gone=k.tyre.filter(t=>t>=1).length,bite=[1,.8,.45][gone];
  // Tyres let go above a bit under half throttle, and stay lit until you nearly lift.
  k.held=gas>(c.awd?.6:.42)?k.held+dt:0;if(!k.loose&&k.held>.12)k.loose=true;if(k.loose&&gas<.2)k.loose=false;
  let speed=Math.hypot(k.vx,k.vz),want=k.loose?2100+gas*(c.limit+300-2100):Math.max(900+gas*2300,speed*230);
  k.rpm+=(want-k.rpm)*Math.min(1,(want>k.rpm?6.5:3.6)*dt);k.cut-=dt;if(k.rpm>=c.limit){k.rpm-=420;k.cut=.07}
  // Where it goes. The car swings about a point just behind the front wheels, and slides on whatever speed it has.
  let fx=Math.cos(k.h),fz=Math.sin(k.h),vf=k.vx*fx+k.vz*fz,vr=-k.vx*fz+k.vz*fx;
  let tail=pushing(k),swing=k.steer*k.dir*(k.loose?c.turn*(.62+.38*gas)*(c.awd?.82:tail?1:.3):Math.min(1.5,Math.abs(vf)*.42));k.yaw+=(swing-k.yaw)*Math.min(1,(k.loose?4.2:8)*dt);k.h+=k.yaw*dt;
  vf+=(k.loose?c.push*bite*(.35+.65*gas):vf<2+gas*9?4*gas:0)*dt;vf-=vf*(k.loose?.3:gas<.05?1.1:.35)*dt;
  let grip=(k.loose?tail?2.7:4.5:9)*dt;vr-=Math.sign(vr)*Math.min(Math.abs(vr),grip);
  fx=Math.cos(k.h-k.yaw*dt);fz=Math.sin(k.h-k.yaw*dt);k.vx=fx*vf-fz*vr;k.vz=fz*vf+fx*vr;k.x+=k.vx*dt;k.z+=k.vz*dt;
  k.spinA=(k.spinA||0)+k.dir*(k.loose?k.rpm/90:speed*3)*dt;k.freeA=(k.freeA||0)+k.dir*speed*3*dt;
  // Walls: test the nose and tail corners.
  let open=k.time>=PAD.open,L=c.len,hit=0,hx=Math.cos(k.h),hz=Math.sin(k.h);
  for(let a of[.32*L,-.68*L])for(let s of[-.82,.82]){let px=k.x+hx*a-hz*s,pz=k.z+hz*a+hx*s,vx=k.vx-k.yaw*(pz-k.z),vz=k.vz+k.yaw*(px-k.x);
    if(Math.abs(pz)>PAD.z&&Math.abs(px)<PAD.x+.5){let o=Math.sign(pz);hit=Math.max(hit,vz*o);k.z-=o*(Math.abs(pz)-PAD.z);if(k.vz*o>-.6)k.vz=-o*Math.max(.6,Math.abs(k.vz)*.3);if(vz*o>0)k.yaw*=.8}
    if(Math.abs(px)>PAD.x&&!(open&&px>0&&Math.abs(k.z)<PAD.gate)){let o=Math.sign(px);hit=Math.max(hit,vx*o);k.x-=o*(Math.abs(px)-PAD.x);if(k.vx*o>-.6)k.vx=-o*Math.max(.6,Math.abs(k.vx)*.3);if(vx*o>0)k.yaw*=.8}}
  if(hit>1.1&&k.time-k.hitAt>1.4){k.hits++;k.hitAt=k.time;k.crowd=Math.min(100,k.crowd+8);say({t:'wall',v:hit})}
  if(k.dir<0&&!c.fwd&&k.went>=0){k.went+=speed*dt;if(k.went>1.2){k.went=-1;k.backs++;say({t:'back'})}}
  // Smoke, tyres and heat.
  let make=k.loose?clamp((k.rpm-2300)/(c.limit-2600))*c.smoke*[1,.75,.15][gone]:0;k.smoke+=(make-k.smoke)*Math.min(1,(make>k.smoke?5:2.6)*dt);
  if(k.loose)for(let i of[0,1])if(k.tyre[i]<1){let lean=1+(i?-1:1)*k.steer*.38;k.tyre[i]+=make*.0178*lean*(gone?1.5:1)*dt;if(k.tyre[i]>=1){k.tyre[i]=1;k.fresh=5;k.crowd=Math.min(100,k.crowd+25);say({t:'pop',i})}}
  k.temp+=(3.05*c.heat*(k.rpm/c.limit)**2.1*(.35+.65*gas)*(k.cut>0?1.15:1)-COOL[k.rad]*(k.temp-38)*(1+speed*.02))*dt;
  if(k.temp>=BOIL)k.over='boil';
  // What the judges and the crowd make of it.
  if(k.smoke>.25&&k.first===null){k.first=k.time;say({t:'lit'})}
  if(k.first!==null&&gone<2){k.sum+=k.smoke*dt;k.on+=dt;if(k.smoke<.2){if(!k.low){k.low=true;k.lapses++}k.lapse+=dt}else k.low=false}
  let d=k.loose&&Math.abs(k.yaw)>1?Math.sign(k.yaw):0;if(d){if(d!==k.way){k.way=d;k.spin=0;k.told=false}k.spin+=Math.abs(k.yaw)*dt;k.rot[d>0?1:0]+=Math.abs(k.yaw)*dt;if(k.spin>2.6&&!k.told){k.told=true;if(k.last&&k.last!==d){k.swaps++;k.fresh=3;say({t:'swap'})}k.last=d}}
  let room=PAD.z-Math.abs(k.z-hz*.18*L)-(Math.abs(hz)*L/2+Math.abs(hx)*.85),near=k.loose&&k.z<0&&room<1.5&&room>0&&k.smoke>.3;if(near){k.close+=dt;k.fresh=Math.max(k.fresh,1.5);if(!k.closeNow&&k.time-(k.closeAt||-9)>6){k.closeAt=k.time;say({t:'close'})}}k.closeNow=near;
  if(k.smoke>.25)k.cells.add(Math.floor((k.x+PAD.x)/7)+','+Math.floor((k.z+PAD.z)/6.4));if(k.time<8)k.entry=Math.max(k.entry,speed);
  k.fresh=Math.max(0,k.fresh-dt*.45);let mood=100*clamp(.05+.34*k.smoke+.1*(k.rpm/c.limit)+.3*Math.min(1,k.fresh)+(near?.24:0)-(gone===2?.05:0));k.crowd+=(mood-k.crowd)*Math.min(1,(mood>k.crowd?.55:.38)*dt);k.peak=Math.max(k.peak,k.crowd);
  k.still=!k.loose&&speed<.7&&k.first!==null?k.still+dt:0;if(k.still>1.3){k.still=-9;k.stops++;say({t:'stop'})}
  if(open&&!k.gate){k.gate=true;say({t:'gate'})}if(k.x>PAD.x+2.5)k.over='out';if(k.time>PAD.most&&!k.over)k.over='flag'}
// Marked the way a real burnout comp does it: 10, 20, 20 and 50, then deductions.
function judge(k){let n=v=>Math.round(v),on=Math.max(1,k.on),late=k.first===null?9:k.first,instant=n(10*clamp(1-(late-.9)/4)),
  long=clamp(k.time/45),constant=n(20*long*clamp(1-k.lapse/on*2.2-k.lapses*.07)),volume=n(20*long*clamp(k.sum/on/.72)),
  less=Math.min(...k.rot),skill=n(12*clamp((k.entry-2)/5)+14*clamp(less/14)*.5+14*.5*clamp(k.swaps/5)+12*clamp((k.cells.size-2)/9)+12*clamp(k.close/5));
  if(k.first===null)constant=volume=skill=0;
  let off=[],add=(l,c)=>c&&off.push([l,c*10]);if(k.time<60)add('Short run',Math.min(4,Math.ceil((60-k.time)/5)));add('Touched the wall',k.hits);add('Stopped',k.stops);add('Reversed',k.backs);add('Didn’t drive off',k.over==='out'?0:1);add('Tyre still up',k.tyre.filter(t=>t<1).length);
  let total=Math.max(0,instant+constant+volume+skill-off.reduce((a,b)=>a+b[1],0));return {instant,constant,volume,skill,off,total,dnf:k.time<40}}
const LABEL='Burnouts',CAM={x:-15,y:8.2,z:19,p:.36};
const CSS=`#clock{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;min-width:66px;text-align:center;line-height:1.5}
#crowdBox{flex:1;display:flex;flex-direction:column;justify-content:center;font-size:13px;gap:4px;line-height:1.2}
#crowdBar{height:8px;border-radius:4px;background:#343d49;overflow:hidden}#crowdBar i{display:block;height:100%;width:0;background:var(--accent)}
#gear{grid-area:gear;justify-self:center;display:flex;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#0b0d11;touch-action:none}#gear button{border:0;background:none;min-width:92px;height:44px;font-weight:800;font-size:17px;color:var(--muted)}#gear button[aria-pressed=true]{background:var(--accent);color:#15120a}
#deck{flex:none;display:grid;grid-template:"dash dash" auto "gear gear" 46px "steer gas" 132px/1fr 104px;gap:10px;padding:8px 12px 14px;background:linear-gradient(#1b1f26,#0e1116);border-top:3px solid #07080a}
#dash{grid-area:dash;width:100%;max-width:440px;margin:auto;display:block}
#steer{grid-area:steer}#gas{grid-area:gas;overflow:hidden}
#steer::before{content:"";position:absolute;left:16px;right:16px;top:50%;height:4px;margin-top:-2px;border-radius:2px;background:var(--line)}
#steer::after{content:"";position:absolute;left:50%;top:calc(50% - 12px);width:2px;height:24px;margin-left:-1px;background:#5d6876}
#knob{position:absolute;z-index:1;left:50%;top:50%;width:72px;height:72px;margin:-36px;border-radius:50%;background:radial-gradient(#e2951a 34%,#ffb02e 36%);box-shadow:0 4px 10px #000a;pointer-events:none}
#gasFill{position:absolute;inset:auto 0 0;height:0;background:linear-gradient(#ff6b3d,#ffb02e)}
#gas span,#steer span{position:absolute;left:0;right:0;bottom:7px;text-align:center;font-size:13px;color:var(--muted);pointer-events:none}#gas span{color:#fff;text-shadow:0 1px 3px #000}
@media (min-aspect-ratio:1/1){#deck{grid-template:"steer dash gas" 112px "steer gear gas" 46px/minmax(120px,1fr) minmax(0,440px) 130px}#dash{height:112px}}
@media (max-height:620px) and (max-aspect-ratio:1/1){#deck{grid-template-rows:auto 44px 100px;gap:6px}#gear button{height:42px}#dash{max-width:300px}#knob{width:60px;height:60px;margin:-30px}}
@media (max-height:480px) and (min-aspect-ratio:1/1){#deck{grid-template-rows:76px 44px;gap:4px;padding-block:5px}#dash{height:76px}}`;
const MARKUP=`<div id="app">
<div id="view"><canvas id="scene" aria-label="Burnout pad seen from the near grandstand"></canvas>
<div id="hud"><div id="clock">0.0</div><div id="crowdBox"><span id="crowdWord">Crowd</span><div id="crowdBar"><i></i></div></div><button id="mute" type="button" aria-pressed="true">Sound on</button></div>
<div id="call" role="status"></div>
</div>
<div id="deck"><canvas id="dash" aria-hidden="true"></canvas>
<div id="gear" role="group" aria-label="Gear. The R key swaps it."><button type="button" data-g="1" aria-pressed="true">1st</button><button type="button" data-g="-1" aria-pressed="false">R</button></div>
<div id="steer" class="ctl" role="application" aria-label="Steering. Left and right arrow keys also work."><i id="knob"></i><span>Steer</span></div>
<div id="gas" class="ctl" role="application" aria-label="Throttle. The up arrow key also works."><i id="gasFill"></i><span>Throttle</span></div>
</div>
<div id="menu"><section id="card" aria-labelledby="title"><h1 id="title"></h1><p id="tip"></p><div id="ride"></div><div id="sheet" hidden></div><button id="go" type="button"></button><button id="back" type="button">Not yet</button></section></div></div>`;
function open(game){const page=NatsKit.mount(LABEL,CSS,MARKUP);if(!page)return false;const $=page.$,addEventListener=page.on,requestAnimationFrame=page.frame,view=$('view'),cv=$('scene'),kit=NatsKit.scene(cv,CAM),{g,cam,still,proj,poly,drawCar}=kit,{puff,folk}=NatsKit.sprites(),mix=NatsKit.mix;let W=1,H=1;
let on=gameAudio.soundOn(),au=null;async function wake(){if(!au)au=await NatsKit.voice(page,on)}const burst=(...a)=>NatsKit.burst(au,...a),whoop=()=>NatsKit.whoop(au),beep=(...a)=>NatsKit.beep(au,...a);$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);$('mute').onclick=()=>{on=!on;$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);if(au)au.vol.gain.value=on?.8:0};
// ---------- The pad: rubber stays down between runs ----------
const PX=22,floor=document.createElement('canvas'),fg=floor.getContext('2d'),EX=30,EZ=13;floor.width=EX*2*PX;floor.height=EZ*2*PX;
{fg.setTransform(PX,0,0,PX,EX*PX,EZ*PX);fg.fillStyle='#7f7a6d';fg.fillRect(-EX,-EZ,EX*2,EZ*2);fg.fillStyle='#a19c92';fg.fillRect(-PAD.x,-PAD.z,PAD.x*2,PAD.z*2);fg.fillStyle='#8f8a80';fg.fillRect(PAD.x,-PAD.gate,9,PAD.gate*2);
 for(let i=0;i<9000;i++){fg.fillStyle=Math.random()>.5?'#ffffff12':'#00000014';fg.fillRect((Math.random()*2-1)*PAD.x,(Math.random()*2-1)*PAD.z,.12,.12)}
 fg.strokeStyle='#0000002e';fg.lineWidth=.07;for(let x=-14;x<=14;x+=7){fg.beginPath();fg.moveTo(x,-PAD.z);fg.lineTo(x,PAD.z);fg.stroke()}
 for(let i=0;i<34;i++){fg.strokeStyle=`rgba(20,19,20,${.05+Math.random()*.1})`;fg.lineWidth=.24;let x=(Math.random()*2-1)*14,z=(Math.random()*2-1)*5,r=1.6+Math.random()*2.2,a=Math.random()*7;fg.beginPath();fg.arc(x,z,r,a,a+2+Math.random()*4);fg.stroke();fg.beginPath();fg.arc(x,z,r+1.4,a,a+2+Math.random()*4);fg.stroke()}}
const crowd=[];for(let r=0;r<6;r++)for(let x=-34;x<34;x+=.82)if(Math.random()<.93)crowd.push({x:x+Math.random()*.3,y:.7+r*.72,z:-PAD.z-2.2-r*.95,n:Math.floor(Math.random()*16),ph:Math.random()*TAU,sp:.8+Math.random()*.6,keen:Math.random()});crowd.sort((a,b)=>a.z-b.z);
const dash=$('dash'),dg=dash.getContext('2d'),SPEC=game.car;let ease=1,slow=.016,run=newRun(SPEC),mode='menu',bits=[],owed=0,then=0,shown=0,lastMark=null,jolt=0;
function wallRun(x0,x1,z,front,signs){let h=1.05,a=proj(x0,0,z),b=proj(x1,0,z),c=proj(x1,h,z),d=proj(x0,h,z);poly([a,b,c,d],front?'#cfcbc2':'#d9d5cb');poly([d,c,[c[0],c[1]+c[2]*.2],[d[0],d[1]+d[2]*.2]],'#d8362f');
  if(signs)signs.forEach((t,i)=>{let x=-17+i*8.5,p=proj(x,.42,z),w=p[2];if(p[0]<-w*5||p[0]>W+w*5)return;g.fillStyle=i%2?'#16181d':'#ffb02e';g.fillRect(p[0]-w*3.6,p[1]-w*.33,w*7.2,w*.66);g.fillStyle=i%2?'#ffb02e':'#16181d';g.font=`800 ${w*.5}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,p[0],p[1]+w*.02,w*6.8)})}
const SIGNS=['Speed Shop','Down Under Nats','Trading Post','Nev\'s Wreckers','Speed Shop'];
function paint(){cam.s=Math.sin(cam.p);cam.c=Math.cos(cam.p);let D=cv.width/W,sx=0,sy=0;if(!still&&mode==='run'){let q=(run.smoke*.8+jolt*6);sx=(Math.random()-.5)*q;sy=(Math.random()-.5)*q}g.setTransform(D,0,0,D,sx*D,sy*D);
  // Late afternoon over the hills.
  let far=proj(0,0,-60)[1],sky=g.createLinearGradient(0,0,0,Math.max(1,far));sky.addColorStop(0,'#5d8fb8');sky.addColorStop(.65,'#e8b98a');sky.addColorStop(1,'#f3cf9c');g.fillStyle=sky;g.fillRect(-9,-9,W+18,H+18);
  let hill=(off,hgt,col,par)=>{g.fillStyle=col;g.beginPath();g.moveTo(-9,H);for(let x=-9;x<=W+9;x+=9){let w=(x+cam.x*par)/W*3+off;g.lineTo(x,far-hgt*(.55+.3*Math.sin(w*1.7)+.15*Math.sin(w*4.1)))}g.lineTo(W+9,H);g.fill()};hill(0,H*.2,'#6f86a0',3);
  hill(2,H*.13,'#5d7058',5);
  // Grandstand and people.
  let z0=-PAD.z-1.6;poly([proj(-36,0,z0),proj(36,0,z0),proj(36,5,z0-6.5),proj(-36,5,z0-6.5)],'#454a52');for(let r=0;r<7;r++){let y=.5+r*.72,z=z0-r*.95,a=proj(-36,y,z),b=proj(36,y,z),c=proj(36,y-.75,z),d=proj(-36,y-.75,z);poly([a,b,c,d],r%2?'#4c5058':'#5a5f68')}
  {let y=6.6,z=z0-7,e=proj(-36,y,z),f=proj(36,y,z),h=proj(36,y+.45,z+5),i=proj(-36,y+.45,z+5);poly([e,f,h,i],'#30353d');for(let x=-32;x<=32;x+=8)poly([proj(x,4.6,z),proj(x,6.7,z)],null,'#262a31',3)}
  let love=run.crowd/100,t=shown;for(let p of crowd){let q=proj(p.x,p.y,p.z);if(q[0]<-20||q[0]>W+20)continue;let wild=clamp(love*1.35-p.keen*.55),up=wild>.38,b=still?0:Math.abs(Math.sin(t*(3+wild*5)*p.sp+p.ph))*.34*wild,w=q[2]*.78,h=q[2]*1.3;g.drawImage(folk[p.n*2+(up?1:0)],q[0]-w/2,q[1]-h-b*q[2],w,h)}
  // Ground, one screen row at a time so the rubber lies in perspective.
  let y0=Math.max(0,Math.floor(proj(0,0,-PAD.z-1.2)[1]));for(let y=y0;y<H+4;y+=2){let q=(cam.mid-(y+1))/cam.f,dz=cam.y*(cam.c+q*cam.s)/(cam.s-q*cam.c),z=cam.z-dz,k=cam.f/(dz*cam.c+cam.y*cam.s),v=(z+EZ)*PX;if(v<0||v>=floor.height-1){g.fillStyle='#6f7a4d';g.fillRect(-9,y,W+18,2.6);continue}g.fillStyle='#7f7a6d';g.fillRect(-9,y,W+18,2.6);let sh=clamp(2.2*dz*dz/(cam.f*cam.y)*PX,1,14);g.drawImage(floor,0,Math.min(v,floor.height-sh-1),floor.width,sh,W/2+(-EX-cam.x)*k,y,EX*2*k,2.6)}
  wallRun(-PAD.x,PAD.x,-PAD.z,false,SIGNS);
  for(let s of[-1,1]){let e=(z1,z2)=>{let a=proj(s*PAD.x,0,z1),b=proj(s*PAD.x,0,z2),c=proj(s*PAD.x,1.05,z2),d=proj(s*PAD.x,1.05,z1);poly([a,b,c,d],'#bdb9b0');poly([d,c,[c[0],c[1]+c[2]*.2],[d[0],d[1]+d[2]*.2]],'#d8362f')};if(s<0)e(-PAD.z,PAD.z);else{e(-PAD.z,-PAD.gate);let open=run.time>=PAD.open;if(!open){let a=proj(PAD.x,.75,-PAD.gate),b=proj(PAD.x,.75,PAD.gate);poly([a,b],null,'#fff',4);g.setLineDash([9,9]);poly([a,b],null,'#d8362f',4);g.setLineDash([])}e(PAD.gate,PAD.z);
    for(let z of[-PAD.gate,PAD.gate]){let a=proj(PAD.x,0,z),b=proj(PAD.x,3,z);poly([a,b],null,'#30353d',4);g.fillStyle=open?'#6ee7a5':'#ff5a4d';g.beginPath();g.arc(b[0],b[1],b[2]*.26,0,7);g.fill()}}}
  let cz=run.z-Math.sin(run.h)*.8,mid=proj(run.x-Math.cos(run.h)*.8,.6,cz),cloud=(p,front)=>{let q=proj(p.x,p.y,p.z),r=p.r*q[2]*2.3,age=1-p.life/p.full;g.globalAlpha=p.a*(front&&Math.hypot(q[0]-mid[0],q[1]-mid[1])<r*.42+mid[2]*2.2?.17:1)*Math.min(1,age*7)*Math.min(1,p.life/p.full*1.6);g.drawImage(puff[p.n],q[0]-r/2,q[1]-r/2,r,r)};
  for(let p of bits)if(p.z<cz)cloud(p);g.globalAlpha=1;drawCar(run);for(let p of bits)if(p.z>=cz)cloud(p,true);g.globalAlpha=1;
  if(run.smoke>.35)drawCar(run,true);
  if(cam.z>PAD.z+2)wallRun(-PAD.x,PAD.x,PAD.z,true);
  g.setTransform(1,0,0,1,0,0)}
// ---------- Dash ----------
function drawDash(){let w=440,h=150,k=dash.width/dash.clientWidth,s=Math.min(dash.clientWidth/w,dash.clientHeight/h);dg.setTransform(1,0,0,1,0,0);dg.clearRect(0,0,dash.width,dash.height);dg.setTransform(k*s,0,0,k*s,k*(dash.clientWidth-w*s)/2,0);
  let top=8000,m=[];for(let i=0;i<=8;i++)m.push([i/8,i]);NatsKit.dial(dg,78,75,72,run.rpm/top,{marks:m,red:run.car.limit/top,name:'rpm × 1000',size:.21,hot:run.cut>0});
  let q=t=>(t-60)/70,warn=run.temp>108&&(still||Math.sin(shown*14)>-.2);NatsKit.dial(dg,236,75,72,q(run.temp),{marks:[[q(60),60],[q(80),80],[q(100),100],[q(120),120]],red:q(114),name:'coolant °C',size:.22,hot:warn});
  dg.font='600 13px system-ui,sans-serif';dg.textAlign='center';dg.fillStyle='#9aa7b4';dg.fillText(run.car.fwd?'Front tyres':'Rear tyres',381,140);
  run.tyre.forEach((t,i)=>{let x=345+i*44;dg.fillStyle='#0b0d11';dg.beginPath();dg.roundRect(x,8,28,112,8);dg.fill();dg.strokeStyle='#3a424e';dg.lineWidth=2;dg.stroke();if(t<1){let l=(1-t)*106;dg.fillStyle=t>.8?'#ff6b6b':'#6c7683';dg.beginPath();dg.roundRect(x+3,117-l,22,l,Math.min(6,l/2));dg.fill()}else{dg.fillStyle='#ffb02e';dg.font='800 13px system-ui,sans-serif';dg.fillText('Pop',x+14,64)}})}
function size(){W=Math.max(1,view.clientWidth);H=Math.max(1,view.clientHeight);kit.size(W);let D=Math.min(1.6,devicePixelRatio||1)*ease;cv.width=W*D;cv.height=H*D;cam.f=Math.max(Math.min(W*1.12,H*1.75),H*.95);cam.mid=H*.5;let d=Math.min(2,devicePixelRatio||1);if(getComputedStyle(dash).height){let landscape=matchMedia('(min-aspect-ratio:1/1)').matches;if(!landscape)dash.style.height=dash.clientWidth*150/440+'px';else dash.style.height=''}dash.width=dash.clientWidth*d;dash.height=dash.clientHeight*d;paint();drawDash()}

// ---------- Sound, made on the spot ----------
function hum(){if(!au)return;let t=au.c.currentTime,k=run,live=mode==='run'||mode==='flag',c=k.car,r=k.rpm/c.limit,f=k.rpm/120*c.cyl,s=(p,v,q=.04)=>p.setTargetAtTime(v,t,q);
  for(let o of au.osc)s(o.o.frequency,f*o.r,.025);s(au.lp.frequency,260+r*900+k.gas*1900);s(au.eng.gain,live?(k.cut>0?.05:.13+.2*k.gas*r+.05*r):0,k.cut>0?.006:.03);s(au.wh.frequency,2600+r*6200);s(au.wv.gain,live&&c.turbo?.016*k.gas*r:0,.12);
  let q=live?k.smoke:0,wob=Math.sin(t*37)*40+Math.sin(t*11)*70;s(au.sq[0].f,760+r*330+wob);s(au.sq[1].f,1130+r*420-wob);s(au.sq[0].v,q*.035);s(au.sq[1].v,q*.022);s(au.hiss.v,q*.07);s(au.low.v,q*.16);s(au.steam.v,live?clamp((k.temp-112)/10)*.09:mode==='boil'?.16:0,.2);
  let love=k.crowd/100;s(au.roar.v,(mode==='menu'?.015:.02+love*love*.3)*(1+.18*Math.sin(t*5.3)*love),.18);s(au.roar.b.frequency,780+love*420,.3)}
// ---------- Controls: steer with one thumb, throttle with the other ----------
let input={gas:0,steer:0},keys={},soft={gas:0,steer:0};
function pad(el,fn,off){let id=null;el.addEventListener('pointerdown',e=>{e.preventDefault();id=e.pointerId;try{el.setPointerCapture(id)}catch{}fn(e)});el.addEventListener('pointermove',e=>{if(e.pointerId===id)fn(e)});for(let n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,e=>{if(e.pointerId===id){id=null;off()}});el.addEventListener('contextmenu',e=>e.preventDefault())}
pad($('steer'),e=>{let r=$('steer').getBoundingClientRect(),v=clamp((e.clientX-r.left-r.width/2)/(r.width/2-34),-1,1);input.steer=Math.sign(v)*Math.max(0,Math.abs(v)-.06)/.94},()=>input.steer=0);
pad($('gas'),e=>{let r=$('gas').getBoundingClientRect();input.gas=clamp((r.bottom-12-e.clientY)/(r.height-30))},()=>input.gas=0);
function showGear(){for(let b of $('gear').children)b.setAttribute('aria-pressed',+b.dataset.g===run.dir)}
function pickGear(to){if(mode!=='run'&&mode!=='flag')return;if(to===run.dir){wantGear=0;return}wantGear=to;if(!tryGear()){burst(1700,.28,.45);call('Crunch! Ease off')}}
// A tap made too early is kept, and goes in as soon as the car has slowed enough.
let wantGear=0;function tryGear(){if(!wantGear||!shift(run,wantGear))return false;wantGear=0;lastMark=null;burst(240,.09,.35,'lowpass');showGear();return true}
// Pointer down, not click, so it works while your other thumb is still steering.
for(let b of $('gear').children){b.addEventListener('pointerdown',e=>{e.preventDefault();pickGear(+b.dataset.g)});b.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();pickGear(+b.dataset.g)}})}
addEventListener('keydown',e=>{if(e.code==='KeyR'&&!e.repeat)pickGear(-run.dir)});
const KEYS={ArrowUp:'u',KeyW:'u',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
addEventListener('keydown',e=>{let k=KEYS[e.code];if(k&&mode!=='menu'){keys[k]=true;e.preventDefault()}});addEventListener('keyup',e=>{let k=KEYS[e.code];if(k)keys[k]=false});addEventListener('blur',()=>keys={});
// The up key builds and bleeds throttle slowly, so tapping it holds part throttle.
function readKeys(dt){let a=keys.u||keys.l||keys.r;if(!a&&!soft.live)return;soft.gas=clamp(soft.gas+(keys.u?2:-1.3)*dt);let w=(keys.r?1:0)-(keys.l?1:0);soft.steer+=(w-soft.steer)*Math.min(1,9*dt);soft.live=a||soft.gas>.01||Math.abs(soft.steer)>.02;input.gas=soft.gas;input.steer=soft.live?soft.steer:0}

// ---------- Play ----------
let flagIn=0;function call(t){let e=$('call');e.textContent=t;e.className='on';clearTimeout(call.t);call.t=setTimeout(()=>e.className='',1700)}
const SAY={swap:['Changes direction!','Other way!','Back the other way!'],close:['Right on the wall!','Kissing the wall!'],lit:['She’s lit!'],back:['Reversing! That’ll cost']};
function heard(e){if(e.t==='pop'){burst(500,.5,1.1,'lowpass');burst(1800,.18,.8);whoop();jolt=1;call(run.tyre.every(t=>t>=1)?'Both gone!':'Bang! There’s one');for(let i=0;i<14;i++)smokeAt(e.i,2.2,true)}
  else if(e.t==='wall'){burst(170,.35,1,'lowpass');jolt=.8;call('Touched the wall')}else if(e.t==='gate')call(run.tyre.every(t=>t>=1)?'Gate’s open. Bring it home':'Gate’s open');else if(e.t==='stop')call('Keep it moving');
  else{let l=SAY[e.t];call(l[Math.floor(Math.random()*l.length)]);if(e.t!=='lit'&&e.t!=='back')whoop()}}
function smokeAt(i,force=1,fast){let L=run.car.len,fx=Math.cos(run.h),fz=Math.sin(run.h),s=(i?.75:-.75)*run.dir,a=(pushing(run)?-.47:.11)*L,l=(2.8+Math.random()*2)*(fast?.7:1);bits.push({x:run.x+fx*a-fz*s,y:.25,z:run.z+fz*a+fx*s,vx:run.vx*.3-fx*(2.4+Math.random()*2)*force+(Math.random()-.5)*1.6,vy:.55+Math.random()*.9,vz:run.vz*.3-fz*(2.4+Math.random()*2)*force+(Math.random()-.5)*1.6,r:.45,life:l,full:l,a:.5+.4*run.smoke,n:Math.floor(Math.random()*3)})}
let due=0;function drift(dt){due+=(mode==='run'?run.smoke:0)*62*ease*dt;while(due>1){due--;let up=[0,1].filter(i=>run.tyre[i]<1);if(bits.length<300)smokeAt(up.length?up[Math.floor(Math.random()*up.length)]:Math.random()>.5?1:0)}
  if((mode==='run'&&run.temp>112||mode==='boil')&&Math.random()<dt*(mode==='boil'?40:(run.temp-110)*2.4)){let L=run.car.len,a=(run.dir>0?.3:-.66)*L,l=1.4;bits.push({x:run.x+Math.cos(run.h)*a*.9,y:.9,z:run.z+Math.sin(run.h)*a*.9,vx:(Math.random()-.5),vy:2.2,vz:(Math.random()-.5),r:.25,life:l,full:l,a:.9,n:0})}
  for(let p of bits){p.life-=dt;let q=Math.exp(-1.7*dt);p.vx=p.vx*q+.35*(1-q);p.vz=p.vz*q-1.15*(1-q);p.vy*=Math.exp(-.35*dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=(.95+.3*p.vy)*dt}bits=bits.filter(p=>p.life>0)}
function mark(){let k=run,L=k.car.len,fx=Math.cos(k.h),fz=Math.sin(k.h),e=pushing(k)?-.47:.11,now=[-.75,.75].map(w=>{let s=w*k.dir;return [k.x+fx*e*L-fz*s,k.z+fz*e*L+fx*s]});if(k.loose&&lastMark){fg.lineCap='round';now.forEach((p,i)=>{let flatT=k.tyre[i]>=1;fg.strokeStyle=flatT?'rgba(225,225,225,.25)':`rgba(12,11,13,${.1+.2*k.smoke})`;fg.lineWidth=flatT?.08:.25;fg.beginPath();fg.moveTo(...lastMark[i]);fg.lineTo(...p);fg.stroke()})}lastMark=now}
function look(dt){let menu=mode==='menu',tx=clamp(run.x+run.vx*.45,-15,16.5),tz=menu?17.5:16+run.z*.55,q=dt?1-Math.exp(-3.2*dt):1;cam.x+=(tx-cam.x)*q;cam.z+=(tz-cam.z)*q}
function start(){wake();run=newRun(SPEC);bits=[];lastMark=null;wantGear=0;showGear();$('menu').hidden=true;mode='flag';flagIn=1.7;input={gas:0,steer:0};soft={gas:0,steer:0};keys={};look(0);call('Wait for the flag');$('go').blur()}
function end(){let why=run.over;mode=why==='boil'?'boil':'done';if(why==='boil'){burst(900,.4,.9);jolt=1;call('Hose has let go!')}else if(why==='out'){call('That’s the way!');whoop()}else call('They’ve waved you off');setTimeout(sheet,why==='boil'?2600:1500)}
function hint(k,j){if(k.over==='boil')return 'Ease off when the needle gets past 110. A short breather costs less than a tow.';if(k.car.fwd&&k.swaps<1&&k.rot[0]+k.rot[1]<3)return 'Front drive only swings in reverse.';if(k.first===null)return 'It never lit up. Give it more than half throttle.';if(k.over==='flag')return 'The gate opens at a minute. Head right to leave.';if(k.hits>1)return 'The wall was the difference today.';if(k.swaps<3)return 'All one way. The judges like to see it change direction.';if(k.tyre.some(t=>t<1))return 'There was tread left on it.';if(k.close<2)return 'Tidy, but the front row wanted it closer.';if(k.cells.size<8)return 'Good skid. Use more of the pad.';return 'That’s how it’s done.'}
function sheet(){let j=judge(run),said=game.result({score:j.dnf?0:j.total,dnf:j.dnf,popped:run.tyre.filter(t=>t>=1).length,boiled:run.over==='boil',temp:run.temp,hits:run.hits,peak:run.peak})||{};ended=true;
  let row=(l,v,c='')=>`<div class="${c}"><span>${l}</span><span>${v}</span></div>`;$('sheet').className='long';$('sheet').innerHTML=row('Instant smoke',j.instant+' / 10')+row('Constant smoke',j.constant+' / 20')+row('Volume of smoke',j.volume+' / 20')+row('Driver skill',j.skill+' / 50')+j.off.map(([l,v])=>row(l,'−'+v,'minus')).join('')+row(j.dnf?'Under 40 seconds':'Total',j.dnf?'DNF':j.total,'total');
  mode='menu';$('title').textContent=said.title||'Judges’ sheet';$('tip').textContent=[said.note,hint(run,j)].filter(Boolean).join(' ');$('ride').innerHTML='';$('sheet').hidden=false;$('go').textContent='Back to the pits';$('back').hidden=true;$('menu').hidden=false}
function setup(){$('title').textContent='Burnouts';$('tip').textContent='Smoke from the flag, last a minute, pop both tyres, then drive out the gate. Don’t cook it.';$('ride').innerHTML=`${carThumb(game.car.id)}<span>${esc(game.car.name)}<small>${game.car.line}</small></span>`;$('sheet').hidden=true;$('go').textContent='Roll out';$('back').hidden=false;$('menu').hidden=false}
let ended=false;function leave(){let done=ended;page.close();game.onClose(done)}$('back').onclick=leave;
$('go').onclick=()=>{if(ended)return leave();if(game.begin())start()};
const MOODS=[[22,'Crowd: checking phones'],[42,'Crowd: watching'],[62,'Crowd: on their feet'],[80,'Crowd: loud'],[101,'Crowd: going off']];
function frame(ts){let dt=Math.min(.05,(ts-then)/1000||0);then=ts;shown+=dt;if(mode==='run'){slow+=(dt-slow)*.03;if(slow>.027&&ease>.5){ease-=.25;slow=.016;size()}}readKeys(dt);jolt=Math.max(0,jolt-dt*3);
  if(mode==='flag'){flagIn-=dt;run.gas=input.gas;run.rpm+=(950+input.gas*1500-run.rpm)*Math.min(1,6*dt);if(flagIn<=0){mode='run';call('Go!');whoop()}}
  if(mode==='run'){tryGear();owed+=dt;while(owed>=1/120&&mode==='run'){step(run,input.gas,input.steer,1/120);owed-=1/120;for(let e of run.events.splice(0))heard(e);if(run.over)end()}mark()}
  else if(mode==='done'){run.x+=Math.max(1.5,run.vx)*dt;run.rpm+=(1400-run.rpm)*2*dt;run.smoke*=1-dt}
  else if(mode==='boil'){run.rpm*=1-2*dt;run.smoke*=1-2*dt;run.crowd*=1-.3*dt}
  else if(mode==='menu')run.crowd+=(16-run.crowd)*Math.min(1,.5*dt);
  look(dt);drift(dt);hum();paint();drawDash();
  let live=mode==='run'?input:{gas:mode==='flag'?input.gas:0,steer:mode==='flag'?input.steer:0};$('knob').style.transform=`translateX(${live.steer*($('steer').clientWidth/2-40)}px)`;$('gasFill').style.height=live.gas*100+'%';$('clock').textContent=run.time.toFixed(1);$('crowdBar').firstElementChild.style.width=run.crowd+'%';let w=MOODS.find(m=>run.crowd<m[0])[1];if($('crowdWord').textContent!==w)$('crowdWord').textContent=w;
  requestAnimationFrame(frame)}
kit.size(1);setup();showGear();look(0);size();page.watch(view,size);requestAnimationFrame(frame);
return true}
return {open,newRun,step,shift,judge,PAD}})();
