'use strict';
// Computer drivers in automatics back off the converter when full stall would only spin the tyres, and otherwise use all
// of it. Launches the player sets are untouched.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const g = makeGameContext({ seed: 3 });
const json = s => JSON.parse(g.evaluate(`JSON.stringify(${s})`));
g.evaluate(`globalThis.driven=(id,worn)=>{let c=makeOwned(carById(id),'auto','D');if(worn){c.grip-=.08;c.issueNames=['Worn tyres']}return c};
globalThis.held=f=>{let r=Math.random;Math.random=()=>.4;try{return f()}finally{Math.random=r}}`);

let backedOff = [];
for (const id of json('CARS.filter(c=>c.auto).map(c=>c.id)')) for (const worn of [false, true]) {
  const r = json(`held(()=>{let c=driven('${id}',${worn}),stall=converterStall(c),rpm=npcStallRpm(c),best=99;for(let l=idleRpm(c);l<=stall;l+=50)best=Math.min(best,simulate(c,{style:'brake stall',launch:l},true).et);
    return {stall,rpm,idle:idleRpm(c),full:autoLaunchRead(c,stall).wheelspin,spins:autoLaunchRead(c,rpm).wheelspin,run:simulate(c,null,true).launchProfile,et:simulate(c,null,true).et,best}})`), where = `${id}${worn ? ' on worn tyres' : ''}`;
  assert.equal(r.spins, false, `${where} hooks up`);
  assert.ok(r.rpm >= r.idle && r.rpm <= r.stall);
  if (!r.full) assert.equal(r.rpm, r.stall, `${where} still uses the whole converter`);
  else if (!worn) backedOff.push(id);
  assert.equal(r.run.startRpm, r.rpm);
  assert.ok(r.et - r.best < .75, `${where}: ${(r.et - r.best).toFixed(2)} s off its best launch`);
}
assert.deepEqual(backedOff.sort(), ['bmw335i', 'falconxr6t', 'i30n'], 'only these launch differently in stock form');

// The player still gets the launch they ask for, wheelspin included.
const asked = json(`held(()=>{let c=driven('falconxr6t');return simulate(c,{style:'brake stall',launch:converterStall(c)},false).launchProfile})`);
assert.equal(asked.startRpm, json(`converterStall(driven('falconxr6t'))`)); assert.equal(asked.wheelspin, true);

console.log('Computer launch checks passed.');
