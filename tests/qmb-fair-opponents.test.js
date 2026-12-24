'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Fair opponents: power limits by type of car, difficulty from the cars an event attracts, and rare sleepers with honest clues.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
const field = (respect, id, n = 34, nights = 60, seed = 9) => { const ctx = makeGameContext({ seed }); return json(ctx, `(()=>{state.respect=${respect};let out=[];for(let k=0;k<${nights};k++)for(const o of makeOpponents(${n},eventById('${id}')))out.push({id:o.id,cls:npcCarClass(carById(o.id)),x:o.power/carById(o.id).power,mods:o.mods,visible:o.visible,w:o.weight-carById(o.id).weight,pi:perfIndex({...carById(o.id),grip:carById(o.id).baseGrip}),et:simulate(o,null,true).et});return out})()`); };
const isSleeper = o => o.mods.includes('Turbo conversion');
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;

// Respect never changes the opponents.
assert.deepEqual(field(0, 'heathcote_legal'), field(400, 'heathcote_legal'), 'the same night at 0 and 400 Respect');

// Class of every car an event can draw, and the limits in every event.
const ctx = makeGameContext({ seed: 1 });
const cls = Object.fromEntries(json(ctx, 'CARS.filter(c=>c.price<34000).map(c=>[c.id,npcCarClass(c)])'));
for (const id of ['gu', 'gqpatrol', 'lc80', 'lc100']) assert.equal(cls[id], 'heavy4wd');
for (const id of ['corolla', 'lancer', 'mx5', 'civic', 'is200']) assert.equal(cls[id], 'economy');
for (const id of ['commodorev6', 'vncommodorev6', 'aufalconxr6', 'rx8', 'm3']) assert.equal(cls[id], 'ordinary');
for (const id of ['commodoresho', 'vscommodoresho', 'falconv8', 'wrx', 'evo8', 'starletgt', 'c63']) assert.equal(cls[id], 'quick');
const LIMIT = { heavy4wd: 1.15, economy: 1.15, ordinary: 1.3, quick: 1.5 };
const events = json(ctx, 'EVENT_CALENDAR.map(e=>e.id)'), pace = [], quickness = [];
for (const id of events) {
  const f = field(100, id, 60, 60);
  for (const o of f.filter(o => !isSleeper(o))) assert.ok(o.x >= 0.9 - 1e-9 && o.x <= LIMIT[o.cls] + 1e-9, `${id} ${o.id}: ${o.x.toFixed(3)}x stock is within its limit`);
  pace.push(mean(f.map(o => o.pi))); quickness.push(mean(f.map(o => o.et)));
}
for (let i = 1; i < events.length; i++) { assert.ok(pace[i] > pace[i - 1], `${events[i]} attracts quicker cars than ${events[i - 1]}`); assert.ok(quickness[i] < quickness[i - 1], `${events[i]} is a quicker field than ${events[i - 1]}`); }
assert.equal(ctx.evaluate('npcPowerLevel(carById("gu"),9)'), 1.15, 'the limit holds for any build level');

// Sleepers: rare, only unlikely cars, much more power, and the clues say so. Nobody else gets those clues.
const heath = field(0, 'heathcote_legal', 34, 400), sleepers = heath.filter(isSleeper);
const rate = sleepers.length / 400; assert.ok(rate > 0.1 && rate < 0.6, `about one Heathcote night in four has a sleeper (${rate})`);
for (const o of sleepers) { assert.ok(['heavy4wd', 'economy'].includes(o.cls)); assert.ok(o.x >= 1.55 && o.x <= 1.8 + 1e-9); assert.ok(o.w <= -25); assert.match(o.visible, /turbo conversion, stripped interior/); }
assert.ok(heath.filter(o => !isSleeper(o)).every(o => !/turbo conversion|stripped interior/.test(o.visible)));

// The slip that prompted this: an ordinary Patrol at Heathcote does not run 13s.
assert.ok(Math.min(...heath.filter(o => o.id === 'gu' && !isSleeper(o)).map(o => o.et)) > 14.5);

// Every weighted pick is one random draw and can return any car in the pool.
const picks = json(makeGameContext({ seed: 3 }), `(()=>{let pool=CARS.filter(c=>c.price<34000),before=Math.calls,seen=new Set();for(let i=0;i<20000;i++)seen.add(pickFieldCar(pool,2).id);return {draws:Math.calls-before,seen:seen.size,pool:pool.length}})()`);
assert.equal(picks.draws, 20000); assert.equal(picks.seen, picks.pool);
console.log('qmb-fair-opponents: ok');
