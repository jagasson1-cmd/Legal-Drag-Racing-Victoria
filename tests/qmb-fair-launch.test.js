'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Fair launch: a driver is judged against what the fitted converter can reach, never against an unreachable target.
const ctx = makeGameContext({ seed: 11 });
const json = code => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));

// Every automatic, at every transmission stage: full stall is never called a soft launch or told to raise the rpm.
const rows = json(`CARS.filter(c=>c.auto).flatMap(c=>[0,1,2,3].map(stage=>{
  let x=makeOwned(c,'auto','D');x.upgradeStages={...(x.upgradeStages||{}),transmission:stage};calculateBuildEffects(x);
  let launch=converterStall(x),base=simulate(x,{style:'brake stall',launch,noShift:true},false);
  let report=launchReportForRun({playerCar:x,playerBase:base,launch,style:'brake stall'});
  return {id:c.id,stage,launch,feedback:base.feedback,headline:report.headline,detail:report.detail,message:report.issue&&report.issue.message};
}))`);
assert.ok(rows.length > 150, 'covers every automatic');
for (const r of rows) {
  assert.doesNotMatch(r.feedback, /left soft/, `${r.id} stage ${r.stage}: full stall is not a soft launch`);
  assert.doesNotMatch(String(r.message), /Raise the launch rpm/, `${r.id} stage ${r.stage}: no impossible advice`);
}
const v6 = rows.find(r => r.id === 'commodorev6' && r.stage === 0);
assert.match(v6.detail, /close to this converter's limit/, 'a limited stock converter is explained');

// Backing right off is still a driver fault, and the advice is then achievable.
const lazy = json(`(()=>{let x=makeOwned(CARS.find(c=>c.id==='commodorev6'),'auto','D');calculateBuildEffects(x);let base=simulate(x,{style:'brake stall',launch:1200,noShift:true},false);return launchReportForRun({playerCar:x,playerBase:base,launch:1200,style:'brake stall'})})()`);
assert.equal(lazy.headline, 'Bogged launch');
assert.match(lazy.detail, /1,000 rpm below/, 'measured against the reachable 2,200 rpm');

// A higher-stall converter still softens the launch less than the stock one.
assert.ok(json(`(()=>{let c=CARS.find(c=>c.id==='commodorev6'),m=n=>{let x=makeOwned(c,'auto','D');x.upgradeStages={...(x.upgradeStages||{}),transmission:n};calculateBuildEffects(x);return launchPhysics(x,{style:'brake stall',launch:converterStall(x)}).launchMod};return m(3)<m(0)})()`));

// The stall slider only shows rpm values it can use, from idle, never above the converter.
for (const [rpm, id, want] of [[2200, 'commodorev6', 2200], [2199, 'commodorev6', 2150], [850, 'commodorev6', 850], [100, 'commodorev6', 850], [2400, 'golfgti', 2400]]) {
  assert.equal(json(`stallStep(${rpm},makeOwned(CARS.find(c=>c.id==='${id}'),'auto','D'))`), want);
}

// Opponent cards: honest pace labels and the gearbox.
const labels = json(`(()=>{state.car=makeOwned(CARS.find(c=>c.id==='commodorev6'),'auto','D');calculateBuildEffects(state.car);
  return [.8,1,1.3].map(r=>{let o=clone(state.car);o.power*=r;return opponentPaceLabel(o)})})()`);
assert.deepEqual(labels, ['slower on paper', 'close match on paper', 'quicker on paper']);
assert.match(ctx.evaluate("opponentBrief(makeOwned(CARS.find(c=>c.id==='commodorev6'),'manual'))"), /\/ Manual$/);
console.log('qmb-fair-launch: ok');
