'use strict';
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Rematch / Next race, held notices, and recovering an online career onto a new device.
const json = (ctx, code) => JSON.parse(ctx.evaluate(`JSON.stringify(${code})`));
function atEvent(seed, runs = 3) {
  const ctx = makeGameContext({ seed });
  ctx.evaluate(`refreshListings();render();(()=>{let c=makeOwned(CARS.find(x=>x.id==='commodorev6'),'auto','D');state.owned.push(c);state.activeCarId=c.uid;state.car=c;normaliseState();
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
  // A device with its own progress is asked, and Cancel keeps it.
  const busy = atEvent(8);
  const reply = { profile: { displayName: 'T', friendCode: 'T' }, save };
  busy.context.fetch = async () => ({ ok: true, json: async () => reply });
  busy.evaluate("prompt=()=>'QMB-X';globalThis.asked='';confirm=m=>{asked=m;return false}");
  await busy.evaluate('recoverGarage()');
  assert.match(busy.evaluate('asked'), /Day 42/); assert.notEqual(busy.evaluate('state.day'), 42);
  console.log('qmb-race-again: ok');
})().catch(e => { console.error(e); process.exit(1); });
