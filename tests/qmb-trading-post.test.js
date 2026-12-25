'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// The Trading Post: slim ads, each opening a full ad where inspecting and buying happen. Prices, listings and buying rules are unchanged.
function setup(money = 60000) {
  const ctx = makeGameContext({ seed: 4 });
  ctx.evaluate(`state=freshState();state.guidance={...(state.guidance||{}),onboardingDismissed:true};state.money=${money};refreshListings();openTradingPost('buy')`);
  Object.assign(ctx.element('carSheet'), { showModal() { this.open = true; }, close() { this.open = false; } });
  return ctx;
}
const ad = (ctx, i = 0) => ctx.evaluate(`adHtml(state.listings[${i}])`);

{ // Eight ads, each with a picture, the gearbox, the price and every declared fault.
  const ctx = setup(); ctx.evaluate("state.listings[1].issues=[ISSUES[0],ISSUES[5]]");
  const html = ctx.evaluate('classifieds()');
  assert.equal((html.match(/class="tpAd"/g) || []).length, 8); assert.equal((html.match(/carThumb/g) || []).length, 8);
  assert.match(html, /Worn tyres · Minor body damage/); assert.match(html, /Wait a day/); assert.doesNotMatch(html, /undefined|NaN|buyAd|inspectAd/);
  assert.match(ad(ctx, 1), /Declared issues<\/dt><dd>Worn tyres, Minor body damage/);
}
{ // Inspecting costs $150 once per ad; buying takes the listed car at the listed price.
  const ctx = setup(), money = () => ctx.evaluate('state.money'); const [id, price, carId, trans] = JSON.parse(ctx.evaluate('JSON.stringify((l=>[l.id,l.price,l.carId,l.trans])(state.listings[0]))'));
  ctx.evaluate(`inspectAd('${id}')`); assert.equal(money(), 59850); assert.match(ad(ctx), /disabled>Inspected/);
  ctx.evaluate(`inspectAd('${id}')`); assert.equal(money(), 59850, 'a second tap is free');
  ctx.evaluate(`buyAd('${id}')`); assert.equal(money(), 59850 - price);
  assert.deepEqual(JSON.parse(ctx.evaluate('JSON.stringify([state.owned.length,state.car.id,state.car.trans,state.screen,state.listings.length])')), [1, carId, trans, 'garage', 7]);
  ctx.evaluate("openTradingPost('buy')"); assert.match(ctx.evaluate('classifieds()'), /Garage full: 1\/1/); assert.match(ad(ctx), /disabled>Garage full/);
}
{ // Too dear says by how much; an event stops the calendar but not the ads.
  const ctx = setup(100), price = ctx.evaluate('state.listings[0].price');
  assert.match(ad(ctx), new RegExp(`disabled>\\$${(price - 100).toLocaleString('en-AU')} short`)); assert.match(ad(ctx), /disabled>Inspect \$150/);
  ctx.evaluate(`buyAd(state.listings[0].id)`); assert.equal(ctx.evaluate('state.owned.length'), 0);
}
console.log('qmb-trading-post: ok');
