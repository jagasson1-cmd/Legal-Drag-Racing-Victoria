const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// The rev limiter: no drive past the redline at the You Yangs, and the same loss on the drag strip at any screen refresh rate.
const box = makeGameContext({ seed: 3 });
const json = e => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
box.evaluate(`refreshListings();loadGame(false);globalThis.dash=yyUpdateDashboard;yyUpdateDashboard=()=>{};
  globalThis.limited=yyPowerFactor;globalThis.unlimited=(c,rpm)=>rpm>=c.red?.35:limited(c,rpm);
  globalThis.build=(b,full,auto)=>{let c=makeOwned(b,auto||!b.manual?'auto':'manual',auto?'D':'Manual');if(full){for(const p of Object.keys(UPGRADE_PATHS))c.upgradeStages[p]=UPGRADE_PATHS[p].stages.length-1;c.tuneFresh=true;c.tuneSignature=buildSignature(c);c.dynoQuality=1.18;calculateBuildEffects(c)}return c};
  // One You Yangs run through the game's own tick. hold: the highest gear the driver will use.
  globalThis.run=(c,k,hold=99)=>{let roll=k==='highSpeed',l=c.trans==='manual'?idealLaunch(c):autoIdealStall(c),max=0,t=0;
    yyRun={challenge:k,car:c,speed:roll?60:0,distance:0,elapsed:0,gear:roll?yyStartingGear(c,60):1,rpm:l,accelG:0,peakSpeed:0,peakG:0,started:true,ready:false,startLockUntil:0,lastTs:0,milestones:{},distanceSpeeds:{},shiftEvents:[],launch:l,finished:false,phase:'timed'};
    let r=yyRun,n=Math.min(hold,gearMaxes(c).length);while(r.phase==='timed'){t+=1000/60;yyTick(t);max=Math.max(max,r.rpm);if(!(c.trans==='auto'&&c.shiftMode==='D')&&r.gear<n&&r.rpm>=shiftTarget(c)&&!(r.shiftPause>0)&&r.phase==='timed')yyShift(r)}
    yyRun=null;return {value:yyRunValue(r),tier:yyTier(k,yyRunValue(r)),speed:r.speed,time:r.elapsed}}`);

// Held in one gear, the car stops at that gear's speed instead of driving through it.
for (const id of ['m3', 'wrx', 'excelx3']) for (const gear of [1, 2, 3]) {
  const [r, max] = json(`(()=>{let c=build(carById('${id}'));return [run(c,'standingKilometre',${gear}),maxSpeedInGear(c,${gear})]})()`);
  assert.ok(r.speed <= max * 1.02, `${id} held in gear ${gear}: ${r.speed} km/h, gear runs out at ${max}`);
  assert.ok(r.speed > max * .9, `${id} still reaches the top of gear ${gear}`);
}

// Runs shifted at the light are what they always were, so saved records stay fair: every car, stock and fully built, driven or in D.
let checked = 0;
for (const full of [false, true]) for (const auto of [false, true]) {
  const rows = json(`CARS.filter(b=>!${auto}||b.auto).flatMap(b=>YY_ORDER.map(k=>{let go=f=>{yyPowerFactor=f;return run(build(b,${full},${auto}),k)};let was=go(unlimited),now=go(limited);return [b.id,k,was,now]}))`);
  for (const [id, k, was, now] of rows) { checked++; assert.ok(Math.abs(was.value - now.value) < .005, `${id} ${k}: ${was.value} to ${now.value}`); assert.equal(now.tier, was.tier); }
}

// The run screen says so.
box.evaluate(`yyUpdateDashboard=dash;(()=>{let c=build(carById('m3'));yyRun={challenge:'standingKilometre',car:c,speed:60,distance:50,elapsed:3,gear:1,rpm:c.red,accelG:0,peakSpeed:60,peakG:0,milestones:{},launch:3000,phase:'timed'};yyUpdateDashboard()})()`);
assert.equal(box.element('yyShiftLight').textContent, 'LIMITER'); assert.ok(box.element('yyShiftLight').classList.contains('on'));
box.evaluate('yyRun.rpm=4000;yyUpdateDashboard()'); assert.equal(box.element('yyShiftLight').textContent, 'SHIFT'); assert.ok(!box.element('yyShiftLight').classList.contains('on'));
box.evaluate('yyRun=null');

// ---------- Drag strip ----------
// A gear that runs out stops the car accelerating: speed stays at that gear's maximum, the road keeps passing, and the time slip shows both.
// plan(gear) says how long to sit on the limiter before shifting out of a gear; Infinity never shifts, and a negative number shifts that far before it.
const pass = (id, build, plan, { hz = 60, trans = 'manual', mode = 'Manual', et, trap } = {}) => { box.context.plan = plan; return json(`(()=>{let c=makeOwned(carById('${id}'),'${trans}','${mode}');normaliseBuild(c);if(${build})for(const k in UPGRADE_PATHS)c.upgradeStages[k]=UPGRADE_PATHS[k].stages.length-1;calculateBuildEffects(c);
  let r=liveRun={playerCar:c,rivalCar:c,playerBase:{et:${et},trap:${trap},launchMod:1,launchProfile:null},rival:{et:1,trap:170},rivalReaction:0,rivalLaunchAt:0,greenAt:0,greenScheduledAt:0,start:1000,gear:1,penalty:0,shiftEvents:[],playerCanShift:${mode !== 'D'},finished:false,playerFinish:null,gVals:[],limiterTime:0,heldTime:0,heldRoad:0,heldGear:0,held:false};
  let steady={},done=null,was=finishLiveRace,top=0,bad=0,m=gearMaxes(c),i=0;finishLiveRace=t=>{done=t};while(done===null&&i++<${hz}*60){let gear=r.gear;tickLiveRace(1000+i*1000/${hz});let v=parseFloat(document.getElementById('raceSpeed').textContent),road=parseFloat(document.getElementById('playerLaneText').textContent);if(r.held&&!r.playerFinish){(steady[r.gear]=steady[r.gear]||[]).push([i/${hz},road])}if(!r.playerFinish){top=Math.max(top,v);if(v>m[r.gear-1]+.6)bad++}
    if(!r.playerFinish&&r.playerCanShift&&r.gear<m.length&&r.gear===gear){let p=plan(r.gear);if(p>=0?r.heldGear>=p&&r.held:v>=m[r.gear-1]*(1+p)){r.gear++;r.heldGear=0;r.held=false}}}
  finishLiveRace=was;liveRun=null;return {et:done,trap:r.playerFinish&&r.playerFinish.trap,top,bad,limiter:r.limiterTime,rpm:r.playerFinish&&r.playerFinish.rpm,gears:m,red:c.red,steady}})()`); };
// The same pass worked out separately, a five-thousandth of a second at a time.
const slow = (gears, et, trap, plan) => { let p = 0, x = 0, t = 0, g = 0, held = 0; const dt = 1 / 5000; for (;;) { let v = trap * p ** .62; const on = v >= gears[g]; if (on) { v = gears[g]; held += dt; } else p += dt / et; x += v / trap * 1.62 / et * dt; t += dt; if (x >= 1) return { et: t, trap: v }; const q = plan(g + 1); if (g < gears.length - 1 && (q >= 0 ? on && held >= q : v >= gears[g] * (1 + q))) { g++; held = 0; } } };
const cars = [['corolla', false, 17.05, 138], ['falconxr6', false, 15.71, 154], ['silvia', false, 13.33, 165], ['evo8', true, 10.44, 191], ['m5', true, 9.16, 213]];
for (const [id, full, et, trap] of cars) {
  // A clean pass is exactly the pass it always was, at any refresh rate.
  for (const hz of [30, 60, 144]) { const r = pass(id, full, () => -.1, { hz, et, trap }); assert.equal(r.et, et, `${id} clean at ${hz} Hz`); assert.equal(r.trap, trap); assert.equal(r.limiter, 0); }
  // Left in first: no faster than first gear goes, at the line as well, and the engine is at its red line.
  const first = pass(id, full, () => Infinity, { et, trap }); assert.equal(first.trap, first.gears[0], id); assert.equal(first.top, first.gears[0]); assert.equal(Math.round(first.rpm), first.red); assert.ok(first.et > et + 6, `${id} left in first: ${first.et}`);
  // Sitting on the limiter the distance counts up at one steady rate.
  const s = first.steady[1], third = Math.floor(s.length / 3), rate = (a, b) => (s[b][1] - s[a][1]) / (s[b][0] - s[a][0]); assert.ok(Math.abs(rate(0, third) / rate(2 * third, s.length - 1) - 1) < .03, `${id}: steady on the limiter`);
  for (const [name, plan] of [['first', () => Infinity], ['second', g => g < 2 ? -.1 : Infinity], ['.3 s late every time', () => .3], ['1 s late out of first', g => g === 1 ? 1 : -.1]]) {
    const r = pass(id, full, plan, { et, trap }), check = slow(r.gears, et, trap, plan); assert.equal(r.bad, 0, `${id} ${name}: never above the gear`); assert.ok(Math.abs(r.et - check.et) < .06 && Math.abs(r.trap - check.trap) < 1, `${id} ${name}: ${r.et.toFixed(2)} @ ${r.trap.toFixed(0)}, worked out ${check.et.toFixed(2)} @ ${check.trap.toFixed(0)}`);
  }
  // Every refresh rate agrees, and an ordinary late shift costs about what it did before (.36 s for each second).
  const at = hz => pass(id, full, g => g < 2 ? -.1 : Infinity, { hz, et, trap }).et; for (const hz of [30, 90, 144]) assert.ok(Math.abs(at(hz) - at(60)) < .02, `${id} at ${hz} Hz`);
  const late = pass(id, full, () => .3, { et, trap }), cost = (late.et - et) / late.limiter; assert.ok(cost > .28 && cost < .5, `${id}: ${cost.toFixed(2)} s for each second`);
}
// An automatic in Drive shifts before the limiter, even on a slow screen.
for (const hz of [10, 60]) { const r = pass('m3', false, () => Infinity, { hz, trans: 'auto', mode: 'D', et: 13, trap: 170 }); assert.equal(r.et, 13); assert.equal(r.limiter, 0); }
// Distance as drawn agrees with the slip: at the 1/8 mile time a car is halfway, and it is still far short of that halfway through its time.
assert.ok(Math.abs(box.evaluate('distanceForRun(.64)') - 201) < 8); assert.ok(box.evaluate('distanceForRun(.5)') < 135); assert.deepEqual([box.evaluate('distanceForRun(0)'), box.evaluate('distanceForRun(1)')], [0, 402]);
console.log(`Rev limiter checks passed. ${checked} You Yangs runs unchanged; ${cars.length} cars checked on the strip.`);
