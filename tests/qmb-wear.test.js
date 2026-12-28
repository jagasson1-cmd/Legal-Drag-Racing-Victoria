'use strict';
// Wear from racing: how often faults come, what brings them on, the same car after a repair, old saves, and one real race through to the report and the drive home.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const json = (g, e) => JSON.parse(g.evaluate(`JSON.stringify(${e})`));
const make = (id = 'commodorev6', trans = 'manual') => { const g = makeGameContext({ seed: 5 }); g.evaluate(`alert=()=>{};state=freshState();state.money=60000;state.respect=60;state.guidance.onboardingDismissed=true;globalThis.c=makeOwned(carById('${id}'),'${trans}','${trans === 'auto' ? 'D' : 'manual'}');c.uid='${id}_test';state.owned=[c];state.activeCarId=c.uid;normaliseGarageState();c=state.car;
  globalThis.often=(run,rel=88)=>{let passes=0,faults=0,by={};for(let i=0;i<40;i++){let x=makeOwned(carById('${id}'),'${trans}','D');x.uid='t'+i;x.baseReliability=rel;calculateBuildEffects(x);for(let p=0;p<1500;p++){passes++;let n=wearPass(x,run);if(n){faults++;by[n]=(by[n]||0)+1;cureFault(x,n)}}}return {every:passes/faults,by}}`); return g; };

{ // How often, driven smoothly to brutally: the agreed rates. A tired car goes sooner.
  const g = make(), every = (s, l, p, rel) => g.evaluate(`often({stress:${s},limiter:${l},penalty:${p}},${rel || 88}).every`);
  const near = (x, want) => assert.ok(x > want * .8 && x < want * 1.2, `${x} against ${want}`); near(every(0, 0, 0), 90); near(every(.4, .05, .05), 40); near(every(.8, .12, .15), 24); near(every(1.2, .35, .3), 16);
  assert.ok(every(.4, .05, .05, 70) < every(.4, .05, .05) * .7); assert.ok(every(0, 0, 0, 100) < 170, 'nothing lasts for ever');
}
{ // How you drive decides what goes first.
  const g = make(), most = run => g.evaluate(`Object.entries(often(${run}).by).sort((a,b)=>b[1]-a[1])[0][0]`);
  assert.equal(most('{stress:0,limiter:0,penalty:0}'), 'Worn tyres'); assert.equal(most('{stress:1.2,limiter:0,penalty:0}'), 'Tired clutch'); assert.equal(most('{stress:0,limiter:1,penalty:0}'), 'Rough idle');
  assert.equal(make('commodorev6', 'auto').evaluate(`Object.keys(often({stress:1,limiter:.1,penalty:0}).by).sort().join()`), 'Old auto fluid,Rough idle,Worn tyres');
  // A stronger clutch does not tire, and new tyres start again.
  g.evaluate(`c.wear={'Worn tyres':50};c.upgradeStages.transmission=1`); assert.deepEqual(json(g, 'wearParts(c)'), ['Worn tyres', 'Rough idle']); g.evaluate(`applyUpgradeToCar(c,currentUpgradeOptions(c).find(u=>u.path==='tyres'))`); assert.equal(g.evaluate(`c.wear['Worn tyres']`), undefined);
}
{ // A fault from racing is the same as one bought with the car, and fixing it puts the car back exactly.
  for (const [id, trans] of [['commodorev6', 'manual'], ['m5', 'manual'], ['corolla', 'auto']]) for (const n of json(make(), 'Object.keys(WEAR.parts)')) {
    const g = make(id, trans), keys = ['power', 'grip', 'reliability', 'basePower', 'baseGrip', 'baseReliability'], at = x => keys.map(k => g.evaluate(`${x}.${k}`)), same = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-3, `${n} ${keys[i]}`));
    const before = at('c'); assert.equal(g.evaluate(`giveFault(c,'${n}')`), true); assert.equal(g.evaluate(`giveFault(c,'${n}')`), false, 'only once'); g.evaluate(`globalThis.bought=makeOwned(carById('${id}'),'${trans}','D',{issues:ISSUES.filter(i=>i.name==='${n}')})`); same(at('c'), at('bought')); g.evaluate(`cureFault(c,'${n}')`); same(at('c'), before);
  }
}
{ // At most one a pass, no random draws, the same again after a reload, and an old save just starts from nothing.
  const g = make(); g.evaluate(`c.wear={'Worn tyres':500,'Tired clutch':400,'Rough idle':300}`); const draws = g.evaluate('Math.calls'), got = [0, 1, 2, 3].map(() => g.evaluate('wearPass(c,{stress:0,limiter:0,penalty:0})'));
  assert.equal(new Set(got.slice(0, 3)).size, 3); assert.equal(got[3], undefined); assert.equal(g.evaluate('Math.calls'), draws); assert.deepEqual(json(g, 'c.issueNames').sort(), ['Rough idle', 'Tired clutch', 'Worn tyres']);
  const s = make(); s.evaluate(`for(let i=0;i<20;i++)wearPass(c,{stress:.4,limiter:0,penalty:0});globalThis.was=JSON.stringify([c.wear,wearLimit(c,'Worn tyres')]);state=migrateGameState(JSON.parse(JSON.stringify(state)));normaliseState();c=state.car`); assert.equal(s.evaluate(`JSON.stringify([c.wear,wearLimit(c,'Worn tyres')])`), s.evaluate('was'));
  const o = make(); assert.equal(o.evaluate('c.wear'), undefined); assert.match(o.evaluate('carSheetHtml(c)'), /Tyre wear<\/dt><dd>Light/); o.evaluate('wearPass(c,{})'); assert.ok(o.evaluate(`c.wear['Worn tyres']`) > 0); assert.doesNotMatch(o.evaluate('JSON.stringify(c)'), /null,"n"|NaN/);
  assert.equal(o.evaluate('wearPass(null,{})'), undefined);
}
{ // One race to the end: the pass wears the car, the report says what went, you can race on, and the drive home is about that.
  const g = make(); g.evaluate(`c.wear={'Tired clutch':139.9};(()=>{let e=eventById('heathcote_legal');while(daysUntil(e)!==0)advanceGameDays(1);travelToEvent(e.id);finishTravel();confirmArrival('race');chooseRoundOpponent(state.lastEvent.raceSlots[0]);state.lastEvent.queueIndex=state.lastEvent.lineup.findIndex(x=>x.type==='player');goToMyRace();startLiveRace(currentLineupEntry().opponentIndex);liveRun.reaction=.1;liveRun.rivalReaction=.1;finishLiveRace(liveRun.playerBase.et)})()`);
  assert.deepEqual(json(g, 'state.car.issueNames'), ['Tired clutch']); assert.ok(g.evaluate(`state.car.wear['Worn tyres']`) > 0); assert.equal(g.evaluate('state.lastEvent.raceReports[0].wore'), 'Tired clutch'); assert.match(g.element('screen').innerHTML, /The clutch is starting to slip/);
  assert.equal(g.evaluate('canRaceAgain()'), true, 'a small fault never stops the car'); assert.equal(g.evaluate('repairsShut()'), true);
  g.evaluate('endEvent()'); assert.ok(json(g, "HOME_FEELS['Tired clutch']").some(l => g.element('screen').innerHTML.includes(g.evaluate(`esc(${JSON.stringify(l)})`)))); g.evaluate("homeArrive();show('garage')"); assert.match(g.element('screen').innerHTML, /Tired clutch[\s\S]*openRepairs/);
}
console.log('Wear checks passed.');
