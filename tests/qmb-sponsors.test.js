const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');

// Fox's showcase: who is asked, what a night costs and pays, that his car stays his, and what getting caught betting does.
const read = f => fs.readFileSync(path.join(__dirname, 'fixtures/saves', f + '.json'), 'utf8');
const load = (save = read('v2-garage'), on = true, seed = 5) => { const c = makeGameContext({ seed, storage: save ? { qmb_mvp_save: save } : {} }); c.evaluate(`SPONSOR.enabled=${on};refreshListings();loadGame(false);render()`); return c; };
const json = (c, x) => JSON.parse(c.evaluate(`JSON.stringify(${x})`) || 'null');
const fox = c => json(c, 'foxState()');
const SHED = '[state.owned,state.activeCarId,state.saleVehicleId,state.garageCapacity,state.badges,state.lastRace||null,state.lastEvent]';
const qualify = (c, respect = 400) => c.evaluate(`state.respect=${respect};for(let k of Object.keys(youYangsState().tiers))youYangsState().tiers[k]='silver';render()`);
const until = (c, code, max = 80) => { for (let i = 0; i < max && !c.evaluate(code); i++) c.evaluate('state.day++;render()'); assert.ok(c.evaluate(code), code); };
const invited = (c = load()) => { qualify(c); until(c, '!!foxJob()'); return c; };
const atCalder = (c = invited()) => { c.evaluate("show('sponsor');foxAnswer(true)"); until(c, 'foxNight()', 4); c.evaluate('foxDrive();foxArrive()'); assert.equal(c.evaluate('foxJob().state'), 'loan'); return c; };
// One whole pass on the real race screens. et sets the time; red leaves early; launch false never leaves.
function pass(c, { et = null, red = false, launch = true } = {}) {
  c.evaluate('foxStage();startLiveRace(null)'); if (et !== null) c.evaluate(`liveRun.playerBase.et=${et}`);
  let left = false;
  for (let i = 0; i < 4000 && c.evaluate('!!liveRun&&!liveRun.finished'); i++) {
    c.clock.t += 16;
    if (launch && !left && (red ? c.clock.t > c.evaluate('liveRun.countStart') + 900 : c.evaluate('liveRun.greenAt!==null'))) { c.evaluate(`rtLaunch(${red ? c.clock.t : 'liveRun.greenAt+200'})`); left = true; }
    if (left && c.evaluate("!liveRun.playerFinish&&/\\bon\\b/.test(document.getElementById('shiftLight').className)")) c.evaluate(`handleRaceInput(${c.clock.t})`);
    c.evaluate(`tickLiveRace(${c.clock.t})`);
  }
  assert.ok(c.evaluate('liveRun.finished'));
}

// ---------- Switched off: nothing shown, nothing saved. Switched on: an older save is untouched until the player qualifies ----------
{
  const c = load(undefined, false); qualify(c); for (let i = 0; i < 20; i++) c.evaluate('state.day++;render()');
  assert.equal(c.evaluate("'sponsors' in state.specialEventPrestige"), false); assert.doesNotMatch(c.evaluate('event()'), /Fox's showcase/); assert.equal(c.evaluate("show('sponsor');state.screen"), 'event'); assert.equal(c.evaluate('sponsorCaught()+foxPhoto()+sponsorCalendarRow()'), '');
  for (const f of ['v1-pre-garage', 'v2-garage', 'race-night', 'you-yangs-session', 'you-yangs-journey']) assert.deepEqual(json(load(read(f)), 'state'), json(load(read(f), false), 'state'), f);
}
// ---------- Who is asked ----------
{
  const c = load(); c.evaluate('state.respect=900;render()'); assert.equal(fox(c), null, 'Avalon comes first');
  const d = load(); qualify(d, 399); assert.equal(fox(d), null); assert.ok(d.evaluate('!!avState()'));
  d.evaluate('state.respect=400;render()'); const when = fox(d).nextInviteDay; d.evaluate('render();render()'); assert.equal(fox(d).nextInviteDay, when, 'the wait is rolled once');
  until(d, '!!foxJob()'); assert.ok(json(d, "state.notifications.filter(n=>n.event==='sponsor'&&!n.dismissed).length") === 1); assert.match(d.evaluate('event()'), /He rang/);
  d.evaluate('openPendingNotification()'); if (d.evaluate('state.screen') !== 'sponsor') d.evaluate("show('sponsor')");
  assert.match(d.evaluate('sponsor()'), /HSV GTSR W1/); assert.match(d.evaluate('sponsor()'), /No betting/, 'told before saying yes'); assert.equal(d.evaluate('foxInvite()'), null, 'seen');
}
// ---------- Saying no, ignoring it, pulling out and turning back cost nothing ----------
for (const [what, act] of [['no', 'foxAnswer(false)'], ['ignored', 'state.day=foxJob().lastDay+1;render()'], ['pulled out', 'foxAnswer(true);foxCancel(false)'], ['missed', 'foxAnswer(true);state.day=foxJob().lastDay+1;render()']]) {
  const c = invited(), before = json(c, '[state.respect,state.money]'); c.evaluate(act); assert.equal(fox(c).contract, null, what); assert.deepEqual(json(c, '[state.respect,state.money]'), before, what);
  const gap = fox(c).nextInviteDay - c.evaluate('state.day'); assert.ok(gap >= 30 && gap <= 45, what); until(c, '!!foxJob()'); assert.equal(fox(c).contract.trust, false, 'he rings again');
}
{
  const c = invited(); c.evaluate('foxAnswer(true)'); until(c, '!foxNight()', 3); c.evaluate('foxDrive()'); assert.notEqual(c.evaluate('state.screen'), 'foxOut', 'only on a Calder night');
  until(c, 'foxNight()', 4); c.evaluate('foxDrive()'); assert.equal(c.evaluate('state.screen'), 'foxOut'); c.evaluate('foxTurnBack()'); assert.equal(c.evaluate('foxJob().state'), 'accepted');
  c.evaluate("foxDrive();show('garage');foxArrive()"); assert.equal(c.evaluate('foxJob().state'), 'accepted', 'a trip you left never arrives');
}
// ---------- A whole night, in every kind of Shed ----------
for (const [what, setup] of [['ordinary', ''], ['full', "while(state.owned.length<state.garageCapacity)state.owned.push(makeOwned(carById('mx5')));"], ['no car', 'state.owned=[];state.car=null;state.activeCarId=null;'], ['for sale', 'state.owned[1].listedForSale=true;'], ['all in the workshop', 'for(let x of state.owned){x.inWorkshop=true;x.unavailableUntilDay=state.day+60}']]) {
  const c = invited(); c.evaluate(`${setup}render()`); atCalder(c);
  const shed = c.evaluate(`JSON.stringify(${SHED})`), before = json(c, '[state.money,state.respect,state.day]');
  assert.equal(c.evaluate('awayNow()&&workshopBlockedByEvent()&&!yyCanEnter()'), true); c.evaluate('skipCalendarDay(true)'); assert.equal(c.evaluate('state.day'), before[2], 'no day passes');
  if (c.evaluate('state.owned.length>1')) assert.equal(c.evaluate('setActiveCar(state.owned.find(x=>x.uid!==state.activeCarId).uid)'), false);
  c.evaluate('foxStage()'); assert.match(c.element('screen').innerHTML, /Fox’s car/); pass(c, { et: 10.5 });
  const slip = c.element('screen').innerHTML; assert.match(slip, /Calder Park Raceway/); assert.match(slip, /HSV GTSR W1/); assert.match(slip, /The crowd loved it/); assert.match(slip, /You by /); assert.doesNotMatch(slip, /undefined|NaN/);
  assert.equal(c.evaluate(`JSON.stringify(${SHED})`), shed, `${what}: the Shed is untouched`); assert.deepEqual(json(c, '[state.money,state.respect]'), before.slice(0, 2), 'paid on the way home, not before');
  c.evaluate('state.owned.forEach(x=>x.listedForSale=false);foxLeave()');
  assert.deepEqual(json(c, '[state.money,state.respect,state.day]'), [before[0] + 1500, before[1] + 2, before[2] + 1], what); assert.equal(fox(c).contract, null); assert.equal(fox(c).showcases, 1); assert.match(c.evaluate('garage()'), /foxPhoto/);
  c.evaluate('foxLeave();foxDriveHome();foxGetHome()'); assert.equal(c.evaluate('state.money'), before[0] + 1500, 'paid once'); assert.equal(c.evaluate('state.screen'), 'garage');
  assert.ok(!/loan_fox|av_w1/.test(c.evaluate('JSON.stringify(state.owned)')));
}
// ---------- Runs that don't come off ----------
{
  const c = atCalder(), before = json(c, '[state.money,state.respect]');
  pass(c, { et: 10.4, red: true }); assert.equal(fox(c).contract.results[0].clean, false, 'a red light never counts'); assert.match(c.element('screen').innerHTML, /Red light/);
  pass(c, { et: 11.5 }); assert.match(c.element('screen').innerHTML, /Missed it by/); assert.equal(fox(c).contract.runsLeft, 0);
  c.evaluate('foxStage()'); assert.equal(c.evaluate('raceLoan'), null, 'no third run'); c.evaluate('foxLeave()');
  assert.deepEqual(json(c, '[state.money,state.respect]'), before, 'no pay, and no Respect lost'); assert.equal(fox(c).access, 'in'); assert.equal(c.evaluate('foxPhoto()'), ''); until(c, '!!foxJob()');
  const d = atCalder(); pass(d, { launch: false }); assert.equal(fox(d).contract.runsLeft, 1); assert.equal(fox(d).contract.results[0].et, null); assert.match(d.element('screen').innerHTML, /DID NOT LEAVE/);
  const e = atCalder(); e.evaluate('foxLeave(false)'); assert.equal(fox(e).contract, null); assert.equal(fox(e).access, 'in', 'leaving early is only an unpaid night');
}
// ---------- Closing the game ----------
{
  const again = c => load(c.storage.get('qmb_mvp_save'));
  const c = invited(); c.evaluate('foxAnswer(true);saveGame()'); assert.equal(fox(again(c)).contract.state, 'accepted');
  atCalderFrom(c); function atCalderFrom(x) { until(x, 'foxNight()', 4); x.evaluate('foxDrive();foxArrive()'); }
  c.evaluate('foxStage();startLiveRace(null)'); assert.equal(fox(again(c)).contract.runsLeft, 2, 'before the car leaves, the run is still there');
  c.clock.t += 900; c.evaluate(`rtLaunch(${c.clock.t})`); const back = again(c); assert.equal(fox(back).contract.runsLeft, 1, 'once it has gone, it is used'); assert.equal(fox(back).contract.results.length, 1); assert.equal(back.evaluate('awayNow()'), true); assert.match(back.evaluate('sponsor()'), /No time/);
  pass(back, { et: 10.6 }); const paid = back.evaluate('state.money'); back.evaluate('foxLeave()'); const home = again(back); assert.equal(home.evaluate('state.money'), paid + 1500); assert.equal(fox(home).contract, null); assert.equal(fox(home).cars.av_w1.best.et > 10, true);
  // Damaged or unknown records close quietly.
  for (const bad of ["{state:'loan',lastDay:99,carId:'av_gone'}", "{state:'odd'}", '7', "{state:'accepted',carId:'av_w1'}"]) { const x = invited(); x.evaluate(`state.specialEventPrestige.sponsors.fox.contract=${bad};render()`); assert.equal(x.evaluate('!!sponsorSession()'), false); assert.doesNotThrow(() => x.evaluate("sponsor();event();show('sponsor')")); }
}
// ---------- Betting: caught once, out on the spot. Twice, for good ----------
const caught = c => c.evaluate(`(()=>{if(hasEventSession())endEvent();let e=eventById('heathcote_legal');while(daysUntil(e)!==0)state.day++;state.money=9000;let was=bettingRisk;bettingRisk=()=>2;travelToEvent(e.id);finishTravel();confirmArrival('spectate');document.getElementById('betApproach').value='obvious';document.getElementById('betStake').value='20';placeLineupBet();bettingRisk=was;return document.getElementById('screen').innerHTML})()`);
{
  const c = invited(); caught(c); assert.equal(fox(c).access, 'new'); assert.equal(fox(c).caught, 0, 'nobody had told you yet');
  const d = invited(); d.evaluate("show('sponsor');foxAnswer(true);state.respect=900"); const cars = d.evaluate('JSON.stringify(state.owned.map(x=>x.uid))');
  assert.match(caught(d), /carrying my name/); assert.deepEqual([fox(d).access, fox(d).caught, fox(d).contract], ['out', 1, null], 'no warning, whatever your Respect'); assert.equal(d.evaluate('JSON.stringify(state.owned.map(x=>x.uid))'), cars); assert.ok(d.evaluate('!!avState()'), 'Avalon stays');
  const day = fox(d).caughtDay; assert.match(d.evaluate('event()'), /Not calling/); d.evaluate("show('sponsor')"); assert.match(d.evaluate('sponsor()'), /of 28/);
  d.evaluate('state.day+=10;render()'); caught(d); assert.ok(fox(d).caughtDay > day, 'the 28 days start again'); assert.equal(fox(d).caught, 1, 'not carrying his name, so not a second strike');
  const from = fox(d).caughtDay; d.evaluate('state.respect=399'); d.evaluate(`state.day=${from}+60;render()`); assert.equal(d.evaluate('foxJob()'), null, 'not under 400'); d.evaluate('state.respect=400;render()'); assert.equal(fox(d).contract.trust, true);
  // The way back is unpaid.
  atCalder(d); pass(d, { et: 10.6 }); const m = json(d, '[state.money,state.respect]'); d.evaluate('foxLeave()'); assert.deepEqual(json(d, '[state.money,state.respect]'), m); assert.equal(fox(d).access, 'in');
  assert.match(caught(d), /twice/); assert.equal(fox(d).caught, 2); d.evaluate('state.respect=2000;state.day+=400;render()'); assert.equal(d.evaluate('foxJob()'), null, 'final'); assert.match(d.evaluate("show('sponsor');sponsor()"), /twice/);
  // A failed way back leaves the door open. Somebody with no Fox sees the old page.
  const e = invited(); e.evaluate("show('sponsor');foxAnswer(true)"); caught(e); e.evaluate("state.respect=450"); until(e, '!!foxJob()', 90); atCalder(e); pass(e, { et: 12 }); e.evaluate('foxLeave(false)'); assert.equal(fox(e).access, 'out'); until(e, '!!foxJob()', 90);
  const n = load(); n.evaluate('state.respect=50'); const page = caught(n); assert.match(page, /Caught betting/); assert.doesNotMatch(page, /yySays/); assert.doesNotMatch(page, /lower risk/, 'no tips on getting away with it');
}
// ---------- Respect: a warning, time to fix it, then he stops calling ----------
{
  const driver = respect => { const c = invited(); c.evaluate("show('sponsor');foxAnswer(true);foxCancel(false)"); c.evaluate(`foxState().nextInviteDay=99999;state.respect=${respect};render()`); return c; };
  const told = c => json(c, "state.notifications.filter(n=>/^fox_(notice|slipped)_/.test(n.id)&&!n.dismissed).map(n=>n.id.split('_')[1])");
  const c = driver(360); assert.equal(fox(c).warnedDay, null, '360 is fine'); c.evaluate('state.respect=359.9;render();render()');
  const day = c.evaluate('state.day'); assert.equal(fox(c).warnedDay, day); assert.deepEqual(told(c), ['notice'], 'told once'); assert.match(c.evaluate('event()'), /On notice/); assert.match(c.evaluate("show('sponsor');sponsor()"), /gone quiet/);
  c.evaluate('state.respect=0;state.day+=13;render()'); assert.equal(fox(c).access, 'in', '13 days is not 14, however far it falls');
  c.evaluate('state.respect=320;state.day+=40;render()'); assert.equal(fox(c).access, 'in', '320 is enough to stay on notice'); c.evaluate('state.respect=360;render()'); assert.equal(fox(c).warnedDay, null); assert.deepEqual(told(c), []);
  c.evaluate('state.respect=300;render()'); assert.equal(fox(c).access, 'in', 'a new drop is a new warning'); const shed = c.evaluate(`JSON.stringify(${SHED})`), money = c.evaluate('state.money'); c.evaluate('state.day+=14;render()');
  assert.deepEqual([fox(c).access, fox(c).slipped, fox(c).caught], ['out', true, 0]); assert.deepEqual(told(c), ['slipped']); assert.equal(c.evaluate(`JSON.stringify(${SHED})`), shed); assert.equal(c.evaluate('state.money'), money); assert.ok(c.evaluate('!!avState()'), 'Avalon stays'); assert.equal(c.evaluate('state.garageCapacity'), 5);
  const page = c.evaluate("show('sponsor');sponsor()"); assert.match(page, /300 of 400/); assert.doesNotMatch(page, /betting|once/);
  // Not by itself: 400 again, then one unpaid run.
  c.evaluate('foxState().nextInviteDay=state.day;state.respect=399;render()'); assert.equal(c.evaluate('foxJob()'), null); c.evaluate('state.respect=400;render()'); assert.equal(fox(c).contract.trust, true, 'no 28 days: he was never caught'); atCalder(c); pass(c, { et: 10.6 }); const m = json(c, '[state.money,state.respect]'); c.evaluate('foxLeave()'); assert.deepEqual(json(c, '[state.money,state.respect]'), m); assert.deepEqual([fox(c).access, fox(c).slipped], ['in', false]);
  // Somebody already driving for him is asked under 400 too, and an offer on notice still stands.
  const d = driver(380); d.evaluate('foxState().nextInviteDay=state.day;render()'); assert.equal(fox(d).contract.trust, false); d.evaluate('state.respect=340;render()'); assert.equal(fox(d).contract.state, 'offered');
  // An accepted job outlasts the notice, and a night out is never cut short.
  d.evaluate('foxAnswer(true);foxJob().lastDay=state.day+30;state.respect=100;state.day+=15;render()'); assert.deepEqual([fox(d).access, fox(d).contract.state], ['in', 'accepted']); atCalder2(d); function atCalder2(x) { until(x, 'foxNight()', 4); x.evaluate('foxDrive();foxArrive()'); }
  d.evaluate('render()'); assert.equal(d.evaluate('!!sponsorSession()'), true); pass(d, { et: 10.6 }); const before = d.evaluate('state.money'); d.evaluate('foxLeave()'); assert.equal(d.evaluate('state.money'), before + 1500, 'paid first'); assert.equal(fox(d).access, 'out');
  const n = driver(350); n.evaluate("(()=>{let e=eventById('heathcote_legal');while(daysUntil(e)!==0)state.day++;travelToEvent(e.id);finishTravel();confirmArrival('spectate');state.respect=10;state.day+=20;render()})()"); assert.equal(fox(n).access, 'in', 'not at an event');
  // Slipped, then caught betting on your own time: the 28 days apply as well, but it isn't a strike.
  const b = driver(300); b.evaluate('state.day+=14;render()'); caught(b); assert.deepEqual([fox(b).access, fox(b).slipped, fox(b).caught], ['out', true, 0]); b.evaluate('foxState().nextInviteDay=state.day;state.respect=450;render()'); assert.equal(b.evaluate('foxJob()'), null); b.evaluate('state.day+=28;render()'); assert.equal(b.evaluate('foxJob().trust'), true);
  // On notice and caught: betting wins.
  const g = driver(340); caught(g); assert.deepEqual([fox(g).access, fox(g).slipped, fox(g).caught, fox(g).warnedDay], ['out', false, 1, null]);
  // Nobody who hasn't worked for him hears about it, and a reload changes nothing.
  const o = invited(); o.evaluate('state.respect=10;state.day+=1;render()'); assert.equal(fox(o).warnedDay, null);
  const r = driver(350); r.evaluate('saveGame()'); assert.equal(fox(load(r.storage.get('qmb_mvp_save'))).warnedDay, fox(r).warnedDay);
}
// ---------- Later jobs bring a different rival, and every one of them is a real car ----------
{
  const c = load(); assert.ok(c.evaluate('SPONSOR.rivals.every(([n,id])=>n&&carById(id))')); assert.ok(c.evaluate('SPONSOR.cars.every(x=>avRivalCar(x.id)&&!carById(x.id)&&(x.builds||[x]).every(b=>b.target>0&&b.ring&&b.says))'), 'all from Avalon, none of them for sale');
}
// ---------- His collection: each car is earned by the one before ----------
{
  const c = invited(), W = ['av_w1', 'av_959', 'av_xj220'], T = [11.2, 11.5, 10.95];
  const night = et => { c.evaluate('state.respect=400'); until(c, '!!foxJob()'); const id = fox(c).contract.carId; atCalder(c); pass(c, { et }); const html = c.element('screen').innerHTML; assert.doesNotMatch(html, /undefined|NaN/); c.evaluate('foxLeave(false)'); return [id, html]; };
  for (let i = 0; i < 3; i++) {
    let [id, html] = night(T[i] + .05); assert.equal(id, W[i]); assert.match(html, /Missed it by/, `${id} has its own target`); assert.equal(fox(c).cars[id], undefined);
    [id, html] = night(T[i] - .05); assert.equal(id, W[i], 'the same car again after a miss'); assert.match(html, /The crowd loved it/); assert.equal(fox(c).cars[id].nights, 1); assert.match(c.evaluate("show('sponsor');sponsor()"), new RegExp(c.evaluate(`avRivalCar('${id}').name`)));
  }
  assert.equal(fox(c).showcases, 3); const page = c.evaluate('sponsor()'); for (const n of ['HSV GTSR W1', 'Porsche 959', 'Jaguar XJ220']) assert.ok(page.includes(n), n); assert.match(c.evaluate('foxPhoto()'), /carThumb/);
  // Then the one he is building: a part a night, in secret, and only the last one is for the crowd.
  const V = 'av_walkinshaw', B = [12.2, 11.3, 10.3, 9.3, 8.99], shed = c.evaluate('JSON.stringify(state.owned)'), photo = c.evaluate('foxPhoto()');
  for (let i = 0; i < 5; i++) {
    let [id, html] = night(B[i] + .3); assert.equal(id, V); assert.match(html, /Missed it by/); assert.equal(c.evaluate(`foxNights(foxState(),'${V}')`), i, 'nothing new is fitted after a miss');
    if (i && i < 4) assert.match(html, new RegExp(`Last build ${fox(c).cars[V].steps[i - 1].toFixed(2)} s`), 'what the part did'); else assert.doesNotMatch(html, /Last build/);
    [id, html] = night(B[i] - .05); assert.equal(id, V); assert.match(html, i < 4 ? /It works/ : /The crowd loved it/); assert.match(html, i < 4 ? /test night/ : /showcase/); assert.equal(fox(c).cars[V].nights, i + 1);
    if (i < 4) assert.equal(c.evaluate('foxPhoto()'), photo, 'no photos yet');
  }
  assert.notEqual(c.evaluate('foxPhoto()'), photo); assert.equal(fox(c).cars[V].best.et < 9, true); assert.equal(c.evaluate('JSON.stringify(state.owned)'), shed);
  assert.deepEqual([night(8.9)[0], night(8.9)[0], night(8.9)[0], night(8.9)[0], night(8.9)[0]], [...W, V, W[0]], 'then round again'); assert.equal(c.evaluate(`foxLent(foxState(),'${V}').part`), 'Everything', 'finished is finished');
  const back = load(c.evaluate('JSON.stringify(state)')); assert.deepEqual(fox(back).cars, fox(c).cars, 'kept through a reload');
  // No showing the next car early, and a damaged list is put right.
  const d = invited(); d.evaluate("show('sponsor')"); assert.doesNotMatch(d.evaluate('sponsor()+event()'), /959|XJ220/); d.evaluate("state.specialEventPrestige.sponsors.fox.cars={av_w1:null,av_959:{nights:'x',best:{}}};render()"); assert.deepEqual(fox(d).cars, { av_959: { nights: 0, best: null } });
}
// ---------- The Commodore: what each part does, and that it stays his ----------
{
  const c = load(); c.evaluate("state.specialEventPrestige.sponsors={version:1,fox:{access:'in',nextInviteDay:0}}");
  const at = (n, off = 0) => c.evaluate(`(()=>{foxState().cars={av_walkinshaw:{nights:${n},best:null}};let L=foxCar({carId:'av_walkinshaw'});return Array.from({length:300},()=>simulate(L,{launch:idealLaunch(L)+${off},style:'slip',noShift:true}).et).sort((a,b)=>a-b)[149]})()`);
  const t = [0, 1, 2, 3, 4].map(n => at(n)); for (let i = 1; i < 4; i++) assert.ok(t[i] < t[i - 1] - .5, `part ${i}: ${t[i - 1]} to ${t[i]}`);
  assert.ok(t[3] > 8.6 && t[3] < 8.95, `finished in the high eights: ${t[3]}`); assert.ok(Math.abs(t[4] - t[3]) < .05); assert.ok(at(4, 1500) > 8.99, 'not with a clumsy launch');
  for (const [i, T] of [12.2, 11.3, 10.3, 9.3, 8.99].entries()) assert.ok(t[i] + (i < 4 ? .15 : .08) < T, `build ${i} can make its time: ${t[i]}`); // The last night is meant to be tight.
  // Nothing you can own does it on an ordinary good pass.
  const own = c.evaluate(`Math.min(...CARS.concat(BUILT_CARS).filter(b=>b.power>150).flatMap(b=>['manual','auto'].filter(t=>b[t]).map(tr=>{let k=makeOwned(b,tr,tr==='auto'?'D':'Manual');for(const p of Object.keys(UPGRADE_PATHS))k.upgradeStages[p]=UPGRADE_PATHS[p].stages.length-1;k.tuneFresh=true;k.tuneSignature=buildSignature(k);k.dynoQuality=1.18;calculateBuildEffects(k);return Array.from({length:60},()=>simulate(k,{launch:tr==='auto'?autoDriverTarget(k):idealLaunch(k),style:tr==='auto'?'brake stall':'slip',noShift:true}).et).sort((a,b)=>a-b)[30]})))`); assert.ok(own > 8.95, `quickest you can build: ${own}`); assert.ok(t[3] < own);
  // Avalon's own Group A is untouched, and it can't be bought, met or owned.
  assert.equal(c.evaluate("avRivalCar('av_walkinshaw').power"), 241); assert.equal(c.evaluate("carById('av_walkinshaw')"), undefined); assert.equal(c.evaluate("avRivalCar('av_walkinshaw').name"), 'Holden VL SS Group A SV'); assert.ok(c.evaluate("AVALON_CARS.every(x=>!x.blower&&!x.upgradeStages)"));
  // Fox drives the other car himself, and the gate is shut until the last night.
  c.evaluate("foxState().cars={av_w1:{nights:1},av_959:{nights:1},av_xj220:{nights:1}};state.respect=400;render()"); until(c, '!!foxJob()'); assert.match(c.evaluate('event()'), /test night/); atCalder(c); c.evaluate('foxStage()'); assert.match(c.element('screen').innerHTML, /HSV GTSR W1/); assert.match(c.element('screen').innerHTML, /Fox's VL/); assert.equal(c.evaluate('raceNight().quiet'), true); assert.doesNotMatch(c.element('screen').innerHTML + c.element('currentCarPanel').innerHTML, /undefined|NaN/);
}
// ---------- Every car can do its job: the suggested launch with two bad shifts gets there, four doesn't ----------
{
  const c = load();
  for (const [i, T] of [11.2, 11.5, 10.95].entries()) { const et = json(c, `(()=>{let L=foxCar({carId:SPONSOR.cars[${i}].id});return Array.from({length:300},()=>simulate(L,{launch:idealLaunch(L),style:'slip',noShift:true}).et).sort((a,b)=>a-b)})()`); assert.ok(et[149] + .4 < T && et[149] + .8 > T, `${i}: ${et[149]}`); }
}
// ---------- Live, start to finish: every night on its own month, and the story survives a reload and an online save at every step ----------
{
  const KEY = 'qmb_mvp_save', fresh = (save, seed) => { const c = makeGameContext({ seed, storage: save ? { [KEY]: save } : {} }); c.evaluate('refreshListings();loadGame(false);render()'); return c; };
  // Off one device, up to the server and down to another, over whatever that one had.
  const moved = (c, seed) => { const saved = c.evaluate('JSON.stringify(state)'), local = fresh(saved, seed); assert.deepEqual(fox(local), fox(c), 'reload'); const other = fresh(read('v2-garage'), seed + 50); other.evaluate(`renderSocialPanel=()=>{};socialData={save:{state:JSON.parse(${JSON.stringify(saved)})}};applyCloudCareer(true)`); assert.deepEqual(fox(other), fox(c), 'online save'); return other; };
  for (const seed of [11, 12, 13]) {
    let c = fresh(read('v2-garage'), seed), rang = [], drove = []; assert.equal(c.evaluate('SPONSOR.enabled&&!SPONSOR.trial'), true); qualify(c); const start = c.evaluate('state.day');
    for (let n = 0; n < 8; n++) {
      until(c, '!!foxJob()'); rang.push(c.evaluate('state.day')); c = moved(c, seed + n); atCalder(c); drove.push(c.evaluate('state.day')); c = moved(c, seed + n + 20); pass(c, { et: 8.6 }); c.evaluate('foxLeave()'); c = moved(c, seed + n + 30);
    }
    assert.ok(rang[0] - start >= 3, 'he does not ring the day you qualify');
    for (let n = 1; n < 8; n++) { assert.ok(rang[n] - drove[n - 1] >= 21, `three weeks at least before he rings again: ${rang[n] - drove[n - 1]}`); assert.ok(drove[n] - drove[n - 1] >= 21); }
    assert.deepEqual(json(c, 'SPONSOR.cars.map(x=>foxNights(foxState(),x.id))'), [1, 1, 1, 5]); assert.equal(c.evaluate("state.owned.some(x=>/^av_|fox/.test(x.id+x.uid))"), false);
    console.log(`seed ${seed}: days between Fox's nights ${drove.slice(1).map((d, i) => d - drove[i]).join(', ')}; whole story ${drove[7] - start} days`);
  }
}
console.log('Quarter Mile Builder Fox showcase checks passed.');
