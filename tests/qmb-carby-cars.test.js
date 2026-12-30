'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Cars built with a carburettor get their own intake, exhaust and ignition parts, and can be converted to fuel injection.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
function setup(id, trans = '') {
  const ctx = makeGameContext({ seed: 4 });
  ctx.evaluate(`state=freshState();state.money=90000;state.car=makeOwned(carById('${id}'),'${trans}'||(carById('${id}').manual?'manual':'auto'));state.owned=[state.car];state.activeCarId=state.car.uid;normaliseBuild(state.car);
    globalThis.next=p=>currentUpgradeOptions(state.car).find(u=>u.path===p)||null;globalThis.fitNext=p=>applyUpgradeToCar(state.car,next(p))`);
  return ctx;
}
const ENGINE = ['intake', 'exhaust', 'ecu'], EFI_ERA = /K&N|Cold Air|EGR|Cat-back|High-flow|ECU|Flash|Haltech|undefined/;

{ // Every carby car is a real car, built before fuel injection, with a working part and price at every step.
  const ctx = makeGameContext({ seed: 1 }), ids = json(ctx, 'Object.keys(CARBY_CARS)');
  assert.equal(ids.length, 16); assert.deepEqual(json(ctx, 'Object.keys(CARBY_CARS).filter(id=>!CARS.some(c=>c.id===id))'), []);
  for (const id of ids) {
    const c = setup(id), seen = [];
    for (const path of ENGINE) for (let stage = 1; stage <= 3; stage++) {
      const u = json(c, `next('${path}')`); assert.equal(u.id, `${path}:${stage}`); assert.ok(u.cost > 0 && u.hpMult > 1 && u.hpMult <= 1.06, `${id} ${u.name}`);
      assert.doesNotMatch(u.name + u.desc + (u.tag || '') + u.pathLabel, path === 'exhaust' ? /Cat-back|High-flow/ : EFI_ERA, `${id} ${path} ${stage}`); seen.push(u.name); c.evaluate(`fitNext('${path}')`);
    }
    assert.equal(new Set(seen).size, 9, `${id}: ${seen}`); assert.deepEqual(json(c, 'state.car.mods'), seen);
    assert.doesNotMatch(c.evaluate("installedUpgradeSummary(state.car).join()+state.car.buildTags.join()+upgrades()"), EFI_ERA, id);
  }
  // Nothing else has changed: an EFI car keeps its parts and is never offered a conversion.
  const efi = setup('commodorev6'); assert.deepEqual(ENGINE.map(p => json(efi, `next('${p}').name`)), ['K&N Filter', 'Cat-back Exhaust', 'Piggyback ECU']); assert.equal(json(efi, "next('efi')"), null);
  assert.equal(json(setup('rx4coupe'), "partFor(UPGRADE_PATHS.ecu.stages[3],state.car).name"), 'Street Port', 'a rotary has no cam');
}
// The best a car makes with every engine part and an average dyno tune.
const full = (ctx, extra = '') => ctx.evaluate(`(()=>{let c=makeOwned(carById(state.car.id),state.car.trans);Object.assign(c.upgradeStages,{intake:3,exhaust:3,ecu:3});c.tuneFresh=true;c.dynoQuality=1;c.tuneSignature=buildSignature(c);${extra};calculateBuildEffects(c);return c.power/c.basePower})()`);
{ // A full build makes what an EFI car's does. Cars with triple carbies from the factory have less to gain.
  const efi = full(setup('commodorev6')); assert.ok(Math.abs(full(setup('toranaslr5000')) / efi - 1) < .01);
  for (const id of ['chargere49', 'toyota2000gt']) { const f = full(setup(id)); assert.ok(f < efi - .03 && f > efi - .08, id); }
}
{ // Fuel injection adds no power, but new parts tune themselves. A good dyno session is still worth having.
  for (const [id, name] of [['xyfalcongt', 'Sniper EFI'], ['datsun1600', 'Throttle Bodies']]) {
    const ctx = setup(id), before = ctx.evaluate('state.car.power'), rel = ctx.evaluate('state.car.reliability'), kit = json(ctx, "next('efi')");
    assert.equal(kit.name, name); ctx.evaluate("fitNext('efi')"); assert.equal(ctx.evaluate('state.car.power'), before); assert.ok(ctx.evaluate('state.car.reliability') > rel);
    assert.equal(json(ctx, "next('efi')"), null); assert.equal(ctx.evaluate('state.car.modSpend'), kit.cost);
    ctx.evaluate("fitNext('intake');fitNext('exhaust');fitNext('exhaust');fitNext('ecu');fitNext('ecu');fitNext('ecu')");
    const self = ctx.evaluate('state.car.power'); assert.ok(json(ctx, 'state.car.buildTags').includes('Self-tuned'));
    assert.doesNotMatch(ctx.evaluate("upgrades()+shedNotes(state.car).join()+installedUpgradeSummary(state.car).join()"), /needed|Needs a dyno|undefined|Carby/);
    assert.match(ctx.evaluate('upgrades()'), new RegExp(name)); assert.equal(ctx.evaluate('state.car.tuneVariance'), 0);
    const best = ctx.evaluate("(()=>{applyUpgradeToCar(state.car,next('dyno'),{quality:1.1});return state.car.power})()"); assert.ok(best > self && best / self < 1.03);
    ctx.evaluate("fitNext('intake')"); assert.ok(json(ctx, 'state.car.buildTags').includes('Self-tuned'), 'a new part tunes itself');
  }
}
{ // Bought in the shop: the money goes, the car is away two days, and it comes back converted with its rough idle gone. It survives a save.
  const ctx = setup('toranaslr5000'); ctx.evaluate("giveFault(state.car,'Rough idle');buyUpgrade('efi')");
  assert.equal(ctx.evaluate('state.money'), 86100); assert.equal(ctx.evaluate('state.workshopJob.completeDay-state.day'), 2);
  ctx.evaluate('state.day=state.workshopJob.completeDay;completeWorkshopJob()'); assert.equal(ctx.evaluate('state.owned[0].efi'), true); assert.deepEqual(json(ctx, 'state.owned[0].issueNames'), []);
  ctx.evaluate('state.car=JSON.parse(JSON.stringify(state.owned[0]));calculateBuildEffects(state.car)'); assert.ok(json(ctx, 'state.car.buildTags').includes('Sniper EFI'));
}
{ // Parts fitted before carby cars had their own stay what they were, in name, power and money, and a Haltech is already fuel injection.
  const ctx = setup('toranaslr5000'), ordinary = 1.008 * 1.025 * 1.045 * 1.065 * (1 + .012 * 3);
  ctx.evaluate("state.car.upgradeStages.intake=1;state.car.upgradeStages.ecu=3;state.car.mods=['K&N Filter','Piggyback ECU','Flash Tune','Haltech Standalone ECU'];state.car.tuneFresh=true;state.car.dynoQuality=1;state.car.tuneSignature=buildSignature(state.car);calculateBuildEffects(state.car)");
  assert.ok(Math.abs(ctx.evaluate('state.car.power/state.car.basePower') - ordinary) < 1e-9); assert.equal(ctx.evaluate('state.car.modSpend'), 5750);
  assert.match(ctx.evaluate('installedUpgradeSummary(state.car).join()'), /Intake: K&N Filter,ECU \/ Control: Haltech Standalone ECU/); assert.ok(json(ctx, 'state.car.buildTags').includes('Standalone ECU'));
  assert.equal(json(ctx, "next('efi')"), null); assert.equal(json(ctx, "next('intake').name"), 'Holley 4-barrel', 'the next step is a carby part');
  // A part paid for and in the workshop when this arrives is still what gets fitted.
  for (const [id, stage, booked] of [['toranaslr5000', 1, 'Flash Tune'], ['toyota2000gt', 1, 'Interceptor ECU'], ['toyota2000gt', 2, 'Wire-in Haltech ECU']]) {
    const g = setup(id); g.evaluate(`state.car.upgradeStages.ecu=${stage};state.car.mods=['Piggyback ECU','Interceptor ECU'].slice(0,${stage});state.workshopJob={vehicleId:state.car.uid,upgradeId:'ecu:${stage + 1}',upgradeName:'${booked}',startDay:1,completeDay:2,cost:1300};state.day=2;completeWorkshopJob()`);
    assert.match(g.evaluate('installedUpgradeSummary(state.car).join()'), new RegExp(`ECU / Control: ${booked}`)); assert.equal(g.evaluate('state.car.mods.at(-1)'), booked);
  }
}
{ // The Barra swap takes the carby, or whatever replaced it, with the old engine.
  const ctx = setup('cortinatd', 'manual'); ctx.evaluate("fitNext('intake');fitNext('intake');fitNext('ecu');fitNext('efi');fitNext('tyres')");
  assert.match(ctx.evaluate('swapHtml(state.car)'), /<dd>Sniper EFI, Ignition and Cam<\/dd>/); ctx.evaluate('fitSwap(state.car)');
  assert.equal(ctx.evaluate("'efi' in state.car"), false); assert.deepEqual(json(ctx, 'state.car.mods'), ['Good Street Tyres', 'Barra swap']); assert.deepEqual(json(ctx, 'state.car.installed'), ['tyres:1']);
  assert.equal(json(ctx, "next('ecu').name"), 'Piggyback ECU');
}
{ // A rival's copy keeps its conversion. A car that can't have one ignores it.
  const ctx = setup('mgb'); ctx.evaluate("fitNext('efi');fitNext('intake')");
  assert.ok(json(ctx, 'grudgeCar(JSON.parse(JSON.stringify(state.car))).buildTags').includes('Self-tuned')); assert.equal(ctx.evaluate("selfTunes(grudgeCar({id:'corolla',trans:'manual',efi:true}))"), false);
}
console.log('qmb-carby-cars: ok');
