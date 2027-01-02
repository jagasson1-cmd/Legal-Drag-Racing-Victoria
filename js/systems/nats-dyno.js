// Down Under Nationals: the dyno comp. Mixture, timing and boost against a four-gas analyser, and three pulls to find more than it came with.
// NatsDyno.open(game) lays it over the page. It never reads or changes the save: js/systems/nats.js says which car, and is told how it went.
// game: car (from natsSpec), begin() once the player commits, result(outcome) returning {title,note} for the sheet, and onClose(). Classic script: loads after nats-kit.js.
// practice: in Nev's workshop, for as long as you like. week: in there too, but three pulls on an engine rolled from its own numbers, so it is the same one for everybody. more: extra buttons for the first page, as [text, action, leaves]. best(gain) hears every pull that beats the last.
const NatsDyno=(()=>{
// The car, from natsSpec. fuel: 'carb' or 'efi'. ecu: it has a computer that can be tuned. hp: the figure the owner already knows. boost: factory psi, if a turbo makes it.
const MIX=.02,CUT=4,PULLS=3,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;

// ---------- The engine. No drawing or sound in here, so it can be tested on its own ----------
// mix, adv and psi are changes from how the car arrived. Hidden for the day: how far out the mixture is, how much timing it wants, and how close it is to pinging.
function newEngine(car,ecu=car.ecu,rnd=Math.random){let t=!!car.boost,side=rnd()<.5?-1:1;return {car,ecu,mix:0,adv:0,psi:0,hurt:car.hurt||0,heat:car.hot||0,blown:false,lam0:(t?.8:.87)+(ecu||car.fuel==='carb'?side*(.055+rnd()*.035):0),want:(t?5.5:6.5)+rnd()*1.6,room:(t?4.2:5.2)+rnd()*2.2}}
const can=e=>({mix:e.car.fuel==='carb'||!!e.ecu,adv:e.car.fuel==='carb'||!!e.ecu,psi:!!e.car.boost});
const best=e=>e.car.boost?.8:.87,mixGood=(e,l)=>1-3.4*(l-best(e))**2-(l>1.02?6*(l-1.02):0),timeGood=(e,a)=>1-.00115*(a-e.want)**2;
const raw=r=>Math.max(.05,r*(1.42-1.05*(r-.5)**2-(r>.86?14*(r-.86)**2:0)));let tall=0;for(let r=.3;r<1;r+=.002)tall=Math.max(tall,raw(r));const shape=r=>raw(r)/tall;
function at(e,rpm){let c=e.car,r=rpm/c.limit,spool=c.boost?clamp((rpm-1700)/1700):1,p=e.psi*spool;
  // Past a point the injectors can't keep up and it goes lean, sooner on the standard computer.
  let over=Math.max(0,e.psi-(e.ecu?5.5:2.2))*spool,lam=e.lam0+e.mix*MIX+over*.028,cut=!e.ecu&&c.fuel==='efi'&&c.boost&&p>=CUT-.01;
  let ping=e.adv+1.25*p+e.heat+34*(lam-best(e))-e.room-5*((r-.62)/.36)**2;ping=rpm<1900?0:Math.max(0,ping);
  let lift=c.boost?(14.7+.85*(c.boost+p-.045*Math.max(0,p)**2))/(14.7+.85*c.boost):1,hp=c.hp*shape(r)*(c.boost?.55+.45*spool:1)*lift*mixGood(e,lam)/mixGood(e,e.lam0)*timeGood(e,e.adv)/timeGood(e,0)*(1-.09*e.hurt)*(1-Math.min(.05,ping*.008));
  return {hp:cut?hp*.4:hp,lam,ping,cut,psi:c.boost?(c.boost+p)*spool:0}}
// What the analyser sees. Rich shows as CO and unburnt fuel, lean as spare oxygen.
function gas(e,lam,cut){let rich=Math.max(0,1-lam),lean=Math.max(0,lam-1);return {co:rich?.5+33*rich:.12+.38*Math.exp(-lean*25),hc:cut?1900:120+1900*Math.max(0,.97-lam)+6500*Math.max(0,lam-1.08)+9*Math.max(0,e.adv),co2:rich?14.6-21*rich:14.6-13*lean,o2:cut?9:.4+19*Math.max(0,lam-.98)}}
function newPull(e){return {rpm:1500,t:0,on:false,peak:0,at:0,trace:[],pinged:0,from:0,most:0,cut:false,done:false,why:'',held:null}}
function pullStep(e,p,throttle,dt){if(p.done)return;if(!p.on){if(!throttle)return;p.on=true}p.t+=dt;if(!throttle){p.done=true;p.why='lift';return}
  p.rpm+=e.car.limit/7.4*dt;let o=at(e,p.rpm);p.now=o;if(p.rpm>1800&&o.hp>p.peak){p.peak=o.hp;p.at=p.rpm;p.held=o}if(!p.trace.length||p.rpm-p.trace.at(-1)[0]>45)p.trace.push([p.rpm,o.hp,o.ping]);
  if(o.ping>.15){if(!p.pinged)p.from=p.rpm;p.pinged+=dt;p.most=Math.max(p.most,o.ping);e.hurt+=o.ping*.15*dt}if(o.cut)p.cut=true;
  if(e.hurt>=1){e.blown=true;p.done=true;p.why='bang';return}if(p.rpm>=e.car.limit){p.done=true;p.why='top'}}
const gain=(e,p)=>(p.peak/e.car.hp-1)*100;
const LABEL='Dyno comp',CAM={x:0,y:2.5,z:10.5,p:.1};
const CSS=`#call{top:auto;bottom:22%}#clock{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;min-width:66px;text-align:center;line-height:1.5}
#round{font-weight:800;line-height:34px}#gap{flex:1}
#deck{flex:none;padding:8px 12px 12px;background:linear-gradient(#1b1f26,#0e1116);border-top:3px solid #07080a}#deck>*{max-width:560px;margin-inline:auto}
#gas4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;background:#0a1a12;border:2px solid #2b3a33;border-radius:10px;padding:6px 4px;text-align:center;font-size:13px;line-height:1.15;color:#9fcbb0}
#gas4 b{display:block;font:700 23px/1.15 ui-monospace,Consolas,monospace;color:#7dffb0;font-variant-numeric:tabular-nums}
.row{display:grid;grid-template-columns:62px minmax(0,1fr) minmax(84px,1.05fr) minmax(0,1fr);gap:6px;align-items:center;margin-top:6px}.row span{font-size:14px;color:var(--muted)}.row b{text-align:center;font-size:15px;font-variant-numeric:tabular-nums}.row.lock b{color:var(--muted);font-weight:600}
.row button{min-height:44px;border:1px solid var(--line);border-radius:10px;background:var(--panel2);font-weight:700;font-size:14px;padding:0 4px}.row button:disabled{opacity:.35}
#do{display:flex;gap:8px;margin-top:8px}#do button{flex:1;min-height:50px;border-radius:12px;border:0;background:var(--accent);color:#15120a;font-weight:800;font-size:17px}#do #stand{background:none;border:1px solid var(--line);color:var(--text);font-size:15px}#do button:disabled{opacity:.45}
.read{width:100%;min-height:44px;margin-top:8px;border:1px solid var(--accent);border-radius:12px;background:none;font-weight:700}#notes{display:block;width:100%;min-height:44px;margin-top:6px;border:1px solid var(--line);border-radius:10px;background:var(--panel2);font-weight:700;font-size:15px}#pull{display:grid;grid-template-columns:150px minmax(0,1fr);gap:10px;margin-top:8px;height:clamp(140px,26dvh,212px)}#dash{width:100%;height:100%;display:block}
#hold{touch-action:none;border:1px solid var(--line);border-radius:18px;background:#0b0d11;font-weight:800;font-size:18px}#hold.on{background:linear-gradient(#ff6b3d,#ffb02e);color:#15120a}
@media (max-height:620px){.row{margin-top:4px}#deck{padding-block:6px}#gas4 b{font-size:19px}#do button{min-height:44px}#do{margin-top:5px}}
@media (min-aspect-ratio:1/1) and (max-height:520px){#app{flex-direction:row!important}#view{flex:1}#deck{width:380px;border-top:0}}`;
const MARKUP=`<div id="app">
<div id="view"><canvas id="scene" aria-label="Car strapped to a dyno in front of a big screen and crowd"></canvas>
<div id="hud"><div id="round"></div><span id="gap"></span><button id="mute" type="button" aria-pressed="true">Sound on</button></div>
<div id="call" role="status"></div>
</div>
<div id="deck"><div id="gas4" aria-label="Exhaust gas analyser"><div><b id="g_co"></b>CO %</div><div><b id="g_hc"></b>HC ppm</div><div><b id="g_co2"></b>CO₂ %</div><div><b id="g_o2"></b>O₂ %</div></div>
<button id="notes" type="button" hidden>Nev’s notes</button><div id="tune"><div class="row" id="r_mix"><span>Mixture</span><button type="button">Richer</button><b></b><button type="button">Leaner</button></div><div class="row" id="r_adv"><span>Timing</span><button type="button">Retard</button><b></b><button type="button">Advance</button></div><div class="row" id="r_psi"><span>Boost</span><button type="button">Less</button><b></b><button type="button">More</button></div><div id="do"><button id="stand" type="button" hidden></button><button id="start" type="button">Do a pull</button></div></div>
<div id="pull" hidden><canvas id="dash" aria-hidden="true"></canvas><button id="hold" type="button">Hold for throttle</button></div></div>
<div id="menu"><section id="card" aria-labelledby="title"><h1 id="title"></h1><p id="tip"></p><div id="ride"></div><div id="sheet" hidden></div><button id="go" type="button"></button><button id="back" type="button">Not yet</button></section></div></div>`;
function open(game){const page=NatsKit.mount(LABEL,CSS,MARKUP);if(!page)return false;const $=page.$,addEventListener=page.on,requestAnimationFrame=page.frame,view=$('view'),cv=$('scene'),kit=NatsKit.scene(cv,CAM),{g,cam,still,proj,poly,drawCar}=kit,{puff,folk}=NatsKit.sprites(),mix=NatsKit.mix,free=game.practice&&!game.week;let W=1,H=1;
let on=gameAudio.soundOn(),au=null;async function wake(){if(!au)au=await NatsKit.voice(page,on)}const burst=(...a)=>NatsKit.burst(au,...a),whoop=()=>NatsKit.whoop(au),beep=(...a)=>NatsKit.beep(au,...a);$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);$('mute').onclick=()=>{on=!on;$('mute').textContent=on?'Sound on':'Sound off';$('mute').setAttribute('aria-pressed',on);if(au)au.vol.gain.value=on?.8:0};
const dark=folk.map(c=>{let d=document.createElement('canvas');d.width=c.width;d.height=c.height;let q=d.getContext('2d');q.drawImage(c,0,0);q.globalCompositeOperation='source-atop';q.fillStyle='rgba(12,13,20,.96)';q.fillRect(0,0,99,99);return d});
const crowd=[],front=[];for(let r=0;r<6;r++)for(let x=-15;x<15;x+=.8)if(Math.abs(x)>6.6||r<2)crowd.push({x:x+Math.random()*.3,y:.1+r*.62,z:-4.6-r*.8});for(let x=-5;x<5;x+=.7)front.push({x:x+Math.random()*.25,y:.34-Math.random()*.16,z:5+Math.random()*.4});
for(let p of[...crowd,...front])Object.assign(p,{n:Math.floor(Math.random()*16),ph:Math.random()*TAU,sp:.8+Math.random()*.6,keen:Math.random()});crowd.sort((a,b)=>a.z-b.z);
const dash=$('dash'),dg=dash.getContext('2d'),SPEC=game.car,FIELD=game.field||[];let eng=newEngine(SPEC),pull=newPull(eng),mode='menu',round=0,board=[],you=null,then=0,shown=0,owed=0,love=.2,jolt=0,bits=[],throttle=false,count=0,wait=0,last=null,lag={co:4,hc:300,co2:12,o2:.6},H0=-.36;
const pose=()=>({car:eng.car,spinA:pull.on?pull.t*9+pull.rpm/60:0,freeA:0,x:Math.cos(H0)*.18*eng.car.len,z:Math.sin(H0)*.18*eng.car.len,h:H0,dir:1,rpm:mode==='pull'?pull.rpm:950,time:shown,tyre:[0,0],steer:0,vx:0,vz:0,temp:0,cut:0,loose:mode==='pull'&&pull.on});
const spot=(a,w,y=0)=>proj(Math.cos(H0)*a-Math.sin(H0)*w,y,Math.sin(H0)*a+Math.cos(H0)*w);
function paint(){cam.s=Math.sin(cam.p);cam.c=Math.cos(cam.p);let D=cv.width/W,run=mode==='pull'&&pull.on,load=run?pull.rpm/eng.car.limit:0,q=still?0:load*1.6+jolt*8,sx=(Math.random()-.5)*q,sy=(Math.random()-.5)*q;g.setTransform(D,0,0,D,sx*D,sy*D);
  if(game.practice)workshop();else{
  let sky=g.createLinearGradient(0,0,0,H*.6);sky.addColorStop(0,'#141a38');sky.addColorStop(1,'#43305e');g.fillStyle=sky;g.fillRect(-9,-9,W+18,H+18);
  // Stands either side of the big screen.
  for(let r=0;r<6;r++){let y=.1+r*.62,z=-4.7-r*.8;poly([proj(-16,y,z),proj(16,y,z),proj(16,y-.7,z),proj(-16,y-.7,z)],r%2?'#2a2f45':'#31375050'.slice(0,7))}
  for(let p of crowd){let q=proj(p.x,p.y,p.z);if(q[0]<-20||q[0]>W+20)continue;let wild=clamp(love*1.35-p.keen*.55),up=wild>.38,b=still?0:Math.abs(Math.sin(shown*(3+wild*5)*p.sp+p.ph))*.3*wild,w=q[2]*.72,h=q[2]*1.2;g.drawImage(folk[p.n*2+(up?1:0)],q[0]-w/2,q[1]-h-b*q[2],w,h)}
  }
  screen();
  // Floor, then the dyno bed with its rollers.
  poly([proj(-20,0,-3.6),proj(20,0,-3.6),proj(20,0,cam.z-1.5),proj(-20,0,cam.z-1.5)],game.practice?'#4a4a48':'#3a3c47');let glow=g.createRadialGradient(W/2,spot(0,0)[1],10,W/2,spot(0,0)[1],W*.75);glow.addColorStop(0,'rgba(255,226,170,.34)');glow.addColorStop(1,'rgba(255,226,170,0)');g.fillStyle=glow;g.fillRect(0,proj(0,0,-3.6)[1],W,H);
  let L=eng.car.len;poly([spot(-3,-1.35),spot(3,-1.35),spot(3,1.35),spot(-3,1.35)],'#23262e');for(let w of[-1.35,1.35])poly([spot(-3,w),spot(3,w)],null,'#ffb02e',2);
  let ax=(eng.car.fwd?.28:-.3)*L;poly([spot(ax-.42,-1.15),spot(ax+.42,-1.15),spot(ax+.42,1.15),spot(ax-.42,1.15)],'#0c0d11');for(let i=0;i<7;i++){let u=((i/7+(run?pull.t*(2+load*9):0))%1)*.84-.42;poly([spot(ax+u,-1.1),spot(ax+u,1.1)],null,'#7f8896',1.4)}
  let k=pose();drawCar(k);
  // Straps pull tight under load.
  for(let w of[-.6,.6]){let a=spot(-.47*L,w,.42),b=spot(-3.0,w*1.9,0),sag=(1-load)*7,j=still?0:Math.sin(shown*90+w)*load*2;g.strokeStyle='#ff6b3d';g.lineWidth=3;g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo((a[0]+b[0])/2,(a[1]+b[1])/2+sag+j,b[0],b[1]);g.stroke()}
  // Tailpipe: glows with heat, more so with the timing wound back.
  let pipe=spot(-.5*L,.45,.28),hot=clamp(load*.9+(-eng.adv)*.05*load-.35);g.fillStyle='#8b929c';g.beginPath();g.arc(pipe[0],pipe[1],pipe[2]*.075,0,7);g.fill();g.fillStyle=`rgba(255,110,40,${hot})`;g.beginPath();g.arc(pipe[0],pipe[1],pipe[2]*.075,0,7);g.fill();
  for(let p of bits){let q=proj(p.x,p.y,p.z),r=p.r*q[2]*2;g.globalAlpha=p.a*Math.min(1,p.life/p.full*1.6);if(p.fire){let l=g.createRadialGradient(q[0],q[1],0,q[0],q[1],r/2);l.addColorStop(0,'#fff3c4');l.addColorStop(.4,'#ff9a3d');l.addColorStop(1,'rgba(255,70,20,0)');g.fillStyle=l;g.fillRect(q[0]-r/2,q[1]-r/2,r,r)}else g.drawImage(p.soot?sootArt:puff[p.n],q[0]-r/2,q[1]-r/2,r,r);g.globalAlpha=1}
  if(!game.practice)for(let p of front){let q=proj(p.x,p.y,p.z),wild=clamp(love*1.3-p.keen*.5),up=wild>.45,b=still?0:Math.abs(Math.sin(shown*(3+wild*4)*p.sp+p.ph))*.14*wild,w=q[2]*.72,h=q[2]*1.22;g.drawImage(dark[p.n*2+(up?1:0)],q[0]-w/2,H-h*(.4+(p.ph%.12))-b*q[2],w,h)}
  g.setTransform(1,0,0,1,0,0)}
// Out the back at Nev's: tin walls, a bench, a few engines that didn't make it, and nobody watching.
function workshop(){g.fillStyle='#2c2f33';g.fillRect(-9,-9,W+18,H+18);let Z=-4.8,top=7.4,wall=(x0,x1,y0,y1,c)=>poly([proj(x0,y0,Z),proj(x1,y0,Z),proj(x1,y1,Z),proj(x0,y1,Z)],c);wall(-16,16,0,top,'#565a58');for(let x=-16;x<16;x+=.5)poly([proj(x,0,Z),proj(x,top,Z)],null,'#00000026',1.5);
  for(let x of[-3.4,3.4]){let a=proj(x-1.7,7.05,Z+1.5),b=proj(x+1.7,7.05,Z+1.5);poly([a,b],null,'#fff6d6',6)}
  // Tyres, the bench and a row of dead engines.
  let blob=(x,y,r,c)=>{let q=proj(x,y,Z+.5);g.fillStyle=c;g.beginPath();g.ellipse(q[0],q[1],r*q[2],r*q[2],0,0,7);g.fill()};for(let i=0;i<4;i++){let q=proj(-4.7,.16+i*.27,Z+.7);g.fillStyle=i%2?'#1b1c1f':'#222428';g.beginPath();g.roundRect(q[0]-q[2]*.42,q[1]-q[2]*.13,q[2]*.84,q[2]*.25,q[2]*.1);g.fill()}
  wall(1.9,6,.95,1.08,'#8a6a45');for(let x of[2.1,5.8])poly([proj(x,0,Z),proj(x,.95,Z)],null,'#5f4a31',5);for(let i=0;i<3;i++){let x=2.6+i*1.25,q=proj(x,1.08,Z+.2),u=q[2];g.fillStyle=['#7d8791','#8c3b2d','#5d7082'][i];g.fillRect(q[0]-u*.36,q[1]-u*.4,u*.72,u*.4);g.fillStyle='#2b2e33';g.fillRect(q[0]-u*.42,q[1]-u*.5,u*.84,u*.12);blob(x-.16,1.36,.09,'#c2c8ce')}
  let k=proj(-3.2,.45,Z+.6),u=k[2];g.fillStyle='#b8322c';g.fillRect(k[0]-u*.42,k[1]-u*.38,u*.84,u*.8);g.fillStyle='#0003';for(let i=0;i<3;i++)g.fillRect(k[0]-u*.36,k[1]-u*.3+i*u*.25,u*.72,u*.03)}
const sootArt=(()=>{let c=document.createElement('canvas');c.width=c.height=96;let q=c.getContext('2d');q.drawImage(puff[0],0,0);q.globalCompositeOperation='source-atop';q.fillStyle='#17181b';q.fillRect(0,0,96,96);return c})();
const pc=v=>Math.abs(v)<.05?'0.0%':(v<0?'−':'+')+Math.abs(v).toFixed(1)+'%';
// ---------- The big screen: the board between pulls, the power curve during one ----------
function screen(){let a=proj(-6.1,6.5,-4.4),b=proj(6.1,1.75,-4.4),x=Math.max(8,a[0]),w=Math.min(W-16,b[0]-a[0]),y=Math.max(62,a[1]),h=Math.max(b[1]-y,Math.min(118,H*.42));x=(W-w)/2;for(let s of[-1,1])poly([proj(s*5.6,0,-4.5),proj(s*5.6,2,-4.5)],null,'#1b1f2c',7);
  g.fillStyle='#0a0c12';g.fillRect(x-5,y-5,w+10,h+10);g.fillStyle='#0f1420';g.fillRect(x,y,w,h);g.textBaseline='middle';
  let txt=(t,px,py,s,c='#e8edf2',al='left',wt=700)=>{g.font=`${wt} ${s}px system-ui,sans-serif`;g.fillStyle=c;g.textAlign=al;g.fillText(t,px,py)};
  if(mode==='pull'||mode==='result'){let c=eng.car,lim=c.limit,top=c.hp*1.32,X=r=>x+10+(r-1500)/(lim-1500)*(w-20),Y=v=>y+h-16-v/top*(h-30);
    g.strokeStyle='#263044';g.lineWidth=1;for(let r=2000;r<lim;r+=1000){g.beginPath();g.moveTo(X(r),y+4);g.lineTo(X(r),y+h-14);g.stroke();txt(r/1000,X(r),y+h-7,11,'#8b98a8','center',600)}
    g.setLineDash([5,5]);g.strokeStyle='#8b98a8';g.beginPath();g.moveTo(x+4,Y(c.hp));g.lineTo(x+w-4,Y(c.hp));g.stroke();g.setLineDash([]);
    if(last&&mode==='pull'){g.strokeStyle='#4a5a78';g.lineWidth=2;g.beginPath();last.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.stroke()}
    // Pinging shakes the line, so you can see it with the sound off.
    let T=pull.trace;for(let i=1;i<T.length;i++){let p=T[i],q=T[i-1],j=Math.min(9,p[2]*3)*(i%2?1:-1);g.strokeStyle=p[2]>.15?'#ff5a4d':'#ffb02e';g.lineWidth=3;g.beginPath();g.moveTo(X(q[0]),Y(q[1])-Math.min(9,q[2]*3)*(i%2?-1:1));g.lineTo(X(p[0]),Y(p[1])-j);g.stroke()}
    if(mode==='pull')txt(pull.on?Math.round(pull.now?.hp||0)+' hp':'Ready',x+12,y+20,22,'#fff','left',800);else if(pull.why==='bang')txt('ENGINE!',x+w/2,y+h*.42,Math.min(46,h*.36),'#ff5a4d','center',900);else{g.fillStyle='#0f1420d9';g.fillRect(x+6,y+h*.1,w*.62,h*.72);txt(pc(count),x+w*.36,y+h*.36,Math.min(50,h*.42),'#fff','center',900);txt(Math.round(c.hp*(1+count/100))+' hp',x+w*.36,y+h*.68,16,'#c3ccd6','center')}
    if(c.boost&&mode==='pull')txt((pull.now?.psi||0).toFixed(1)+' psi',x+w-12,y+20,15,'#8fd3ff','right')
  }else{let rows=mode==='menu'?[...FIELD.map(f=>({n:f[0],v:null})),{n:'You',v:null,me:1}]:[...board.map(f=>({n:f.name,v:f.best,out:f.out})),{n:'You',v:you,me:1}].sort((p,q)=>(q.v??-99)-(p.v??-99)),lh=(h-30)/4;txt(game.practice?'Nev\'s Dyno':eng.car.boost?'Turbo class':'Aspirated class',x+12,y+15,14,'#ffb02e','left',800);if(mode!=='menu')txt(free?'Free':`Round ${Math.min(PULLS,round+1)} of ${PULLS}`,x+w-12,y+15,13,'#c3ccd6','right');
    rows.forEach((r,i)=>{let yy=y+29+lh*(i+.5);if(r.me){g.fillStyle='#2b2415';g.fillRect(x+5,yy-lh/2,w-10,lh-2)}let s=Math.min(18,lh*.72);txt(r.n+(r.out?' (cooked it)':''),x+14,yy,s,r.me?'#ffb02e':'#e8edf2');txt(r.v===null?'–':pc(r.v),x+w-14,yy,s,r.me?'#ffb02e':'#e8edf2','right',800)})}}
function drawDash(){let w=170,h=150,k=dash.width/dash.clientWidth,s=Math.min(dash.clientWidth/w,dash.clientHeight/h);dg.setTransform(1,0,0,1,0,0);dg.clearRect(0,0,dash.width,dash.height);dg.setTransform(k*s,0,0,k*s,k*(dash.clientWidth-w*s)/2,0);let m=[];for(let i=0;i<=8;i++)m.push([i/8,i]);let p=mode==='pull'&&pull.now?.ping||0,r=mode==='pull'?pull.rpm:950;NatsKit.dial(dg,85,75,72,(r+(still?0:(Math.random()-.5)*Math.min(700,p*260)))/8000,{marks:m,red:eng.car.limit/8000,name:'rpm × 1000',size:.21,hot:p>.15})}
function size(){W=Math.max(1,view.clientWidth);H=Math.max(1,view.clientHeight);kit.size(W);let D=Math.min(1.6,devicePixelRatio||1);cv.width=W*D;cv.height=H*D;cam.x=0;cam.y=2.5;cam.z=10.5;cam.p=.1;cam.f=Math.min(W*1.6,H*1.5);cam.mid=H*.57;let d=Math.min(2,devicePixelRatio||1);dash.width=Math.max(1,dash.clientWidth*d);dash.height=Math.max(1,dash.clientHeight*d);paint();if(dash.clientWidth)drawDash()}

// ---------- Sound, made on the spot ----------
function hum(){if(!au)return;let t=au.c.currentTime,c=eng.car,run=mode==='pull'&&pull.on,idle=mode==='tune'||mode==='rivals'||mode==='pull'&&!pull.on||mode==='result'&&!eng.blown,rpm=run?pull.rpm:950,r=rpm/c.limit,f=rpm/120*c.cyl,s=(p,v,q=.04)=>p.setTargetAtTime(v,t,q),bad=run&&pull.now?.cut&&Math.sin(t*60)>0;
  for(let o of au.osc)s(o.o.frequency,f*o.r,.025);s(au.lp.frequency,260+r*900+(run?1900:0));s(au.eng.gain,run?(bad?.03:.14+.2*r):idle?.05:0,bad?.006:.05);s(au.wh.frequency,2400+r*6200);s(au.wv.gain,run&&c.turbo?.018*r:0,.12);s(au.low.v,run?.1*r:0);s(au.hiss.v,run?.03*r:0);
  s(au.roar.v,game.practice?0:(mode==='menu'?.015:.02+love*love*.24)*(1+.18*Math.sin(t*5.3)*love),.18);s(au.roar.b.frequency,780+love*420,.3)}
// Pinging: a hard, bright rattle, like marbles in a tin.
let pingDue=0;function rattle(dt){let p=mode==='pull'&&pull.on&&pull.now?.ping||0;if(p<.15)return;pingDue+=dt*(14+p*9);while(pingDue>1){pingDue--;if(!au)continue;let c=au.c,t=c.currentTime+Math.random()*.02,o=c.createOscillator(),q=c.createGain(),v=clamp(.05+p*.04,0,.2);o.type='triangle';o.frequency.value=2700+Math.random()*1900;q.gain.setValueAtTime(v,t);q.gain.exponentialRampToValueAtTime(.0008,t+.035);o.connect(q);q.connect(au.out);o.start(t);o.stop(t+.04)}}

// ---------- Play ----------
function call(t,l=1600){let e=$('call');e.textContent=t;e.className='on';clearTimeout(call.t);call.t=setTimeout(()=>e.className='',l)}
function show(){let t=mode==='tune';$('notes').hidden=!game.practice||mode!=='tune'&&mode!=='menu'&&mode!=='rivals';$('tune').hidden=mode!=='tune'&&mode!=='rivals';$('pull').hidden=mode!=='pull'&&mode!=='result';$('start').disabled=!t;$('stand').hidden=you===null;$('stand').textContent=you===null?'':free?'Had enough':`Stand on ${pc(you)}`;$('stand').disabled=!t;rows();size()}
function rows(){let c=can(eng),t=mode==='tune';for(let [id,step,lo,hi] of[['mix',1,-9,9],['adv',1,-10,14],['psi',.5,-3,8]]){let r=$('r_'+id),v=eng[id];r.hidden=id==='psi'&&!eng.car.boost;let[less,more]=r.querySelectorAll('button');less.disabled=!t||!c[id]||v<=lo;more.disabled=!t||!c[id]||v>=hi;r.querySelector('b').textContent=!c[id]?'Locked':id==='mix'?(v?`${Math.abs(v)} ${v<0?'richer':'leaner'}`:'As it came'):id==='adv'?(v?`${v>0?'+':'−'}${Math.abs(v)}°`:'As it came'):`${(eng.car.boost+v).toFixed(1)} psi`;r.classList.toggle('lock',!c[id])}}
for(let [id,step] of[['mix',1],['adv',1],['psi',.5]]){let[less,more]=$('r_'+id).querySelectorAll('button');let go=d=>{eng[id]=+(eng[id]+d*step).toFixed(1);burst(2100,.03,.2);rows()};less.onclick=()=>go(-1);more.onclick=()=>go(1)}
function begin(){wake();eng=newEngine(SPEC,SPEC.ecu,game.week||Math.random);round=0;you=null;last=null;board=FIELD.map(([name,v],i)=>{let top=v*(.93+Math.random()*.14),seq=[top*(.45+Math.random()*.15),top*(.72+Math.random()*.12),top];return {name,seq,best:null,out:false,dud:Math.random()<.14}});$('menu').hidden=true;next()}
// Everyone else goes first each round, so you always know what you're chasing.
function next(){mode='rivals';wait=game.practice?.3:2.1;let msg='';for(let b of board){if(b.out)continue;if(round===2&&b.dud){b.out=true;msg=`${b.name} has cooked it!`;continue}b.best=Math.max(b.best??-99,b.seq[round])}if(msg){burst(300,.5,.9,'lowpass');love=.9}if(!game.practice)call(msg||['First pulls are in','They’ve found some more','Last round. That’s the number'][round],2000);show()}
function startPull(){mode='pull';pull=newPull(eng);throttle=false;show()}
function endPull(){let e=eng,p=pull;if(game.hurt)game.hurt({hurt:e.hurt,blown:e.blown});let hint=game.pulled&&p.rpm>e.car.limit*.45?game.pulled():'';last=p.trace;mode='result';throttle=false;count=0;wait=p.why==='bang'?3.2:3.4;e.heat+=.7;if(p.why==='bang'){burst(140,.9,1.4,'lowpass');burst(1400,.4,1);jolt=1;love=.75;for(let i=0;i<26;i++)smoke(.36,.9,true);call('That’s let go in a big way',2600)}else{let v=gain(e,p);if(p.rpm>e.car.limit*.8)for(let i=0;i<5;i++)flame();if(game.best&&(you===null||v>you))game.best(v);you=Math.max(you??-99,v);love=clamp(.45+v/(e.car.boost?26:11));let t=p.cut?'Hit the fuel cut':p.pinged>.05?`Pinged from ${Math.round(p.from/100)*100} rpm`:p.why==='lift'?'Lifted early':'Clean pull';call(t,hint?1500:3000)}if(hint)setTimeout(()=>{if(page.alive)call(hint,2200)},p.why==='bang'?2700:1700);show()}
function after(){round++;if(eng.blown||!free&&round>=PULLS)return sheet();next()}
function sheet(){mode='menu';let list=[...board.map(b=>({n:b.name+(b.out?' (cooked it)':''),v:b.best,who:b.name})),{n:'You',v:you,me:1}].sort((a,b)=>(b.v??-99)-(a.v??-99)),said=game.result({gain:you,blown:eng.blown,hurt:eng.hurt,place:list.findIndex(l=>l.me)+1,order:list.map(l=>l.me?'You':l.who)})||{};ended=!free;if(!game.practice&&you!==null&&list[0].me)whoop();
  $('sheet').innerHTML=list.map(l=>`<div class="${l.me?'won':''}"><span>${l.n}</span><span>${l.v===null?'No number':pc(l.v)}</span></div>`).join('');$('title').textContent=said.title||(eng.blown?'Trailer home':'Done');
  $('tip').textContent=[said.note,eng.blown?(you===null?'Nothing on the board and a hole in a piston.':'Your number stands. The engine doesn’t.'):eng.hurt>.4?'It won’t have enjoyed all that pinging.':''].filter(Boolean).join(' ');
  $('ride').innerHTML='';$('sheet').hidden=false;$('go').textContent=ended?game.week?'Back to the shop':'Back to the pits':'Nev has another one';$('back').hidden=ended;if(game.week)extras(false);$('back').textContent='Back to the shop';$('menu').hidden=false;$('tune').hidden=false;$('pull').hidden=true;$('start').disabled=$('stand').disabled=true;$('notes').hidden=!game.practice;rows();size()}
function setup(){$('title').textContent='Dyno comp';$('tip').textContent='Find more than it came with. Biggest gain wins. Break it and you’re done.';$('ride').innerHTML=`${carThumb(game.car.id)}<span>${esc(game.car.name)}<small>${game.car.line}</small></span>`;$('sheet').hidden=true;$('go').textContent='Strap it down';$('back').hidden=false;$('menu').hidden=false}
let ended=false;function leave(){let done=ended;page.close();game.onClose(done)}$('back').onclick=leave;
if(game.practice){const was=setup;setup=()=>{was();$('title').textContent='Nev\'s old engine';$('tip').textContent='Push it as hard as you like. He has a shed full of them.';$('back').textContent='Back to the shop';if(game.week){$('title').textContent='Nev’s engine of the week';$('tip').textContent='Same engine for everybody. Three pulls, one go. Blow it up and your number stands.'}extras(true)}}
// The buttons the game adds to the card. Once it has been run, only the ones that don't leave.
function extras(all){$('back').parentNode.querySelectorAll('.extra').forEach(b=>b.remove());for(let [text,act,leaves] of game.more||[]){if(leaves&&!all)continue;let b=$('back').cloneNode();b.removeAttribute('id');b.className='read extra';b.hidden=false;b.textContent=text;$('back').before(b);b.onclick=()=>{if(leaves)leave();act()}}}
$('notes').onclick=()=>NevNotes.open(page.root,()=>$('notes').focus());if(game.practice){let b=$('back').cloneNode();b.id='read';b.className='read';b.hidden=false;b.textContent='Read Nev’s notes';$('back').before(b);b.onclick=()=>NevNotes.open(page.root,()=>b.focus())}
$('go').onclick=()=>{if(ended)return leave();if(free||game.begin())begin()};$('start').onclick=()=>mode==='tune'&&startPull();$('stand').onclick=()=>{if(mode!=='tune')return;if(free){leave();return}for(let b of board)if(!b.out)b.best=Math.max(b.best,...b.seq);sheet()};
const hold=$('hold');hold.addEventListener('pointerdown',e=>{e.preventDefault();try{hold.setPointerCapture(e.pointerId)}catch{}throttle=true});for(let n of['pointerup','pointercancel','lostpointercapture'])hold.addEventListener(n,()=>throttle=false);hold.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if((e.code==='Space'||e.code==='ArrowUp')&&mode==='pull'){throttle=true;e.preventDefault()}});addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='ArrowUp')throttle=false});addEventListener('blur',()=>throttle=false);
function smoke(r,a,white){let L=eng.car.len,p=[-.5*L,.45],c=Math.cos(H0),s=Math.sin(H0),l=1.6+Math.random();if(white)p=[.3*L,0];bits.push({x:c*p[0]-s*p[1],z:s*p[0]+c*p[1],y:white?.9:.3,vx:white?(Math.random()-.5)*2:-c*(1.5+Math.random()*1.5),vz:white?(Math.random()-.5)*2:-s*1.5+.5,vy:white?1.6+Math.random():.5,r,a,life:l,full:l,soot:!white,n:0})}
function flame(){let L=eng.car.len,c=Math.cos(H0),s=Math.sin(H0),l=.12+Math.random()*.16;bits.push({x:c*-.56*L-s*.45,z:s*-.56*L+c*.45,y:.3,vx:-c*3,vz:-s*3,vy:0,r:.3+Math.random()*.25,a:1,life:l,full:l,fire:true});burst(500+Math.random()*500,.07,.5)}
let due=0;function fx(dt){let run=mode==='pull'&&pull.on,o=pull.now;if(run&&o){let rich=clamp((.8-o.lam)*14);due+=(1+rich*34)*dt;while(due>1){due--;smoke(.16+rich*.1,.12+rich*.6)}if(o.cut&&Math.random()<dt*22)flame()}for(let p of bits){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(!p.fire)p.r+=.6*dt}bits=bits.filter(p=>p.life>0)}
// The analyser has a hose to fill, so it always runs a little behind the engine.
function sniff(dt){let o=mode==='pull'&&pull.on&&pull.now?pull.now:mode==='result'&&pull.held?pull.held:null,want=gas(eng,o?o.lam:eng.lam0+eng.mix*MIX,o&&o.cut&&mode==='pull'),q=Math.min(1,dt*2.1);for(let n in want)lag[n]+=(want[n]-lag[n])*q;let j=n=>Math.sin(shown*(3+n))*.012;$('g_co').textContent=(lag.co*(1+j(1))).toFixed(1);$('g_hc').textContent=Math.round(lag.hc*(1+j(2))/5)*5;$('g_co2').textContent=lag.co2.toFixed(1);$('g_o2').textContent=(lag.o2*(1+j(3))).toFixed(1)}
function frame(ts){let dt=Math.min(.05,(ts-then)/1000||0);then=ts;shown+=dt;jolt=Math.max(0,jolt-dt*2.5);
  if(mode==='rivals'){wait-=dt;if(wait<=0){mode='tune';show()}}
  else if(mode==='pull'){owed+=dt;while(owed>=1/120&&!pull.done){pullStep(eng,pull,throttle,1/120);owed-=1/120}rattle(dt);if(pull.done)endPull()}
  else if(mode==='result'){wait-=dt;let v=gain(eng,pull),was=count;count+=(v-count)*Math.min(1,2.6*dt);if(Math.abs(was-count)>.02&&Math.random()<dt*24)beep(500+count*30,.03,.05);if(Math.abs(v-count)<.06)count=v;if(wait<=0)after()}else owed=0;
  let mood=mode==='pull'&&pull.on?.35+.5*pull.rpm/eng.car.limit:mode==='result'?love:mode==='menu'?.18:.3;love+=(mood-love)*Math.min(1,1.2*dt);
  sniff(dt);fx(dt);hum();paint();if(!$('pull').hidden)drawDash();hold.classList.toggle('on',throttle);$('round').textContent=mode==='menu'?eng.car.name:free?`Pull ${round+1}`:`Pull ${Math.min(PULLS,round+1)} of ${PULLS}`;requestAnimationFrame(frame)}
setup();show();page.watch(view,size);requestAnimationFrame(frame);
return true}
return {open,newEngine,can,at,gas,newPull,pullStep,gain}})();
