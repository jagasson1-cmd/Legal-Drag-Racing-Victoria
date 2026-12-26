const assert = require('node:assert/strict');
const { runCases, readExpected } = require('./helpers/golden-cases');
const { makeGameContext } = require('./helpers/game-context');

// Whole You Yangs runs match the recorded ones: every sample along the way, the number of ticks and the saved result.
function close(a, b, where) {
  if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${where}: ${a} vs ${b}`);
  if (b && typeof b === 'object') { assert.deepEqual(Object.keys(a), Object.keys(b), `${where}: fields`); for (const k of Object.keys(b)) close(a[k], b[k], `${where}.${k}`); return; }
  assert.equal(a, b, where);
}
const expected = readExpected('runs');
close(runCases(), expected, 'runs');
assert.equal(Object.keys(expected).length, 24);

// The step moves any run it is given: a second car runs a mile beside the player's, silently, without touching the player's run, the screen, the save or a random draw.
const box = makeGameContext({ seed: 3 });
box.evaluate(`refreshListings();loadGame(false);globalThis.cuts=0;engineShiftCut=()=>{cuts++};globalThis.paints=0;yyUpdateDashboard=()=>{paints++};
  globalThis.start=(id,trans,mode)=>{let c=makeOwned(carById(id),trans,mode);return {challenge:'',car:c,speed:0,distance:0,elapsed:0,gear:1,rpm:3000,accelG:0,peakSpeed:0,peakG:0,started:true,ready:false,milestones:{},distanceSpeeds:{},shiftEvents:[],launch:3000}};
  globalThis.mile=r=>{while(r.distance<1609.344&&r.elapsed<120)yyStep(r,1/60);return r};
  yyRun=start('wrx','manual','Manual');globalThis.other=start('m5','auto','D')`);
const before = box.evaluate('JSON.stringify([yyRun,state])'), draws = box.math.calls;
const other = JSON.parse(box.evaluate('JSON.stringify(mile(other))'));
assert.ok(other.distance >= 1609.344 && other.elapsed > 25 && other.elapsed < 40, `${other.elapsed} s`);
assert.ok(other.shiftEvents.length >= 4, 'an automatic in D shifts itself');
assert.equal(box.evaluate('JSON.stringify([yyRun,state])'), before); assert.equal(box.math.calls, draws);
assert.equal(box.evaluate('cuts'), 0, 'no shift sound for the other car'); assert.equal(box.evaluate('paints'), 0);
box.evaluate('yyShift(yyRun)'); assert.equal(box.evaluate('cuts'), 1, "the player's own shift still sounds");
console.log(`Run step checks passed. ${Object.keys(expected).length} recorded runs match.`);
