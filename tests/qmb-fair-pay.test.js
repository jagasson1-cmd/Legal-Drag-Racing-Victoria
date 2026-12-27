'use strict';
// Prize money by how the two cars compare: 60% for a slower car, the event's prize for a close match, 130% for a quicker one.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const game = () => { const g = makeGameContext({ seed: 7 }); g.evaluate(`state=freshState();state.car=makeOwned(carById('silvia'),'manual','Manual');state.owned=[state.car];state.activeCarId=state.car.uid;normaliseState();
  globalThis.rival=k=>{let o=makeOwned(carById('silvia'),'manual','Manual');o.entryId='r'+k;o.driver='Test';o.type='x';o.power=state.car.power*k;return o};globalThis.ev=eventById('state_grudge');globalThis.pay=(win,o,rec)=>calculateRaceRewards(win,o,ev,rec||null)`); return g; };
const J = (g, x) => JSON.parse(g.evaluate(`JSON.stringify(${x})`));

{ // The pay always agrees with the tag the player sees, at every event.
  const g = game();
  assert.deepEqual(J(g, "[.6,1,1.5].map(k=>[opponentPaceLabel(rival(k)),pay(true,rival(k)).cash])"), [['slower on paper', 390], ['close match on paper', 650], ['quicker on paper', 845]]);
  for (const [id, prize, low, high] of J(g, "EVENT_CALENDAR.map(e=>[e.id,e.winPayout,calculateRaceRewards(true,rival(.6),e,null).cash,calculateRaceRewards(true,rival(1.5),e,null).cash])")) assert.deepEqual([low, high], [Math.round(prize * .6), Math.round(prize * 1.3)], id);
  assert.equal(g.evaluate("winPayRange(ev)"), '$390 to $845');
  assert.deepEqual(J(g, "[.6,1,1.5].map(k=>pay(false,rival(k)).cash)"), [0, 0, 0], 'losing pays nothing');
}
{ // The rules already there still stack on top, and Respect is untouched.
  const g = game();
  assert.deepEqual(J(g, "[{wins:1,losses:0},{wins:2,losses:0},{wins:0,losses:1}].map(r=>pay(true,rival(.6),r).cash)"), [Math.round(390 * .45), Math.round(390 * .25), Math.round(390 * 1.5)]);
  assert.ok(Math.abs(g.evaluate("pay(true,rival(.6)).respect") - (.35 + .75) * 1.65) < 1e-9);
  assert.equal(J(g, "pay(true,Object.assign(rival(1.5),{grudge:'g'})).cash"), 0, 'grudges still have no prize money');
  assert.deepEqual(J(g, "[.6,1].map(k=>pay(true,rival(k)).details)"), [['Slower car, less prize money'], []]);
}
{ // No car, no crash: the event's own prize.
  const g = game(); assert.equal(g.evaluate("(()=>{let o=rival(1);state.car=null;return payTier(o)})()"), 'close');
}
{ // The rival's card shows what the win would really pay, including a repeat. A grudge shows none.
  const g = game(); g.evaluate("state.lastEvent={kind:'race',eventId:ev.id,eventDef:ev,eventName:ev.name,opponents:[rival(.6),rival(1.5),Object.assign(rival(1),{grudge:'g'})],raceSlots:[0,1,2],raceHistory:{},busy:{name:'Quiet night'}}");
  assert.match(g.evaluate('raceSlotCard(0)'), /slower<\/span> <span class="oppPays">Win \$390</); assert.match(g.evaluate('raceSlotCard(1)'), /quicker<\/span> <span class="oppPays">Win \$845</); assert.doesNotMatch(g.evaluate('raceSlotCard(2)'), /oppPays/);
  g.evaluate("getEventRaceRecord(state.lastEvent.opponents[0]).wins=1;getEventRaceRecord(state.lastEvent.opponents[0]).attempts=1"); assert.match(g.evaluate('raceSlotCard(0)'), /Win \$176</);
  assert.match(g.evaluate("payLine(rival(1.5),845)"), /Tough win\. They had the quicker car\..*\$845/); assert.equal(g.evaluate("payLine(rival(1),0)"), '');
}
console.log('Fair pay checks passed.');
