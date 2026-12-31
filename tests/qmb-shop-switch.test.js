'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Changing cars without leaving the Speed Shop.
function shop(...ids) {
  const ctx = makeGameContext({ seed: 4 });
  Object.assign(ctx.element('carSheet'), { showModal() { this.open = true; }, close() { this.open = false; } });
  ctx.evaluate(`state=freshState();state.guidance={...(state.guidance||{}),onboardingDismissed:true};state.money=90000;state.garageCapacity=5;state.owned=${JSON.stringify(ids)}.map((id,i)=>{let b=carById(id),c=makeOwned(b,b.manual?'manual':'auto');c.uid='car'+i;return c});state.car=state.owned[0];state.activeCarId='car0';show('upgrades')`);
  return ctx;
}
{ // One car: nothing to change to.
  const g = shop('commodorev6'); assert.doesNotMatch(g.evaluate('upgrades()'), /openShopCars/); assert.match(g.evaluate('upgrades()'), /class="shopCar"/);
}
{ // Pick another and stay in the shop, now working on that one. Nothing is spent and the day doesn't move.
  const g = shop('commodorev6', 'toranaslr5000', 'wrxsti'), before = g.evaluate('JSON.stringify([state.day,state.money])');
  assert.match(g.evaluate('upgrades()'), /openShopCars/); g.evaluate('openShopCars()'); assert.equal((g.evaluate('shopCarsHtml()').match(/shopTakeCar/g) || []).length, 3);
  g.evaluate("shopTakeCar('car1')");
  assert.equal(g.evaluate("JSON.stringify([state.screen,state.car.uid,state.activeCarId,document.getElementById('carSheet').open])"), '["upgrades","car1","car1",false]');
  assert.match(g.evaluate('upgrades()'), /Carby/); assert.equal(g.evaluate('JSON.stringify([state.day,state.money])'), before);
  g.evaluate("openShopCars();shopTakeCar('car1')"); assert.equal(g.evaluate('state.screen+state.activeCarId'), 'upgradescar1', 'picking the same car just closes the list');
  g.evaluate("setActiveCar('car0')"); assert.equal(g.evaluate('state.screen'), 'garage', 'the Shed still goes to the Shed');
}
{ // A car that can't be driven says why and can't be picked.
  const g = shop('commodorev6', 'toranaslr5000', 'wrxsti'); g.evaluate("state.owned[1].inWorkshop=true;state.owned[1].unavailableUntilDay=9;state.owned[2].broken={part:Object.keys(BREAKS)[0],day:1}");
  const html = g.evaluate('shopCarsHtml()'); assert.equal((html.match(/ disabled>/g) || []).length, 2, html); assert.match(html, /In the workshop until Day 9/); assert.match(html, / gone</);
  g.evaluate("globalThis.alert=()=>{};shopTakeCar('car1');shopTakeCar('car2')"); assert.equal(g.evaluate('state.activeCarId'), 'car0');
}
{ // The tuner still calls you over when a Cortina is brought in this way.
  const g = shop('commodorev6', 'cortinatd'); g.evaluate("openShopCars();shopTakeCar('car1')");
  assert.equal(g.evaluate('state.car.swapShown'), 'called'); assert.equal(g.element('carSheet').open, true);
}
{ // Not at an event.
  const g = shop('commodorev6', 'wrxsti'); g.evaluate("hasEventSession=()=>true"); assert.doesNotMatch(g.evaluate('upgrades()'), /openShopCars/);
}
console.log('qmb-shop-switch: ok');
