const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// A trip to the track can always be got out of, and a workshop booking never leaves the player in a car they can't drive
// while another is ready.
function game(cars = ['r34gtt', 'mx5'], storage) {
  const box = makeGameContext({ seed: 5, storage }), sheet = box.element('carSheet'); sheet.showModal = () => { sheet.open = true; }; sheet.close = () => { sheet.open = false; };
  box.evaluate('refreshListings();loadGame(false);globalThis.said=[];alert=m=>said.push(m)');
  if (!storage) box.evaluate(`(()=>{state.money=60000;state.respect=60;state.guidance.onboardingDismissed=true;state.owned=${JSON.stringify(cars)}.map(i=>makeOwned(carById(i),'manual','manual'));state.car=state.owned[0];state.activeCarId=state.car.uid;normaliseGarageState();while(daysUntil(eventById('heathcote_legal'))!==0)advanceGameDays(1);render()})()`);
  return box;
}
const go = (box, arrive = true) => box.evaluate(`travelToEvent('heathcote_legal');${arrive ? 'finishTravel()' : ''}`);
const pages = ['home', 'event', 'garage', 'upgrades', 'classifieds', 'market', 'work', 'badges', 'social', 'season', 'log', 'currentEvent'];

for (const arrive of [false, true]) for (const page of pages) {
  const box = game(); go(box, arrive); const money = box.evaluate('state.money');
  assert.equal(box.evaluate('!!state.pendingArrival'), true); box.evaluate(`show('${page}')`);
  assert.equal(box.evaluate('state.pendingArrival'), null, `${page}: opening it turns back`); assert.equal(box.evaluate('state.money'), money, 'nothing charged');
  assert.equal(box.evaluate('setActiveCar(state.owned[1].uid)'), true, `${page}: cars can be swapped`);
  const day = box.evaluate('state.day'); go(box); assert.equal(box.evaluate('state.screen'), 'arrival', `${page}: can set off again`);
  box.evaluate("show('event');skipCalendarDay()"); assert.equal(box.evaluate('state.day'), day + 1, `${page}: the calendar moves`);
}
{ // Pages opened without show().
  const box = game(); go(box); box.evaluate("openTradingPost('sell')"); assert.equal(box.evaluate('state.pendingArrival'), null);
}
{ // Staying put keeps the trip, through a redraw and a reload; both choices still work.
  for (const kind of ['race', 'spectate']) {
    const box = game(); go(box); box.evaluate('render()'); assert.equal(box.evaluate('!!state.pendingArrival'), true);
    box.evaluate("localStorage.setItem('qmb_mvp_save',JSON.stringify(state))");
    const again = game(null, { qmb_mvp_save: box.storage.get('qmb_mvp_save') });
    assert.equal(again.evaluate("!!state.pendingArrival&&state.screen==='arrival'"), true, 'reloading at the gate stays at the gate');
    again.evaluate(`confirmArrival('${kind}')`); assert.equal(again.evaluate('hasEventSession()'), true); again.evaluate('endEvent()'); assert.equal(again.evaluate('hasEventSession()'), false);
  }
}
{ // A save already caught in the trap is freed when it loads, with everything else kept.
  const box = game(); go(box); box.evaluate("state.screen='garage';state.car.inWorkshop=true;state.car.unavailableUntilDay=state.day+2;localStorage.setItem('qmb_mvp_save',JSON.stringify(state))");
  const before = JSON.parse(box.storage.get('qmb_mvp_save')); assert.ok(before.pendingArrival);
  const freed = game(null, { qmb_mvp_save: JSON.stringify(before) });
  assert.equal(freed.evaluate('state.pendingArrival'), null); assert.equal(freed.evaluate('state.money'), before.money); assert.equal(freed.evaluate('state.owned.length'), 2);
  assert.equal(freed.evaluate('setActiveCar(state.owned[1].uid)'), true, 'and can drive the other car');
}
{ // Booking the car in moves the player to one that's ready, even if it's advertised.
  const book = box => box.evaluate("buyUpgrade(currentUpgradeOptions(state.car).find(x=>x.day>0&&!x.tuneService).id)");
  const a = game(); a.evaluate('state.owned[1].listedForSale=true'); book(a); assert.equal(a.evaluate('state.car.id'), 'mx5'); assert.equal(a.evaluate('state.car.listedForSale'), true, 'still advertised');
  const b = game(['r34gtt', 'mx5', 'is200']); b.evaluate('state.owned[1].listedForSale=true'); book(b); assert.equal(b.evaluate('state.car.id'), 'is200', 'an unadvertised car first');
  // Only one car: the event says so before the trip, and watching works from start to finish.
  const c = game(['r34gtt']); book(c); const sheet = c.evaluate("eventHtml(eventById('heathcote_legal'))"); assert.match(sheet, /In the workshop/); assert.match(sheet, /spectator entry only/);
  go(c); c.evaluate("confirmArrival('spectate');endEvent()"); assert.equal(c.evaluate('hasEventSession()'), false);
}
console.log('Stuck trip checks passed.');
