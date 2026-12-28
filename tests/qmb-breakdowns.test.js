'use strict';
// Big failures: the odds, always a warning first, a whole race that ends in one, the tow, both ways to fix it, the wreckers, selling it broken, and old saves.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const json = (g, e) => JSON.parse(g.evaluate(`JSON.stringify(${e})`));
const page = g => g.element('screen').innerHTML;
const make = (id = 'commodorev6', faults = [], trans = 'manual', more = 0) => { const g = makeGameContext({ seed: 5 }); g.evaluate(`globalThis.sheet='';openSheet=h=>{sheet=h};alert=t=>{globalThis.said=t};state=freshState();state.money=60000;state.respect=500;state.garageCapacity=5;state.guidance.onboardingDismissed=true;
  globalThis.own=(id,trans,faults,uid)=>{let c=makeOwned(carById(id),trans,trans==='auto'?'D':'manual',{issues:ISSUES.filter(i=>faults.includes(i.name))});c.uid=uid;state.owned.push(c);return c};own('${id}','${trans}',${JSON.stringify(faults)},'one');for(let i=0;i<${more};i++)own('corolla','manual',[],'spare'+i);state.activeCarId='one';normaliseGarageState();globalThis.c=state.car`); return g; };
const night = (g, id = 'heathcote_legal') => g.evaluate(`(()=>{let e=eventById('${id}');while(daysUntil(e)!==0)advanceGameDays(1);travelToEvent(e.id);finishTravel();confirmArrival('race')})()`);
// One real pass through the live race loop, a frame at a time.
const pass = g => { g.evaluate(`if(!(state.lastEvent.lineup||[]).some(x=>x.type==='player'&&!x.done))chooseRoundOpponent(state.lastEvent.raceSlots[0]);state.lastEvent.queueIndex=state.lastEvent.lineup.findIndex(x=>x.type==='player'&&!x.done);goToMyRace();startLiveRace(currentLineupEntry().opponentIndex);globalThis.run=liveRun`);
  let launched = false; for (let i = 0; i < 6000 && !g.evaluate('run.finished'); i++) { g.clock.t += 16; g.evaluate(`tickLiveRace(${g.clock.t})`); if (!launched && g.evaluate('!!run.start||!!run.greenScheduledAt&&performance.now()>run.greenScheduledAt+200')) { launched = true; g.evaluate(`rtMarkGreenShown(run,${g.clock.t});rtLaunch(${g.clock.t})`); } if (g.evaluate(`!!run.start&&!run.broke&&run.playerCanShift&&run.gear<gearMaxes(run.playerCar).length&&runRpm(run,(${g.clock.t}-run.start)/1000)>=shiftTarget(run.playerCar)`)) g.evaluate('handleLiveShift()'); }
  assert.equal(g.evaluate('run.finished'), true, 'the race ends'); };
const force = g => g.evaluate(`breakPart=(c,run)=>Object.keys(BREAKS).find(p=>breakChance(c,p,run)>0)||null`);

{ // About 1 in 20 a pass, more if launched hard; never on a car with nothing wrong; the first pass only warns.
  const g = make(), every = (fault, run, trans = 'manual') => g.evaluate(`(()=>{let passes=0,breaks=0,first=0;for(let i=0;i<1500;i++){let c=makeOwned(carById('commodorev6'),'${trans}','D',{issues:ISSUES.filter(x=>x.name==='${fault}')});c.uid='car'+i;c.raceCount=0;for(let p=0;p<400;p++){passes++;let b=breakPart(c,${run});if(b){breaks++;if(!p)first++;break}riskPass(c);c.raceCount++}}if(first)throw new Error('no warning');return breaks?passes/breaks:Infinity})()`);
  const near = (x, lo, hi) => assert.ok(x > lo && x < hi, `${x}`); near(every('Tired clutch', '{stress:.4}'), 16, 23); near(every('Tired clutch', '{stress:1.2}'), 11, 16); near(every('Old auto fluid', '{stress:0}', 'auto'), 21, 30); near(every('Rough idle', '{stress:.4,limiter:.5}'), 10, 15); near(every('Whining diff', '{stress:.8}'), 13, 19); near(every('Poor service history', '{stress:0}'), 65, 105);
  for (const f of ['', 'Worn tyres', 'Minor body damage', 'Cheap previous mods']) assert.equal(every(f, '{stress:1.2,limiter:1}'), Infinity, f);
  assert.equal(g.evaluate('Math.calls') > 0, true); const n = g.evaluate('Math.calls'); g.evaluate(`breakPart(c,{stress:1});riskPass(c)`); assert.equal(g.evaluate('Math.calls'), n, 'no random draws');
}
{ // Warned on the report, then it goes: coasts, loses, out for the night but still there, towed home and off the road.
  const g = make('commodorev6', ['Tired clutch'], 'manual', 1); force(g); night(g); pass(g); assert.match(page(g), /slipping in third\.<\/b> Tired clutch: fix it before it goes/); assert.equal(g.evaluate('c.broken'), undefined); const best = g.evaluate('state.car.bestET');
  g.evaluate("show('currentEvent')"); pass(g); const r = json(g, 'state.lastEvent.raceReports[1]'); assert.equal(r.broke, 'gearbox'); assert.equal(r.result, 'LOSS'); assert.ok(r.yourEt > best + 3 && Number.isFinite(r.yourTrap) && r.yourEighth < best); assert.equal(g.evaluate('state.car.bestET'), best);
  assert.match(page(g), /The gearbox let go/); assert.doesNotMatch(page(g), /NaN|undefined|rematchRace/); assert.deepEqual(json(g, '[canRaceAgain(),hasEventSession(),state.lastEvent.watchesLeft>0,state.car.broken.part]'), [false, true, true, 'gearbox']); assert.ok(g.evaluate(`!!state.badges.trailered_home`), 'Trailered Home');
  g.evaluate("show('currentEvent')"); assert.doesNotMatch(page(g), /undefined|NaN/); const money = g.evaluate('state.money'); g.evaluate('endEvent()'); assert.match(page(g), /towTruck/); assert.equal(g.evaluate('state.money'), money, 'free in Victoria'); assert.equal(g.evaluate('state.activeCarId'), 'spare0', 'you drive the other one'); assert.doesNotMatch(page(g), /homeFeel/);
  g.evaluate(`setActiveCar('one')`); assert.equal(g.evaluate('state.activeCarId'), 'spare0'); assert.match(g.evaluate('said'), /isn't going anywhere/);
}
{ // From interstate the tow costs, never more than you have, and counts in the night's figures. Sold at the track: no tow.
  const go = (money, extra = '') => { const g = make('m5', ['Tired clutch']); night(g, 'bend_open'); g.evaluate(`breakCar(state.car,'gearbox',state.lastEvent);state.money=${money};${extra}globalThis.start=state.money;endEvent()`); return g; };
  assert.equal(go(1000).evaluate('state.money'), 750); assert.equal(go(100).evaluate('state.money'), 0); assert.match(go(1000).evaluate('JSON.stringify(state.lastEvent.eventAccounting)'), /Towed/);
  const s = go(1000, "state.pendingSale={vehicleId:'one',amount:900,buyer:'Kev',carName:'x'};"); assert.equal(s.evaluate('state.money'), 1900);
}
{ // Prices follow the car. It can't race, be worked on or go anywhere else, and it is worth less, but never nothing.
  const cost = json(make(), `['commodorev6','m5'].map(id=>Object.keys(BREAKS).map(p=>[bigCost(p,id),usedCost(p,id)]))`); assert.deepEqual(cost, [[[2800, 1250], [4650, 2100], [1400, 650]], [[6050, 2750], [10100, 4550], [3050, 1350]]]);
  const g = make('commodorev6', ['Tired clutch']), was = g.evaluate('estimateCarValue(c).privateValue'); g.evaluate(`breakCar(c,'engine')`); const now = g.evaluate('estimateCarValue(c).privateValue'); assert.ok(now < was * .6 && now >= 600);
  assert.match(json(g, `raceEntryBlockers(eventById('heathcote_legal'))`).join(), /engine gone/); assert.equal(g.evaluate('yyCarAvailable(c)'), false); assert.equal(g.evaluate('shopBlock({day:0,cost:1})'), 'Fix the car first'); const m = g.evaluate('state.money'); g.evaluate('buyUpgrade(currentUpgradeOptions(c)[0].id)'); assert.equal(g.evaluate('state.money'), m);
  assert.match(g.evaluate('garage()'), /Engine gone[\s\S]*Fix it/); assert.match(g.evaluate(`eventHtml(eventById('heathcote_legal'))`), /Broken down/); assert.equal(g.evaluate(`buyerNotices({id:'o1',amount:500},c).message`), "As it sits. I'll bring a trailer.");
}
{ // The mechanic: three days for a gearbox, and the clutch is done with it. Other faults stay.
  const g = make('commodorev6', ['Tired clutch', 'Worn tyres']), money = g.evaluate('state.money'); g.evaluate(`breakCar(c,'gearbox');openRepairs('one')`); assert.match(g.evaluate('sheet'), /Mechanic \$2,800/); assert.doesNotMatch(g.evaluate('sheet'), /New clutch/); assert.equal(g.evaluate(`bigToMechanic('one')`), true); assert.equal(g.evaluate('state.money'), money - 2800);
  g.evaluate('advanceGameDays(2)'); assert.ok(g.evaluate('!!c.broken')); g.evaluate(`state=migrateGameState(JSON.parse(JSON.stringify(state)));normaliseState();c=state.car;advanceGameDays(1)`); assert.deepEqual(json(g, '[c.broken,c.risk,c.issueNames,carListingBlocked(c)]'), [null, null, ['Worn tyres'], false]); assert.equal(g.evaluate(`raceEntryBlockers(eventById('heathcote_legal')).length`), 0);
}
{ // Broke, with one car and no money: take the part on trust, fit it while you work, and end up square. Shifts are not skipped days.
  const g = make('commodorev6', ['Tired clutch']); g.evaluate(`breakCar(c,'gearbox');state.money=0;openRepairs('one')`); assert.equal(g.evaluate(`takeUsed('one')||bigToMechanic('one')`), false); assert.equal(g.evaluate(`takeUsed('one',true)`), true); assert.equal(g.evaluate('wreckersOwed()'), 1250); assert.equal(g.evaluate(`takeUsed('one',true)`), false);
  assert.match(g.evaluate('sheet'), /Fit the used gearbox/); assert.equal(g.evaluate(`fitUsed('one')`), true); const streak = g.evaluate('state.skipStreak'), day = g.evaluate('state.day'); assert.match(g.evaluate('work()'), /Nev&#39;s Wreckers|Nev's Wreckers/);
  g.evaluate('workWreckers()'); assert.deepEqual(json(g, '[state.day,state.money,wreckersOwed(),state.skipStreak]'), [day + 1, 40, 950, streak === undefined ? null : streak]); g.evaluate('state=migrateGameState(JSON.parse(JSON.stringify(state)));normaliseState();c=state.car'); assert.equal(g.evaluate('wreckersOwed()'), 950);
  for (let i = 0; i < 4; i++) g.evaluate('workWreckers()'); assert.deepEqual(json(g, '[wreckersOwed(),state.money,state.wreckers,!!c.broken,c.issueNames]'), [0, 200, null, false, []]); assert.match(g.evaluate('sheet'), /We're square/); assert.equal(g.evaluate('wreckersCard()'), '', 'no work unless you owe him'); assert.equal(g.evaluate('workWreckers()'), false);
  const p = make('commodorev6', ['Tired clutch'], 'manual', 1); p.evaluate(`breakCar(c,'diff');takeUsed('one',true);state.money=500;payWreckers()`); assert.deepEqual(json(p, '[state.money,wreckersOwed()]'), [0, 150]); p.evaluate(`let s=state.owned[1];breakCar(s,'diff')`); assert.equal(p.evaluate(`takeUsed('spare0',true)`), false, 'one at a time'); night(p); assert.equal(p.evaluate('workWreckers()'), false, 'not from the track');
}
{ // The diff: only behind sticky tyres, not with an upgraded one, never in an ad.
  const g = make(); assert.equal(g.evaluate(`wearParts(c).includes('Whining diff')`), false); g.evaluate('c.upgradeStages.tyres=1'); assert.equal(g.evaluate(`wearParts(c).includes('Whining diff')`), true); g.evaluate(`giveFault(c,'Whining diff');applyUpgradeToCar(c,currentUpgradeOptions(c).find(u=>u.path==='diff'))`); assert.deepEqual(json(g, 'c.issueNames'), []); assert.equal(g.evaluate(`wearParts(c).includes('Whining diff')`), false);
  assert.equal(g.evaluate(`(()=>{for(let i=0;i<4000;i++)if(rollIssues(carById('m5'),'manual').some(x=>x.trackOnly))return true;return false})()`), false);
}
{ // A stronger gearbox can't be lost to a clutch it no longer has, and an old save starts with no risk.
  const g = make('commodorev6', ['Tired clutch']); g.evaluate('c.upgradeStages.transmission=1;c.risk={gearbox:9}'); assert.equal(g.evaluate(`breakChance(c,'gearbox',{stress:2})`), 0);
  const o = make('commodorev6', ['Rough idle']); assert.equal(o.evaluate(`breakChance(c,'engine',{stress:2,limiter:3})`), 0); assert.deepEqual(json(o, 'riskPass(c)'), { part: 'engine', cause: 'Rough idle' }); o.evaluate(`cureFault(c,'Rough idle');riskPass(c)`); assert.equal(o.evaluate('c.risk'), undefined);
}
console.log('Breakdown checks passed.');
