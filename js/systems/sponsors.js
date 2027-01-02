// Fox's showcase: a well-known driver is asked to run one of his cars at Calder for the crowd. Classic script: loads after rematch.js and before the inline game script, and uses its helpers when called.
// enabled: the switch. With it off nothing is shown and nothing is written to a save; what players already have is kept.
// The car is only ever borrowed (raceLoan in the inline script). It is built from AVALON_CARS for each pass and never saved, so it can't reach the Shed.
// Days are game days, [least, most]. respect: to be invited, once Avalon has been earned. notice: under this, somebody driving for him gets one warning. lose: still under this, and noticeDays after the warning, he stops calling. target: seconds, for one clean pass. cleanDays: after being caught betting, before he may ring again.
const SPONSOR={enabled:false,trial:false,respect:400,notice:360,lose:320,noticeDays:14,car:'av_w1',venue:'calder_test',windowDays:14,runs:2,target:11.2,pay:[1500,2],firstDelay:[3,8],returnDelay:[30,45],cleanDays:28,
  rivals:[['Macca','m5'],['Deb','audirs4b7'],['Davo','hsvgtsr'],['Con','c63']]};
const FOX_SAYS={
  invite:'Calder wants a crowd. I have a car. You drive it, I get it back.',trust:'One run for nothing. Then we\'ll see.',rule:'One rule. No betting. Get caught and we\'re finished.',
  ready:'It\'s warm. Give them something to film.',clean:'That\'s what they came for.',quick:'Right. Who else saw that?',slow:'They\'ve seen quicker at the lights.',red:'The green one means go.',stuck:'It does move, you know.',
  paid:'They\'ll be talking about that one. So will I.',trusted:'Alright. We\'re good.',unpaid:'Not your night. Leave the keys.',nothing:'You came all this way to look at it?',
  caught:'You were carrying my name. We\'re done.',final:'That\'s twice. Don\'t wait for a call.',
  notice:'Your name\'s gone quiet. I need people who turn heads.',slipped:'I\'ve got someone else for now. Get out there and remind me.'};

// ---------- What is saved ----------
// state.specialEventPrestige.sponsors.fox, made when the player first qualifies.
// access: new, in (has taken a job, so the betting rule applies) or out. slipped: out because Respect fell, not for betting. warnedDay: when he said so, or null while Respect is fine. caught: times caught while representing him; the second is final. caughtDay: the last time, and it restarts while out.
// contract: {id, carId, state: offered, accepted or loan, lastDay, trust: unpaid, to earn the way back, seen, runsLeft, rival, results}, or null. Where the car is follows from state: it is with the player only on loan.
function foxState(){let p=state.specialEventPrestige,f=p&&p.sponsors&&p.sponsors.fox;if(!f||typeof f!=='object'||Array.isArray(f))return null;
  for(let [k,d] of [['invites',0],['visits',0],['showcases',0],['caught',0],['nextInviteDay',state.day]])if(!Number.isFinite(f[k]))f[k]=d;
  if(!['new','in','out'].includes(f.access))f.access='new';for(let k of ['caughtDay','warnedDay'])if(!Number.isFinite(f[k]))f[k]=null;if(!f.best||!Number.isFinite(f.best.et))f.best=null;
  let c=f.contract;if(c&&(typeof c!=='object'||!['offered','accepted','loan'].includes(c.state)||!Number.isFinite(c.lastDay)||!avRivalCar(c.carId)))f.contract=null;
  else if(c){if(!Number.isFinite(c.runsLeft))c.runsLeft=0;if(!Array.isArray(c.results))c.results=[];if(!SPONSOR.rivals[c.rival])c.rival=0}return f}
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
  if(!f){if(!ready||!SPONSOR.trial&&!avState())return;let p=state.specialEventPrestige;p.sponsors={version:1,...p.sponsors,fox:{access:'new',invites:0,visits:0,showcases:0,caught:0,caughtDay:null,warnedDay:null,nextInviteDay:state.day+(SPONSOR.trial?0:avRoll(SPONSOR.firstDelay)),best:null,contract:null}};if(!SPONSOR.trial)return;f=foxState()}
  if(c){if(c.state==='loan')return;if(state.day>c.lastDay)foxClose(f);else if(state.screen==='sponsor')foxSeen(c);return}
  if(!ready||state.day<f.nextInviteDay||foxFinal(f)||foxClean(f)<SPONSOR.cleanDays)return;
  f.invites++;let id='fox_showcase_'+f.invites;f.contract={id,carId:SPONSOR.car,state:'offered',lastDay:state.day+SPONSOR.windowDays,trust:f.access==='out',seen:false,runsLeft:SPONSOR.runs,rival:(f.invites-1)%SPONSOR.rivals.length,results:[]};
  state.notifications.push({id,type:'special',event:'sponsor',title:'FOX',message:'Calder wants a crowd. Are you free?',icon:'✉',createdDay:state.day,dismissed:false})}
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
  return tvJourneyHtml({id:'calder_test',profile:travelProfile('calder_test'),eyebrow:`Day ${state.day}`,title:'Fox\'s showcase',venueLine:'Calder Park Raceway · VIC',tag:'By invitation',dest:'Calder Park',arrive:'foxArrive()',back:'foxTurnBack()',art:natsRoad(ride||{id:'mate'}),
    body:`<p class="tvStory">${ride?'You keep both hands on the wheel. It\'s good practice.':'A mate drives. He asks three times whether he can have a go.'}</p>`})}
function foxDriveHome(){avSetOff('home_metro','foxBack',foxGetHome,kartRide())}
function foxGetHome(){avStopTrip();foxTrip=null;if(state.screen!=='foxBack')return;state.screen='garage';render()}
function foxBack(){if(!foxTrip){state.screen='garage';return garage()}let ride=kartRide();
  return tvJourneyHtml({id:'home_metro',profile:travelProfile('home_metro'),eyebrow:`Day ${state.day}`,title:'Home',venueLine:'Leaving Calder',tag:'Homeward',from:'Calder Park',dest:'Your shed',arrive:'foxGetHome()',arriveText:'Straight home',art:natsRoad(ride||{id:'mate'}),
    body:`<p class="tvStory">${foxTrip.clean?'Your own car feels very quiet.':'You run it again in your head. It goes better.'}</p>`})}

// ---------- The showcase ----------
function foxCar(c){let car=makeOwned(avRivalCar(c.carId),'manual','Manual');car.uid='loan_fox';return car}
function foxRival(c){let [driver,id]=SPONSOR.rivals[c.rival],base=carById(id),car=makeOwned(base,base.manual?'manual':'auto');return Object.assign(car,{uid:'fox_rival',entryId:c.id+'_rival',driver,visible:'factory standard',label:'quick regular'})}
// Stage, run, result. The run is used up and saved the moment the car leaves, so closing the game never gives it back.
function foxStage(){let c=sponsorSession();if(!c||c.runsLeft<=0)return;let ev=eventById(SPONSOR.venue);
  renderLoanSetup({car:foxCar(c),rival:foxRival(c),label:'Fox’s car',back:'sponsor',left:foxLeft,done:foxDone,night:{eventId:ev.id,eventName:'Fox’s showcase',eventDef:ev,weather:weatherForEvent(ev),roundNo:c.results.length+1,runsLeft:c.runsLeft}})}
function foxLeft(){let c=sponsorSession();if(!c||c.runsLeft<=0)return;c.runsLeft--;c.results.push({et:null,trap:null,clean:false});avSave()}
function foxPassed(x){return !!x&&x.clean===true}
function foxDone(r){let c=sponsorSession();if(!c)return render();let f=foxState(),p=r.player;if(!p)foxLeft();raceEarnsDayOff(c);
  let x=c.results[c.results.length-1],was=f.best;x.et=p?p.et:null;x.trap=p?p.trap:null;x.reaction=r.reaction;x.red=r.foul;x.won=r.win;x.clean=!!p&&!r.foul&&p.et<=SPONSOR.target;
  if(x.clean&&(!f.best||x.et<f.best.et))f.best={et:x.et,trap:x.trap,day:state.day,carId:c.carId};
  let tied=r.outcome.decidedBy==='deadHeat',report={...r.outcome,win:r.win,result:r.win?'WIN':tied?'DEAD HEAT':'LOSS',yourEt:x.et,oppEt:r.rival.et,opponent:r.rivalCar.name},slip=raceNightSlip(p,r.rival,r.win,report,`${r.car.name}: ${x.et===null?'no time':x.et.toFixed(2)+' seconds'}.`),line=!p?'stuck':r.foul?'red':!x.clean?'slow':was&&f.best!==was?'quick':'clean';
  state.screen='sponsor';avSave();log(`Ran Fox's ${r.car.name} at Calder: ${x.et===null?'no time':x.et.toFixed(2)+' s'}${r.foul?', red light':''}.`,'race',[`Runs left ${c.runsLeft}`]);
  let keys=`<button class="btn${x.clean||!c.runsLeft?'':' secondary'}" onclick="foxLeave()">Hand back the keys</button>`,again=c.runsLeft?`<button class="btn${x.clean?' secondary':''}" onclick="foxStage()">Go again</button>`:'';
  document.getElementById('screen').innerHTML=`<section class="card rnReport foxReport"><h2>${x.clean?'The crowd loved it':'Not that one'}</h2>${slip}<p class="foxTarget">${foxTarget()} ${foxResult(x)}</p>${foxSays(FOX_SAYS[line])}<div class="btns rnNext">${x.clean?keys+again:again+keys}</div></section>`;
  setRaceFocus(true);revealScreen(true)}
function foxTarget(){return `Target ${SPONSOR.target.toFixed(2)} s, no red light.`}
function foxResult(x){return x.red?'Red light.':x.et===null?'No time.':x.clean?`Done with ${(SPONSOR.target-x.et).toFixed(2)} to spare.`:`Missed it by ${Math.max(.01,x.et-SPONSOR.target).toFixed(2)}.`}
// Going home settles everything at once: the pay, the day and the keys.
function foxLeave(ask=true){let f=foxState(),c=sponsorSession();if(!c||liveRun&&!liveRun.finished)return;let clean=c.results.some(foxPassed);
  if(ask&&c.runsLeft&&!clean)return openSheet(yySheetHead('Hand back the keys?')+`<p>${c.runsLeft} run${c.runsLeft===1?'':'s'} left.</p><div class="adDo"><button class="btn secondary" onclick="closeCarSheet()">Stay</button><button class="btn" onclick="closeCarSheet();foxLeave(false)">Hand them back</button></div>`);
  let before=snapshot(),paid=clean&&!c.trust,name=avRivalCar(c.carId).name;if(paid){state.money+=SPONSOR.pay[0];state.respect+=SPONSOR.pay[1]}if(clean){f.showcases++;f.access='in';f.slipped=false}foxTrip={clean};
  foxClose(f);state.screen='garage';logChange(clean?`Fox's ${name} did its job at Calder.`:`Handed Fox's ${name} back at Calder.`,before,'event',paid?[`Showcase ${fmt(SPONSOR.pay[0])}`]:[]);advanceGameDays(1);processMarketDay();avSave();
  openSheet(yySheetHead('Keys back to Fox')+`<div class="foxKeys">${carArt(c.carId)}</div>${paid?`<p class="yyTitle">${fmt(SPONSOR.pay[0])} and ${SPONSOR.pay[1]} Respect</p>`:''}${foxSays(FOX_SAYS[clean?c.trust?'trusted':'paid':c.results.length?'unpaid':'nothing'])}<div class="adDo adOne"><button class="btn" onclick="closeCarSheet();foxDriveHome()">Drive home</button></div>`)}

// ---------- The pages ----------
function sponsorCalendarRow(){let f=SPONSOR.enabled?foxState():null,c=f&&f.contract;if(!f||!(c||f.visits||f.access==='out'||f.warnedDay!==null))return '';
  let when=!c?f.access==='out'?'Not calling':f.warnedDay!==null?'On notice':'':c.state==='loan'?'You\'re there':c.state==='offered'?'He rang':foxWhen(),line=c?c.state==='accepted'?`Calder, by Day ${c.lastDay}`:'One of his cars, one night':f.best?`Best ${f.best.et.toFixed(2)} s`:'By invitation';
  return `<button type="button" class="slimRow yyRow foxRow" onclick="show('sponsor')"><span class="slimHead"><b>Fox's showcase</b><span class="slimPrice ${c?'price':'muted'}">${when}</span></span><span class="slimLine">${line}</span></button>`}
function foxHero(id,sub,tag=''){return `<div class="yyHero yyView foxHero"><div class="yySign"><div><h2>Fox's showcase</h2><p>${sub}</p></div>${tag?`<span class="yyTag">${tag}</span>`:''}</div>${id?carArt(id):''}</div>`}
function foxList(rows){return `<ul class="yyList">${rows.map(([k,v])=>`<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul>`}
function sponsor(){let f=SPONSOR.enabled?foxState():null,c=f&&f.contract;if(!f||!(c||f.visits||f.access==='out'||f.warnedDay!==null)){state.screen='event';return event()}
  let calendar='<button class="btn secondary" onclick="show(\'event\')">Calendar</button>',tag=SPONSOR.trial?'Test drive':f.best?`${f.best.et.toFixed(2)} s`:'',page=(label,body)=>`<section class="yy foxPage" aria-label="${label}">${body}</section>`;
  let respect=Math.floor(Number(state.respect)||0),notice=f.warnedDay===null?'':foxSays(FOX_SAYS.notice)+foxList([['Respect',`${respect} of ${SPONSOR.notice}`],[`Under ${SPONSOR.lose} from Day ${f.warnedDay+SPONSOR.noticeDays}`,'He stops calling']]);
  if(!c){if(f.access!=='out')return page('Fox',foxHero(SPONSOR.car,notice?'On notice':'By invitation',tag)+(notice||foxList([['Showcases',f.showcases],['Best',f.best?`${f.best.et.toFixed(2)} s`:'–']]))+calendar);
    let clean=foxClean(f);return page('Fox',foxHero('','Not calling',tag)+foxSays(foxFinal(f)?FOX_SAYS.final:f.slipped?FOX_SAYS.slipped:FOX_SAYS.caught)+(foxFinal(f)?'':`${f.slipped?'':'<p>He might ring again, once.</p>'}${foxList([...(f.caughtDay===null||f.slipped&&clean>=SPONSOR.cleanDays?[]:[['Days without being caught betting',`${clean} of ${SPONSOR.cleanDays}`]]),['Respect',`${respect} of ${SPONSOR.respect}`]])}`)+calendar)}
  let car=avRivalCar(c.carId),pay=c.trust?'Nothing. You owe him one':`${fmt(SPONSOR.pay[0])} and ${SPONSOR.pay[1]} Respect`;
  if(c.state==='loan'){let clean=c.results.some(foxPassed),left=c.runsLeft;
    return page('Fox\'s showcase at Calder',foxHero(c.carId,esc(car.name),tag)+`<button type="button" class="yyBoardRow" onclick="foxStage()" ${left>0?'':'disabled'}><span class="yyMedal${clean?' gold':''}"></span><span class="yyWhat"><b>${left>0?'Take it to the line':'All done'}</b><span>v ${esc(SPONSOR.rivals[c.rival][0])}, ${esc(carById(SPONSOR.rivals[c.rival][1]).name)}</span></span><span class="yyBest"><b>${SPONSOR.target.toFixed(2)} s</b><span>to beat</span></span><span class="yyPips" aria-label="${left} run${left===1?'':'s'} left">${Array.from({length:SPONSOR.runs},(_,i)=>`<i class="${i<left?'on':''}"></i>`).join('')}</span></button>${c.results.length?foxList(c.results.map((x,i)=>[`Run ${i+1}`,x.et===null?'No time':`${x.et.toFixed(2)} s${x.red?', red light':x.clean?', done':''}`])):''}${foxSays(clean?FOX_SAYS.clean:FOX_SAYS.ready)}<button class="btn${clean||!left?'':' secondary'}" onclick="foxLeave()">Hand back the keys</button>`)}
  let facts=foxList([['The car',esc(car.name)],['The job',`One clean pass in ${SPONSOR.target.toFixed(2)} s`],['Runs',SPONSOR.runs],['Pays',pay],['Last day',`Day ${c.lastDay}`]]);
  if(c.state==='offered')return page('Fox\'s offer',foxHero(c.carId,c.trust?'One more chance':'He rang',tag)+foxSays(c.trust?FOX_SAYS.trust:FOX_SAYS.invite)+facts+foxSays(FOX_SAYS.rule)+'<div class="adDo"><button class="btn secondary" onclick="foxAnswer(false)">Not this time</button><button class="btn" onclick="foxAnswer(true)">I\'ll drive it</button></div>');
  let busy=foxBusy();return page('Fox\'s showcase',foxHero(c.carId,foxNight()?'Tonight':`Calder, ${foxWhen().toLowerCase()}`,tag)+facts+foxSays(FOX_SAYS.rule)+`<button class="btn" onclick="foxDrive()" ${busy?'disabled':''}>${busy||'Drive to Calder'}</button><button class="btn secondary" onclick="foxCancel()">Pull out</button>`)}
// On the Shed wall after the first showcase that came off.
function foxPhoto(){let f=SPONSOR.enabled?foxState():null;if(!f||!f.showcases)return '';return `<div class="yyPlaque foxPhoto" role="img" aria-label="Photo of Fox's car at Calder">${carThumb(f.best?f.best.carId:SPONSOR.car)}<span>Calder</span></div>`}

// ---------- Test drive: ?sponsor=try ----------
// On this device's copy for the tab only, as for ?avalon=try. Fox has always just rung, and Calder is always on. With &fox=notice you already drive for him and are about to be warned, at 350 Respect.
function sponsorTrialSetup(){let quiet=new URLSearchParams(location.search).get('fox')==='notice';if(!trialFirst(quiet?'sponsorNotice':'sponsor'))return;if(hasEventSession())state.lastEvent=null;state.pendingArrival=null;youYangsState().entered=false;state.guidance.onboardingDismissed=true;state.respect=Math.max(Number(state.respect)||0,SPONSOR.respect);state.money=Math.max(state.money,2000);let p=state.specialEventPrestige;if(p.sponsors)delete p.sponsors.fox;for(let n of state.notifications||[])if(n)n.dismissed=true;if(quiet){state.respect=350;state.skipStreak=0;p.sponsors={version:1,...p.sponsors,fox:{access:'in',visits:1,nextInviteDay:state.day+60}}}}
avTrialStart('sponsor',SPONSOR);
