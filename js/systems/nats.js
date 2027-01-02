// Down Under Nationals: a weekend in Canberra. Entry, scrutineering, four events in any order with your own cars, what each one does to them, and who goes home champion.
// The events are js/systems/nats-burnout.js, nats-whoa.js, nats-spud.js and nats-dyno.js, over js/systems/nats-kit.js. Classic script: loads after them and before the inline game script, and uses its helpers when called.
// enabled: the switch. With it off nothing is shown and nothing is written to a save; what players already have is kept. interval and offset work as they do in EVENT_CALENDAR. days: how long it takes.
// second: entering another car. mods: how many a newer car needs to get in. prizes: cash and Respect for the weekend, first to third. win: for one event.
const NATS={enabled:true,trial:false,id:'down_under_nationals',name:'Down Under Nationals',interval:46,offset:44,days:2,respect:30,entry:400,second:200,mods:4,tow:350,tyres:240,hose:80,
  // A long go on Nev's dyno, this many runs or more, uses up the day: at most once in this many days, so it can never be a way to skip them.
  bench:{runs:4,every:7},
  points:[25,18,12,6,3],prizes:[[2500,8],[1000,4],[500,2]],win:[250,1]};
// The order they are listed in. IDs are permanent.
const NATS_EVENTS=[
  {id:'whoa',name:'Go-to-whoa',line:'First to stop in the box'},
  {id:'burnout',name:'Burnouts',line:'A minute. Two tyres'},
  {id:'spud',name:'Spear a Spud',line:'Davo needs a driver'},
  {id:'dyno',name:'Dyno comp',line:'How much more has it got?'}];
// Added to the Trophies page only while it is on. IDs are permanent.
const NATS_TROPHIES={
  nats_all_four:{name:'The Full Weekend',category:'Racing',icon:'🥔',description:'Four events, one weekend, and most of the car came home.',hint:'Finish all four events at the Down Under Nationals.'},
  nats_champion:{name:'Down Under Champion',category:'Racing',icon:'🏆',description:'Best in the country at going, stopping, smoking and spuds.',hint:'Win the Down Under Nationals.'}
};

// ---------- What is saved ----------
// state.nats, made by the first entry. best is the highest total; bests the best in each event {whoa, burnout, spud, 'dyno na', 'dyno turbo': {v, car}}; wins counts first places by event. session is the weekend under way, or null:
// cars entered, the one in use, done (by event), and state: what the weekend has done to each car {flat, spares, hose, hot}.
function natsState(){let n=state.nats;if(!n||typeof n!=='object'||Array.isArray(n))return null;for(let f of['visits','best','titles','finished'])if(!Number.isFinite(n[f]))n[f]=0;if(!n.wins||typeof n.wins!=='object'||Array.isArray(n.wins))n.wins={};if(!n.bests||typeof n.bests!=='object'||Array.isArray(n.bests))n.bests={};
  let s=n.session;if(!s||typeof s!=='object'||!Array.isArray(s.cars)||!s.cars.length)n.session=null;else for(let f of['done','state'])if(!s[f]||typeof s[f]!=='object'||Array.isArray(s[f]))s[f]={};return n}
function natsSession(){let n=NATS.enabled?natsState():null;return n&&n.session||null}
function natsSave(){localStorage.setItem('qmb_mvp_save',JSON.stringify(state));scheduleAutosave()}
function natsToday(){return NATS.enabled&&(NATS.trial||daysUntil(NATS)===0)}
function natsCheck(){if(!NATS.enabled)return;if(!BADGE_DEFINITIONS.nats_champion)Object.assign(BADGE_DEFINITIONS,NATS_TROPHIES);if(NATS.trial)natsTrialSetup()}

// ---------- Scrutineering ----------
function natsMods(c){return Object.values(c.upgradeStages||{}).reduce((a,b)=>a+(Number(b)||0),0)}
// The old ones get in on looks. Anything else has to have had some work done.
function natsClassic(c){return c.cat==='Australian Classics'||!!carbyCar(c)}
// Why a car can't go in, or '' if it can.
function natsBlock(c){if(!yyCarAvailable(c))return c&&c.broken?'Not running':'Not ready';let worn=carFaults(c).find(f=>WEAR.parts[f]);if(worn)return worn;let n=natsMods(c);return n<NATS.mods&&!natsClassic(c)?`Too standard. ${n} of ${NATS.mods} mods`:''}
function natsReady(){return (state.owned||[]).filter(c=>!natsBlock(c))}
let natsPicked=null;
function natsPick(uid){natsPicked=uid;render()}
function natsChoice(){let ready=natsReady();return ready.find(c=>c.uid===natsPicked)||ready.find(c=>c.uid===state.activeCarId)||ready[0]||null}
function natsBusy(){let c=natsChoice();return awayNow()||state.pendingArrival?'Finish the current event first':youYangsState().entered?'Finish at the You Yangs first':!NATS.trial&&state.respect<NATS.respect?`Needs ${NATS.respect} Respect`:!natsToday()?natsWhen():!c?'No car will pass':state.money<NATS.entry?`Entry is ${fmt(NATS.entry)}`:''}
function natsWhen(){let d=daysUntil(NATS);return d===0?'On now':d===1?'Tomorrow':`In ${d} days`}
function natsCalendarRow(){if(!NATS.enabled)return '';let n=natsState(),s=natsSession(),on=s||natsToday();return `<button type="button" class="slimRow natsRow${on?' natsOn':''}" onclick="show('nats')"><span class="slimHead"><b>${NATS.name}</b><span class="slimPrice">${s?'You\'re there':on?'On now':natsWhen()}</span></span><span class="slimLine">Canberra · four events, one weekend${n&&n.best?` · best ${n.best} pts`:''}</span></button>`}

// ---------- The drive up and back ----------
// The shared travel screen, as for Avalon. Nothing is paid until you arrive, so turning back costs nothing.
let natsTrip=null;
function natsDrive(){if(natsBusy())return;avSetOff('nats','natsOut',natsArrive,natsChoice())}
function natsArrive(){avStopTrip();if(state.screen!=='natsOut')return;state.screen='nats';natsEnter()}
function natsTurnBack(){avStopTrip();state.screen='nats';render()}
function natsRoad(c){return c?`<div class="natsRoad">${carArt(c.id,travelClock?'caRoll':'',true)}</div>`:''}
function natsOut(){let c=natsChoice();if(natsBusy()||!c){state.screen='nats';return nats()}
  return tvJourneyHtml({id:'nats',profile:travelProfile('nats'),eyebrow:`Day ${state.day}`,title:NATS.name,venueLine:'Canberra · ACT',tag:'All weekend',dest:'Canberra',arrive:'natsArrive()',back:'natsTurnBack()',art:natsRoad(c),
    body:`<p class="tvStory">Up the Hume with the esky on the back seat. Every second car has a scoop.</p><div class="tvGrid"><div class="tvPanel tvNight"><h3 class="tvLabel">Your car</h3>${tvCarHtml(c,'')}<dl class="tvFacts"><div><dt>Entry on arrival</dt><dd>${fmt(NATS.entry)}</dd></div></dl></div></div>`})}
function natsEnter(){let c=natsChoice();if(!c||natsBusy()){render();return false}let before=snapshot();if(!natsState())state.nats={version:1,visits:0,best:0,titles:0,finished:0,wins:{},session:null};let n=natsState();n.visits++;state.money-=NATS.entry;n.session={day:state.day,cars:[c.uid],uid:c.uid,done:{},state:{}};natsPicked=null;
  logChange(`Entered the ${NATS.name} with ${c.name}.`,before,'money',[`Entry ${fmt(NATS.entry)}`]);natsSave();render();return true}

// ---------- In the pits ----------
function natsCar(){let s=natsSession();return s&&findOwnedCar(s.uid)||null}
function natsCarState(uid){let s=natsSession();return s.state[uid]||(s.state[uid]={})}
function natsUse(uid){let s=natsSession();if(!s||!s.cars.includes(uid))return;s.uid=uid;natsSave();render()}
function natsMore(){let s=natsSession();return s?natsReady().filter(c=>!s.cars.includes(c.uid)):[]}
function natsAskMore(){let list=natsMore();if(!list.length)return;openSheet(yySheetHead('Another car')+`<p>A mate drives it up. ${fmt(NATS.second)} to enter.</p><div class="yyCars">${list.map(c=>`<button type="button" class="slimRow" onclick="closeCarSheet();natsAddCar('${c.uid}')" ${state.money<NATS.second?'disabled':''}><span class="slimHead"><b>${esc(c.name)}</b><span class="slimPrice">${Math.round(c.power)} hp</span></span></button>`).join('')}</div>`)}
function natsAddCar(uid){let s=natsSession(),c=natsMore().find(x=>x.uid===uid);if(!s||!c||state.money<NATS.second)return false;let before=snapshot();state.money-=NATS.second;s.cars.push(uid);s.uid=uid;logChange(`Entered ${c.name} as well.`,before,'money');natsSave();render();return true}
// What the last event left to fix. Spare tyres cost nothing and grip like it.
function natsFix(what){let s=natsSession(),c=natsCar(),k=c&&natsCarState(c.uid);if(!k)return false;let before=snapshot();
  if(what==='spares'){if(!k.flat)return false;k.flat=false;k.spares=true}
  else{let cost=what==='tyres'?NATS.tyres:NATS.hose;if(what==='tyres'?!(k.flat||k.spares):!k.hose)return false;if(what==='tyres'&&state.money<cost)return false;state.money-=Math.min(state.money,cost);if(what==='tyres'){k.flat=false;k.spares=false}else k.hose=false;logChange(what==='tyres'?`New tyres for ${c.name}.`:`New hose for ${c.name}.`,before,'money')}natsSave();render();return true}
function natsNeeds(c){let k=c?natsCarState(c.uid):{};return !c?'No car':c.broken?'It\'s done for the weekend':k.flat?'Needs tyres':k.hose?'Needs a hose':''}

// ---------- Your car, in each event's terms ----------
const NATS_LENGTH={roadster:3.95,hatch:4,coupe:4.5,fastback:4.6,sedan:4.75,boxsedan:4.25,wagon:4.8,fourwd:4.9,ute:5,bubble:4.05,wedge:4.15,midengine:4.2};
function natsCylinders(c){let e=String(c.engine||''),v=e.match(/V(6|8|10|12)\b/i),d=Number(c.disp)||2.5;return v?Number(v[1]):d>=4.4?8:d>=2.5?6:4}
// Worked out from the figures the game already has: power, weight, grip, drive, redline and what is fitted. Only for these four events; nothing here changes the car or how it races.
function natsSpec(c,k={}){let N=v=>Number(v)||0,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),look=carProfile(c.id),hp=N(c.power)||100,kg=N(c.weight)||1300,ratio=hp/kg*1000,awd=c.drive==='AWD',fwd=c.drive==='FWD',turbo=c.asp==='turbo',tyre=(N(c.grip)||.8)/.8,heavy=kg-920,feel=k.spares?.86:1,carb=!!carbyCar(c)&&!c.efi,stage=N((c.upgradeStages||{}).ecu);
  return {id:c.id,name:c.name,line:`${esc(c.drive)} · ${Math.round(hp)} hp`,shape:look.shape,paint:look.paint,len:NATS_LENGTH[look.shape]||4.6,cyl:natsCylinders(c),limit:N(c.red)||6500,fwd,awd,turbo,
    // Burnouts
    heat:.7+.4*(hp/240)**.6,smoke:cl(.55+.45*Math.sqrt(hp/240),.7,1.12)*(awd?.8:1),turn:cl(3.05-heavy*.0011,1.9,3.1),warm:82+N(k.hot)*4,worn:k.spares?.3:0,
    // Go-to-whoa
    first:cl(3.6+.033*ratio,5,14),power:Math.max(26,.68*ratio),grip:cl(6.5*tyre**.6*(awd?1.28:1),5,11)*feel,stop:cl(9.6-heavy*.0027,6,9.8)*cl(tyre**.3,.9,1.12)*feel,shift:15+.012*ratio,lag:turbo?.2:0,
    // Burnouts and spuds each call their hardest drive push
    push:2.4+cl((ratio/180)**.7,.4,1.3),dirt:{push:cl(2.5+.034*ratio,4,11),grip:cl(7.1-heavy*.0011,5.2,7.2)*(k.spares?.93:1)+(awd?.4:0),swing:1.5+heavy*.001,nose:look.shape==='midengine'?.44:fwd?.62:.55,lock:cl(.62-heavy*.00015,.45,.62)},
    // Dyno. A bleed valve gets round a standard computer for boost; nothing gets round it for fuel and spark.
    hp,fuel:carb?'carb':'efi',ecu:carb?0:c.efi||stage>0?1:0,boost:turbo?7:0,hot:N(k.hot),hurt:carFaults(c).includes('Rough idle')?.15:0}}
function natsSpudSpec(c,k){let s=natsSpec(c,k);return {...s,...s.dirt}}

// ---------- Running an event ----------
const NATS_FIELD={burnout:[['Old mate',62,76],['Davo',48,60],['Macca',36,48],['Deb',22,36]],spud:[['Deb',8,10],['Macca',6,8],['Old mate',3,5]]};
// Best gain each of the others finds on the dyno, as a percentage. They build up to it over three pulls.
const NATS_DYNO={na:[['Deb',6.7],['Macca',5.2],['Old mate',3.1]],turbo:[['Deb',15],['Macca',10.3],['Old mate',6.5]]};
// Everyone's order in the knockout, by how many rounds you won.
const NATS_WHOA=[['Davo','Deb','Macca','You','Old mate'],['Davo','Deb','You','Macca','Old mate'],['Davo','You','Deb','Macca','Old mate'],['You','Davo','Deb','Macca','Old mate']];
// The others' scores are settled by the day, so there are no random draws and coming back doesn't change them.
function natsField(id){let s=natsSession(),day=s?s.day:state.day;return NATS_FIELD[id].map(([n,a,b])=>[n,Math.round(a+(b-a)*hashRoll(`nats|${id}|${n}|${day}`))])}
// Kept for the leaderboard. Nothing counts unless it was finished.
function natsBest(key,v,c,low=false){let n=natsState();if(!n||!Number.isFinite(v)||!key.startsWith('dyno')&&v<=0)return;let was=n.bests[key];if(was&&Number.isFinite(was.v)&&(low?was.v<=v:was.v>=v))return;n.bests[key]={v:+v.toFixed(2),car:c.id};boardNew()}
// The order without you: what stands if you never front up, or don't finish.
function natsOthers(id){return id==='whoa'?NATS_WHOA[0].filter(n=>n!=='You'):id==='dyno'?NATS_DYNO.na.map(f=>f[0]):natsField(id).sort((a,b)=>b[1]-a[1]).map(f=>f[0])}
function natsScore(id,order,extra={}){let s=natsSession(),i=order.indexOf('You');s.done[id]={place:i<0?null:i+1,points:i<0?0:NATS.points[i]||0,order,...extra};return s.done[id]}
const natsNth=n=>['First','Second','Third','Fourth','Fifth'][n-1]||'Did not finish';
// The start is saved the moment you commit, as a did-not-finish, so closing the game never gives it back.
function natsBegin(id){let s=natsSession();if(!s||s.done[id]||natsNeeds(natsCar()))return false;natsScore(id,natsOthers(id));raceEarnsDayOff(s);natsSave();return true}
function natsRun(id){let s=natsSession(),c=natsCar();if(!s||s.done[id]||natsNeeds(c)||NatsKit.running())return false;calculateBuildEffects(c);let k=natsCarState(c.uid),spec=id==='spud'?natsSpudSpec(c,k):natsSpec(c,k),base={car:spec,begin:()=>natsBegin(id),onClose:()=>{render();boardSend()}};
  if(id==='burnout')return NatsBurnout.open({...base,result:r=>natsBurnoutDone(c,k,r)});
  if(id==='whoa')return NatsWhoa.open({...base,round:r=>{natsBest('whoa',r.time??NaN,c,true);natsScore('whoa',NATS_WHOA[Math.min(3,r.won)],{time:r.time});natsSave()},result:r=>natsFinish('whoa',c,NATS_WHOA[Math.min(3,r.won)],{time:r.time},{stress:.7})});
  if(id==='spud')return NatsSpud.open({...base,result:r=>{natsBest('spud',r.spuds,c);let all=[['You',r.spuds],...natsField('spud')].sort((a,b)=>b[1]-a[1]);return {...natsFinish('spud',c,all.map(x=>x[0]),{spuds:r.spuds},{stress:.3}),board:all}}});
  let field=NATS_DYNO[spec.boost?'turbo':'na'];return NatsDyno.open({...base,field,hurt:h=>natsHurt(c,h),best:v=>{natsBest(spec.boost?'dyno turbo':'dyno na',v,c);natsSave()},result:r=>natsFinish('dyno',c,r.gain===null?natsOthers('dyno'):r.order,{gain:r.gain},{limiter:1})})}
function natsBurnoutDone(c,k,r){if(!r.dnf)natsBest('burnout',r.score,c);k.flat=r.popped>0||k.flat;if(k.flat)k.spares=false;if(r.boiled){k.hose=true}k.hot=r.boiled?2:r.temp>108?1:0;let all=[...(r.dnf?[]:[['You',r.score]]),...natsField('burnout')].sort((a,b)=>b[1]-a[1]);
  let said=natsFinish('burnout',c,all.map(x=>x[0]),{score:r.score},{stress:1});if(!r.dnf)said.note=[`${natsNth(natsSession().done.burnout.place)} of ${all.length}.`,said.wear].filter(Boolean).join(' ');return said}
// The dyno can hurt an engine for good, and that is saved the moment it happens. Pinging it hard leaves it idling rough, which is how the big failures start.
function natsHurt(c,h){if(h.blown&&!c.broken){breakCar(c,'engine',null);log(`${c.name} let go on the dyno.`,'event',['Engine'])}else if(h.hurt>.45&&!(c.issueNames||[]).includes('Rough idle'))giveFault(c,'Rough idle');natsSave()}
function natsFinish(id,c,order,extra,wear){let n=natsState(),was=n.session.done[id],d=natsScore(id,order,extra),before=snapshot(),fault=c.broken?null:wearPass(c,wear),notes=fault?WEAR.parts[fault].says:'';if(d.place===1){n.wins[id]=(Number(n.wins[id])||0)+1;state.money+=NATS.win[0];state.respect+=NATS.win[1]}
  logChange(`${NATS_EVENTS.find(e=>e.id===id).name} at the Nationals: ${d.place?natsNth(d.place).toLowerCase():'did not finish'}.`,before,'race',[`${d.points} points`]);natsSave();
  return {title:d.place===1?({whoa:'You won the lot',burnout:'They loved that',spud:'Spud champions',dyno:'Horsepower hero'})[id]:c.broken?'Trailer home':d.place?natsNth(d.place):'Did not finish',note:[d.place===1?`${fmt(NATS.win[0])} and the bragging rights.`:'',notes].filter(Boolean).join(' '),wear:notes,was:!!was}}
function natsStandings(s=natsSession()){let t={You:0,Davo:0,Deb:0,Macca:0,'Old mate':0};for(let e of NATS_EVENTS){let d=s.done[e.id];if(!d)continue;d.order.forEach((n,i)=>{if(n in t)t[n]+=NATS.points[i]||0})}return Object.entries(t).sort((a,b)=>b[1]-a[1]||(a[0]==='You'?-1:b[0]==='You'?1:0))}

// ---------- Going home ----------
function natsLeave(ask=true){let n=natsState(),s=natsSession();if(!s||NatsKit.running())return;let left=NATS_EVENTS.filter(e=>!s.done[e.id]);
  if(ask&&left.length){openSheet(yySheetHead('Head home?')+`<p>You haven't had a go at ${left.map(e=>e.name).join(', ').replace(/, ([^,]*)$/,' or $1')}.</p><div class="adDo"><button class="btn secondary" onclick="closeCarSheet()">Stay</button><button class="btn" onclick="closeCarSheet();natsLeave(false)">Head home</button></div>`);return}
  // Whatever you didn't enter still ran without you.
  for(let e of left)natsScore(e.id,natsOthers(e.id));let table=natsStandings(s),place=table.findIndex(([x])=>x==='You')+1,mine=table[place-1][1],prize=mine?NATS.prizes[place-1]:null,all=NATS_EVENTS.every(e=>s.done[e.id].place),before=snapshot(),broken=s.cars.map(findOwnedCar).filter(c=>c&&c.broken),tow=Math.min(state.money+(prize?prize[0]:0),NATS.tow*broken.length);
  if(prize){state.money+=prize[0];state.respect+=prize[1]}state.money-=tow;n.best=Math.max(n.best,mine);if(all)n.finished++;let champion=place===1&&mine>0;if(champion)n.titles++;n.session=null;
  logChange(champion?`Won the ${NATS.name}.`:`${natsNth(place)} at the ${NATS.name}.`,before,'event',[`${mine} points`,...(tow?[`Tow home ${fmt(tow)}`]:[])]);advanceGameDays(NATS.days);processMarketDay();checkRelevantBadges('nats_home',{all,champion,venue:'Canberra',detail:`${mine} points`});
  natsTrip={champion,all,carId:(findOwnedCar(s.uid)||{}).id,uid:s.uid,towed:broken.length>0};natsSave();
  openSheet(yySheetHead(champion?'Down Under Champion':`${natsNth(place)} overall`)+natsTable(table)+(prize?`<p>${fmt(prize[0])} and ${prize[1]} Respect.</p>`:'')+(tow?`<p>The tow home is ${fmt(tow)}.</p>`:'')+`<div class="adDo adOne"><button class="btn" onclick="closeCarSheet();natsDriveHome()">Head home</button></div>`)}
function natsTable(table){return `<ol class="natsTable">${table.map(([n,p])=>`<li class="${n==='You'?'you':''}"><b>${n}</b><span>${p}</span></li>`).join('')}</ol>`}
function natsDriveHome(){if(!natsTrip){state.screen='garage';return render()}avSetOff('nats_home','natsBack',natsGetHome,natsTrip.towed?null:findOwnedCar(natsTrip.uid))}
function natsGetHome(){avStopTrip();natsTrip=null;if(state.screen!=='natsBack')return;state.screen='garage';render()}
function natsBack(){if(!natsTrip){state.screen='garage';return garage()}let t=natsTrip;
  return tvJourneyHtml({id:'nats_home',profile:travelProfile('nats_home'),eyebrow:`Day ${state.day}`,title:'Home',venueLine:'Leaving Canberra',tag:'Homeward',from:'Canberra',dest:'Your shed',arrive:'natsGetHome()',arriveText:'Straight home',art:t.towed?'':natsRoad(t.carId?{id:t.carId}:null),
    body:`<p class="tvStory">${t.champion?'The trophy has its own seat belt.':t.towed?'The tow truck driver has a lot of opinions about timing.':t.all?'All four, and it still drives home.':'Everything in the car smells like tyres and chips.'}</p>`})}
// On the Shed wall: bronze for finishing all four in a weekend, gold for winning one.
function natsPlaque(){let n=NATS.enabled?natsState():null;if(!n||!(n.finished||n.titles))return '';let best=n.titles?'gold':'bronze';return `<div class="yyPlaque natsPlaque ${best}" role="img" aria-label="Down Under Nationals plaque, ${best}"><svg viewBox="0 0 72 22" aria-hidden="true"><path d="M27 2H45V7Q45 14 38 15V18H43V21H29V18H34V15Q27 14 27 7ZM26 4V8Q22 8 21 4ZM46 4V8Q50 8 51 4Z"/><circle cx="10" cy="16" r="5"/><circle cx="16" cy="12" r="4"/><circle cx="62" cy="16" r="5"/><circle cx="56" cy="12" r="4"/></svg><span>Nationals</span></div>`}

// ---------- The page: the gate, then the pits ----------
function natsHero(c,sub){return `<div class="natsHero"><svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="natsSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d6f9c"/><stop offset=".7" stop-color="#e8b98a"/><stop offset="1" stop-color="#f3cf9c"/></linearGradient></defs><path d="M-400-200H760V150H-400Z" fill="url(#natsSky)"/><g transform="translate(118 22)"><path d="M166 40V12H168V2H170V12H172V40Z" fill="#dfe4e8"/><path d="M160 18H178L176 25H162Z" fill="#c9d0d6"/><path d="M-700 90Q-200 58-60 78T160 34 300 62 520 60 760 90V150H-700Z" fill="#5f7a92"/></g><path d="M-400 112Q-100 84 80 98T420 92 760 108V150H-400Z" fill="#566b4c"/><path d="M-400 124H760V150H-400Z" fill="#8f8a80"/>${Array.from({length:46},(_,i)=>`<circle cx="${-60+i*11+(i%3)}" cy="${115-(i%2)*4}" r="3.4" fill="${['#d8433a','#2f7fc4','#f1c232','#f4f1ea','#3f9b63'][i%5]}"/>`).join('')}<path d="M-400 118H760V125H-400Z" fill="#d8362f"/></svg><div class="natsTitle"><h2>${NATS.name}</h2><p>${sub}</p></div>${c?carArt(c.id):''}</div>`}
function natsRowHtml(e,s,c){let d=s.done[e.id],block=d?'':natsNeeds(c),mark=!d?'':d.place?`${natsNth(d.place)} · ${d.points} pts`:'Did not finish',extra=!d||!d.place?'':d.time?`${d.time.toFixed(2)} s`:Number.isFinite(d.score)?`${d.score} from the judges`:Number.isFinite(d.spuds)?`${d.spuds} spud${d.spuds===1?'':'s'}`:Number.isFinite(d.gain)?`${d.gain>=.05?'+':d.gain<=-.05?'−':''}${Math.abs(d.gain).toFixed(1)}%`:'';
  return `<button type="button" class="slimRow natsEventRow${d?' natsDone':''}${d&&d.place===1?' natsWon':''}" onclick="natsRun('${e.id}')" ${d||block?'disabled':''}><span class="slimHead"><b>${e.name}</b><span class="slimPrice">${d?mark:block?'':'Have a go'}</span></span><span class="slimLine">${extra||(block&&!d?block:e.line)}</span></button>`}
function nats(){if(!NATS.enabled){state.screen='event';return event()}let s=natsSession(),n=natsState();
  if(s){let c=natsCar(),k=c?natsCarState(c.uid):{},cars=s.cars.map(findOwnedCar).filter(Boolean),more=natsMore().length,fix=[];
    if(c&&!c.broken&&k.hose)fix.push(`<button class="btn" onclick="natsFix('hose')">New hose ${fmt(NATS.hose)}</button>`);if(c&&!c.broken&&k.flat)fix.push(`<button class="btn" onclick="natsFix('tyres')" ${state.money<NATS.tyres?'disabled':''}>New tyres ${fmt(NATS.tyres)}</button><button class="btn secondary" onclick="natsFix('spares')">Old spares, free</button>`);
    let picks=cars.length>1||more?`<div class="shedBays natsCars" role="group" aria-label="Your cars here">${cars.map(x=>`<button type="button" onclick="natsUse('${x.uid}')" aria-pressed="${x===c}" aria-label="${esc(x.name)}${x.broken?', broken':''}" class="${x.broken?'natsDead':''}">${carThumb(x.id)}</button>`).join('')}${more?`<button type="button" class="natsAdd" onclick="natsAskMore()">+ Car</button>`:''}</div>`:'',table=natsStandings(s),ran=Object.keys(s.done).length;
    return `<section class="slim natsPits" aria-label="Down Under Nationals pits">${natsHero(c,c?`${esc(c.name)}${c.broken?' · engine gone':k.spares?' · on old spares':k.hot>1?' · running hot':''}`:'No car')}${picks}${fix.length?`<div class="natsFix">${fix.join('')}</div>`:''}${NATS_EVENTS.map(e=>natsRowHtml(e,s,c)).join('')}${ran?natsTable(table):''}${boardButton('nats')}<button class="btn${ran===NATS_EVENTS.length?'':' secondary'}" onclick="natsLeave(true)">${ran===NATS_EVENTS.length?'See who won':'Head home'}</button></section>`}
  let c=natsChoice(),busy=natsBusy(),others=(state.owned||[]).filter(x=>natsBlock(x)),ready=natsReady();
  return `<section class="slim natsGate" aria-label="Down Under Nationals entry">${natsHero(c,`Canberra · ${natsToday()?'on now':natsWhen().toLowerCase()}`)}${ready.length>1?`<div class="shedBays natsCars" role="group" aria-label="Car to enter">${ready.map(x=>`<button type="button" onclick="natsPick('${x.uid}')" aria-pressed="${x===c}" aria-label="${esc(x.name)}">${carThumb(x.id)}</button>`).join('')}</div>`:''}<ul class="natsList">${NATS_EVENTS.map(e=>`<li><b>${e.name}</b><span>${n&&n.wins[e.id]?`Won ${n.wins[e.id]}`:e.line}</span></li>`).join('')}</ul>${others.length?`<div class="natsScrut"><h3>Scrutineering</h3><ul class="natsList">${others.map(x=>`<li><b>${esc(x.name)}</b><span class="natsNo">${esc(natsBlock(x))}</span></li>`).join('')}</ul></div>`:''}<button class="btn" onclick="natsDrive()" ${busy?'disabled':''}>${busy||`Drive to Canberra · ${fmt(NATS.entry)}`}</button>${boardButton('nats')}<button class="btn secondary" onclick="show('event')">Calendar</button></section>`}

// ---------- Nev's old engine: the dyno, in the Speed Shop, for nothing ----------
// Somewhere to learn what pinging sounds like before it costs an engine. Free, and nothing done to it touches a car or the money.
// The one thing it can cost is the afternoon. state.bench, made by the first run: the day, how many runs that day, and the last day it used up. week: the last engine of the week tried, {no, gain}, with gain null until a pull has given a number.
function natsBench(){let b=state.bench;if(!b||typeof b!=='object'||Array.isArray(b))return null;for(let f of ['day','runs'])if(!Number.isFinite(b[f]))b[f]=0;if(!Number.isFinite(b.used))b.used=null;if(!b.week||!Number.isFinite(b.week.no))b.week=null;return b}
function natsBenchMade(){return natsBench()||(state.bench={version:1,day:state.day,runs:0,used:null,week:null})}
// Never while you are away, or on the road, and not again for a while.
function natsBenchCounts(){let b=natsBench();return !awayNow()&&!state.pendingArrival&&!(b&&b.used!==null&&state.day-b.used<NATS.bench.every)}
// Returns what Nev says, if anything: the run before the one that makes it a day, he looks at the clock.
function natsBenchRun(){let b=natsBenchMade();if(b.day!==state.day){b.day=state.day;b.runs=0}b.runs++;natsSave();return natsBenchCounts()?b.runs===NATS.bench.runs-1?'Nev looks at the clock':b.runs===NATS.bench.runs?'It’s getting dark out':'':''}
function natsBenchHome(){let b=natsBench();if(b&&b.day===state.day&&b.runs>=NATS.bench.runs&&natsBenchCounts()){b.used=state.day;b.runs=0;advanceGameDays(1);b.day=state.day;log('Spent the day on Nev\'s dyno.','event');processMarketDay();natsSave()}render();boardSend()}
function natsPracticeRow(){return NATS.enabled?`<button type="button" class="slimRow natsPractice" onclick="natsPractice()"><span class="slimHead"><b>Nev's Dyno</b><span class="slimPrice price">Free</span></span><span class="slimLine">An old 308, a gas analyser and his notes</span></button>`:''}
function natsPractice(){if(!NATS.enabled||NatsKit.running())return false;return NatsDyno.open({practice:true,car:{...natsSpec(carById('toranaslr5000')),name:'Nev\'s old 308',line:'240 hp, last he heard'},field:[],begin:()=>true,pulled:natsBenchRun,result:r=>({title:r.blown?'That\'s that one':'Done',note:r.blown?'Nev isn\'t even cross.':''}),more:[...(natsWeekDone()?[]:[['Engine of the week',natsWeekly,true]]),['This week’s leaderboard',()=>boardOpen('nev')]],onClose:natsBenchHome})}
// Everybody gets the same engine, with the same things wrong with it, and one go at it a week. The go is used the moment it is strapped down.
function natsWeekDone(){let b=natsBench();return !!(b&&b.week&&b.week.no===boardWeek())}
function natsWeekRoll(no){let i=0;return ()=>hashRoll(`nev week|${no}|${i++}`)}
function natsWeekly(){if(!NATS.enabled||NatsKit.running()||natsWeekDone())return false;let no=boardWeek();return NatsDyno.open({practice:true,week:natsWeekRoll(no),car:{...natsSpec(carById('toranaslr5000')),name:'Nev\'s old 308',line:'240 hp, last he heard'},field:[],
  begin:()=>{if(natsWeekDone())return false;natsBenchMade().week={no,gain:null};natsSave();return true},best:v=>{let b=natsBench();if(b&&b.week&&b.week.no===no){b.week.gain=+v.toFixed(2);boardNew();natsSave()}},
  pulled:natsBenchRun,result:r=>({title:r.blown?'That\'s that one':'On the board',note:r.gain===null?'':'New engine Monday.'}),more:[['This week’s leaderboard',()=>boardOpen('nev')]],onClose:natsBenchHome})}

// Test drive: ?nats=try. A copy of this device's game, as for ?avalon=try, with the Nationals on every day and something to drive if the shed is bare.
function natsTrialSetup(){if(natsSession()||!trialFirst('nats'))return;if(hasEventSession())state.lastEvent=null;youYangsState().entered=false;state.guidance.onboardingDismissed=true;state.money=Math.max(state.money,20000);
  if(!natsReady().length)for(let [id,stages] of [['toranaslr5000',{exhaust:1,tyres:1}],['starletgt',{exhaust:1,tyres:2,ecu:2}],['vlturbo',{exhaust:2,tyres:1,intake:1}]]){let c=makeOwned(carById(id),'manual','Manual');Object.assign(c.upgradeStages,stages);calculateBuildEffects(c);state.owned.push(c);if(!state.activeCarId||!state.car){state.activeCarId=c.uid;state.car=c}}}
avTrialStart('nats',NATS);
