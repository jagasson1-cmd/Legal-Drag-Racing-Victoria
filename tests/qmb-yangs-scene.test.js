const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The You Yangs road goes past at the car's real speed, whatever the screen. Presentation only.
const source = fs.readFileSync(path.join(__dirname, '../js/systems/yangs-scene.js'), 'utf8'), box = vm.createContext({});
vm.runInContext(source + '\nObject.assign(this,{YY_ROAD,yyDrawRoad,yyLean,yyWind,yyWindLevel})', box);
assert.doesNotMatch(source, /Math\.random|localStorage|\bstate\b\./, 'no random numbers and nothing saved');

function draw(o, W = 390, H = 480) {
  const calls = [], texts = [], ctx = { fillStyle: '', globalAlpha: 1, createLinearGradient: () => ({ addColorStop() {} }), fillText: (t, x) => texts.push([t, x]) };
  for (const k of ['clearRect', 'beginPath', 'moveTo', 'lineTo', 'ellipse', 'fill']) ctx[k] = (...a) => a.forEach(n => assert.ok(Number.isFinite(n), k));
  ctx.fillRect = (x, y, w, h) => { for (const n of [x, y, w, h]) assert.ok(Number.isFinite(n)); assert.ok(ctx.globalAlpha > 0 && ctx.globalAlpha <= 1); calls.push({ c: ctx.fillStyle, x, w }); };
  box.yyDrawRoad(ctx, W, H, Object.freeze({ car: 240, metres: 0, speed: 0, lean: 0, ...o })); return { calls, texts };
}
const dash = o => draw(o).calls.filter(c => c.c === '#e4dfca').map(c => ({ mid: c.x + c.w / 2, w: c.w })), scale = 240 / box.YY_ROAD.car;
// One metre of travel moves the centre line one metre at its own depth, and its paint is three metres long.
assert.ok(Math.abs(dash({ metres: 0 })[0].w - 3 * scale * .58) < 1e-6);
const moved = (before, after, by) => before.some(x => after.some(y => Math.abs(x - y - by) < 1e-6)), mids = m => dash({ metres: m }).map(d => d.mid);
assert.ok(moved(mids(0), mids(1), scale * .58));
const near = m => draw({ metres: m }).calls.filter(c => c.c === '#efe9d2').map(c => c.x + c.w / 2); assert.ok(moved(near(0), near(1), scale * 1.11), 'the near line passes quicker still');
// Blur comes from speed: none at rest, twice as much at twice the speed.
const blur = v => dash({ speed: v })[0].w - dash({ speed: 0 })[0].w; assert.ok(blur(100) > 0 && Math.abs(blur(200) - 2 * blur(100)) < 1e-6);
// At 60 frames a second the dashes and fence posts never jump half their spacing, so nothing looks as if it runs backwards.
for (const every of [box.YY_ROAD.dash, box.YY_ROAD.fence]) assert.ok(400 / 3.6 / 60 < every / 2);
// Boards show the real distance; the last is the finish. No finish for 0-200.
assert.equal(draw({ metres: 250, speed: 200 }).texts.find(t => t[0] === '250')[1], 195);
assert.ok(draw({ metres: 1000, finish: 1000 }).texts.some(t => t[0] === 'FINISH')); assert.ok(draw({ metres: 1000 }).texts.some(t => t[0] === '1000'));
for (const [W, H] of [[336, 96], [390, 480], [736, 220]]) for (const speed of [0, 60, 420]) draw({ metres: 2999, speed, finish: 3000 }, W, H);
// The car stays well inside the frame.
for (const g of [-.34, 0, 1.2]) for (const speed of [0, 400]) { const m = {}; let at; for (let t = 0; t < 10; t += .05) at = box.yyLean(m, speed, g, t, 390); assert.ok(Math.abs(at) < 390 * .15, `${at}`); }
// Wind: silent at rest, always growing, one voice, stopped with the engine.
assert.equal(box.yyWindLevel(0).gain, 0); assert.ok(box.yyWindLevel(100).gain < .015 && box.yyWindLevel(250).gain > .08 && box.yyWindLevel(900).gain < .2);
(async () => {
  const tick = () => new Promise(r => setImmediate(r)), { audioSandbox } = require('./helpers/fake-audio'), b = audioSandbox({ seed: 5 });
  b.evaluate('refreshListings();loadGame(false)'); b.fire('pointerdown'); await tick();
  b.evaluate(`(()=>{let c=makeOwned(carById('m3'),'manual','Manual');c.uid='m3_1';state.owned=[c];state.car=c;state.activeCarId=c.uid;Object.assign(youYangsState(),{invited:true,entered:true,entryCarId:'m3_1',attempts:yyFreshAttempts()})})()`);
  const winds = () => b.audio.made.sources.filter(x => x.kind === 'buffer' && x.loop && x.stopAt === null && x.outputs.some(f => f === b.evaluate('engineAudio&&engineAudio.wind&&engineAudio.wind.filter'))).length;
  const start = async () => { b.clock.t += 1000; b.evaluate("yyPrepare('highSpeed')"); await tick(); await tick(); b.evaluate('globalThis.T=performance.now();handleYouYangsInput()'); };
  const go = until => b.evaluate(`(()=>{let n=0;while(yyRun&&!(${until})&&n++<20000){T+=1000/60;yyTick(T);if(yyRun&&yyRun.phase==='timed'&&yyRun.rpm>=shiftTarget(yyRun.car)&&!(yyRun.shiftPause>0))yyShift(yyRun)}})()`);
  await start(); go('yyRun.speed>90'); assert.equal(winds(), 1); const slow = b.evaluate('engineAudio.wind.out.gain.target'); assert.ok(b.evaluate('engineAudio.wind.out').outputs.includes(b.evaluate("QmbAudio.bus('engine')")), 'the Sound panel governs it');
  go('yyRun.speed>200'); assert.equal(winds(), 1); assert.ok(b.evaluate('engineAudio.wind.out.gain.target') > slow * 3);
  b.evaluate('globalThis.last=engineAudio.wind;globalThis.ended=0;(s=>last.stop=()=>{ended++;s()})(last.stop)'); go('false'); assert.equal(b.evaluate('yyRun'), null); assert.equal(b.evaluate('ended'), 1, 'it stops with the run');
  console.log('You Yangs road: checks passed');
})().catch(e => { console.error(e); process.exit(1); });

// Avalon's tarmac uses the same scale and blur, with only runway things on it.
{ const av = vm.createContext({}); vm.runInContext(['avalon-scene.js', 'yangs-scene.js'].map(f => fs.readFileSync(path.join(__dirname, '../js/systems', f), 'utf8')).join('\n') + '\nthis.tar=avDrawTar', av);
  const joints = (road, blur) => { const out = [], ctx = { clearRect() {}, fillRect(x, y, w, h) { for (const n of [x, y, w, h]) assert.ok(Number.isFinite(n)); assert.ok(this.globalAlpha > 0 && this.globalAlpha <= 1); if (this.fillStyle === '#15171b') out.push([x + w / 2, w]); } }; av.tar(ctx, 390, 160, { road, x: m => 195 + (m - road) * 48, s: 48, blur }); return out; };
  const a = joints(300, 0), b = joints(301, 0); assert.ok(Math.abs(a[0][0] - b[0][0] - 48) < 1e-6, 'a metre is a metre'); assert.ok(Math.abs(joints(300, 60)[0][1] - a[0][1] - 60) < 1e-6, 'blur widens it'); joints(1609, 90); joints(0, 0); }
