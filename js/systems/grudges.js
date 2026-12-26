// Grudge races: call out another online driver and race their real car at your next race night. Classic script: loads after paddock.js, before the inline game script.
// The other driver doesn't need to be online: their car is copied when they're called out and driven like any other opponent. The
// call-out, result and score live online (qmb-paddock). On this device, results wait in GRUDGE_OUTBOX until they've been sent.
// perDay is enforced online (CALL_OUTS_A_DAY in qmb-paddock); here it only decides what the buttons say.
const GRUDGES={respectWin:1,respectLoss:.1,perDay:3};
const GRUDGE_OUTBOX='qmb_grudge_outbox';
const GRUDGE_LINES={too_easy:'Too easy.',faster_car:'Bring a faster car.',good_race:'Good race.',next_time:'Next time.',my_clutch:'My clutch slipped.'};
const GRUDGE_SAY={won:['too_easy','faster_car','good_race'],lost:['next_time','my_clutch','good_race'],tied:['good_race','next_time']};
let grudgeBoard={drivers:[],open:[],results:[]},grudgeSlip=null,grudgeBusy=false;
function grudgeTakeBoard(d){let list=x=>Array.isArray(x)?x.filter(Boolean):[];grudgeBoard={drivers:list(d.drivers),open:list(d.open),results:list(d.results)}}
function grudgeDriver(id){return grudgeBoard.drivers.find(d=>d.id===id)||null}
function callOutsLeft(){return Math.max(0,GRUDGES.perDay-grudgeBoard.drivers.filter(d=>d.called_today).length)}
function grudgeScore(d,name=d&&d.driver){return d&&(d.you||d.them)?`You ${d.you}, ${name} ${d.them}`:''}

// Another player's car is rebuilt from the game's own data. Only their parts, faults and tune are taken from the copy, each checked first.
function grudgeCar(copy){let base=copy&&carById(copy.id);if(!base)return null;
  let trans=copy.trans==='auto'&&base.auto||!base.manual?'auto':'manual',c=makeOwned(base,trans),num=(v,lo,hi,d)=>Number.isFinite(Number(v))&&v!==null&&v!==''?Math.max(lo,Math.min(hi,Number(v))):d;normaliseBuild(c);
  for(const [path,p] of Object.entries(UPGRADE_PATHS))c.upgradeStages[path]=Math.floor(num((copy.upgradeStages||{})[path],0,p.stages.length-1,0));
  for(const [k,stock,spread] of [['basePower',base.power,.2],['baseWeight',base.weight,.2],['baseGrip',base.baseGrip,.2],['basePeak',base.peak||5500,.2]])c[k]=num(copy[k],stock*(1-spread),stock*(1+spread),stock);
  c.baseReliability=num(copy.baseReliability,25,100,base.reliability||88);c.issueNames=(Array.isArray(copy.issueNames)?copy.issueNames:[]).filter(n=>ISSUES.some(i=>i.name===n));
  for(const [path,p] of Object.entries(UPGRADE_PATHS))for(let i=1;i<=c.upgradeStages[path];i++){let part=partFor(p.stages[i],c);if(part)c.mods.push(part.name)}
  c.tuneVariance=num(copy.tuneVariance,-.1,.1,0);c.dynoQuality=num(copy.dynoQuality,0,1.18,0);c.tuneFresh=copy.tuneFresh===true;c.tuneSignature=c.tuneFresh&&copy.tuneSignature===buildSignature(c)?copy.tuneSignature:'';
  calculateBuildEffects(c);return c}

// ---- Race night: everyone you've called out is waiting, at the top of the list ----
function grudgeSettled(id){return grudgeOutbox().some(x=>x.id===id)}
function grudgeOpen(){return grudgeBoard.open.filter(g=>g.id&&!grudgeSettled(g.id))}
function bringGrudges(e){if(!socialData||!e||e.kind!=='race')return;let here=[];
  for(const g of grudgeOpen()){let c=grudgeCar(g.car),index=e.opponents.length-2-here.length;if(!c||index<0)continue;
    Object.assign(c,{driver:g.driver,grudge:{id:g.id,rivalId:g.rival_id},eventIndex:index,entryId:'grudge_'+g.id,label:'grudge race',visible:visibleClues(c)});e.opponents[index]=c;here.push(index)}
  if(here.length){e.raceSlots=[...here,...e.raceSlots.filter(i=>!here.includes(i))];e.grudgeHello={index:here[0],seen:false}}}
function openGrudgeHello(){let e=state.lastEvent,h=e&&e.grudgeHello,o=h&&e.opponents[h.index];if(!h||h.seen||!o||!o.grudge||panelOpen())return;h.seen=true;
  openSheet(grudgeSheet(`${esc(o.driver)} is here`,o.id,[['Car',o.name],['Power',Math.round(o.power)+' hp'],['Score',grudgeScore(grudgeDriver(o.grudge.rivalId))]],'',`<button class="btn secondary" onclick="closeCarSheet()">Later</button><button class="btn" onclick="closeCarSheet();chooseRoundOpponent(${h.index})">Race ${esc(o.driver)}</button>`))}
function grudgeRewards(win){return {cash:0,respect:win?GRUDGES.respectWin:GRUDGES.respectLoss,details:['Grudge race: no prize money'],cashMult:0,respectMult:1}}
// Called once a grudge race has a result. One race settles it, so the rival leaves tonight's list.
function grudgeFinish(rival,report){let g=rival&&rival.grudge,e=state.lastEvent;grudgeSlip=null;if(!g||grudgeSettled(g.id))return;
  let result=report.result==='WIN'?'won':report.result==='DEAD HEAT'?'tied':'lost',margin=Number.isFinite(report.margin)&&!report.foul&&report.yourEt?Math.abs(report.margin):null,d=grudgeDriver(g.rivalId);
  if(e)e.raceSlots=(e.raceSlots||[]).filter(i=>e.opponents[i]!==rival&&!(e.opponents[i].grudge&&e.opponents[i].grudge.id===g.id));
  if(d&&result!=='tied')d[result==='won'?'you':'them']++;
  localStorage.setItem(GRUDGE_OUTBOX,JSON.stringify([...grudgeOutbox(),{id:g.id,result,et:report.yourEt||null,rivalEt:report.oppEt,margin,eventId:e?e.eventId:null}].slice(-20)));
  grudgeSlip={id:g.id,driver:rival.driver,result,score:grudgeScore(d),said:null};grudgeSend()}
function grudgeOutbox(){try{let a=JSON.parse(localStorage.getItem(GRUDGE_OUTBOX));return Array.isArray(a)?a.filter(x=>x&&x.id):[]}catch{return []}}
let grudgeSending=null;
// Results are sent in order and kept until the server has them. Sending the same one twice changes nothing there.
function grudgeSend(){return grudgeSending||(grudgeSending=(async()=>{await null;try{for(let x;(x=grudgeOutbox().find(y=>!y.sent));){await callPaddock({action:'grudgeResult',...x});localStorage.setItem(GRUDGE_OUTBOX,JSON.stringify(grudgeOutbox().map(y=>y.id===x.id?{...y,sent:true}:y)))}return true}catch{return false}finally{grudgeSending=null}})())}
function grudgePanel(){let s=grudgeSlip;if(!s)return '';let head=s.result==='won'?`You got ${esc(s.driver)}`:s.result==='tied'?'Nothing in it':`${esc(s.driver)} got you`;
  return `<div class="grudgeSlip" id="grudgeSlip" role="status"><b>${head}</b>${s.score?`<span class="muted"> · ${esc(s.score)}</span>`:''}${s.said?`<p>You said: “${GRUDGE_LINES[s.said]}”</p>`:`<div class="grudgeLines">${GRUDGE_SAY[s.result].map(k=>`<button type="button" class="btn secondary" onclick="grudgeSayLine('${k}')">${GRUDGE_LINES[k]}</button>`).join('')}</div>`}</div>`}
async function grudgeSayLine(line){let s=grudgeSlip;if(!s||s.said||!GRUDGE_LINES[line])return;s.said=line;let box=document.getElementById('grudgeSlip');if(box)box.outerHTML=grudgePanel();
  if(await grudgeSend())try{await callPaddock({action:'grudgeLine',id:s.id,line})}catch{}}

// ---- Calling someone out ----
function grudgeSheet(title,carId,rows,quote,buttons,one=false){return `<div class="settingsHead"><h2 id="carSheetTitle">${title}</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div>${carById(carId)?`<div class="adPhoto">${carArt(carId)}</div>`:''}${quote?`<p class="helloSays">“${esc(quote)}”</p>`:''}<dl class="carSpecs">${rows.filter(r=>r[1]).map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><div class="adDo${one?' adOne':''}">${buttons}</div>`}
function grudgeRows(d){let car=carById(d.car_id);return [['Car',car?car.name:''],['Power',d.power?Math.round(d.power)+' hp':''],['Best time',d.best_et?Number(d.best_et).toFixed(2)+' s':''],['Score',grudgeScore(d)]]}
function openCallOut(id,error=''){let d=grudgeDriver(id);if(!d)return;let waiting=grudgeOpen().some(g=>g.rival_id===id),shut=waiting||d.called_today||!callOutsLeft();
  openSheet(grudgeSheet(waiting?`${esc(d.driver)} is on`:`Call out ${esc(d.driver)}?`,d.car_id,grudgeRows(d),'',shut?`<button class="btn" onclick="closeCarSheet()">${waiting?'See them at your next race night':d.called_today?'Once a day. Try tomorrow.':'Three call-outs a day. Try tomorrow.'}</button>`:`<button class="btn secondary" onclick="closeCarSheet()">Not now</button><button class="btn" onclick="grudgeCallOut('${d.id}')" ${grudgeBusy?'disabled':''}>Call them out</button>`,shut)+(error?`<p class="small warning" role="alert">${esc(error)}</p>`:''))}
async function grudgeCallOut(id){if(grudgeBusy||!grudgeDriver(id))return;grudgeBusy=true;openCallOut(id);let error='';await grudgeSend();try{grudgeTakeBoard(await callPaddock({action:'callOut',rivalId:id}))}catch(err){error=err&&err.message||'The paddock is not answering.'}grudgeBusy=false;
  let sheet=document.getElementById('carSheet');if(state.screen==='home'&&!raceFocus)render();if(sheet&&sheet.open)openCallOut(id,error)}
function openGrudgeList(){openSheet(`<div class="settingsHead"><h2 id="carSheetTitle">Call someone out</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div><p class="muted small">${callOutsLeft()?`${callOutsLeft()} left today`:'Three call-outs a day. More tomorrow.'}</p><div class="grudgeList">${grudgeBoard.drivers.map(d=>{let car=carById(d.car_id);return `<button type="button" class="tpAd" onclick="openCallOut('${d.id}')">${car?carThumb(car.id):''}<span class="tpAdText"><b>${esc(d.driver)}</b><span class="tpAdLine"><span>${car?esc(car.name):''}</span><span>${d.best_et?Number(d.best_et).toFixed(2):''}</span></span></span></button>`}).join('')}</div>`)}
// A leaderboard row has no driver ID, so it is matched by name, and by last sync when two drivers share one.
function grudgeFromProfile(row){let same=row?grudgeBoard.drivers.filter(d=>d.driver===row.display_name):[];return same.length===1?same[0]:same.find(d=>new Date(d.updated_at).getTime()===new Date(row.updated_at).getTime())||null}
function grudgeProfileButton(row){let d=socialData&&grudgeFromProfile(row);return d?`<button class="btn" onclick="closeDriverProfile();openCallOut('${d.id}')">Call them out</button>`:''}

// ---- Hearing about it ----
function grudgeHeadline(r){let by=Number.isFinite(r.margin)&&r.margin!==null?` by ${Number(r.margin).toFixed(2)}`:'';return r.result==='lost'?`${r.driver} beat you${by}`:r.result==='won'?`${r.driver} came for you and lost${by}`:`${r.driver} came for you. Dead heat`}
function grudgeMessage(){let r=socialData&&grudgeBoard.results.find(x=>x.id&&x.driver);return r?{type:'paddock',grudge:r.id,title:grudgeHeadline(r),message:r.result==='lost'?'Rerun?':GRUDGE_LINES[r.line]||'See how it went.',icon:'🏁'}:null}
function grudgeRead(id){let r=grudgeBoard.results.find(x=>x.id===id);grudgeBoard.results=grudgeBoard.results.filter(x=>x.id!==id);callPaddock({action:'grudgeSeen',id}).catch(()=>{});return r}
function openGrudgeResult(id){let r=grudgeRead(id);updateGuidanceNotification();if(!r)return;let d=grudgeDriver(r.driver_id),can=d&&!d.called_today&&callOutsLeft()>0&&!grudgeOpen().some(g=>g.rival_id===d.id),car=carById(r.car_id);
  openSheet(grudgeSheet(esc(grudgeHeadline(r)),r.car_id,[['They raced',car?`your ${car.name}`:''],['Score',grudgeScore(d)]],GRUDGE_LINES[r.line]||'',can?`<button class="btn secondary" onclick="closeCarSheet()">Leave it</button><button class="btn" onclick="grudgeCallOut('${d.id}')">${r.result==='lost'?'Rerun':'Race them back'}</button>`:'<button class="btn" onclick="closeCarSheet()">Close</button>',!can))}
