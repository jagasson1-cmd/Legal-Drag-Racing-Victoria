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
// ---------- A borrowed car: driven on the same screens, and the save never hears about it ----------
const KEEP = "[state.owned,state.activeCarId,state.saleVehicleId,state.garageCapacity,state.money,state.respect,state.skipStreak||0,state.badges,state.lastRace||null,state.accounting,state.eventSummaries,state.specialEventPrestige,state.lastEvent,state.workshopJob]";
const LOAN = id => `globalThis.got=null;globalThis.testLoan={car:{...makeOwned(avRivalCar('${id}'),'manual','Manual'),uid:'loan_test'},rival:Object.assign(makeOwned(carById('m5'),'manual'),{driver:'Macca',visible:'stock'}),night:{eventId:'calder_test',eventName:'Showcase',eventDef:eventById('calder_test'),weather:{label:'Clear'},runsLeft:2},back:'event',done:r=>{got=r}}`;
for (const [what, setup] of [
  ['an ordinary Shed', ''],
  ['a car up for sale', 'state.owned[0].listedForSale=true;'],
  ['no car at all', "state.owned=[];state.car=null;state.activeCarId=null;"],
  ['a car that is broken', "state.car.broken={part:'engine',day:1};"],
]) {
  const c = make(); atCalder(c);
  c.evaluate(`completeEventNight();state.lastEvent.eventId='heathcote_legal';state.lastEvent.eventDef=eventById('heathcote_legal');${setup}normaliseState();render()`);
  const before = c.evaluate(`JSON.stringify(${KEEP})`), panel = c.element('currentCarPanel').innerHTML;
  c.evaluate(`${LOAN('av_w1')};renderLoanSetup(testLoan)`);
  const setupPage = c.element('screen').innerHTML;
  assert.match(setupPage, /HSV GTSR W1/, `${what}: Fox's car is staged`); assert.match(setupPage, /show\('event'\)/, 'Back out goes where the loan says');
  assert.match(c.element('currentCarPanel').innerHTML, /HSV GTSR W1/);
  assert.doesNotMatch(setupPage + c.element('currentCarPanel').innerHTML, /undefined|NaN/, 'Avalon cars have no type');
  c.element('launchRpm').value = '3100'; c.evaluate("setClutchStyle('dump');setShiftMode('D')");
  assert.match(c.element('manualLaunchReadout').textContent, /3100/);
  assert.equal(c.evaluate('testLoan.car.shiftMode'), 'Manual', 'a manual has no Drive');
  c.evaluate('startLiveRace(null)');
  assert.equal(c.evaluate('liveRun.launch'), 3100); assert.equal(c.evaluate('liveRun.style'), 'dump'); assert.equal(c.evaluate('testLoan.night.runsLeft'), 1);
  assert.match(c.element('screen').innerHTML, /Calder Park Raceway/, `${what}: the venue is the loan's, not the last one visited`);
  assert.equal(c.evaluate('raceNight().eventId'), 'calder_test');
  drive(c);
  assert.ok(c.evaluate('got.player.et') > 9.9 && c.evaluate('got.player.et') < 13, 'a real pass'); assert.equal(c.evaluate('got.car.uid'), 'loan_test');
  assert.ok(Number.isFinite(c.evaluate('got.outcome.margin')));
  assert.equal(c.evaluate('raceLoan'), null, 'handed back');
  c.evaluate('render()');
  assert.equal(c.evaluate(`JSON.stringify(${KEEP})`), before, `${what}: nothing of the player's changed`);
  assert.equal(c.element('currentCarPanel').innerHTML, panel, "the player's own car is back on the panel");
}
{
  // Never leaving the line, a red light, backing out and walking off mid-pass.
  const c = make(); const before = c.evaluate(`JSON.stringify(${KEEP})`);
  c.evaluate(`${LOAN('av_xj220')};renderLoanSetup(testLoan);startLiveRace(null)`); drive(c, { launch: false });
  assert.equal(c.evaluate('got.player'), null); assert.equal(c.evaluate('got.outcome.decidedBy'), 'noLaunch'); assert.equal(c.evaluate('got.win'), false);
  c.evaluate(`${LOAN('av_xj220')};renderLoanSetup(testLoan);startLiveRace(null)`); c.clock.t += 900; c.evaluate(`tickLiveRace(${c.clock.t});rtLaunch(${c.clock.t})`); drive(c, { launch: false });
  assert.equal(c.evaluate('got.foul'), true); assert.equal(c.evaluate('got.win'), false);
  c.evaluate(`${LOAN('av_w1')};renderLoanSetup(testLoan);show('garage')`);
  assert.equal(c.evaluate('raceCar()===state.car'), true, 'backing out');
  c.evaluate(`${LOAN('av_w1')};renderLoanSetup(testLoan);startLiveRace(null);show('garage')`);
  assert.equal(c.evaluate('raceLoan'), null); assert.equal(c.evaluate('liveRun'), null); assert.equal(c.evaluate('got'), null, 'walking off mid-pass');
  assert.equal(c.evaluate(`JSON.stringify(${KEEP})`), before);
  // The next ordinary race is ordinary.
  atCalder(c); const n = c.evaluate('state.car.raceCount||0'); c.evaluate('startLiveRace(currentLineupEntry().opponentIndex)'); assert.equal(c.evaluate('liveRun.loan'), undefined); drive(c);
  assert.equal(c.evaluate('state.car.raceCount'), n + 1);
}
{
  // A worn-out active car must not decide whether the borrowed one breaks.
  const c = make(); c.evaluate(`state.car.issueNames=['Rough idle','Tired clutch'];state.car.risk={engine:9,gearbox:9};BREAK_ODDS.chance=99;${LOAN('av_w1')};renderLoanSetup(testLoan);startLiveRace(null)`); drive(c);
  assert.equal(c.evaluate('liveRun.broke'), undefined); assert.equal(c.evaluate('state.car.broken'), undefined);
}
{
  // A borrowed automatic: changing how it shifts at the line leaves the player's own car alone.
  const c = make(); c.evaluate(`${LOAN('av_w1')};testLoan.car=Object.assign(makeOwned(carById('is200'),'auto','D'),{uid:'loan_test'});state.car.shiftMode='D';renderLoanSetup(testLoan);setShiftMode('Manual')`);
  assert.equal(c.evaluate('testLoan.car.shiftMode'), 'Manual'); assert.equal(c.evaluate('state.car.shiftMode'), 'D');
}
console.log('Quarter Mile Builder car isolation checks passed.');
