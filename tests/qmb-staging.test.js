'use strict';
// The staging page for automatics: shifting and launch are two-way switches, the choices reach the race, and shifting stays with the car.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const make = (id = 'g6eturbo', trans = 'auto', mode = 'D') => { const g = makeGameContext({ seed: 3 }); g.evaluate(`state=freshState();state.car=makeOwned(carById('${id}'),'${trans}','${mode}');state.owned=[state.car];state.activeCarId=state.car.uid;state.day=1;travelToEvent('heathcote_legal');finishTravel();confirmArrival('race');globalThis.ran=null;runLiveRace=x=>{ran=x};globalThis.slot=state.lastEvent.raceSlots[0];raceOpponent(slot)`); return { ...g, page: () => g.element('screen').innerHTML }; };
const id = makeGameContext({ seed: 1 }).evaluate("(CARS.find(c=>c.auto&&c.asp==='turbo'&&!c.manual)||CARS.find(c=>c.auto)).id");
const active = (html, b) => new RegExp(`class="toggleBtn active" id="${b}" aria-pressed="true"`).test(html);
{ // Switches, not a menu, starting from how the car is set.
  const html = make(id).page(); assert.doesNotMatch(html, /<select/); assert.ok(active(html, 'shiftAutoBtn') && active(html, 'launchStallBtn') && !active(html, 'shiftManualBtn') && !active(html, 'launchIdleBtn')); assert.match(html, /AUTO D/);
  const m = make(id, 'auto', 'Manual').page(); assert.ok(active(m, 'shiftManualBtn')); assert.match(m, /AUTO M/);
}
{ // Shifting: used in this race, kept with the car, and changing it doesn't leave the page or cost anything.
  const g = make(id), page = g.page(), was = g.evaluate('JSON.stringify([state.money,state.day,state.lastEvent.runsLeft,state.log.length])'); g.evaluate("setShiftMode('Manual')"); assert.equal(g.page(), page); assert.equal(g.evaluate('JSON.stringify([state.money,state.day,state.lastEvent.runsLeft,state.log.length])'), was);
  assert.equal(g.element('rnTrans').textContent, 'AUTO M'); assert.ok(g.element('shiftManualBtn').classList.contains('active')); g.evaluate('startLiveRace(slot)'); assert.equal(g.evaluate('ran.playerCar.shiftMode'), 'Manual'); assert.equal(g.evaluate('state.owned[0].shiftMode'), 'Manual');
  g.evaluate("setShiftMode('D')"); assert.equal(g.evaluate('state.car.shiftMode'), 'D'); g.evaluate("setShiftMode('rubbish')"); assert.equal(g.evaluate('state.car.shiftMode'), 'Manual');
}
{ // Launch: from idle uses idle, brake stall uses the slider, and the last choice comes back next time.
  const g = make(id); g.element('launchStyle').value = 'brake stall'; g.element('autoStallRpm').value = '1500'; g.evaluate("setAutoLaunch('normal')"); assert.equal(g.element('launchStyle').value, 'normal'); assert.equal(g.element('autoStallRpm').disabled, true); g.evaluate('startLiveRace(slot)'); assert.deepEqual(JSON.parse(g.evaluate('JSON.stringify([ran.style,ran.launch])')), ['normal', g.evaluate('idleRpm(state.car)')]);
  g.evaluate('raceOpponent(slot)'); assert.ok(g.element('launchIdleBtn').classList.contains('active')); g.evaluate("setAutoLaunch('brake stall')"); assert.equal(g.element('autoStallRpm').disabled, false); g.element('autoStallRpm').value = '1500'; g.evaluate('startLiveRace(slot)'); assert.deepEqual(JSON.parse(g.evaluate('JSON.stringify([ran.style,ran.launch])')), ['brake stall', 1500]);
}
{ // A manual car's page is as it was, and has no shifting choice to make.
  const g = make('silvia', 'manual', 'Manual'), html = g.page(); assert.match(html, /clutchSlipBtn/); assert.doesNotMatch(html, /shiftAutoBtn|launchIdleBtn/); g.evaluate("setShiftMode('D')"); assert.equal(g.evaluate('state.car.shiftMode'), 'Manual');
}
console.log('Staging checks passed.');
