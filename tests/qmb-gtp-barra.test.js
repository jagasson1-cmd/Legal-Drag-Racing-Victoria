'use strict';
// The FPV GT-P answers to engine parts like no other car, and the TD Cortina can be given a Barra (js/systems/engine-swap.js).
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const json = (g, s) => JSON.parse(g.evaluate(`JSON.stringify(${s})`));
const FULL = '{intake:3,exhaust:3,ecu:3,tyres:4,diff:3,transmission:3,weight:3}';
const make = (id = 'cortinatd', trans = 'manual', money = 100000) => {
  const g = makeGameContext({ seed: 5 });
  g.evaluate(`render=()=>{};cloudSave=async()=>{};alert=()=>{};state=freshState();state.money=${money};
    globalThis.put=(id,trans)=>{let c=makeOwned(carById(id),trans,trans==='auto'?'D':'Manual');state.owned.push(c);return c};
    globalThis.fit=(c,stages)=>{Object.assign(c.upgradeStages,stages);c.tuneFresh=true;c.tuneSignature=buildSignature(c);c.dynoQuality=1;calculateBuildEffects(c);return c};
    globalThis.typical=c=>{let n=[];for(let i=0;i<301;i++)n.push(simulate(c,null,true).et);return n.sort((a,b)=>a-b)[150]};
    globalThis.car=put('${id}','${trans}');state.car=car;state.activeCarId=car.uid`);
  return g;
};
const wait = (g, days) => g.evaluate(`for(let i=0;i<${days};i++){advanceGameDays(1);normaliseState()}`);

// ---------- GT-P ----------
{
  const g = make('fpvgtp'), rwkw = json(g, `[carById('fpvgtp').power,fit(put('fpvgtp','manual'),{ecu:2}).power].map(hp=>hp*.7457*.85)`);
  assert.ok(rwkw[0] < 290 && rwkw[1] > 400, 'a tune alone is worth over 400 kW at the wheels');
  const et = (id, trans, stages) => g.evaluate(`typical(${stages ? `fit(put('${id}','${trans}'),${stages})` : `put('${id}','${trans}')`})`);
  for (const [id, t] of [['m5', 'auto'], ['audirs4b7', 'manual']]) {
    assert.ok(et('fpvgtp', 'manual') > et(id, t) + .5, `stock, it is no match for ${id}`);
    assert.ok(et('fpvgtp', 'manual', '{ecu:2,exhaust:3,intake:2}') > et(id, t, '{ecu:2,exhaust:3,intake:2}'), 'power alone does not win');
    assert.ok(Math.abs(et('fpvgtp', 'manual', FULL) - et(id, t, FULL)) < .35, `fully built it is a match for ${id}`);
  }
  // No other car's parts changed.
  assert.deepEqual(json(g, `[...new Set(Object.values(UPGRADE_PATHS).flatMap(p=>p.stages.flatMap(d=>Object.keys(d.forCar||{}))))]`), ['fpvgtp']);
  // The extra power wears its driveline; a stock one and every other car wear as before.
  assert.equal(g.evaluate(`wearStrain(car,'Tired clutch')`), 1);
  assert.ok(g.evaluate(`wearStrain(fit(put('fpvgtp','manual'),{ecu:2}),'Tired clutch')`) > 1.5);
  assert.equal(g.evaluate(`wearStrain(fit(put('fpvgtp','manual'),{ecu:2}),'Worn tyres')`), 1);
  assert.equal(g.evaluate(`wearStrain(fit(put('m5','auto'),{ecu:3}),'Old auto fluid')`), 1);
  assert.deepEqual(json(g, 'shedNotes(car)'), ['Plenty left in this one']);
  assert.deepEqual(json(g, `shedNotes(fit(car,{ecu:2}))`), []);
  assert.equal(g.evaluate(`makeOpponents(300).some(o=>o.id==='fpvgtp')`), false, 'not at an ordinary meet');
  assert.equal(g.evaluate(`makeOpponents(600,eventById('state_grudge')).some(o=>o.id==='fpvgtp')`), true, 'but it is at Victorian Grudge Night');
  // Letting it in lets nothing else in.
  assert.deepEqual(json(g, `CARS.filter(c=>c.price>=50000&&c.price<eventById('state_grudge').priceCap&&!c.rare).map(c=>c.id)`), ['fpvgtp']);
}

// ---------- The built Cortina is not for sale and never in a field ----------
{
  const g = make();
  assert.equal(g.evaluate(`CARS.some(c=>c.id==='cortinabarra')`), false);
  assert.equal(g.evaluate(`carById('cortinabarra').manualMax.length`), 6);
  assert.equal(g.evaluate(`new Set([...CARS,...BUILT_CARS].map(c=>c.id)).size===CARS.length+BUILT_CARS.length`), true);
  assert.deepEqual(json(g, `Object.entries(ENGINE_SWAPS).filter(([id,s])=>!CARS.some(c=>c.id===id)||!BUILT_CARS.some(c=>c.id===s.to)||carById(id).price+s.diy.cost<=carById(s.to).price)`), [], 'a swap never turns a profit by itself');
  assert.equal(g.evaluate(`Object.hasOwn(CAR_PROFILES,'cortinabarra')&&Object.hasOwn(TECH_DATA,'cortinabarra')`), true);
}

// ---------- Doing it yourself, and paying for it ----------
for (const [how, trans, cost, days] of [['diy', 'manual', 18000, 10], ['shop', 'auto', 35000, 5]]) {
  const g = make('cortinatd', trans);
  g.evaluate(`fit(car,{intake:2,exhaust:3,ecu:2,tyres:4,diff:1,transmission:2,weight:1});car.installed=['ecu:1','tyres:4'];car.mods=['Piggyback ECU','Drag Radials','Dyno tune'];car.wins=7;car.bestET=14.2;
    for(const n of ['Rough idle','Worn tyres'])giveFault(car,n);giveFault(car,car.trans==='manual'?'Tired clutch':'Old auto fluid');car.listedForSale=true;state.marketOffers=[{id:'o',vehicleId:car.uid,amount:1}];globalThis.uid=car.uid;globalThis.other=put('m5','auto')`);
  assert.equal(g.evaluate(`startSwap(uid,'${how}')`), true);
  assert.equal(g.evaluate('state.money'), 100000 - cost);
  assert.deepEqual(json(g, `[findOwnedCar(uid).id,carListingBlocked(car),state.activeCarId===other.uid,car.listedForSale,state.marketOffers.length,!!state.workshopJob]`), ['cortinatd', true, true, false, 0, how === 'diy']);
  assert.equal(g.evaluate(`startSwap(uid,'${how}')`), false, 'only once');
  // Part way through, saved and loaded.
  wait(g, days - 1); g.evaluate('state=migrateGameState(JSON.parse(JSON.stringify(state)))');
  assert.equal(g.evaluate('findOwnedCar(uid).id'), 'cortinatd', 'not a day early');
  wait(g, 1); g.evaluate('state=migrateGameState(JSON.parse(JSON.stringify(state)));globalThis.car=findOwnedCar(uid)');
  assert.deepEqual(json(g, `[car.id,car.uid,car.name,car.trans,car.wins,car.bestET,car.gears,car.asp,carListingBlocked(car),state.workshopJob||null,car.mechanic||null]`),
    ['cortinabarra', g.evaluate('uid'), 'TD Cortina', trans, 7, 14.2, 6, 'turbo', false, null, null]);
  assert.deepEqual(json(g, 'car.upgradeStages'), { intake: 0, exhaust: 0, ecu: 0, tyres: 4, diff: 1, transmission: 2, weight: 1 });
  assert.deepEqual(json(g, '[car.issueNames,car.installed,car.mods]'), [['Worn tyres'], ['tyres:4'], ['Drag Radials', 'Barra swap']]);
  assert.equal(Math.round(g.evaluate('car.power')), 416); assert.equal(g.evaluate('car.weight'), 1225);
  assert.equal(g.evaluate(`cureFault(car,'Worn tyres');car.baseGrip`), .72, 'its remaining fault still comes off cleanly');
  assert.equal(g.evaluate('swapFor(car)'), null); assert.equal(g.evaluate(`startSwap(uid,'diy')`), false);
  assert.ok(g.evaluate('Number.isFinite(estimateCarValue(car).privateValue)'));
}

// ---------- When it can't be done ----------
{
  const g = make('cortinatd', 'manual', 20000), can = how => g.evaluate(`swapBlock(car,'${how}')`);
  assert.deepEqual([can('diy'), can('shop')], ['', '$15,000 short']);
  assert.equal(g.evaluate(`startSwap(car.uid,'shop')`), false); assert.equal(g.evaluate(`startSwap(car.uid,'free')`), false);
  assert.match(g.evaluate('swapHtml(car)'), /nothing else to drive/); assert.doesNotMatch(g.evaluate('swapHtml(car)'), /Goes with the old engine/);
  assert.match(g.evaluate(`fit(car,{ecu:1});put('m5','auto');swapHtml(car)`), /Goes with the old engine<\/dt><dd>Ignition and Cam/); assert.doesNotMatch(g.evaluate('swapHtml(car)'), /nothing else to drive/);
  g.evaluate(`state.workshopJob={vehicleId:'x',upgradeName:'x',completeDay:99}`); assert.equal(can('diy'), 'Workshop busy'); assert.equal(can('shop'), '$15,000 short');
}
// ---------- Never on the parts list: the tuner calls you over ----------
{
  const g = make('cortinatd', 'manual', 500), shop = () => g.evaluate('upgrades()'), open = () => g.evaluate('shown.pop()||""');
  g.evaluate(`globalThis.shown=[];openSheet=h=>shown.push(h);panelOpen=()=>false`);
  assert.doesNotMatch(shop(), /Barra/);
  assert.equal(g.evaluate('swapMeet()'), true, 'even without the money'); assert.match(open(), /Come have a look at this/);
  assert.doesNotMatch(shop(), /Barra/, 'no spoilers before you follow him'); assert.match(shop(), /wants to show you something/);
  g.evaluate('swapLook(car.uid)'); assert.match(open(), /He looks at you.*Then the Cortina.*Then the Barra.*Hey\.\.\. hey/);
  assert.match(shop(), /still in the corner/); assert.doesNotMatch(shop(), /18,000/);
  g.evaluate('state=migrateGameState(JSON.parse(JSON.stringify(state)))');
  assert.equal(g.evaluate('swapMeet()'), false, 'once for each car, and it is saved'); assert.match(shop(), /still in the corner/);
  g.evaluate(`state.car=put('cortinatd','auto');state.activeCarId=state.car.uid`); assert.equal(g.evaluate('swapMeet()'), true, 'a second Cortina gets the same treatment');
  g.evaluate(`state.car=put('cortinatd','auto');repairsShut=()=>true`); assert.equal(g.evaluate('swapMeet()'), false, 'not during an event');
  g.evaluate(`repairsShut=()=>false;state.car=put('m5','auto');state.activeCarId=state.car.uid`); assert.equal(g.evaluate('swapMeet()'), false); assert.doesNotMatch(shop(), /swapLine/);
}
// A blown Cortina is a good excuse.
{
  const g = make(); g.evaluate(`breakCar(car,'engine',null);car.wear={'Tired clutch':50,'Worn tyres':20};startSwap(car.uid,'diy')`); wait(g, 10);
  assert.deepEqual(json(g, `(c=>[c.id,c.broken||null,c.wear])(state.owned[0])`), ['cortinabarra', null, { 'Worn tyres': 20 }]);
}

// ---------- The four together: the Cortina is quickest over the quarter ----------
{
  const g = make(), best = json(g, `Object.fromEntries([['cortinabarra','manual'],['fpvgtp','manual'],['m5','auto'],['audirs4b7','manual']].map(([id,t])=>[id,typical(fit(put(id,t),${FULL}))]))`);
  assert.equal(Object.keys(best).sort((a, b) => best[a] - best[b])[0], 'cortinabarra', JSON.stringify(best));
  assert.ok(best.cortinabarra > 8.9);
}
// ---------- Other players are left to wonder ----------
{
  const g = make(); assert.equal(g.evaluate(`carById('cortinabarra').name`), 'TD Cortina');
  // A car swapped, or a pass made, under the old name goes by the new one. Everything else about the car stays.
  g.evaluate(`(c=>{state.owned=[c];state.car=c;state.activeCarId=c.uid})(put('cortinabarra','manual'));state.car.name='Ford Cortina TD Barra';state.car.type='Barra-Swapped Six';state.car.bestET=9.8;state=JSON.parse(JSON.stringify(state));normaliseGarageState()`);
  assert.deepEqual(json(g, '[state.car.name,state.car.type,state.car.bestET,state.car.id,state.owned[0].name]'), ['TD Cortina', 'Big Six Small Car', 9.8, 'cortinabarra', 'TD Cortina']);
  assert.equal(g.evaluate(`builtCarName('Ford Cortina TD Barra')`), 'TD Cortina'); assert.equal(g.evaluate(`builtCarName('Ford Cortina TD 4.1')`), 'Ford Cortina TD 4.1');
  // The call-out sheet leaves out its power, and only its.
  const sheet = id => g.evaluate(`grudgeSheet('x','${id}',grudgeRows({id:'a',driver:'Someone',car_id:'${id}',power:612,best_et:9.8}),'','')`);
  assert.doesNotMatch(sheet('cortinabarra'), /612|Power|barra/i); assert.match(sheet('cortinabarra'), /TD Cortina/); assert.match(sheet('cortinatd'), /612 hp/);
  assert.equal(g.evaluate(`rivalPower('cortinabarra',612)`), ''); assert.doesNotMatch(g.evaluate('openGrudgeHello.toString()'), /Math\.round\(o\.power/);
  // What a rival sees on race night and in the Car Club.
  assert.doesNotMatch(g.evaluate(`(()=>{let o=grudgeCar(JSON.parse(JSON.stringify(state.car)));Object.assign(o,{driver:'Someone',label:'grudge race',visible:visibleClues(o)});return opponentBrief(o)+svLaneMeta(o)+o.visible})()`), /barra|swap/i);
  assert.doesNotMatch(g.evaluate(`(()=>{clubTake({ladder:[{id:'a',driver:'Someone',best_et:9.8,best_car:'Ford Cortina TD Barra',car_id:'cortinabarra',garage:[]}]});return clubLadderHtml()+clubCarName(clubRows[0])})()`), /barra/i);
}
console.log('GT-P and Barra Cortina checks passed.');
