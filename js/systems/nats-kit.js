// Down Under Nationals: what the four events share. It lays an event over the page, stands the garage's side-on car drawings up into three dimensions, and holds the crowd, smoke, dials and sound.
// Presentation only: it never reads or changes the save. Classic script: loads after karts.js; draws and makes sound only once an event is opened.
const NatsKit=(()=>{
let open=null;const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const CSS=`:host{--bg:#111317;--panel:#1b1f26;--panel2:#242a33;--text:#e8edf2;--muted:#9aa7b4;--line:#343d49;--accent:#ffb02e;--good:#6ee7a5;--bad:#ff6b6b;color-scheme:dark;position:fixed;inset:0;z-index:200;display:block;overflow:hidden;background:var(--bg);color:var(--text);font:16px/1.45 Inter,system-ui,"Segoe UI",Arial,sans-serif;text-align:left}
*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}:focus-visible{outline:3px solid #fff;outline-offset:2px}
[hidden]{display:none!important}
#app{height:100%;display:flex;flex-direction:column;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
#view{position:relative;flex:1;min-height:0;overflow:hidden}
#scene{position:absolute;inset:0;width:100%;height:100%;display:block}
#hud{position:absolute;inset:8px 8px auto;display:flex;gap:8px;align-items:stretch}
#hud>div,#hud button{background:#0e1116d9;border:0;border-radius:10px;padding:5px 11px}
#mute{min-width:44px;min-height:44px;font-size:13px}
#call{position:absolute;left:0;right:0;top:66px;text-align:center;font-weight:800;font-size:22px;color:#fff;text-shadow:0 2px 6px #000b,0 0 2px #000;opacity:0;transition:opacity .25s;pointer-events:none;padding:0 12px}#call.on{opacity:1}
.ctl{position:relative;touch-action:none;background:#0b0d11;border:1px solid var(--line);border-radius:18px}
#menu{position:absolute;inset:0;display:grid;place-items:center;padding:14px;background:#0b0d1199;overflow:auto}
#card{width:min(430px,100%);background:#1b1f26f7;border:1px solid var(--line);border-radius:18px;padding:18px;box-shadow:0 18px 40px #0008}
#card h1{margin:0;font-size:32px;line-height:1.05}#card p{margin:8px 0 0;color:#c8d1da}
#ride{display:flex;align-items:center;gap:12px;margin-top:14px;font-weight:700}#ride svg{width:128px;flex:none;display:block}#ride small{display:block;font-weight:400;color:var(--muted);font-size:14px}
#go{width:100%;min-height:52px;margin-top:14px;border:0;border-radius:12px;background:var(--accent);color:#15120a;font-weight:800;font-size:18px}
#back{width:100%;min-height:44px;margin-top:8px;border:1px solid var(--line);border-radius:12px;background:none}
#sheet{margin-top:12px;background:#f1ede2;color:#16130d;border-radius:8px;padding:10px 14px;font-variant-numeric:tabular-nums}
#sheet div{display:flex;justify-content:space-between;gap:10px;padding:3px 0;font-size:18px}#sheet .won{font-weight:800}#sheet .minus{color:#a01f14}#sheet .total{border-top:2px solid #16130d;margin-top:5px;padding-top:6px;font-weight:800;font-size:24px}#sheet.long div{font-size:16px}#sheet.long .total{font-size:24px}
`;
// An event has its own shadow root, so its page and styles can't touch the game's, or the other way round.
function mount(label,css,markup){if(open)return null;const host=document.createElement('div'),stop=new AbortController(),root=host.attachShadow({mode:'open'});host.className='natsEvent';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label',label);root.innerHTML=`<style>${CSS}${css}</style>${markup}`;
  const hidden=[...document.body.children].filter(x=>!x.inert&&x.tagName!=='SCRIPT');for(const x of hidden)x.inert=true;document.body.appendChild(host);document.documentElement.classList.add('natsOpen');
  const page={root,host,alive:true,signal:stop.signal,voice:null,observer:null,$:id=>root.getElementById(id),
    on(type,fn){window.addEventListener(type,fn,{signal:stop.signal})},frame(fn){return page.alive?requestAnimationFrame(t=>{if(page.alive)fn(t)}):0},
    watch(el,fn){page.observer=new ResizeObserver(()=>{if(page.alive)fn()});page.observer.observe(el)},
    close(){if(!page.alive)return;page.alive=false;open=null;stop.abort();if(page.observer)page.observer.disconnect();if(page.voice)page.voice.stop();for(const x of hidden)x.inert=false;document.documentElement.classList.remove('natsOpen');host.remove()}};
  open=page;return page}
const running=()=>!!open;

// ---------- Cars: a side profile from js/data/car-profiles.js, stood up at both sides and joined across the top ----------
const flat=d=>d.split(/(?=M)/).filter(s=>s.trim()).map(s=>{let p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',s);let l=p.getTotalLength(),n=Math.max(1,Math.ceil(l/9)),o=[];for(let i=0;i<=n;i++){let q=p.getPointAtLength(l*i/n);o.push([q.x,q.y])}return o});
const shapes={};function shape(name){if(shapes[name])return shapes[name];let s=CAR_SHAPES[name]||CAR_SHAPES.sedan,art={};for(const a of ['body','shade','line','glass','doors'])art[a]=flat(s[a]);let xs=art.body[0].map(p=>p[0]);return shapes[name]={...s,art,top:art.body[0].filter(p=>p[1]<=84),lo:Math.min(...xs),hi:Math.max(...xs)}}
const mix=(hex,m)=>{let n=parseInt(hex.slice(1),16),f=v=>Math.round(m<1?v*m:v+(255-v)*(m-1));return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`};
// A canvas with a camera over it. The event sets cam and calls size whenever the canvas changes.
function scene(cv,start){const g=cv.getContext('2d'),cam={s:0,c:1,f:400,mid:200,...start},still=matchMedia('(prefers-reduced-motion: reduce)').matches;let W=1;
const size=w=>{W=w};
function proj(x,y,z){let dx=x-cam.x,dy=y-cam.y,dz=cam.z-z,q=Math.max(.5,dz*cam.c-dy*cam.s);return [W/2+cam.f*dx/q,cam.mid-cam.f*(dy*cam.c+dz*cam.s)/q,cam.f/q]}
function poly(pts,fill,stroke,w){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(fill){g.closePath();g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}}
function drawCar(run,ghost){let k=run;if(k.dir<0){let L=k.car.len;k={...k,x:k.x-Math.cos(k.h)*.36*L,z:k.z-Math.sin(k.h)*.36*L,h:k.h+Math.PI}}let c=k.car,s=shape(c.shape),u=c.len/300,lo=s.lo,hi=s.hi,fx=Math.cos(k.h),fz=Math.sin(k.h),shake=still?0:(k.rpm/c.limit)*.012*Math.sin(k.time*90),ox=k.x-fx*.18*c.len,oz=k.z-fz*.18*c.len;
  let at=(px,py,side,flatY)=>{let a=(px-160)*u,hgt=(106-py)*u,w=(.84-.24*clamp((54-py)/28))*side*(px>hi-26||px<lo+16?.94:1);if(!flatY)hgt+=shake+(k.pitch||0)*(px-160)*u;return proj(ox+fx*a-fz*w,hgt,oz+fz*a+fx*w)};
  if(ghost){g.globalAlpha=.55;for(let sd of[-1,1])poly(s.art.body[0].map(p=>at(p[0],p[1],sd)),null,'#23272e',1.4);g.globalAlpha=1;return}
  poly([[lo-6,-1.08],[hi+4,-1.08],[hi+4,1.08],[lo-6,1.08]].map(([x,w])=>{let a=(x-160)*u;return proj(ox+fx*a-fz*w,.01,oz+fz*a+fx*w)}),'#0007');
  let near=-fz*(cam.x-ox)+fx*(cam.z-oz)>0?1:-1;
  let wheel=(sd,i)=>{let x=s.wheels[i],turn=i?k.steer*.5:0,ring=r=>{let o=[];for(let j=0;j<16;j++){let a=j/16*TAU,l=Math.cos(a)*r*u,cx=(x-160)*u+l*Math.cos(turn),w=sd*.86+l*Math.sin(turn);o.push(proj(ox+fx*cx-fz*w,Math.max(0,(19+Math.sin(a)*r)*u),oz+fz*cx+fx*w))}return o};let driven=!!i===!!c.fwd,flatT=driven&&k.tyre&&k.tyre[sd>0?1:0]>=1;
    poly(ring(flatT?s.rim+2:s.tyre+2),'#0d0e11');poly(ring(s.rim),'#aeb6bf');poly(ring(s.rim-4),'#565d66');let a=(driven?k.spinA:k.freeA)||0,r=(s.rim-1)*u,cx=(x-160)*u;for(let j=0;j<3;j++){let q=a+j*TAU/6,p=e=>proj(ox+fx*(cx+Math.cos(q)*r*e)-fz*sd*.87,19*u+Math.sin(q)*r*e,oz+fz*(cx+Math.cos(q)*r*e)+fx*sd*.87);poly([p(1),p(-1)],null,'#d5dbe1',1.2)}};
  wheel(-near,0);wheel(-near,1);
  poly([[lo+2,82],[hi-4,82],[hi-4,70],[lo+2,70]].map(p=>at(p[0],p[1],-near)),'#0b0c0f');
  // Panels across the car, back to front.
  let T=s.top,strips=[];for(let i=1;i<T.length;i++){let a=T[i-1],b=T[i],dx=b[0]-a[0],dh=a[1]-b[1],l=Math.hypot(dx,dh)||1,nx=-dh/l,ny=dx/l,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,wx=ox+fx*(mx-160)*u,wz=oz+fz*(mx-160)*u,wy=(106-my)*u,see=(cam.x-wx)*nx*fx+(cam.z-wz)*nx*fz+(cam.y-wy)*ny;if(see<=0)continue;
    strips.push({a,b,d:(cam.x-wx)**2+(cam.z-wz)**2+(cam.y-wy)**2,glass:my<51&&my>28&&Math.abs(dh/l)>.22,l:.72+.4*ny+.1*nx*fx,mx,my,nx})}
  strips.sort((p,q)=>q.d-p.d);for(let q of strips){let f=[at(q.a[0],q.a[1],-1),at(q.b[0],q.b[1],-1),at(q.b[0],q.b[1],1),at(q.a[0],q.a[1],1)],col=q.glass?mix('#26313d',.7+.5*q.l):mix(c.paint,q.l);poly(f,col,col,.8);
    if(Math.abs(q.nx)>.55&&q.my>56&&q.my<76&&(q.mx>hi-22||q.mx<lo+18)){let front=q.mx>160,lamp=(a,b,cl)=>poly([[q.a,a],[q.b,a],[q.b,b],[q.a,b]].map(([p,w])=>at(p[0],p[1],w)),cl);if(front)lamp(-.55,.55,'#15181d');lamp(-.92,-.6,front?'#fff2c4':'#e2473c');lamp(.6,.92,front?'#fff2c4':'#e2473c');if(!front){if(k.brk>.06){lamp(-.92,-.6,'#ff6a58');lamp(.6,.92,'#ff6a58')}lamp(-.24,.24,'#f3f1ea')}}}
  let A=s.art,all=(n,fill,st,w)=>A[n].forEach(q=>poly(q.map(p=>at(p[0],p[1],near)),fill,st,w)),lit=mix(c.paint,.86+.1*fx*near);all('body',lit);all('shade','#0004');all('line',null,'#ffffff70',1.2);all('glass','#161c24');all('doors',null,'#0006',1);wheel(near,0);wheel(near,1)}
return {g,cam,still,size,proj,poly,drawCar}}

// ---------- Smoke and people, drawn once and kept ----------
let art=null;function sprites(){if(art)return art;
const puff=[0,1,2].map(n=>{let c=document.createElement('canvas');c.width=c.height=96;let q=c.getContext('2d');for(let i=0;i<13;i++){let a=i*2.4+n,r=i?22:0,x=48+Math.cos(a)*r,y=48+Math.sin(a)*r,R=25,l=q.createRadialGradient(x,y-3,0,x,y,R);l.addColorStop(0,'rgba(246,244,240,.30)');l.addColorStop(1,'rgba(214,212,210,0)');q.fillStyle=l;q.fillRect(0,0,96,96)}return c});
const SHIRTS=['#d8433a','#2f7fc4','#f1c232','#f4f1ea','#2d2f36','#3f9b63','#e07a2c','#8b5fb0'],SKIN=['#f0c39c','#c98e62','#8c5a3c','#e2ac82'];
const folk=[];for(let i=0;i<16;i++)for(let up of[0,1]){let c=document.createElement('canvas');c.width=26;c.height=44;let q=c.getContext('2d'),sk=SKIN[i%4],sh=SHIRTS[(i*3+(i>>3))%8];q.lineCap='round';q.strokeStyle=sk;q.lineWidth=4;q.beginPath();if(up){q.moveTo(7,24);q.lineTo(3,5);q.moveTo(19,24);q.lineTo(23,i%3?6:20)}else{q.moveTo(6,24);q.lineTo(5,36);q.moveTo(20,24);q.lineTo(21,36)}q.stroke();q.fillStyle=sh;q.beginPath();q.roundRect(5,20,16,24,5);q.fill();q.fillStyle=sk;q.beginPath();q.arc(13,13,6,0,7);q.fill();q.fillStyle=i%2?'#2a1d15':SHIRTS[(i+3)%8];q.beginPath();q.arc(13,11.5,6.4,Math.PI,TAU);q.fill();if(i%5===0){q.fillStyle='#2a1d15';q.fillRect(6.6,11,3,12)}if(i%2===0)q.fillRect(12,9.6,9,2);folk.push(c)}
return art={puff,folk}}

function dial(dg,x,y,r,v,opts){let a0=Math.PI*.78,a1=Math.PI*2.22,at=q=>a0+(a1-a0)*q,ln=(q,i,o,c,w)=>{let a=at(q);dg.strokeStyle=c;dg.lineWidth=w;dg.beginPath();dg.moveTo(x+Math.cos(a)*r*i,y+Math.sin(a)*r*i);dg.lineTo(x+Math.cos(a)*r*o,y+Math.sin(a)*r*o);dg.stroke()};
  dg.fillStyle='#0b0d11';dg.beginPath();dg.arc(x,y,r,0,7);dg.fill();dg.strokeStyle=opts.hot?'#ff6b6b':'#3a424e';dg.lineWidth=opts.hot?4:2.5;dg.stroke();dg.strokeStyle='#e5402f';dg.lineWidth=r*.07;dg.beginPath();dg.arc(x,y,r*.88,at(opts.red),a1);dg.stroke();
  opts.marks.forEach(([q,t])=>{ln(q,.78,.92,'#e8edf2',2);if(t!==''){let a=at(q);dg.fillStyle='#e8edf2';dg.font=`700 ${r*opts.size}px system-ui,sans-serif`;dg.textAlign='center';dg.textBaseline='middle';dg.fillText(t,x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6)}});
  dg.fillStyle=opts.hot?'#ff8a80':'#9aa7b4';dg.font='600 13px system-ui,sans-serif';dg.textAlign='center';dg.fillText(opts.name,x,y+r*.72);ln(clamp(v),-.14,.82,'#ffb02e',4);dg.fillStyle='#dfe4e9';dg.beginPath();dg.arc(x,y,r*.1,0,7);dg.fill()}

// ---------- Sound, made on the spot and played through the game's mixer ----------
async function voice(page,on){let c=await gameAudio.context();if(!c||!page.alive||page.voice)return page.voice;try{const nodes=[],out=c.createDynamicsCompressor(),vol=c.createGain();vol.gain.value=on?.8:0;out.connect(vol);vol.connect(gameAudio.bus('engine')||c.destination);
  const v=(()=>{let buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  let noise=(type,f,Q)=>{let n=c.createBufferSource(),b=c.createBiquadFilter(),v=c.createGain();n.buffer=buf;n.loop=true;b.type=type;b.frequency.value=f;b.Q.value=Q;v.gain.value=0;n.connect(b);b.connect(v);v.connect(out);n.start(0,Math.random());nodes.push(n);return {b,v:v.gain}};
  let eng=c.createGain(),lp=c.createBiquadFilter(),sh=c.createWaveShaper(),cur=new Float32Array(257);for(let i=0;i<257;i++)cur[i]=Math.tanh((i/128-1)*3.2);sh.curve=cur;lp.type='lowpass';eng.gain.value=0;sh.connect(lp);lp.connect(eng);eng.connect(out);
  // Firing note, then the half and quarter orders that give a V8 its lumps.
  let osc=[['sawtooth',1,.34],['sawtooth',.5,.4],['square',.25,.2],['triangle',.752,.16]].map(([t,r,a])=>{let o=c.createOscillator(),v=c.createGain();o.type=t;v.gain.value=a;o.connect(v);v.connect(sh);o.start();nodes.push(o);return {o,r}});
  let wh=c.createOscillator(),wv=c.createGain();wv.gain.value=0;wh.connect(wv);wv.connect(out);wh.start();nodes.push(wh);
  let sq=[0,1].map(i=>{let o=c.createOscillator(),v=c.createGain();o.type='triangle';v.gain.value=0;o.connect(v);v.connect(out);o.start();nodes.push(o);return {f:o.frequency,v:v.gain}});
  return {c,out,nodes,vol,buf,osc,lp,eng,wh,wv,sq,roar:noise('bandpass',950,.55),hiss:noise('bandpass',2300,.7),low:noise('lowpass',210,.6),steam:noise('highpass',3800,.5)}})();
  v.stop=()=>{let t=c.currentTime;vol.gain.cancelScheduledValues(t);vol.gain.setTargetAtTime(0,t,.05);for(const n of nodes)try{n.stop(t+.3)}catch{}setTimeout(()=>{try{vol.disconnect()}catch{}},500)};return page.voice=v}catch{return null}}
function burst(au,f,l,v,type='bandpass'){if(!au)return;let c=au.c,n=c.createBufferSource(),b=c.createBiquadFilter(),q=c.createGain(),t=c.currentTime;n.buffer=au.buf;b.type=type;b.frequency.value=f;q.gain.setValueAtTime(v,t);q.gain.exponentialRampToValueAtTime(.001,t+l);n.connect(b);b.connect(q);q.connect(au.out);n.start(t,Math.random());n.stop(t+l)}
function whoop(au){if(!au)return;for(let i=0;i<4;i++){let c=au.c,o=c.createOscillator(),b=c.createBiquadFilter(),q=c.createGain(),t=c.currentTime+Math.random()*.4,f=260+Math.random()*320;o.type='sawtooth';b.type='bandpass';b.frequency.value=1100;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.7,t+.25);o.frequency.exponentialRampToValueAtTime(f*1.1,t+.6);q.gain.setValueAtTime(.0001,t);q.gain.exponentialRampToValueAtTime(.05,t+.08);q.gain.exponentialRampToValueAtTime(.0001,t+.65);o.connect(b);b.connect(q);q.connect(au.out);o.start(t);o.stop(t+.7)}}
function beep(au,f,l,v=.15){if(!au)return;let c=au.c,o=c.createOscillator(),q=c.createGain(),t=c.currentTime;o.frequency.value=f;q.gain.setValueAtTime(v,t);q.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(q);q.connect(au.out);o.start(t);o.stop(t+l)}
return {mount,running,scene,sprites,dial,mix,voice,burst,whoop,beep,clamp,close:()=>{if(open)open.close()},page:()=>open}})();
