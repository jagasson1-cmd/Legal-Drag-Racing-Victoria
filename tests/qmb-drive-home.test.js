'use strict';
// The drive home: after a race night, in a car just bought, skipping it, leaving it, reloading on it, and what you notice on the way.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const json = (g, e) => JSON.parse(g.evaluate(`JSON.stringify(${e})`));
const page = g => g.element('screen').innerHTML;
const make = (faults = []) => { const g = makeGameContext({ seed: 5 }); g.evaluate(`globalThis.sheet='';openSheet=h=>{sheet=h};alert=()=>{};state=freshState();state.money=60000;state.respect=60;state.garageCapacity=3;state.guidance.onboardingDismissed=true;
  state.owned=[makeOwned(carById('commodorev6'),'manual','manual',{issues:ISSUES.filter(i=>${JSON.stringify(faults)}.includes(i.name))})];state.activeCarId=state.owned[0].uid;normaliseGarageState()`); return g; };
const night = (g, id = 'heathcote_legal', kind = 'race') => g.evaluate(`(()=>{let e=eventById('${id}');while(daysUntil(e)!==0)advanceGameDays(1);travelToEvent(e.id);finishTravel();confirmArrival('${kind}')})()`);
const ad = (g, want) => g.evaluate(`(()=>{for(let i=0;i<3000;i++){let l={id:'t'+i,carId:'corolla',price:3000,issues:[],trans:'manual',inspected:false},f=hiddenFault(l);if(${want}){state.listings=[l];return l.id}}})()`);

{ // Every fault can be felt, and every scene there has a way back that is no longer than the way there.
  const g = make(); assert.deepEqual(json(g, 'Object.keys(HOME_FEELS)').sort(), json(g, 'ISSUES.map(i=>i.name)').sort());
  for (const [id, out, back] of json(g, `EVENT_CALENDAR.map(e=>{let p=travelProfile(e.id,e),h=TRAVEL_PROFILES['home_'+p.scene];return [e.id,p.ms,h&&h.ms]})`)) assert.ok(back > 0 && back < out, id);
}
{ // Leaving a race night: the day has already moved on and the night is saved before the drive, then the summary. Leaving twice is nothing.
  const g = make(['Tired clutch']); night(g); const day = g.evaluate('state.day'); g.evaluate('endEvent()');
  assert.deepEqual(json(g, '[state.screen,state.day,hasEventSession()]'), ['driveHome', day + 1, false]); assert.match(page(g), /Straight home/); assert.doesNotMatch(page(g), /Turn back|undefined|NaN/);
  assert.ok(json(g, "HOME_FEELS['Tired clutch']").some(l => page(g).includes(g.evaluate(`esc(${JSON.stringify(l)})`))), 'the clutch is felt'); assert.match(g.evaluate('soundscapeFor().id'), /^travel_country$/);
  g.evaluate('endEvent()'); assert.equal(g.evaluate('state.day'), day + 1); const money = g.evaluate('state.money');
  g.evaluate('homeArrive()'); assert.deepEqual(json(g, '[state.screen,state.money,travelTimer,travelClock,homeTrip]'), ['currentEvent', money, null, null, null]); assert.match(page(g), /End of Event Summary/);
}
{ // Every event gets you home, racing or watching; a sound car has nothing to report; parts on order are not news.
  for (const id of json(make(), 'EVENT_CALENDAR.map(e=>e.id)')) { const g = make(); g.evaluate('state.respect=500'); night(g, id, 'spectate'); g.evaluate('endEvent()'); assert.equal(g.evaluate('state.screen'), 'driveHome', id); assert.doesNotMatch(page(g), /homeFeel|undefined|NaN/); }
  const g = make(['Worn tyres']); g.evaluate(`state.owned[0].parts={'Worn tyres':99}`); night(g); g.evaluate('endEvent()'); assert.doesNotMatch(page(g), /homeFeel/);
}
{ // No car: a mate drops you. Sold there: the buyer has it, so no drive, as before. Sent home: it still happens.
  const g = make(); night(g, 'heathcote_legal', 'spectate'); g.evaluate('state.owned=[];state.car=null;state.activeCarId=null;state.lastEvent.vehicleId=null;endEvent()'); assert.match(page(g), /A mate drops you home/); g.evaluate('homeArrive()'); assert.equal(g.evaluate('state.screen'), 'currentEvent');
  const s = make(); night(s); s.evaluate(`state.pendingSale={vehicleId:state.car.uid,amount:4000,buyer:'Kev',carName:'x'};endEvent()`); assert.deepEqual(json(s, '[state.screen,state.owned.length,travelTimer]'), ['garage', 0, null]);
  const b = make(); night(b); b.evaluate(`let e=state.lastEvent;completeEventNight('Out.','bad');homeFromEvent(e,true)`); assert.match(page(b), /Nobody says much/);
}
{ // Going to another page, or reloading, ends the drive with nothing lost and no timer left.
  const g = make(); night(g); g.evaluate("endEvent();show('event')"); assert.deepEqual(json(g, '[state.screen,travelTimer,travelClock]'), ['event', null, null]); g.evaluate('homeArrive()'); assert.equal(g.evaluate('state.screen'), 'event', 'a late arrival changes nothing');
  const r = make(); r.evaluate(`state.screen='driveHome';state=migrateGameState(JSON.parse(JSON.stringify(state)));render()`); assert.equal(r.evaluate('state.screen'), 'garage');
}
{ // Bought blind: you feel it on the way. Skip before that and you find it in the shed. Inspected, or sound: nothing.
  const blind = "f&&f.name==='Tired clutch'"; const g = make(), id = ad(g, blind); g.evaluate(`buyCar('${id}')`); assert.equal(g.evaluate('state.screen'), 'driveHome'); assert.match(page(g), /homeFeel[\s\S]*didn't mention that/); assert.doesNotMatch(page(g), /&amp;/, 'nothing escaped twice'); assert.equal(g.evaluate('sheet'), '');
  g.evaluate('homeArrive()'); assert.match(g.evaluate('sheet'), /Clutch is slipping/); assert.deepEqual(json(g, '[state.screen,shedBay===state.owned[1].uid]'), ['garage', true]);
  const w = make(), wid = ad(w, blind); w.evaluate(`buyCar('${wid}')`); w.clock.t += 5000; w.evaluate('homeArrive()'); assert.equal(w.evaluate('sheet'), '', 'you already know');
  const k = make(), kid = ad(k, blind); k.evaluate(`state.listings[0].inspected=true;buyCar('${kid}')`); assert.doesNotMatch(page(k), /homeFeel/); k.evaluate('homeArrive()'); assert.equal(k.evaluate('sheet'), '');
  const s = make(), sid = ad(s, '!f'); s.evaluate(`buyCar('${sid}')`); assert.doesNotMatch(page(s), /homeFeel/);
}
{ // Bought during a race night: delivered, as before, and you stay at the track. Not enough money: no car, no drive.
  const g = make(); night(g); const id = ad(g, "f&&f.name==='Tired clutch'"); g.evaluate(`buyCar('${id}')`); assert.deepEqual(json(g, '[state.screen,hasEventSession()]'), ['currentEvent', true]); assert.match(g.evaluate('sheet'), /Clutch is slipping/);
  const p = make(), pid = ad(p, '!f'); p.evaluate(`state.money=10;buyCar('${pid}')`); assert.notEqual(p.evaluate('state.screen'), 'driveHome');
}
console.log('Drive home checks passed.');
