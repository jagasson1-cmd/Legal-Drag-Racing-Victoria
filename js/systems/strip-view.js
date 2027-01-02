// The strip from behind your car: the picture in the top half of a live race. Each track is drawn from its own entry in STRIP_TRACKS; a venue without one keeps the lane bars.
// Presentation only. It reads the run and the timing lights already on the page, and never writes to the run, the save or the result. Classic script: loads after nats-kit.js, whose camera, cars and crowd it borrows.
// Switched off. Test drive: ?strip=try, on a copy of this device's game.
const STRIP={enabled:true,trial:false,venues:{heathcote_legal:'heathcote',calder_test:'calder',mildura_regional:'mildura',state_grudge:'grudge',bend_open:'bend',sydney_challenge:'sydney',willowbank_shootout:'willowbank'},hold:1700};

const STRIP_QUARTER=402,STRIP_LANE=2.1,STRIP_WALL=5.2;
// ---------- Tracks. s is metres from the start line, x is metres right of the centre line ----------
const STRIP_TRACKS={
  // Bush track: gums, paddocks, guard rail, folding chairs, trailers and a fire in a drum. The concrete runs out at 400 ft and the rest is old bitumen you can feel.
  heathcote:{set:'heathcote',clocks:419,pad:122,lamps:104,mast:6.4,rough:2.4,rail:true,frame:'#4a4032',
    sky:['#131b33','#34466a','#a4785f','#f0b076'],hills:['#2c3546',.05,'#1f2a24',.03],ground:'#4d4a2c',apron:'#5a5233',road:['#45444a','#323136'],pave:'#625f5d',joint:'#474443',glow:'#ffc27a',haze:.05,stars:0,wind:.2,
    weather:{'Cool clear country air':{stars:1,sky:['#0a1026','#1f2d50','#5c5667','#c98f68']},'Mild and dry':{},'Warm inland night':{sky:['#1d1a35','#54395a','#c0664a','#ffab5e'],haze:.14},'Chilly dense-air night':{sky:['#04070f','#0b1428','#1f2c42','#4c5463'],stars:1,moon:true,mist:.34,wind:0,ground:'#34382a',apron:'#3c3e2d'}}},
  // Grandstand and pit lane down the left, concrete both sides, the yellow entrance arch moved over the lanes, the roadside sign with the black stock car on it, and a footbridge with the clocks past the stripe.
  calder:{arch:46,sign:112,board:'TEST & TUNE',bridge:419,stand:[-6,176],pad:60,lamps:34,
    sky:['#090d1e','#1a2240','#6e4a4a','#d58a4d'],city:true,oval:true,ground:'#22261f',glow:'#ffb45e',haze:.1,stars:0,wind:.3,
    weather:{'Cool metro evening':{},'Breezy and mild':{wind:2.4,haze:.05},'Still crisp night':{sky:['#04060f','#0a1022','#1b2338','#4a4148'],stars:1,haze:.03,wind:0},'Warm suburban night':{sky:['#120d1c','#33213a','#8f4f45','#e79a55'],haze:.24}}},
  // Flat red country with the sun going down at the far end. No grandstand: utes backed up to the fence, shade sails, and the town's lost Humpty Dumpty found again, up on his wall. Concrete the whole way, and the clocks stand either side.
  mildura:{humpty:74,camp:true,clocks:419,pad:433,lamps:72,
    sky:['#1f2350','#7a3b66','#e8693f','#ffc25e'],sun:.45,ground:'#7d3a22',apron:'#8f4527',road:['#6b5a55','#544a48'],pave:'#7a6f6a',joint:'#5b514e',glow:'#ff9a52',haze:.16,stars:0,wind:1.1,dust:3,
    weather:{'Dry warm inland air':{},'Hot lingering heat':{sky:['#1b1634','#5c2146','#c93a2c','#ff8f3c'],sun:0,haze:.34,wind:.4,dust:1,ground:'#6b2e1c',apron:'#7a3820'},'Cooling desert-style night':{sky:['#03040d','#0a0f26','#2a2142','#8a4a44'],sun:0,stars:1,haze:.05,wind:.5,dust:.6,ground:'#3d2018',apron:'#4a271b',road:['#4a4145','#38343a'],pave:'#5b5557',joint:'#423d40'},'Dry dusty evening':{sky:['#3a2f45','#8d5148','#cf7a44','#f0b064'],sun:.3,haze:.42,wind:2.6,dust:11}}},
  // Nobody has put the big lights on. Two rows of cars with their headlights across the lanes, people hard up against the fence, and no one cheering.
  grudge:{set:'grudge',clocks:417,pad:18,lamps:150,mast:7,rough:1.5,calm:.34,dim:.62,frame:'#23262c',wall:['#6d6a64','#5a5751','#7f7b73'],
    sky:['#04050a','#080b14','#10141f','#232532'],hills:['#0c0f17',.035,'#0a0c11',.02],ground:'#15171a',apron:'#1f2125',road:['#2b2c31','#202125'],pave:'#3b3b3e',joint:'#2c2c2f',glow:'#ffd9a0',haze:.05,hang:3,stars:0,wind:.15,
    weather:{'Cool Victorian evening':{},'Mild with light crosswind':{wind:1.8,hang:1},'Cold and crisp':{stars:1,sky:['#03050c','#070d1b','#101a2c','#26303f'],mist:.14,wind:0},'Cloud cover holding heat':{sky:['#12131a','#1b1c24','#2a2628','#4b3b33'],haze:.12,hang:4}}},
  // Everything new and nothing in the way: open plains to the edge of the world, one clean stand, grass mounds, and the control tower lit up on the right.
  bend:{set:'bend',bridge:419,pad:STRIP_QUARTER+12,lamps:44,mast:12.5,led:true,smooth:true,frame:'#e6eaee',frameInk:'#1d4e7a',wall:['#dfe3e6','#c9ced3','#f4f6f7','#2478a8'],
    sky:['#142a57','#3a6aa6','#a9b7c4','#ffd49a'],hills:['#7a7f6a',.012,'#6b6a45',.006],ground:'#7a7040',apron:'#7f8488',road:['#5b5e64','#4a4d53'],pave:'#8d9195',joint:'#7b7f84',glow:'#dceaff',haze:.05,stars:0,wind:1.4,
    weather:{'Cool open-plains breeze':{},'Crisp SA evening':{sky:['#081236','#17346e','#5a6f9c','#e7a878'],stars:1,haze:0,wind:.5},'Mild and settled':{sky:['#1b2a55','#5a6a9c','#c79a92','#ffd08c'],wind:.2},'Warm with crosswind':{sky:['#33315c','#8a5f7c','#e59a6c','#ffd98f'],wind:2.8,haze:.1}}},
  // The big one. Packed stands down both sides, light towers, a wall of noise and cameras going off, and black rubber the whole way.
  sydney:{set:'sydney',bridge:419,pad:500,lamps:52,mast:14,led:true,smooth:true,rubber:1.6,frame:'#1c2330',frameInk:'#8fc4ff',wall:['#c3c8cf','#aab0b8','#eef1f4','#2f6fd0'],city:true,
    sky:['#070a1c','#151a3a','#3a2f55','#8a5a5c'],hills:['#141829',.03,'#10131f',.015],ground:'#1a1f1d',apron:'#3a3e45',road:['#34363c','#26282d'],pave:'#46484d',joint:'#37393d',glow:'#e9f1ff',haze:.14,flash:5,stars:0,wind:.5,
    weather:{'Humid coastal night':{haze:.24},'Mild sea breeze':{wind:1.8,sky:['#0a1026','#1a2749','#3c4468','#80727c'],haze:.08},'Sticky warm air':{sky:['#150c20','#331b3c','#6b3a4a','#b56f52'],haze:.3},'Cool clear coastal evening':{sky:['#040817','#0b1530','#1d2b50','#4f5a78'],stars:1,haze:.03}}},
  // Hot, still and half empty. Pit garages down the right, every second one shut; the open ones have a crew with their heads down. Bugs round every light.
  willowbank:{set:'willowbank',clocks:419,pad:640,lamps:58,mast:9.5,calm:.5,rubber:1.35,bugs:1,frame:'#2f3a33',wall:['#b8b3a6','#a29d91','#d8d3c5'],
    sky:['#0a0f22','#1c2340','#4d3a52','#a8624e'],hills:['#1a2236',.075,'#141d1c',.035],ground:'#263021',apron:'#454643',road:['#55534f','#45433f'],pave:'#5f5c57',joint:'#4b4844',glow:'#ffd08a',haze:.12,stars:1,wind:.1,
    weather:{'Warm Queensland night':{},'Humid and still':{sky:['#0c0f1c','#1e2236','#3c3546','#6d4c4c'],stars:0,storm:true,haze:.28,bugs:1.6,wind:0},'Cool dry winter air':{sky:['#03060f','#0a1530','#223358','#6a5a68'],haze:0,bugs:0,wind:.2},'Mild with a light breeze':{wind:1.2,bugs:.5,sky:['#0b1430','#25365e','#6a5670','#c98560']}}}};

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
  const GLOW={lamp:glowOf(T.glow),white:glowOf('#fff6dc'),red:glowOf('#ff4a3d'),amber:glowOf('#ffb52e'),green:glowOf('#4dff94'),sun:glowOf('#ff8a3c',128)};
  const shine=(im,x,y,r,a=1,ry=r)=>{g.globalAlpha=a;g.globalCompositeOperation='lighter';g.drawImage(im,x-r,y-ry,r*2,ry*2);g.globalCompositeOperation='source-over';g.globalAlpha=1};
  // ---------- What stands beside the track ----------
  const patches=[];for(let i=0;i<620;i++)patches.push([(rnd()*2-1)*(STRIP_WALL-.3),rnd()*560-20,.12+rnd()*.7,.5+rnd()*3.2,rnd()>.45]);patches.sort((a,b)=>a[1]-b[1]);
  const stars=[];for(let i=0;i<70;i++)stars.push([rnd(),rnd()*.9,.4+rnd()*.9]);
  const towers=[];for(let i=0;i<30;i++)towers.push([.5+(i-15)*.0135+(rnd()-.5)*.008,.006+rnd()*.008,.014+rnd()*.05*Math.exp(-((i-15)**2)/60)]);
  const scenery=[],add=(s,fn)=>scenery.push({s,fn}),person=(x,y,s,keen)=>({x,y,s,keen,n:Math.floor(rnd()*16),ph:rnd()*TAU,sp:.8+rnd()*.6});
  const people=(list,far)=>{if(T.quiet)return;for(let p of list){let q=P(p.x,p.y,p.s),h=q[2]*1.5;if(q[0]<-20||q[0]>W+20||p.s<near()+2)continue;let wild=clamp(love*1.3-p.keen*.55);if(h<7){g.fillStyle=(T.dim?['#4a4038','#33282a','#28313c','#3d3a30']:['#c9a58a','#8a5a50','#56708c','#a79a72'])[p.n%4];g.fillRect(q[0]-h*.2,q[1]-h,Math.max(1,h*.42),h*.8);continue}let up=wild>.4,b=still?0:Math.abs(Math.sin(clock*(3+wild*5)*p.sp+p.ph))*.3*wild,w=h*.6;g.drawImage(crowd[p.n*2+(up?1:0)],q[0]-w/2,q[1]-h-b*q[2],w,h)}};
  // On a night without floodlights the people are mostly shape.
  const crowd=T.dim?folk.map(im=>{let c=document.createElement('canvas');c.width=im.width;c.height=im.height;let q=c.getContext('2d');q.drawImage(im,0,0);q.globalCompositeOperation='source-atop';q.fillStyle=`rgba(7,9,16,${T.dim})`;q.fillRect(0,0,c.width,c.height);return c}):folk;
  const STEP=8;if(T.camp)camp();
  if(T.stand)for(let s=T.stand[0];s<T.stand[1];s+=STEP){let seats=[];for(let r=6;r>=0;r--)for(let i=0;i<8;i++)if(rnd()<.84)seats.push(person(-10.4-r*.95,.95+r*.82,s+i*1+rnd()*.5,rnd()));seats.sort((a,b)=>b.s-a.s||a.x-b.x);const end=s+STEP>=T.stand[1],pole=(s/STEP|0)%2===0;
    add(s+STEP/2,()=>{let e=s+STEP;side(-17.6,0,10.4,s,e,'#1d2129');for(let r=6;r>=0;r--){let x=-10-r*.95,y=.9+r*.82;deck(x-.95,y,x,y,s,e,r%2?'#5d626b':'#6a7079');side(x,y-.82,y,s,e,r%2?'#3f444c':'#484e57')}
      people(seats);side(-9.6,0,1.15,s,e,'#8e2f28');
      deck(-18,10.8,-9.6,11.7,s,e,'#59606b');side(-9.6,11.2,11.8,s,e,'#c9402f');if(pole&&s>near()){let a=P(-9.7,.5,s),b=P(-9.7,11.4,s);poly([a,b],null,'#39404a',Math.max(1,a[2]*.2))}
      let l=P(-10.4,10.9,s+4);if(s+4>near()+2)shine(GLOW.white,l[0],l[1],l[2]*2.4,.55)})}
  // Pit lane, between the stand and the wall: gazebos and people leaning on the concrete.
  if(T.stand){const TENTS=['#2f5d8c','#c23b2e','#e8e4d8','#3a7a52','#d6a02c'];for(let i=0;i<9;i++){let s=14+i*20+rnd()*6,c=TENTS[i%5],crew=[0,1,2].map(j=>person(-6.3-rnd()*.5,0,s-3+j*2.2+rnd(),rnd()));
    add(s,()=>{for(let [x,z] of [[-8.9,s+3],[-6.5,s+3],[-8.9,s],[-6.5,s]])if(z>near()+1)poly([P(x,0,z),P(x,2.2,z)],null,'#9aa1aa',Math.max(1,P(x,0,z)[2]*.06));if(s>near()+1){poly([P(-9.1,2.2,s+3.2),P(-6.3,2.2,s+3.2),P(-7.7,3.1,s+1.5)],mix(c,.55));poly([P(-6.3,2.2,s-.2),P(-6.3,2.2,s+3.2),P(-7.7,3.1,s+1.5)],mix(c,.7));poly([P(-9.1,2.2,s-.2),P(-6.3,2.2,s-.2),P(-7.7,3.1,s+1.5)],mix(c,.9))}people(crew)})}
  // The bank on the right. Nobody stands in front of the sign.
  for(let s=0;s<250;s+=10){if(T.sign&&s>T.sign-55&&s<T.sign+8)continue;let mob=[];for(let i=0;i<(s<120?9:4);i++){let x=7.6+rnd()*5;mob.push(person(x,(x-6.2)*.32,s+rnd()*10,rnd()))}mob.sort((a,b)=>b.s-a.s);add(s+5,()=>people(mob))}
  // Past the stand: race transporters and vans backed up to the wall on the left, gum trees on the right.
  for(let i=0;i<8;i++){let s=194+i*25+rnd()*6,c=['#e8e4d8','#3f5f86','#c9402f','#b9bec4'][i%4],l=5+rnd()*8,h=2.4+rnd()*1.3;add(s,()=>{side(-7,.5,h,s,s+l,mix(c,.62));if(s>near()){face(-9.4,.5,-7,h,s,mix(c,.42));let q=P(-8.2,h+.3,s);shine(GLOW.lamp,q[0],q[1],q[2]*1.6,.35)}})}
  for(let i=0;i<16;i++){let s=150+i*27+rnd()*16,x=9+rnd()*7,h=6+rnd()*5,tops=[0,1,2,3].map(()=>[(rnd()-.5)*3.4,(rnd()-.35)*2.4,1.3+rnd()*1.1]);add(s,()=>{if(s<near()+4)return;let k=P(0,0,s)[2];poly([P(x,.5,s),P(x+.5,h,s)],null,'#4a4740',Math.max(1,k*.3));for(let [a,b,z] of tops){let q=P(x+.4+a,h+b,s);g.fillStyle='#1c2620';g.beginPath();g.ellipse(q[0],q[1],z*k,z*k*.72,0,0,TAU);g.fill()}})}}
  // Nothing stands between you and Humpty.
  // Lights: each one throws its own pool on the track, so the poles count off your speed.
  for(let i=0,s=6;s<620;s+=T.lamps/2,i++){if(i%2&&T.humpty&&s<T.humpty&&s>T.humpty-60)continue;let sd=i%2?1:-1,x=sd*(i%2?6.1:5.9);add(s,()=>{if(s<near()+1)return;let a=P(x,0,s),b=P(x,T.mast||8.4,s),c=P(x-sd*1.9,(T.mast||8.4)+.4,s);poly(T.led?[a,b]:[a,b,c],null,T.led?'#8b939c':'#4b525c',Math.max(1,a[2]*(T.led?.18:.12)));
    if(T.led){let q=b[2];g.fillStyle='#f6faff';for(let r=0;r<2;r++)for(let j=-1;j<2;j++)g.fillRect(b[0]+(j-.4)*q*.75,b[1]+r*q*.62-q*.7,Math.max(1,q*.55),Math.max(1,q*.42));shine(GLOW.lamp,b[0],b[1],q*3.4,.7)}else{shine(GLOW.lamp,c[0],c[1],c[2]*1.5,.95);shine(GLOW.white,c[0],c[1],c[2]*.42,1)}
    if(T.bugs&&!still&&c[2]>9)for(let j=0;j<14*T.bugs;j++){let t=clock*(1.1+j%5*.35)+j*2.4,R=c[2]*(.35+(j*37%10)*.09);g.fillStyle='#fff3cfcc';g.fillRect(c[0]+Math.cos(t)*R,c[1]+Math.sin(t*1.7+j)*R*.7,1.6,1.6)}})}


  // ---------- Things to put beside a track. sd is -1 for the left, 1 for the right ----------
  function stand({sd=-1,from,to,rows=7,fill=.84,x=9.6,roof='#59606b',trim='#c9402f',front='#8e2f28',back='#1d2129',tread=['#5d626b','#6a7079']}){let top=rows*.82+4.6,deep=x+.4+rows*.95;for(let s=from,i=0;s<to;s+=STEP,i++){let seats=[];for(let r=rows-1;r>=0;r--)for(let j=0;j<8;j++)if(rnd()<fill)seats.push(person(sd*(x+.8+r*.95),.95+r*.82,s+j+rnd()*.5,rnd()));seats.sort((a,b)=>b.s-a.s||(b.x-a.x)*sd);let few=seats.filter((q,j)=>j%2);
    add(s+STEP/2,()=>{let e=s+STEP;side(sd*deep,0,top,s,e,back);for(let r=rows-1;r>=0;r--){let X=sd*(x+.4+r*.95),y=.9+r*.82;deck(X+sd*.95,y,X,y,s,e,tread[r%2]);side(X,y-.82,y,s,e,mix(tread[r%2],.66))}people(s>cs+105?few:seats);side(sd*x,0,1.15,s,e,front);
      deck(sd*(deep+.4),top+.4,sd*x,top+1.3,s,e,roof);side(sd*x,top+.8,top+1.4,s,e,trim);if(i%2===0&&s>near()){let a=P(sd*(x+.1),.5,s),b=P(sd*(x+.1),top+1,s);poly([a,b],null,'#39404a',Math.max(1,a[2]*.18))}let l=P(sd*(x+.8),top+.5,s+4);if(s+4>near()+2)shine(GLOW.white,l[0],l[1],l[2]*2.4,.5)})}}
  function gum(x,s,h,leaf='#1c2620',bark='#4a4740'){let tops=[0,1,2,3].map(()=>[(rnd()-.5)*h*.5,(rnd()-.35)*h*.3,h*(.17+rnd()*.13)]),lean=(rnd()-.4)*h*.12;add(s,()=>{if(s<near()+4||s>cs+FAR)return;let k=P(0,0,s)[2];poly([P(x,0,s),P(x+lean,h,s)],null,bark,Math.max(1,k*h*.035));for(let [a,b,z] of tops){let q=P(x+lean+a,h+b,s);poly([P(x+lean*.6,h*.6,s),q],null,bark,Math.max(.8,k*h*.014));g.fillStyle=leaf;g.beginPath();g.ellipse(q[0],q[1],z*k,z*k*.68,0,0,TAU);g.fill()}})}
  function tuft(x,s,w,h,c){add(s,()=>{if(s<near()+2||s>cs+150)return;let q=P(x,0,s),k=q[2];g.fillStyle=c;g.beginPath();g.ellipse(q[0],q[1]-h*k*.45,w*k,h*k*.6,0,0,TAU);g.fill()})}
  function parked(shape,paint,x,s,h,beams){let c={shape,paint,len:4.6,limit:6000,fwd:false},k={car:c,x,z:-s,h,rpm:0,time:0,steer:0,dir:1,spinA:s,freeA:s};add(s,()=>{if(s<=near()+5||s>cs+150)return;drawCar(k);});if(beams)// Each beam fades before it reaches you, so passing them at speed never flickers.
    add(s-1.2,()=>{if(s<=near()+3||s>cs+130)return;let sd=Math.sign(x),X=x-sd*2.4,a=P(X,0,s),b=P(-sd*4.8,0,s),l=g.createLinearGradient(a[0],0,b[0],0);l.addColorStop(0,'#fff1c8a0');l.addColorStop(.55,'#fff1c838');l.addColorStop(1,'#fff1c800');g.globalCompositeOperation='lighter';g.globalAlpha=clamp((s-cs-9)/22);poly([P(X,0,s-.9),P(-sd*4.8,0,s-3.8),P(-sd*4.8,0,s+3.8),P(X,0,s+.9)],l);poly([P(X,.8,s-.7),P(-sd*2,2.3,s-2.4),P(-sd*2,.1,s-2.4),P(X,.6,s-.7)],'#fff1c812');g.globalAlpha=1;g.globalCompositeOperation='source-over';for(let t of[-.65,.65]){let q=P(X,.78,s+t);shine(GLOW.white,q[0],q[1],q[2]*1.9,.95);shine(GLOW.white,q[0],q[1],q[2]*.6,1)}})}
  function mob(sd,s,n,x0,x1,up=()=>0,span=8){let l=[];for(let i=0;i<n;i++){let x=x0+rnd()*(x1-x0);l.push(person(sd*x,up(x),s+rnd()*span,rnd()))}l.sort((a,b)=>b.s-a.s);add(s+span/2,()=>people(l))}
  function box(x0,x1,s0,s1,h,c,y=0){add((s0+s1)/2,()=>{let sd=Math.sign(x0+x1),X=sd<0?Math.max(x0,x1):Math.min(x0,x1);side(X,y,h,s0,s1,mix(c,.7));deck(x0,h,x1,h,s0,s1,mix(c,.9));if(s0>near())face(Math.min(x0,x1),y,Math.max(x0,x1),h,s0,mix(c,.48))})}
  function tent(sd,s,c,x=6.4){let a=sd*(x+2.6),b=sd*x,m=(a+b)/2;add(s+1,()=>{for(let [X,z] of [[a,s+3],[b,s+3],[a,s],[b,s]])if(z>near()+1)poly([P(X,0,z),P(X,2.2,z)],null,'#9aa1aa',Math.max(1,P(X,0,z)[2]*.06));if(s>near()+1){poly([P(a,2.2,s+3),P(b,2.2,s+3),P(m,3.1,s+1.5)],mix(c,.55));poly([P(b,2.2,s),P(b,2.2,s+3),P(m,3.1,s+1.5)],mix(c,.7));poly([P(a,2.2,s),P(b,2.2,s),P(m,3.1,s+1.5)],mix(c,.9))}})}
  function mound(sd,from,to,h,c,n){for(let s=from;s<to;s+=20){add(s+20,()=>{deck(sd*6.4,0,sd*15,h,s,s+20,c);if(s>near()&&s+20>=to-1)poly([P(sd*6.4,0,s),P(sd*15,h,s),P(sd*15,0,s)],mix(c,.7))});if(n)for(let j=0;j<20;j+=10)mob(sd,s+j,n,7.4,14,x=>(x-6.4)/8.6*h,10)}}
  function flag(sd,s,c,x=6.1){add(s,()=>{if(s<near()+2||s>cs+160)return;let k=P(0,0,s)[2],X=sd*x,w=still?0:Math.sin(clock*(2+T.wind*2.5)+s)*(.1+T.wind*.12),L=.75+Math.min(.5,T.wind*.2);poly([P(X,0,s),P(X,4.6,s)],null,'#c9ced4',Math.max(1,k*.07));poly([P(X,4.6,s),P(X+L*.7,4.45+w*.4,s),P(X+L,3.6+w,s),P(X+L*.8,2.2+w*.6,s),P(X,1.7,s)],c)})}
  // ---------- What stands beside each track ----------
  const SETS={
    heathcote(){for(let i=0;i<34;i++)gum((i%2?1:-1)*(10+rnd()*12),22+i*17+rnd()*12,8+rnd()*7,['#1f2b22','#27332a','#2d3524'][i%3],'#6a6156');for(let i=0;i<130;i++)tuft((i%2?1:-1)*(5.9+rnd()*8),4+i*4.3+rnd()*3,.25+rnd()*.4,.3+rnd()*.5,['#7a6f42','#665f3a','#4f5632'][i%3]);
      // Cars, utes and trailers nosed in along the rail, and the people who came with them.
      const CARS_=[['sedan','#8d959e'],['ute','#c9c3b2'],['hatch','#3c8088'],['sedan','#4a5fa5'],['wagon','#7f9071'],['coupe','#b5302b'],['ute','#4a6c8c'],['fourwd','#b9ab8c']];
      for(let i=0;i<15;i++){let sd=i%3===2?1:-1,s=12+i*11.5+rnd()*4,[a,b]=CARS_[i%8];parked(a,b,sd*10.4,s,sd<0?Math.PI:0);if(i%4===1)box(sd*8.6,sd*13,s+3.4,s+5.6,1.1,'#7d7466',.5);
        for(let j=0;j<3;j++){let x=6.5+rnd()*1.2,z=s+2+j*1.5,c=['#2f5d8c','#3a7a52','#c23b2e'][(i+j)%3],q=[person(sd*x,-.25,z,.6+rnd()*.4)];add(z+.1,()=>{if(z>near()+1)face(sd*x-.38,.35,sd*x+.38,1.15,z+.1,c);people(q)})}if(i%3===0)mob(sd,s+4,3,6.2,7.6,undefined,4)}
      for(let s of[34,58,82,140])tent(-1,s,['#3a7a52','#e8e4d8','#2f5d8c','#d6a02c'][s%4],7);
      // Party lights strung along the left, and a fire in a drum.
      for(let s=8;s<130;s+=12)add(s+6,()=>{if(s>near()+1){let k=P(0,0,s)[2];poly([P(-6.6,0,s),P(-6.6,3.5,s)],null,'#5b5143',Math.max(1,k*.09))}for(let j=0;j<8;j++){let z=s+j*1.5;if(z<near()+2||z>cs+90)continue;let q=P(-6.6,3.45-Math.sin(j/8*Math.PI)*.6,z);shine(GLOW.lamp,q[0],q[1],Math.max(2,q[2]*.28),.95)}});
      for(let [x,s] of[[7.6,46],[-8.2,104]])add(s,()=>{if(s<near()+2)return;let q=P(x,1.1,s),k=q[2],f=still?1:.85+.15*Math.sin(clock*11)+.1*Math.sin(clock*23);shine(GLOW.sun,q[0],q[1]-k*.3,k*3.4*f,.8);face(x-.36,0,x+.36,1,s,'#33251d');g.fillStyle='#ffb03a';for(let j=-1;j<2;j++){g.beginPath();g.moveTo(q[0]+j*k*.22-k*.15,q[1]);g.quadraticCurveTo(q[0]+j*k*.22,q[1]-k*(.75-Math.abs(j)*.25)*f*1.6,q[0]+j*k*.22+k*.15,q[1]);g.fill()}});
      // A post-and-wire paddock fence, further out.
      for(let s=150;s<560;s+=8)add(s,()=>{if(s<near()+3||s>cs+110)return;for(let sd of[-1,1])poly([P(sd*7.4,0,s),P(sd*7.4,1.25,s)],null,'#7b6a52',Math.max(1,P(0,0,s)[2]*.13))})},
    grudge(){const CARS_=[['sedan','#23262b'],['coupe','#7a1f1c'],['sedan','#d5d8da'],['hatch','#30435e'],['ute','#1f2a23'],['sedan','#c9722b'],['coupe','#4b3a63'],['boxsedan','#8d959e']];
      for(let i=0;i<30;i++){let sd=i%2?1:-1,s=9+i*5.6+rnd()*2.5,[a,b]=CARS_[(i*3)%8];parked(a,b,sd*10.6,s,sd<0?0:Math.PI,i%4!==3)}
      // Shoulder to shoulder at the fence, all the way to half track.
      for(let s=2;s<204;s+=6)for(let sd of[-1,1])mob(sd,s,s<110?6:3,5.95,7.3,undefined,5);
      for(let s=0;s<260;s+=4)add(s+.05,()=>{if(s<near()+1||s>cs+70)return;for(let sd of[-1,1]){let k=P(0,0,s)[2];poly([P(sd*5.75,.6,s),P(sd*5.75,2.1,s)],null,'#59606a',Math.max(.8,k*.05));poly([P(sd*5.75,2.1,s),P(sd*5.75,2.1,s+4)],null,'#59606a',Math.max(.8,k*.035))}});
      // Sheds and shipping containers, whatever is at tonight's place.
      for(let i=0;i<9;i++){let sd=i%2?1:-1,s=150+i*42;box(sd*13,sd*26,s,s+24,5+rnd()*3,['#1d2127','#24221f','#1a2320'][i%3])}for(let i=0;i<10;i++){let sd=i%2?-1:1,s=206+i*21,c=['#4b2a22','#22384a','#3a3f2a','#4a4338'][i%4];box(sd*7.2,sd*9.7,s,s+12,2.6,c);if(i%3===0)box(sd*7.2,sd*9.7,s,s+12,5.2,mixHex(c),2.6)}
      for(let s of[222,330])add(s,()=>{if(s<near()+2)return;let q=P(13,4.4,s);shine(GLOW.lamp,q[0],q[1],q[2]*3,.8)})},
    bend(){stand({sd:-1,from:-6,to:90,rows:6,fill:.8,roof:'#eef2f5',trim:'#2478a8',front:'#1d4e7a',back:'#39424c',tread:['#7e868f','#8d959e']});mound(-1,98,238,2.6,'#5e6b3a',5);mound(1,70,238,2.6,'#66723f',6);
      // The control tower: four floors of glass.
      add(44,()=>{for(let f=0;f<4;f++){let y=f*3.3;side(8.6,y,y+3.3,26,48,'#c9d0d6');side(8.55,y+.7,y+2.8,26.6,47.4,f===3?'#ffe9b0':'#7fb0cf');if(26>near()){face(8.6,y,17,y+3.3,26,'#aeb6bd');face(9.1,y+.7,16.5,y+2.8,26,f===3?'#ffd98a':['#5f93b5','#77a9c8','#6b9dbe'][f])}}deck(8.2,13.2,17.4,13.2,25.4,48.6,'#f4f7f9');side(8.2,13.2,13.8,25.4,48.6,'#2478a8');if(25.4>near())face(8.2,13.2,17.4,13.8,25.4,'#2478a8')});
      for(let i=0;i<14;i++)flag(i%2?1:-1,12+i*15,['#2478a8','#f2f5f7','#e8a03c'][i%3]);for(let i=0;i<7;i++)tent(1,4+i*9.2,'#f2f5f7',6.2);mob(1,2,7,6.3,8,undefined,10);mob(1,54,7,6.3,8,undefined,10);
      // Wheat to the horizon.
      for(let i=0;i<120;i++)tuft((i%2?1:-1)*(8+rnd()*16),244+i*3+rnd()*2,.7+rnd()*.7,.35+rnd()*.2,['#a8975a','#978749','#b7a669'][i%3])},
    sydney(){stand({sd:-1,from:-6,to:210,rows:8,fill:.96,roof:'#39424f',trim:'#2f6fd0',front:'#1d3f7a',back:'#141923'});stand({sd:1,from:-6,to:178,rows:7,fill:.95,x:8.6,roof:'#39424f',trim:'#2f6fd0',front:'#1d3f7a',back:'#141923'});
      for(let s=4;s<210;s+=9)mob(-1,s,5,6.1,8.6,undefined,9);for(let s=4;s<176;s+=9)mob(1,s,4,6.1,8,undefined,9);for(let i=0;i<8;i++)tent(-1,16+i*24,['#2f6fd0','#eef1f4','#c9402f'][i%3],6.2);
      for(let i=0;i<16;i++)flag(i%2?1:-1,10+i*13,['#2f6fd0','#eef1f4'][i%2]);
      for(let i=0;i<18;i++){let sd=i%2?1:-1,s=(sd<0?222:190)+Math.floor(i/2)*24,c=['#eef1f4','#c9402f','#2f6fd0','#23262b','#d6a02c'][i%5];box(sd*7,sd*10.4,s,s+15,4.1,c);if(i%3===0)mob(sd,s+15,4,6.2,7.6,undefined,6)}},
    willowbank(){stand({sd:-1,from:-6,to:120,rows:6,fill:.26,roof:'#4e5a52',trim:'#8c3b2c',front:'#5a3b2f',back:'#1c2320',tread:['#6a675f','#77746b']});for(let s=8;s<130;s+=22)mob(-1,s,2,6.2,8,undefined,10);
      // Pit garages. Every second one is shut.
      for(let i=0;i<20;i++){let s=6+i*8,open=i%2===0||i===7,crew=open?[0,1,2].slice(0,1+i%3).map(j=>person(8.1+rnd()*.7,0,s+2+j*1.7+rnd(),1)):[];crew.sort((a,b)=>b.s-a.s);
        add(s+4,()=>{let e=s+8;side(9.4,0,4.6,s,e,'#8a8577');deck(8.4,4.7,16,5.3,s,e,'#59625b');side(8.4,4.5,4.9,s,e,'#8c3b2c');side(9.38,0,3.5,s+.8,e-.8,open?'#ffe2a0':'#5e6b66');if(open){side(9.36,0,1.25,s+2.2,e-2.2,'#5d4a36');let q=P(9.3,2.6,s+4);if(s+4>near()+2)shine(GLOW.lamp,q[0],q[1],q[2]*2.8,.6);deck(5.4,0.01,9.4,.01,s+.6,e-.6,'#ffd08a2e')}else for(let y=.6;y<3.4;y+=.55)side(9.36,y,y+.07,s+.8,e-.8,'#48544f');if(i===0&&s>near())face(9.4,0,16,4.6,s,'#6d695e');people(crew)})}
      for(let i=0;i<6;i++){let s=30+i*26;parked(['sedan','coupe','fastback'][i%3],['#c23b2e','#23262b','#d9772b','#dfe2e4','#3d6fb0','#4f8f3f'][i],7.4,s,-Math.PI/2)}
      for(let i=0;i<14;i++){let s=136+i*22+rnd()*9,x=(i%2?1:-1)*(9+rnd()*7),h=7+rnd()*3.5;if(x>0&&s<176)continue;add(s,()=>{if(s<near()+4||s>cs+240)return;let k=P(0,0,s)[2],t=P(x+.6,h,s);poly([P(x,0,s),P(x+.15,h*.5,s),t],null,'#5a4f42',Math.max(1,k*.3));for(let j=0;j<9;j++){let a=j/9*TAU+x,b=Math.cos(a)*2.6,c=Math.sin(a)*.9;poly([t,P(x+.6+b*.55,h+.75+c*.4,s),P(x+.6+b,h-.5+c,s)],null,j%2?'#22352a':'#2c4334',Math.max(1.2,k*.26))}})}
      for(let i=0;i<20;i++)gum((i%2?1:-1)*(12+rnd()*12),190+i*20+rnd()*9,8+rnd()*6,'#17221c')}};
  function mixHex(c){return '#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*.8).toString(16).padStart(2,'0')).join('')}
  function camp(){
    // Utes backed up to the fence, with the tray for a grandstand.
    const UTES=['#e9e6dc','#c2452f','#3b6a86','#d3a23a','#6f8a5a','#e9e6dc','#7a4a63'];for(let i=0;i<13;i++){let s=6+i*13+rnd()*4,left=i%3!==2,sd=left?-1:1;if(!left&&s>T.humpty-42&&s<T.humpty+12)continue;let c={shape:'ute',paint:UTES[i%7],len:5,limit:6000,fwd:false},k={car:c,x:sd*9.6,z:-s,h:left?Math.PI:0,rpm:0,time:0,steer:0,dir:1,spinA:i,freeA:i},up=[0,1,2].map(j=>person(sd*(7.5+j*.35),.75,s-.6+j*.6,rnd())),by=[0,1,2,3].map(j=>person(sd*(6.2+rnd()*.7),0,s+2.4+j*1.3+rnd(),rnd()));
      add(s+3,()=>people(by));add(s,()=>{if(s>near()+5&&s<cs+130)drawCar(k);people(up)})}
    // Shade sails along the fence.
    for(let i=0;i<6;i++){let s=20+i*24+rnd()*5,c=['#d9b45a','#4f8f8a','#d8693a'][i%3];add(s+4,()=>{if(s<near()+1)return;for(let [x,y,z] of [[-7,3.4,s],[-12,4.6,s],[-12,3.2,s+8],[-7,4.4,s+8]])poly([P(x,0,z),P(x,y,z)],null,'#d5cfc4',Math.max(1,P(x,0,z)[2]*.08));poly([P(-7,3.4,s),P(-9.5,3.5,s+1),P(-12,4.6,s),P(-11.4,3.5,s+4),P(-12,3.2,s+8),P(-9.5,3.5,s+7),P(-7,4.4,s+8),P(-7.6,3.5,s+4)],mix(c,.72))})}
    // Vines on the right, scrub on the left, saltbush everywhere.
    for(let s=150;s<640;s+=20)add(s+10,()=>{for(let x=25;x>=9;x-=4){side(x,.35,1.6,s,s+20,'#3c4424');deck(x,1.6,x+.9,1.6,s,s+20,'#5c6632')}});
    const bush=(x,s,w,h,c)=>add(s,()=>{if(s<near()+2||s>cs+170)return;let q=P(x,0,s),k=q[2];g.fillStyle=c;g.beginPath();g.ellipse(q[0],q[1]-h*k*.45,w*k,h*k*.6,0,0,TAU);g.fill()});
    for(let i=0;i<150;i++){let sd=i%2?1:-1;bush(sd*(6.1+rnd()*(i%4<2?2:9)),4+i*4+rnd()*3,.3+rnd()*.5,.35+rnd()*.5,['#5f6243','#74704a','#4d4f38'][i%3])}
    for(let i=0;i<26;i++){let s=130+i*17+rnd()*12,x=-(9+rnd()*13),h=3+rnd()*2.4,tops=[0,1,2].map(j=>[(j-1)*1.5+rnd()*.5,rnd()*.7,1+rnd()*.6]);add(s,()=>{if(s<near()+4)return;let k=P(0,0,s)[2];for(let [a] of tops)poly([P(x,0,s),P(x+a,h,s)],null,'#4a2c22',Math.max(1,k*.14));for(let [a,b,z] of tops){let q=P(x+a,h+b,s);g.fillStyle='#39402a';g.beginPath();g.ellipse(q[0],q[1],z*k*1.15,z*k*.6,0,0,TAU);g.fill()}})}}

  if(T.set)SETS[T.set]();if(T.sign)add(T.sign,()=>sign(T.sign));if(T.humpty)add(T.humpty,()=>humpty(T.humpty));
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
  // Humpty, in metres, sitting on his wall with his boots over the edge. Leave before green and he gets such a fright that he goes over.
  // fall is seconds since he left the wall: 0 while he is sitting there, DOWN when he meets the ground.
  const DOWN=.95;let fall=0,fright=false;
  function upset(f,dt){if(!T.humpty||!f.you.red)return;fright=true;if(still)fall=9;else if(fall||f.you.s>15)fall+=dt}
  function humpty(s){if(s<near()+2)return;let X=11.4,o=P(X,0,s),k=o[2],E=(x,y,a,b,c,rot=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,-y,a,b,rot,0,TAU);g.fill()},L=(pts,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,-y):g.moveTo(x,-y));g.stroke()};
    // Draw something about its own middle (px,py), moved to (cx,cy) and turned.
    const turned=(cx,cy,rot,px,py,fn)=>{g.save();g.translate(cx,-cy);g.rotate(rot);g.translate(-px,py);fn();g.restore()};
    const hat=()=>{E(0,8.42,2.15,.34,'#7a5230');g.fillStyle='#8b6038';g.beginPath();g.moveTo(-1.2,-8.5);g.quadraticCurveTo(-1.05,-9.9,-.45,-9.75);g.quadraticCurveTo(0,-9.5,.45,-9.75);g.quadraticCurveTo(1.05,-9.9,1.2,-8.5);g.fill();g.fillStyle='#3d2616';g.fillRect(-1.2,-8.86,2.4,.3)};
    const legs=()=>{for(let sd of[-1,1]){let kick=fright&&!still&&fall<DOWN?Math.sin(clock*17+sd)*.35:0;L([[sd*.8,3.5],[sd*1.05,3.1],[sd*1.05+kick,1.95]],'#2f5f96',.62);E(sd*1.2+kick,1.65,.52,.3,'#4a2b1b')}};
    const arms=()=>{let blue='#2f5f96',skin='#f0c39c';if(fright){for(let sd of[-1,1]){let w=still?0:Math.sin(clock*21+sd*2)*.5;L([[sd*1.9,5.3],[sd*3,6.3],[sd*3.2+w,7.6]],blue,.5);E(sd*3.25+w*1.15,7.95,.36,.4,skin)}return}
      let wave=still?.25:.25+.35*Math.sin(clock*5);L([[-1.9,5.1],[-2.9,4.3],[-2.5,3.45]],blue,.5);E(-2.45,3.45,.3,.3,skin);L([[1.9,5.3],[3,6.1],[3+wave,7.4]],blue,.5);E(3+wave*1.15,7.75,.36,.4,skin)};
    const shell=()=>{let egg=g.createLinearGradient(-2.4,0,2.4,0);egg.addColorStop(0,'#fff4dc');egg.addColorStop(.6,'#f6dfb8');egg.addColorStop(1,'#d39a6c');g.fillStyle=egg;g.beginPath();g.ellipse(0,-6,2.25,2.95,0,0,TAU);g.fill();
      g.save();g.beginPath();g.ellipse(0,-6,2.25,2.95,0,0,TAU);g.clip();g.fillStyle='#2f5f96';g.fillRect(-3,-4.95,6,3);g.fillStyle='#244a76';for(let x=-2.2;x<2.4;x+=.9)g.fillRect(x,-4.95,.2,3);g.fillStyle='#5a3320';g.fillRect(-3,-5.2,6,.34);g.fillStyle='#f2c230';g.fillRect(-.3,-5.26,.6,.46);g.restore()};
    const face_=()=>{let dazed=fall>=DOWN;for(let sd of[-1,1]){let x=sd*.72;if(dazed){for(let d of[-1,1])L([[x-.3,7.15-d*.3],[x+.3,7.15+d*.3]],'#2a1d15',.16)}else{let z=fright?1.25:1;E(x,7.15,.42*z,.52*z,'#ffffff');E(x-(fright?0:.08),7.08,fright?.13:.2,fright?.16:.26,'#2a1d15')}E(sd*1.35,6.35,.32,.22,'#ef8f74aa');if(!dazed)L([[sd*1.1,fright?8.1:7.92],[sd*.45,fright?8.3:7.86]],'#8a5a3c',.13)}
      if(fright)E(0,5.98,dazed?.3:.42,dazed?.14:.5,'#6b2418');else{g.strokeStyle='#8a3a28';g.lineWidth=.15;g.beginPath();g.arc(0,-6.55,.95,.35,Math.PI-.35);g.stroke()}
      g.fillStyle='#c9402f';for(let sd of[-1,1]){g.beginPath();g.moveTo(0,-5.42);g.lineTo(sd*.85,-5.85);g.lineTo(sd*.85,-5.05);g.fill()}E(0,5.42,.2,.22,'#8e2a1e')};
    side(X-4.4,0,3,s,s+1.2,'#6e2f22');g.save();g.translate(o[0],o[1]);g.scale(k,k);g.lineCap=g.lineJoin='round';
    g.fillStyle='#a8482f';g.fillRect(-4.4,-3,8.8,3);if(k>3){g.fillStyle='#d8b496';for(let y=0;y<=3.01;y+=.5)g.fillRect(-4.4,-y-.03,8.8,.06);for(let r=0;r<6;r++)for(let x=-4.4+(r%2?.5:0);x<4.4;x+=1)g.fillRect(x,-r*.5-.5,.06,.5)}g.fillStyle='#e6d9c4';g.fillRect(-4.6,-3.25,9.2,.3);
    g.fillStyle='#f3e6cd';g.fillRect(-2.6,-1.35,5.2,1);g.fillStyle='#7d2f1d';g.font='900 .86px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('MILDURA',0,-.83);
    if(fall<DOWN){let p=fall/DOWN,all=()=>{arms();shell();legs();face_();if(!fall)hat()};
      if(fall)turned(-2*p,6+3.4*p*(1-p)-4*p*p,-1.95*p*p-.25*p,0,6,all);else turned(0,3.1,fright&&!still?Math.sin(clock*13)*.13:0,0,3.1,all)}
    else{let t=fall-DOWN,settle=still?1:clamp(t*2.4),rock=still?0:Math.sin(t*9)*.22*Math.exp(-t*1.7),jag=up=>{g.beginPath();g.moveTo(-4,up?-12:3);for(let i=0;i<=10;i++)g.lineTo(-2.5+i*.5,-(5.75+(i%2?.32:-.32)));g.lineTo(4,up?-12:3);g.closePath();g.clip()};
      // Two halves, one very big yolk, and the bits.
      E(-1.7,.12,3.9*settle,.55*settle,'#fff6e2');E(-1.9,.42,1.35*settle,.62*settle,'#f6a81c');E(-2.25,.62,.42*settle,.16*settle,'#ffd76a');
      turned(1.3+.5*settle,1.75,.95+rock,0,4.6,()=>{legs();g.save();jag(false);shell();g.restore()});
      turned(-3.6-.4*settle,1.75,-1.05-rock,0,7,()=>{g.save();jag(true);shell();face_();g.restore()});
      for(let i=0;i<9;i++){let a=(i*2.4)%3-1.5,u=still?1:Math.min(1,t*1.5),x=-1.4+a*2.7*u,y=.15+Math.sin(u*Math.PI)*(1.6+i%3*.9);turned(x,y,i+u*5,0,0,()=>{g.fillStyle=i%2?'#fff1d6':'#ecd2a4';g.beginPath();g.moveTo(-.28,.14);g.lineTo(.06,-.24);g.lineTo(.3,.16);g.fill()})}
      if(t<.7&&!still)for(let i=-2;i<3;i++){g.globalAlpha=.4*(1-t/.7);E(-1.5+i*1.5*(1+t),.6+t*1.2,1.2+t*1.6,.7+t,'#c8794a');g.globalAlpha=1}}
    // The hat takes its time.
    if(fall){let h=still?1:clamp(fall/2.1),sway=still?0:Math.sin(fall*5)*(1-h);turned(-1.9*h+sway*.9,9.8-8.65*h*h,sway*.5-.12*h,0,8.5,hat)}
    g.restore();for(let x of [-3.4,3.4]){let q=P(X+x,.2,s);shine(GLOW.white,q[0],q[1],k*1.6,.35)}let q=P(X,6,s);if(!fall)shine(GLOW.white,q[0],q[1],k*4.6,.16)}
  function digits(x,y,w,h,t,on){g.fillStyle='#07080a';g.fillRect(x,y,w,h);g.fillStyle=on?'#ffb52e':'#8a6420';g.font=`800 ${h*.86}px ui-monospace,Consolas,monospace`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x+w/2,y+h*.54,w*.92)}
  function clockFace(x,y,s,c){let k=P(0,0,s)[2],a=P(x-2.85,y,s),w=k*5.7;digits(a[0],a[1],w,k*2,c.et===null?'--.--':c.et.toFixed(2),c.done);digits(a[0]+w*.17,a[1]+k*2.15,w*.66,k*1.2,c.done?Math.round(c.trap)+'':'---',c.done);
    if(c.won||c.red){let col=c.red?'#ff4a3d':'#4dff94',q=P(x,y+1,s);g.fillStyle='#0c0e12';g.fillRect(q[0]-k*2.7,q[1]-k*.5,k*5.4,k);g.fillStyle=col;for(let i=-3;i<=3;i++){g.beginPath();g.arc(q[0]+i*k*.72,q[1],k*.24,0,TAU);g.fill()}shine(c.red?GLOW.red:GLOW.green,q[0],q[1],k*4.4,.6,k*2)}}
  function bridge(s,f){for(let sd of[-1,1])poly([P(sd*6.2,0,s),P(sd*6.2,8.9,s)],null,T.frame||'#4d5560',Math.max(1.5,P(0,0,s)[2]*.5));side(6.2,5.1,8.9,s,s+3,'#2a2f37');deck(-6.2,5.1,6.2,5.1,s,s+3,'#1c2027');if(T.frame){face(-7.2,4.8,7.2,9.4,s,T.frame);face(-7.2,4.8,7.2,5.15,s,T.frameInk)}else face(-6.6,5.1,6.6,9.1,s,'#2d333c');clockFace(-3.2,8.75,s,f.him);clockFace(3.2,8.75,s,f.you)}
  function posts(s,f){let k=P(0,0,s)[2];for(let [sd,c] of [[-1,f.him],[1,f.you]]){for(let d of[6.4,11])poly([P(sd*d,0,s),P(sd*d,7,s)],null,'#5b4a40',Math.max(1.5,k*.3));face(sd*8.7-3.1,3.3,sd*8.7+3.1,7.1,s,T.frame||'#2b2422');clockFace(sd*8.7,6.85,s,c)}}
  // Your lights are the right-hand column.
  function tree(s,f){let k=P(0,0,s)[2],L=f.lamps,rows=[['pre',.8],['stage',.8],['a1',1],['a2',1],['a3',1],['green',1],['red',1]];face(-.09,0,.09,.95,s,'#5a616b');let a=P(-.62,4.02,s),b=P(.62,.92,s);g.fillStyle='#0c0e12';g.beginPath();g.roundRect(a[0],a[1],b[0]-a[0],b[1]-a[1],k*.18);g.fill();g.strokeStyle='#596270';g.lineWidth=1.5;g.stroke();
    const C={pre:['#cfe6ff','white'],stage:['#eef7ff','white'],a1:['#ffb52e','amber'],a2:['#ffb52e','amber'],a3:['#ffb52e','amber'],green:['#4dff94','green'],red:['#ff4a3d','red']};rows.forEach(([n,z],i)=>{for(let sd of[-1,1]){let on=sd<0?L.him[n]:L.you[n],q=P(sd*.29,3.76-i*.435,s),r=k*.2*z;g.fillStyle=on?C[n][0]:'#262b33';g.beginPath();g.arc(q[0],q[1],r,0,TAU);g.fill();if(on)shine(GLOW[C[n][1]],q[0],q[1],r*(n==='green'||n==='red'?4.2:2.8),.8)}})}

  // ---------- One picture ----------
  function paint(f){
    let D=cv.width/W,v=clamp(f.you.v/62),q=still?0:(.25*v+1.5*v*v)*(T.rough||1)*(T.rough>2&&f.you.s<T.pad?.45:1)+jolt*3.5,sx=(rnd()-.5)*q,sy=(rnd()-.5)*q;g.setTransform(D,0,0,D,sx*D,sy*D);
    cam.f=(Math.max(Math.min(W*1.04,H*1.24),H*.95))*(1-.15*v);cam.mid=H*.55;cam.s=0;cam.c=1;cam.z=-cs;
    let far=cam.mid,sky=g.createLinearGradient(0,0,0,far);T.sky.forEach((c,i)=>sky.addColorStop([0,.5,.86,1][i],c));g.fillStyle=sky;g.fillRect(-9,-9,W+18,far+10);
    if(T.stars)for(let [x,y,r] of stars){g.fillStyle='#ffffffb0';g.fillRect(x*W,y*far*.8,r,r)}
    if(T.sun!==undefined){let x=W*.5-cam.x*2,R=H*.17;shine(GLOW.sun,x,far,H*(T.sun?.95:.7),T.sun?.75:.45,H*(T.sun?.6:.3));if(T.sun){let y=far-R*T.sun,l=g.createLinearGradient(0,y-R,0,far);l.addColorStop(0,'#fff3b8');l.addColorStop(1,'#ff9238');g.fillStyle=l;g.beginPath();g.arc(x,y,R,0,TAU);g.fill()}g.fillStyle=T.sky[1]+'55';for(let [a,b,w] of [[.1,.3,.5],[.55,.42,.6],[.3,.6,.34],[.72,.7,.4],[.05,.78,.3]]){g.beginPath();g.ellipse(W*(a+w/2),far*b,W*w/2,H*.008,0,0,TAU);g.fill()}}
    // Melbourne, a long way off, and the bank of the Thunderdome beside it.
    let grow=1+.35*clamp(cs/400);if(T.city)for(let [x,w,h] of towers){let X=W*.5+(x-.5)*W*1.5*grow+W*.02,hh=h*H*1.5*grow,ww=w*W*1.5;g.fillStyle='#1b2030';g.fillRect(X,far-hh,ww,hh+2);g.fillStyle='#ffd98a90';for(let y=3;y<hh-1;y+=3.4)if((x*9973+y*7|0)%3)g.fillRect(X+ww*.25,far-hh+y,1.2,1.2)}
    if(T.oval){let k=grow*H,x0=W*.66;g.fillStyle='#161a22';g.beginPath();g.moveTo(x0-k*.1,far+1);g.quadraticCurveTo(x0+k*.02,far-k*.075,x0+k*.2,far-k*.08);g.lineTo(W+20,far-k*.085);g.lineTo(W+20,far+1);g.fill();g.strokeStyle='#3a4250';g.lineWidth=1;g.beginPath();g.moveTo(x0+k*.04,far-k*.07);g.quadraticCurveTo(x0+k*.1,far-k*.095,W+20,far-k*.105);g.stroke();for(let i=0;i<6;i++)shine(GLOW.lamp,x0+k*(.08+i*.09),far-k*.11,5,.8)}
    if(T.moon){let x=W*.8,y=far*.42,R=H*.022;shine(GLOW.white,x,y,R*5,.4);g.fillStyle='#f4f1e2';g.beginPath();g.arc(x,y,R,0,TAU);g.fill()}
    // Lightning, a long way off: one soft swell behind the hills, never a strobe.
    if(T.storm&&!still){let t=clock%7.3,a=t<1.1?Math.sin(t/1.1*Math.PI)**2:0;if(a>.02)shine(GLOW.white,W*(.2+.5*((clock/7.3|0)*.37%1)),far-H*.05,H*.34,a*.45,H*.16)}
    if(T.hills)for(let j=0;j<4;j+=2){g.fillStyle=T.hills[j];g.beginPath();g.moveTo(-9,far+2);for(let x=-9;x<=W+9;x+=8){let q=x/W*3+j*2.3;g.lineTo(x,far-H*T.hills[j+1]*(1+.15*clamp(cs/400))*(.6+.3*Math.sin(q*1.9)+.15*Math.sin(q*4.7)))}g.lineTo(W+9,far+2);g.fill()}
    g.fillStyle=T.ground;g.fillRect(-9,far,W+18,H-far+18);
    let n=near(),e=cs+FAR;if(T.apron){quad(-15,n,-STRIP_WALL,cs+500,T.apron);quad(STRIP_WALL,n,15,cs+500,T.apron)}else{quad(-9.6,n,-STRIP_WALL,e,'#33363b');deck(6.2,0,14,2.5,n,Math.min(e,260),'#2b3325')}
    let road=g.createLinearGradient(0,far,0,H);road.addColorStop(0,(T.road||['#3b3c42'])[0]);road.addColorStop(1,(T.road||[0,'#2b2c31'])[1]);quad(-STRIP_WALL,n,STRIP_WALL,cs+600,road);
    if(T.pad>n){quad(-STRIP_WALL,Math.max(n,-30),STRIP_WALL,T.pad,T.pave||'#56565a');for(let s=Math.ceil(n/6)*6;s<=Math.min(T.pad,cs+150);s+=6)quad(-STRIP_WALL,s,STRIP_WALL,s+.07,T.joint||'#3d3e43')}
    if(!T.smooth)for(let [x,s,w,l,d] of patches){if(s+l<n)continue;if(s>cs+70)break;quad(x,s,x+w,s+l,T.rough?d?'#00000038':'#ffffff16':d?'#0000001c':'#ffffff0d')}
    // Rubber: thick off the line, then two dark tracks the rest of the way.
    for(let l of[-1,1]){let x=l*STRIP_LANE;quad(x-1.15,-9,x+1.15,95,'#0b0b0e52');for(let t of[-.74,.74]){quad(x+t-.2,-9,x+t+.2,70,'#08080a80');quad(x+t-.17,70,x+t+.17,520,'#0a0a0c48')}if(T.rubber)quad(x-1.3,-9,x+1.3,520,`rgba(8,8,10,${.2*T.rubber})`)}
    for(let sd of[-1,1])quad(sd*(STRIP_WALL-.55)-.06,n,sd*(STRIP_WALL-.55)+.06,cs+400,'#d9d6cc');for(let s=Math.max(8,Math.ceil(n/8)*8);s<cs+230;s+=8)quad(-.06,s,.06,s+3.4,'#e6e3d8');
    quad(-STRIP_WALL+.5,-.3,STRIP_WALL-.5,0,'#e6e3d8');quad(-STRIP_WALL+.5,-1.1,STRIP_WALL-.5,-.95,'#e6e3d899');
    for(let r=0;r<2;r++)for(let i=0;i<18;i++){let w=(STRIP_WALL*2-1)/18,x=-STRIP_WALL+.5+i*w;quad(x,STRIP_QUARTER+r*.8,x+w,STRIP_QUARTER+(r+1)*.8,(i+r)%2?'#0c0d10':'#f3f1ea')}
    if(T.sun){let a=P(-2.4,0,cs+300),b=P(2.4,0,cs+300),l=g.createLinearGradient(0,far,0,H);l.addColorStop(0,'#ffb35ecc');l.addColorStop(.3,'#ff9a4a40');l.addColorStop(1,'#ff9a4a00');g.globalCompositeOperation='lighter';poly([a,b,P(3.4,0,n+2),P(-2.2,0,n+2)],l);g.globalCompositeOperation='source-over'}
    // Light on the road: the poles, then each car's own headlights. A car just behind you still shows here.
    for(let i=0,s=6;s<620;s+=T.lamps/2,i++){if(i%2&&T.humpty&&s<T.humpty&&s>T.humpty-60)continue;if(s<n+3||s>cs+190)continue;let a=P((i%2?1:-1)*3.4,0,s),t=P(0,0,s+9)[1],b=P(0,0,Math.max(n+1,s-8))[1];shine(GLOW.lamp,a[0],a[1],a[2]*6,.2,Math.max(1,(b-t)/2))}
    for(let k of[f.him,f.you]){let s0=Math.max(n,k.s+.3),s1=k.s+34;if(s1<n+4)continue;let x=k.lane*STRIP_LANE,a=P(x,0,s0),b=P(x,0,s1),l=g.createLinearGradient(0,a[1],0,b[1]);l.addColorStop(0,'#fff1c83a');l.addColorStop(1,'#fff1c800');g.globalCompositeOperation='lighter';poly([P(x-1-(s0-k.s)*.05,0,s0),P(x+1+(s0-k.s)*.05,0,s0),P(x+2.6,0,s1),P(x-2.6,0,s1)],l);g.globalCompositeOperation='source-over'}
    for(let t of scenery)if(t.s>n-5&&t.s<e)t.fn();
    // Concrete, both sides.
    if(T.rail)for(let sd of[-1,1]){let x=sd*STRIP_WALL;for(let s=Math.floor((cs+90)/4)*4;s>n;s-=4)poly([P(x+sd*.1,0,s),P(x+sd*.1,.8,s)],null,'#6d5b45',Math.max(1,P(0,0,s)[2]*.13));side(x,.38,.74,n,cs+420,'#aeb4b8');side(x,.52,.6,n,cs+420,'#7d858b')}
    else{let C=T.wall||['#a09b90','#8f8b82','#c9c4b8'];for(let sd of[-1,1]){let x=sd*STRIP_WALL;side(x,0,.95,n,cs+420,sd<0?C[0]:C[1]);if(C[3])side(x,.55,.8,n,cs+420,C[3]);side(x,0,.2,n,cs+420,'#0000003d');deck(x,.95,x+sd*.35,.95,n,cs+420,C[2]);for(let s=Math.ceil(n/4)*4;s<cs+130;s+=4)side(x,.02,.93,s,s+.09,T.smooth?'#00000040':'#5a574f');if(!T.smooth)for(let s=Math.ceil(n/52)*52;s<cs+200;s+=52)side(x,.42,.6,s,s+13,'#1b1a1c66')}}
    for(let m of[[201,'1/8']]){let s=m[0];if(s>n+1&&s<cs+160)for(let sd of[-1,1]){let k=P(0,0,s)[2];face(sd*5.6-.75,1.1,sd*5.6+.75,2.1,s,'#f3f1ea');let q=P(sd*5.6,1.6,s);g.fillStyle='#16181d';g.font=`800 ${k*.8}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(m[1],q[0],q[1])}}
    for(let q of pops){let p=P(q.x,q.y,q.s);if(q.s>n+4)shine(GLOW.white,p[0],p[1],Math.max(3,p[2]*.9),q.life/.16)}
    let things=[];if(T.arch)things.push([T.arch,()=>arch(T.arch)]);if(T.bridge)things.push([T.bridge,()=>bridge(T.bridge,f)]);if(T.clocks)things.push([T.clocks,()=>posts(T.clocks,f)]);
    for(let k of[f.him,f.you]){let c=k.car;k.x=k.lane*STRIP_LANE;k.z=-(k.s-.32*c.len);k.h=-Math.PI/2;k.steer=0;k.time=clock;k.dir=1;let tail=k.s-c.len;if(tail>n&&k.s<cs+FAR)things.push([tail,()=>{if(P(0,0,k.s)[2]<2.4){let q=P(k.x,.7,tail);shine(GLOW.red,q[0]-q[2]*.6,q[1],5,.9);shine(GLOW.red,q[0]+q[2]*.6,q[1],5,.9);return}drawCar(k);for(let t of[-.72,.72]){let q=P(k.x+t,.68,tail);shine(GLOW.red,q[0],q[1],q[2]*(k.brk>.06?1.1:.5),k.brk>.06?.9:.5)}}])}
    for(let p of bits)things.push([p.s,()=>{let q=P(p.x,p.y,p.s),r=p.r*q[2]*2.3,age=1-p.life/p.full,im=p.dust?dirt[p.n]:puff[p.n];g.globalAlpha=p.a*Math.min(1,age*7)*Math.min(1,p.life/p.full*1.6)*clamp((p.s-n-1.5)/6);g.drawImage(im,q[0]-r/2,q[1]-r*(p.dust?.3:.5),r,r*(p.dust?.6:1));g.globalAlpha=1}]);
    things.sort((a,b)=>b[0]-a[0]);for(let t of things)if(t[0]>n+.4&&t[0]<cs+430)t[1]();
    if(T.haze){let l=g.createLinearGradient(0,far-H*.2,0,far+H*.16);l.addColorStop(0,T.glow+'00');l.addColorStop(.55,T.glow+Math.round(T.haze*255).toString(16).padStart(2,'0'));l.addColorStop(1,T.glow+'00');g.fillStyle=l;g.fillRect(-9,far-H*.2,W+18,H*.36)}
    if(T.mist){let l=g.createLinearGradient(0,far-H*.05,0,far+H*.2),a=Math.round(T.mist*255).toString(16).padStart(2,'0');l.addColorStop(0,'#cfd8e600');l.addColorStop(.35,'#cfd8e6'+a);l.addColorStop(1,'#cfd8e600');g.fillStyle=l;g.fillRect(-9,far-H*.05,W+18,H*.25)}
    // Last, so haze and smoke never dull the lights you launch from.
    if(n<-1)tree(-.5,f);
    g.setTransform(1,0,0,1,0,0)}
  function puffAt(k,front){let L=k.car.len;for(let t of front?[0]:[-.74,.74]){let l=1.3+rnd()*1.5;bits.push({x:k.lane*STRIP_LANE+t,y:front?.8:.2,s:k.s-(front?.4:(k.car.fwd?.2:.8)*L),vx:(rnd()-.5)*1.8+T.wind,vy:.4+rnd()*.8,vs:k.v*.35-1.2,r:.26,life:l,full:l,a:front?.6:.3,n:Math.floor(rnd()*3)})}}
  // Red dust coming over the walls and across the lanes.
  // Cameras going off in the stands, and smoke that hangs about off the line.
  let pops=[],pop=0;function snap(dt){for(let q of pops)q.life-=dt;pops=pops.filter(q=>q.life>0);if(!T.flash||still)return;pop+=T.flash*(.4+love)*dt;while(pop>1){pop--;let sd=rnd()<.55?-1:1,r=Math.floor(rnd()*7);pops.push({x:sd*(10.4+r*.95),y:1.9+r*.82,s:cs+16+rnd()*90,life:.16})}}
  const dirt=T.dust?puff.map(im=>{let c=document.createElement('canvas');c.width=c.height=96;let q=c.getContext('2d');q.drawImage(im,0,0);q.globalCompositeOperation='source-in';q.fillStyle='#c8794a';q.fillRect(0,0,96,96);return c}):[];let gust=0;
  function blow(dt){if(!T.dust)return;gust+=T.dust*ease*dt;while(gust>1){gust--;let l=4+rnd()*3;if(bits.length<130)bits.push({dust:true,x:-9+rnd()*9,y:.4+rnd()*.5,s:cs+14+rnd()*75,vx:T.wind*2.4,vy:0,vs:0,r:1.1+rnd()*1.2,life:l,full:l,a:.24+.02*T.dust,n:Math.floor(rnd()*3)})}}
  function smoke(f,dt){blow(dt);snap(dt);if(T.hang&&cs<60&&bits.length<120&&rnd()<T.hang*dt)bits.push({x:-5+rnd()*10,y:.7+rnd()*.6,s:cs+16+rnd()*26,vx:T.wind,vy:.05,vs:0,r:1.4,life:7,full:7,a:.13,n:Math.floor(rnd()*3)});[f.you,f.him].forEach((k,i)=>{due[i]+=(k.spin?20*ease:k.broke?16:0)*dt;while(due[i]>1){due[i]--;if(bits.length<150)puffAt(k,!!k.broke)}});for(let p of bits){p.life-=dt;let q=Math.exp(-1.7*dt);p.vx=p.vx*q+T.wind*(p.dust?2.4:1)*(1-q);p.vs*=q;p.x+=p.vx*dt;p.y+=p.vy*dt;p.s+=p.vs*dt;p.r+=.8*dt}bits=bits.filter(p=>p.life>0)}
  function size(){W=Math.max(1,cv.clientWidth);H=Math.max(1,cv.clientHeight);kit.size(W);let D=Math.min(2,devicePixelRatio||1)*ease;cv.width=W*D;cv.height=H*D}
  // f: you and him, each {car,lane,s,v,rpm,spin,broke,brk,et,trap,done,won,red}, and lamps {you,him}.
  function draw(f,now){if(cv.clientWidth!==W||cv.clientHeight!==H)size();let dt=clamp((now-then)/1000,0,.05);then=now;clock+=dt;slow+=(dt-slow)*.03;if(slow>.028&&ease>.5&&clock>1){ease-=.25;slow=.016;size()}
    for(let k of[f.you,f.him]){k.spinA=(last[k.lane]||0)+(k.spin?34:Math.min(k.v*3,38))*dt;last[k.lane]=k.spinA;k.freeA=k.spinA}if(f.you.jolt)jolt=1;jolt=Math.max(0,jolt-dt*3.2);
    let lead=Math.max(f.you.s,f.him.s),close=clamp(1-Math.abs(f.you.s-f.him.s)/16),mood=f.you.done||f.him.done?1:lead<=0?.34:.4+.3*close+.25*clamp((lead-250)/150);mood*=T.calm||1;love+=(mood-love)*Math.min(1,1.6*dt);
    cs=camera(f.you.s);smoke(f,dt);upset(f,dt);paint(f)}
  size();return {draw,size,fallen:()=>fall>DOWN}}
return {create,coast,camera}})();

// ---------- The live race, in the view's terms ----------
let stripLive=null;
const stripTrack=()=>STRIP.enabled&&typeof document.createElement('canvas').getContext==='function'?STRIP_TRACKS[STRIP.venues[raceNight().eventId]]||null:null;
function stripCar(c){let look=carProfile(c.id);return {shape:look.shape,paint:look.paint,len:NATS_LENGTH[look.shape]||4.6,limit:Number(c.red)||6500,fwd:c.drive==='FWD'}}
function stripMount(cfg){let cv=document.getElementById('stripView'),track=stripTrack();stripLive=null;if(!cv||!track)return;stripLive={view:StripView.create(cv,{track:raceNight().quiet?{...track,quiet:true}:track,weather:(raceNight().weather||{}).label}),you:stripCar(cfg.playerCar),him:stripCar(cfg.rivalCar),rolled:null}}
// Reads what the race has already worked out for this frame. now is the frame's own time, so the tree turns green here in the same frame it does for the reaction clock.
function stripPaint(run,now){if(!stripLive)return;let lit=id=>/\bon(Pre|Stage|Amber|Green|Red)\b/.test((document.getElementById(id)||{}).className||''),t=run.start?Math.max(0,(now-run.start)/1000):0,rt=Math.max(0,(now-run.rivalLaunchAt)/1000),speed=(parseFloat((document.getElementById('raceSpeed')||{}).textContent)||0)/3.6,rpm=parseFloat((document.getElementById('raceRpm')||{}).textContent)||900,gone=now>=run.rivalLaunchAt&&run.greenAt!==null;
  if(stripLive.rolled===null)stripLive.rolled=now;let roll=-1.1*(1-Math.min(1,(now-stripLive.rolled)/700)),fin=run.playerFinish,p=!run.start?0:fin?1:run.broke?brokeProgress(run,t):runProgress(run,t),rp=gone?progressForRun(rt,run.rival.et):0,over=rp>=1?rt-run.rival.et:0,spin=/Wheelspin|overpowered/i.test(run.playerBase.feedback||'');
  let you={car:stripLive.you,lane:1,s:!run.start?roll:STRIP_QUARTER*roadForRun(p)+(fin?StripView.coast(fin.trap,Math.max(0,t-fin.at)):0),v:run.start?speed:0,rpm,spin:!!run.start&&!run.broke&&((run.playerBase.launchProfile||{}).spin!==undefined?launchSpinning(run,t):t<(spin?1.5:.45)),broke:run.broke,pitch:run.start&&!fin?.02*Math.exp(-t*.5):0,brk:!run.start||fin&&t-fin.at>1.4?1:0,et:fin?fin.pEt:run.start?t:null,trap:fin?fin.trap:0,done:!!fin,jolt:!!run.start&&!stripLive.left};
  let him={car:stripLive.him,lane:-1,s:gone?STRIP_QUARTER*roadForRun(rp)+(rp>=1?StripView.coast(run.rival.trap,over):0):roll,v:rp<1?speedForRun(run.rival.trap,rp)/3.6:run.rival.trap/3.6,rpm:gone?4500:2200,spin:gone&&rt<.45,pitch:gone&&rp<1?.02*Math.exp(-rt*.5):0,brk:!gone||over>1.4?1:0,et:gone?Math.min(rt,run.rival.et):null,trap:run.rival.trap,done:rp>=1};if(run.start)stripLive.left=true;
  // The win light answers to the same rule as the slip.
  you.red=!!run.foul;him.red=run.rivalReaction<0&&run.greenAt!==null;if(run.reaction!==null&&run.reaction!==undefined&&(you.done||him.done)&&(you.done&&him.done||!run.broke)){let r=rtRaceOutcome(run.reaction,you.done?you.et:run.playerBase.et+run.penalty+run.heldTime,run.rivalReaction,run.rival.et).result;if(you.done&&him.done||you.red||him.red||(r==='win')===you.done){you.won=r==='win'&&!you.red;him.won=r==='loss'&&!him.red}}
  let same={pre:lit('treePre'),stage:lit('treeStage'),a1:lit('treeAmber1'),a2:lit('treeAmber2'),a3:lit('treeAmber3')};
  stripLive.view.draw({you,him,lamps:{you:{...same,green:lit('treeGreen'),red:lit('treeRed')},him:{...same,green:run.greenAt!==null&&!him.red,red:him.red}}},now)}
// Both cars are through: a moment for the clocks and the win light before the slip. The times are already fixed.
function stripHold(run,now){if(!stripLive)return false;if(!run.stripDone)run.stripDone=now;return now-run.stripDone<STRIP.hold}
// Test drive: ?strip=try. Every race night is open, with something to drive if the shed is bare.
function stripTrialSetup(){if(!STRIP.trial||!trialFirst('strip'))return;if(hasEventSession())state.lastEvent=null;youYangsState().entered=false;state.guidance.onboardingDismissed=true;state.money=Math.max(state.money,20000);state.respect=Math.max(state.respect,100);
  if(!state.car){let c=makeOwned(carById('toranaslr5000'),'manual','Manual');calculateBuildEffects(c);state.owned.push(c);state.activeCarId=c.uid;state.car=c}}
avTrialStart('strip',STRIP);
