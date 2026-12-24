'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createSandbox } = require('./helpers/game-context');

// Autosave: progress reaches this device after every action and when the page is left, never half-way through a run.
const KEY = 'qmb_mvp_save';
function boot(storage = {}) { // the real startup line, plus document/window listeners
  const box = createSandbox({ seed: 3, storage });
  box.listeners = {};
  const add = (type, fn) => (box.listeners[type] ||= []).push(fn);
  box.context.document.addEventListener = add; box.context.window.addEventListener = add;
  vm.runInContext(box.src.script, box.context);
  box.flush = () => { for (const t of box.timers.splice(0)) if (t.ms === 0) t.fn(); };
  box.saved = () => { const s = box.storage.get(KEY); return s ? JSON.parse(s) : null; };
  box.same = () => assert.equal(box.storage.get(KEY), box.evaluate('JSON.stringify(state)'));
  box.leave = () => { box.context.document.visibilityState = 'hidden'; for (const f of box.listeners.visibilitychange) f(); box.context.document.visibilityState = 'visible'; };
  box.flush();
  return box;
}
const BUY = "(()=>{let l=state.listings.filter(l=>l.price<=state.money)[0];buyCar(l.id)})()";

{ // The reported losses: reward, purchase, waiting a day. Then a real reload.
  const g = boot();
  g.evaluate('ensureDailyBriefing().completed=true;claimDailyReward()'); g.flush(); g.same();
  g.evaluate(BUY); g.flush(); assert.equal(g.saved().owned.length, 1); g.same();
  g.evaluate('nextDayListings()'); g.flush(); assert.equal(g.saved().day, 2); g.same();
  const again = boot({ [KEY]: g.storage.get(KEY) });
  assert.equal(again.evaluate('state.owned.length+"/"+state.day+"/"+state.money'), g.evaluate('state.owned.length+"/"+state.day+"/"+state.money'));
}
{ // Leaving at once, before the scheduled save, still saves; so does pagehide.
  const g = boot(); g.evaluate(BUY); g.leave(); assert.equal(g.saved().owned.length, 1);
  g.evaluate('state.money-=1'); for (const f of g.listeners.pagehide) f(); g.same();
}
{ // An idle tab holding an old game does not overwrite newer progress.
  const g = boot(); g.evaluate(BUY); g.flush();
  const newer = JSON.stringify({ ...g.saved(), money: 123456 }); g.storage.set(KEY, newer); g.leave(); g.evaluate('topStats()'); g.flush();
  assert.equal(g.storage.get(KEY), newer);
}
{ // Travel, arrival, a race (not saved half-done), the result, then a reload at each point.
  const g = boot(); g.evaluate("(()=>{let c=makeOwned(CARS.find(x=>x.id==='commodorev6'),'auto','D');state.owned.push(c);state.activeCarId=c.uid;state.car=c;normaliseState();render()})()"); g.flush();
  const reload = label => { const r = boot({ [KEY]: g.storage.get(KEY) }); assert.ok(r.element('screen').innerHTML.length > 100, `${label}: reloads to a usable screen`); return r; };
  g.evaluate("travelToEvent('heathcote_legal')"); g.flush(); const t = reload('travel'); t.evaluate("finishTravel();confirmArrival('race')"); assert.equal(t.evaluate('state.lastEvent.kind'), 'race');
  g.evaluate('finishTravel()'); g.flush(); reload('arrival');
  g.evaluate("confirmArrival('race');state.lastEvent.runsLeft=2;chooseRoundOpponent(state.lastEvent.raceSlots[0]);goToMyRace();startQueuedPlayerRace()"); g.flush();
  const before = g.storage.get(KEY);
  g.evaluate('startLiveRace(currentLineupEntry().opponentIndex)'); g.flush(); g.leave();
  assert.equal(g.storage.get(KEY), before, 'nothing saved during the pass');
  const mid = reload('mid-race'); assert.equal(mid.evaluate('state.lastEvent.runsLeft+currentLineupEntry().type'), '2player', 'back at the lane call with the run intact');
  g.clock.t = g.evaluate('liveRun.greenScheduledAt') + 5;
  g.evaluate(`rtMarkGreenShown(liveRun,${g.clock.t});rtLaunch(${g.clock.t + 200});finishLiveRace(liveRun.playerBase.et)`); g.flush(); g.same();
  const after = reload('after race'); assert.equal(after.evaluate('state.lastEvent.runsLeft'), 1);
  assert.notEqual(after.evaluate('(currentLineupEntry()||{}).type'), 'player', 'the finished pass cannot be run again');
  // Watching with a bet on: not saved until the pair has finished.
  g.evaluate("show('currentEvent');clearRaceCard();state.lastEvent.runsLeft=0;prepareSpectatorRound()"); g.flush(); const w = g.storage.get(KEY);
  g.evaluate('watchNextLineupRace({bet:false})'); assert.equal(g.evaluate('watchRaceActive'), true); g.flush(); g.leave(); assert.equal(g.storage.get(KEY), w);
}
{ // Reset sticks, a full device is reported rather than hidden, and a damaged save is not overwritten at startup.
  const g = boot(); g.evaluate(BUY); g.flush(); g.evaluate('resetGame()'); g.flush(); assert.equal(g.saved().owned.length, 0);
  g.context.console = { warn() {}, log() {}, error() {} };
  const set = g.context.localStorage.setItem; g.context.localStorage.setItem = () => { throw new Error('full'); };
  g.evaluate("state.money-=1"); assert.equal(g.evaluate('autosaveNow()'), false); assert.match(g.element('autosaveNote').innerHTML, /could not save/);
  g.context.localStorage.setItem = set; assert.equal(g.evaluate('autosaveNow()'), true); assert.match(g.element('autosaveNote').textContent, /Saves automatically/);
  const box = createSandbox({ seed: 3, storage: { [KEY]: '{broken' } });
  assert.throws(() => vm.runInContext(box.src.script, box.context)); assert.equal(box.storage.get(KEY), '{broken');
}
{ // Autosave never talks to the online garage.
  const g = boot(); const n = g.requests.filter(r => r.body.action === 'save').length; g.evaluate(BUY); g.flush(); g.leave();
  assert.equal(g.requests.filter(r => r.body.action === 'save').length, n);
}
console.log('qmb-autosave: ok');
