'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Clutch and wheelspin for the player's manual cars. Live, with a switch, and leaves rivals and automatics alone.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
const CAR = "const mk=(id,t='manual')=>makeOwned(carById(id),t,t==='manual'?'Manual':'D');";

// Switched off: the long-standing rules, to the digit.
{
  const ctx = makeGameContext({ seed: 2 });
  assert.equal(ctx.evaluate('LAUNCH.enabled+" "+LAUNCH.trial'), 'true false', 'on for everyone, with no test drive');
  ctx.evaluate('LAUNCH.enabled=false');
  const p = json(ctx, `(()=>{${CAR}return launchPhysics(mk('falconv8'),{launch:6000,style:'dump'})})()`);
  assert.ok(Math.abs(p.launchMod - (1 + 3400 / 3000 * .08 + .1)) < 1e-9); assert.equal(p.profile.spin, undefined);
}
// On: rivals and automatics are untouched, random draws included.
{
  const run = on => { const ctx = makeGameContext({ seed: 7 }); return json(ctx, `(()=>{LAUNCH.enabled=${on};${CAR}return ['falconv8','starletgt','evo8','commodorev6'].flatMap(id=>[simulate(mk(id),null,true),simulate(mk(id,carById(id).auto?'auto':'manual'),null,true),...(carById(id).auto?[simulate(mk(id,'auto'),{launch:2200,style:'brake stall',noShift:true}),simulate(mk(id,'auto'),{launch:900,style:'normal',noShift:true})]:[])])})()`); };
  assert.deepEqual(run(true), run(false));
}
const ctx = makeGameContext({ seed: 4 });
ctx.evaluate(`LAUNCH.enabled=true;${CAR.replace('const mk', 'globalThis.mk')}globalThis.manuals=CARS.filter(c=>c.manual).map(c=>mk(c.id));globalThis.mod=(c,l,s)=>launchPhysics(c,{launch:l,style:s}).launchMod`);
// Every car: a perfect launch is worth what it always was, and nothing jumps.
assert.ok(ctx.evaluate("manuals.every(c=>{let b=9;for(let l=1200;l<=c.red;l+=100)for(const s of ['slip','dump'])b=Math.min(b,mod(c,l,s));return b>=1&&b<1.01})"), 'the best launch stays within 1% of the old best');
assert.ok(ctx.evaluate("manuals.every(c=>['slip','dump'].every(s=>{for(let l=1200;l<c.red;l+=100){const a=mod(c,l,s),b=mod(c,l+100,s);if(!Number.isFinite(a)||a<1||Math.abs(a-b)>.022)return false}return true}))"), 'no cliff anywhere on the slider');
assert.ok(ctx.evaluate("manuals.every(c=>{const i=idealLaunch(c);return ['slip','dump'].every(s=>mod(c,c.red,s)>mod(c,i,s)+.01&&mod(c,1200,s)>mod(c,i,s)+.005)})"), 'redline and lugging both cost something in every car');
// Slip and dump are both worth choosing.
{
  const best = json(ctx, "manuals.map(c=>{const i=idealLaunch(c);return [c.id,mod(c,i,'dump')<mod(c,i,'slip')?'dump':'slip']})"), of = id => best.find(b => b[0] === id)[1];
  for (const id of ['falconv8', 'toranaslr5000', 'focusxr5']) assert.equal(of(id), 'slip', id);
  for (const id of ['evo8', 'r34gtr', 'beetle1600']) assert.equal(of(id), 'dump', id);
  assert.ok(best.filter(b => b[1] === 'slip').length >= 20 && best.filter(b => b[1] === 'dump').length >= 20);
}
// Better tyres help and never switch wheelspin off; more power makes it worse.
assert.ok(ctx.evaluate("(()=>{const c=mk('falconv8');let last=9;for(let g=.8;g<=1.12;g+=.02){c.grip=g;const r=launchRead(c,6000,'dump');if(r.spinLoss>last+1e-9||r.spinLoss<=0)return false;last=r.spinLoss}const a=mk('commodorev6'),b=mk('commodorev6');b.power*=1.5;return launchRead(b,4000,'dump').spinLoss>launchRead(a,4000,'dump').spinLoss})()"));
// The needle: hangs up while the tyres spin, falls when they bite, and drops at once in a bog.
{
  const needle = (l, s) => json(ctx, `(()=>{const c=mk('falconv8'),r=simulate(c,{launch:${l},style:'${s}',noShift:true});const o=[];for(let t=0;t<4;t+=.05)o.push(rpmFromSpeed(c,1,speedForRun(r.trap,progressForRun(t,r.et)),t,r.launchProfile));return {o,spin:r.launchProfile.spin}})()`);
  const spun = needle(6000, 'dump'), bog = needle(1600, 'dump');
  assert.ok(spun.spin > 1.5 && spun.o.slice(0, 20).every(r => r >= 5990), 'revs hold for the first second of spin');
  assert.ok(Math.min(...spun.o) < 5000, 'then they fall'); assert.equal(bog.spin, 0); assert.ok(bog.o[6] < 1500, 'a bog drags them down');
  for (const n of [spun, bog, needle(2600, 'slip')]) assert.ok(n.o.every(r => Number.isFinite(r) && r <= 6450));
}
// Easing off, through the real race.
function race(press, launch = 6000, style = 'dump') {
  const c = makeGameContext({ seed: 12 });
  c.evaluate(`LAUNCH.enabled=true;refreshListings();render();(()=>{let c=makeOwned(carById('falconv8'),'manual','Manual');state.owned.push(c);state.activeCarId=c.uid;state.car=c;normaliseState();state.respect=200;state.money=50000;while(daysUntil(eventById('calder_test')))state.day++;
    travelToEvent('calder_test');finishTravel();confirmArrival('race');chooseRoundOpponent(state.lastEvent.raceSlots[0]);const e=state.lastEvent;e.queueIndex=e.lineup.findIndex(x=>x.type==='player');goToMyRace();document.getElementById('launchRpm').value='${launch}';document.getElementById('launchStyle').value='${style}';startLiveRace(currentLineupEntry().opponentIndex)})()`);
  let t = c.clock.t; const to = ms => { t += ms; c.clock.t = t; c.evaluate(`tickLiveRace(${t})`); }, green = c.evaluate('liveRun.greenScheduledAt'), labels = new Set(); while (t < green + 200) to(16);
  c.evaluate(`rtLaunch(${t})`); const start = c.evaluate('liveRun.start'), et0 = c.evaluate('liveRun.playerBase.et'), left = [...press]; let n = 0;
  while (!c.evaluate('liveRun.finished') && n++ < 3000) { to(16); if (c.evaluate('liveRun.finished')) break; labels.add(c.element('touchShiftBtn').textContent);
    if (left.length && (t - start) / 1000 >= left[0]) { left.shift(); c.evaluate(`handleRaceInput(${t})`); }
    c.evaluate(`if(!liveRun.playerFinish&&liveRun.start&&${t}-liveRun.start>3000&&liveRun.gear<5&&runRpm(liveRun,(${t}-liveRun.start)/1000)>=shiftTarget(liveRun.playerCar)&&(${t}-liveRun.start)/1000-liveRun.lastShiftAt>.4)handleLiveShift()`); }
  return { et0, labels, et: c.evaluate('state.lastRace.et'), penalty: c.evaluate('liveRun.penalty'), report: json(c, 'state.lastRace.report'), shifts: json(c, 'liveRun.shiftEvents'), save: c.evaluate("JSON.stringify(state)") };
}
{
  const left = race([]), good = race([.6]), late = race([1.3]), early = race([.3]), chirp = race([], 2600, 'slip');
  assert.ok(left.labels.has('WHEELSPIN') && left.labels.has('EASE OFF')); assert.equal(chirp.labels.has('EASE OFF'), false, 'nothing to catch on a clean launch');
  assert.ok(good.et < late.et - .2 && late.et < left.et - .1 && left.et < early.et, 'good, late, never, too soon: in that order');
  assert.ok(good.et > chirp.et, 'catching it never beats a clean launch');
  assert.match(good.report.technique.launch.headline, /caught/); assert.match(left.report.technique.launch.headline, /^Wheelspin$/); assert.match(early.report.technique.launch.headline, /too soon/); assert.equal(chirp.report.technique.launch.headline, 'Clean launch');
  for (const r of [good, early, race([.6, .7]), race([race([]).report && 2.3])]) assert.ok(!r.shifts.some(s => s.type === 'doubleTap'), 'the lift is never counted as a bad shift');
  assert.ok(good.shifts.every(s => s.rpm > 4000), 'and never as an early one');
  assert.doesNotMatch(good.save, /launchProfile":\{"kind":"manual"[^}]*NaN/);
}
// A tap before the revs have come down is never a gear change, and the button never asks for one.
{
  const r = race([.35], 6000, 'slip'), q = race([.6, 1.05]);
  for (const x of [r, q]) { assert.ok(x.shifts.every(s => s.type !== 'doubleTap' && s.rpm > 4000)); assert.equal(x.shifts.length, race([]).shifts.length); }
  const c = makeGameContext(); assert.equal(c.evaluate("LAUNCH.enabled=true;(()=>{const p={kind:'manual',style:'slip',spin:0,easedAt:null,blendTime:.6};return [launchPress({playerBase:{launchProfile:p},gear:1},.4),launchPress({playerBase:{launchProfile:p},gear:1},1),launchPress({playerBase:{launchProfile:p},gear:2},.4)].join()})()"), 'true,false,false');
}
console.log('launch tests passed');
