// Big failures: only ever from a fault you raced on after being warned. The tow home, fixing it, and working the part off at the wreckers. Classic script: loads after wear.js, before buying.js.
// Settled by the car's ID and its number of races, so there are no random draws and reloading changes nothing.
// Optional saved fields: car.risk {part: passes since the warning began}, car.broken {part, day, got}, car.mechanic.big and workshopJob.big (the part), broke on a race report and the event, and state.wreckers {owed, item, shifts}.
// cost: the mechanic, on a $12,000 car (repairScale does the rest). causes: the faults that lead to it, and how likely each makes it. cures: what the new part puts right. shop and fit: days.
const BREAKS={
  gearbox:{name:'Gearbox',cost:3600,shop:3,fit:4,causes:{'Tired clutch':1,'Old auto fluid':1},cures:['Tired clutch','Old auto fluid'],warn:'It\'s slipping in third.',gone:'The gearbox let go.'},
  engine:{name:'Engine',cost:6000,shop:4,fit:6,causes:{'Rough idle':1,'Poor service history':.3},cures:['Rough idle','Poor service history'],warn:'There\'s a knock under load.',gone:'The engine let go.'},
  diff:{name:'Diff',cost:1800,shop:2,fit:3,causes:{'Whining diff':1},cures:['Whining diff'],warn:'The diff is howling.',gone:'The diff let go.'}
};
// chance: of it going on any one pass, more for a hard launch (stress) and, for the engine, each second on the limiter. from and to: how far down the strip, always past the 1/8 mile.
const BREAK_ODDS={chance:.04,stress:.8,limiter:.06,from:.5,to:.7,usedShare:.45,tow:{SA:250,NSW:350,QLD:500}};
const WRECKERS={name:'Nev\'s Wreckers',off:300,cash:40,jobs:['You cleaned up out back. There\'s still a lot of out back.','You pulled a diff out of a Falcon. It didn\'t want to go.','You got a dead Camry running. Nev sold it by lunch.','You put the toilet paper on the little spools.','You sorted wheel nuts by size. All of them.','You drained forty batteries and one very full bin.','You found a gearbox under a gearbox.','You answered the phone. Nobody wanted anything they could describe.','You moved the Magnas to where the Commodores were.','You fed the dog. The dog approves of you.']};

// ---------- On the strip ----------
function breakCause(c,part){let b=BREAKS[part],faults=carFaults(c);return Object.keys(b.causes).filter(n=>faults.includes(n)).sort((x,y)=>b.causes[y]-b.causes[x])[0]||null}
function breakChance(c,part,run){let cause=breakCause(c,part);if(!cause||!((c.risk||{})[part]>0))return 0;return BREAK_ODDS.chance*BREAKS[part].causes[cause]*(1+BREAK_ODDS.stress*Math.max(0,Number(run.stress)||0))+(part==='engine'?BREAK_ODDS.limiter*Math.max(0,Number(run.limiter)||0):0)}
function breakPart(c,run){return Object.keys(BREAKS).find(p=>hashRoll(`${c.uid}|${p}|${c.raceCount||0}`)<breakChance(c,p,run))||null}
// Called every frame until the car reaches its point on the strip, then settled once for this pass.
function breakCheck(run,progress,elapsed){if(run.breakDone||run.loan||!state.car)return;let c=state.car,at=BREAK_ODDS.from+(BREAK_ODDS.to-BREAK_ODDS.from)*hashRoll(`${c.uid}|where|${c.raceCount||0}`),road=roadForRun(progress);if(road<at)return;run.breakDone=true;if(progress>=1)return;
  let part=breakPart(c,{stress:run.playerBase.stress,limiter:run.limiterTime});if(!part)return;let speed=speedForRun(run.playerBase.trap,runCurve(run,elapsed));
  run.broke=part;run.brokeAt=elapsed;run.brokeRoad=road;run.brokeSpeed=speed;run.brokeRpm=runRpm(run,elapsed);run.brokeEt=elapsed+402*(1-road)/(speed/3.6*.45);run.brokeTrap=Math.round(speed*.3);run.note=`Bang. ${BREAKS[part].gone}`;playSfx('error');if(part==='engine')stopEngineAudio()}
function brokeSpeedAt(run,elapsed){return Math.max(run.brokeTrap,run.brokeSpeed*Math.exp(-(elapsed-run.brokeAt)*.16))}
// Rolls towards the line without ever being shown crossing it; the slip has the time.
function brokeProgress(run,elapsed){let t=(elapsed-run.brokeAt)/Math.max(.1,run.brokeEt-run.brokeAt),road=run.brokeRoad+(1-run.brokeRoad)*(1-Math.pow(1-Math.min(.9,t),1.6));return Math.pow(Math.min(.98,road),1/RUN_CURVE)}
// After a pass it survived: a part at risk is one pass closer, and the report has said so. The first pass after a fault only warns.
function riskPass(c){let risk={},warned=null;for(const p of Object.keys(BREAKS)){let cause=breakCause(c,p);if(!cause)continue;risk[p]=((c.risk||{})[p]||0)+1;if(!warned)warned={part:p,cause}}if(warned)c.risk=risk;else delete c.risk;return warned}
function breakReport(report){if(!report)return '';let b=BREAKS[report.broke],w=report.risk&&BREAKS[report.risk.part],e=state.lastEvent,tow=b?towCost(e):0;
  if(b)return `<p class="wearNote" role="status"><b>${b.gone}</b> That's your racing done tonight.${tow?` The tow home is ${fmt(tow)}.`:' A tow truck will take you home.'}</p>`;
  return w?`<p class="wearNote" role="status"><b>${w.warn}</b> ${esc(report.risk.cause)}: fix it before it goes.</p>`:''}
function breakCar(c,part,e){c.broken={part,day:state.day};delete c.risk;if(e){e.runsLeft=0;e.broke=c.uid}}
// Free in Victoria. Never more than you have. Not needed if a buyer is taking the car.
function towCost(e){return e&&e.eventDef&&BREAK_ODDS.tow[e.eventDef.region]||0}
function towHome(e){if(!e||!e.broke||e.dayAdvanced||state.pendingSale&&state.pendingSale.vehicleId===e.broke)return;let c=findOwnedCar(e.broke),cost=Math.min(towCost(e),Math.max(0,state.money));if(!c||!cost)return;let before=snapshot();state.money-=cost;logChange(`Towed ${c.name} home.`,before,'money',[`Tow ${fmt(cost)}`])}

// ---------- Fixing it ----------
function bigCost(part,carId){return Math.round(BREAKS[part].cost*repairScale(carId)/50)*50}
function usedCost(part,carId){return Math.round(BREAKS[part].cost*repairScale(carId)*BREAK_ODDS.usedShare/50)*50}
function brokenNote(c){let b=c.broken&&BREAKS[c.broken.part];return !b?'':c.broken.got?`Used ${b.name.toLowerCase()}: ready to fit`:`${b.name} gone`}
function fixBig(c,part){let b=BREAKS[part];if(!b||!c.broken)return false;delete c.broken;delete c.risk;for(const n of b.cures){cureFault(c,n);if(c.wear)delete c.wear[n]}return true}
function bigToMechanic(uid){let c=findOwnedCar(uid);if(!c||!c.broken||c.broken.got||repairsShut()||carListingBlocked(c))return false;let part=c.broken.part,b=BREAKS[part],cost=bigCost(part,c.id);if(state.money<cost)return false;
  let before=snapshot(),ready=state.day+b.shop;state.money-=cost;c.mechanic={faults:[],big:part,ready};c.unavailableUntilDay=ready;logChange(`Sent ${c.name} to the mechanic.`,before,'money',[`Replace the ${b.name.toLowerCase()}`,`Back Day ${ready}`]);driveAnother(c);closeCarSheet();shedBay=c.uid;render();return true}
function wreckersOwed(){return Math.max(0,Number(state.wreckers&&state.wreckers.owed)||0)}
// trust: take it now and work it off. One part at a time.
function takeUsed(uid,trust=false){let c=findOwnedCar(uid);if(!c||!c.broken||c.broken.got||repairsShut()||carListingBlocked(c))return false;let part=c.broken.part,b=BREAKS[part],item=`Used ${b.name.toLowerCase()}`,cost=usedCost(part,c.id);if(trust?wreckersOwed()>0:state.money<cost)return false;
  c.broken.got=true;if(trust){state.wreckers={owed:cost,item,shifts:0};log(`${item} for ${c.name}, on trust from ${WRECKERS.name}.`,'event',[`Owing ${fmt(cost)}`])}else{let before=snapshot();state.money-=cost;logChange(`${item} for ${c.name} from ${WRECKERS.name}.`,before,'money')}
  render();openRepairs(uid);return true}
function fitUsed(uid){let c=findOwnedCar(uid);if(!c||!c.broken||!c.broken.got||carListingBlocked(c))return false;let part=c.broken.part,b=BREAKS[part];if(fitBlock(b))return false;
  c.inWorkshop=true;c.unavailableUntilDay=state.day+b.fit;state.workshopJob={vehicleId:c.uid,big:part,upgradeName:`${b.name} swap`,startDay:state.day,completeDay:state.day+b.fit,cost:0};log(`Started the ${b.name.toLowerCase()} swap on ${c.name}.`,'event',[`Done Day ${state.workshopJob.completeDay}`]);driveAnother(c);closeCarSheet();shedBay=c.uid;render();return true}
function shifts(n){return `${n} shift${n===1?'':'s'}`}
function bigRepairHtml(c){if(!c.broken)return '';let part=c.broken.part,b=BREAKS[part],shut=repairsShut(),full=bigCost(part,c.id),used=usedCost(part,c.id),owed=wreckersOwed(),block=fitBlock(b),btn=(call,off,text,sub,cls='')=>`<button class="btn${cls}" onclick="${call}" ${off?'disabled':''}>${text}<span>${sub}</span></button>`;
  return `<div class="repairJob repairBig"><div class="slimHead"><b>${b.gone}</b></div>${c.broken.got?btn(`fitUsed('${c.uid}')`,!!block,block||`Fit the used ${b.name.toLowerCase()}`,`Off the road ${days(b.fit)}`):`<div class="repairPick">${btn(`takeUsed('${c.uid}')`,shut||state.money<used,`Used ${fmt(used)}`,`Fit it yourself, ${days(b.fit)}`,' secondary')}${btn(`bigToMechanic('${c.uid}')`,shut||state.money<full,`Mechanic ${fmt(full)}`,`Away ${days(b.shop)}`)}</div>${owed?'':btn(`takeUsed('${c.uid}',true)`,shut,'Take the used one, work it off',`${shifts(Math.ceil(used/WRECKERS.off))} at ${esc(WRECKERS.name)}`,' secondary')}`}${owed?`<p class="muted">You owe ${esc(WRECKERS.name)} ${fmt(owed)}.</p><button class="btn secondary" onclick="closeCarSheet();show('work')">Work it off</button>`:''}</div>`}

// ---------- Working it off ----------
function wreckersShut(){return awayNow()||!!state.pendingArrival||youYangsState().entered}
function wreckersCard(){let w=state.wreckers,owed=wreckersOwed();if(!owed)return '';let left=Math.ceil(owed/WRECKERS.off),pay=Math.min(owed,Math.floor(Math.max(0,state.money))),shut=wreckersShut();
  return `<section class="card workCard"><div class="row"><div><p class="small warning">${esc(w.item||'Used part')}, on trust</p><h2>${esc(WRECKERS.name)}</h2></div><span class="pill">Owing: <b>${fmt(owed)}</b></span></div><p class="muted">${w.shifts?esc(wreckersJob(w.shifts)):'Nev has a broom with your name on it.'}</p><p>Each shift takes a day, knocks off <b>${fmt(WRECKERS.off)}</b> and pays <b>${fmt(WRECKERS.cash)}</b>. ${shifts(left)} to go.</p>${shut?'<p class="warning">Finish travelling or the current event first.</p>':''}<div class="btns"><button class="btn" onclick="workWreckers()" ${shut?'disabled':''}>Work a shift</button><button class="btn secondary" onclick="payWreckers()" ${pay>0?'':'disabled'}>Pay ${fmt(pay)}</button></div></section>`}
function wreckersJob(n){let start=Math.floor(hashRoll(`nev|${state.wreckers&&state.wreckers.item||''}`)*WRECKERS.jobs.length);return WRECKERS.jobs[(start+n)%WRECKERS.jobs.length]}
function wreckersSquare(){delete state.wreckers;openSheet(`<div class="settingsHead"><h2 id="carSheetTitle">${esc(WRECKERS.name)}</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div><p class="helloSays">“We're square. Don't be a stranger. Actually, do.”</p><div class="adDo adOne"><button class="btn" onclick="closeCarSheet()">Cheers, Nev</button></div>`)}
// A day's work, not a skipped day, so it costs no days off.
function workWreckers(){normaliseState();let owed=wreckersOwed();if(!owed||wreckersShut())return false;let before=snapshot(),w=state.wreckers;w.shifts=(w.shifts||0)+1;w.owed=Math.max(0,owed-WRECKERS.off);state.money+=WRECKERS.cash;let done=!w.owed,job=wreckersJob(w.shifts);advanceGameDays(1);logChange(`A shift at ${WRECKERS.name}. ${job}`,before,'money',[`Paid ${fmt(WRECKERS.cash)}`,done?'All square':`Owing ${fmt(w.owed)}`]);processMarketDay();state.screen='work';render();if(done){wreckersSquare();render()}return true}
function payWreckers(){let owed=wreckersOwed(),pay=Math.min(owed,Math.floor(Math.max(0,state.money)));if(!pay)return false;let before=snapshot();state.money-=pay;state.wreckers.owed=owed-pay;logChange(`Paid ${WRECKERS.name} ${fmt(pay)}.`,before,'money',[state.wreckers.owed?`Owing ${fmt(state.wreckers.owed)}`:'All square']);if(!state.wreckers.owed)wreckersSquare();render();return true}
