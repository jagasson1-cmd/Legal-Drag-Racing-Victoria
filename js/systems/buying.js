// Buying a car: faults the seller kept quiet about, the $150 inspection report, and making an offer. Classic script: loads after repairs.js, before the inline game script.
// Everything here is settled by the ad's own ID, so no random draws are used and reloading gives the same car, the same faults and the same answers.
// Optional fields on an ad: offers (made so far), counter (the seller's price), agreed, firm (won't bargain).
const BUYING={hidden:.2,giveMin:.01,giveMax:.07,reportExtra:.02,lowest:.75,insult:.05,tries:2,steps:[.03,.06,.1]};
function adRoll(l,what){return hashRoll(`${l.id}|${what}`)}
function adSay(l,what,lines){return lines[Math.floor(adRoll(l,what)*lines.length)]}
// One fault the ad left out, on about one ordinary ad in five. Owners of rare finds have nothing to hide, or no idea what they have.
function hiddenFault(l){if(l.rare!==undefined||adRoll(l,'hidden')>=BUYING.hidden)return null;listingTrans(l);
  let pool=ISSUES.filter(i=>!i.trackOnly&&!l.issues.some(x=>x.name===i.name)&&!(i.manualOnly&&l.trans!=='manual')&&!(i.autoOnly&&l.trans!=='auto'));return pool[Math.floor(adRoll(l,'fault')*pool.length)]||null}
function adFaults(l){let h=hiddenFault(l);return h?[...l.issues,h]:l.issues}
// The ad as makeOwned should see it: with every fault the car really has.
function adAsBought(l){return {...l,issues:adFaults(l)}}

// ---------- The report ----------
const REPORT_ROWS=[
  ['Tyres',{'Worn tyres':'Worn out. Budget for a set.'},'Plenty of tread'],
  ['Gearbox',{'Tired clutch':'Clutch is slipping.','Old auto fluid':'Fluid is burnt. Lazy shifts.','Whining diff':'Diff whines under load.'},'Shifts as it should'],
  ['Engine',{'Rough idle':'Rough idle. Down a little on power.'},'Healthy'],
  ['History',{'Poor service history':'Hardly any service records.'},'Books up to date'],
  ['Body',{'Minor body damage':'Repaired, not very well.'},'Straight'],
  ['Mods',{'Cheap previous mods':'Cheap parts, badly fitted.'},'All standard']
];
// What the car is worth as it stands: its usual price, less the going rate for each fault.
function fairPrice(l){let car=carById(l.carId);return Math.max(900,Math.round((car.price-faultsCost(adFaults(l).map(i=>i.name),car.id))/50)*50)}
let adTab='report';
function reportHtml(l){let faults=adFaults(l).map(i=>i.name),hidden=hiddenFault(l),find=l.rare!==undefined&&rareFind(l.carId);
  let rows=REPORT_ROWS.map(([part,bad,good])=>{let hit=faults.find(n=>bad[n]);return `<div${hit?' class="adFault"':''}><dt>${part}</dt><dd>${hit?bad[hit]:good}${hit&&hidden&&hit===hidden.name?' <small>Not in the ad</small>':''}</dd></div>`});
  return `<dl class="carSpecs adReport">${find?`<div><dt>Identity</dt><dd>${l.sly?`Not what the ad says. It's a genuine ${esc(carById(l.carId).name)}.`:'Genuine'}</dd></div>`:''}${rows.join('')}<div class="adFair"><dt>Worth</dt><dd>${fmt(fairPrice(l))}</dd></div></dl>`}
function adTabsHtml(l){return l.inspected?`<div class="tpTabs adTabs">${[['report','Report'],['specs','Specs']].map(([id,label])=>`<button type="button" onclick="showAdTab('${id}','${l.id}')" aria-pressed="${adTab===id}">${label}</button>`).join('')}</div>`:''}
function showAdTab(tab,id){adTab=tab;openAd(id)}

// ---------- Offers ----------
// The least the seller will take. A report is worth a little more off, and the price of any fault it turned up. Never so low that a quick resale would pay.
function sellerFloor(l){let car=l.sly?carById(rareFind(l.carId).base):carById(l.carId),h=l.inspected?hiddenFault(l):null,give=BUYING.giveMin+(BUYING.giveMax-BUYING.giveMin)*adRoll(l,'give')+(l.inspected?BUYING.reportExtra:0);
  return Math.max(l.price*(1-give)-(h?faultCost(h.name,car.id):0),(car.price-faultsCost(l.issues.map(i=>i.name),car.id)-(h?faultCost(h.name,car.id):0))*BUYING.lowest)}
function dreamAd(l){let f=l.rare!==undefined&&rareFind(l.carId);return !!(f&&f.dream)}
function canOffer(l){return !l.agreed&&!l.firm&&!dreamAd(l)&&(l.offers||0)<BUYING.tries}
function offerSteps(l){let h=l.inspected?hiddenFault(l):null,top=l.counter||l.price,to=x=>Math.round(x/50)*50;return [...new Set(BUYING.steps.map(s=>to(l.price*(1-s)-(h?faultCost(h.name,l.carId):0))))].filter(x=>x>0&&x<top)}
// Take it, meet in the middle, or dig in. An offer far below the seller's least ends the bargaining, but the car stays for sale.
function makeOffer(id,amount){let l=state.listings.find(x=>x.id===id);if(!l||!canOffer(l)||!offerSteps(l).includes(amount))return null;
  let floor=sellerFloor(l),answer;l.offers=(l.offers||0)+1;
  if(amount>=floor){agreePrice(l,amount);answer='agreed'}
  else if(amount<floor-l.price*BUYING.insult){l.firm=true;delete l.counter;answer='firm'}
  else{let meet=Math.ceil((floor+(l.price-floor)*.35)/50)*50;if(meet>=(l.counter||l.price)){if(!l.counter)l.firm=true;answer=l.counter?'counter':'firm'}else{l.counter=meet;answer='counter'}}
  openOffer(id);return answer}
function agreePrice(l,amount){l.asked=l.price;l.price=amount;l.agreed=true;delete l.counter;render()}
function takeCounter(id){let l=state.listings.find(x=>x.id===id);if(!l||!l.counter||l.agreed)return;agreePrice(l,l.counter);openOffer(id)}
function offerSays(l){if(l.agreed)return adSay(l,'done',['Done. Bring cash.',"Go on, then. It's yours.",'You drive a hard bargain. Deal.']);
  if(l.counter)return adSay(l,'meet',[`Can't do that. ${fmt(l.counter)} and it's yours.`,`Meet me at ${fmt(l.counter)}.`,`I'd need ${fmt(l.counter)}.`]);
  if(l.firm)return adSay(l,'firm',[`You're dreaming. ${fmt(l.price)}, take it or leave it.`,`Not a chance. It's ${fmt(l.price)}.`,`I know what I've got. ${fmt(l.price)}.`]);return ''}
function offerHtml(l){let car=adCar(l),says=offerSays(l),h=l.inspected?hiddenFault(l):null,steps=canOffer(l)?offerSteps(l):[],btn=(label,price,call,cls='')=>`<button class="btn${cls}" onclick="${call}">${label} <span>${fmt(price)}</span></button>`;
  return `<div class="settingsHead"><h2 id="carSheetTitle">${esc(car.name)}</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div><p class="adLine"><span class="muted">${l.agreed?'Agreed':'Asking'}</span><b class="${l.price>state.money?'expensive':'price'}">${l.agreed?`<s>${fmt(l.asked)}</s> `:''}${fmt(l.price)}</b></p><div class="adPhoto">${carArt(car.id)}</div>${says?`<p class="helloSays" role="status">“${esc(says)}”</p>`:h?`<p class="helloSays offerFault">You found: ${esc(h.name.toLowerCase())}.</p>`:''}
  ${l.counter&&!l.agreed?`<div class="offerPick">${btn('Shake on',l.counter,`takeCounter('${l.id}')`)}</div>`:''}${steps.length?`<div class="offerPick">${steps.map(x=>btn('Offer',x,`makeOffer('${l.id}',${x})`,' secondary')).join('')}</div>`:''}<div class="adDo${l.agreed?'':' adOne'}"><button class="btn secondary" onclick="openAd('${l.id}')">Back to the ad</button>${l.agreed?buyButton(l):''}</div>`}
function openOffer(id){let l=state.listings.find(x=>x.id===id);if(l)openSheet(offerHtml(l))}
function offerButton(l){return canOffer(l)||l.counter?`<button class="btn secondary" onclick="openOffer('${l.id}')">${l.counter?'Seller says '+fmt(l.counter):'Make an offer'}</button>`:''}
function buyButton(l){let full=state.owned.length>=state.garageCapacity,short=l.price-state.money;return `<button class="btn" onclick="buyAd('${l.id}')" ${full||short>0?'disabled':''}>${full?'Garage full':short>0?`${fmt(short)} short`:`Buy ${fmt(l.price)}`}</button>`}
function adButtons(l){let parts=[l.inspected?'':`<button class="btn secondary" onclick="inspectAd('${l.id}')" ${state.money<150?'disabled':''}>Inspect $150</button>`,offerButton(l)].filter(Boolean);
  return `${parts.length?`<div class="adDo adTwo${parts.length===1?' adOne':''}">${parts.join('')}</div>`:''}<div class="adDo adOne">${buyButton(l)}</div>`}
// The drive home, when nobody checked.
function surpriseSheet(l,fault){let row=REPORT_ROWS.find(r=>r[1][fault.name]);openSheet(`<div class="settingsHead"><h2 id="carSheetTitle">The drive home</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div><div class="adPhoto">${carArt(l.carId)}</div><p class="helloSays">${esc(row[1][fault.name])}</p><p class="muted">The ad didn't mention that.</p><div class="adDo adOne"><button class="btn" onclick="closeCarSheet()">Too late now</button></div>`)}
