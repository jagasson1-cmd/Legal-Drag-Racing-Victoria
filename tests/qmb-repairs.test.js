'use strict';
// Repairs: undoing a fault exactly, costs that follow the car, doing it yourself, the mechanic, sale value and buyers who notice.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const make = (id = 'commodorev6', faults = [], trans = 'manual', more = '') => { const g = makeGameContext({ seed: 5 }); g.evaluate(`render=()=>{};alert=()=>{};globalThis.sheet='';openSheet=h=>{sheet=h};closeCarSheet=()=>{};state=freshState();state.money=50000;state.garageCapacity=3;
  globalThis.own=(id,trans,faults)=>{let c=makeOwned(carById(id),trans,trans==='auto'?'D':'manual',{issues:ISSUES.filter(i=>faults.includes(i.name))});state.owned.push(c);state.activeCarId=state.activeCarId||c.uid;normaliseGarageState();return c};globalThis.c=own('${id}','${trans}',${JSON.stringify(faults)});${more}`); return g; };
const json = (g, e) => JSON.parse(g.evaluate(`JSON.stringify(${e})`));
const names = json(make(), 'ISSUES.map(i=>i.name)');

{ // Every fault has a repair and lines for buyers, and curing it leaves the car as if it had never had it, whatever else is wrong with it.
  assert.deepEqual(json(make(), 'Object.keys(REPAIRS)').sort(), [...names].sort());
  const same = (g, a, b) => { for (const k of ['power', 'grip', 'reliability', 'weight', 'basePower', 'baseGrip', 'baseReliability']) assert.ok(Math.abs(g.evaluate(`${a}.${k}-${b}.${k}`)) < 1e-3, k); };
  for (const id of ['commodorev6', 'm5', 'corolla']) for (const trans of ['manual', 'auto']) {
    const g = make(id, names, trans); if (!g.evaluate(`carById('${id}').${trans}`)) continue;
    g.evaluate(`for(const n of [...c.issueNames])cureFault(c,n);globalThis.clean=makeOwned(carById('${id}'),'${trans}','D')`); assert.deepEqual(json(g, 'c.issueNames'), []); same(g, 'c', 'clean'); assert.equal(g.evaluate('faultTime(c)'), 1);
    assert.equal(g.evaluate(`cureFault(c,'Worn tyres')`), false, 'only once');
  }
  const g = make('commodorev6', ['Worn tyres']);
  g.evaluate(`applyUpgradeToCar(c,currentUpgradeOptions(c).find(u=>u.path==='tyres'))`); assert.deepEqual(json(g, 'carFaults(c)'), [], 'new tyres are not worn'); assert.ok(g.evaluate('c.baseGrip') > .8);
}
{ // Dearer cars cost more to fix; doing it yourself always costs less.
  const g = make(), cost = id => g.evaluate(`faultCost('Tired clutch','${id}')`); assert.ok(cost('corolla') < cost('monaro') && cost('monaro') < cost('m5') && cost('m5') < cost('toranaa9x'));
  assert.deepEqual(json(g, `CARS.flatMap(c=>ISSUES.filter(i=>!(diyCost(i.name,c.id)>0&&diyCost(i.name,c.id)<faultCost(i.name,c.id))).map(i=>c.id+i.name))`), []); assert.equal(g.evaluate(`faultCost('Nothing','m5')`), 0);
}
{ // Yourself: pay, wait for the parts and keep driving, then the workshop and the car are tied up until it's done.
  const g = make('commodorev6', ['Tired clutch', 'Worn tyres']), uid = g.evaluate('c.uid'), n = `'${uid}','Tired clutch'`, cost = g.evaluate(`diyCost('Tired clutch','commodorev6')`);
  assert.equal(g.evaluate(`fitRepair(${n})`), false, 'no parts yet'); assert.equal(g.evaluate(`orderParts(${n})`), true); assert.equal(g.evaluate('state.money'), 50000 - cost); assert.equal(g.evaluate(`orderParts(${n})`), false, 'not twice'); assert.equal(g.evaluate('state.money'), 50000 - cost);
  assert.match(g.evaluate('sheet'), /Parts arrive Day 3/); assert.equal(g.evaluate('carListingBlocked(c)'), false); assert.match(g.evaluate('shedNotes(c).join()'), /New clutch: parts Day 3/); assert.equal(g.evaluate(`fitRepair(${n})`), false);
  g.evaluate('advanceGameDays(2)'); assert.match(g.evaluate('shedNotes(c).join()'), /ready to fit/); assert.equal(g.evaluate(`fitRepair(${n})`), true); assert.equal(g.evaluate('carListingBlocked(c)'), true); assert.match(g.evaluate('workshopStatusText()'), /New clutch/);
  g.evaluate(`state=migrateGameState(JSON.parse(JSON.stringify(state)));normaliseState();advanceGameDays(1);c=state.owned[0]`); assert.deepEqual(json(g, '[carFaults(c),carListingBlocked(c),state.workshopJob]'), [['Worn tyres'], false, null]);
  // Tyres go on the same day, in today's slot.
  g.evaluate(`orderParts(c.uid,'Worn tyres');advanceGameDays(1);state.workshopDayUsed=state.day`); assert.equal(g.evaluate(`fitRepair(c.uid,'Worn tyres')`), false); g.evaluate('advanceGameDays(1)'); assert.equal(g.evaluate(`fitRepair(c.uid,'Worn tyres')`), true); assert.deepEqual(json(g, '[carFaults(c),c.parts,workshopUsedToday()]'), [[], {}, true]);
}
{ // The mechanic: takes the car and leaves your workshop free. You carry on in another car. All the jobs at once take as long as the longest.
  const g = make('commodorev6', ['Tired clutch', 'Worn tyres', 'Minor body damage'], 'manual', `globalThis.d=own('corolla','manual',[])`), total = g.evaluate(`faultsCost(carFaults(c),c.id)`);
  assert.match(g.evaluate('repairsHtml(c)'), /fixes the lot/); assert.equal(g.evaluate('sendToMechanic(c.uid)'), true); assert.equal(g.evaluate('state.money'), 50000 - total); assert.deepEqual(json(g, '[state.car.id,state.workshopJob,c.mechanic.ready]'), ['corolla', null, 4]);
  assert.match(g.evaluate('shedNotes(c).join()'), /At the mechanic until Day 4/); assert.equal(g.evaluate('sendToMechanic(c.uid)'), false); assert.equal(g.evaluate('state.money'), 50000 - total);
  g.evaluate('advanceGameDays(2)'); assert.equal(g.evaluate('carFaults(c).length'), 3); g.evaluate(`state=migrateGameState(JSON.parse(JSON.stringify(state)));advanceGameDays(5);c=state.owned.find(x=>x.id==='commodorev6')`); assert.deepEqual(json(g, '[carFaults(c),carListingBlocked(c),c.unavailableUntilDay,"mechanic" in c]'), [[], false, null, false]);
  // One job, with parts already ordered for another: only the one is paid for.
  const h = make('commodorev6', ['Tired clutch', 'Worn tyres']); h.evaluate(`orderParts(c.uid,'Worn tyres');globalThis.m=state.money;sendToMechanic(c.uid)`); assert.equal(h.evaluate('m-state.money'), h.evaluate(`faultCost('Tired clutch','commodorev6')`)); assert.deepEqual(json(h, 'c.mechanic.faults'), ['Tired clutch']); assert.equal(h.evaluate('state.car.id'), 'commodorev6', 'your only car stays yours');
}
{ // No money, away at an event, or a busy workshop: nothing happens and nothing is charged.
  const g = make('commodorev6', ['Tired clutch']); g.evaluate('state.money=100'); assert.equal(g.evaluate(`orderParts(c.uid,'Tired clutch')`), false); assert.equal(g.evaluate('sendToMechanic(c.uid)'), false); assert.equal(g.evaluate('state.money'), 100); assert.match(g.evaluate('repairsHtml(c)'), /disabled/);
  g.evaluate(`state.money=9000;state.pendingArrival={eventId:'x'}`); assert.equal(g.evaluate(`orderParts(c.uid,'Tired clutch')`), false); assert.equal(g.evaluate('sendToMechanic(c.uid)'), false); assert.equal(g.evaluate('state.money'), 9000); g.evaluate('state.pendingArrival=null');
  assert.equal(g.evaluate(`orderParts(c.uid,'Worn tyres')`), false, 'a fault it does not have'); assert.equal(g.evaluate(`orderParts('nobody','Tired clutch')`), false);
}
{ // Value: a fault costs what the mechanic charges, so fixing it pays, and a fixed car is worth what a sound one is.
  for (const id of ['corolla', 'm5']) for (const n of ['Worn tyres', 'Tired clutch', 'Rough idle', 'Minor body damage']) { const g = make(id, [n]); if (!g.evaluate(`carFaults(c).length`)) continue; const before = g.evaluate('estimateCarValue(c).privateValue'); g.evaluate(`cureFault(c,'${n}')`); const gain = g.evaluate('estimateCarValue(c).privateValue') - before; assert.ok(gain > g.evaluate(`diyCost('${n}','${id}')`), `${id} ${n}`); }
}
{ // Buyers: most point at a fault the car has, in their own words, and pay more once it's fixed. Nobody complains about a sound car.
  const g = make('commodorev6', ['Tired clutch', 'Worn tyres']);
  const r = json(g, `(()=>{let n=0,bad=0;for(let i=0;i<2000;i++){let o=buyerNotices({id:'o'+i,vehicleId:c.uid,amount:5000,message:'x'},c);if(o.wants){n++;if(!carFaults(c).includes(o.wants)||!REPAIRS[o.wants].says.includes(o.message)||!(o.lift>0))bad++}}return [n/2000,bad]})()`); assert.ok(r[0] > .6 && r[0] < .7); assert.equal(r[1], 0);
  g.evaluate(`state.marketOffers=[{id:'a',vehicleId:c.uid,amount:5000,closed:false,buyer:'B',message:'Not with that tired clutch.',wants:'Tired clutch',lift:800},{id:'b',vehicleId:c.uid,amount:5000,closed:false,buyer:'B',message:'',wants:'Worn tyres',lift:400}]`); assert.match(g.evaluate('offerCard(state.marketOffers[0])'), /tired clutch[\s\S]*New clutch: pays \$5,800/);
  g.evaluate(`cureFault(c,'Tired clutch')`); assert.deepEqual(json(g, 'state.marketOffers.map(o=>[o.amount,o.wants||null])'), [[5800, null], [5000, 'Worn tyres']]); assert.doesNotMatch(g.evaluate('offerCard(state.marketOffers[0])'), /offerWants/);
  assert.equal(g.evaluate(`(()=>{c.issueNames=[];return !!buyerNotices({id:'z',amount:1},c).wants})()`), false); assert.equal(g.evaluate(`repairButton(c)`), '');
}
console.log('Repairs checks passed.');
