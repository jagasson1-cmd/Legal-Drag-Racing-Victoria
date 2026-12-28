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
  ctx.evaluate(`inspectAd('${id}')`); assert.equal(money(), 59850); assert.match(ad(ctx), /adReport/); assert.doesNotMatch(ad(ctx), /inspectAd/);
  ctx.evaluate(`inspectAd('${id}')`); assert.equal(money(), 59850, 'a second tap is free');
  ctx.evaluate(`buyAd('${id}')`); assert.equal(money(), 59850 - price);
  assert.deepEqual(JSON.parse(ctx.evaluate('homeArrive();JSON.stringify([state.owned.length,state.car.id,state.car.trans,state.screen,state.listings.length])')), [1, carId, trans, 'garage', 15]);
  ctx.evaluate("openTradingPost('buy')"); assert.match(ctx.evaluate('classifieds()'), /Garage full: 1\/1/); assert.match(ad(ctx), /disabled>Garage full/);
}
{ // Too dear says by how much; an event stops the calendar but not the ads.
  const ctx = setup(100), price = ctx.evaluate('state.listings[0].price');
  assert.match(ad(ctx), new RegExp(`disabled>\\$${(price - 100).toLocaleString('en-AU')} short`)); assert.match(ad(ctx), /disabled>Inspect \$150/);
  ctx.evaluate(`buyAd(state.listings[0].id)`); assert.equal(ctx.evaluate('state.owned.length'), 0);
}
{ // Two pages, cheapest first. Every ad is on exactly one of them; buying one closes the gap; the page is never past the end.
  const ctx = setup(), page = i => { ctx.evaluate(`showClassifiedPage(${i})`); return [...ctx.evaluate('classifieds()').matchAll(/openAd\('([^']+)'\)/g)].map(m => m[1]); }, sorted = JSON.parse(ctx.evaluate('JSON.stringify([...state.listings].sort((a,b)=>a.price-b.price).map(l=>l.id))'));
  const saved = ctx.evaluate('JSON.stringify(state.listings)'); assert.deepEqual([...page(0), ...page(1)], sorted); assert.deepEqual([page(0).length, page(1).length], [8, 8]); assert.equal(ctx.evaluate('JSON.stringify(state.listings)'), saved, 'looking changes nothing'); assert.equal((ctx.evaluate('classifieds()').match(/showClassifiedPage/g) || []).length, 2);
  ctx.evaluate(`buyAd('${sorted[0]}')`); assert.deepEqual([page(0).length, page(1).length], [8, 7]);
  // A save from before this has eight ads until its next day: one page, no page buttons.
  ctx.evaluate('state.listings=state.listings.slice(0,8)'); assert.equal(page(1).length, 8); assert.doesNotMatch(ctx.evaluate('classifieds()'), /showClassifiedPage/); ctx.evaluate('state.listings=[state.listings[0]]'); assert.equal(page(0).length, 1); ctx.evaluate('advanceGameDays(1)'); assert.equal(ctx.evaluate('state.listings.length'), 16);
}
{ // Respect and a known car help every ad in proportion: Quick and Fair as before, Optimistic and Dreaming less.
  const ctx = setup(), chance = (mode, respect, scene = 0) => ctx.evaluate(`(()=>{let c=makeOwned(carById('is200'),'auto','D');state.owned=[c];state.car=c;state.activeCarId=c.uid;state.respect=${respect};c.listedForSale=true;c.saleMode='${mode}';calculateBuildEffects(c);normaliseState();c.sceneValue=${scene};const r=Math.random;let lo=0,hi=1;for(let i=0;i<14;i++){let mid=(lo+hi)/2,n=0;Math.random=()=>n++?.5:mid;let was=estimateCarValue;estimateCarValue=()=>({privateValue:8000,wholesaleValue:5000});let o=makeMarketOffer('classified',1);estimateCarValue=was;if(o)lo=mid;else hi=mid}Math.random=r;state.marketOffers=[];return lo})()`);
  const near = (a, b) => assert.ok(Math.abs(a - b) < .003, `${a} vs ${b}`);
  near(chance('quick', 0), .55); near(chance('fair', 0), .32); near(chance('optimistic', 0), .18); near(chance('dreaming', 0), .08);
  for (const respect of [45, 300]) { near(chance('quick', respect), .73); near(chance('fair', respect), .50); near(chance('optimistic', respect), .18 + .18 * .5625); near(chance('dreaming', respect), .125); }
}
console.log('qmb-trading-post: ok');
