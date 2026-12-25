'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Speed Shop and Calendar as slim lists, and gearbox parts named for the car they go on. Stages, IDs, costs and effects are unchanged.
function setup(trans, id = 'commodorev6') {
  const ctx = makeGameContext({ seed: 4 });
  Object.assign(ctx.element('carSheet'), { showModal() { this.open = true; }, close() { this.open = false; } });
  ctx.evaluate(`state=freshState();state.guidance={...(state.guidance||{}),onboardingDismissed:true};state.money=90000;state.car=makeOwned(carById('${id}'),'${trans}');state.owned=[state.car];state.activeCarId=state.car.uid;show('upgrades')`);
  return ctx;
}
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
const gearbox = ctx => json(ctx, "currentUpgradeOptions(state.car).find(u=>u.path==='transmission')");

{ // A manual is offered clutches, an auto a shift kit and converters; both cost and do exactly what the shared part did.
  const names = { manual: ['HD Clutch', 'Performance Clutch', 'Twin Plate Clutch'], auto: ['Shift Kit', 'Mild Stall Converter', 'High Stall Converter'] }, seen = {};
  for (const trans of ['manual', 'auto']) {
    const ctx = setup(trans); seen[trans] = [];
    for (let stage = 1; stage <= 3; stage++) {
      const u = gearbox(ctx); assert.equal(u.name, names[trans][stage - 1]);
      const shared = json(ctx, `UPGRADE_PATHS.transmission.stages[${stage}]`);
      for (const k of ['cost', 'day', 'launchBonus', 'stallBonus', 'reliability', 'tag']) assert.equal(u[k], shared[k], `${trans} ${stage} ${k}`);
      seen[trans].push(u.id);
      ctx.evaluate(`applyUpgradeToCar(state.car,currentUpgradeOptions(state.car).find(u=>u.path==='transmission'))`);
      assert.match(ctx.evaluate("installedUpgradeSummary(state.car).join('|')"), new RegExp(`Transmission: ${names[trans][stage - 1]}`));
    }
    assert.match(ctx.evaluate('upgrades()'), /Transmission<\/b>[\s\S]{0,260}Top spec/);
    assert.doesNotMatch(ctx.evaluate('upgrades()'), trans === 'manual' ? /Converter|Shift Kit/ : /Clutch/);
  }
  assert.deepEqual(seen.manual, seen.auto, 'the saved part IDs do not depend on the gearbox');
}
{ // One row per part; the opened part fits it and says why when it can't.
  const ctx = setup('manual'), html = ctx.evaluate('upgrades()');
  assert.equal((html.match(/slimRow/g) || []).length, 7); assert.doesNotMatch(html, /undefined|NaN/);
  const part = path => ctx.evaluate(`partHtml(currentUpgradeOptions(state.car).find(u=>u.path==='${path}'),state.car)`);
  assert.match(part('diff'), /Car in the workshop for 1 day[\s\S]*>Install</); assert.match(part('ecu'), /Result can vary until tuned/);
  ctx.evaluate("fitPart(currentUpgradeOptions(state.car).find(u=>u.path==='tyres').id)"); assert.equal(ctx.evaluate('state.car.upgradeStages.tyres'), 1);
  assert.match(part('weight'), /disabled>Workshop used today/); assert.match(part('diff'), />Install</);
  ctx.evaluate('state.money=100'); assert.match(part('diff'), /disabled>\$1,350 short/);
  ctx.evaluate("state.money=9000;state.workshopJob={vehicleId:'x',upgradeName:'LSD',completeDay:9}"); assert.match(part('diff'), /disabled>Workshop busy/);
}
{ // A tune-sensitive part puts the dyno first; a platform that can't take the next step says so.
  const ctx = setup('auto', 'corolla'); ctx.evaluate("applyUpgradeToCar(state.car,currentUpgradeOptions(state.car).find(u=>u.path==='ecu'))");
  const html = ctx.evaluate('upgrades()'); assert.match(html, /Dyno tune needed/); assert.match(html, /No more for this car[\s\S]{0,80}Piggyback ECU/);
}
{ // Calendar: soonest first, six rows, and only today's event can be entered.
  const ctx = setup('manual'); ctx.evaluate('state.day=5');
  const html = ctx.evaluate('event()'), days = json(ctx, '[...EVENT_CALENDAR].sort((a,b)=>daysUntil(a)-daysUntil(b)).map(e=>e.id)');
  assert.deepEqual([...html.matchAll(/openEvent\('(\w+)'\)/g)].map(m => m[1]), days); assert.equal(days.length, 6);
  for (const id of days) { const h = ctx.evaluate(`eventHtml(eventById('${id}'))`), today = ctx.evaluate(`daysUntil(eventById('${id}'))===0`); assert.equal(/<button class="btn"[^>]*disabled/.test(h), !today, id); assert.doesNotMatch(h, /undefined|NaN/); }
  assert.match(ctx.evaluate("eventHtml(eventById('mildura_regional'))"), /Travel, included above<\/dt><dd>\$180/);
}
{ // A finished briefing is announced on one screen, then only the dot remains.
  const ctx = setup('manual'); ctx.evaluate("ensureDailyBriefing();state.dailyBriefing.challengeId='buy';state.notifications=[];dailyProgress('buy');render()");
  assert.equal(ctx.evaluate('pendingGuidanceNotification().type'), 'daily'); ctx.evaluate('render()'); assert.equal(ctx.evaluate('pendingGuidanceNotification().type'), 'daily', 'it stays while you are on that screen');
  ctx.evaluate("show('garage')"); assert.equal(ctx.evaluate('pendingGuidanceNotification()'), null); assert.equal(ctx.evaluate('briefingDot()'), true);
}
console.log('qmb-shop-calendar: ok');
