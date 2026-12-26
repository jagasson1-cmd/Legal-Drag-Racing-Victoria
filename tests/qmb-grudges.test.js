'use strict';
// Grudge races: another player's car is rebuilt faithfully and safely, turns up at the next race night, settles in one race,
// pays no cash, and every result reaches the server once.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const ids = { sam: '11111111-1111-4111-8111-111111111111', dave: '22222222-2222-4222-8222-222222222222', open: '33333333-3333-4333-8333-333333333333', result: '44444444-4444-4444-8444-444444444444' };
const copyOf = (g, id, trans, stages) => JSON.parse(g.evaluate(`(()=>{let c=makeOwned(carById('${id}'),'${trans}');c.upgradeStages=${JSON.stringify(stages)};normaliseBuild(c);c.tuneFresh=true;c.dynoQuality=1.1;c.tuneSignature=buildSignature(c);calculateBuildEffects(c);globalThis.original=c;return JSON.stringify(c)})()`));
const board = (car, more = {}) => ({ news: [], drivers: [{ id: ids.sam, driver: 'Sam', car_id: 'civic', car_name: 'Honda Civic', power: 160, best_et: 14.2, updated_at: '2026-12-26T08:00:00+00:00', you: 2, them: 2, called_today: false }], open: car ? [{ id: ids.open, rival_id: ids.sam, driver: 'Sam', car }] : [], results: [], ...more });
const make = (reply) => { const g = makeGameContext({ seed: 5, storage: { qmb_recovery_code: 'TEST-CODE' }, fetchReply: r => /qmb-paddock$/.test(r.url) ? reply(r) : { ok: true, json: {} } });
  g.evaluate(`render=()=>{};globalThis.sheet='';openSheet=h=>{sheet=h};closeCarSheet=()=>{sheet=''};panelOpen=()=>false;cloudSave=async()=>{};state=freshState();socialData={profile:{displayName:'Me'}}`); return g; };
const sent = (g, action) => g.requests.filter(r => r.body && r.body.action === action);
const settle = async () => { for (let i = 0; i < 20; i++) await null; };

(async () => {
  { // The same car: power, weight, grip and time match the original for stock and built cars.
    const g = make(() => ({ ok: true, json: {} }));
    for (const [id, trans, stages] of [['civic', 'manual', {}], ['falconxr6t', 'auto', { intake: 2, ecu: 3, tyres: 3, diff: 1, transmission: 2, weight: 1 }], ['r34gtr', 'manual', { exhaust: 3, ecu: 2, tyres: 4 }], ['toyota2000gt', 'manual', { ecu: 3 }]]) {
      const copy = copyOf(g, id, trans, stages); g.context.copy = copy;
      const pair = JSON.parse(g.evaluate(`JSON.stringify([original,grudgeCar(JSON.parse(JSON.stringify(copy)))].map(c=>[c.id,c.trans,c.power,c.weight,c.grip,c.reliability,c.stallBonus,c.launchBonus]))`));
      assert.deepEqual(pair[1], pair[0], `${id} is rebuilt as it was`);
    }
    // A tampered copy cannot be a monster, carry markup or crash the game.
    g.context.copy = { id: 'civic', trans: '<b>', name: '<img>', basePower: 9e9, baseWeight: -5, baseGrip: 'x', upgradeStages: { ecu: 99, tyres: -4, bogus: 3 }, issueNames: ['<img>', 'Worn tyres'], mods: ['<img>'], tuneVariance: 50, dynoQuality: 50, tuneFresh: true, tuneSignature: 'nope' };
    const c = JSON.parse(g.evaluate('JSON.stringify(grudgeCar(copy))'));
    assert.equal(c.name, 'Honda Civic'); assert.ok(c.power < 400 && c.weight > 700); assert.doesNotMatch(JSON.stringify(c), /<img>|<b>/); assert.deepEqual(c.issueNames, ['Worn tyres']); assert.equal(c.upgradeStages.bogus, undefined); assert.equal(c.trans, 'manual');
    for (const bad of [null, {}, { id: 'nope' }]) { g.context.copy = bad; assert.equal(g.evaluate('grudgeCar(copy)'), null); }
  }

  const builder = make(() => ({ ok: true, json: {} })), samsCar = copyOf(builder, 'falconxr6t', 'manual', { tyres: 2 });
  let offline = false;
  const g = make(r => offline ? { ok: false, json: { error: 'down' } } : r.body.action === 'callOut' ? { ok: true, json: board(samsCar) } : r.body.action === 'board' ? { ok: true, json: board(null) } : { ok: true, json: { settled: true } });
  await g.evaluate('paddockRefresh(true)');
  assert.match(g.evaluate('paddockNewsHtml()'), /Call someone out/, 'the card is there to call from even with no news');
  g.evaluate(`openCallOut('${ids.sam}')`); assert.match(g.evaluate('sheet'), /Call out Sam\?[\s\S]*You 2, Sam 2/);
  await g.evaluate(`grudgeCallOut('${ids.sam}')`);
  assert.deepEqual(sent(g, 'callOut').map(r => r.body.rivalId), [ids.sam]);
  assert.match(g.evaluate('paddockNewsHtml()'), /Sam<\/b> is waiting/);
  g.evaluate(`openCallOut('${ids.sam}')`); assert.doesNotMatch(g.evaluate('sheet'), /grudgeCallOut/, 'not twice');

  // Race night: at the top of the list, once.
  const night = kind => g.evaluate(`(()=>{state.car=makeOwned(carById('civic'),'manual','Manual');state.owned=[state.car];let ev=EVENT_CALENDAR[1],o=makeOpponents(12,ev);state.lastEvent={kind:'${kind}',eventId:ev.id,eventDef:ev,busy:{name:'Quiet night'},opponents:o,raceSlots:[0,1,2],runsLeft:3,watchesLeft:4,lineup:[],queueIndex:0,raceHistory:{}};bringGrudges(state.lastEvent)})()`);
  night('spectate'); assert.equal(g.evaluate('state.lastEvent.opponents.filter(o=>o.grudge).length'), 0, 'only when you are racing');
  night('race'); assert.deepEqual(JSON.parse(g.evaluate('JSON.stringify(state.lastEvent.raceSlots)')), [10, 0, 1, 2]);
  assert.match(g.evaluate('raceSlotCard(10)'), /Sam[\s\S]*Ford Falcon XR6 Turbo[\s\S]*<b>Grudge<\/b>/);
  g.evaluate('openGrudgeHello()'); assert.match(g.evaluate('sheet'), /Sam is here/); g.evaluate(`sheet='';openGrudgeHello()`); assert.equal(g.evaluate('sheet'), '', 'said once');
  const pay = JSON.parse(g.evaluate(`JSON.stringify([true,false].map(w=>calculateRaceRewards(w,state.lastEvent.opponents[10],EVENT_CALENDAR[1],null)))`));
  assert.deepEqual(pay.map(p => [p.cash, p.respect]), [[0, 1], [0, .1]]);

  // One race settles it, even offline, and it is sent once when the line is back.
  offline = true;
  g.evaluate(`grudgeFinish(state.lastEvent.opponents[10],{result:'WIN',yourEt:13.1,oppEt:13.2,margin:.0812,foul:null})`); await settle();
  assert.deepEqual(JSON.parse(g.evaluate('JSON.stringify(state.lastEvent.raceSlots)')), [0, 1, 2]);
  assert.match(g.evaluate('grudgePanel()'), /You got Sam[\s\S]*You 3, Sam 2[\s\S]*Too easy\./);
  night('race'); assert.equal(g.evaluate('state.lastEvent.opponents.filter(o=>o.grudge).length'), 0, 'settled grudges do not come back');
  offline = false; g.requests.length = 0;
  await g.evaluate(`grudgeSayLine('too_easy')`); await g.evaluate(`grudgeSayLine('good_race')`); await g.evaluate('grudgeSend()');
  assert.deepEqual(g.requests.map(r => r.body.action), ['grudgeResult', 'grudgeLine'], 'the result first, then one line');
  assert.deepEqual({ ...g.requests[0].body }, { action: 'grudgeResult', id: ids.open, result: 'won', et: 13.1, rivalEt: 13.2, margin: .0812, eventId: 'calder_test', recoveryCode: 'TEST-CODE' });
  // A car that is not a grudge is left alone, and clears the last panel.
  g.evaluate(`grudgeFinish(state.lastEvent.opponents[0],{result:'LOSS',yourEt:13.1,oppEt:13})`); assert.equal(g.evaluate('grudgePanel()'), '');

  { // The other side: a message, then the sheet with a rerun, marked read once.
    const h = make(r => ({ ok: true, json: board(null, { results: [{ id: ids.result, driver_id: ids.sam, driver: 'Sam <b>', result: 'lost', margin: .08, line: 'too_easy', car_id: 'civic' }] }) }));
    h.evaluate('state.notifications=[]'); await h.evaluate('paddockRefresh(true)');
    const note = h.evaluate('pendingGuidanceNotification()'); assert.equal(note.title, 'Sam <b> beat you by 0.08'); assert.equal(note.message, 'Rerun?');
    h.evaluate('openPendingNotification()'); await settle();
    const sheet = h.evaluate('sheet'); assert.match(sheet, /Too easy\./); assert.match(sheet, />Rerun</); assert.match(sheet, /Sam &lt;b&gt;/); assert.doesNotMatch(sheet, /Sam <b>/);
    assert.equal(sent(h, 'grudgeSeen').length, 1); assert.equal(h.evaluate('pendingGuidanceNotification()'), null);
  }
  { // An unknown line is never shown as text; without an online garage nothing appears.
    const h = make(() => ({ ok: true, json: board(null, { results: [{ id: ids.result, driver_id: ids.sam, driver: 'Sam', result: 'won', margin: null, line: 'rude_words', car_id: 'nope' }] }) }));
    h.evaluate('state.notifications=[]'); await h.evaluate('paddockRefresh(true)');
    assert.equal(h.evaluate('grudgeMessage().title'), 'Sam came for you and lost'); h.evaluate(`openGrudgeResult('${ids.result}')`); assert.doesNotMatch(h.evaluate('sheet'), /rude/);
    h.evaluate('socialData=null'); assert.equal(h.evaluate('paddockNewsHtml()'), ''); assert.equal(h.evaluate('grudgeMessage()'), null);
  }
  // Three call-outs a day, whoever they are to. The server decides; the game only stops offering.
{
  const g = make(() => ({ ok: true, json: board(null) }));
  const day = (...called) => g.evaluate(`globalThis.sheet='';openSheet=h=>{sheet=h};grudgeBoard={open:[],results:[],drivers:${JSON.stringify(['A', 'B', 'C', 'D'].map((n, i) => ({ id: ids.sam.slice(0, -1) + i, driver: n, car_id: 'civic', you: 0, them: 0, called_today: called.includes(n) })))}}`);
  const list = () => g.evaluate('openGrudgeList(),sheet'), ask = i => g.evaluate(`openCallOut(grudgeBoard.drivers[${i}].id),sheet`);
  day(); assert.match(list(), /3 left today/); assert.match(ask(3), /grudgeCallOut\(/);
  day('A', 'B'); assert.match(list(), /1 left today/); assert.match(ask(3), /grudgeCallOut\(/); assert.match(ask(0), /Once a day\. Try tomorrow\./);
  day('A', 'B', 'C'); assert.match(list(), /Three call-outs a day\. More tomorrow\./); assert.match(ask(3), /Three call-outs a day\. Try tomorrow\./); assert.doesNotMatch(ask(3), /grudgeCallOut\(/); assert.match(ask(0), /Once a day/);
  // Someone who beat you still tells you about it, but there is no rerun left today.
  const heard = () => g.evaluate(`grudgeBoard.results=[{id:'${ids.open}',driver:'D',driver_id:grudgeBoard.drivers[3].id,result:'lost',margin:.2,car_id:'civic'}];openGrudgeResult('${ids.open}');sheet`);
  assert.doesNotMatch(heard(), /Rerun/); day('A'); assert.match(heard(), /Rerun/);
  const server = require('node:fs').readFileSync(require('node:path').join(__dirname, '../supabase/functions/qmb-paddock/index.ts'), 'utf8');
  assert.equal(Number(/CALL_OUTS_A_DAY = (\d+);/.exec(server)[1]), g.evaluate('GRUDGES.perDay'), 'the game and the server agree');
}
console.log('Grudge race checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
