'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
// Rematches (js/systems/rematch.js) and the big-window scale (js/systems/window-fit.js).
function beaten({ seed = 2, runs = 3, temper = 'stirrer', tier = 'close', margin = .1 } = {}) {
  const ctx = makeGameContext({ seed });
  ctx.evaluate(`refreshListings();render();(()=>{let c=makeOwned(CARS.find(x=>x.id==='commodorev6'),'auto','D');c.issueNames=[];c.reliability=88;state.owned.push(c);state.activeCarId=c.uid;state.car=c;state.respect=10;normaliseState();
    travelToEvent('heathcote_legal');finishTravel();confirmArrival('race');let e=state.lastEvent;e.runsLeft=${runs};delete e.special;
    payTier=()=>'${tier}';rematchTemper=()=>'${temper}';let i=e.raceSlots[0],o=e.opponents[i];delete o.special;delete o.grudge;for(let n=0;hashRoll(getOpponentRaceKey(o)+'|again')>=REMATCH.chance;n++)o.entryId='t'+n;
    globalThis.I=i;globalThis.O=o;globalThis.win=(m,x={})=>{let r=getEventRaceRecord(o);r.attempts++;r.wins++;rematchSettle(o,i,{result:'WIN',win:true,margin:m,foul:null,...x})};win(${margin})})()`);
  return ctx;
}
const asked = c => c.evaluate('!!rematchAsked()');
assert.equal(asked(beaten()), true, 'a close win gets asked');
assert.equal(asked(beaten({ margin: .26 })), false, 'not after a clear win');
assert.equal(asked(beaten({ tier: 'slower' })), false, 'not by a slower car, so lifting off earns nothing');
assert.equal(asked(beaten({ runs: 0 })), false, 'not without a run left');
{ const c = beaten({ margin: .5 }); c.evaluate('getEventRaceRecord(O).attempts=0;win(.1,{foul:"opponent"})'); assert.equal(asked(c), false, 'not after a red light'); }
{ // Accepting: full pay, then back to normal, and only one ask a night.
  const c = beaten(), pay = () => c.evaluate('calculateRaceRewards(true,O,state.lastEvent.eventDef,getEventRaceRecord(O)).cash');
  const full = c.evaluate('calculateRaceRewards(true,O,state.lastEvent.eventDef,null).cash');
  assert.equal(pay(), full); assert.match(c.evaluate('raceNextActions()'), /rematchRace\(\d+\).*You’re on.*rematchNo\(\)/);
  assert.match(c.evaluate('eventPanel()'), /id="rematchAsk"/, 'still waiting back at the event');
  c.evaluate('win(.1)'); assert.equal(asked(c), false); assert.ok(pay() < full); assert.match(c.evaluate('rematchReply()'), /helloSays/);
  const q = beaten(); q.evaluate("rematchSettle(O,I,{result:'LOSS',win:false})"); assert.match(q.evaluate('rematchReply()'), /One-all/);
}
for (const [opts, setup, cost] of [[{}, '', .5], [{ temper: 'mate' }, '', 0], [{ tier: 'quicker' }, '', 0], [{}, "state.car.reliability=60", 0], [{}, 'state.respect=.2', .2], [{}, 'state.lastEvent.runsLeft=0', 0]]) {
  const c = beaten(opts); c.evaluate(setup); const was = c.evaluate('state.respect'), rolls = c.evaluate('Math.calls');
  c.evaluate('rematchRefuse()'); assert.ok(Math.abs(was - c.evaluate('state.respect') - cost) < 1e-9, `${JSON.stringify(opts)} ${setup}: costs ${cost}`);
  assert.equal(c.evaluate('Math.calls'), rolls, 'no random draws');
  c.evaluate('rematchRefuse()'); assert.ok(Math.abs(was - c.evaluate('state.respect') - cost) < 1e-9, 'only once');
}
{ const c = beaten(), was = c.evaluate('state.respect'); c.evaluate('endEvent()'); assert.ok(c.evaluate('state.respect') < was, 'walking out is an answer too'); }
{ const c = makeGameContext({}); const z = (w, h) => c.evaluate(`windowScale(${w},${h})`);
  assert.equal(z(390, 840), 1); assert.equal(z(1366, 650), 1); assert.equal(z(960, 1300), 1); assert.ok(z(1920, 960) > 1.1); assert.ok(z(2560, 1300) > 1.45); assert.equal(z(7680, 4300), 2); }
console.log('rematch ok');
{ const c = beaten(); c.evaluate('rematchNo()'); c.evaluate('rematchSaid.fresh=true'); assert.match(c.evaluate('rematchAtEvent()'), /Respect −0\.5/); assert.equal(c.evaluate('rematchAtEvent()'), '', 'said once');
  const q = beaten(); q.evaluate('chooseRoundOpponent(I)'); assert.equal(q.evaluate('rematchAtEvent()'), '', 'already queued'); }
