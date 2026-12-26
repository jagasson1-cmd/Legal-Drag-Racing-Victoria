const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// The standing mile gives the same time whatever the screen does, and the time is the moment the car crosses the line.
const box = makeGameContext({ seed: 3 });
const json = e => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
box.evaluate(`refreshListings();loadGame(false);
  globalThis.car=(id,auto)=>{let b=carById(id);return makeOwned(b,auto||!b.manual?'auto':'manual',auto?'D':'Manual')};
  // frames: seconds per frame, repeated. shifts: the times the driver shifts; without them, at the light.
  globalThis.mile=(c,frames,shifts=null)=>{let r=avMileRun(c),i=0,n=0;while(!avAdvance(r,frames[i++%frames.length])){let auto=c.trans==='auto'&&c.shiftMode==='D';
    if(shifts){if(n<shifts.length&&r.elapsed>=shifts[n]-1e-6){n++;yyShift(r)}}else if(!auto&&r.rpm>=shiftTarget(c)&&!(r.shiftPause>0))yyShift(r)}
    return {...r.finish,shifts:r.shiftEvents.map(x=>x.time),distance:r.distance}}`);
assert.equal(box.evaluate('AVALON.mileMetres'), 1609.344);
const before = box.evaluate('JSON.stringify([state,yyRun])');

// Every automatic in D: identical at 30, 60, 90, 120 and 144 Hz and on an uneven phone.
const RATES = { 30: [1 / 30], 60: [1 / 60], 90: [1 / 90], 120: [1 / 120], 144: [1 / 144], uneven: [.0167, .0083, .0334, .0111, .07] };
const autos = json('CARS.filter(b=>b.auto).map(b=>b.id)');
for (const id of autos) {
  const base = json(`mile(car('${id}',true),[1/60])`);
  for (const [name, f] of Object.entries(RATES)) { const x = json(`mile(car('${id}',true),${JSON.stringify(f)})`); assert.ok(Math.abs(x.time - base.time) < 1e-6 && Math.abs(x.speed - base.speed) < 1e-6, `${id} at ${name}: ${x.time} vs ${base.time}`); }
}
// A manual driver shifting at the same moments gets the same time too.
for (const id of ['excelx3', 'wrx', 'm3']) {
  const at = json(`mile(car('${id}'),[1/30])`).shifts, times = Object.keys(RATES).filter(k => ['30', '60', '120'].includes(k)).map(k => json(`mile(car('${id}'),${JSON.stringify(RATES[k])},${JSON.stringify(at)})`).time);
  assert.ok(Math.max(...times) - Math.min(...times) < 1e-6, `${id}: ${times}`);
}

// Believable times, slow to quick, and the step is fine enough: ten times finer moves them by less than 0.02 s.
for (const [id, time] of [['excelx3', 45.9], ['wrx', 38], ['m3', 33.28], ['m5', 30.76]]) {
  const x = json(`mile(car('${id}'),[1/60])`); assert.ok(Math.abs(x.time - time) < .06, `${id}: ${x.time}`);
  const fine = json(`(()=>{let s=AVALON.stepSeconds;AVALON.stepSeconds=s/10;let x=mile(car('${id}'),[1/60]);AVALON.stepSeconds=s;return x})()`);
  assert.ok(Math.abs(x.time - fine.time) < .02, `${id}: ${x.time}, finer ${fine.time}`);
}
// The time belongs to the line, not to the step that passed it.
{
  const x = json(`(()=>{let c=car('m5',true),r=avMileRun(c),d,t;while(!r.finish){d=r.distance;t=r.elapsed;avAdvance(r,AVALON.stepSeconds)}return {d,t,after:[r.distance,r.elapsed],finish:r.finish}})()`);
  assert.ok(x.d < 1609.344 && x.after[0] >= 1609.344); assert.ok(x.finish.time > x.t && x.finish.time <= x.after[1] + 1e-9);
  assert.ok(Math.abs(x.d + (x.after[0] - x.d) * (x.finish.time - x.t) / (x.after[1] - x.t) - 1609.344) < 1e-6);
}
// A locked phone pauses the run instead of running it on; a finished run stays finished; a car that never arrives has no time.
assert.ok(json(`(()=>{let r=avMileRun(car('m5',true));avAdvance(r,1);let t=r.elapsed;avAdvance(r,60);return r.elapsed-t})()`) <= .101);
assert.equal(box.evaluate(`(()=>{let r=avMileRun(car('m5',true));while(!avAdvance(r,.05));let was=JSON.stringify(r.finish);avAdvance(r,.05);return JSON.stringify(r.finish)===was})()`), true);
assert.equal(json(`(()=>{let r=avMileRun(car('beetle1600'));r.car.power=1;while(!avAdvance(r,.1));return r.finish})()`).time, null);
// Held in first, the limiter counts.
{ const [x, max] = json(`(()=>{let c=car('m3');return [mile(c,[1/60],[]),maxSpeedInGear(c,1)]})()`); assert.ok(x.time > 85 && x.speed <= max * 1.02, `${x.time} s at ${x.speed}`); }

// Nothing else is touched, and nothing in the game starts one yet.
assert.equal(box.evaluate('JSON.stringify([state,yyRun])'), before);
assert.doesNotMatch(box.src.scripts.find(s => s.name === 'inline').source, /\bav(MileRun|Advance)\(/);
console.log(`Standing mile checks passed. ${autos.length} automatics match at every frame rate.`);
