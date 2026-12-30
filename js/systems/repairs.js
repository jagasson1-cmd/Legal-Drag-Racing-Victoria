// Repairs: what each fault costs on this car, fixing it yourself or paying a mechanic, and buyers who notice. Classic script: loads after rare-finds.js, before buying.js.
// parts: days to arrive. fit: days in your own workshop (0: today's slot). shop: days away at the mechanic, who doesn't use your workshop. says: what a buyer says.
// Optional saved fields: car.parts {fault: day it arrives}, car.mechanic {faults, ready}, workshopJob.repair, and offer.wants and offer.lift. The names in ISSUES are saved with cars, so never rename one.
const REPAIR_COSTS={diy:.6,midPrice:12000,least:.7,most:4,offerLift:1.2,noticed:.65};
const REPAIRS={
  'Worn tyres':{job:'New tyres',parts:1,fit:0,shop:1,says:['Put new tyres on it first.','Those tyres are bald, mate.']},
  'Tired clutch':{job:'New clutch',parts:2,fit:1,shop:2,says:['Not with that tired clutch.','I can smell the clutch from here.']},
  'Poor service history':{job:'Full service',parts:1,fit:1,shop:1,says:['No books? That costs you.','When was it last serviced? Be honest.']},
  'Rough idle':{job:'Engine tune-up',parts:1,fit:0,shop:1,says:["It idles like it's cold. It isn't.",'Is it meant to shake like that?']},
  'Old auto fluid':{job:'Fluid and filter',parts:1,fit:0,shop:1,says:["That gearbox fluid's black.",'It thinks about every shift.']},
  'Minor body damage':{job:'Panel and paint',parts:2,fit:2,shop:3,says:["Someone's been at that guard with a hammer.",'Two shades of paint. Nice.']},
  'Cheap previous mods':{job:'Strip out the old mods',parts:1,fit:1,shop:2,says:["Who wired this? Actually, don't tell me.",'Lose the cheap bits and call me.']},
  'Whining diff':{job:'Diff bearings',parts:2,fit:1,shop:2,says:['Is that noise the diff?','I heard it coming before I saw it.']}
};
// The mechanic's price, and what the fault takes off the car. Parts for an M5 are not parts for an Excel.
function repairScale(carId){let car=carById(carId);return Math.max(REPAIR_COSTS.least,Math.min(REPAIR_COSTS.most,Math.sqrt((car?car.price:REPAIR_COSTS.midPrice)/REPAIR_COSTS.midPrice)))}
function faultCost(name,carId){let i=ISSUES.find(x=>x.name===name);return i?Math.round(i.discount*repairScale(carId)/50)*50:0}
function faultsCost(names,carId){return names.reduce((s,n)=>s+faultCost(n,carId),0)}
function diyCost(name,carId){return Math.round(faultCost(name,carId)*REPAIR_COSTS.diy/10)*10}
// Undoes exactly what makeOwned did when the car was bought with the fault.
function cureFault(c,name){let i=ISSUES.find(x=>x.name===name);if(!(c.issueNames||[]).includes(name))return false;c.issueNames=c.issueNames.filter(n=>n!==name);if(c.parts)delete c.parts[name];
  if(i&&i.effect.grip)c.baseGrip=Math.round((c.baseGrip-i.effect.grip)*1e4)/1e4;if(i&&i.effect.power)c.basePower/=1+i.effect.power;if(i&&i.effect.reliability)c.baseReliability=Math.min(100,c.baseReliability-i.effect.reliability);
  calculateBuildEffects(c);for(const o of state.marketOffers||[])if(!o.closed&&o.vehicleId===c.uid&&o.wants===name){o.amount+=o.lift;o.message='You fixed it. Fair enough.';delete o.wants;delete o.lift}return true}
function repairsShut(){return workshopBlockedByEvent()||!!state.pendingArrival}
function fitBlock(r){return repairsShut()?'At an event':state.workshopJob?'Workshop busy':r.fit===0&&workshopUsedToday()?'Workshop used today':''}
function days(n){return `${n} day${n===1?'':'s'}`}

// ---------- Yourself: order the parts, keep driving, then fit them ----------
function orderParts(uid,name){let c=findOwnedCar(uid),r=REPAIRS[name];if(!c||!r||repairsShut()||carListingBlocked(c)||!carFaults(c).includes(name)||(c.parts||{})[name])return false;let cost=diyCost(name,c.id);if(state.money<cost)return false;
  let before=snapshot();state.money-=cost;c.parts={...(c.parts||{}),[name]:state.day+r.parts};logChange(`Ordered parts for ${c.name}: ${r.job.toLowerCase()}.`,before,'money',[`Arrives Day ${c.parts[name]}`]);render();openRepairs(uid);return true}
function fitRepair(uid,name){let c=findOwnedCar(uid),r=REPAIRS[name],due=c&&(c.parts||{})[name];if(!r||!due||due>state.day||fitBlock(r)||carListingBlocked(c)||!carFaults(c).includes(name))return false;
  if(r.fit===0){state.workshopDayUsed=state.day;cureFault(c,name);milestoneCue('upgradeInstalled');log(`${r.job} fitted to ${c.name}.`,'money',['Used your workshop for today'])}
  else{c.inWorkshop=true;c.unavailableUntilDay=state.day+r.fit;state.workshopJob={vehicleId:c.uid,repair:name,upgradeName:r.job,startDay:state.day,completeDay:state.day+r.fit,cost:0};log(`Started work on ${c.name}: ${r.job.toLowerCase()}.`,'event',[`Done Day ${state.workshopJob.completeDay}`]);driveAnother(c)}
  closeCarSheet();shedBay=c.uid;render();return true}
// ---------- The mechanic: takes the car, one job or all of them ----------
function shopDays(names){return Math.max(...names.map(n=>REPAIRS[n].shop))}
function sendToMechanic(uid,names){let c=findOwnedCar(uid);if(!c||repairsShut()||carListingBlocked(c))return false;names=(names||carFaults(c)).filter(n=>REPAIRS[n]&&carFaults(c).includes(n)&&!(c.parts||{})[n]);let cost=faultsCost(names,c.id);if(!names.length||state.money<cost)return false;
  let before=snapshot(),ready=state.day+shopDays(names);state.money-=cost;c.mechanic={faults:names,ready};c.unavailableUntilDay=ready;logChange(`Sent ${c.name} to the mechanic.`,before,'money',[names.map(n=>REPAIRS[n].job).join(', '),`Back Day ${ready}`]);driveAnother(c);closeCarSheet();shedBay=c.uid;render();return true}
function collectFromMechanic(){for(const c of state.owned||[]){let m=c.mechanic;if(!m||state.day<m.ready)continue;delete c.mechanic;c.unavailableUntilDay=null;for(const n of m.faults||[])cureFault(c,n);if(m.big)fixBig(c,m.big);if(m.swap)fitSwap(c);milestoneCue('upgradeInstalled');log(`${c.name} is back from the ${m.swap?'tuner':'mechanic'}.`,'money',[...(m.big?[`New ${BREAKS[m.big].name.toLowerCase()}`]:[]),...(m.faults||[]).map(n=>REPAIRS[n]?REPAIRS[n].job:n)])}}
// As when a car goes in for an upgrade: carry on in another one, if there is one.
function driveAnother(c){if(state.activeCarId!==c.uid)return;let ready=state.owned.filter(x=>x.uid!==c.uid&&!x.broken&&!carListingBlocked(x)),next=ready.find(x=>!x.listedForSale)||ready[0];if(next){state.activeCarId=next.uid;state.car=next}}

// ---------- In the Shed ----------
function faultNote(c,name){let due=(c.parts||{})[name],r=REPAIRS[name];return !r||!due?name:due>state.day?`${r.job}: parts Day ${due}`:`${r.job}: ready to fit`}
function repairsHtml(c){let cured=c.broken?BREAKS[c.broken.part].cures:[],faults=carFaults(c).filter(n=>REPAIRS[n]&&!cured.includes(n)),parts=c.parts||{},open=faults.filter(n=>!parts[n]),shut=repairsShut(),all=faultsCost(open,c.id);
  let buy=(cost,text,when,call,cls)=>`<button class="btn${cls}" onclick="${call}" ${shut||state.money<cost?'disabled':''}>${text} ${fmt(cost)}<span>${when}</span></button>`;
  let row=n=>{let r=REPAIRS[n],i=Object.keys(REPAIRS).indexOf(n),due=parts[n],block=fitBlock(r);return `<div class="repairJob"><div class="slimHead"><b>${esc(n)}</b><span class="muted">${r.job}</span></div>${due?due>state.day?`<p class="muted">Parts arrive Day ${due}</p>`:`<button class="btn" onclick="fitRepair('${c.uid}',repairName(${i}))" ${block?'disabled':''}>${block||`Fit it now`}<span>${r.fit?`Off the road ${days(r.fit)}`:'Done today'}</span></button>`:`<div class="repairPick">${buy(diyCost(n,c.id),'Yourself',`${days(r.parts)} for parts, ${r.fit?days(r.fit)+' to fit':'same-day fit'}`,`orderParts('${c.uid}',repairName(${i}))`,' secondary')}${buy(faultCost(n,c.id),'Mechanic',`Away ${days(r.shop)}`,`sendToMechanic('${c.uid}',[repairName(${i})])`,' secondary')}</div>`}</div>`};
  return `<div class="settingsHead"><h2 id="carSheetTitle">Repairs</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div><p class="adLine"><span class="muted">${esc(c.name)}</span><b class="price">${fmt(state.money)}</b></p>${shut?'<p class="warning">Wait until you\'re home.</p>':''}${bigRepairHtml(c)}${faults.map(row).join('')||(c.broken?'':'<p class="muted">Nothing to fix.</p>')}${open.length>1?`<div class="repairAll">${buy(all,'Mechanic fixes the lot',`Away ${days(shopDays(open))}`,`sendToMechanic('${c.uid}')`,'')}</div>`:''}`}
function repairName(i){return Object.keys(REPAIRS)[i]}
function openRepairs(uid){let c=findOwnedCar(uid);if(c&&!carListingBlocked(c))openSheet(repairsHtml(c))}
function repairButton(c){return !c.broken&&carFaults(c).some(n=>REPAIRS[n])&&!carListingBlocked(c)?`<button class="btn secondary" onclick="openRepairs('${c.uid}')">Repair</button>`:''}

// ---------- Buyers ----------
// Two in three ordinary buyers point at a fault, and pay more once it's fixed. Settled by the offer's ID.
function buyerNotices(o,c){if(c.broken){if(!o.story)o.message='As it sits. I\'ll bring a trailer.';return o}let faults=carFaults(c).filter(n=>REPAIRS[n]);if(!faults.length||o.story||hashRoll(o.id+'|notice')>=REPAIR_COSTS.noticed)return o;let name=faults[Math.floor(hashRoll(o.id+'|fault')*faults.length)],says=REPAIRS[name].says;
  o.wants=name;o.lift=Math.max(50,Math.round(faultCost(name,c.id)*REPAIR_COSTS.offerLift/50)*50);o.message=says[Math.floor(hashRoll(o.id+'|says')*says.length)];return o}
function offerWants(o){let r=REPAIRS[o.wants];return r?`<p class="offerWants">${r.job}: pays ${fmt(o.amount+o.lift)}</p>`:''}
