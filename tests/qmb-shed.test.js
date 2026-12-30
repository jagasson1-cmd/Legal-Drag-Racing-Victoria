'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// The Shed: one car at a time. Looking at a car changes nothing in the save; only "Drive this car" does.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
const shed = ctx => ctx.evaluate('garage()');
function setup() {
  const ctx = makeGameContext({ seed: 4 });
  ctx.evaluate(`state=freshState();refreshListings();state.guidance={...(state.guidance||{}),onboardingDismissed:true};state.respect=90;
    for(const [id,t] of [['mx5','auto'],['commodorev6','manual'],['gu','auto']]){let c=makeOwned(carById(id),t);c.uid=id+'_t';state.owned.push(c)}
    state.activeCarId='mx5_t';state.car=state.owned[0];show('garage')`);
  return ctx;
}

{ // Every car has a shape that exists and a valid colour, and nothing is listed for a car that does not exist.
  const ctx = makeGameContext({ seed: 1 });
  const ids = json(ctx, '[...CARS,...BUILT_CARS].map(c=>c.id)'), profiles = json(ctx, 'CAR_PROFILES'), shapes = json(ctx, 'Object.keys(CAR_SHAPES)');
  assert.deepEqual(Object.keys(profiles).sort(), [...ids].sort());
  for (const [id, [shape, paint]] of Object.entries(profiles)) { assert.ok(shapes.includes(shape), id); assert.match(paint, /^#[0-9a-f]{6}$/, id); assert.match(ctx.evaluate(`carArt('${id}')+carThumb('${id}')`), new RegExp(paint)); }
  for (const id of ids) assert.doesNotMatch(ctx.evaluate(`carArt('${id}')+carThumb('${id}')`), /undefined|NaN/, id);
  assert.match(ctx.evaluate("carArt('not_a_car')"), /<svg/, 'an unknown car still gets a drawing');
}
{ // Browsing: opens on the car being driven, buttons and swipes move between cars, and the save does not change.
  const ctx = setup(), before = ctx.evaluate('JSON.stringify(state)');
  assert.match(shed(ctx), /<h2>Mazda MX-5<\/h2>[\s\S]*Driving[\s\S]*Go racing/); assert.match(shed(ctx), />Upgrade</);
  ctx.evaluate("lookAtBay('gu_t')"); assert.match(shed(ctx), /<h2>Nissan Patrol GU\/Y61<\/h2>/); assert.match(shed(ctx), /Drive this car/); assert.doesNotMatch(shed(ctx), />Upgrade<|shedDriving/, 'upgrades go on the car you drive');
  const swipe = dx => { const r = ctx.evaluate(`shedSwipe(${dx})`); return [r, ctx.evaluate('shedCar().id')]; };
  assert.deepEqual(swipe(-80), [true, 'mx5'], 'wraps round'); assert.deepEqual(swipe(-80), [true, 'commodorev6']); assert.deepEqual(swipe(80), [true, 'mx5']); assert.deepEqual(swipe(12), [false, 'mx5'], 'a tap is not a swipe');
  assert.equal(ctx.evaluate('JSON.stringify(state)'), before);
  ctx.evaluate("lookAtBay('gu_t');setActiveCar('gu_t')"); assert.equal(ctx.evaluate('state.car.id'), 'gu'); assert.match(shed(ctx), /Go racing/);
  ctx.evaluate("lookAtBay('mx5_t');show('home');show('garage')"); assert.equal(ctx.evaluate('shedCar().id'), 'gu', 'coming back shows the car you drive');
}
{ // What needs attention is on the sign; the sheet has the rest, for the car being looked at.
  const ctx = setup();
  ctx.evaluate("let c=findOwnedCar('commodorev6_t');c.issueNames=['Tired <b>clutch'];c.listedForSale=true;state.marketOffers=[{id:'o',vehicleId:c.uid,closed:false,amount:1}];lookAtBay(c.uid)");
  assert.match(shed(ctx), /1 offer waiting · Tired &lt;b&gt;clutch/);
  ctx.evaluate("findOwnedCar('gu_t').inWorkshop=true;findOwnedCar('gu_t').unavailableUntilDay=9;lookAtBay('gu_t')"); assert.match(shed(ctx), /In the workshop until Day 9/); assert.match(shed(ctx), /disabled>In the workshop/);
  const sheet = id => ctx.evaluate(`carSheetHtml(findOwnedCar('${id}_t'))`);
  assert.match(sheet('mx5'), /76 \/ 128 \/ 186 \/ 254/); assert.match(sheet('mx5'), /In Drive/); assert.doesNotMatch(sheet('commodorev6'), /carSheetShift/, 'manuals have no Drive switch');
  ctx.evaluate("toggleAutoMode('gu_t')"); assert.equal(ctx.evaluate("findOwnedCar('gu_t').shiftMode+findOwnedCar('mx5_t').shiftMode"), 'ManualD', 'only that car changes');
}
{ // At an event the entered car is locked in; an empty shed and an empty bay both lead to the Trading Post.
  const ctx = setup(); ctx.evaluate("state.day=1;let e=eventById('heathcote_legal');for(let i=0;i<40&&daysUntil(e)!==0;i++)state.day++;travelToEvent('heathcote_legal');finishTravel();confirmArrival('race');show('garage')");
  assert.match(shed(ctx), /Back to Race Night/); ctx.evaluate("lookAtBay('gu_t')"); assert.match(shed(ctx), /disabled>Can't swap cars/);
  const empty = makeGameContext({ seed: 2 }); empty.evaluate("state=freshState();show('garage')");
  assert.match(shed(empty), /Empty shed[\s\S]*Find a car[\s\S]*Next bay at 20 Respect/);
}
console.log('qmb-shed: ok');
