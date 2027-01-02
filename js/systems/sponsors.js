// Fox's showcase: a well-known driver is asked to run one of his cars at Calder for the crowd. Classic script: loads after rematch.js and before the inline game script, and uses its helpers when called.
// enabled: the switch. With it off nothing is shown and nothing is written to a save; what players already have is kept.
// The car is only ever borrowed (raceLoan in the inline script). It is built from AVALON_CARS for each pass and never saved, so it can't reach the Shed.
// Days are game days, [least, most]. respect: to be invited, once Avalon has been earned. notice: under this, somebody driving for him gets one warning. lose: still under this, and noticeDays after the warning, he stops calling. cars: in the order he lends them, each after a showcase that came off in the one before, with IDs from AVALON_CARS and target the seconds for one clean pass.
// builds: a car he is still building. Each night that comes off fits the next part for good, so its nights say how far along it is. spec goes over the Avalon car's own figures and stages are ordinary Speed Shop steps, both on his car only. quiet: nobody else there. cleanDays: after being caught betting, before he may ring again.
const SPONSOR={enabled:false,trial:false,respect:400,notice:360,lose:320,noticeDays:14,venue:'calder_test',windowDays:14,runs:2,pay:[1500,2],firstDelay:[3,8],returnDelay:[30,45],cleanDays:28,
  cars:[{id:'av_w1',target:11.2,ring:'Calder wants a crowd. Are you free?',says:'Calder wants a crowd. I have a car. You drive it, I get it back.'},
    {id:'av_959',target:11.5,ring:'The Porsche wants a run.',says:'The Porsche. All four wheels drive. Don\'t be shy with it.'},
    {id:'av_xj220',target:10.95,ring:'Ever driven a Jaguar?',says:'The Jaguar. Long gears. Don\'t rush it, and don\'t scratch it.'},
    {id:'av_walkinshaw',name:'Fox\'s VL',builds:[
      {part:'Stroker V8, big cam',quiet:true,target:12.2,rival:['Fox','av_w1'],ring:'I\'m building something. Tell nobody.',says:'A Group A. Yes, I cut one up. That\'s only the motor so far. Tell me how it pulls.',clean:'Strong. Shame about the tyres.',spec:{power:400,torque:490,red:6400,peak:5900,band:[3200,6300]},stages:{}},
      {part:'Drag tyres, spool diff',quiet:true,target:11.3,rival:['Fox','av_w1'],ring:'The VL has new shoes.',says:'Same motor. Proper tyres and a locked diff. Feel the difference.',clean:'Nearly a second, and not one more horsepower.',spec:{power:400,torque:490,red:6400,peak:5900,band:[3200,6300]},stages:{tyres:4,diff:2}},
      {part:'Supercharger',quiet:true,target:10.3,rival:['Fox','av_w1'],ring:'It whistles now.',says:'There\'s a blower on it. You\'ll hear it. So will the neighbours.',clean:'You went past me like I\'d parked.',spec:{power:540,torque:710,red:6400,peak:5900,band:[2400,6300],asp:'supercharged',blower:true},stages:{tyres:4,diff:2}},
      {part:'Sequential gearbox, more boost',quiet:true,target:9.3,rival:['Fox','av_w1'],ring:'The VL\'s finished. I think.',says:'Smaller pulley, proper gearbox. I\'m not sure what it does now. Find out.',clean:'Don\'t say that number out loud. Not yet.',spec:{power:615,torque:780,red:6600,peak:6000,band:[2400,6500],asp:'supercharged',blower:true,manualMax:[104,148,196,250,300]},stages:{tyres:4,diff:3,transmission:3}},
      {part:'Everything',target:8.99,rival:['Fox','av_xj220'],ring:'Time they saw it.',says:'Calder, full house. I\'ll be next to you in the Jaguar. Bring me an eight.',clean:'An eight. In a Commodore. Look at their faces.',spec:{power:615,torque:780,red:6600,peak:6000,band:[2400,6500],asp:'supercharged',blower:true,manualMax:[104,148,196,250,300]},stages:{tyres:4,diff:3,transmission:3}}]}],
  rivals:[['Macca','m5'],['Deb','audirs4b7'],['Davo','r34gtr'],['Con','c63']]};
const FOX_SAYS={
  trust:'One run for nothing. Then we\'ll see.',rule:'One rule. No betting. Get caught and we\'re finished.',
  ready:'It\'s warm. Give them something to film.',alone:'Gate\'s shut. Nobody here but us.',clean:'That\'s what they came for.',quick:'Right. Who else saw that?',slow:'They\'ve seen quicker at the lights.',red:'The green one means go.',stuck:'It does move, you know.',
  paid:'They\'ll be talking about that one. So will I.',trusted:'Alright. We\'re good.',hush:'You were never here. I\'ll ring when there\'s more.',unpaid:'Not your night. Leave the keys.',nothing:'You came all this way to look at it?',
  caught:'You were carrying my name. We\'re done.',final:'That\'s twice. Don\'t wait for a call.',
  notice:'Your name\'s gone quiet. I need people who turn heads.',slipped:'I\'ve got someone else for now. Get out there and remind me.'};

// ---------- What is saved ----------
// state.specialEventPrestige.sponsors.fox, made when the player first qualifies.
// access: new, in (has taken a job, so the betting rule applies) or out. slipped: out because Respect fell, not for betting. warnedDay: when he said so, or null while Respect is fine. caught: times caught while representing him; the second is final. caughtDay: the last time, and it restarts while out.
// contract: {id, carId, state: offered, accepted or loan, lastDay, trust: unpaid, to earn the way back, seen, runsLeft, rival, results}, or null. cars: {carId: {nights: showcases that came off in it, best: {et, trap, day}, steps: the quickest in each build}}. Where the car is follows from state: it is with the player only on loan.
function foxState(){let p=state.specialEventPrestige,f=p&&p.sponsors&&p.sponsors.fox;if(!f||typeof f!=='object'||Array.isArray(f))return null;
  for(let [k,d] of [['invites',0],['visits',0],['showcases',0],['caught',0],['nextInviteDay',state.day]])if(!Number.isFinite(f[k]))f[k]=d;
  if(!['new','in','out'].includes(f.access))f.access='new';for(let k of ['caughtDay','warnedDay'])if(!Number.isFinite(f[k]))f[k]=null;if(!f.cars||typeof f.cars!=='object'||Array.isArray(f.cars))f.cars={};for(let [id,x] of Object.entries(f.cars))if(!x||typeof x!=='object')delete f.cars[id];else{if(!Number.isFinite(x.nights))x.nights=0;if(!x.best||!Number.isFinite(x.best.et))x.best=null}
  let c=f.contract;if(c&&(typeof c!=='object'||!['offered','accepted','loan'].includes(c.state)||!Number.isFinite(c.lastDay)||!foxLoan(c.carId)))f.contract=null;
  else if(c){if(!Number.isFinite(c.runsLeft))c.runsLeft=0;if(!Array.isArray(c.results))c.results=[];if(!SPONSOR.rivals[c.rival])c.rival=0}return f}
function foxLoan(id){return SPONSOR.cars.find(x=>x.id===id)||null}
function foxNights(f,id){return (f.cars[id]||{}).nights||0}
function foxBest(f,id){return (f.cars[id]||{}).best||null}
function foxName(id){return foxLoan(id).name||avRivalCar(id).name}
function foxNeeds(x){return x.builds?x.builds.length:1}
// What he is lending you: the car's own entry, and for one he is building, the stage it has got to. Finished, it stays as it is.
function foxStep(f,id){let x=foxLoan(id);return x.builds?Math.min(x.builds.length-1,foxNights(f,id)):0}
function foxLent(f,id){let x=foxLoan(id);return x.builds?{...x,...x.builds[foxStep(f,id)]}:x}
function foxSteps(f,id){let s=(f.cars[id]||{}).steps;return Array.isArray(s)?s:[]}
// The next one you haven't finished with. Once you've done them all, round again.
function foxNext(f){let all=SPONSOR.cars.reduce((n,x)=>n+foxNeeds(x),0);return (SPONSOR.cars.find(x=>foxNights(f,x.id)<foxNeeds(x))||SPONSOR.cars[Math.max(0,f.showcases-all)%SPONSOR.cars.length]).id}
function foxDriven(f){return SPONSOR.cars.filter(x=>foxNights(f,x.id))}
function foxJob(){let f=SPONSOR.enabled?foxState():null;return f&&f.contract||null}
function sponsorSession(){let c=foxJob();return c&&c.state==='loan'?c:null}
// Days since being caught betting, while that still counts against you.
function foxClean(f){return f.access!=='out'||f.caughtDay===null?SPONSOR.cleanDays:Math.min(SPONSOR.cleanDays,Math.max(0,state.day-f.caughtDay))}
function foxFinal(f){return f.access==='out'&&f.caught>1}
// Respect is his reason to call. Looked at only at home, so a night out is never cut short, and a job already accepted stands until its last day.
// Between notice and lose you stay on notice for as long as it takes. Never costs a car, a part, cash or Avalon.
function foxStanding(f){if(f.access!=='in'||awayNow()||state.pendingArrival)return;let r=Number(state.respect)||0,tell=(id,message)=>state.notifications.push({id,type:'special',event:'sponsor',title:'FOX',message,icon:'✉',createdDay:state.day,dismissed:false}),quiet=()=>{for(let n of state.notifications||[])if(n&&/^fox_notice_/.test(n.id))n.dismissed=true};
  if(r>=SPONSOR.notice){if(f.warnedDay!==null){f.warnedDay=null;quiet()}return}
  if(f.warnedDay===null){f.warnedDay=state.day;tell('fox_notice_'+state.day,FOX_SAYS.notice);return}
  if(r>=SPONSOR.lose||state.day<f.warnedDay+SPONSOR.noticeDays||f.contract&&f.contract.state!=='offered')return;
  quiet();if(f.contract)foxSeen(f.contract);f.contract=null;f.access='out';f.slipped=true;f.warnedDay=null;tell('fox_slipped_'+state.day,FOX_SAYS.slipped)}
// Runs on every refresh. The wait is rolled once and saved, so reloading never changes it. Somebody already driving for him is asked whatever their Respect, until he stops calling.
function sponsorCheck(){if(!SPONSOR.enabled)return;if(SPONSOR.trial)sponsorTrialSetup();let f=foxState();if(f)foxStanding(f);let c=f&&f.contract,ready=Number(state.respect)>=SPONSOR.respect||!!f&&f.access==='in';
  if(!f){if(!ready||!SPONSOR.trial&&!avState())return;let p=state.specialEventPrestige;p.sponsors={version:1,...p.sponsors,fox:{access:'new',invites:0,visits:0,showcases:0,caught:0,caughtDay:null,warnedDay:null,nextInviteDay:state.day+(SPONSOR.trial?0:avRoll(SPONSOR.firstDelay)),cars:{},contract:null}};if(!SPONSOR.trial)return;f=foxState()}
  if(c){if(c.state==='loan')return;if(state.day>c.lastDay)foxClose(f);else if(state.screen==='sponsor')foxSeen(c);return}
  if(!ready||state.day<f.nextInviteDay||foxFinal(f)||foxClean(f)<SPONSOR.cleanDays)return;
  f.invites++;let id='fox_showcase_'+f.invites;f.contract={id,carId:foxNext(f),state:'offered',lastDay:state.day+SPONSOR.windowDays,trust:f.access==='out',seen:false,runsLeft:SPONSOR.runs,rival:(f.invites-1)%SPONSOR.rivals.length,results:[]};
  state.notifications.push({id,type:'special',event:'sponsor',title:'FOX',message:foxLent(f,f.contract.carId).ring,icon:'✉',createdDay:state.day,dismissed:false})}
function foxSeen(c){c.seen=true;for(let n of state.notifications||[])if(n&&n.id===c.id)n.dismissed=true}
function foxClose(f){if(f.contract)foxSeen(f.contract);f.contract=null;f.nextInviteDay=state.day+(SPONSOR.trial?0:avRoll(SPONSOR.returnDelay))}
// Caught betting. Called from the one place that happens. Returns what he says, or ''. Before the first job nobody has been told the rule, so it doesn't count.
function sponsorCaught(){let f=SPONSOR.enabled?foxState():null;if(!f||f.access==='new')return '';let job=f.contract,carrying=f.access==='in'||!!job&&job.state!=='offered';f.caughtDay=state.day;if(job)foxClose(f);if(!carrying)return '';
  f.access='out';f.slipped=false;f.warnedDay=null;f.caught++;return foxFinal(f)?FOX_SAYS.final:FOX_SAYS.caught}
// What he said tonight, for the caught-betting page. In memory only.
let foxSaid='';
function foxSays(line){return yySays(line,'Fox')}

// ---------- Saying yes or no ----------
function foxInvite(){let c=foxJob();return c&&c.state==='offered'&&!c.seen?c:null}
function foxAnswer(yes){let f=foxState(),c=foxJob();if(!c||c.state!=='offered')return;if(yes){c.state='accepted';foxSeen(c);if(f.access==='new')f.access='in'}else{foxClose(f);state.screen='event'}avSave();log(yes?'You said yes to Fox.':'You told Fox not this time.','event',yes?[`Calder by Day ${c.lastDay}`]:[])}
function foxCancel(ask=true){let c=foxJob();if(!c||c.state!=='accepted')return;if(ask)return openSheet(yySheetHead('Pull out?')+'<p>Fox will find someone else. No hard feelings.</p><div class="adDo"><button class="btn secondary" onclick="closeCarSheet()">Keep it</button><button class="btn" onclick="closeCarSheet();foxCancel(false)">Pull out</button></div>');
  foxClose(foxState());state.screen='event';avSave();log('You pulled out of Fox\'s showcase.','event')}

// ---------- There and back ----------
// The shared travel screen, as for Avalon, in your own car or a mate's. Nothing starts until you arrive, so turning back is free.
let foxTrip=null;
function foxNight(){return SPONSOR.trial||daysUntil(eventById(SPONSOR.venue))===0}
function foxWhen(){let d=SPONSOR.trial?0:daysUntil(eventById(SPONSOR.venue));return d===0?'Tonight':d===1?'Tomorrow':`In ${d} days`}
function foxBusy(){return awayNow()||state.pendingArrival?'Finish the current event first':youYangsState().entered?'Finish at the You Yangs first':!foxNight()?`Calder runs ${foxWhen().toLowerCase()}`:''}
function foxDrive(){let c=foxJob();if(!c||c.state!=='accepted'||foxBusy())return;avSetOff('calder_test','foxOut',foxArrive,kartRide())}
function foxArrive(){avStopTrip();if(state.screen!=='foxOut')return;state.screen='sponsor';let f=foxState(),c=foxJob();if(c&&c.state==='accepted'&&!foxBusy()){c.state='loan';c.runsLeft=SPONSOR.runs;c.results=[];f.visits++;avSave();log('Arrived at Calder. Fox\'s car is waiting.','event',[`${SPONSOR.runs} runs`]);return}render()}
function foxTurnBack(){avStopTrip();state.screen='sponsor';render()}
function foxOut(){let c=foxJob(),ride=kartRide();if(!c||c.state!=='accepted'||foxBusy()){state.screen='sponsor';return sponsor()}
  return tvJourneyHtml({id:'calder_test',profile:travelProfile('calder_test'),eyebrow:`Day ${state.day}`,title:foxTitle(),venueLine:'Calder Park Raceway · VIC',tag:'By invitation',dest:'Calder Park',arrive:'foxArrive()',back:'foxTurnBack()',art:natsRoad(ride||{id:'mate'}),
    body:`<p class="tvStory">${ride?'You keep both hands on the wheel. It\'s good practice.':'A mate drives. He asks three times whether he can have a go.'}</p>`})}
function foxDriveHome(){avSetOff('home_metro','foxBack',foxGetHome,kartRide())}
function foxGetHome(){avStopTrip();foxTrip=null;if(state.screen!=='foxBack')return;state.screen='garage';render()}
function foxBack(){if(!foxTrip){state.screen='garage';return garage()}let ride=kartRide();
  return tvJourneyHtml({id:'home_metro',profile:travelProfile('home_metro'),eyebrow:`Day ${state.day}`,title:'Home',venueLine:'Leaving Calder',tag:'Homeward',from:'Calder Park',dest:'Your shed',arrive:'foxGetHome()',arriveText:'Straight home',art:natsRoad(ride||{id:'mate'}),
    body:`<p class="tvStory">${foxTrip.clean?'Your own car feels very quiet.':'You run it again in your head. It goes better.'}</p>`})}

// ---------- The showcase ----------
function foxTitle(){let c=foxJob();return c&&foxLent(foxState(),c.carId).quiet?'Fox\'s test night':'Fox\'s showcase'}
function foxCar(c){let base=avRivalCar(c.carId),x=foxLent(foxState()||{cars:{}},c.carId),spec=x.spec||{},red=spec.red||base.red,car=makeOwned({...base,manualMax:base.manualMax.map(v=>Math.round(v*red/base.red)),...spec,name:foxName(c.carId)},'manual','Manual');car.uid='loan_fox';if(x.stages){Object.assign(car.upgradeStages,x.stages);calculateBuildEffects(car)}return car}
function foxOther(c){return foxLent(foxState(),c.carId).rival||SPONSOR.rivals[c.rival]}
function foxOtherCar(c){let id=foxOther(c)[1];return avRivalCar(id)||carById(id)}
function foxRival(c){let driver=foxOther(c)[0],base=foxOtherCar(c),car=makeOwned(base,base.manual===undefined||base.manual?'manual':'auto');return Object.assign(car,{uid:'fox_rival',entryId:c.id+'_rival',driver,visible:'factory standard',label:'quick regular'})}
// Stage, run, result. The run is used up and saved the moment the car leaves, so closing the game never gives it back.
function foxStage(){let c=sponsorSession();if(!c||c.runsLeft<=0)return;let ev=eventById(SPONSOR.venue);
  renderLoanSetup({car:foxCar(c),rival:foxRival(c),label:'Fox’s car',back:'sponsor',left:foxLeft,done:foxDone,night:{quiet:!!foxLent(foxState(),c.carId).quiet,eventId:ev.id,eventName:foxTitle().replace("'",'’'),eventDef:ev,weather:weatherForEvent(ev),roundNo:c.results.length+1,runsLeft:c.runsLeft}})}
function foxLeft(){let c=sponsorSession();if(!c||c.runsLeft<=0)return;c.runsLeft--;c.results.push({et:null,trap:null,clean:false});avSave()}
function foxPassed(x){return !!x&&x.clean===true}
function foxDone(r){let c=sponsorSession();if(!c)return render();let f=foxState(),p=r.player;if(!p)foxLeft();raceEarnsDayOff(c);
  let x=c.results[c.results.length-1],was=foxBest(f,c.carId),lent=foxLent(f,c.carId),target=lent.target,step=foxStep(f,c.carId),steps=foxSteps(f,c.carId).slice(),last=step?steps[step-1]:null;x.et=p?p.et:null;x.trap=p?p.trap:null;x.reaction=r.reaction;x.red=r.foul;x.won=r.win;x.clean=!!p&&!r.foul&&p.et<=target;
  if(lent.builds&&p&&!r.foul&&(!Number.isFinite(steps[step])||x.et<steps[step])){for(let i=0;i<step;i++)if(!Number.isFinite(steps[i]))steps[i]=null;steps[step]=x.et;f.cars[c.carId]={nights:0,best:null,...f.cars[c.carId],steps}}
  let quicker=x.clean&&(!was||x.et<was.et);if(quicker)f.cars[c.carId]={nights:0,...f.cars[c.carId],best:{et:x.et,trap:x.trap,day:state.day}};
  let tied=r.outcome.decidedBy==='deadHeat',report={...r.outcome,win:r.win,result:r.win?'WIN':tied?'DEAD HEAT':'LOSS',yourEt:x.et,oppEt:r.rival.et,opponent:r.rivalCar.name},slip=raceNightSlip(p,r.rival,r.win,report,`${r.car.name}: ${x.et===null?'no time':x.et.toFixed(2)+' seconds'}.`),line=!p?'stuck':r.foul?'red':!x.clean?'slow':was&&quicker?'quick':'clean';
  state.screen='sponsor';avSave();log(`Ran ${foxHis(c.carId)} at Calder: ${x.et===null?'no time':x.et.toFixed(2)+' s'}${r.foul?', red light':''}.`,'race',[`Runs left ${c.runsLeft}`]);
  let keys=`<button class="btn${x.clean||!c.runsLeft?'':' secondary'}" onclick="foxLeave()">Hand back the keys</button>`,again=c.runsLeft?`<button class="btn${x.clean?' secondary':''}" onclick="foxStage()">Go again</button>`:'';
  document.getElementById('screen').innerHTML=`<section class="card rnReport foxReport"><h2>${x.clean?lent.quiet?'It works':'The crowd loved it':'Not that one'}</h2>${slip}<p class="foxTarget">${foxResult(x,target)}</p>${lent.quiet&&x.et!==null&&Number.isFinite(last)?`<p class="foxTarget">Last build ${last.toFixed(2)} s. This one ${x.et.toFixed(2)} s.</p>`:''}${foxSays(x.clean&&lent.clean||FOX_SAYS[line])}<div class="btns rnNext">${x.clean?keys+again:again+keys}</div></section>`;
  setRaceFocus(true);revealScreen(true)}
function foxResult(x,target){return `Target ${target.toFixed(2)} s, no red light. `+(x.red?'Red light.':x.et===null?'No time.':x.clean?`Done with ${(target-x.et).toFixed(2)} to spare.`:`Missed it by ${Math.max(.01,x.et-target).toFixed(2)}.`)}
function foxHis(id){let n=foxName(id);return /^Fox/.test(n)?n:`Fox's ${n}`}
// Going home settles everything at once: the pay, the day and the keys.
function foxLeave(ask=true){let f=foxState(),c=sponsorSession();if(!c||liveRun&&!liveRun.finished)return;let clean=c.results.some(foxPassed);
  if(ask&&c.runsLeft&&!clean)return openSheet(yySheetHead('Hand back the keys?')+`<p>${c.runsLeft} run${c.runsLeft===1?'':'s'} left.</p><div class="adDo"><button class="btn secondary" onclick="closeCarSheet()">Stay</button><button class="btn" onclick="closeCarSheet();foxLeave(false)">Hand them back</button></div>`);
  let before=snapshot(),paid=clean&&!c.trust,name=foxHis(c.carId),lent=foxLent(f,c.carId);if(paid){state.money+=SPONSOR.pay[0];state.respect+=SPONSOR.pay[1]}if(clean){f.showcases++;f.cars[c.carId]={best:null,...f.cars[c.carId],nights:Math.min(999,foxNights(f,c.carId)+1)};f.access='in';f.slipped=false}foxTrip={clean};
  foxClose(f);state.screen='garage';logChange(clean?`${name[0].toUpperCase()+name.slice(1)} did its job at Calder.`:`Handed ${name} back at Calder.`,before,'event',paid?[`${lent.quiet?'Test night':'Showcase'} ${fmt(SPONSOR.pay[0])}`]:[]);advanceGameDays(1);processMarketDay();avSave();
  openSheet(yySheetHead('Keys back to Fox')+`<div class="foxKeys">${carArt(c.carId)}</div>${paid?`<p class="yyTitle">${fmt(SPONSOR.pay[0])} and ${SPONSOR.pay[1]} Respect</p>`:''}${foxSays(FOX_SAYS[clean?c.trust?'trusted':lent.quiet?'hush':'paid':c.results.length?'unpaid':'nothing'])}<div class="adDo adOne"><button class="btn" onclick="closeCarSheet();foxDriveHome()">Drive home</button></div>`)}

// ---------- The pages ----------
function sponsorCalendarRow(){let f=SPONSOR.enabled?foxState():null,c=f&&f.contract;if(!f||!(c||f.visits||f.access==='out'||f.warnedDay!==null))return '';
  let when=!c?f.access==='out'?'Not calling':f.warnedDay!==null?'On notice':'':c.state==='loan'?'You\'re there':c.state==='offered'?'He rang':foxWhen(),line=c?c.state==='accepted'?`Calder, by Day ${c.lastDay}`:esc(foxName(c.carId)):foxDriven(f).length?`${foxDriven(f).length} of his cars driven`:'By invitation';
  return `<button type="button" class="slimRow yyRow foxRow" onclick="show('sponsor')"><span class="slimHead"><b>${foxTitle()}</b><span class="slimPrice ${c?'price':'muted'}">${when}</span></span><span class="slimLine">${line}</span></button>`}
function foxHero(id,sub,tag=''){return `<div class="yyHero yyView foxHero"><div class="yySign"><div><h2>${foxTitle()}</h2><p>${sub}</p></div>${tag?`<span class="yyTag">${tag}</span>`:''}</div>${id?carArt(id):''}</div>`}
function foxList(rows){return `<ul class="yyList">${rows.map(([k,v])=>`<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul>`}
function sponsor(){let f=SPONSOR.enabled?foxState():null,c=f&&f.contract;if(!f||!(c||f.visits||f.access==='out'||f.warnedDay!==null)){state.screen='event';return event()}
  let calendar='<button class="btn secondary" onclick="show(\'event\')">Calendar</button>',best=foxBest(f,c?c.carId:''),last=foxDriven(f).pop()||SPONSOR.cars[0],tag=SPONSOR.trial?'Test drive':best?`${best.et.toFixed(2)} s`:'',page=(label,body)=>`<section class="yy foxPage" aria-label="${label}">${body}</section>`;
  let respect=Math.floor(Number(state.respect)||0),notice=f.warnedDay===null?'':foxSays(FOX_SAYS.notice)+foxList([['Respect',`${respect} of ${SPONSOR.notice}`],[`Under ${SPONSOR.lose} from Day ${f.warnedDay+SPONSOR.noticeDays}`,'He stops calling']]);
  if(!c){if(f.access!=='out')return page('Fox',foxHero(last.id,notice?'On notice':'By invitation',tag)+(notice||foxList(foxDriven(f).length?foxDriven(f).map(x=>[esc(foxName(x.id)),foxBest(f,x.id)?`${foxBest(f,x.id).et.toFixed(2)} s`:'–']):[['Showcases',0]]))+calendar);
    let clean=foxClean(f);return page('Fox',foxHero('','Not calling',tag)+foxSays(foxFinal(f)?FOX_SAYS.final:f.slipped?FOX_SAYS.slipped:FOX_SAYS.caught)+(foxFinal(f)?'':`${f.slipped?'':'<p>He might ring again, once.</p>'}${foxList([...(f.caughtDay===null||f.slipped&&clean>=SPONSOR.cleanDays?[]:[['Days without being caught betting',`${clean} of ${SPONSOR.cleanDays}`]]),['Respect',`${respect} of ${SPONSOR.respect}`]])}`)+calendar)}
  let name=esc(foxName(c.carId)),{target,says,part,quiet,clean:well}=foxLent(f,c.carId),other=foxOther(c),pay=c.trust?'Nothing. You owe him one':`${fmt(SPONSOR.pay[0])} and ${SPONSOR.pay[1]} Respect`;
  if(c.state==='loan'){let clean=c.results.some(foxPassed),left=c.runsLeft;
    return page('Fox\'s showcase at Calder',foxHero(c.carId,name,tag)+`<button type="button" class="yyBoardRow" onclick="foxStage()" ${left>0?'':'disabled'}><span class="yyMedal${clean?' gold':''}"></span><span class="yyWhat"><b>${left>0?'Take it to the line':'All done'}</b><span>v ${esc(other[0])}, ${esc(foxOtherCar(c).name)}</span></span><span class="yyBest"><b>${target.toFixed(2)} s</b><span>to beat</span></span><span class="yyPips" aria-label="${left} run${left===1?'':'s'} left">${Array.from({length:SPONSOR.runs},(_,i)=>`<i class="${i<left?'on':''}"></i>`).join('')}</span></button>${c.results.length?foxList(c.results.map((x,i)=>[`Run ${i+1}`,x.et===null?'No time':`${x.et.toFixed(2)} s${x.red?', red light':x.clean?', done':''}`])):''}${foxSays(clean?well||FOX_SAYS.clean:quiet?FOX_SAYS.alone:FOX_SAYS.ready)}<button class="btn${clean||!left?'':' secondary'}" onclick="foxLeave()">Hand back the keys</button>`)}
  let facts=foxList([part?['Fitted',esc(part)]:['The car',name],['The job',`One clean pass in ${target.toFixed(2)} s`],['Runs',SPONSOR.runs],['Pays',pay],['Last day',`Day ${c.lastDay}`]]);
  if(c.state==='offered')return page('Fox\'s offer',foxHero(c.carId,c.trust?'One more chance':part?name:'He rang',tag)+foxSays(c.trust?FOX_SAYS.trust:says)+facts+foxSays(FOX_SAYS.rule)+'<div class="adDo"><button class="btn secondary" onclick="foxAnswer(false)">Not this time</button><button class="btn" onclick="foxAnswer(true)">I\'ll drive it</button></div>');
  let busy=foxBusy();return page('Fox\'s showcase',foxHero(c.carId,(part?name+' · ':'')+(foxNight()?'Tonight':`Calder, ${foxWhen().toLowerCase()}`),tag)+facts+foxSays(FOX_SAYS.rule)+`<button class="btn" onclick="foxDrive()" ${busy?'disabled':''}>${busy||'Drive to Calder'}</button><button class="btn secondary" onclick="foxCancel()">Pull out</button>`)}
// On the Shed wall after the first showcase that came off: the last of his cars you have got to. Nothing of the one he is still building.
function foxPhoto(){let f=SPONSOR.enabled?foxState():null;let x=f&&SPONSOR.cars.filter(y=>foxNights(f,y.id)>=foxNeeds(y)).pop();if(!x)return '';return `<div class="yyPlaque foxPhoto" role="img" aria-label="Photo of Fox's car at Calder">${carThumb(x.id)}<span>Calder</span></div>`}

// ---------- Test drive: ?sponsor=try ----------
// On this device's copy for the tab only, as for ?avalon=try. Fox has always just rung, and Calder is always on. With &fox=notice you already drive for him and are about to be warned, at 350 Respect. &fox=porsche, jaguar or commodore goes straight to that car, and &fox=eights to the finished Commodore.
function sponsorTrialSetup(){let ask=new URLSearchParams(location.search).get('fox'),quiet=ask==='notice',skip={porsche:1,jaguar:2,commodore:3,eights:3}[ask]||0;if(!trialFirst(quiet?'sponsorNotice':skip?'sponsor_'+ask:'sponsor'))return;if(hasEventSession())state.lastEvent=null;state.pendingArrival=null;youYangsState().entered=false;state.guidance.onboardingDismissed=true;state.respect=Math.max(Number(state.respect)||0,SPONSOR.respect);state.money=Math.max(state.money,2000);let p=state.specialEventPrestige;if(p.sponsors)delete p.sponsors.fox;for(let n of state.notifications||[])if(n)n.dismissed=true;if(quiet){state.respect=350;state.skipStreak=0;p.sponsors={version:1,...p.sponsors,fox:{access:'in',visits:1,nextInviteDay:state.day+60}}}
  if(skip)p.sponsors={version:1,...p.sponsors,fox:{access:'in',visits:skip,showcases:skip,invites:skip,nextInviteDay:state.day,cars:Object.fromEntries(SPONSOR.cars.slice(0,skip).map(x=>[x.id,{nights:1,best:null}]).concat(ask==='eights'?[['av_walkinshaw',{nights:3,best:null}]]:[]))}}}
avTrialStart('sponsor',SPONSOR);
