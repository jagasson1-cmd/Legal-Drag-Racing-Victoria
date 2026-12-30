const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// The everyday cars: complete data, believable times, buyable, and drawn. CAR_TURNOUT keeps 4WDs the odd few at events.
const box = makeGameContext({ seed: 1 });
box.evaluate('refreshListings();loadGame(false)');
const json = e => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
const gearing = json('GEARING');
const ids = ['excelx3', 'barinasb', 'laserkj', 'pulsarn15', 'camrysxv20', 'magnatj', 'hilux2wd', 'beetle1600'];
const cars = json('CARS'), tech = json('TECH_DATA'), stall = json('STALL_RPM'), profiles = json('CAR_PROFILES'), shapes = json('Object.keys(CAR_SHAPES)');
const fields = ['id', 'name', 'cat', 'type', 'price', 'weight', 'power', 'torque', 'drive', 'aero', 'manual', 'auto', 'gears', 'red', 'peak', 'band', 'asp', 'baseGrip', 'upgradeMult', 'reliability', 'engine', 'disp'];
for (const id of ids) {
  const c = cars.find(x => x.id === id), t = tech[id], g = gearing[id];
  for (const f of fields) assert.ok(f in c, `${id} missing ${f}`);
  assert.ok(c.price < 10000 && c.band[0] < c.band[1] && c.band[1] <= c.red && c.peak <= c.red, id);
  assert.equal(!!t.manualMax, c.manual, id); assert.equal(!!t.autoMax, c.auto, id); assert.equal(!!stall[id], c.auto, id);
  if (c.manual) assert.equal(t.manualMax.length, c.gears, id);
  // Gear speeds come from the published ratios: road speed at the redline through the final drive and tyre.
  for (const k of ['manual', 'auto']) if (g[k]) g[k].slice(0, -1).forEach((x, i) => assert.ok(Math.abs(t[k + 'Max'][i] * x * g[k].at(-1) / (c.red * t.tyreDia * .0254 * Math.PI * .06) - 1) < .02, `${id} ${k} ${i + 1}`));
  for (const g of [t.manualMax, t.autoMax]) if (g) assert.ok(g.every((v, i) => !i || v > g[i - 1]), id);
  assert.ok(shapes.includes(profiles[id][0]), `${id} is drawn`);
  for (const trans of ['manual', 'auto']) if (c[trans]) {
    const runs = json(`Array.from({length:40},()=>simulate(makeOwned(carById('${id}'),'${trans}'),null,true).et)`);
    assert.ok(runs.every(x => x > 14.5 && x < 23), `${id} ${trans}: ${Math.min(...runs)} to ${Math.max(...runs)}`);
  }
}
const drawn = [...cars, ...json('BUILT_CARS')];
assert.ok(Object.keys(profiles).length === drawn.length && drawn.every(c => profiles[c.id]), 'every car has a drawing');
const turnout = json('CAR_TURNOUT');
for (const [id, v] of Object.entries(turnout)) assert.ok(cars.some(c => c.id === id) && v > 0 && v <= 3, id);
// A busy local night: few 4WDs, plenty of everyday cars, nothing from the collector end.
const field = json(`(()=>{let o=[];for(let i=0;i<80;i++)o.push(...makeOpponents(34,eventById('heathcote_legal')).map(x=>x.id));return o})()`);
const share = f => field.filter(id => f(cars.find(c => c.id === id))).length / field.length;
assert.ok(share(c => c.drive === '4WD') < .05 && share(c => c.drive === '4WD') > 0, '4WDs are the odd few');
assert.ok(share(c => ids.includes(c.id)) > .15 && share(c => ids.includes(c.id)) < .5);
assert.equal(share(c => c.price >= 34000), 0);
// Gearbox faults: only on the right gearbox, cost a little time, and the first gearbox upgrade cures them.
const listed = json(`(()=>{let o=[];for(let i=0;i<1500;i++){let l=makeListing(choice(CARS));o.push([l.trans,l.issues.map(x=>x.name)])}return o})()`);
for (const [trans, names] of listed) { assert.ok(!(trans === 'manual' && names.includes('Old auto fluid')), 'no auto fluid in a manual'); assert.ok(!(trans === 'auto' && names.includes('Tired clutch')), 'no clutch fault in an auto'); }
for (const [trans, fault] of [['manual', 'Tired clutch'], ['auto', 'Old auto fluid']]) {
  assert.ok(listed.some(x => x[0] === trans && x[1].includes(fault)), `${fault} still turns up`);
  const t = (names, stage, tr = trans) => box.evaluate(`(()=>{let r=Math.random;Math.random=()=>.4;try{let c=makeOwned(carById('commodorev6'),'${tr}');c.issueNames=${JSON.stringify(names)};c.upgradeStages.transmission=${stage};calculateBuildEffects(c);return simulate(c,{launch:2200,style:'${tr === 'manual' ? 'slip' : 'brake stall'}',noShift:true}).et}finally{Math.random=r}})()`);
  const cost = t([fault], 0) - t([], 0);
  assert.ok(cost > .08 && cost < .25, `${fault}: ${cost}`);
  assert.equal(t([fault], 1), t([], 1), 'cured by the first gearbox upgrade');
  const other = trans === 'manual' ? 'auto' : 'manual';
  assert.equal(t([fault], 0, other), t([], 0, other), 'an old mismatched fault does nothing');
}
console.log('Everyday car checks passed.');
