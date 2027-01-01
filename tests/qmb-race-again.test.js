'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Rematch / Next race, held notices, and recovering an online career onto a new device.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
function atEvent(seed, runs = 3) {
  const ctx = makeGameContext({ seed });
  ctx.evaluate(`REMATCH.chance=0;refreshListings();render();(()=>{let c=makeOwned(CARS.find(x=>x.id==='commodorev6'),'auto','D');state.owned.push(c);state.activeCarId=c.uid;state.car=c;normaliseState();
    travelToEvent('heathcote_legal');finishTravel();confirmArrival('race');state.lastEvent.runsLeft=${runs}})()`);
  return ctx;
}
function race(ctx) { // launch 0.2 s after green, then finish through the real result path
  const i = ctx.evaluate('currentLineupEntry().opponentIndex');
  ctx.evaluate(`startLiveRace(${i})`);
  ctx.clock.t = ctx.evaluate('liveRun.greenScheduledAt') + 5;
  ctx.evaluate(`rtMarkGreenShown(liveRun,${ctx.clock.t});rtLaunch(${ctx.clock.t + 200});finishLiveRace(liveRun.playerBase.et)`);
  return i;
}
const screen = ctx => ctx.element('screen').innerHTML;

for (const seed of [2, 9, 31]) {
  const ctx = atEvent(seed);
  ctx.evaluate('chooseRoundOpponent(state.lastEvent.raceSlots[0]);goToMyRace()');
  const watches = ctx.evaluate('state.lastEvent.watchesLeft');
  const i = race(ctx);
  assert.match(screen(ctx), new RegExp(`rematchRace\\(${i}\\)`)); assert.match(screen(ctx), /nextRace\(\)/); assert.match(screen(ctx), /2 runs left tonight/);
  assert.equal(ctx.evaluate('raceFocus'), true, 'notices are held on the report');

  ctx.evaluate(`rematchRace(${i})`);
  assert.match(screen(ctx), /Stage and launch/, 'one tap back to staging');
  assert.match(screen(ctx), /class="btns rnSetupGo"><button class="btn" onclick="startLiveRace\(/, 'staging keeps its launch button in the always-visible bar');
  assert.equal(ctx.evaluate('currentLineupEntry().type+currentLineupEntry().opponentIndex'), 'player' + i, 'same opponent');
  assert.equal(ctx.evaluate('state.lastEvent.runsLeft'), 2, 'staging itself costs nothing');
  race(ctx);
  assert.equal(ctx.evaluate('state.lastEvent.runsLeft'), 1, 'a rematch uses one run');
  assert.equal(ctx.evaluate('state.lastEvent.watchesLeft'), watches, 'watch chances untouched');

  ctx.evaluate('nextRace()');
  assert.match(screen(ctx), /id="opponentList"/); assert.equal(ctx.evaluate('raceFocus'), false, 'notices return');
  ctx.evaluate(`chooseRoundOpponent(${i});goToMyRace()`); race(ctx);
  assert.match(screen(ctx), /Leave event/); assert.doesNotMatch(screen(ctx), /rematchRace|nextRace/);
  ctx.evaluate(`rematchRace(${i})`);
  assert.equal(ctx.evaluate('state.lastEvent.runsLeft'), 0, 'no rematch without a run');
}
{ // Watching and betting stay in front of the player on the report.
  const ctx = atEvent(12, 1); ctx.evaluate('state.respect=60;state.money=9000;chooseRoundOpponent(state.lastEvent.raceSlots[0]);goToMyRace()');
  ctx.evaluate("state.lastEvent.lineup.push({type:'npc',aIdx:0,bIdx:1,done:false,label:'Race X'})"); race(ctx);
  const actions = () => screen(ctx).match(/<div class="btns rnNext">.*?<\/div>/)[0];
  assert.match(actions(), /^<div class="btns rnNext"><button class="btn" onclick="watchOrBet\(\)">Watch or bet/, 'with no runs left, watching comes before leaving');
  assert.match(actions(), /class="btn secondary" onclick="endEvent/);
  ctx.evaluate('watchOrBet()'); assert.match(screen(ctx), /id="raceCard"/); assert.match(screen(ctx), /onclick="betNextLineupRace\(\)" >/); assert.match(screen(ctx), /onclick="watchNextLineupRace\(false\)" >/);
  const left = ctx.evaluate('state.lastEvent.watchesLeft');
  // The card is finished: one tap still brings up another race, and it costs nothing until watched.
  ctx.evaluate('clearRaceCard();watchOrBet()'); assert.match(screen(ctx), /id="raceCard"/); assert.equal(ctx.evaluate('state.lastEvent.watchesLeft'), left);
  ctx.evaluate('betNextLineupRace()'); assert.match(screen(ctx), /Side bet: next queued race/);
  // No watch chances either: only leaving is offered as the main action.
  ctx.evaluate('state.lastEvent.watchesLeft=0;clearRaceCard()'); assert.doesNotMatch(ctx.evaluate('raceNextActions()'), /watchOrBet/);
  // Runs and races both left: rematch first, watching next, and skipping is spelled out.
  ctx.evaluate("state.lastEvent.runsLeft=2;state.lastEvent.watchesLeft=5;state.lastEvent.lineup=[{type:'npc',aIdx:0,bIdx:1,done:false,label:'Race 1'}];state.lastEvent.queueIndex=0");
  assert.match(ctx.evaluate('raceNextActions()'), /watchOrBet/); assert.match(ctx.evaluate('raceNextActions()'), /Racing again skips the last 1 race on the card/);
  ctx.evaluate('state.respect=5'); assert.match(ctx.evaluate('raceNextActions()'), />Watch the next race</, 'no betting offer below 10 Respect');
}
{ // A finished card is never a dead end: watching or skipping the last race brings up the next one, with betting.
  const ctx = atEvent(12, 0); ctx.evaluate('state.respect=60;state.money=9000');
  const ready = label => { assert.match(screen(ctx), /id="raceCard"/, label); assert.match(screen(ctx), /onclick="betNextLineupRace\(\)" >/, label); };
  const left = ctx.evaluate('state.lastEvent.watchesLeft');
  ctx.evaluate("show('currentEvent')"); ready('opening the event');
  ctx.evaluate("clearRaceCard();show('currentEvent')"); ready('back from the last board');
  ctx.evaluate("while(state.lastEvent.lineup.filter(r=>!r.done).length>1)skipNextLineupRace();skipNextLineupRace()"); ready('skipping the last race');
  assert.equal(ctx.evaluate('state.lastEvent.watchesLeft'), left, 'a new card costs no watch chances');
  const round = ctx.evaluate('state.lastEvent.roundNo'); ctx.evaluate("show('home');show('currentEvent')"); assert.equal(ctx.evaluate('state.lastEvent.roundNo'), round, 'a waiting card is kept');
  ctx.evaluate("clearRaceCard();state.lastEvent.watchesLeft=0;show('currentEvent')"); assert.match(screen(ctx), /No runs or watch chances remain/);
  ctx.evaluate("state.lastEvent.runsLeft=1;state.lastEvent.watchesLeft=5;show('currentEvent')"); assert.match(screen(ctx), /id="opponentList"/, 'with a run left, choosing an opponent still comes first');
}
{ // Choosing an opponent: every call-up has one row, one Race button, honest labels, and rematches owed stand out.
  const ctx = atEvent(21, 3); ctx.evaluate("show('currentEvent')");
  const slots = json(ctx, 'state.lastEvent.raceSlots');
  assert.equal((screen(ctx).match(/class="opponent oppRow/g) || []).length, slots.length);
  for (const i of slots) {
    const o = json(ctx, `state.lastEvent.opponents[${i}]`), row = ctx.evaluate(`raceSlotCard(${i})`);
    assert.equal(row.split(`chooseRoundOpponent(${i})`).length - 1, 1, 'one way to queue'); assert.match(row, new RegExp(`<button[^>]*onclick="chooseRoundOpponent\\(${i}\\)"`));
    for (const text of [o.name, o.driver, o.visible, o.drive, o.trans === 'auto' ? 'Auto' : 'Manual', ctx.evaluate(`opponentPaceLabel(state.lastEvent.opponents[${i}])`).replace(' on paper', '')]) assert.ok(row.includes(text), `${o.id} row shows ${text}`);
    assert.doesNotMatch(row, /oppOwed|oppHistory/);
  }
  const record = (w, l) => { ctx.evaluate(`Object.assign(getEventRaceRecord(state.lastEvent.opponents[${slots[0]}]),{attempts:${w + l},wins:${w},losses:${l}})`); return ctx.evaluate(`raceSlotCard(${slots[0]})`); };
  assert.match(record(0, 2), /oppOwed.*Rematch owed\.<\/b> Revenge bonus if you win\. Record 0-2/s); assert.match(record(1, 1), /Beaten tonight/); assert.doesNotMatch(record(1, 1), /oppOwed/);
  ctx.evaluate(`state.lastEvent.opponents[${slots[0]}].driver='<img src=x>'`); assert.doesNotMatch(ctx.evaluate(`raceSlotCard(${slots[0]})`), /<img/);
}
{ // Did not leave: same buttons; then an offer that arrives mid-focus waits.
  const ctx = atEvent(4);
  ctx.evaluate('chooseRoundOpponent(state.lastEvent.raceSlots[0]);goToMyRace()');
  const i = ctx.evaluate('currentLineupEntry().opponentIndex');
  ctx.evaluate(`startLiveRace(${i});liveRun.noLaunch=true;rtFinishNoLaunch()`);
  assert.match(screen(ctx), new RegExp(`rematchRace\\(${i}\\)`));
  ctx.evaluate("notifyMarketOffer({buyer:'Kaz',amount:5000},'Holden Commodore V6')");
  assert.equal(ctx.element('marketToast').classList.contains('show'), false);
  assert.equal(ctx.evaluate('marketToastHeld'), true);
}
{ // First-steps guidance is dropped once it is out of date.
  const ctx = atEvent(4);
  ctx.evaluate("state.notifications=[{id:'guidance_welcome',type:'guidance',title:'W',message:'',dismissed:false}]");
  assert.equal(ctx.evaluate('pendingGuidanceNotification()'), null);
}

// Recovery on a new device: the online career is loaded and never overwritten by the blank game.
(async () => {
  const cloud = atEvent(8); cloud.evaluate('state.day=42;state.money=77777');
  const save = { state: json(cloud, 'state'), updatedAt: 0 };
  for (const loginHasSave of [true, false]) {
    const profile = { displayName: 'Test', friendCode: 'TEST0000' };
    const ctx = makeGameContext({ seed: 1, fetchReply: r => ({ ok: true, json: r.body.action === 'login' && !loginHasSave ? { profile } : { profile, save } }) });
    ctx.evaluate("refreshListings();render();prompt=()=>'QMB-X';confirm=()=>{throw new Error('a new game needs no question')}");
    await ctx.evaluate('recoverGarage()');
    assert.equal(ctx.evaluate('state.day+"/"+state.money'), '42/77777');
    await ctx.evaluate('cloudSave(false)');
    const sent = ctx.requests.filter(r => r.body.action === 'save');
    assert.ok(sent.length && sent.every(r => r.body.state.day === 42), 'the sync sends the recovered career');
  }
  // A device with its own progress is asked first, and closing the question changes nothing. The choices are covered in qmb-one-copy.
  const busy = atEvent(8);
  const reply = { profile: { displayName: 'T', friendCode: 'T' }, save };
  busy.context.fetch = async () => ({ ok: true, json: async () => reply });
  busy.evaluate("prompt=()=>'QMB-X';globalThis.asked='';openSheet=h=>{asked=h}");
  const was = busy.evaluate('JSON.stringify([state.day,state.money,state.owned.length])');
  await busy.evaluate('recoverGarage()');
  assert.match(busy.evaluate('asked'), /Day 42/); assert.equal(busy.evaluate('JSON.stringify([state.day,state.money,state.owned.length])'), was); assert.equal(busy.evaluate('localStorage.getItem(QMB_RECOVERY_STORAGE)'), null);
  console.log('qmb-race-again: ok');
})().catch(e => { console.error(e); process.exit(1); });
