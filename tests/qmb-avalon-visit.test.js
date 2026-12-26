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
  const box = invited(); assert.match(screen(box), /Drive to Avalon/); box.evaluate("avPickCar('excel_1')"); assert.match(screen(box), /aria-pressed="true" aria-label="Hyundai Excel/); box.evaluate("avPickCar('m3_1');avEnter('m3_1')");
  const a = av(box), day = box.evaluate('state.day'); assert.equal(box.evaluate('state.money'), 15000); assert.equal(a.visits, 1); assert.equal(a.invite, null); assert.equal(a.session.runsLeft, 5); assert.ok(a.nextInviteDay - day >= 45 && a.nextInviteDay - day <= 75);
  const row = json(box, 'state.accounting').at(-1); assert.deepEqual([row.kind, row.cashDelta, row.respectDelta], ['money', -5000, 0]); assert.match(row.label, /Entered Avalon with BMW M3/); assert.equal(stored(box).specialEventPrestige.avalon.session.runsLeft, 5, 'saved at once');
  box.evaluate("avEnter('m3_1')"); assert.equal(box.evaluate('state.money'), 15000, 'charged once');

  // While you are there: no day can pass, no other trip or workshop job can start, and the car can't be sold. A cheaper car still can.
  const fixed = () => json(box, '[state.day,state.money,state.owned.length,state.pendingArrival,youYangsState().entered]'), was = fixed();
  box.evaluate("skipCalendarDay();workTyreShopWeek();nextDayListings();EVENT_CALENDAR.forEach(e=>travelToEvent(e.id));state.saleVehicleId='m3_1';instantSellCar();youYangsState().entryCarId='m3_1';yyPayEntry()"); assert.deepEqual(fixed(), was);
  assert.equal(box.evaluate('workshopBlockedByEvent()'), true); assert.equal(box.evaluate("carSaleBlocked(findOwnedCar('excel_1'))"), false);
  assert.match(box.evaluate('event()'), /Back to Avalon/); box.evaluate('nav()'); assert.match(box.element('nav').innerHTML, /^<button data-screen="avalon"/);

  // Five runs. Each is used up, and saved, the moment the car leaves; the time is the mile's own.
  box.evaluate("show('avalon')"); box.evaluate('avPrepare()'); assert.match(screen(box), /Run 1 · v (DeLorean|Lotus)/); assert.doesNotMatch(screen(box), /yyLaunchRpm/); assert.equal(av(box).session.runsLeft, 5); box.evaluate('yyQuit()'); assert.equal(av(box).session.runsLeft, 5, 'backing out before launch costs nothing');
  drive(box); let x = av(box).session.results; assert.equal(x.length, 1); assert.ok(Math.abs(x[0].time - 33.28) < .1 && Math.abs(x[0].speed - 243) < 2, JSON.stringify(x)); assert.match(sheet(box), /33\.\d\d s[\s\S]*(Won|Lost) by \d+\.\d\d s · Bronze · Your best yet[\s\S]*Next opponent/); assert.match(sheet(box), /On the board/);
  assert.equal(box.evaluate('state.money'), 15000); assert.equal(box.evaluate('state.respect'), 300, 'no cash or Respect for a run'); assert.equal(json(box, 'findOwnedCar("m3_1").bestET'), null, 'quarter-mile records untouched');
  drive(box, { hold: 4 }); assert.match(sheet(box), /You&#39;ve been quicker/); assert.equal(av(box).best.time, x[0].time, 'a slower run changes no record');
  const mid = box.evaluate('JSON.stringify(state)');
  drive(box, { stopAt: 400 }); assert.equal(stored(box).specialEventPrestige.avalon.session.runsLeft, 2, 'used at launch');
  const again = load(box.storage.get('qmb_mvp_save')); assert.deepEqual([av(again).session.runsLeft, av(again).session.results.length], [2, 2], 'closing the game mid-run never gives it back'); again.evaluate("show('avalon')"); assert.match(screen(again), /2 runs left/);
  box.evaluate("show('garage')"); assert.equal(box.evaluate('yyRun'), null); box.evaluate("show('avalon')"); drive(box); drive(box); assert.equal(av(box).session.runsLeft, 0); assert.match(sheet(box), /See your sheet/); assert.doesNotMatch(sheet(box), /Next opponent/);
  box.evaluate('avPrepare()'); assert.equal(box.evaluate('yyRun'), null, 'no sixth run'); assert.match(screen(box), /yyBoardRow" onclick="avPrepare\(\)" disabled/);
  box.evaluate('avLeave(true)'); const done = av(box); assert.equal(done.session, null); assert.equal(done.carRecords.m3_1.runs, 4); assert.match(sheet(box), /Jaguar XJ220[\s\S]*of 5 beaten[\s\S]*If Fox rings, pick up/);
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
// Five opponents: one from each group, the Jaguar always last, the same after a reload, and different from visit to visit.
{
  const box = invited(); box.evaluate("avEnter('m3_1')"); const field = json(box, 'avSession().field'), groups = json(box, 'AVALON_FIELD');
  assert.equal(field.length, 5); field.forEach((x, i) => assert.ok(groups[i].includes(x.id))); assert.equal(field[4].id, 'av_xj220'); assert.deepEqual(json(load(box.evaluate('JSON.stringify(state)')), 'avSession().field'), field);
  const seen = new Set(json(box, 'Array.from({length:60},()=>avDrawField().map(x=>x.id).join())')); assert.ok(seen.size > 8);
  // Each has its own time, slowest group to quickest, whatever the screen refresh rate, and the result is that time.
  const times = field.map(x => box.evaluate(`avRivalTime(${JSON.stringify(x)})`)); for (let i = 1; i < 5; i++) assert.ok(times[i] < times[i - 1] + .6, times.join());
  for (const f of ['1/30', '1/60', '1/144', '.07']) assert.ok(Math.abs(box.evaluate(`(()=>{let r=avRivalRun(avSession().field[4]);while(!avAdvance(r,${f}));return r.finish.time})()`) - times[4]) < 1e-6, f);
  assert.ok(Math.abs(times[4] - 28.05) < .4);
  // Beaten or not is the two times. Nothing is paid either way.
  for (let i = 0; i < 5; i++) { drive(box); const x = av(box).session.results[i]; assert.equal(x.rival, field[i].id); assert.ok(Math.abs(x.rivalTime - times[i]) < 1e-9); assert.match(sheet(box), new RegExp(`${x.time < x.rivalTime ? 'Won' : 'Lost'} by ${Math.abs(x.time - x.rivalTime).toFixed(2)} s`)); }
  assert.equal(box.evaluate('state.money'), 15000);
  // All five finished: the plaque goes up. A stock M3 beats the first two or three.
  assert.match(sheet(box), /All five\. This is for your wall/); const a = av(box), wins = json(box, 'avSession().results.filter(avWon).length'); assert.equal(a.completed, 1); assert.equal(a.mostWins, wins); assert.ok(wins >= 2 && wins < 5);
  assert.match(box.evaluate('garage()'), new RegExp(`avPlaque ${wins >= 3 ? 'silver' : 'bronze'}`)); for (const [n, c] of [[2, 'bronze'], [3, 'silver'], [5, 'gold']]) { box.evaluate(`state.specialEventPrestige.avalon.mostWins=${n}`); assert.match(box.evaluate('garage()'), new RegExp(`avPlaque ${c}`)); }
  box.evaluate('state.owned=[];state.car=null;state.activeCarId=null'); assert.match(box.evaluate('garage()'), /Empty shed[\s\S]*avPlaque/);
}
// A run given up can't complete a visit: no plaque.
{ const box = invited(); box.evaluate("avEnter('m3_1')"); drive(box, { stopAt: 300 }); box.evaluate("show('avalon')"); for (let i = 0; i < 4; i++) drive(box); assert.equal(av(box).session.runsLeft, 0); assert.equal(av(box).completed, 0); assert.doesNotMatch(box.evaluate('garage()'), /avPlaque/); assert.match(box.evaluate('avalon()'), /No time/); }
// The rare cars stay at Avalon: never for sale, never at an ordinary event, never confused with the player's cars.
{
  const box = load(null); const ids = json(box, 'AVALON_CARS.map(c=>c.id)'); assert.equal(new Set(ids).size, ids.length); assert.deepEqual(json(box, "AVALON_FIELD.flat()").sort(), [...ids].sort());
  for (const id of ids) { assert.equal(box.evaluate(`!!carById('${id}')`), false); assert.ok(json(box, 'Object.keys(CAR_SHAPES)').includes(json(box, `avRivalCar('${id}').look[0]`))); assert.doesNotMatch(box.evaluate(`carArt('${id}')+carThumb('${id}')`), /undefined|NaN/); assert.match(box.evaluate(`carArt('${id}')`), new RegExp(json(box, `avRivalCar('${id}').look[1]`))); }
  for (let i = 0; i < 40; i++) assert.ok(json(box, 'rotateClassifieds().map(l=>l.carId)').every(id => !ids.includes(id))); assert.ok(json(box, 'makeOpponents(300).map(o=>o.id)').every(id => !ids.includes(id)));
}
// The camera holds both cars while they are close, never shrinking them below 60%, then takes two seconds to come back to the player.
{
  const box = load(null); const W = 388, at = (gaps, w = W) => json(box, `(()=>{let r={road:500,rival:{distance:500}};return ${JSON.stringify(gaps)}.map((g,i)=>{r.rival.distance=500+g;let c=avCamera(r,${w},i/60);return {lost:c.lost,scale:c.scale,apart:c.apart,off:c.off,both:c.both}})})()`), hold = (g, n = 300) => at(Array(n).fill(g)).at(-1);
  const near = hold(0).scale; assert.ok(Math.abs(near - W * .6 / 4.6) < 1e-9);
  for (const w of [336, 388, 736]) for (const g of [1, 5, 10, 20, 27.9, -27.9]) { const c = at(Array(60).fill(g), w).at(-1), size = 4.6 * c.scale, you = w / 2 - c.off, other = you + c.apart; assert.equal(c.lost, false); assert.ok(c.scale >= w * .6 / 4.6 * .6 - 1e-9); for (const x of [you, other]) assert.ok(x - size / 2 >= 0 && x + size / 2 <= w, `${w} ${g}: both in view`); }
  const spread = [0, 2, 5, 10, 20, 27.9].map(g => hold(g)); for (let i = 1; i < spread.length; i++) { assert.ok(spread[i].apart > spread[i - 1].apart, 'a bigger gap always looks bigger'); assert.ok(spread[i].scale < spread[i - 1].scale); }
  // Pulling away at 6 m/s: smooth all the way, and two seconds from letting go to the player filling the view again.
  const run = at(Array.from({ length: 600 }, (_, i) => i / 10)), go = run.findIndex(c => c.lost), done = run.findIndex(c => c.lost && c.both <= 1e-9); assert.ok(Math.abs((done - go) / 60 - 2) < .05); assert.ok(Math.abs(run[done].scale - near) < .01 && Math.abs(run[done].off) < .01);
  for (const [i, c] of run.entries()) { const x = W / 2 - c.off, size = 4.6 * c.scale; assert.ok(x - size / 2 >= 0 && x + size / 2 <= W, `frame ${i}: the player is always fully in view`); } assert.ok(run[done].apart - 4.6 * near / 2 > W / 2, 'the other car has left the view by then');
  for (let i = 1; i < run.length; i++) { assert.ok(run[i].apart > run[i - 1].apart - .01, `frame ${i}: it only ever drifts further away`); assert.ok(Math.abs(run[i].scale - run[i - 1].scale) < near * .012, `frame ${i}`); assert.ok(Math.abs(run[i].off - run[i - 1].off) < 6, `frame ${i}: ${run[i].off - run[i - 1].off}`); }
  // Hovering around the edge doesn't flick it back and forth.
  assert.equal(at(Array.from({ length: 600 }, (_, i) => 27 + 3 * Math.sin(i / 9))).filter((c, i, a) => i && c.lost !== a[i - 1].lost).length, 1); assert.equal(at([...Array(200).fill(40), ...Array(200).fill(15)]).at(-1).both, 1);
  assert.deepEqual(json(box, '[[500,480],[500,512],[500,500.2]].map(([a,b])=>avGapText({distance:a,rival:{distance:b}}))'), ['20 m up', '12 m down', 'Level']);
}
// The drive there: free until you arrive. Turning back, opening another page or closing the game on the road costs nothing.
{
  const box = invited(), money = () => box.evaluate('state.money'); box.evaluate("avPickCar('excel_1');avDrive()"); assert.equal(box.evaluate('state.screen'), 'avTravel'); assert.equal(box.evaluate("state.notifications.some(n=>n.event==='avalon'&&!n.dismissed)"), false, 'the invitation is answered'); assert.match(screen(box), /Leg 1 of 5[\s\S]*Hyundai Excel[\s\S]*Entry on arrival[\s\S]*\$5,000/); assert.equal(money(), 20000);
  box.evaluate('avTurnBack()'); assert.deepEqual([box.evaluate('state.screen'), money(), av(box).session], ['avalon', 20000, null]); assert.ok(av(box).invite);
  box.evaluate("avDrive();show('garage')"); assert.equal(box.evaluate('travelClock'), null); box.evaluate('avArrive()'); assert.equal(av(box).session, null, 'a trip you left never arrives');
  box.evaluate("show('avalon');avDrive()"); const road = load(box.evaluate('JSON.stringify(state)')); assert.match(screen(road), /Trip paused/); assert.equal(road.evaluate('state.money'), 20000); road.evaluate('avArrive()'); assert.ok(av(road).session); assert.equal(road.evaluate('state.money'), 15000);
  box.evaluate('avArrive()'); assert.equal(av(box).session.carUid, 'excel_1'); assert.equal(money(), 15000); box.evaluate('avArrive();avDrive()'); assert.equal(money(), 15000, 'charged once'); assert.equal(box.evaluate('state.screen'), 'avalon');
  // And home, to the Shed. A reload on the way is simply home.
  box.evaluate('avLeave(false)'); assert.match(sheet(box), /avDriveHome\(\)/); box.evaluate('avDriveHome()'); assert.equal(box.evaluate('state.screen'), 'avHome'); assert.match(screen(box), /Straight home/); assert.doesNotMatch(screen(box), /Turn back/); assert.equal(load(box.evaluate('JSON.stringify(state)')).evaluate('state.screen'), 'garage');
  const day = box.evaluate('state.day'); box.evaluate('avGetHome()'); assert.deepEqual([box.evaluate('state.screen'), box.evaluate('state.day')], ['garage', day]);
  // Missing the last day on the road isn't possible: no day passes. Going without the fee isn't either.
  const poor = invited(4000); poor.evaluate('avDrive()'); assert.equal(poor.evaluate('state.screen'), 'avalon');
}
// Trophies: hidden while the event is off, one for going, two for the time, one for the Jaguar.
{
  assert.doesNotMatch(load(null, false).evaluate('badges()'), /Avalon|29<\/|\/ 36/); const box = invited(); assert.match(box.evaluate('badges()'), /\/ 37 unlocked/); assert.match(box.evaluate('badges()'), /Spend a day at Avalon/);
  const has = () => json(box, "Object.keys(state.badges).filter(k=>k.startsWith('avalon_'))"); box.evaluate("avEnter('m3_1')"); assert.deepEqual(has(), ['avalon_guest']); drive(box); assert.deepEqual(has(), ['avalon_guest'], 'a stock M3 runs Bronze');
  const at = (time, jag = false) => { box.evaluate(`checkRelevantBadges('avalon_run',{time:${time},beatJaguar:${jag}})`); return has().slice(1); }; assert.deepEqual(at(32.01), []); assert.deepEqual(at(32), ['avalon_mile_silver']); assert.deepEqual(at(29), ['avalon_mile_silver', 'avalon_mile_gold']); assert.deepEqual(at(40, true).at(-1), 'avalon_beat_xj220');
  const save = box.evaluate('JSON.stringify(state)'), off = load(save, false); assert.equal(json(off, "Object.keys(state.badges).filter(k=>k.startsWith('avalon_')).length"), 4, 'kept if the event is off'); off.evaluate('badges()');
  // The notice waits until you leave the runway, so the page there stays one screen tall.
  const note = invited(), due = () => note.evaluate("(pendingGuidanceNotification()||{}).type"); note.evaluate("for(let n of state.notifications)n.dismissed=true;avEnter('m3_1')"); assert.notEqual(due(), 'badge'); note.evaluate('avLeave(false);avDriveHome()'); assert.equal(due(), 'badge');
  // Beating the Jaguar for real, in a car that can.
  const fast = invited(); fast.evaluate("(()=>{let c=makeOwned(carById('m5'),'auto','Manual');c.uid='m5_1';for(const p of Object.keys(UPGRADE_PATHS))c.upgradeStages[p]=UPGRADE_PATHS[p].stages.length-1;c.tuneFresh=true;c.tuneSignature=buildSignature(c);c.dynoQuality=1.1;state.owned.push(c);avEnter('m5_1')})()"); for (let i = 0; i < 5; i++) drive(fast);
  assert.deepEqual(json(fast, "Object.keys(state.badges).filter(k=>k.startsWith('avalon_')).sort()"), ['avalon_beat_xj220', 'avalon_guest', 'avalon_mile_gold', 'avalon_mile_silver']); fast.evaluate('avLeave(false);avDriveHome()'); assert.match(screen(fast), /plaque rides/); assert.equal(av(fast).mostWins, 5);
}
// Who can't enter, and why.
for (const [name, setup, text] of [['short of money', 'state.money=4999', /Entry is \$5,000/], ['race night open', "state.lastEvent={kind:'race',dayAdvanced:false,opponents:[],raceSlots:[],eventDef:EVENT_CALENDAR[0]}", /Finish Race Night first/], ['at the You Yangs', 'youYangsState().entered=true', /Finish at the You Yangs first/], ['no car ready', "state.owned.forEach(c=>{c.inWorkshop=true;c.unavailableUntilDay=state.day+9});state.workshopJob={vehicleId:'m3_1',completeDay:state.day+9}", /No car ready/]]) {
  const box = invited(); box.evaluate(setup); assert.match(box.evaluate('avalon()'), text, name); const money = box.evaluate('state.money'); box.evaluate("avEnter('m3_1')"); assert.equal(av(box).session, null, name); assert.equal(box.evaluate('state.money'), money, name);
}
// The run screen follows the run: distance, the time to beat, and exactly the time on the sheet.
{
  const box = invited(); box.evaluate("avEnter('m3_1');avPrepare()"); assert.match(screen(box), /0 of 1,609 m<\/span><span id="yyAim">Bronze 36 s/); box.evaluate('yyQuit()'); drive(box); assert.equal(box.element('yyTime').textContent, `${av(box).best.time.toFixed(2)} s`); box.evaluate('avPrepare()'); assert.match(screen(box), /Best 33\.\d\d s/);
}
// Medals at their edges.
{ const box = load(null); assert.deepEqual(json(box, '[29,29.01,32,32.01,36,36.01,null].map(avTier)'), ['gold', 'silver', 'silver', 'bronze', 'bronze', 'unranked', 'unranked']); assert.deepEqual(json(box, '[null,{time:40},{time:36},{time:30},{time:28}].map(avNext)'), ['Bronze 36 s', 'Bronze 36 s', 'Silver 32 s', 'Gold 29 s', 'Gold']); }
// Damaged visits, and a car that has gone, never trap the player.
for (const bad of ['{}', '"x"', '{carUid:"m3_1"}', '{carUid:"m3_1",runsLeft:2,results:"x"}']) { const box = invited(); box.evaluate(`state.specialEventPrestige.avalon.session=${bad};state.specialEventPrestige.avalon.carRecords=[];state.specialEventPrestige.avalon.best={};show('avalon')`); assert.match(screen(box), /class="yy/, bad); }
{ const box = invited(); box.evaluate("avEnter('m3_1');state.owned=state.owned.filter(c=>c.uid!=='m3_1');state.car=null;show('avalon')"); assert.match(screen(box), /Car unavailable/); box.evaluate('avPrepare();avLeave(false)'); assert.equal(av(box).session, null); }
// Switched off with a visit open: nothing is held up and nothing is lost.
{ const box = invited(); box.evaluate("avEnter('m3_1')"); const save = box.evaluate('JSON.stringify(state)'), off = load(save, false), day = off.evaluate('state.day'); off.evaluate('skipCalendarDay()'); assert.equal(off.evaluate('state.day'), day + 1); assert.deepEqual(av(off), JSON.parse(save).specialEventPrestige.avalon); }
console.log('Avalon visit checks passed.');
