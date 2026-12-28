'use strict';
// Buying a car: hidden faults, the inspection report and offers. Settled by the ad's ID, so nothing changes on a reload and no random draws are used.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const make = () => { const g = makeGameContext({ seed: 5 }); g.evaluate(`render=()=>{};alert=()=>{};globalThis.sheet='';openSheet=h=>{sheet=h};closeCarSheet=()=>{};openAd=id=>{let l=state.listings.find(x=>x.id===id);if(l)sheet=adHtml(l)};state=freshState();state.money=1e7;state.garageCapacity=9;
  globalThis.put=(id,more={})=>{let car=carById(more.carId||'commodorev6');state.listings=[{id,carId:car.id,trans:'manual',issues:[],price:car.price,inspected:false,...more}];return state.listings[0]};
  globalThis.find=(test,more)=>{for(let i=0;i<4000;i++){let l=put('ad'+i,more);if(test(l))return l.id}throw new Error('none')}`); return g; };
const json = (g, e) => JSON.parse(g.evaluate(`JSON.stringify(${e})`));
const g = make();

{ // About one ordinary ad in five hides a fault: never one the ad already lists, never the wrong gearbox's, never on a rare find.
  const r = json(g, `(()=>{let n=0,h=0,names={};for(let d=1;d<=150;d++)for(const l of rotateClassifieds(d)){let f=hiddenFault(l);if(l.rare!==undefined){if(f)throw new Error('rare');continue}n++;if(f){h++;names[f.name]=1;if(l.issues.some(i=>i.name===f.name)||f.manualOnly&&l.trans!=='manual'||f.autoOnly&&l.trans!=='auto')throw new Error(f.name)}}return [h/n,Object.keys(names).length]})()`);
  assert.ok(r[0] > .15 && r[0] < .25, `${r[0]}`); assert.equal(r[1], json(g, 'ISSUES.filter(i=>!i.trackOnly).length'));
  // Every fault has a line in the report.
  for (const n of json(g, 'ISSUES.map(i=>i.name)')) assert.equal(g.evaluate(`REPORT_ROWS.filter(r=>r[1]['${n}']).length`), 1, n);
}
{ // Buying blind: the car has the fault, and the drive home says so. The ad had said nothing.
  const h = make(), id = h.evaluate(`find(l=>{let f=hiddenFault(l);return f&&f.name==='Tired clutch'})`);
  assert.doesNotMatch(h.evaluate('adHtml(state.listings[0])+listingCard(state.listings[0])'), /clutch/i);
  h.evaluate(`buyCar('${id}')`); assert.deepEqual(json(h, 'state.car.issueNames'), ['Tired clutch']); h.evaluate('homeArrive()'); assert.match(h.evaluate('sheet'), /Clutch is slipping[\s\S]*didn't mention/);
  // Inspected first: the report says it, the ad left it out, and there is no surprise. A sound car has none either way.
  h.evaluate(`find(l=>l.id==='${id}');sheet='';inspectAd('${id}')`); assert.match(h.evaluate('sheet'), /Clutch is slipping\. <small>Not in the ad/); h.evaluate(`sheet='';buyCar('${id}');homeArrive()`); assert.equal(h.evaluate('sheet'), ''); assert.deepEqual(json(h, 'state.car.issueNames'), ['Tired clutch']);
  const sound = h.evaluate('find(l=>!hiddenFault(l))'); h.evaluate(`buyCar('${sound}');homeArrive()`); assert.equal(h.evaluate('sheet'), ''); assert.deepEqual(json(h, 'state.car.issueNames'), []);
}
{ // The report: six parts, a value that counts every fault, the specs a tap away, and an unaware seller's car named.
  const h = make(), id = h.evaluate(`find(l=>{let f=hiddenFault(l);return f&&f.name==='Rough idle'},{issues:[ISSUES[0]]})`), price = h.evaluate('state.listings[0].price');
  h.evaluate(`inspectAd('${id}')`); const s = h.evaluate('sheet');
  assert.match(s, /Worn out/); assert.doesNotMatch(s, /Worn out[^<]*<small>/); assert.match(s, /Rough idle\. Down a little on power\. <small>/); assert.match(s, /Straight/); assert.match(s, new RegExp(`Worth</dt><dd>\\$${(Math.round((price - h.evaluate(`faultsCost(['Worn tyres','Rough idle'],'commodorev6')`)) / 50) * 50).toLocaleString('en-AU')}<`)); assert.doesNotMatch(s, /<dt>Torque/);
  h.evaluate(`showAdTab('specs','${id}')`); assert.match(h.evaluate('sheet'), /<dt>Torque/); assert.doesNotMatch(h.evaluate('sheet'), /undefined|NaN/);
  h.evaluate(`put('r',{carId:'mr2sw20t',rare:9,sly:true,price:13500});adTab='report';inspectAd('r')`); assert.match(h.evaluate('sheet'), /genuine Toyota MR2 Turbo[\s\S]*\$22,000/);
}
{ // Offers. Over many ads a small one mostly works, a cheeky one mostly ends it, and a report always helps.
  const t = json(g, `(()=>{let t={};for(let i=0;i<3000;i++)for(const ins of [0,1])for(const k of [0,1,2]){let l=put('o'+i,{inspected:!!ins,price:20000,carId:'monaro'}),a=makeOffer(l.id,offerSteps(l)[k]);t[ins+'_'+k+'_'+a]=(t[ins+'_'+k+'_'+a]||0)+1;if(l.agreed&&!(l.price<l.asked))throw new Error('dearer');if(l.counter&&!(l.counter<l.price&&l.counter>=sellerFloor(l)))throw new Error('counter')}return t})()`), share = k => (t[k] || 0) / 3000;
  assert.ok(share('0_0_agreed') > .5 && share('0_1_agreed') < .3 && share('0_2_agreed') === 0); assert.ok(share('0_2_firm') > .4);
  for (const k of [0, 1]) assert.ok(share(`1_${k}_agreed`) > share(`0_${k}_agreed`)); assert.ok(share('1_2_firm') < share('0_2_firm'));
}
{ // The same offer always gets the same answer, a price that wasn't offered gets none, and no draws are used.
  const h = make(); h.evaluate(`globalThis.draws=0;let r=Math.random;Math.random=()=>{draws++;return r()}`);
  const run = `(()=>{let l=put('same',{price:20000,carId:'monaro'});return [makeOffer('same',offerSteps(l)[1]),l.price,l.counter]})()`; assert.deepEqual(json(h, run), json(h, run)); assert.equal(h.evaluate('draws'), 0);
  h.evaluate(`put('x')`); for (const v of [1, 0, -5000, 1e9, 'NaN']) assert.equal(h.evaluate(`makeOffer('x',${v})`), null);
}
{ // Counter: shake on it, or try once more. Two tries at most. Agreed prices are what is paid.
  const h = make(), id = h.evaluate(`find(l=>{let c={...l};state.listings=[c];let a=makeOffer(c.id,offerSteps(c)[1]);state.listings=[l];return a==='counter'},{price:20000,carId:'monaro'})`);
  h.evaluate(`makeOffer('${id}',offerSteps(state.listings[0])[1])`); const c = h.evaluate('state.listings[0].counter'); assert.match(h.evaluate('sheet'), /takeCounter/); assert.match(h.evaluate('adHtml(state.listings[0])'), /Seller says/);
  h.evaluate(`takeCounter('${id}')`); assert.match(h.evaluate('sheet'), /Agreed[\s\S]*buyAd/); const before = h.evaluate('state.money'); h.evaluate(`buyCar('${id}')`); assert.equal(h.evaluate('state.money'), before - c);
  const n = json(h, `(()=>{let most=0;for(let i=0;i<500;i++){let l=put('t'+i,{price:20000,carId:'monaro'}),k=0;while(canOffer(l)&&k<9){k++;makeOffer(l.id,offerSteps(l)[0])}most=Math.max(most,k)}return most})()`); assert.equal(n, 2);
  // Dug in: still for sale at the asking price, with no more offers.
  const f = h.evaluate(`find(l=>{let c={...l};state.listings=[c];let a=makeOffer(c.id,offerSteps(c)[2]);state.listings=[l];return a==='firm'},{price:20000,carId:'monaro'})`); h.evaluate(`makeOffer('${f}',offerSteps(state.listings[0])[2])`);
  assert.equal(h.evaluate('state.listings[0].price'), 20000); assert.doesNotMatch(h.evaluate('adHtml(state.listings[0])'), /openOffer/); assert.match(h.evaluate('adHtml(state.listings[0])'), /Buy \$20,000/);
}
{ // A fault the report found comes off the offers. Dream finds don't bargain.
  const h = make(); h.evaluate(`find(l=>{let f=hiddenFault(l);return f&&f.name==='Tired clutch'},{price:20000,carId:'monaro'})`); const blind = json(h, 'offerSteps(state.listings[0])'); h.evaluate('state.listings[0].inspected=true'); assert.deepEqual(json(h, 'offerSteps(state.listings[0])'), blind.map(x => x - h.evaluate(`faultCost('Tired clutch','monaro')`)));
  h.evaluate(`put('d',{carId:'toranaa9x',rare:9,sly:false})`); assert.doesNotMatch(h.evaluate('adHtml(state.listings[0])'), /openOffer/); assert.equal(h.evaluate(`makeOffer('d',300000)`), null);
}
{ // Bargaining never makes a same-day resale pay. The wholesaler gives 72% at the very most.
  const bad = json(g, `(()=>{let bad=[];for(const c of CARS)if(!c.rare)for(let i=0;i<60;i++){let trans=c.manual?'manual':'auto',l=put('z'+i,{carId:c.id,trans,inspected:true});for(let k=0;k<2&&canOffer(l)&&offerSteps(l).length;k++)makeOffer(l.id,offerSteps(l).at(-1));if(l.counter)takeCounter(l.id);let car=makeOwned(c,trans,'D',adAsBought(l));if(l.agreed&&estimateCarValue(car).privateValue*.72>l.price)bad.push([c.id,l.price])}return bad})()`);
  assert.deepEqual(bad, []);
}
{ // Ads from a save made before this work as they are.
  const h = make(); h.evaluate(`state.listings=[{id:'corolla_1a2b',carId:'corolla',issues:[],price:5200,inspected:true}];state=migrateGameState(JSON.parse(JSON.stringify(state)))`); assert.doesNotMatch(h.evaluate(`adTab='report';adHtml(state.listings[0])`), /undefined|NaN/); h.evaluate(`buyCar('corolla_1a2b')`); assert.equal(h.evaluate('state.car.id'), 'corolla');
}
{ // An automatic MR2 Turbo bought before it became a rare find carries on: same car, gearbox and gears, and it still runs and sells.
  const h = make(); h.evaluate(`state.car=makeOwned(carById('mr2sw20t'),'auto','D');state.owned=[state.car];state=migrateGameState(JSON.parse(JSON.stringify(state)));normaliseState()`);
  assert.deepEqual(json(h, '[state.car.id,state.car.trans,gearMaxes(state.car).length,state.car.name]'), ['mr2sw20t', 'auto', 4, 'Toyota MR2 Turbo']); assert.ok(h.evaluate('simulate(state.car,null,true).et') < 16); assert.ok(h.evaluate('saleValue(state.car).privateValue') > 15000);
}
console.log('Buying checks passed.');
