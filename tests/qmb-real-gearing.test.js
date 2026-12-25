const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Gear speeds that come from published ratios (GEARING in js/data/vehicles.js, sources in docs/CAR_SPECS.md).
const box = makeGameContext({ seed: 1 });
box.evaluate('refreshListings();loadGame(false)');
const json = e => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
const gearing = json('GEARING'), cars = json('CARS');
const common = ['commodorev6', 'vncommodorev6', 'vscommodoresho', 'vtcommodoresho', 'commodoresho', 'vesv6', 'effalconxr6', 'aufalconxr6', 'falconxr6', 'falconxr6t', 'falconv8', 'corolla', 'civic', 'lancer', 'wrx',
  'mx5', 'golfgti', 'i30n', 'focusxr5', 'silvia', 'suprana', 'soarer', 'is200', 'monaro', 'bafairmontv8', 'starletgt', 'mr2sw20t', 'chaserjzx100', 'r33gtst', 'r34gtt', 'nissan350z', 'evo8', 'rx8'];
for (const id of common) assert.ok(gearing[id], `${id} has real gearing`);
for (const [id, boxes] of Object.entries(gearing)) {
  const c = cars.find(x => x.id === id);
  assert.ok(c, id);
  for (const [k, g] of Object.entries(boxes)) {
    assert.ok(c[k], `${id} is sold with a ${k}`);
    const ratios = g.slice(0, -1), final = g.at(-1), max = c[k + 'Max'];
    assert.ok(final > 2.4 && final < 4.8, `${id} ${k} final drive`);
    assert.ok(ratios.every((x, i) => x > .4 && x < 5 && (!i || x < ratios[i - 1])), `${id} ${k} ratios fall`);
    assert.equal(max.length, ratios.length);
    ratios.forEach((x, i) => assert.ok(Math.abs(max[i] * x * final / (c.red * c.tyreDia * .0254 * Math.PI * .06) - 1) < .02, `${id} ${k} gear ${i + 1}`));
  }
}
// Published speeds in gear for the VN Commodore S V6 manual: 64, 105, 162 and 208 km/h.
cars.find(c => c.id === 'vncommodorev6').manualMax.slice(0, 4).forEach((v, i) => assert.ok(Math.abs(v / [64, 105, 162, 208][i] - 1) < .08, `VN gear ${i + 1}: ${v}`));
// A car bought before this change uses the new gearing, and its save is left as it was.
const old = json(`(()=>{let c=makeOwned(carById('commodorev6'),'manual');c.manualMax=[60,105,155,215,285];return {gears:gearMaxes(c),saved:c.manualMax,now:carById('commodorev6').manualMax}})()`);
assert.deepEqual(old.gears, old.now);
assert.deepEqual(old.saved, [60, 105, 155, 215, 285]);
console.log('Real gearing checks passed.');
