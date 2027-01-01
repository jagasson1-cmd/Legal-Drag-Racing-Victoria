'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// The strip view is a picture of the race. It must never change one, and it can be switched off.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
// A canvas that accepts any drawing call and refuses anything that isn't a number.
const CANVAS = `(()=>{const pen=new Proxy({},{get:(o,k)=>k in o?o[k]:(...a)=>{for(const v of a)if(typeof v==='number'&&!Number.isFinite(v))throw new Error('Bad number given to '+String(k));if(k==='createLinearGradient'||k==='createRadialGradient')return {addColorStop(){}}},set:(o,k,v)=>{o[k]=v;return true}});
  const real=document.createElement;document.createElement=t=>t==='canvas'?{getContext:()=>pen,width:0,height:0}:real(t);const cv=document.getElementById('stripView');cv.getContext=()=>pen;cv.clientWidth=412;cv.clientHeight=375})()`;
function calder(seed, on, venue = 'calder_test') {
  const ctx = makeGameContext({ seed });
  if (!on) ctx.evaluate('STRIP.enabled=false');
  if (on) { ctx.evaluate(CANVAS); ctx.evaluate("globalThis.devicePixelRatio=2;STRIP.enabled=true;if(typeof matchMedia==='undefined')globalThis.matchMedia=()=>({matches:false});NatsKit.scene=(cv,start)=>{const g=cv.getContext('2d'),cam={...start};let W=1;const proj=(x,y,z)=>{const q=Math.max(.5,cam.z-z);return [W/2+cam.f*(x-cam.x)/q,cam.mid-cam.f*(y-cam.y)/q,cam.f/q]};return {g,cam,still:false,size:w=>{W=w},proj,poly(p){for(const [x,y] of p)if(!Number.isFinite(x+y))throw new Error('Bad point')},drawCar(k){if(![k.x,k.z,k.h,k.rpm,k.spinA].every(Number.isFinite)||!k.car.shape)throw new Error('Bad car')}}};NatsKit.sprites=()=>({puff:[0,0,0],folk:Array(32).fill(0)})"); }
  ctx.evaluate(`refreshListings();render();(()=>{let c=makeOwned(CARS.find(x=>x.id==='commodorev6'),'manual','Manual');state.owned.push(c);state.activeCarId=c.uid;state.car=c;normaliseState();state.respect=200;state.money=50000;while(daysUntil(eventById('${venue}')))state.day++;
    travelToEvent('${venue}');finishTravel();confirmArrival('race');chooseRoundOpponent(state.lastEvent.raceSlots[0]);const e=state.lastEvent;e.queueIndex=e.lineup.findIndex(x=>x.type==='player');goToMyRace();startLiveRace(currentLineupEntry().opponentIndex)})()`);
  return ctx;
}
function drive(ctx, on, react = 200) {
  let t = ctx.clock.t, held = 0, frames = 0; const step = ms => { t += ms; ctx.clock.t = t; };
  const green = ctx.evaluate('liveRun.greenScheduledAt');
  while (t < green + react) { step(16); ctx.evaluate(`tickLiveRace(${t});${on ? `stripPaint(liveRun,${t})` : ''}`); }
  ctx.evaluate(`rtLaunch(${green + 16 + react})`);
  while (!ctx.evaluate('liveRun.finished') && frames++ < 3000) {
    step(16);
    ctx.evaluate(`tickLiveRace(${t});if(!liveRun.finished){${on ? `stripPaint(liveRun,${t});` : ''}const c=liveRun.playerCar;if(!liveRun.playerFinish&&liveRun.gear<gearMaxes(c).length&&runRpm(liveRun,(${t}-liveRun.start)/1000)>=shiftTarget(c)&&(${t}-liveRun.start)/1000-liveRun.lastShiftAt>.4)handleLiveShift()}`);
    if (ctx.evaluate('!!liveRun.stripDone')) held += 16;
  }
  assert.ok(ctx.evaluate('liveRun.finished'), 'the race finishes');
  return { held, report: json(ctx, 'state.lastRace.report'), money: ctx.evaluate('state.money'), respect: ctx.evaluate('state.respect'), rel: ctx.evaluate('state.car.reliability'), save: json(ctx, 'Object.keys(state).sort()') };
}

// On for everyone. Switched off: the lane bars, as before.
{
  const ctx = calder(3, false);
  assert.equal(makeGameContext().evaluate('STRIP.enabled+" "+STRIP.trial'), 'true false', 'on for everyone, with no test drive');
  assert.equal(ctx.evaluate('stripTrack()'), null);
  assert.doesNotMatch(ctx.element('screen').innerHTML, /stripView|stripStage/, 'no canvas and no new styles');
}
// On: the same race, the same slip, the same money, a moment later.
for (const [seed, venue] of [[3, 'calder_test'], [11, 'calder_test'], [24, 'calder_test'], [5, 'mildura_regional'], [16, 'mildura_regional'], [40, 'mildura_regional'], [6, 'heathcote_legal'], [21, 'heathcote_legal'], [7, 'state_grudge'], [22, 'state_grudge'], [8, 'bend_open'], [23, 'bend_open'], [9, 'sydney_challenge'], [25, 'sydney_challenge'], [10, 'willowbank_shootout'], [26, 'willowbank_shootout']]) {
  const off = drive(calder(seed, false, venue), false), ctx = calder(seed, true, venue);
  assert.match(ctx.element('screen').innerHTML, /stripStage/); assert.match(ctx.element('screen').innerHTML, /id="stripView"/);
  for (const id of ['treeGreen', 'treeRed', 'launchReadyLamp', 'playerLane', 'rivalLane', 'raceTime', 'raceNote', 'rnGap', 'rnRtYou', 'rnRtOpp']) assert.ok(ctx.element('screen').innerHTML.includes(`id="${id}"`), `${id} is still there for the race to write to`);
  const on = drive(ctx, true);
  assert.deepEqual(on.report, off.report, 'the view never changes a result');
  for (const k of ['money', 'respect', 'rel']) assert.equal(on[k], off[k], k);
  assert.deepEqual(on.save, off.save, 'nothing new in the save');
  assert.equal(off.held, 0); assert.ok(on.held >= 1600 && on.held <= 1750, `the clocks are held for a moment (${on.held})`);
}
// Humpty keeps his seat on a clean start, and has his great fall when you red-light. The race itself doesn't notice.
{
  const clean = calder(5, true, 'mildura_regional'); drive(clean, true);
  assert.equal(clean.evaluate('stripLive.view.fallen()'), false, 'a fair start leaves him alone');
  const off = drive(calder(5, false, 'mildura_regional'), false, -200), ctx = calder(5, true, 'mildura_regional'), on = drive(ctx, true, -200);
  assert.equal(on.report.foul, 'you', 'that was a red light');
  assert.equal(ctx.evaluate('stripLive.view.fallen()'), true, 'and down he goes');
  assert.deepEqual(on.report, off.report); assert.equal(on.money, off.money);
}
// A venue with no drawing keeps the lane bars.
{
  const ctx = calder(3, true);
  assert.equal(ctx.evaluate("state.lastEvent.eventId='somewhere_new';stripTrack()"), null);
  assert.deepEqual(json(ctx, 'Object.keys(STRIP.venues).sort()'), json(ctx, 'EVENT_CALENDAR.map(e=>e.id).sort()'), 'every ordinary race night has a track');
  assert.ok(ctx.evaluate("Object.keys(STRIP.venues).every(id=>eventById(id).id===id&&STRIP_TRACKS[STRIP.venues[id]])"), 'every venue listed is real and drawn');
  for (const [id, track] of Object.entries(json(ctx, 'STRIP.venues'))) assert.deepEqual(json(ctx, `Object.keys(STRIP_TRACKS.${track}.weather)`).sort(), json(ctx, `EVENT_STORIES.${id}.weather.map(w=>w.label)`).sort(), `every kind of night at ${id} has its own sky`);
  assert.ok(ctx.evaluate("CARS.every(c=>{const k=stripCar(c);return CAR_SHAPES[k.shape]&&k.len>3&&k.limit>0})"), 'every car can be drawn');
  // The camera eases off but never backs up, and stops short of the clocks; cars never roll backwards after the stripe.
  assert.ok(ctx.evaluate("(()=>{let a=-99;for(let s=-2;s<900;s++){const c=StripView.camera(s);if(c<a)return false;a=c}return Object.values(STRIP_TRACKS).every(t=>a<(t.bridge||t.clocks)-15)})()"));
  assert.ok(ctx.evaluate("[60,120,250].every(v=>{let a=-1;for(let t=0;t<15;t+=.1){const d=StripView.coast(v,t);if(d<a||!Number.isFinite(d))return false;a=d}return true})"));
}
// Both test drives at once: a race night you enter is still there after the screen redraws and after a reload, at every track.
{
  const start = "STRIP.enabled=STRIP.trial=NATS.enabled=NATS.trial=true;normaliseState();";
  for (const id of json(makeGameContext(), 'EVENT_CALENDAR.map(e=>e.id)')) {
    const ctx = makeGameContext({ seed: 9 });
    ctx.evaluate(`${start}while(daysUntil(eventById('${id}')))state.day++;state.money=50000;travelToEvent('${id}');finishTravel();confirmArrival('race');for(let i=0;i<4;i++){normaliseState();render()}`);
    assert.equal(ctx.evaluate('(state.lastEvent||{}).eventId'), id, `${id} survives a redraw`);
    ctx.evaluate(`state=JSON.parse(JSON.stringify(state));normaliseState();render()`);
    assert.equal(ctx.evaluate('(state.lastEvent||{}).eventId'), id, `${id} survives a reload`);
    assert.equal(ctx.evaluate('natsBusy()'), 'Finish the current event first', 'one event at a time');
  }
  assert.equal(makeGameContext().evaluate("normaliseState();'trialSet' in state"), false, 'the normal game never carries the marker');
}
console.log('strip view tests passed');
