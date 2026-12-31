// The strip from behind your car: the picture in the top half of a live race. Each track is drawn from its own entry in STRIP_TRACKS; a venue without one keeps the lane bars.
// Presentation only. It reads the run and the timing lights already on the page, and never writes to the run, the save or the result. Classic script: loads after nats-kit.js, whose camera, cars and crowd it borrows.
// Switched off. Test drive: ?strip=try, on a copy of this device's game.
const STRIP={enabled:false,trial:false,venues:{calder_test:'calder'},hold:1700};
const STRIP_QUARTER=402,STRIP_LANE=2.1,STRIP_WALL=5.2;

// ---------- Tracks. s is metres from the start line, x is metres right of the centre line ----------
const STRIP_TRACKS={
  // Grandstand and pit lane down the left, concrete both sides, the yellow entrance arch moved over the lanes, the roadside sign with the black stock car on it, and a footbridge with the clocks past the stripe.
  calder:{arch:46,sign:112,board:'TEST & TUNE',bridge:419,stand:[-6,176],pad:60,lamps:34,
    sky:['#090d1e','#1a2240','#6e4a4a','#d58a4d'],city:true,oval:true,ground:'#22261f',glow:'#ffb45e',haze:.1,stars:0,wind:.3,
    weather:{'Cool metro evening':{},'Breezy and mild':{wind:2.4,haze:.05},'Still crisp night':{sky:['#04060f','#0a1022','#1b2338','#4a4148'],stars:1,haze:.03,wind:0},'Warm suburban night':{sky:['#120d1c','#33213a','#8f4f45','#e79a55'],haze:.24}}}};

const StripView=(()=>{
const TAU=Math.PI*2,{clamp,mix}=NatsKit;
// Its own dice: a track looks the same every time you come back, and the game's own random numbers are left alone.
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// How far a car has gone past the stripe, t seconds after crossing it at trap km/h: off the throttle, then on the brakes, as the speedo shows it.
function coast(trap,t){let a=Math.min(1.4,t),d=trap*a-2*a*a;if(t>1.4){let v=trap-5.6,u=t-1.4,stop=Math.max(0,(v-20)/14),b=Math.min(u,stop);d+=v*b-7*b*b+Math.max(0,u-stop)*20}return d/3.6}
// The camera rides behind you, then lets you go as the stripe comes up, so the clocks are in front of you when they stop.
const BACK=12.6,camera=s=>s<=350?s-BACK:350-BACK+58*(1-Math.exp(-(s-350)/58));

function create(cv,opts){
  const T={...opts.track,...(opts.track.weather||{})[opts.weather]},kit=NatsKit.scene(cv,{x:.6,y:2.3,z:BACK,p:0}),{g,cam,still,proj,poly,drawCar}=kit,{puff,folk}=NatsKit.sprites(),rnd=dice(71);let W=1,H=1,ease=1,slow=.016,then=0,clock=0,cs=-BACK,bits=[],due=[0,0],love=.3,jolt=0,last={};
  const near=()=>cs+1.3,P=(x,y,s)=>proj(x,y,-s),FAR=270;
  const quad=(x0,s0,x1,s1,c)=>{s0=Math.max(s0,near());if(s1<=s0)return;poly([P(x0,0,s0),P(x1,0,s0),P(x1,0,s1),P(x0,0,s1)],c)};
  const side=(x,y0,y1,s0,s1,c)=>{s0=Math.max(s0,near());if(s1<=s0)return;poly([P(x,y0,s0),P(x,y1,s0),P(x,y1,s1),P(x,y0,s1)],c)};
  const deck=(x0,y0,x1,y1,s0,s1,c)=>{s0=Math.max(s0,near());if(s1<=s0)return;poly([P(x0,y0,s0),P(x1,y1,s0),P(x1,y1,s1),P(x0,y0,s1)],c)};
  const face=(x0,y0,x1,y1,s,c)=>{let a=P(x0,y1,s),b=P(x1,y0,s);g.fillStyle=c;g.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1])};
  const glowOf=(c,size=64)=>{let q=document.createElement('canvas');q.width=q.height=size;let k=q.getContext('2d'),r=size/2,l=k.createRadialGradient(r,r,0,r,r,r);l.addColorStop(0,c);l.addColorStop(.35,c+'66');l.addColorStop(1,c+'00');k.fillStyle=l;k.fillRect(0,0,size,size);return q};
  const GLOW={lamp:glowOf(T.glow),white:glowOf('#fff6dc'),red:glowOf('#ff4a3d'),amber:glowOf('#ffb52e'),green:glowOf('#4dff94')};
  const shine=(im,x,y,r,a=1,ry=r)=>{g.globalAlpha=a;g.globalCompositeOperation='lighter';g.drawImage(im,x-r,y-ry,r*2,ry*2);g.globalCompositeOperation='source-over';g.globalAlpha=1};
  // ---------- What stands beside the track ----------
  const patches=[];for(let i=0;i<620;i++)patches.push([(rnd()*2-1)*(STRIP_WALL-.3),rnd()*560-20,.12+rnd()*.7,.5+rnd()*3.2,rnd()>.45]);patches.sort((a,b)=>a[1]-b[1]);
  const stars=[];for(let i=0;i<70;i++)stars.push([rnd(),rnd()*.9,.4+rnd()*.9]);
  const towers=[];for(let i=0;i<30;i++)towers.push([.5+(i-15)*.0135+(rnd()-.5)*.008,.006+rnd()*.008,.014+rnd()*.05*Math.exp(-((i-15)**2)/60)]);
  const scenery=[],add=(s,fn)=>scenery.push({s,fn}),person=(x,y,s,keen)=>({x,y,s,keen,n:Math.floor(rnd()*16),ph:rnd()*TAU,sp:.8+rnd()*.6});
  const people=(list,far)=>{for(let p of list){let q=P(p.x,p.y,p.s),h=q[2]*1.5;if(q[0]<-20||q[0]>W+20||p.s<near()+2)continue;let wild=clamp(love*1.3-p.keen*.55);if(h<7){g.fillStyle=['#c9a58a','#8a5a50','#56708c','#a79a72'][p.n%4];g.fillRect(q[0]-h*.2,q[1]-h,Math.max(1,h*.42),h*.8);continue}let up=wild>.4,b=still?0:Math.abs(Math.sin(clock*(3+wild*5)*p.sp+p.ph))*.3*wild,w=h*.6;g.drawImage(folk[p.n*2+(up?1:0)],q[0]-w/2,q[1]-h-b*q[2],w,h)}};
  const STEP=8;
  if(T.stand)for(let s=T.stand[0];s<T.stand[1];s+=STEP){let seats=[];for(let r=6;r>=0;r--)for(let i=0;i<8;i++)if(rnd()<.84)seats.push(person(-10.4-r*.95,.95+r*.82,s+i*1+rnd()*.5,rnd()));seats.sort((a,b)=>b.s-a.s||a.x-b.x);const end=s+STEP>=T.stand[1],pole=(s/STEP|0)%2===0;
    add(s+STEP/2,()=>{let e=s+STEP;side(-17.6,0,10.4,s,e,'#1d2129');for(let r=6;r>=0;r--){let x=-10-r*.95,y=.9+r*.82;deck(x-.95,y,x,y,s,e,r%2?'#5d626b':'#6a7079');side(x,y-.82,y,s,e,r%2?'#3f444c':'#484e57')}
      people(seats);side(-9.6,0,1.15,s,e,'#8e2f28');
      deck(-18,10.8,-9.6,11.7,s,e,'#59606b');side(-9.6,11.2,11.8,s,e,'#c9402f');if(pole&&s>near()){let a=P(-9.7,.5,s),b=P(-9.7,11.4,s);poly([a,b],null,'#39404a',Math.max(1,a[2]*.2))}
      let l=P(-10.4,10.9,s+4);if(s+4>near()+2)shine(GLOW.white,l[0],l[1],l[2]*2.4,.55)})}
  // Pit lane, between the stand and the wall: gazebos and people leaning on the concrete.
  const TENTS=['#2f5d8c','#c23b2e','#e8e4d8','#3a7a52','#d6a02c'];for(let i=0;i<9;i++){let s=14+i*20+rnd()*6,c=TENTS[i%5],crew=[0,1,2].map(j=>person(-6.3-rnd()*.5,0,s-3+j*2.2+rnd(),rnd()));
    add(s,()=>{for(let [x,z] of [[-8.9,s+3],[-6.5,s+3],[-8.9,s],[-6.5,s]])if(z>near()+1)poly([P(x,0,z),P(x,2.2,z)],null,'#9aa1aa',Math.max(1,P(x,0,z)[2]*.06));if(s>near()+1){poly([P(-9.1,2.2,s+3.2),P(-6.3,2.2,s+3.2),P(-7.7,3.1,s+1.5)],mix(c,.55));poly([P(-6.3,2.2,s-.2),P(-6.3,2.2,s+3.2),P(-7.7,3.1,s+1.5)],mix(c,.7));poly([P(-9.1,2.2,s-.2),P(-6.3,2.2,s-.2),P(-7.7,3.1,s+1.5)],mix(c,.9))}people(crew)})}
  // The bank on the right. Nobody stands in front of the sign.
  for(let s=0;s<250;s+=10){if(T.sign&&s>T.sign-55&&s<T.sign+8)continue;let mob=[];for(let i=0;i<(s<120?9:4);i++){let x=7.6+rnd()*5;mob.push(person(x,(x-6.2)*.32,s+rnd()*10,rnd()))}mob.sort((a,b)=>b.s-a.s);add(s+5,()=>people(mob))}
  // Past the stand: race transporters and vans backed up to the wall on the left, gum trees on the right.
  for(let i=0;i<8;i++){let s=194+i*25+rnd()*6,c=['#e8e4d8','#3f5f86','#c9402f','#b9bec4'][i%4],l=5+rnd()*8,h=2.4+rnd()*1.3;add(s,()=>{side(-7,.5,h,s,s+l,mix(c,.62));if(s>near()){face(-9.4,.5,-7,h,s,mix(c,.42));let q=P(-8.2,h+.3,s);shine(GLOW.lamp,q[0],q[1],q[2]*1.6,.35)}})}
  for(let i=0;i<16;i++){let s=150+i*27+rnd()*16,x=9+rnd()*7,h=6+rnd()*5,tops=[0,1,2,3].map(()=>[(rnd()-.5)*3.4,(rnd()-.35)*2.4,1.3+rnd()*1.1]);add(s,()=>{if(s<near()+4)return;let k=P(0,0,s)[2];poly([P(x,.5,s),P(x+.5,h,s)],null,'#4a4740',Math.max(1,k*.3));for(let [a,b,z] of tops){let q=P(x+.4+a,h+b,s);g.fillStyle='#1c2620';g.beginPath();g.ellipse(q[0],q[1],z*k,z*k*.72,0,0,TAU);g.fill()}})}
  // Lights: each one throws its own pool on the track, so the poles count off your speed.
  for(let i=0,s=6;s<620;s+=T.lamps/2,i++){let sd=i%2?1:-1,x=sd*(i%2?6.1:5.9);add(s,()=>{if(s<near()+1)return;let a=P(x,0,s),b=P(x,8.4,s),c=P(x-sd*1.9,8.8,s);poly([a,b,c],null,'#4b525c',Math.max(1,a[2]*.12));shine(GLOW.lamp,c[0],c[1],c[2]*1.5,.95);shine(GLOW.white,c[0],c[1],c[2]*.42,1)})}
  if(T.sign)add(T.sign,()=>sign(T.sign));
  scenery.sort((a,b)=>b.s-a.s);

  // ---------- Over the track ----------
  // The black stock car: long nose, laid-back glass, slab sides, a lip on the boot.
  function stockCar(s,y,X,k){let at=(x,h)=>P(X+(2.6-x)*k,y+h*k,s),B=[[.02,.2],[0,.62],[.25,.74],[1.55,.86],[2.25,1.3],[3.05,1.36],[3.5,1.28],[4.35,.92],[5.05,.93],[5.2,1.02],[5.2,.3],[5.1,.16]];
    let hub=(x)=>{let p=at(x,.33),r=p[2]*.36*k;g.fillStyle='#050608';g.beginPath();g.arc(p[0],p[1],r,0,TAU);g.fill();g.strokeStyle='#e4c04a';g.lineWidth=Math.max(.6,r*.1);g.beginPath();g.arc(p[0],p[1],r*.78,0,TAU);g.stroke();g.fillStyle='#7d858f';g.beginPath();g.arc(p[0],p[1],r*.5,0,TAU);g.fill()};
    poly(B.map(p=>at(...p)),'#0d0f13','#aeb9c6',Math.max(.9,P(0,0,s)[2]*.045));poly([[.05,.62],[.25,.74],[1.55,.86],[1.55,.8],[.25,.67]].map(p=>at(...p)),'#5d6874');poly([[1.72,.88],[2.3,1.24],[2.55,1.27],[2.5,.88]].map(p=>at(...p)),'#3f5468');poly([[2.62,.88],[2.66,1.28],[3.05,1.29],[3.42,1.22],[3.85,.92]].map(p=>at(...p)),'#2c3b4a');poly([[.06,.44],[5.18,.52],[5.18,.45],[.06,.37]].map(p=>at(...p)),'#c9402f');hub(.98);hub(4.18);let n=at(2.75,.62);g.fillStyle='#f3f1ea';g.font=`italic 900 ${n[2]*.52*k}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('27',n[0],n[1])}
  // The entrance: a fat yellow arch, blue at the feet, standing on a gatehouse either side.
  function arch(s){let e=s+1.6,N=26,foot=3.3,k=P(0,0,s)[2],ring=(w,h)=>{let o=[];for(let i=0;i<=N;i++){let a=Math.PI*(1-i/N);o.push([Math.cos(a)*w,foot+Math.sin(a)*h])}return o},out=ring(8.5,6.5),inn=ring(5.5,4.1),band=(i,j,c)=>poly([...out.slice(i,j+1),...inn.slice(i,j+1).reverse()].map(p=>P(...p,s)),c);
    for(let sd of[-1,1]){let x0=sd<0?-8.9:5.45,x1=x0+3.45;side(sd*5.45,0,2.9,s,s+4,'#8f7220');face(x0,0,x1,2.9,s,'#e9b92c');face(x0+1.1,.95,x1-1.1,2.2,s,'#fff0c0');face(x0-.2,2.7,x1+.2,3.35,s,'#2a55a4')}
    for(let i=0;i<N;i++)poly([P(...inn[i],s),P(...inn[i+1],s),P(...inn[i+1],e),P(...inn[i],e)],mix('#e3b024',.42+.3*Math.abs(i/N-.5)));
    let l=g.createLinearGradient(0,P(0,9.8,s)[1],0,P(0,foot,s)[1]);l.addColorStop(0,'#ffd94a');l.addColorStop(1,'#dba61f');band(0,N,l);band(0,4,'#223f86');band(N-4,N,'#223f86');band(0,1,'#ffcf3a');band(N-1,N,'#ffcf3a');poly([...out].map(p=>P(...p,s)),null,'#fff0b0',Math.max(.8,k*.05));
    // The name follows the curve.
    let t='CALDER PARK',L=t.length;g.fillStyle='#1d2f63';g.font=`900 ${k*1.75}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';for(let i=0;i<L;i++){let a=Math.PI*(.5-(i-(L-1)/2)*.0565),q=P(Math.cos(a)*7,foot+Math.sin(a)*5.3,s);g.save();g.translate(q[0],q[1]);g.rotate(Math.atan2(Math.cos(a)*5.3,Math.sin(a)*7));g.fillText(t[i],0,0);g.restore()}
    for(let x of[-6.6,6.6]){let q=P(x,2.9,s);shine(GLOW.white,q[0],q[1],k*2.2,.35)}}
  // The big sign out on the highway: the car parked on top of the board, a yellow header over it and the name up the side.
  function sign(s){if(s<near()+1)return;let k=P(0,0,s)[2],x=7,w=9.4,t=(v,X,Y,h,c,wide,al='center')=>{let q=P(X,Y,s);g.fillStyle=c;g.font=`900 ${k*h}px system-ui,sans-serif`;g.textAlign=al;g.textBaseline='middle';g.fillText(v,q[0],q[1],k*wide)};
    side(x,.4,6,s,s+1.4,'#0a0b0e');face(x,.4,x+w,6,s,'#14161b');face(x+.2,3.3,x+w-.2,5.8,s,'#1d2027');face(x+.2,.6,x+w-.2,3.1,s,'#1d2027');t('TONIGHT',x+w/2,4.55,1.5,'#ffb52e',w-1);t(T.board,x+w/2,1.85,1.15,'#f3f1ea',w-1);
    for(let a of[.7,1.5])poly([P(x+a,6,s),P(x+a*.9,10.4,s)],null,'#4b525c',Math.max(1,k*.12));stockCar(s,6,x+4.9,1.32);
    side(x-.2,10.2,12.8,s,s+1.4,'#8a6a14');face(x-.2,10.2,x+w,12.8,s,'#f2c230');t('DRAGS · DRIFT · SPEEDWAY',x+w/2-.1,11.5,1,'#1d2f63',w-.9);
    face(x+w,.4,x+w+2.2,12.8,s,'#101216');for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2)face(x+w+i*.55,11.15+j*.55,x+w+(i+1)*.55,11.7+j*.55,s,'#f3f1ea');
    let q=P(x+w+1.1,5.8,s);g.save();g.translate(q[0],q[1]);g.rotate(-Math.PI/2);g.fillStyle='#f3f1ea';g.font=`900 ${k*1.3}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText('CALDER PARK',0,0,k*9.6);g.restore();
    let c=P(x+4.9,7,s);shine(GLOW.white,c[0],c[1],k*4,.3)}
  function digits(x,y,w,h,t,on){g.fillStyle='#07080a';g.fillRect(x,y,w,h);g.fillStyle=on?'#ffb52e':'#8a6420';g.font=`800 ${h*.86}px ui-monospace,Consolas,monospace`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x+w/2,y+h*.54,w*.92)}
  function bridge(s,f){for(let sd of[-1,1])poly([P(sd*6.2,0,s),P(sd*6.2,8.9,s)],null,'#4d5560',Math.max(1.5,P(0,0,s)[2]*.5));side(6.2,5.1,8.9,s,s+3,'#2a2f37');deck(-6.2,5.1,6.2,5.1,s,s+3,'#1c2027');face(-6.6,5.1,6.6,9.1,s,'#2d333c');let k=P(0,0,s)[2];
    [[-1,f.him],[1,f.you]].forEach(([sd,c])=>{let a=P(sd*3.2-2.85,8.75,s),w=k*5.7;digits(a[0],a[1],w,k*2,c.et===null?'--.--':c.et.toFixed(2),c.done);digits(a[0]+w*.17,a[1]+k*2.15,w*.66,k*1.2,c.done?Math.round(c.trap)+'':'---',c.done);
      if(c.won||c.red){let col=c.red?'#ff4a3d':'#4dff94',q=P(sd*3.2,9.75,s);g.fillStyle=col;for(let i=-3;i<=3;i++){g.beginPath();g.arc(q[0]+i*k*.72,q[1],k*.24,0,TAU);g.fill()}shine(c.red?GLOW.red:GLOW.green,q[0],q[1],k*4.4,.6,k*2)}})}
  // Your lights are the right-hand column.
  function tree(s,f){let k=P(0,0,s)[2],L=f.lamps,rows=[['pre',.8],['stage',.8],['a1',1],['a2',1],['a3',1],['green',1],['red',1]];face(-.09,0,.09,.95,s,'#5a616b');let a=P(-.62,4.02,s),b=P(.62,.92,s);g.fillStyle='#0c0e12';g.beginPath();g.roundRect(a[0],a[1],b[0]-a[0],b[1]-a[1],k*.18);g.fill();g.strokeStyle='#596270';g.lineWidth=1.5;g.stroke();
    const C={pre:['#cfe6ff','white'],stage:['#eef7ff','white'],a1:['#ffb52e','amber'],a2:['#ffb52e','amber'],a3:['#ffb52e','amber'],green:['#4dff94','green'],red:['#ff4a3d','red']};rows.forEach(([n,z],i)=>{for(let sd of[-1,1]){let on=sd<0?L.him[n]:L.you[n],q=P(sd*.29,3.76-i*.435,s),r=k*.2*z;g.fillStyle=on?C[n][0]:'#262b33';g.beginPath();g.arc(q[0],q[1],r,0,TAU);g.fill();if(on)shine(GLOW[C[n][1]],q[0],q[1],r*(n==='green'||n==='red'?4.2:2.8),.8)}})}

  // ---------- One picture ----------
  function paint(f){
    let D=cv.width/W,v=clamp(f.you.v/62),q=still?0:.25*v+1.5*v*v+jolt*3.5,sx=(rnd()-.5)*q,sy=(rnd()-.5)*q;g.setTransform(D,0,0,D,sx*D,sy*D);
    cam.f=(Math.max(Math.min(W*1.04,H*1.24),H*.95))*(1-.15*v);cam.mid=H*.55;cam.s=0;cam.c=1;cam.z=-cs;
    let far=cam.mid,sky=g.createLinearGradient(0,0,0,far);T.sky.forEach((c,i)=>sky.addColorStop([0,.5,.86,1][i],c));g.fillStyle=sky;g.fillRect(-9,-9,W+18,far+10);
    if(T.stars)for(let [x,y,r] of stars){g.fillStyle='#ffffffb0';g.fillRect(x*W,y*far*.8,r,r)}
    // Melbourne, a long way off, and the bank of the Thunderdome beside it.
    let grow=1+.35*clamp(cs/400);if(T.city)for(let [x,w,h] of towers){let X=W*.5+(x-.5)*W*1.5*grow+W*.02,hh=h*H*1.5*grow,ww=w*W*1.5;g.fillStyle='#1b2030';g.fillRect(X,far-hh,ww,hh+2);g.fillStyle='#ffd98a90';for(let y=3;y<hh-1;y+=3.4)if((x*9973+y*7|0)%3)g.fillRect(X+ww*.25,far-hh+y,1.2,1.2)}
    if(T.oval){let k=grow*H,x0=W*.66;g.fillStyle='#161a22';g.beginPath();g.moveTo(x0-k*.1,far+1);g.quadraticCurveTo(x0+k*.02,far-k*.075,x0+k*.2,far-k*.08);g.lineTo(W+20,far-k*.085);g.lineTo(W+20,far+1);g.fill();g.strokeStyle='#3a4250';g.lineWidth=1;g.beginPath();g.moveTo(x0+k*.04,far-k*.07);g.quadraticCurveTo(x0+k*.1,far-k*.095,W+20,far-k*.105);g.stroke();for(let i=0;i<6;i++)shine(GLOW.lamp,x0+k*(.08+i*.09),far-k*.11,5,.8)}
    g.fillStyle=T.ground;g.fillRect(-9,far,W+18,H-far+18);
    let n=near(),e=cs+FAR;quad(-9.6,n,-STRIP_WALL,e,'#33363b');deck(6.2,0,14,2.5,n,Math.min(e,260),'#2b3325');
    let road=g.createLinearGradient(0,far,0,H);road.addColorStop(0,'#3b3c42');road.addColorStop(1,'#2b2c31');quad(-STRIP_WALL,n,STRIP_WALL,cs+600,road);
    if(T.pad>n){quad(-STRIP_WALL,Math.max(n,-30),STRIP_WALL,T.pad,'#56565a');for(let s=Math.ceil(n/6)*6;s<=T.pad;s+=6)quad(-STRIP_WALL,s,STRIP_WALL,s+.07,'#3d3e43')}
    for(let [x,s,w,l,d] of patches){if(s+l<n)continue;if(s>cs+70)break;quad(x,s,x+w,s+l,d?'#0000001c':'#ffffff0d')}
    // Rubber: thick off the line, then two dark tracks the rest of the way.
    for(let l of[-1,1]){let x=l*STRIP_LANE;quad(x-1.15,-9,x+1.15,95,'#0b0b0e52');for(let t of[-.74,.74]){quad(x+t-.2,-9,x+t+.2,70,'#08080a80');quad(x+t-.17,70,x+t+.17,520,'#0a0a0c48')}}
    for(let sd of[-1,1])quad(sd*(STRIP_WALL-.55)-.06,n,sd*(STRIP_WALL-.55)+.06,cs+400,'#d9d6cc');for(let s=Math.max(8,Math.ceil(n/8)*8);s<cs+230;s+=8)quad(-.06,s,.06,s+3.4,'#e6e3d8');
    quad(-STRIP_WALL+.5,-.3,STRIP_WALL-.5,0,'#e6e3d8');quad(-STRIP_WALL+.5,-1.1,STRIP_WALL-.5,-.95,'#e6e3d899');
    for(let r=0;r<2;r++)for(let i=0;i<18;i++){let w=(STRIP_WALL*2-1)/18,x=-STRIP_WALL+.5+i*w;quad(x,STRIP_QUARTER+r*.8,x+w,STRIP_QUARTER+(r+1)*.8,(i+r)%2?'#0c0d10':'#f3f1ea')}
    // Light on the road: the poles, then each car's own headlights. A car just behind you still shows here.
    for(let i=0,s=6;s<620;s+=T.lamps/2,i++){if(s<n+3||s>cs+190)continue;let a=P((i%2?1:-1)*3.4,0,s),t=P(0,0,s+9)[1],b=P(0,0,Math.max(n+1,s-8))[1];shine(GLOW.lamp,a[0],a[1],a[2]*6,.2,Math.max(1,(b-t)/2))}
    for(let k of[f.him,f.you]){let s0=Math.max(n,k.s+.3),s1=k.s+34;if(s1<n+4)continue;let x=k.lane*STRIP_LANE,a=P(x,0,s0),b=P(x,0,s1),l=g.createLinearGradient(0,a[1],0,b[1]);l.addColorStop(0,'#fff1c83a');l.addColorStop(1,'#fff1c800');g.globalCompositeOperation='lighter';poly([P(x-1-(s0-k.s)*.05,0,s0),P(x+1+(s0-k.s)*.05,0,s0),P(x+2.6,0,s1),P(x-2.6,0,s1)],l);g.globalCompositeOperation='source-over'}
    for(let t of scenery)if(t.s>n-5&&t.s<e)t.fn();
    // Concrete, both sides.
    for(let sd of[-1,1]){let x=sd*STRIP_WALL;side(x,0,.95,n,cs+420,sd<0?'#a09b90':'#8f8b82');side(x,0,.2,n,cs+420,'#0000003d');deck(x,.95,x+sd*.35,.95,n,cs+420,'#c9c4b8');for(let s=Math.ceil(n/4)*4;s<cs+130;s+=4)side(x,.02,.93,s,s+.09,'#5a574f');for(let s=Math.ceil(n/52)*52;s<cs+200;s+=52)side(x,.42,.6,s,s+13,'#1b1a1c66')}
    for(let m of[[201,'1/8']]){let s=m[0];if(s>n+1&&s<cs+160)for(let sd of[-1,1]){let k=P(0,0,s)[2];face(sd*5.6-.75,1.1,sd*5.6+.75,2.1,s,'#f3f1ea');let q=P(sd*5.6,1.6,s);g.fillStyle='#16181d';g.font=`800 ${k*.8}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(m[1],q[0],q[1])}}
    let things=[];if(T.arch)things.push([T.arch,()=>arch(T.arch)]);things.push([T.bridge,()=>bridge(T.bridge,f)],[-.5,()=>tree(-.5,f)]);
    for(let k of[f.him,f.you]){let c=k.car;k.x=k.lane*STRIP_LANE;k.z=-(k.s-.32*c.len);k.h=-Math.PI/2;k.steer=0;k.time=clock;k.dir=1;let tail=k.s-c.len;if(tail>n&&k.s<cs+FAR)things.push([tail,()=>{if(P(0,0,k.s)[2]<2.4){let q=P(k.x,.7,tail);shine(GLOW.red,q[0]-q[2]*.6,q[1],5,.9);shine(GLOW.red,q[0]+q[2]*.6,q[1],5,.9);return}drawCar(k);for(let t of[-.72,.72]){let q=P(k.x+t,.68,tail);shine(GLOW.red,q[0],q[1],q[2]*(k.brk>.06?1.1:.5),k.brk>.06?.9:.5)}}])}
    for(let p of bits)things.push([p.s,()=>{let q=P(p.x,p.y,p.s),r=p.r*q[2]*2.3,age=1-p.life/p.full;g.globalAlpha=p.a*Math.min(1,age*7)*Math.min(1,p.life/p.full*1.6)*clamp((p.s-n-1.5)/6);g.drawImage(puff[p.n],q[0]-r/2,q[1]-r/2,r,r);g.globalAlpha=1}]);
    things.sort((a,b)=>b[0]-a[0]);for(let t of things)if(t[0]>n+.4&&t[0]<cs+430)t[1]();
    if(T.haze){let l=g.createLinearGradient(0,far-H*.2,0,far+H*.16);l.addColorStop(0,T.glow+'00');l.addColorStop(.55,T.glow+Math.round(T.haze*255).toString(16).padStart(2,'0'));l.addColorStop(1,T.glow+'00');g.fillStyle=l;g.fillRect(-9,far-H*.2,W+18,H*.36)}
    g.setTransform(1,0,0,1,0,0)}
  function puffAt(k,front){let L=k.car.len;for(let t of front?[0]:[-.74,.74]){let l=1.3+rnd()*1.5;bits.push({x:k.lane*STRIP_LANE+t,y:front?.8:.2,s:k.s-(front?.4:(k.car.fwd?.2:.8)*L),vx:(rnd()-.5)*1.8+T.wind,vy:.4+rnd()*.8,vs:k.v*.35-1.2,r:.26,life:l,full:l,a:front?.6:.3,n:Math.floor(rnd()*3)})}}
  function smoke(f,dt){[f.you,f.him].forEach((k,i)=>{due[i]+=(k.spin?20*ease:k.broke?16:0)*dt;while(due[i]>1){due[i]--;if(bits.length<150)puffAt(k,!!k.broke)}});for(let p of bits){p.life-=dt;let q=Math.exp(-1.7*dt);p.vx=p.vx*q+T.wind*(1-q);p.vs*=q;p.x+=p.vx*dt;p.y+=p.vy*dt;p.s+=p.vs*dt;p.r+=.8*dt}bits=bits.filter(p=>p.life>0)}
  function size(){let r=cv.parentElement;W=Math.max(1,r.clientWidth);H=Math.max(1,r.clientHeight);kit.size(W);let D=Math.min(2,devicePixelRatio||1)*ease;cv.width=W*D;cv.height=H*D}
  // f: you and him, each {car,lane,s,v,rpm,spin,broke,brk,et,trap,done,won,red}, and lamps {you,him}.
  function draw(f,now){if(cv.parentElement.clientWidth!==W||cv.parentElement.clientHeight!==H)size();let dt=clamp((now-then)/1000,0,.05);then=now;clock+=dt;slow+=(dt-slow)*.03;if(slow>.028&&ease>.5&&clock>1){ease-=.25;slow=.016;size()}
    for(let k of[f.you,f.him]){k.spinA=(last[k.lane]||0)+(k.spin?34:Math.min(k.v*3,38))*dt;last[k.lane]=k.spinA;k.freeA=k.spinA}if(f.you.jolt)jolt=1;jolt=Math.max(0,jolt-dt*3.2);
    let lead=Math.max(f.you.s,f.him.s),close=clamp(1-Math.abs(f.you.s-f.him.s)/16),mood=f.you.done||f.him.done?1:lead<=0?.34:.4+.3*close+.25*clamp((lead-250)/150);love+=(mood-love)*Math.min(1,1.6*dt);
    cs=camera(f.you.s);smoke(f,dt);paint(f)}
  size();return {draw,size}}
return {create,coast,camera}})();

// ---------- The live race, in the view's terms ----------
let stripLive=null;
const stripTrack=()=>STRIP.enabled&&typeof document.createElement('canvas').getContext==='function'?STRIP_TRACKS[STRIP.venues[(state.lastEvent||{}).eventId]]||null:null;
function stripCar(c){let look=carProfile(c.id);return {shape:look.shape,paint:look.paint,len:NATS_LENGTH[look.shape]||4.6,limit:Number(c.red)||6500,fwd:c.drive==='FWD'}}
function stripMount(cfg){let cv=document.getElementById('stripView'),track=stripTrack();stripLive=null;if(!cv||!track)return;stripLive={view:StripView.create(cv,{track,weather:((state.lastEvent||{}).weather||{}).label}),you:stripCar(cfg.playerCar),him:stripCar(cfg.rivalCar),rolled:null}}
// Reads what the race has already worked out for this frame. now is the frame's own time, so the tree turns green here in the same frame it does for the reaction clock.
function stripPaint(run,now){if(!stripLive)return;let lit=id=>/\bon(Pre|Stage|Amber|Green|Red)\b/.test((document.getElementById(id)||{}).className||''),t=run.start?Math.max(0,(now-run.start)/1000):0,rt=Math.max(0,(now-run.rivalLaunchAt)/1000),speed=(parseFloat((document.getElementById('raceSpeed')||{}).textContent)||0)/3.6,rpm=parseFloat((document.getElementById('raceRpm')||{}).textContent)||900,gone=now>=run.rivalLaunchAt&&run.greenAt!==null;
  if(stripLive.rolled===null)stripLive.rolled=now;let roll=-1.1*(1-Math.min(1,(now-stripLive.rolled)/700)),fin=run.playerFinish,p=!run.start?0:fin?1:run.broke?brokeProgress(run,t):runProgress(run,t),rp=gone?progressForRun(rt,run.rival.et):0,over=rp>=1?rt-run.rival.et:0,spin=/Wheelspin|overpowered/i.test(run.playerBase.feedback||'');
  let you={car:stripLive.you,lane:1,s:!run.start?roll:STRIP_QUARTER*roadForRun(p)+(fin?StripView.coast(fin.trap,Math.max(0,t-fin.at)):0),v:run.start?speed:0,rpm,spin:!!run.start&&!run.broke&&t<(spin?1.5:.45),broke:run.broke,pitch:run.start&&!fin?.02*Math.exp(-t*.5):0,brk:!run.start||fin&&t-fin.at>1.4?1:0,et:fin?fin.pEt:run.start?t:null,trap:fin?fin.trap:0,done:!!fin,jolt:!!run.start&&!stripLive.left};
  let him={car:stripLive.him,lane:-1,s:gone?STRIP_QUARTER*roadForRun(rp)+(rp>=1?StripView.coast(run.rival.trap,over):0):roll,v:rp<1?speedForRun(run.rival.trap,rp)/3.6:run.rival.trap/3.6,rpm:gone?4500:2200,spin:gone&&rt<.45,pitch:gone&&rp<1?.02*Math.exp(-rt*.5):0,brk:!gone||over>1.4?1:0,et:gone?Math.min(rt,run.rival.et):null,trap:run.rival.trap,done:rp>=1};if(run.start)stripLive.left=true;
  // The win light answers to the same rule as the slip.
  you.red=!!run.foul;him.red=run.rivalReaction<0&&run.greenAt!==null;if(run.reaction!==null&&run.reaction!==undefined&&(you.done||him.done)&&(you.done&&him.done||!run.broke)){let r=rtRaceOutcome(run.reaction,you.done?you.et:run.playerBase.et+run.penalty+run.heldTime,run.rivalReaction,run.rival.et).result;if(you.done&&him.done||you.red||him.red||(r==='win')===you.done){you.won=r==='win'&&!you.red;him.won=r==='loss'&&!him.red}}
  let same={pre:lit('treePre'),stage:lit('treeStage'),a1:lit('treeAmber1'),a2:lit('treeAmber2'),a3:lit('treeAmber3')};
  stripLive.view.draw({you,him,lamps:{you:{...same,green:lit('treeGreen'),red:lit('treeRed')},him:{...same,green:run.greenAt!==null&&!him.red,red:him.red}}},now)}
// Both cars are through: a moment for the clocks and the win light before the slip. The times are already fixed.
function stripHold(run,now){if(!stripLive)return false;if(!run.stripDone)run.stripDone=now;return now-run.stripDone<STRIP.hold}
// Test drive: ?strip=try. The day moves on to Calder's next night, with something to drive if the shed is bare.
let stripTrialReady=false;
function stripTrialSetup(){if(!STRIP.trial||stripTrialReady)return;stripTrialReady=true;let ev=eventById('calder_test');if(hasEventSession())state.lastEvent=null;youYangsState().entered=false;state.guidance.onboardingDismissed=true;state.money=Math.max(state.money,5000);state.respect=Math.max(state.respect,ev.reqRespect);while(daysUntil(ev))state.day++;
  if(!state.car){let c=makeOwned(carById('toranaslr5000'),'manual','Manual');calculateBuildEffects(c);state.owned.push(c);state.activeCarId=c.uid;state.car=c}}
avTrialStart('strip',STRIP);
