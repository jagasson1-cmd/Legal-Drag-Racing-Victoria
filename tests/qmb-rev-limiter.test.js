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

// Drag strip: two seconds of the same missed shift cost the same at 30, 60, 90 and 120 Hz, and 60 Hz is unchanged.
const strip = hz => json(`(()=>{let c=build(carById('m3'));liveRun={playerCar:c,rivalCar:c,playerBase:{et:13,trap:170,launchMod:1,launchProfile:null},rival:{et:13,trap:170},rivalReaction:0,rivalLaunchAt:0,greenAt:0,greenScheduledAt:0,start:1000,gear:1,penalty:0,shiftEvents:[],playerCanShift:true,finished:false,playerFinish:null,gVals:[],limiterTime:0,lastTickAt:null};
  for(let i=1;i<=${hz * 6};i++)tickLiveRace(1000+i*1000/${hz});let out={lost:liveRun.penalty,on:liveRun.limiterTime};liveRun=null;return out})()`);
const at60 = strip(60); assert.ok(at60.on > 2, 'on the limiter for a good while');
assert.ok(Math.abs(at60.lost - Math.round(at60.on * 60) * .006) < 1e-6, '60 Hz loses what it always did');
for (const hz of [30, 90, 120]) assert.ok(Math.abs(strip(hz).lost - at60.lost) < .02, `${hz} Hz: ${strip(hz).lost}, 60 Hz: ${at60.lost}`);
console.log(`Rev limiter checks passed. ${checked} You Yangs runs unchanged; ${at60.on.toFixed(2)} s on the limiter costs ${at60.lost.toFixed(2)} s.`);
