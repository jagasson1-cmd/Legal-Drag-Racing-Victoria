// Avalon Invitational: the invitation, the visit and the standing mile. Classic script: loads before the inline game script and uses its helpers when called.
// enabled: the event's switch. With it off nothing is shown and nothing is written to a save; what players already have is kept.
// Days are game days, [least, most]. raceNights: nights entered as a racer since the last invitation, so skipping days alone never brings the next one.
// stepSeconds: the mile is always worked out in steps this long, whatever the screen refresh rate. maxFrameSeconds: a longer gap (a locked phone) counts as this much.
// limitSeconds: a safety stop; every car is home well inside it when it is shifted.
const AVALON={enabled:true,respectRequired:300,entryFee:5000,runs:5,firstDelay:[5,15],returnDelay:[45,75],missedDelay:[20,30],windowDays:14,raceNights:3,trial:false,
  label:'Standing mile',shutdownSeconds:5.5,medals:[['gold',29],['silver',32],['bronze',36]],
  mileMetres:1609.344,stepSeconds:1/120,maxFrameSeconds:.1,limitSeconds:180};
// A run ready to go, for the player (who presses launch) or for a car nobody is driving on screen.
function avMileRun(c,launch=c.trans==='manual'?idealLaunch(c):autoIdealStall(c)){let r=yyNewRun(c,'avalonMile',launch);r.ready=false;r.started=true;r.owed=0;r.finish=null;return r}
// Moves a run on by one frame's worth of time in whole steps, and keeps the remainder for the next frame. True once the run is over.
function avAdvance(r,seconds){let s=AVALON.stepSeconds;r.owed+=Math.min(AVALON.maxFrameSeconds,Math.max(0,seconds));
  while(!r.finish&&r.owed>=s-1e-9){let d=r.distance,v=r.speed;r.owed-=s;yyStep(r,s);avCheckFinish(r,d,v);if(r.shiftAt&&!r.finish&&r.rpm>=r.shiftAt&&!(r.shiftPause>0))yyShift(r)}
  return !!r.finish}
// The line falls between two steps, so the time and speed are taken at the line itself. time is null if the car never got there.
function avCheckFinish(r,d,v){let ok=Number.isFinite(r.speed)&&Number.isFinite(r.distance);if(ok&&r.distance>=AVALON.mileMetres){let part=(AVALON.mileMetres-d)/(r.distance-d);r.finish={time:r.elapsed-AVALON.stepSeconds*(1-part),speed:v+(r.speed-v)*part,gear:r.gear}}else if(!ok||r.elapsed>=AVALON.limitSeconds)r.finish={time:null,speed:null,gear:r.gear}}

// ---------- The invitation ----------
// Saved as state.specialEventPrestige.avalon, only once the player has qualified. From then on they stay qualified, whatever happens to their Respect.
function avQualifies(){return Number(state.respect)>=AVALON.respectRequired&&Object.keys(SPECIAL_EVENTS.youYangs.challenges).every(k=>['silver','gold'].includes(youYangsState().tiers[k]))}
function avRoll([least,most]){return least+Math.floor(Math.random()*(most-least+1))}
function avRaceNights(){return ((state.badgeHistory||{}).racerEntries||[]).length}
// The saved record with anything missing or damaged put right, or null before the player qualifies.
function avState(){let p=state.specialEventPrestige,a=p&&p.avalon;if(!a||typeof a!=='object'||Array.isArray(a))return null;
  let num=(o,k,d)=>{if(!Number.isFinite(o[k]))o[k]=d};num(a,'version',1);num(a,'qualifiedDay',state.day);num(a,'invites',0);num(a,'visits',0);num(a,'nightsAtLast',avRaceNights());
  let s=a.session;if(!s||typeof s!=='object'||!s.carUid||!Number.isFinite(s.runsLeft))a.session=null;else{if(!Array.isArray(s.results))s.results=[];if(!Array.isArray(s.field)||s.field.length!==AVALON.runs||!s.field.every(x=>x&&avRivalCar(x.id)))s.field=avDrawField()}num(a,'completed',0);num(a,'mostWins',0);if(!a.best||!Number.isFinite(a.best.time))a.best=null;if(!a.carRecords||typeof a.carRecords!=='object'||Array.isArray(a.carRecords))a.carRecords={};
  if(!a.invite||!Number.isFinite(a.invite.lastDay))a.invite=null;if(!a.invite)num(a,'nextInviteDay',state.day+avRoll(a.invites?AVALON.missedDelay:AVALON.firstDelay));return a}
function avInvite(){let a=AVALON.enabled?avState():null;return a&&a.invite||null}
// The invitation is over, attended or not: put its notice away and set the earliest day for the next.
function avCloseInvite(delay){let a=avState(),id='avalon_invite_'+a.invites;for(let n of state.notifications||[])if(n&&n.id===id)n.dismissed=true;a.invite=null;a.nightsAtLast=avRaceNights();a.nextInviteDay=state.day+avRoll(delay)}
// Runs on every refresh. The delay is rolled once and saved, so reloading never changes it, and the window starts on the day the player sees the invitation.
const avMedalTime=name=>AVALON.medals.find(([m])=>m===name)[1];
// Added to the Trophies page only while the event is on. IDs are permanent.
const AVALON_TROPHIES={
  avalon_guest:{name:'On the List',category:'Racing',icon:'🎫',description:'Your name was there, just like he said.',hint:'Spend a day at Avalon.'},
  avalon_mile_silver:{name:'Mile Marker',category:'Racing',icon:'🛬',description:`A standing mile in ${avMedalTime('silver')} seconds or better.`,hint:'Run a Silver mile at Avalon.'},
  avalon_mile_gold:{name:'Cleared for Take-off',category:'Racing',icon:'🛫',description:`A standing mile in ${avMedalTime('gold')} seconds or better.`,hint:'Run a Gold mile at Avalon.'},
  avalon_beat_xj220:{name:'Put the Cat Out',category:'Racing',icon:'🐆',description:'The Jaguar got a good look at your tail-lights.',hint:'Beat the last car at Avalon.'}
};
function avCheckInvitation(){if(!AVALON.enabled)return;if(!BADGE_DEFINITIONS.avalon_guest)Object.assign(BADGE_DEFINITIONS,AVALON_TROPHIES);if(AVALON.trial)avTrialSetup();let a=avState();
  if(!a){if(!avQualifies())return;state.specialEventPrestige.avalon={version:1,qualifiedDay:state.day,invites:0,invite:null,nextInviteDay:state.day+avRoll(AVALON.firstDelay),nightsAtLast:avRaceNights(),visits:0,session:null,best:null,carRecords:{},completed:0,mostWins:0};return}
  if(a.session)return;
  if(a.invite){if(state.day>a.invite.lastDay)avCloseInvite(AVALON.missedDelay);else if(state.screen==='avalon')a.invite.seen=true;return}
  if(!AVALON.trial&&(state.day<a.nextInviteDay||a.invites&&avRaceNights()-a.nightsAtLast<AVALON.raceNights))return;
  a.invites++;if(a.invites===1&&!AVALON.trial)storyTell('avalon_invite');a.invite={sentDay:state.day,lastDay:state.day+AVALON.windowDays,seen:false};
  state.notifications.push({id:'avalon_invite_'+a.invites,type:'special',event:'avalon',title:'PRIVATE INVITATION',message:'Fox is opening the runway at Avalon.',icon:'✉',createdDay:state.day,dismissed:false})}
function avOpenInvitation(){state.screen='avalon';render()}
function avCalendarRow(){let a=AVALON.enabled?avState():null,i=a&&a.invite;if(!a||!(i||a.session||a.visits))return '';let left=i?i.lastDay-state.day:0,when=a.session?'Session open':!i?'':!i.seen?"You're invited":left===0?'Last day':left===1?'Until tomorrow':`${left} days left`;return `<button type="button" class="slimRow yyRow" onclick="show('avalon')"><span class="slimHead"><b>Avalon</b><span class="slimPrice price">${when}</span></span><span class="slimLine">${a.best?`Best ${a.best.time.toFixed(2)} s`:'By invitation'}</span></button>`}
// ---------- The visit: one car, five runs. Every page fits one phone screen. ----------
// Noel runs the gate.
const AV_NOEL={invite:'One car, five runs. Bring the good one.',back:'You again. Good.',gold:'They heard that one in Lara.',silver:'Tidy. Do that again.',bronze:'On the board.',none:'It got to the other end.',again:"You've been quicker.",home:'If Fox rings, pick up.',jaguar:'Fox will want to know what you did to that.',plaque:'All five. This is for your wall.',nothing:'Long way to come for a look at a runway.'};
function avSession(){let a=AVALON.enabled?avState():null;return a&&a.session||null}
// At a race night, at Avalon or at the Nationals: no day can pass and no other trip can start.
function awayNow(){return hasEventSession()||!!avSession()||typeof natsSession==='function'&&!!natsSession()||typeof sponsorSession==='function'&&!!sponsorSession()}
function avTier(time){let m=Number.isFinite(time)&&AVALON.medals.find(([,max])=>time<=max);return m?m[0]:'unranked'}
function avNext(best){let i=best?AVALON.medals.findIndex(([t])=>t===avTier(best.time)):-1,n=i===0?null:AVALON.medals[i<0?AVALON.medals.length-1:i-1];return n?`${n[0][0].toUpperCase()+n[0].slice(1)} ${n[1]} s`:'Gold'}
function avTime(x){return x&&Number.isFinite(x.time)?`${x.time.toFixed(2)} s`:'–'}
function avSpeed(x){return x&&Number.isFinite(x.speed)?`${Math.round(x.speed)} km/h`:''}
function avSave(){localStorage.setItem('qmb_mvp_save',JSON.stringify(state))}
function avSays(line){return yySays(line,'Noel, on the gate')}
let avEntryCar=null;
function avPickCar(uid){avEntryCar=uid;render()}
function avPicked(){let cars=avReadyCars();return cars.find(c=>c.uid===avEntryCar)||cars.find(c=>c.uid===state.activeCarId)||cars[0]||null}
function avReadyCars(){return (state.owned||[]).filter(yyCarAvailable)}
function avEnter(uid){let a=avState(),c=findOwnedCar(uid);if(!AVALON.enabled||!a||!a.invite||a.session||!c||!yyCarAvailable(c)||hasEventSession()||state.pendingArrival||youYangsState().entered||state.money<AVALON.entryFee)return;
  let before=snapshot();state.money-=AVALON.entryFee;avCloseInvite(AVALON.returnDelay);a.visits++;a.session={carUid:c.uid,carId:c.id,car:c.name,day:state.day,runsLeft:AVALON.runs,results:[],field:avDrawField()};avEntryCar=null;state.screen='avalon';
  logChange(`Entered Avalon with ${c.name}.`,before,'money',[`Entry fee ${fmt(AVALON.entryFee)}`,`${AVALON.runs} runs`]);checkRelevantBadges('avalon_entered',badgeCarContext(c,{venue:'Avalon'}));avSave();render()}
function avPrepare(){let s=avSession(),c=s&&findOwnedCar(s.carUid);if(!c||s.runsLeft<=0||yyRun)return;calculateBuildEffects(c);let x=avOpponent(s);yyRun=avMileRun(c);yyRun.ready=true;yyRun.started=false;yyRun.rival=avRivalRun(x);yyRun.rivalTime=avRivalTime(x);yyRun.rivalId=x.id;startEngineAudio(c,yyRun.rpm);renderYouYangsDashboard()}
// The run is used up the moment the car leaves, and saved then, so closing the game never gives it back.
function avLaunched(){let s=avSession();if(!s)return;s.runsLeft=Math.max(0,s.runsLeft-1);avSave()}
function avTick(ts){let r=yyRun,t=(ts-r.lastTs)/1000,over=avAdvance(r,t);avMoveRival(r,t);r.lastTs=ts;if(over&&r.finish.time!==null){r.elapsed=r.finish.time;r.speed=r.finish.speed}yyUpdateDashboard();if(over)return yyBeginShutdown();r.raf=requestAnimationFrame(yyTick)}
function avFinishRun(){let r=yyRun,a=avState(),s=a&&a.session;if(!r)return;raceEarnsDayOff(s);r.finished=true;if(r.raf)cancelAnimationFrame(r.raf);yyRun=null;if(!s)return render();
  let c=r.car,f=r.finish||{time:null,speed:null},x={time:f.time,speed:f.speed,rival:r.rivalId,rivalTime:r.rivalTime},rec=a.carRecords[c.uid]||{carId:c.id,name:c.name,runs:0,best:null},was=a.best,wasCar=rec.best;
  s.results.push(x);rec.name=c.name;rec.runs=(Number(rec.runs)||0)+1;rec.lastDay=state.day;
  if(x.time!==null){let mark={time:x.time,speed:x.speed,day:state.day,power:Math.round(c.power),weight:Math.round(c.weight)};if(!wasCar||x.time<wasCar.time)rec.best=mark;if(!was||x.time<was.time)a.best={...mark,carUid:c.uid,carId:c.id,car:c.name}}
  a.carRecords[c.uid]=rec;let whole=s.results.length===AVALON.runs&&s.results.every(y=>y&&Number.isFinite(y.time)),first=whole&&!a.completed;if(whole){if(first)s.plaque=true;a.completed++;let won=s.results.filter(avWon).length;if(won>=3&&won>a.mostWins)storyTell('avalon_'+won,c.id);a.mostWins=Math.max(a.mostWins,s.results.filter(avWon).length)}state.screen='avalon';avSave();
  log(`Standing mile at Avalon with ${c.name}: ${x.time===null?'no time':avTime(x)}.`,'race',[...(x.time===null?[]:[`${avSpeed(x)} at the line`]),`Runs left ${s.runsLeft}`]);
  if(x.time!==null)checkRelevantBadges('avalon_run',badgeCarContext(c,{time:x.time,beatJaguar:x.rival==='av_xj220'&&avWon(x),venue:'Avalon',detail:avTime(x)}));
  openSheet(avResultHtml(r,x,a.best!==was?'Your best yet':rec.best!==wasCar?'Best in this car':'',s.runsLeft,first))}
function avResultHtml(r,x,best,left,plaque=false){let tier=avTier(x.time),medal=tier!=='unranked',t=v=>v?v.time.toFixed(2)+' s':'–';
  return yySheetHead(AVALON.label)+`<div class="yyResult ${medal?tier:''}"><b>${x.time===null?'No time':avTime(x)}</b><span>${[avVerdict(x),medal?tier[0].toUpperCase()+tier.slice(1):'',best].filter(Boolean).join(' · ')||'&nbsp;'}</span></div>${avSays(plaque?AV_NOEL.plaque:x.rival==='av_xj220'&&avWon(x)?AV_NOEL.jaguar:best||!medal?AV_NOEL[medal?tier:'none']:AV_NOEL.again)}<dl class="carSpecs">${[['0–100',t(r.milestones[100])],['1 km',t(r.distanceSpeeds[1000])],['At the line',avSpeed(x)||'–'],[avRivalCar(x.rival).name,avTime({time:x.rivalTime})]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="adDo${left?'':' adOne'}">${left?'<button class="btn secondary" onclick="closeCarSheet();avPrepare()">Next opponent</button>':''}<button class="btn" onclick="closeCarSheet()${left?'':';avLeave(false)'}">${left?'Back to the pits':'See your sheet'}</button></div>`}
function avLeave(ask=true){let a=AVALON.enabled?avState():null,s=a&&a.session;if(!s||yyRun)return;
  if(ask&&s.runsLeft){openSheet(yySheetHead('Head home?')+`<p>${s.runsLeft} run${s.runsLeft===1?'':'s'} left.</p><div class="adDo"><button class="btn secondary" onclick="closeCarSheet()">Stay</button><button class="btn" onclick="closeCarSheet();avLeave(false)">Head home</button></div>`);return}
  a.session=null;avTrip={uid:s.carUid,carId:s.carId,plaque:!!s.plaque};avSave();log(`Left Avalon with ${s.car}.`,'event',s.runsLeft?[`${s.runsLeft} unused run${s.runsLeft===1?'':'s'}`]:[]);let b=avVisitBest(s);
  openSheet(yySheetHead(esc(s.car))+`<div class="yyPhoto yyView">${avScene()}${carArt(s.carId)}</div>${s.results.length?avRunList(s,true)+`<p class="yyTitle">${b?`Best ${avTime(b)}`:'No time'} · ${s.results.filter(avWon).length} of ${AVALON.runs} beaten</p>`:''}${avSays(s.results.length?AV_NOEL.home:AV_NOEL.nothing)}<div class="adDo adOne"><button class="btn" onclick="closeCarSheet();avDriveHome()">Drive home</button></div>`)}
function avVisitBest(s){return s.results.filter(x=>x&&Number.isFinite(x.time)).reduce((b,x)=>!b||x.time<b.time?x:b,null)}
// ---------- The five opponents ----------
// Drawn when the player goes through the gate and saved with the visit: one car from each group, slowest first, the Jaguar last. early: how many rpm before the light that driver shifts.
function avDrawField(){return AVALON_FIELD.map(g=>({id:choice(g),early:Math.floor(Math.random()*400)}))}
function avRivalCar(id){return AVALON_CARS.find(c=>c.id===id)||null}
function avOpponent(s){return s.field[Math.min(AVALON.runs-1,AVALON.runs-s.runsLeft)]}
function avRivalRun(x){let b=avRivalCar(x.id),c={...b,trans:'manual',shiftMode:'Manual',grip:b.baseGrip,launchBonus:0},r=avMileRun(c);r.shiftAt=shiftTarget(c)-(Number(x.early)||0);return r}
// The same run, driven to the end before the start, so the result never depends on what is on screen.
function avRivalTime(x){let r=avRivalRun(x);while(!avAdvance(r,AVALON.maxFrameSeconds));return r.finish.time}
// Both cars leave together. Past the line the other car lifts and brakes as the player's does.
function avMoveRival(r,t){let o=r.rival;if(!o)return;t=Math.min(AVALON.maxFrameSeconds,Math.max(0,t));if(!o.finish)avAdvance(o,t);else{o.past=(o.past||0)+t;o.speed=Math.max(0,o.speed-(o.past>=2?.34:.075)*9.81*t*3.6);o.distance+=o.speed/3.6*t;o.rpm=Math.max(idleRpm(o.car),rpmFromSpeed(o.car,o.gear,o.speed))}avRivalSound(r)}
// The other car's engine: quieter than the player's, fading with the gap and heard from the side it is on. It belongs to the player's engine voice, so whatever stops that stops both.
function avRivalSound(r){let e=engineAudio;if(!e||e.car!==r.car)return;let o=r.rival,now=e.ctx.currentTime,s=e.other;
  if(!s){let out=e.ctx.createGain(),filter=e.ctx.createBiquadFilter(),a=e.ctx.createOscillator(),b=e.ctx.createOscillator(),pan=typeof e.ctx.createStereoPanner==='function'?e.ctx.createStereoPanner():null;out.gain.value=.0001;filter.type='lowpass';filter.frequency.value=700;a.type='sawtooth';b.type='triangle';a.connect(filter);b.connect(filter);filter.connect(out);let end=out;if(pan){out.connect(pan);end=pan}end.connect(gameAudio.bus('engine')||e.ctx.destination);a.start();b.start();
    s=e.other={out,filter,a,b,pan,gear:o.gear,stop(){let t=e.ctx.currentTime;out.gain.cancelScheduledValues(t);out.gain.setTargetAtTime(.0001,t,.05);try{a.stop(t+.25);b.stop(t+.25)}catch{}}}}
  let gap=o.distance-(r.distance+(r.phase==='shutdown'?r.shutdownDistance:0)),far=Math.abs(gap),tone=engineTone(o.car,o.rpm),near=1/(1+far/14),load=o.finish?.45:1;
  s.a.frequency.setTargetAtTime(tone,now,.035);s.b.frequency.setTargetAtTime(tone*1.505,now,.035);s.filter.frequency.setTargetAtTime(420+Math.min(1500,o.rpm*.2)*near,now,.08);if(s.pan)s.pan.pan.setTargetAtTime(Math.max(-.75,Math.min(.75,gap/16)),now,.12);
  if(s.gear!==o.gear){s.gear=o.gear;s.out.gain.setTargetAtTime(.006,now,.02);s.quietUntil=now+.12}else if(!(now<s.quietUntil))s.out.gain.setTargetAtTime(far>150?.0001:.046*near*load,now,.06)}
function avGapText(r){let g=Math.round(r.distance-(r.rival?r.rival.distance:r.distance));return g?`${Math.abs(g)} m ${g>0?'up':'down'}`:'Level'}
function avWon(x){return !!x&&Number.isFinite(x.time)&&Number.isFinite(x.rivalTime)&&x.time<x.rivalTime}
function avVerdict(x){if(!x||!Number.isFinite(x.rivalTime))return '';if(!Number.isFinite(x.time))return 'Lost';return `${avWon(x)?'Won':'Lost'} by ${Math.abs(x.time-x.rivalTime).toFixed(2)} s`}
// Runs match opponents in order. A run given up part way (the game was closed) leaves its opponent unbeaten.
function avRunList(s,done=false){let used=AVALON.runs-s.runsLeft;return `<ul class="avRuns">${s.field.map((o,i)=>{let x=s.results.find(y=>y&&y.rival===o.id),ran=i<used;if(done&&!ran)return '';return `<li class="${avWon(x)?'won':''}${ran?'':' todo'}">${carThumb(o.id)}<b>${esc(avRivalCar(o.id).name)}</b><span>${x?`${avTime(x)}<small>${avVerdict(x)}</small>`:ran?'No time':''}</span></li>`}).join('')}</ul>`}
// On the Shed wall once a visit's five runs are all finished: silver for beating three of the five in one visit, gold for all five.
function avPlaque(){let a=AVALON.enabled?avState():null;if(!a||!a.completed)return '';let best=a.mostWins>=5?'gold':a.mostWins>=3?'silver':'bronze';return `<div class="yyPlaque avPlaque ${best}" role="img" aria-label="Avalon plaque, ${best}"><svg viewBox="0 0 72 22" aria-hidden="true"><path d="M6 14V8Q17 1 28 8V14ZM30 14V8Q41 1 52 8V14ZM56 14V7H54L55 3H63L64 7H62V14ZM2 16H70L72 21H0Z"/></svg><span>Avalon</span></div>`}
function avCarsButton(a){let n=Object.keys(a.carRecords).length;return n?`<button class="btn secondary" onclick="avOpenCars()">Cars run · ${n}</button>`:''}
function avOpenCars(){let a=avState(),owned=new Set((state.owned||[]).map(c=>c.uid)),rows=Object.entries(a.carRecords).sort(([,x],[,y])=>(x.best?x.best.time:999)-(y.best?y.best.time:999));openSheet(yySheetHead('Cars run')+`<div class="yyCars">${rows.map(([uid,r])=>`<div class="yyCar">${carThumb(r.carId)}<div><b>${esc(r.name)}</b><span>${owned.has(uid)?'Owned':'Former car'}</span></div><dl><div><dt>Mile</dt><dd>${r.best?r.best.time.toFixed(2):'–'}</dd></div><div><dt>km/h</dt><dd>${r.best?Math.round(r.best.speed):'–'}</dd></div><div><dt>Runs</dt><dd>${r.runs}</dd></div></dl></div>`).join('')}</div>`)}
function avalon(){let a=AVALON.enabled?avState():null;if(!a||!(a.invite||a.session||a.visits)){state.screen='event';return event()}
  let s=a.session,tag=AVALON.trial?'Test drive':a.best?avTime(a.best):'';
  if(s){let c=findOwnedCar(s.carUid),left=s.runsLeft;return `<section class="yy yyAv" aria-label="Avalon session">${avHero(c,'Avalon',esc(c?c.name:'Car unavailable'),tag)}<button type="button" class="yyBoardRow" onclick="avPrepare()" ${c&&left>0?'':'disabled'}>${yyMedal(avTier(a.best&&a.best.time))}<span class="yyWhat"><b>${AVALON.label}</b><span>${left>0?'v '+esc(avRivalCar(avOpponent(s).id).name):'All done'}</span></span><span class="yyBest"><b>${avTime(a.best)}</b><span>${avNext(a.best)}</span></span><span class="yyPips" aria-label="${left} run${left===1?'':'s'} left">${Array.from({length:AVALON.runs},(_,i)=>`<i class="${i<left?'on':''}"></i>`).join('')}</span></button>${avRunList(s)}<button class="btn secondary" onclick="avLeave(true)">Head home</button></section>`}
  if(!a.invite)return `<section class="yy" aria-label="Avalon records">${avHero(null,'Avalon','By invitation',tag)}<ul class="yyList"><li>${yyMedal(avTier(a.best&&a.best.time))}<b>${a.best?esc(a.best.car):AVALON.label}</b><span>${a.best?`${avTime(a.best)} · ${avSpeed(a.best)}`:'–'}</span></li></ul>${avCarsButton(a)}<button class="btn secondary" onclick="show('event')">Calendar</button></section>`;
  let cars=avReadyCars(),sel=avPicked(),busy=hasEventSession()?'Finish Race Night first':youYangsState().entered?'Finish at the You Yangs first':!sel?'No car ready':state.money<AVALON.entryFee?`Entry is ${fmt(AVALON.entryFee)}`:'';
  let pick=cars.length>1?`<div class="shedBays yyPick" role="group" aria-label="Car to enter">${cars.map(c=>`<button type="button" onclick="avPickCar('${c.uid}')" aria-pressed="${c===sel}" aria-label="${esc(c.name)}">${carThumb(c.id)}</button>`).join('')}</div>`:'';
  return `<section class="yy yyAv yyGate" aria-label="Avalon invitation">${avHero(sel,'Avalon',"You're invited",tag)}${pick}<p class="yySays">Fox is opening the runway. Your name is on the list.</p><ul class="yyList">${[[AVALON.label,`${AVALON.runs} runs`],['Entry',fmt(AVALON.entryFee)],['Last day',`Day ${a.invite.lastDay}`]].map(([k,v])=>`<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul>${avSays(a.visits?AV_NOEL.back:AV_NOEL.invite)}<button class="btn" onclick="avDrive()" ${busy?'disabled':''}>${busy||'Drive to Avalon'}</button>${avCarsButton(a)}</section>`}

// ---------- The drive there and back ----------
// Uses the same travel screen as every other trip. The fee is paid on arrival, so turning back, or closing the game on the road, costs nothing.
// avTrip: who is driving home, in memory only; without it (a reload) the trip is simply over.
let avTrip=null;
function avStopTrip(){if(travelTimer){clearTimeout(travelTimer);travelTimer=null}stopTravelFx();travelClock=null}
function avSetOff(id,screen,arrive,car){avStopTrip();let p=travelProfile(id);travelClock={eventId:id,start:performance.now(),ms:p.ms};state.screen=screen;render();evReveal('tvTitle','tvTrip');travelTimer=setTimeout(arrive,p.ms);startTravelFx(p,car)}
function avDrive(){let c=avPicked();if(!avInvite()||!c||awayNow()||state.pendingArrival||youYangsState().entered||state.money<AVALON.entryFee)return;avEntryCar=c.uid;for(let n of state.notifications)if(n&&n.event==='avalon')n.dismissed=true;avSetOff('avalon','avTravel',avArrive,c)}
function avArrive(){avStopTrip();if(state.screen!=='avTravel')return;let c=avPicked();state.screen='avalon';if(c)avEnter(c.uid);if(!avSession())render()}
function avTurnBack(){avStopTrip();state.screen='avalon';render()}
function avTravel(){let c=avPicked();if(!avInvite()||!c){state.screen='avalon';return avalon()}
  return tvJourneyHtml({id:'avalon',profile:travelProfile('avalon'),eyebrow:`Private invitation · Day ${state.day}`,title:'Avalon',venueLine:'Private airfield day',tag:'By invitation',dest:'Avalon',arrive:'avArrive()',back:'avTurnBack()',art:avRoadArt(c.id),
    body:`<p class="tvStory">Windows down on the Geelong road, the bay on your left.</p><div class="tvGrid"><div class="tvPanel tvNight"><h3 class="tvLabel">Your car</h3>${tvCarHtml(c,'')}<dl class="tvFacts"><div><dt>Entry on arrival</dt><dd>${fmt(AVALON.entryFee)}</dd></div></dl></div></div>`})}
function avDriveHome(){if(!avTrip)return;avSetOff('avalon_home','avHome',avGetHome,findOwnedCar(avTrip.uid))}
function avGetHome(){avStopTrip();avTrip=null;if(state.screen!=='avHome')return;state.screen='garage';render()}
function avHome(){if(!avTrip){state.screen='garage';return garage()}
  return tvJourneyHtml({id:'avalon_home',profile:travelProfile('avalon_home'),eyebrow:`Day ${state.day}`,title:'Home',venueLine:'Leaving Avalon',tag:'Homeward',from:'Avalon',dest:'Your shed',arrive:'avGetHome()',arriveText:'Straight home',art:avRoadArt(avTrip.carId,true),
    body:`<p class="tvStory">${avTrip.plaque?'The plaque rides on the passenger seat.':'Dark by Little River. The brakes still smell hot.'}</p>`})}

// ---------- Test drive: ?avalon=try (karts.js uses the same for ?sickie=try) ----------
// A copy of this device's game that lives in the browser tab. The real save is only read, once, and the online code is left out,
// so nothing done here reaches the real game or the online copy. If the browser won't allow the swap, the page is the normal game.
function avTrialStart(name='avalon',event=AVALON){try{if(new URLSearchParams(location.search).get(name)!=='try'||typeof sessionStorage==='undefined')return false;let real=window.localStorage,tab=window.sessionStorage;
  if(!tab.getItem(`qmb_${name}_trial`)){for(let k of ['qmb_mvp_save','qmb_last_seen_at','qmb_audio_prefs_v1']){let v=real.getItem(k);if(v!==null)tab.setItem(k,v)}tab.setItem(`qmb_${name}_trial`,'1')}
  Object.defineProperty(window,'localStorage',{value:tab,configurable:true});if(window.localStorage!==tab)return false;event.enabled=event.trial=true;return true}catch(e){return false}}
// Always ready to enter: qualified, nowhere else to be, a car and the fee.
function avTrialSetup(){let p=state.specialEventPrestige,a=avState();if(!a)a=p.avalon={version:1,qualifiedDay:state.day,invites:0,invite:null,nextInviteDay:state.day,nightsAtLast:0,visits:0,session:null,best:null,carRecords:{},completed:0,mostWins:0};if(a.session)return;
  if(hasEventSession())state.lastEvent=null;youYangsState().entered=false;state.guidance.onboardingDismissed=true;state.money=Math.max(state.money,20000);if(!avReadyCars().length){let c=makeOwned(carById('m3'),'manual','Manual');state.owned.push(c);state.activeCarId=c.uid;state.car=c}}
// True the first time only, for this copy of the game. Setting up again on a later screen or a reload would throw out the race night you are at.
function trialFirst(name){let t=state.trialSet=state.trialSet||{};if(t[name])return false;return t[name]=true}
avTrialStart();
