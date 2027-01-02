const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');

// What a race night may and may not touch. Written before any car the player doesn't own can be driven, so that work
// can't quietly change what a pass does to the player's own cars.
const save = fs.readFileSync(path.join(__dirname, 'fixtures/saves/v2-garage.json'), 'utf8');
const make = (seed = 5) => { const c = makeGameContext({ seed, storage: { qmb_mvp_save: save } }); c.evaluate('refreshListings();loadGame(false);render()'); return c; };
const json = (c, code) => JSON.parse(c.evaluate(`JSON.stringify(${code})`));
function atCalder(c) {
  c.evaluate(`(()=>{let e=eventById('calder_test');while(daysUntil(e)!==0)state.day++;state.money=50000;state.respect=400;travelToEvent(e.id);finishTravel();confirmArrival('race');chooseRoundOpponent(state.lastEvent.raceSlots[0]);goToMyRace()})()`);
}
// Drives whatever is staged to the end: launch after green, shift on the light.
function drive(c, { launch = true } = {}) {
  let left = false;
  for (let i = 0; i < 4000 && c.evaluate('!!liveRun&&!liveRun.finished'); i++) {
    c.clock.t += 16;
    if (launch && !left && c.evaluate('liveRun.greenAt!==null')) { c.evaluate(`rtLaunch(liveRun.greenAt+200)`); left = true; }
    if (left && c.evaluate(`!liveRun.playerFinish&&/\\bon\\b/.test(document.getElementById('shiftLight').className)`)) c.evaluate(`handleRaceInput(${c.clock.t})`);
    c.evaluate(`tickLiveRace(${c.clock.t})`);
  }
  assert.ok(c.evaluate('!!liveRun&&liveRun.finished'), 'the pass finished');
}

// ---------- A normal pass: the active car takes it, and nothing else in the Shed changes ----------
{
  const c = make();
  assert.equal(c.evaluate('state.owned.length'), 2); assert.equal(c.evaluate('state.garageCapacity'), 2);
  atCalder(c);
  const active = c.evaluate('state.activeCarId'), others = json(c, 'state.owned.filter(x=>x.uid!==state.activeCarId)'), before = json(c, 'state.car');
  const runs = c.evaluate('state.lastEvent.runsLeft');
  c.evaluate('startLiveRace(currentLineupEntry().opponentIndex)'); drive(c);
  const car = json(c, 'state.car'), report = json(c, 'state.lastEvent.raceReports.at(-1)');
  assert.equal(car.raceCount, (before.raceCount || 0) + 1); assert.equal(car.bestET, report.yourEt); assert.ok(car.wear, 'it wore');
  assert.equal(report.ownedCarUid, active); assert.equal(c.evaluate('state.lastEvent.runsLeft'), runs - 1);
  assert.equal(c.evaluate('state.activeCarId'), active); assert.deepEqual(json(c, 'state.owned.filter(x=>x.uid!==state.activeCarId)'), others);
  assert.equal(c.evaluate('state.owned.length'), 2);
}
// ---------- Why a borrowed car must never be state.car ----------
{
  const c = make();
  c.evaluate(`state.car={...makeOwned(avRivalCar('av_w1'),'manual','Manual'),uid:'loan_test'};render()`);
  assert.equal(c.evaluate('state.owned.length'), 3, 'the Shed takes in any car it finds there, even when it is full');
}
// ---------- Avalon stays open once earned, and bays once opened ----------
{
  const c = make();
  c.evaluate(`state.respect=320;for(let k of Object.keys(youYangsState().tiers))youYangsState().tiers[k]='silver';render();state.respect=0;render()`);
  assert.equal(c.evaluate('avQualifies()'), false); assert.ok(c.evaluate('!!avState()')); assert.equal(c.evaluate('state.garageCapacity'), 5);
  c.evaluate('for(let i=0;i<20;i++){state.day++;render()}'); assert.ok(c.evaluate('!!avInvite()'), 'Fox still rings');
}
// ---------- Losing a race never costs Respect ----------
{
  const c = make();
  for (const id of json(c, 'EVENT_CALENDAR.map(e=>e.id)')) for (const r of [0, 50, 400, 1000]) assert.ok(c.evaluate(`(()=>{state.respect=${r};return calculateRaceRewards(false,{...state.car,entryId:'x'},eventById('${id}'),null).respect})()`) >= .1, `${id} at ${r}`);
}
module.exports = { make, json, atCalder, drive };
console.log('Quarter Mile Builder car isolation checks passed.');
