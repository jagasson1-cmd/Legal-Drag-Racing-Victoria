const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Take a Sickie: when it is offered, what it costs, what it keeps, and that the karts themselves behave. The screens were checked in a browser.
const load = (save, on = true) => { const box = makeGameContext({ seed: 3, storage: save ? { qmb_mvp_save: save } : {} }); box.evaluate(`KARTS.enabled=${on};refreshListings();loadGame(false);globalThis.opened=null;KartRace.open=g=>{globalThis.opened=g;return true};render()`); return box; };
const json = (box, x) => JSON.parse(box.evaluate(`JSON.stringify(${x})`) || 'null');
const at = (box, day) => box.evaluate(`state.day=${day};state.screen='event';render()`), QUIET = [10, 16, 22, 30, 36, 42, 46, 52, 60];

// Switched off: nothing shown, nothing saved.
{ const box = load(null, false); assert.equal(makeGameContext().evaluate('KARTS.enabled'), true, 'ships switched on'); at(box, 10); assert.doesNotMatch(box.evaluate('event()'), /Sickie/); box.evaluate('kartOpen()'); assert.equal(box.evaluate('opened'), null); assert.equal(box.evaluate("'karting' in state"), false); assert.equal(box.evaluate('kartPlaque()'), ''); }
// Offered on quiet days only, whatever the player has unlocked.
for (const respect of [0, 60]) { const box = load(); box.evaluate(`state.respect=${respect}`); const days = []; for (let d = 1; d <= 60; d++) { at(box, d); const page = box.evaluate('event()'), shown = /Take a Sickie/.test(page); assert.equal(shown, /Nothing on today/.test(page), `day ${d}`); if (shown) days.push(d); } assert.deepEqual(days, QUIET); }
// Opening an older save with it on changes nothing in the save until a sickie is paid for.
{ const save = load(null, false).evaluate('JSON.stringify(state)'); assert.deepEqual(JSON.parse(load(save).evaluate('JSON.stringify(state)')), JSON.parse(load(save, false).evaluate('JSON.stringify(state)'))); }
// Not while you are somewhere else, and not without the fee. An open You Yangs gate or an Avalon invitation doesn't stop it.
{
  const box = load(); at(box, 10); const ok = () => box.evaluate('kartDay()'); assert.equal(ok(), true); box.evaluate('youYangsState().invited=true;youYangsState().entered=true'); assert.equal(ok(), false); box.evaluate('youYangsState().entered=false'); assert.equal(ok(), true);
  box.evaluate("state.pendingArrival={}"); assert.equal(ok(), false); box.evaluate("state.pendingArrival=null;state.lastEvent={kind:'race',over:false}"); assert.equal(ok(), !box.evaluate('hasEventSession()')); box.evaluate('state.lastEvent=null;state.money=49;kartOpen()'); assert.equal(box.evaluate('opened'), null); assert.match(box.evaluate('kartCalendarRow()'), /disabled/); assert.equal(box.evaluate('kartPay()'), false); assert.equal(box.evaluate('state.day'), 10);
}
// Looking is free. The fee and the day go once, together, before the first start; the workshop moves on as it does for Skip Day.
{
  const box = load(); at(box, 10); box.evaluate('state.money=500;state.respect=12'); const before = json(box, 'state'); box.evaluate('kartOpen();opened.onClose()'); assert.deepEqual([box.evaluate('state.day'), box.evaluate('state.money')], [10, 500]); assert.equal(box.evaluate("'karting' in state"), false);
  box.evaluate("(()=>{let c=makeOwned(carById('m3'),'manual','Manual');c.uid='m3_1';state.owned=[c];state.car=c;state.activeCarId=c.uid;c.inWorkshop=true;state.workshopJob={vehicleId:c.uid,upgradeId:'none',upgradeName:'Test job',completeDay:11}})()");
  box.evaluate('kartOpen()'); assert.equal(box.evaluate('opened.pay()'), true); assert.deepEqual([box.evaluate('state.day'), box.evaluate('state.money'), box.evaluate('state.respect')], [11, 450, 12]); assert.equal(box.evaluate('state.workshopJob'), null); assert.equal(box.evaluate('opened.pay()'), false, 'day 11 has an event, so never twice'); assert.equal(box.evaluate('state.money'), 450);
  const saved = JSON.parse(box.storage.get('qmb_mvp_save')); assert.deepEqual([saved.day, saved.money, saved.karting.sickies], [11, 450, 1], 'closing the game at the track keeps the day used');
  // Records: only better laps, and they survive a reload with everything else.
  box.evaluate("opened.onBest('club grip',19.5);opened.onBest('club grip',20);opened.onBest('club grip',19.1);opened.onFinal({track:'club',feel:'grip',won:false,beaten:['kid','nobody']});opened.onClose()"); assert.equal(box.evaluate('state.screen'), 'kartBack'); box.evaluate('kartGetHome()'); assert.equal(box.evaluate('state.screen'), 'event');
  const back = load(box.evaluate('JSON.stringify(state)')); assert.deepEqual(json(back, 'state.karting'), { version: 1, sickies: 1, finals: 1, best: { 'club grip': 19.1 }, wins: {}, beaten: { kid: 1 } }); assert.ok(before);
  const off = load(box.evaluate('JSON.stringify(state)'), false); assert.equal(json(off, 'state.karting').finals, 1, 'kept if it is switched off again');
}
// The drive there and home. Free until the first start; leaving the page, or a reload, just ends the trip.
{
  const box = load(), at10 = () => at(box, 10); at10(); box.evaluate("state.money=500;(()=>{let c=makeOwned(carById('m3'),'manual','Manual');c.uid='m3_1';state.owned=[c];state.car=c;state.activeCarId=c.uid})();kartDrive()"); const page = b => b.element('screen').innerHTML;
  assert.equal(box.evaluate('state.screen'), 'kartOut'); assert.match(page(box), /Leg 1 of 5[\s\S]*Turn back[\s\S]*Now to get past work\.[\s\S]*\$50/); assert.equal(box.evaluate('opened'), null); box.evaluate('kartTurnBack()'); assert.deepEqual([box.evaluate('state.screen'), box.evaluate('state.day'), box.evaluate('state.money')], ['event', 10, 500]);
  box.evaluate("kartDrive();show('garage');kartArrive()"); assert.equal(box.evaluate('opened'), null, 'a trip you left never arrives'); at10(); box.evaluate('kartDrive()'); const road = load(box.evaluate('JSON.stringify(state)')); assert.match(page(road), /Trip paused/); road.evaluate('kartArrive()'); assert.ok(road.evaluate('!!opened')); assert.equal(road.evaluate('state.day'), 10);
  box.evaluate('kartArrive();opened.onClose()'); assert.equal(box.evaluate('state.screen'), 'event', 'not today: no drive home to sit through'); at10(); box.evaluate('state.car.inWorkshop=true;kartDrive()'); assert.match(page(box), /in a mate's car/); box.evaluate('kartArrive();opened.pay();opened.onClose()'); assert.equal(box.evaluate('state.screen'), 'kartBack'); assert.match(page(box), /Practise the cough/); assert.doesNotMatch(page(box), /Turn back/);
  const home = load(box.evaluate('JSON.stringify(state)')); assert.equal(home.evaluate('state.screen'), 'event'); assert.equal(home.evaluate('state.day'), 11); box.evaluate('kartGetHome()'); assert.deepEqual([box.evaluate('state.screen'), box.evaluate('state.day'), box.evaluate('state.money')], ['event', 11, 450]);
}
// The plaque and the trophy: a final won on every track. Silver, then gold for every track on both kinds of tyre.
{
  const box = load(); at(box, 10); box.evaluate('kartOpen();opened.pay()'); const win = (t, f) => box.evaluate(`opened.onFinal({track:'${t}',feel:'${f}',won:true,beaten:['deb','macca','kid']})`), has = () => box.evaluate("!!state.badges.kart_all_tracks");
  assert.match(win('club', 'grip'), /Finals so far: 1\. You beat Deb 1, Macca 1, Birthday kid 1\./); win('tight', 'drift'); assert.equal(box.evaluate('kartPlaque()'), ''); assert.equal(has(), false); assert.match(win('fast', 'grip'), /plaque for the Shed/); assert.equal(has(), true); assert.match(box.evaluate('kartPlaque()'), /silver/); box.evaluate('opened.onClose()'); assert.match(box.evaluate('kartBack()'), /under your jacket/); box.evaluate('kartGetHome()'); assert.equal(box.evaluate('state.screen'), 'garage'); assert.match(box.evaluate('garage()'), /Hire karts plaque, silver/);
  win('club', 'drift'); win('tight', 'grip'); assert.match(box.evaluate('kartPlaque()'), /silver/); win('fast', 'drift'); assert.match(box.evaluate('kartPlaque()'), /gold/); at(box, 16); assert.match(box.evaluate('kartCalendarRow()'), /3 of 3 tracks won/); assert.match(box.evaluate('badges()'), /\/ 34 unlocked/); assert.match(box.evaluate('badges()'), /Doctor's Certificate/);
}
// A damaged record is repaired, never thrown away with the save.
{ const box = load(); box.evaluate("state.karting={version:1,sickies:'x',best:[],wins:null,keep:7};state.day=10"); assert.deepEqual(json(box, 'kartState()'), { version: 1, sickies: 0, best: {}, wins: {}, keep: 7, beaten: {}, finals: 0 }); box.evaluate('state.karting=5'); assert.equal(box.evaluate('kartState()'), null); assert.match(box.evaluate('event()'), /Sickie/); }

// The karts: on every track and tyre each driver gets round, stays inside the tyres, and nobody runs away with it.
{
  const box = makeGameContext({ seed: 3 }), r = json(box, `(()=>{const K=KartRace,out=[];for(const id in K.TRACKS){const T=K.use(id);for(const f in K.FEEL){const F=K.FEEL[f],ks=K.RIVALS.map((w,i)=>Object.assign(K.newKart(i),{who:w})),stuck={};let t=0,worst=0;while(ks.some(k=>!k.done)&&t<120){t+=1/120;for(const k of ks){K.step(k,K.robot(k,F,k.who,ks,t),F,1/120);worst=Math.max(worst,Math.abs(k.off)-K.limit);if(!k.done&&k.fine>=3*T.L)k.done=t}for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)K.bump(ks[i],ks[j])}out.push({id,f,worst,times:ks.map(k=>k.done||999)})}}return out})()`);
  assert.equal(r.length, 6); for (const x of r) { assert.ok(Math.max(...x.times) < 75, JSON.stringify(x)); assert.ok(Math.max(...x.times) - Math.min(...x.times) < 14, JSON.stringify(x)); assert.ok(x.worst < .7, JSON.stringify(x)); } for (const id of ['club', 'tight', 'fast']) { const [g, d] = ['grip', 'drift'].map(f => Math.min(...r.find(x => x.id === id && x.f === f).times)); assert.ok(d > g, `${id}: drift is slower`); }
  // Hands off, it stops. Held hard against the tyres, it can still be driven away.
  assert.equal(json(box, `(()=>{const K=KartRace,F=K.FEEL.grip;K.use('club');let k=K.newKart(0);for(let i=0;i<240;i++)K.step(k,{x:0,y:1},F,1/120);const v=k.speed;for(let i=0;i<600;i++)K.step(k,{x:0,y:0},F,1/120);return [v>7,k.speed<.05]})()`).join(), 'true,true');
}
console.log('Take a Sickie: checks passed');
