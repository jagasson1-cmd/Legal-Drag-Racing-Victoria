'use strict';
// Special cars: how often they come, that each is met once before any repeats, their stories, and the three badges.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const make = () => { const g = makeGameContext({ seed: 2 }); g.evaluate(`render=()=>{};globalThis.sheet='';openSheet=h=>{sheet=h};closeCarSheet=()=>{};panelOpen=()=>false;cloudSave=async()=>{};state=freshState();state.car=makeOwned(carById('civic'),'manual','Manual');state.owned=[state.car];
  globalThis.night=(id,day,kind='race',more={})=>{state.day=day;let ev=eventById(id);state.lastEvent={kind,eventId:ev.id,eventName:ev.name,eventDef:ev,weather:weatherForEvent(ev),busy:{name:'Quiet night'},opponents:Array.from({length:6},(_,i)=>({...makeOwned(carById('corolla'),'manual'),entryId:'x'+i,eventIndex:i})),raceSlots:[0,1],runsLeft:3,watchesLeft:4,lineup:[],queueIndex:0,raceHistory:{},raceReports:[],...more};let before=Math.calls;bringSpecialCar(state.lastEvent);return state.lastEvent.special?state.lastEvent.special.id:null}`); return g; };
const json = (g, e) => JSON.parse(g.evaluate(`JSON.stringify(${e})`));

const g = make(), cars = json(g, 'SPECIAL_CARS'), events = json(g, 'EVENT_CALENDAR.map(e=>({id:e.id,interval:e.interval,offset:e.offset}))');
// Stories: complete, all different, and no made-up car.
for (const c of cars) for (const k of ['owner', 'scene', 'says', 'beaten', 'won']) assert.ok(c[k] && typeof c[k] === 'string', `${c.id} ${k}`);
for (const k of ['id', 'owner', 'scene', 'says', 'beaten', 'won']) assert.equal(new Set(cars.map(c => c[k])).size, cars.length, `every ${k} is its own`);
assert.ok(cars.every(c => g.evaluate(`!!carById('${c.id}')`)));

// Over a long career on the real calendar: about one night in ten, new cars until all are met, the same night giving the same answer.
let nights = 0, seen = [];
for (let day = 1; day <= 400; day++) for (const e of events) if (g.evaluate(`state.day=${day};daysUntil(eventById('${e.id}'))`) === 0) {
  nights++; const id = g.evaluate(`night('${e.id}',${day})`); assert.equal(g.evaluate(`night('${e.id}',${day})`), id);
  if (id) { g.evaluate('openSpecialCar()'); seen.push(id); assert.doesNotMatch(g.evaluate('sheet'), /\{|undefined|NaN/); }
}
assert.ok(seen.length / nights > .06 && seen.length / nights < .14, `${seen.length} of ${nights} nights`);
assert.ok(seen.length > cars.length); assert.equal(new Set(seen.slice(0, cars.length)).size, cars.length, 'all met before any repeats');
assert.deepEqual(json(g, 'state.specialEventPrestige.specialCars.met').sort(), cars.map(c => c.id).sort());

// One night in detail.
const h = make(); h.evaluate(`specialCarTonight=()=>specialCar('xyfalcongt')`);
assert.equal(h.evaluate(`night('calder_test',2)`), 'xyfalcongt'); assert.deepEqual(json(h, 'state.lastEvent.raceSlots'), [5, 0, 1]);
assert.match(h.evaluate('raceSlotCard(5)'), /Ray[\s\S]*GT-HO[\s\S]*Crowd favourite/); assert.equal(h.evaluate(`!!state.badges.meet_your_heroes`), false);
h.evaluate('openSpecialCar()'); const sheet = h.evaluate('sheet');
assert.match(sheet, /matching-numbers XY GT-HO gleams (in the (cold|warm) night air|under the lights) at Calder\./); assert.match(sheet, /most fun!/); assert.match(sheet, /Race Ray/);
assert.equal(h.evaluate(`!!state.badges.meet_your_heroes`), true);
h.evaluate(`sheet='';openSpecialCar()`); assert.equal(h.evaluate('sheet'), '', 'told once a night');
h.evaluate(`night('calder_test',2,'spectate');openSpecialCar()`); assert.doesNotMatch(h.evaluate('sheet'), /chooseRoundOpponent/); assert.deepEqual(json(h, 'state.lastEvent.raceSlots'), [0, 1]);
for (const taken of [`{hello:{}}`, `{grudgeHello:{}}`]) assert.equal(h.evaluate(`night('calder_test',2,'race',${taken})`), null, 'one visitor a night');

// The badges: legends only, won or lost, never for another player's grudge car or a dead heat.
const legend = (id, win, tied = false, more = '{}') => h.evaluate(`legendResult(Object.assign(makeOwned(carById('${id}')),${more}),${win},${tied})`);
assert.deepEqual([legend('xyfalcongt', true), legend('r34gtr', false), legend('datsun1600', true), legend('corolla', true), legend('xyfalcongt', true, true), legend('xyfalcongt', true, false, '{grudge:{}}')], ['beat', 'lost', null, null, null, null]);
const has = id => h.evaluate(`!!state.badges.${id}`);
h.evaluate(`checkRelevantBadges('race_completed',{run:{et:15,sixty:2},legend:null})`); assert.ok(!has('sorry_about_that') && !has('worth_it'));
h.evaluate(`checkRelevantBadges('race_completed',{run:{et:15,sixty:2},legend:'lost'})`); assert.ok(!has('sorry_about_that') && has('worth_it'));
h.evaluate(`checkRelevantBadges('race_completed',{run:{et:15,sixty:2},legend:'beat'})`); assert.ok(has('sorry_about_that'));

// The owner has the last word.
h.evaluate(`night('calder_test',2);liveRun={rivalCar:state.lastEvent.opponents[5]};state.lastEvent.raceReports=[{win:true,result:'WIN'}]`); assert.match(h.evaluate('specialCarPanel()'), /Told you\. Most fun here\./);
h.evaluate(`state.lastEvent.raceReports=[{win:false,result:'LOSS'}]`); assert.match(h.evaluate('specialCarPanel()'), /still got it/);
h.evaluate(`liveRun={rivalCar:state.lastEvent.opponents[0]}`); assert.equal(h.evaluate('specialCarPanel()'), '');
console.log(`Special car checks passed. ${seen.length} of ${nights} nights.`);
