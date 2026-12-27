'use strict';
// Skipping days: seven free after a race, then each costs double the last in Respect. Racing brings the free days back.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const game = (respect = 200) => { const g = makeGameContext({ seed: 4 }); g.evaluate(`state=freshState();state.car=makeOwned(carById('civic'),'manual','Manual');state.owned=[state.car];state.activeCarId=state.car.uid;state.respect=${respect};state.money=9000;globalThis.asked=[];openSheet=h=>asked.push(h)`); return g; };
const R = g => g.evaluate('state.respect'), D = g => g.evaluate('state.day');

{ // The curve: nothing for seven, then 1, 2, 4, 8, 16, 32, 64.
  const g = game(), left = []; for (let i = 0; i < 14; i++) { g.evaluate('skipCalendarDay(true)'); left.push(200 - R(g)); }
  assert.deepEqual(left, [0, 0, 0, 0, 0, 0, 0, 1, 3, 7, 15, 31, 63, 127]); assert.equal(D(g), 15);
  for (let i = 0; i < 60; i++) g.evaluate('skipCalendarDay(true)'); assert.equal(R(g), 0, 'never below zero'); assert.equal(D(g), 75, 'and never stuck');
}
{ // Wait a day is the same thing by another name.
  const g = game(); for (let i = 0; i < 9; i++) g.evaluate(i % 2 ? 'skipCalendarDay(true)' : 'nextDayListings(true)'); assert.equal(200 - R(g), 3);
}
{ // It asks before the first one that costs, and before any over ten. Asking changes nothing.
  const g = game(); for (let i = 0; i < 7; i++) g.evaluate('skipCalendarDay()'); assert.equal(g.evaluate('asked.length'), 0);
  g.evaluate('skipCalendarDay()'); assert.equal(D(g), 8); assert.equal(R(g), 200); assert.match(g.evaluate('asked[0]'), /No free days left[\s\S]*costs 1 Respect[\s\S]*7 free days again[\s\S]*skipCalendarDay\(true\)/);
  assert.equal(g.evaluate('nextDayListings()'), false); assert.match(g.evaluate('asked[1]'), /nextDayListings\(true\)/);
  g.evaluate('skipCalendarDay(true);skipCalendarDay();skipCalendarDay();skipCalendarDay()'); assert.equal(200 - R(g), 15); assert.equal(g.evaluate('asked.length'), 2);
  g.evaluate('skipCalendarDay()'); assert.equal(200 - R(g), 15); assert.match(g.evaluate('asked[2]'), /Skip another day\?[\s\S]*costs 16 Respect\. You have 185/);
}
{ // The button says what the next one costs.
  const g = game(); assert.match(g.evaluate('event()'), /Skip Day<small class="skipNote">7 free</); assert.match(g.evaluate('classifieds()'), /Wait a day<small class="skipNote">7 free</);
  g.evaluate('state.skipStreak=6'); assert.match(g.evaluate('skipLabel()'), />1 free</); g.evaluate('state.skipStreak=9'); assert.match(g.evaluate('skipLabel()'), /\u22124 Respect</); g.evaluate('state.respect=2.5'); assert.match(g.evaluate('skipLabel()'), /\u22122\.5 Respect</);
}
{ // Nobody with no Respect, or less, is charged, asked or helped.
  for (const r of [0, -6]) { const g = game(r); for (let i = 0; i < 12; i++) g.evaluate('skipCalendarDay()'); assert.equal(R(g), r); assert.equal(D(g), 13); assert.equal(g.evaluate('asked.length'), 0); assert.equal(g.evaluate('skipLabel()'), ''); }
}
{ // The tyre shop and a race night's own day don't count. Neither gives free days back.
  const g = game(); g.evaluate('state.skipStreak=7;workTyreShopWeek()'); assert.equal(D(g), 8); assert.equal(R(g), 200); assert.equal(g.evaluate('state.skipStreak'), 7);
  g.evaluate("state.day=1;let ev=eventById('heathcote_legal');state.lastEvent={kind:'race',eventId:ev.id,eventDef:ev,eventName:ev.name,opponents:[],raceSlots:[],busy:{name:'Quiet night'},runsLeft:2};endEvent()"); assert.equal(D(g), 2); assert.equal(g.evaluate('state.skipStreak'), 7, 'going without racing gives nothing back');
}
{ // A finished race does, at any event. So do runs at the You Yangs and Avalon.
  const src = name => game().evaluate(`${name}.toString()`); for (const f of ['finishLiveRace', 'yyFinishRunBase', 'avFinishRun']) assert.match(src(f), /raceEndsDaysOff\(\)/, f);
  assert.doesNotMatch(src('missQueuedPlayerRace'), /raceEndsDaysOff/); const g = game(); g.evaluate('state.skipStreak=12;raceEndsDaysOff()'); assert.equal(g.evaluate('skipLabel()'), '<small class="skipNote">7 free</small>');
}
{ // Saves from before this, or with a damaged count, start with the full seven.
  for (const v of ['undefined', 'null', '"x"', '-4', 'NaN']) { const g = game(); g.evaluate(`state.skipStreak=${v}`); assert.equal(g.evaluate('skipStreak()'), 0, v); g.evaluate('skipCalendarDay()'); assert.equal(R(g), 200); }
  const g = game(); assert.equal(g.evaluate("'skipStreak' in state"), false, 'nothing added to a save until a day is skipped');
  g.evaluate('state.skipStreak=9;state=migrateGameState(JSON.parse(JSON.stringify(state)))'); assert.equal(g.evaluate('skipStreak()'), 9, 'reloading does not give days back');
}
console.log('Days off checks passed.');
