const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Who whines, and how loudly: supercharged cars only, more with intake, exhaust and ECU work, and Fox's VL above them all.
const c = makeGameContext({ seed: 3 });
const level = x => c.evaluate(`blowerLevel(${x})`);
assert.equal(level('null'), 0);
assert.deepEqual(JSON.parse(c.evaluate("JSON.stringify(CARS.filter(x=>blowerLevel(x)>0).map(x=>x.id).sort())")), ['fpvgtp', 'is200tte', 'tmr380']);
for (const id of ['fpvgtp', 'is200tte', 'tmr380']) {
  const at = s => level(`{...carById('${id}'),upgradeStages:${JSON.stringify(s)}}`);
  assert.equal(level(`carById('${id}')`), 1); assert.equal(at({}), 1);
  let last = 1;
  for (const s of [{ intake: 1 }, { intake: 1, exhaust: 1 }, { intake: 2, exhaust: 2, ecu: 1 }, { intake: 3, exhaust: 3, ecu: 3 }]) { assert.ok(at(s) > last); last = at(s); }
  assert.equal(at({ tyres: 4, diff: 3, weight: 3, transmission: 3 }), 1, 'only engine work makes it louder');
  assert.ok(last < 2, 'a full build stays under Fox\'s');
}
assert.equal(level("{...carById('wrx'),upgradeStages:{intake:3,exhaust:3,ecu:3}}"), 0, 'a turbo car has no blower');
const fox = JSON.parse(c.evaluate("JSON.stringify(SPONSOR.cars.find(x=>x.builds).builds.map(b=>blowerLevel(b.spec)))"));
assert.deepEqual(fox, [0, 0, 2, 2.5, 2.5]);
console.log('supercharger whine ok');
