// The You Yangs road during a run, seen from beside it. Presentation only: it reads a run and draws it. Classic script: loads before the inline game script.
// Everything is drawn to the car's own scale and shrinks with distance from the camera, so it all goes past at the speed the car is really doing.
// depth is size against the car's lane: 1 is the lane, .27 the far edge of the road, 1.2 the near edge. shutter is how long each frame's blur lasts, in seconds.
// board, dash, posts, fence and seams are spacings in metres.
const YY_ROAD={car:4.9,horizon:.58,far:.27,near:1.2,shutter:.016,board:250,dash:12,line:3,posts:50,fence:6,seams:40};
function yyRand(i,salt=0){let x=Math.sin(i*127.1+salt*311.7)*43758.5453;return x-Math.floor(x)}
// Keeps the car a little back in the frame from rest and lets it run forward as speed builds. Off the power or on the brakes it drops back.
function yyLean(m,speed,g,time,width){let dt=Math.max(0,Math.min(.1,time-(m.leanAt??time))),to=width*(-.06+.1*(1-Math.exp(-speed/110))+Math.max(-.04,Math.min(.04,g*.08)));m.leanAt=time;m.lean=m.lean===undefined?to:m.lean+(to-m.lean)*(1-Math.exp(-dt*2.2));return m.lean}
function yyDrawRoad(ctx,W,H,o){let R=YY_ROAD,s=o.car/R.car,y0=H*R.horizon,drop=H*.91-o.car*.02-y0,mid=W/2+o.lean,v=o.speed/3.6,at=k=>y0+drop*k,X=(m,k)=>mid+(m-o.metres)*s*k,smear=k=>v*R.shutter*s*k;
  // Every multiple of step metres in view at this depth, with room for things that hang over the edge.
  let each=(step,k,fn,over=0)=>{let a=Math.ceil((o.metres-(mid+over)/(s*k))/step),b=Math.floor((o.metres+(W-mid+over)/(s*k))/step);for(let i=a;i<=b;i++)fn(i,X(i*step,k))};
  // A solid thing w wide moving L in one frame spreads over w+L and thins to match.
  let bar=(x,y,w,h,k,colour,floor=.16)=>{let L=smear(k);ctx.globalAlpha=Math.max(floor,w/(w+L));ctx.fillStyle=colour;ctx.fillRect(x-w/2-L/2,y,w+L,h);ctx.globalAlpha=1};
  // Bigger shapes are laid down a few times across the blur.
  let ghost=(k,draw)=>{let L=smear(k),n=L<1.5?1:Math.min(5,2+Math.floor(L/4));for(let i=0;i<n;i++){ctx.globalAlpha=1/(i+1);draw(n===1?0:(i/(n-1)-.5)*L)}ctx.globalAlpha=1};
  ctx.clearRect(0,0,W,H);
  // Paddocks, with gums in two rows.
  let land=ctx.createLinearGradient(0,y0,0,at(R.far));land.addColorStop(0,'#232622');land.addColorStop(1,'#3d3a2a');ctx.fillStyle=land;ctx.fillRect(0,y0,W,at(R.far)-y0+1);
  let gum=(k,every,salt,leaf)=>each(every,k,(i,x)=>{if(yyRand(i,salt)<.3)return;x+=(yyRand(i,salt+1)-.5)*every*s*k;let tall=(6+yyRand(i,salt+2)*5)*s*k,b=at(k);ghost(k,d=>{ctx.fillStyle=leaf;ctx.fillRect(x+d-tall*.035,b-tall*.6,tall*.07,tall*.6);ctx.beginPath();for(let [ox,oy,r] of [[-.24,.66,.2],[.2,.72,.22],[-.02,.88,.2],[.02,.62,.17]]){ctx.moveTo(x+d+(ox+r)*tall,b-oy*tall);ctx.ellipse(x+d+ox*tall,b-oy*tall,r*tall,r*tall*.68,0,0,7)}ctx.fill()})},60);
  gum(.045,16,3,'#1a201f');gum(.11,34,9,'#1f2a22');
  // Fence, then the verge.
  let fk=.2,fy=at(fk),fh=1.2*s*fk;ctx.fillStyle='rgba(190,180,150,.28)';for(let h of [.35,.65,.95])ctx.fillRect(0,fy-fh*h,W,.7);each(R.fence,fk,(i,x)=>bar(x,fy-fh,1.6,fh,fk,'#8d8468',.3),30);
  for(let k of [.215,.235,.255])each(5,k,(i,x)=>bar(x+(yyRand(i,k*99)-.5)*5*s*k,at(k)-3,3+yyRand(i,k*77)*6,3,k,'#6b6443',.2),40);
  // Sealed road, lighter where it is further off.
  let tar=ctx.createLinearGradient(0,at(R.far),0,H);tar.addColorStop(0,'#3b3d42');tar.addColorStop(1,'#26282d');ctx.fillStyle=tar;ctx.fillRect(0,at(R.far),W,H-at(R.far));
  ctx.fillStyle='#d8d2b8';ctx.fillRect(0,at(R.far+.02),W,Math.max(1,.13*s*.1));
  // The coarse surface: specks that become streaks. Then the odd patch, and seams right across.
  for(let j=0;j<9;j++){let k=.34+j*.1;each(2.2,k,(i,x)=>{let q=yyRand(i,j+20);bar(x+q*2.2*s*k,at(k)+yyRand(i,j+40)*drop*.08,(.05+q*.22)*s*k,Math.max(.8,.03*s*k),k,q>.5?'#63666d':'#17181b',.22)},60)}
  each(R.seams,1,i=>{let m=i*R.seams+yyRand(i,5)*14,a=R.far+.04,b=R.near-.02,La=smear(a)/2,Lb=smear(b)/2,wa=.1*s*a,wb=.1*s*b;ctx.globalAlpha=Math.max(.14,.75*wb/(wb+Lb*2));ctx.fillStyle='#0e0f12';ctx.beginPath();ctx.moveTo(X(m,a)-La-wa,at(a));ctx.lineTo(X(m,a)+La+wa,at(a));ctx.lineTo(X(m,b)+Lb+wb,at(b));ctx.lineTo(X(m,b)-Lb-wb,at(b));ctx.fill();ctx.globalAlpha=1},W*3);
  // Broken centre line: three metres painted, nine bare.
  let dk=.58;each(R.dash,dk,(i,x)=>bar(x,at(dk),R.line*s*dk,Math.max(2,.12*s*dk),dk,'#e4dfca',.5),R.line*s);
  // Start and finish, painted across the road.
  let across=m=>{let rows=8,a=R.far+.03,b=R.near;for(let r=0;r<rows;r++)for(let c=0;c<2;c++){let k0=a+(b-a)*r/rows,k1=a+(b-a)*(r+1)/rows,L=smear((k0+k1)/2)/2,m0=m+c*.6-.6,w0=.6*s*k0,w1=.6*s*k1;ctx.globalAlpha=Math.max(.3,w1/(w1+L*2));ctx.fillStyle=(r+c)%2?'#f4f1e6':'#111317';ctx.beginPath();ctx.moveTo(X(m0,k0)-L,at(k0));ctx.lineTo(X(m0,k0)+w0+L,at(k0));ctx.lineTo(X(m0,k1)+w1+L,at(k1));ctx.lineTo(X(m0,k1)-L,at(k1));ctx.fill()}ctx.globalAlpha=1};
  across(0);if(o.finish)across(o.finish);
  // Guide posts, and a board every 250 metres showing the distance covered. The lettering stays sharp, as it does to an eye that follows it.
  let pk=.265,ph=1.05*s*pk;each(R.posts,pk,(i,x)=>{if(i*R.posts%R.board===0)return;bar(x,at(pk)-ph,Math.max(2,.13*s*pk),ph,pk,'#efece0',.35);bar(x,at(pk)-ph*.82,Math.max(2,.13*s*pk),Math.max(1.5,ph*.16),pk,'#e2473c',.5)},30);
  each(R.board,pk,(i,x)=>{if(i<1)return;let m=i*R.board,end=m===o.finish,w=(end?4.4:3.4)*s*pk,h=1.7*s*pk,top=at(pk)-h-1.1*s*pk;ghost(pk,d=>{ctx.fillStyle='#8d959e';ctx.fillRect(x+d-w*.36,top+h,1.5,1.1*s*pk);ctx.fillRect(x+d+w*.36-1.5,top+h,1.5,1.1*s*pk);ctx.fillStyle=end?'#f4f1e6':'#1f6b43';ctx.fillRect(x+d-w/2,top,w,h)});ctx.fillStyle=end?'#111317':'#f4f1e6';ctx.font=`800 ${Math.max(8,h*.72)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(end?'FINISH':String(m),x,top+h*.54,w*.9)},60);
  // The near line is broken too, and closest to the eye, so it shows the speed best. Then the grass, quicker again.
  let lk=R.near-.09;each(R.dash,lk,(i,x)=>bar(x,at(lk),R.line*s*lk,Math.max(3,.08*s*lk),lk,'#efe9d2',.5),R.line*s*2);let gy=at(R.near)+4;ctx.fillStyle='#34321f';ctx.fillRect(0,gy,W,H-gy);
  for(let j=0;j<3;j++){let k=1.26+j*.12;each(.9,k,(i,x)=>{let q=yyRand(i,j+60);bar(x+q*40,gy+(H-gy)*(j/3)-q*5,2+q*7,4+q*5,k,q>.55?'#7d7449':'#4b4729',.3)},90)}}
// Scenery follows the distance covered. With reduced motion the road stays still.
function yyMoveView(metres){let r=yyRun,el=id=>document.getElementById(id),view=el('yyView'),road=el('yyRoad'),far=el('yyFar');if(!r)return;let still=mediaMatches('(prefers-reduced-motion: reduce)'),m=r.motion||(r.motion={}),time=r.elapsed+(r.shutdownElapsed||0),W=view&&view.clientWidth||0,H=view&&view.clientHeight||0,lean=still?0:yyLean(m,r.speed,r.accelG,time,W||360);
  if(road&&road.getContext&&W&&H){let dpr=Math.min(2,window.devicePixelRatio||1),w=Math.round(W*dpr),h=Math.round(H*dpr);if(road.width!==w||road.height!==h){road.width=w;road.height=h}let ctx=road.getContext('2d'),shake=still?0:Math.min(1,r.speed/300)**2*(Math.sin(time*61)+Math.sin(time*89+2))*.45;
    ctx.setTransform(dpr,0,0,dpr,0,shake*dpr);yyDrawRoad(ctx,W,H,{car:Math.min(W*.66,320),metres:still?0:metres,speed:still?0:r.speed,lean,finish:({standingKilometre:1000,highSpeed:3000})[r.challenge]})}
  if(still)return;if(far&&far.style)far.style.transform=`translateX(${-(metres*.12%360)/7.2}%)`;let car=view&&view.querySelector&&view.querySelector('.carArt');if(car&&car.style)car.style.transform=`translateX(calc(-50% + ${lean.toFixed(1)}px))`;carMove(view,m,{speed:r.speed,g:r.accelG,time,rough:.8})}
// Wind and tyre noise on the run, here and at Avalon: next to nothing around town, then it takes over from the engine as speed builds. It stops with the engine.
function yyWindLevel(speed){let v=Math.max(0,Math.min(1.25,speed/280));return {gain:.11*v*v,tone:260+1500*v}}
function yyWind(r){let e=engineAudio;if(!e||e.car!==r.car)return;let {gain,tone}=yyWindLevel(r.speed),ctx=e.ctx,now=ctx.currentTime,w=e.wind;if(r.rival)gain*=.7;/* so the other car can still be heard */
  if(!w){let len=Math.floor(ctx.sampleRate*2),buffer=ctx.createBuffer(1,len,ctx.sampleRate),d=buffer.getChannelData(0),x=1;for(let i=0;i<len;i++){x=x*16807%2147483647;d[i]=x/1073741823.5-1}
    let src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),out=ctx.createGain();src.buffer=buffer;src.loop=true;filter.type='lowpass';filter.frequency.value=tone;out.gain.value=0;src.connect(filter);filter.connect(out);out.connect(gameAudio.bus('engine')||ctx.destination);src.start();
    w=e.wind={out,filter,stop(){let t=ctx.currentTime;out.gain.cancelScheduledValues(t);out.gain.setTargetAtTime(0,t,.05);try{src.stop(t+.25)}catch{}}}}
  w.out.gain.setTargetAtTime(gain,now,.12);w.filter.frequency.setTargetAtTime(tone,now,.12)}
