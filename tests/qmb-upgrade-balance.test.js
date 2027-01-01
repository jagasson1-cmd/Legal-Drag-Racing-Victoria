const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Upgrade balance: every traction, gearbox and weight step pays something, none jumps, a stock car keeps its time, and
// parts pay more where the car needs them. Times are for the best launch with the random parts of a run held still.
const box = makeGameContext({ seed: 1 });
box.evaluate(`refreshListings();loadGame(false);
globalThis.styles=['slip','dump'];
globalThis.still=f=>{let r=Math.random;Math.random=()=>.4;try{return f()}finally{Math.random=r}};
globalThis.build=(id,t,st={})=>still(()=>{let c=makeOwned(carById(id),t);Object.assign(c.upgradeStages,st);c.tuneFresh=true;c.tuneSignature=buildSignature(c);calculateBuildEffects(c);return c});
globalThis.bestTime=c=>still(()=>{let e=99;if(c.trans==='manual')for(let l=1400;l<=c.red*.8;l+=50)for(let s of styles)e=Math.min(e,simulate(c,{launch:l,style:s,noShift:true}).et);else{e=simulate(c,{launch:idleRpm(c),style:'normal',noShift:true}).et;for(let l=idleRpm(c);l<=converterStall(c);l+=25)e=Math.min(e,simulate(c,{launch:l,style:'brake stall',noShift:true}).et)}return e})`);
const json = e => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
const time = (id, t, st = {}) => box.evaluate(`bestTime(build('${id}','${t}',${JSON.stringify(st)}))`);

const cars = json('CARS.map(c=>({id:c.id,manual:c.manual,auto:c.auto}))'), steps = json('Object.fromEntries(Object.keys(UPGRADE_PATHS).map(k=>[k,UPGRADE_PATHS[k].stages.length-1]))');
// True for the best launch either way, and for someone who only ever slips the clutch.
for (const style of [['slip', 'dump'], ['slip']]) { box.evaluate(`styles=${JSON.stringify(style)}`); for (const c of cars) for (const t of style.length > 1 ? ['manual', 'auto'] : ['manual']) if (c[t]) for (const base of [{}, { tyres: 2, diff: 1 }]) for (const path of ['tyres', 'diff', 'transmission', 'weight']) {
  let prev = time(c.id, t, { ...base, [path]: base[path] || 0 });
  for (let i = (base[path] || 0) + 1; i <= steps[path]; i++) {
    const now = time(c.id, t, { ...base, [path]: i }), gain = prev - now, where = `${c.id} ${t} ${path} ${i}${base.tyres ? ' with tyres' : ''}`;
    // A full spool costs reliability, and the RX-8's rotary has none to spare.
    if (!(c.id === 'rx8' && path === 'diff' && i === 3)) assert.ok(gain >= .02, `${where}: no gain (${gain.toFixed(3)})`);
    assert.ok(gain / prev <= .025, `${where}: jumps by ${gain.toFixed(2)} s`);
    prev = now;
  }
} }
box.evaluate("styles=['slip','dump']");
// The right part for the car: a strong rear-drive car gains more from tyres than a small hatch or an all-wheel-drive one.
const share = (id, t, st) => 1 - time(id, t, st) / time(id, t);
assert.ok(share('c63', 'auto', { tyres: 4 }) > 1.5 * share('corolla', 'auto', { tyres: 4 }));
assert.ok(share('r34gtt', 'manual', { tyres: 4 }) > share('wrx', 'manual', { tyres: 4 }));
// Power pays more once the tyres and diff can hold it.
const power = { intake: 3, exhaust: 3, ecu: 3 }, hook = { tyres: 4, diff: 2 };
for (const id of ['commodorev6', 'r34gtt']) {
  const alone = share(id, 'manual', power), after = 1 - time(id, 'manual', { ...power, ...hook }) / time(id, 'manual', hook);
  assert.ok(alone > .03 && after > alone + .01, `${id}: ${alone.toFixed(3)} then ${after.toFixed(3)}`);
}
// On-paper pace follows the time a build really runs, so call-ups stay fair as the car improves.
for (const id of ['corolla', 'commodorev6', 'r34gtt']) {
  const ratio = box.evaluate(`Math.pow(perfIndex(build('${id}','manual',{tyres:4,diff:2,transmission:3}))/perfIndex(build('${id}','manual')),-1/3)`), real = 1 - share(id, 'manual', { tyres: 4, diff: 2, transmission: 3 });
  assert.ok(Math.abs(ratio - real) < .01, `${id}: on paper ${ratio.toFixed(3)}, real ${real.toFixed(3)}`);
}
// Low reliability costs time gradually.
const rel = r => box.evaluate(`(()=>{let c=build('mx5','manual');c.reliability=${r};return bestTime(c)})()`);
assert.equal(rel(70), rel(95)); assert.ok(rel(69.5) - rel(70) < .03); assert.ok(rel(50) > rel(65));
console.log('Upgrade balance checks passed.');
