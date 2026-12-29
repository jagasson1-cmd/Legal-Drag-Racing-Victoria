const assert = require('node:assert/strict');
const { audioSandbox } = require('./helpers/fake-audio');
const tick = () => new Promise(r => setImmediate(r));

// Avalon's sound: its own airfield, and the other car's engine, which only ever plays with the player's.
const visit = async (opts = {}) => {
  const box = audioSandbox({ seed: 5, ...opts }); box.evaluate('AVALON.enabled=true;refreshListings();loadGame(false)'); box.fire('pointerdown'); await tick();
  box.evaluate(`(()=>{let c=makeOwned(carById('m3'),'manual','Manual');c.uid='m3_1';state.owned=[c];state.car=c;state.activeCarId=c.uid;Object.assign(state,{respect:300,money:20000,garageCapacity:5});Object.assign(youYangsState(),{invited:true,visits:2,introJourneyDone:true,tiers:{standingKilometre:'silver',highSpeed:'gold',acceleration:'silver'}});render();state.specialEventPrestige.avalon.nextInviteDay=state.day;render();show('avalon');avEnter('m3_1');avSession().field[0]={id:'av_930',early:0}})()`);
  await tick(); return box;
};
const start = async box => { box.clock.t += 1000; box.evaluate('avPrepare()'); await tick(); await tick(); box.evaluate('globalThis.T=performance.now();handleYouYangsInput()'); };
const go = (box, until) => box.evaluate(`(()=>{let n=0;while(yyRun&&!(${until})&&n++<20000){T+=1000/60;yyTick(T);if(yyRun&&yyRun.phase==='timed'&&yyRun.rpm>=shiftTarget(yyRun.car)&&!(yyRun.shiftPause>0))yyShift(yyRun)}})()`);
const running = box => box.audio.made.sources.filter(s => s.kind === 'oscillator' && s.startAt !== null && s.stopAt === null).length;

(async () => {
  const box = await visit();
  assert.equal(box.evaluate('QmbAudio.debug().wanted'), 'venue_avalon'); const events = box.evaluate('QmbAudio.debug().events'); for (const v of ['gull', 'aircraft', 'radio']) assert.ok(events.includes(v), v); for (const v of ['pa', 'cheer']) assert.ok(!events.includes(v), 'a private day has no crowd');
  // A quarter of an hour in the pits: gulls and aircraft come and go, and every one ends.
  box.advance(900); assert.equal(running(box), 0); box.evaluate("show('garage')"); assert.equal(box.evaluate('QmbAudio.debug().wanted'), 'garage'); box.evaluate("show('avalon')");

  // Two engines once the cars leave, both on the engine bus so the Sound panel governs them.
  await start(box); assert.equal(box.evaluate('!!engineAudio.other'), false); go(box, 'yyRun.distance>5'); assert.equal(running(box), 4);
  assert.ok(box.evaluate('engineAudio.other.pan').outputs.includes(box.evaluate("QmbAudio.bus('engine')")));
  const level = () => box.evaluate('engineAudio.other.out.gain.target'), pan = () => box.evaluate('engineAudio.other.pan.pan.target'), settle = until => { go(box, until); box.ctx().currentTime += 1; go(box, 'yyRun.n2=(yyRun.n2||0)+1,yyRun.n2%4===0'); };
  settle('yyRun.distance>60'); const close = level(); assert.ok(close > .02 && close < box.evaluate('engineAudio.master.gain.target') * .7, `quieter than the player's: ${close}`);
  // Wind joins the two engines, on the same bus.
  assert.ok(box.evaluate('engineAudio.wind.out').outputs.includes(box.evaluate("QmbAudio.bus('engine')"))); const calm = box.evaluate('engineAudio.wind.out.gain.target');
  // It fades as the gap grows, and comes from the side the car is on.
  settle('yyRun.distance>250'); assert.ok(box.evaluate('yyRun.rival.distance>yyRun.distance') && pan() > 0, 'ahead, on the right'); settle('yyRun.distance>1200'); assert.ok(pan() < -.7, 'behind, on the left'); assert.ok(level() < close * .5);
  assert.ok(box.evaluate('engineAudio.wind.out.gain.target') > calm * 3); box.evaluate('globalThis.gusts=0;(w=>{let was=w.stop;w.stop=()=>{gusts++;was()}})(engineAudio.wind)');
  go(box, "yyRun.phase==='shutdown'"); go(box, 'yyRun.shutdownElapsed>1'); assert.equal(running(box), 4); go(box, 'false'); assert.equal(box.evaluate('yyRun'), null); assert.equal(running(box), 0, 'both stop with the run'); assert.equal(box.evaluate('gusts'), 1, 'and so does the wind');
  // Leaving part way, backing out before launch, and muting: never an engine left behind.
  await start(box); go(box, 'yyRun.distance>100'); assert.equal(running(box), 4); box.evaluate("show('garage')"); assert.equal(running(box), 0);
  box.evaluate("show('avalon');avPrepare()"); await tick(); await tick(); box.evaluate('yyQuit()'); assert.equal(running(box), 0);
  box.evaluate('QmbAudio.setMuted(true)'); box.flushTimeouts(); await start(box); go(box, 'false'); assert.equal(running(box), 0, 'muted'); assert.ok(box.evaluate('avSession().results.length') >= 2, 'and the run still counts');
  // No Web Audio: the visit plays on in silence.
  const none = await visit({ noAudio: true }); await start(none); go(none, 'false'); assert.equal(none.evaluate('avSession().results.length'), 1);
  // The You Yangs keeps its own sound and has one engine.
  const yy = await visit(); yy.evaluate("avLeave(false);Object.assign(youYangsState(),{entered:true,entryCarId:'m3_1'});show('youYangs')"); assert.equal(yy.evaluate('QmbAudio.debug().wanted'), 'venue_you_yangs'); yy.evaluate("yyPrepare('standingKilometre')"); await tick(); await tick(); yy.evaluate('globalThis.T=performance.now();handleYouYangsInput()'); go(yy, 'yyRun.distance>100'); assert.equal(running(yy), 2);
  console.log('Avalon sound checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
