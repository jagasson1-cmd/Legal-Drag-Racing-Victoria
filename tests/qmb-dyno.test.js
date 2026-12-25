const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Dyno Tune: the figures on screen are the build's own, the best pull is what gets fitted, and the tuning rules are unchanged.
const box = makeGameContext({ seed: 3 });
box.evaluate(`refreshListings();loadGame(false);(()=>{state.money=20000;state.notifications=[];let c=makeOwned(carById('r34gtt'),'manual','manual');Object.assign(c.upgradeStages,{intake:2,exhaust:2,ecu:1});calculateBuildEffects(c);state.owned=[c];state.car=c;state.activeCarId=c.uid})();
globalThis.clock=0;performance.now=()=>clock;requestAnimationFrame=()=>1;
globalThis.pull=t=>{startDynoRun();dynoSession.targetDuration=12000;let el=document.getElementById('dynoThrottle');for(let i=0;i<2000&&dynoSession.running;i++){el.value=t;clock+=16;tickDynoRun(clock)}return dynoSession.last}`);
const json = e => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
box.evaluate(`renderDynoTune(currentUpgradeOptions(state.car).find(x=>x.tuneService))`);
const html = box.element('screen').innerHTML;
assert.match(html, /Dyno Tune/); assert.match(html, /Fit best tune \$1,200/);
box.element('dynoRunBtn'); const first = json('pull(100)');
assert.equal(first.baseline, true); assert.equal(first.quality, .98, 'first pull is capped as before');
assert.match(box.element('dynoLast').textContent, new RegExp(`^${Math.round(first.peakHp)} hp · Tune 98%$`));
const second = json('pull(92)'); assert.ok(Math.abs(second.quality - Math.min(1.18, 1.11 + .035)) < .02, `second pull ${second.quality}`);
const weak = json('pull(50)'); assert.ok(weak.quality < second.quality);
assert.equal(json('dynoSession.best.runNo'), 2, 'the best pull is kept'); assert.notEqual(box.element('dynoLast').textContent, box.element('dynoBest').textContent);
// Torque belongs to this engine, not to a divide by a low rpm.
const stock = json("carById('r34gtt').torque"); for (const r of [first, second]) assert.ok(r.peakTorque > stock && r.peakTorque < stock * 1.35, `torque ${r.peakTorque}`);
box.evaluate('acceptDynoTune()');
assert.ok(Math.abs(box.evaluate('state.car.power') - second.peakHp) < 1e-6, 'the car makes the power the dyno showed');
assert.equal(box.evaluate('state.car.dynoQuality'), second.quality); assert.equal(box.evaluate('state.money'), 18800);
// A better pull is never drawn under a worse one: what is on screen during a pull is what the finished curve says.
{
  const b2 = makeGameContext({ seed: 3 });
  b2.evaluate(`refreshListings();loadGame(false);(()=>{state.money=20000;let c=makeOwned(carById('r34gtt'),'manual','manual');Object.assign(c.upgradeStages,{intake:2,exhaust:2,ecu:1});calculateBuildEffects(c);state.owned=[c];state.car=c;state.activeCarId=c.uid})();globalThis.clock=0;performance.now=()=>clock;requestAnimationFrame=()=>1;globalThis.pull=t=>{startDynoRun();dynoSession.targetDuration=12000;let el=document.getElementById('dynoThrottle');for(let i=0;i<2000&&dynoSession.running;i++){el.value=t;clock+=16;tickDynoRun(clock)}return dynoSession.last};renderDynoTune(currentUpgradeOptions(state.car).find(x=>x.tuneService))`);
  const j2 = e => JSON.parse(b2.evaluate(`JSON.stringify(${e})`));
  const worse = j2('pull(70)'), better = j2('pull(92)'), live = j2('dynoSession.samples');
  assert.ok(better.quality > worse.quality);
  const at = (pts, rpm) => pts.reduce((a, p) => Math.abs(p.rpm - rpm) < Math.abs(a.rpm - rpm) ? p : a).hp;
  for (let rpm = 1500; rpm < 6900; rpm += 300) { assert.ok(at(live, rpm) >= at(worse.curve, rpm) - 2.5, `${rpm}: live ${at(live, rpm)} under ${at(worse.curve, rpm)}`); assert.ok(Math.abs(at(live, rpm) - at(better.curve, rpm)) < 2.5, `${rpm}: no jump when the pull ends`); }
}
// Every car draws a sensible curve that peaks at its power.
assert.equal(box.evaluate(`CARS.filter(c=>{let v=[];for(let r=850;r<=c.red;r+=25)v.push(dynoBaseCurve(c,r));let top=Math.max(...v);return !(v.every(x=>x>0&&x<=1)&&top>.99&&v[0]<.35)}).map(c=>c.id).join()`), '');

// One menu order: Race Night first while an event is on, otherwise the race-and-build loop, with record keeping last.
const order = () => [...box.element('nav').innerHTML.matchAll(/data-screen="(\w+)"/g)].map(m => m[1]).join();
box.evaluate('state.lastEvent=null;nav()'); assert.equal(order(), 'home,event,garage,upgrades,classifieds,work,badges,social,log,season');
box.evaluate("state.lastEvent={dayAdvanced:false,over:false};nav()"); assert.ok(order().startsWith('currentEvent,home,event,garage,'));
assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '../css/base.css'), 'utf8'), /nav button\[data-screen[^{]*\{order/, 'no second order in the styles');
console.log('Dyno and menu order checks passed.');
