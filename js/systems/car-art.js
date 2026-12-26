// Car drawings: carProfile, carArt (full side view) and carThumb (small, for buttons). They read js/data/car-profiles.js and
// return SVG markup; screens never read the shapes themselves. Only function declarations. Classic script: loads after opponent-generation.js.
function carProfile(id){let [shape,paint]=CAR_PROFILES[id]||(AVALON_CARS.find(c=>c.id===id)||{}).look||['sedan','#8d959e'];return {...CAR_SHAPES[shape],shape,paint}}
function carWheels(p,r,attrs){return `<g ${attrs}>${p.wheels.map(x=>`<circle cx="${x}" cy="86" r="${r}"/>`).join('')}</g>`}
// live: the same picture in parts that can move, for carMove below: the body, then each wheel.
function carArt(id,cls='',live=false){let p=carProfile(id),body=`<path d="${p.body}" fill="${p.paint}"/><path d="${p.shade}" fill="#000" opacity=".28"/><path d="${p.line}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".45"/><path d="${p.glass}" fill="#10151b"/><path d="${p.glint}" fill="none" stroke="#b9cad6" stroke-width="1.4" opacity=".5"/><path d="${p.doors}" fill="none" stroke="#000" stroke-width="1.1" opacity=".4"/><path d="${p.tail}" fill="#e2473c"/><path d="${p.head}" fill="#fff2c4"/>`,wheels=p=>`${carWheels(p,p.arch,'fill="#0c0d10"')}${carWheels(p,p.tyre,'fill="none" stroke="#1d1f24" stroke-width="6"')}${carWheels(p,p.rim,'fill="#aeb6bf"')}${carWheels(p,7,'fill="none" stroke="#3d434b" stroke-width="3.4" stroke-dasharray="3.2 4.6"')}`;
  return `<svg class="carArt ${cls}" viewBox="0 0 320 112" aria-hidden="true">${live?`<g class="caBody">${body}</g>${p.wheels.map(x=>`<g class="caWheel" data-x="${x}">${wheels({...p,wheels:[x]})}<circle class="caBlur" cx="${x}" cy="86" r="7" fill="none" stroke="#5d646d" stroke-width="3.4" opacity="0"/></g>`).join('')}`:body+wheels(p)}</svg>`}
function carThumb(id){let p=carProfile(id);return `<svg class="carThumb" viewBox="0 0 320 112" aria-hidden="true"><path d="${p.body}" fill="${p.paint}"/><path d="${p.glass}" fill="#10151b"/>${carWheels(p,p.tyre+3,'fill="#aeb6bf"')}</svg>`}
// Moves a live drawing. Presentation only: it reads what the car is doing and never writes to the run. m is the drawing's own memory, {} to begin with.
// Wheels turn with the road covered, slowed and blurred as speed rises so they never appear to run backwards. The body is a sprung mass: it sits back under
// power, dips on a gear change and noses down under brakes, from the real g-force. rough is how much the surface shakes it.
function carMove(host,m,{speed,g,time,rough=.4}){let svg=host&&host.querySelector&&host.querySelector('.carArt');if(!svg)return;
  if(m.svg!==svg){m.svg=svg;m.body=svg.querySelector('.caBody');m.wheels=[...svg.querySelectorAll('.caWheel')]}if(!m.body)return;
  let dt=Math.max(0,Math.min(.1,time-(m.time??time))),turn=speed/3.6/.33;m.time=time;m.angle=((m.angle||0)+18*(1-Math.exp(-turn/18))*dt*57.3)%360;m.pitch=m.pitch||0;m.rate=m.rate||0;
  let rest=Math.max(-1.1,Math.min(1.1,-g*1.7));for(let left=dt;left>1e-6;left-=.01){let s=Math.min(.01,left);m.rate+=((rest-m.pitch)*110-m.rate*8)*s;m.pitch+=m.rate*s}
  let shake=rough*Math.min(1,speed/160),heave=shake*(Math.sin(time*31)+Math.sin(time*47+1))*.5,blur=Math.max(0,Math.min(1,(speed-15)/75));
  m.body.setAttribute('transform',`translate(0 ${heave.toFixed(2)}) rotate(${(m.pitch+shake*Math.sin(time*23)*.12).toFixed(3)} 160 86)`);
  for(let w of m.wheels){w.setAttribute('transform',`rotate(${m.angle.toFixed(1)} ${w.dataset.x} 86)`);w.lastElementChild.setAttribute('opacity',(blur*.75).toFixed(2))}}
