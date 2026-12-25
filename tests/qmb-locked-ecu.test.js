'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Toyota and Lexus lock their ECUs: Piggyback, then an Interceptor in place of the Flash Tune, then a wire-in Haltech.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
function setup(id) {
  const ctx = makeGameContext({ seed: 4 });
  ctx.evaluate(`state=freshState();state.money=90000;state.car=makeOwned(carById('${id}'),'auto');state.owned=[state.car];state.activeCarId=state.car.uid;normaliseBuild(state.car)`);
  return ctx;
}
const next = ctx => json(ctx, "currentUpgradeOptions(state.car).find(u=>u.path==='ecu')||null");
const fit = ctx => ctx.evaluate("applyUpgradeToCar(state.car,currentUpgradeOptions(state.car).find(u=>u.path==='ecu'))");
// Power with a fresh, average dyno tune, so the random untuned result plays no part.
const tuned = ctx => ctx.evaluate("(()=>{let c=state.car;c.tuneFresh=true;c.dynoQuality=1;c.tuneVariance=0;c.tuneSignature=buildSignature(c);calculateBuildEffects(c);return c.power})()");
const pick = u => [u.name, u.cost, u.day, u.hpMult];

{ // Every Toyota and Lexus is locked, and nothing else is.
  const ctx = makeGameContext({ seed: 1 });
  assert.deepEqual(json(ctx, "CARS.filter(c=>platformBrand(c)!=='Other').map(c=>c.id).sort()"), json(ctx, "CARS.filter(c=>/^(Toyota|Lexus) /.test(c.name)).map(c=>c.id).sort()"));
}
{ // The two routes, step by step. Part IDs are shared, so saves mean the same thing on both.
  const routes = {};
  for (const id of ['soarer', 'falconxr6t']) { const ctx = setup(id); routes[id] = []; for (let i = 0; i < 3; i++) { routes[id].push(next(ctx)); fit(ctx); } assert.equal(next(ctx), null, 'top spec'); }
  assert.deepEqual(routes.soarer.map(pick), [['Piggyback ECU', 950, 1, 1.025], ['Interceptor ECU', 1700, 1, 1.035], ['Wire-in Haltech ECU', 3600, 3, 1.065]]);
  assert.deepEqual(routes.falconxr6t.map(pick), [['Piggyback ECU', 950, 1, 1.025], ['Flash Tune', 1300, 1, 1.045], ['Haltech Standalone ECU', 3200, 2, 1.065]]);
  assert.deepEqual(routes.soarer.map(u => u.id), routes.falconxr6t.map(u => u.id));
}
{ // The gains are the ones on the label, and the dead end is gone.
  const ctx = setup('soarer'), base = ctx.evaluate('state.car.basePower'); fit(ctx); fit(ctx);
  assert.ok(Math.abs(tuned(ctx) / base - 1.025 * 1.035 * 1.024) < 1e-9); fit(ctx); assert.equal(Math.round(tuned(ctx)), 323);
}
{ // A Flash Tune or Haltech fitted before the lock stays as it was, in power, name and money spent.
  for (const id of ['mr2sw20t', 'starletgt', 'chaserjzx100']) {
    const ctx = setup(id), base = ctx.evaluate('state.car.basePower');
    ctx.evaluate("state.car.upgradeStages.ecu=2;state.car.mods=['Piggyback ECU','Flash Tune']");
    assert.ok(Math.abs(tuned(ctx) / base - 1.025 * 1.045 * 1.024) < 1e-9, id); assert.match(ctx.evaluate('installedUpgradeSummary(state.car).join()'), /Flash Tune/); assert.equal(ctx.evaluate('state.car.modSpend'), 2250);
    ctx.evaluate("state.car=JSON.parse(JSON.stringify(state.car))"); assert.ok(Math.abs(tuned(ctx) / base - 1.025 * 1.045 * 1.024) < 1e-9, 'after a save and load');
    assert.equal(next(ctx).name, 'Wire-in Haltech ECU');
    ctx.evaluate("state.car.upgradeStages.ecu=3;state.car.mods.push('Haltech Standalone ECU');calculateBuildEffects(state.car)"); assert.equal(ctx.evaluate('state.car.modSpend'), 5450);
  }
}
{ // A Flash Tune already paid for and in the workshop when the lock arrives is still what gets fitted.
  for (const [booked, expected] of [['Flash Tune', 'Flash Tune'], ['Interceptor ECU', 'Interceptor ECU']]) {
    const ctx = setup('mr2sw20t'); fit(ctx); const id = next(ctx).id;
    ctx.evaluate(`state.car.inWorkshop=true;state.workshopJob={vehicleId:state.car.uid,upgradeId:'${id}',upgradeName:'${booked}',startDay:1,completeDay:2,cost:1300};state.day=2;completeWorkshopJob()`);
    assert.match(ctx.evaluate('installedUpgradeSummary(state.car).join()'), new RegExp(expected)); assert.equal(ctx.evaluate('state.car.upgradeStages.ecu'), 2);
  }
}
console.log('qmb-locked-ecu: ok');
