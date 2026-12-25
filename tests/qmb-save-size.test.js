const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// A long career must stay small enough for the online copy, without losing anything a page shows or a trophy counts.
function career(days, slim) {
  const box = makeGameContext({ seed: 5 });
  box.evaluate(`refreshListings();loadGame(false);alert=()=>{};render=()=>{};openHello=()=>{};
    if(!${slim}){slimSave=x=>x;const fin=finaliseEventSummary;finaliseEventSummary=e=>{let had=e.eventSummary,x=fin(e);if(!had&&x)x.entries=(e.eventAccounting||[]).slice();return x}}
    (()=>{state.guidance.onboardingDismissed=true;state.money=2e5;state.respect=188;state.owned=['r34gtt','mx5'].map(i=>makeOwned(carById(i),'manual','manual'));state.car=state.owned[0];state.activeCarId=state.car.uid;normaliseGarageState();
    while(state.day<${days}){let ev=EVENT_CALENDAR.find(e=>daysUntil(e)===0&&e.reqRespect<=188);if(ev){travelToEvent(ev.id);finishTravel();confirmArrival('race');let e=state.lastEvent;for(let i=0;i<4;i++){let before=snapshot();state.money+=100;logChange('You raced a Nissan Skyline R33 GTS-t. You ran 13.20 @ 170 km/h. Win +$150.',before,'race',['Runs left 3','Base payout $150']);e.raceReports.push({day:state.day,result:'WIN',win:true,opponent:'Nissan Skyline R33 GTS-t',yourEt:13.2012345678,yourTrap:170.123456,yourReaction:.2123456,oppEt:13.6012345,oppTrap:166.1,oppReaction:.3,cashDelta:100,respectDelta:1,notes:['Base payout $150'],technique:{launch:'x'.repeat(700)}})}checkRelevantBadges('watched_run',{cars:[e.opponents[0],e.opponents[1]],results:[{et:13.1},{et:13.4}]});endEvent()}else{advanceGameDays(1);processMarketDay()}}})()`);
  return box;
}
const json = (box, e) => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
const load = save => { const box = makeGameContext({ seed: 9, storage: { qmb_mvp_save: save } }); box.evaluate('refreshListings();loadGame(false)'); return box; };
const books = box => { box.evaluate("state.accountingSeason='all'"); return box.evaluate('season()'); };

const heavy = career(105, false), saved = heavy.evaluate('JSON.stringify(state)'), light = load(saved), after = light.evaluate('JSON.stringify(state)');
assert.ok(after.length < saved.length * .5, `${saved.length} to ${after.length}`);
// Everything shown or counted is the same.
assert.equal(books(light), books(heavy), 'The Books read the same');
for (const k of ['money', 'respect', 'day', 'owned', 'badges', 'log', 'circuit', 'notifications', 'bestETs', 'completedEvents', 'specialEventPrestige']) assert.deepEqual(json(light, `state.${k}`), JSON.parse(saved)[k], k);
for (const k of ['transfers', 'racerEntries', 'racedVenueIds', 'inspectedListingIds', 'sequence']) assert.deepEqual(json(light, `state.badgeHistory.${k}`), JSON.parse(saved).badgeHistory[k], k);
const old = JSON.parse(saved).eventSummaries, now = json(light, 'state.eventSummaries'); assert.equal(now.length, old.length);
for (let i = 0; i < old.length; i++) assert.equal(light.evaluate(`eventSummaryHtml(${JSON.stringify(now[i])})`), heavy.evaluate(`eventSummaryHtml(${JSON.stringify(old[i])})`), `night ${i}: same statement`);
assert.equal(light.evaluate('slimSave(state);JSON.stringify(state)'), after, 'running it again changes nothing');
// A row that isn't in the ledger is never thrown away.
{ const s = JSON.parse(saved); s.accounting = s.accounting.filter(x => x.day !== s.eventSummaries[0].entries[0].day); const kept = json(load(JSON.stringify(s)), 'state.eventSummaries[0].entries'); assert.equal(kept.length, s.eventSummaries[0].entries.length); }
// The night in progress keeps what its pages need.
{
  const box = career(12, true); box.evaluate(`(()=>{while(daysUntil(eventById('heathcote_legal'))!==0)advanceGameDays(1);travelToEvent('heathcote_legal');finishTravel();confirmArrival('race');let e=state.lastEvent;checkRelevantBadges('watched_run',{cars:[e.opponents[0],e.opponents[1]],results:[{et:13.1},{et:13.4}]})})()`);
  const again = load(box.evaluate('JSON.stringify(state)')); assert.equal(again.evaluate('observedBeforeBet(state.lastEvent.opponents[0])'), true); assert.ok(again.evaluate('state.lastEvent.opponents.length') > 5);
}
// Playing never builds the old bulk back up: twice the career is still smaller than this one used to be.
const twice = career(210, true).evaluate('JSON.stringify(state).length'); assert.ok(twice < saved.length, `day 210: ${twice}, day 105 before: ${saved.length}`);
console.log(`Save size checks passed. Day 105: ${Math.round(saved.length / 1024)} KB to ${Math.round(after.length / 1024)} KB.`);
