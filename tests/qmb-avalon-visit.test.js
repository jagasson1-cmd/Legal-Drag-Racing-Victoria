const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

const json = (box, e) => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
const load = (save, on = true) => { const box = makeGameContext({ seed: 3, storage: save ? { qmb_mvp_save: save } : {} }); box.evaluate(`AVALON.enabled=${on};refreshListings();loadGame(false);render()`); return box; };
const stored = box => JSON.parse(box.storage.get('qmb_mvp_save'));
const av = box => json(box, 'state.specialEventPrestige.avalon');
// An invited player with an M3 (active) and an Excel, on the invitation page.
const invited = (money = 20000) => {
  const box = load(null); box.evaluate(`(()=>{let m=makeOwned(carById('m3'),'manual','Manual'),x=makeOwned(carById('excelx3'),'manual','Manual');m.uid='m3_1';x.uid='excel_1';state.owned=[m,x];state.car=m;state.activeCarId=m.uid;Object.assign(state,{respect:300,money:${money},garageCapacity:5});
    Object.assign(youYangsState(),{invited:true,visits:2,introJourneyDone:true,tiers:{standingKilometre:'silver',highSpeed:'gold',acceleration:'silver'}});state.notifications=[];render();state.specialEventPrestige.avalon.nextInviteDay=state.day;render();show('avalon')})()`); return box; };
// One run through the game's own button and tick, shifted at the light or left in a gear.
const drive = (box, { hold = 99, stopAt = 1e9 } = {}) => { box.clock.t += 1000; box.evaluate('avPrepare()'); box.evaluate(`(()=>{let t=performance.now();handleYouYangsInput();for(let i=0;yyRun&&i<20000&&yyRun.distance<${stopAt};i++){let r=yyRun;t+=1000/60;yyTick(t);if(r.phase==='timed'&&r.gear<${hold}&&r.rpm>=shiftTarget(r.car)&&!(r.shiftPause>0))yyShift(r)}})()`); };
const screen = box => box.element('screen').innerHTML, sheet = box => box.element('carSheetBody').innerHTML;

// Entering: the fee, the ledger, one visit, the invitation used, and the next one 45 to 75 days off.
{
  const box = invited(); assert.match(screen(box), /Through the gate/); box.evaluate("avPickCar('excel_1')"); assert.match(screen(box), /aria-pressed="true" aria-label="Hyundai Excel/); box.evaluate("avPickCar('m3_1');avEnter('m3_1')");
  const a = av(box), day = box.evaluate('state.day'); assert.equal(box.evaluate('state.money'), 15000); assert.equal(a.visits, 1); assert.equal(a.invite, null); assert.equal(a.session.runsLeft, 5); assert.ok(a.nextInviteDay - day >= 45 && a.nextInviteDay - day <= 75);
  const row = json(box, 'state.accounting').at(-1); assert.deepEqual([row.kind, row.cashDelta, row.respectDelta], ['money', -5000, 0]); assert.match(row.label, /Entered Avalon with BMW M3/); assert.equal(stored(box).specialEventPrestige.avalon.session.runsLeft, 5, 'saved at once');
  box.evaluate("avEnter('m3_1')"); assert.equal(box.evaluate('state.money'), 15000, 'charged once');

  // While you are there: no day can pass, no other trip or workshop job can start, and the car can't be sold. A cheaper car still can.
  const fixed = () => json(box, '[state.day,state.money,state.owned.length,state.pendingArrival,youYangsState().entered]'), was = fixed();
  box.evaluate("skipCalendarDay();workTyreShopWeek();nextDayListings();EVENT_CALENDAR.forEach(e=>travelToEvent(e.id));state.saleVehicleId='m3_1';instantSellCar();youYangsState().entryCarId='m3_1';yyPayEntry()"); assert.deepEqual(fixed(), was);
  assert.equal(box.evaluate('workshopBlockedByEvent()'), true); assert.equal(box.evaluate("carSaleBlocked(findOwnedCar('excel_1'))"), false);
  assert.match(box.evaluate('event()'), /Back to Avalon/); box.evaluate('nav()'); assert.match(box.element('nav').innerHTML, /^<button data-screen="avalon"/);

  // Five runs. Each is used up, and saved, the moment the car leaves; the time is the mile's own.
  box.evaluate("show('avalon')"); box.evaluate('avPrepare()'); assert.match(screen(box), /Run 1 of 5/); assert.doesNotMatch(screen(box), /yyLaunchRpm/); assert.equal(av(box).session.runsLeft, 5); box.evaluate('yyQuit()'); assert.equal(av(box).session.runsLeft, 5, 'backing out before launch costs nothing');
  drive(box); let x = av(box).session.results; assert.equal(x.length, 1); assert.ok(Math.abs(x[0].time - 33.28) < .1 && Math.abs(x[0].speed - 243) < 2, JSON.stringify(x)); assert.match(sheet(box), /33\.\d\d s[\s\S]*Bronze · Your best yet[\s\S]*Go again/); assert.match(sheet(box), /On the board/);
  assert.equal(box.evaluate('state.money'), 15000); assert.equal(box.evaluate('state.respect'), 300, 'no cash or Respect for a run'); assert.equal(json(box, 'findOwnedCar("m3_1").bestET'), null, 'quarter-mile records untouched');
  drive(box, { hold: 4 }); assert.match(sheet(box), /You&#39;ve been quicker/); assert.equal(av(box).best.time, x[0].time, 'a slower run changes no record');
  const mid = box.evaluate('JSON.stringify(state)');
  drive(box, { stopAt: 400 }); assert.equal(stored(box).specialEventPrestige.avalon.session.runsLeft, 2, 'used at launch');
  const again = load(box.storage.get('qmb_mvp_save')); assert.deepEqual([av(again).session.runsLeft, av(again).session.results.length], [2, 2], 'closing the game mid-run never gives it back'); again.evaluate("show('avalon')"); assert.match(screen(again), /2 runs left/);
  box.evaluate("show('garage')"); assert.equal(box.evaluate('yyRun'), null); box.evaluate("show('avalon')"); drive(box); drive(box); assert.equal(av(box).session.runsLeft, 0); assert.match(sheet(box), /See your sheet/); assert.doesNotMatch(sheet(box), /Go again/);
  box.evaluate('avPrepare()'); assert.equal(box.evaluate('yyRun'), null, 'no sixth run'); assert.match(screen(box), /yyBoardRow" onclick="avPrepare\(\)" disabled/);
  box.evaluate('avLeave(true)'); const done = av(box); assert.equal(done.session, null); assert.equal(done.carRecords.m3_1.runs, 4); assert.match(sheet(box), /Run 4[\s\S]*If Fox rings, pick up/);
  assert.match(box.evaluate('event()'), /Avalon<[\s\S]*Best 33\./); box.evaluate("show('avalon')"); assert.match(screen(box), /BMW M3[\s\S]*Cars run · 1/); box.evaluate('skipCalendarDay()'); assert.equal(box.evaluate('state.day'), day + 1, 'the calendar moves again');
  // Records outlive the car, and the next visit adds to them.
  box.evaluate("instantSellCar()"); assert.equal(json(box, 'state.owned.length'), 1); box.evaluate('avOpenCars()'); assert.match(sheet(box), /Former car/);
  assert.deepEqual(av(load(box.evaluate('JSON.stringify(state)'))), av(box));
  // Leaving early asks first.
  const early = load(mid); early.evaluate('avLeave(true)'); assert.ok(av(early).session); assert.match(sheet(early), /3 runs left/); early.evaluate('avLeave(false)'); assert.equal(av(early).session, null);
}
// A second car: its own record, "Best in this car", and the lifetime best kept.
{
  const box = invited(); box.evaluate("avEnter('m3_1')"); drive(box); const best = av(box).best; box.evaluate("avLeave(false);state.specialEventPrestige.avalon.nextInviteDay=state.day;[1,2,3].forEach(i=>state.badgeHistory.racerEntries.push({id:'n'+i,day:1}));render();avEnter('excel_1')");
  assert.equal(av(box).visits, 2); drive(box); assert.match(sheet(box), /Best in this car[\s\S]*other end/); assert.deepEqual(av(box).best, best); assert.ok(av(box).carRecords.excel_1.best.time > 45);
}
// Who can't enter, and why.
for (const [name, setup, text] of [['short of money', 'state.money=4999', /Entry is \$5,000/], ['race night open', "state.lastEvent={kind:'race',dayAdvanced:false,opponents:[],raceSlots:[],eventDef:EVENT_CALENDAR[0]}", /Finish Race Night first/], ['at the You Yangs', 'youYangsState().entered=true', /Finish at the You Yangs first/], ['no car ready', "state.owned.forEach(c=>{c.inWorkshop=true;c.unavailableUntilDay=state.day+9});state.workshopJob={vehicleId:'m3_1',completeDay:state.day+9}", /No car ready/]]) {
  const box = invited(); box.evaluate(setup); assert.match(box.evaluate('avalon()'), text, name); const money = box.evaluate('state.money'); box.evaluate("avEnter('m3_1')"); assert.equal(av(box).session, null, name); assert.equal(box.evaluate('state.money'), money, name);
}
// The run screen follows the run: distance, the time to beat, and exactly the time on the sheet.
{
  const box = invited(); box.evaluate("avEnter('m3_1');avPrepare()"); assert.match(screen(box), /0 of 1,609 m<\/span><span>Bronze 36 s/); box.evaluate('yyQuit()'); drive(box); assert.equal(box.element('yyTime').textContent, `${av(box).best.time.toFixed(2)} s`); box.evaluate('avPrepare()'); assert.match(screen(box), /Best 33\.\d\d s/);
}
// Medals at their edges.
{ const box = load(null); assert.deepEqual(json(box, '[29,29.01,32,32.01,36,36.01,null].map(avTier)'), ['gold', 'silver', 'silver', 'bronze', 'bronze', 'unranked', 'unranked']); assert.deepEqual(json(box, '[null,{time:40},{time:36},{time:30},{time:28}].map(avNext)'), ['Bronze 36 s', 'Bronze 36 s', 'Silver 32 s', 'Gold 29 s', 'Gold']); }
// Damaged visits, and a car that has gone, never trap the player.
for (const bad of ['{}', '"x"', '{carUid:"m3_1"}', '{carUid:"m3_1",runsLeft:2,results:"x"}']) { const box = invited(); box.evaluate(`state.specialEventPrestige.avalon.session=${bad};state.specialEventPrestige.avalon.carRecords=[];state.specialEventPrestige.avalon.best={};show('avalon')`); assert.match(screen(box), /class="yy/, bad); }
{ const box = invited(); box.evaluate("avEnter('m3_1');state.owned=state.owned.filter(c=>c.uid!=='m3_1');state.car=null;show('avalon')"); assert.match(screen(box), /Car unavailable/); box.evaluate('avPrepare();avLeave(false)'); assert.equal(av(box).session, null); }
// Switched off with a visit open: nothing is held up and nothing is lost.
{ const box = invited(); box.evaluate("avEnter('m3_1')"); const save = box.evaluate('JSON.stringify(state)'), off = load(save, false), day = off.evaluate('state.day'); off.evaluate('skipCalendarDay()'); assert.equal(off.evaluate('state.day'), day + 1); assert.deepEqual(av(off), JSON.parse(save).specialEventPrestige.avalon); }
console.log('Avalon visit checks passed.');
