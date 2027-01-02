const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');

// Betting is part of the scene, not something to look up to: a winning bet pays cash and nothing else, and the trophy
// for winning one is retired. Players who already have that trophy keep it.
const save = fs.readFileSync(path.join(__dirname, 'fixtures/saves/v2-garage.json'), 'utf8');
function night() {
  const ctx = makeGameContext({ seed: 5, storage: { qmb_mvp_save: save } });
  ctx.evaluate(`refreshListings();loadGame(false);render();state.respect=400;state.money=5000;(()=>{let e=eventById('calder_test');while(daysUntil(e)!==0)state.day++;travelToEvent(e.id);finishTravel();confirmArrival('spectate')})()`);
  return ctx;
}
const settle = (ctx, won) => ctx.evaluate(`(()=>{let e=state.lastEvent,x=currentLineupEntry(),a=e.opponents[x.aIdx],b=e.opponents[x.bIdx],before=[state.money,state.respect];finishWatchRun(a,b,{et:12,trap:180},{et:13,trap:170},{bet:true,stake:200,picked:${won ? 'a' : 'b'},approach:'quiet',informed:true});return JSON.stringify([state.money-before[0],state.respect-before[1]])})()`);

{
  const ctx = night();
  assert.deepEqual(JSON.parse(settle(ctx, true)), [400, 0], 'a win pays twice the stake and no Respect');
  assert.equal(ctx.evaluate("hasBadge('read_the_form')"), false, 'and no trophy');
  assert.equal(ctx.evaluate('state.accounting.at(-1).respectDelta'), 0);
  assert.deepEqual(JSON.parse(settle(ctx, false)), [0, 0], 'a loss is unchanged: the stake went when the bet was placed');
}
{
  // Retired trophy: hidden and not counted for a new player, kept and counted for one who has it.
  const ctx = night(), page = () => ctx.evaluate('badges()'), total = html => Number(/\/ (\d+) unlocked/.exec(html)[1]);
  const without = page();
  assert.doesNotMatch(without, /Read the Form/); assert.match(without, /Walk Away/, 'stopping while ahead stays');
  ctx.evaluate("state.badges.read_the_form={unlockedAt:'2026-12-01T00:00:00.000Z',gameDay:9,carId:null,context:{}};saveGame()");
  const again = makeGameContext({ seed: 5, storage: { qmb_mvp_save: ctx.storage.get('qmb_mvp_save') } });
  again.evaluate('loadGame(false);render()');
  assert.equal(again.evaluate("hasBadge('read_the_form')"), true, 'kept through a save and load');
  const withIt = again.evaluate('badges()');
  assert.match(withIt, /Read the Form/); assert.equal(total(withIt), total(without) + 1);
}
console.log('Quarter Mile Builder betting reward checks passed.');
