const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');

// Down Under Nationals: when it is on, who gets in, what a weekend costs and pays, what it does to a car, and that every car can do every event. The screens were checked in a browser.
const EVENTS = ['whoa', 'burnout', 'spud', 'dyno'];
const load = (save, on = true) => { const box = makeGameContext({ seed: 3, storage: save ? { qmb_mvp_save: save } : {} }); box.evaluate(`NATS.enabled=${on};refreshListings();loadGame(false);globalThis.ev=null;for(const E of [NatsBurnout,NatsWhoa,NatsSpud,NatsDyno])E.open=g=>{globalThis.ev=g;return true};render()`); return box; };
const json = (box, x) => JSON.parse(box.evaluate(`JSON.stringify(${x})`) || 'null');
const give = (box, id, uid, stages = { exhaust: 2, tyres: 2 }) => box.evaluate(`(()=>{let c=makeOwned(carById('${id}'),'manual','Manual');c.uid='${uid}';Object.assign(c.upgradeStages,${JSON.stringify(stages)});calculateBuildEffects(c);state.owned.push(c);state.garageCapacity=5;if(!state.car){state.car=c;state.activeCarId=c.uid}})()`);
const ready = (save) => { const box = load(save); box.evaluate("state.day=44;state.money=5000;state.respect=40"); give(box, 'toranaslr5000', 't1'); box.evaluate("state.screen='nats';render()"); return box; };
const page = box => box.evaluate('nats()');

// Ships switched off: nothing shown, nothing saved, no trophies, no practice engine.
{
  const box = load(null, false); assert.equal(makeGameContext().evaluate('NATS.enabled+" "+NATS.trial'), 'true false', 'on for everyone, with no test drive'); box.evaluate('state.day=44;state.respect=99');
  assert.doesNotMatch(box.evaluate('event()'), /Nationals/); assert.equal(box.evaluate('natsPlaque()+natsPracticeRow()+natsCalendarRow()'), ''); assert.equal(box.evaluate("'nats' in state"), false); assert.equal(box.evaluate('natsDrive();state.screen'), 'home'); assert.doesNotMatch(box.evaluate('badges()'), /Down Under/); assert.equal(box.evaluate("natsPractice()"), false);
}
// Opening an older save with it on changes nothing in the save until somebody enters.
for (const f of ['v2-garage.json', 'race-night.json']) { const save = fs.readFileSync(path.join(__dirname, 'fixtures/saves', f), 'utf8'), a = load(save), b = load(save, false); assert.deepEqual(json(a, 'state'), json(b, 'state'), f); }
// On the calendar from the start; on now every 46 days, clear of the big interstate events for the first four seasons.
{ const box = load(), on = []; for (let d = 1; d <= 190; d++) { box.evaluate(`state.day=${d}`); if (box.evaluate('natsToday()')) on.push(d); } assert.deepEqual(on, [44, 90, 136, 182]); for (const d of on) for (const n of [d, d + 1]) assert.ok(box.evaluate(`EVENT_CALENDAR.filter(e=>['bend_open','sydney_challenge','willowbank_shootout'].includes(e.id)).every(e=>(e.offset-${n})%e.interval!==0)`), `day ${n}`); box.evaluate('state.day=43'); assert.match(box.evaluate('event()'), /Down Under Nationals[\s\S]*Tomorrow/); }

// Scrutineering: standard cars, worn cars and cars in bits stay home. The old ones get in on looks.
{
  const box = load(); const block = (id, extra = '', stages = {}) => { box.evaluate('state.owned=[]'); give(box, id, 'x', stages); box.evaluate(extra); return box.evaluate("natsBlock(state.owned[0])"); };
  assert.equal(block('m3'), 'Too standard. 0 of 4 mods'); assert.equal(block('m3', '', { tyres: 2, exhaust: 1 }), 'Too standard. 3 of 4 mods'); assert.equal(block('m3', '', { tyres: 2, exhaust: 2 }), ''); assert.equal(block('toranaslr5000'), ''); assert.equal(block('datsun1600'), ''); assert.equal(block('starletgt'), 'Too standard. 0 of 4 mods');
  assert.equal(block('toranaslr5000', "giveFault(state.owned[0],'Worn tyres')"), 'Worn tyres'); assert.equal(block('toranaslr5000', "giveFault(state.owned[0],'Minor body damage')"), '', 'a dent is fine'); assert.equal(block('toranaslr5000', "breakCar(state.owned[0],'engine',null)"), 'Not running'); assert.equal(block('toranaslr5000', 'state.owned[0].inWorkshop=true'), 'Not ready');
}
// What stops you at the gate, and that the drive up is free to turn back from.
{
  const box = ready(), busy = () => box.evaluate('natsBusy()'); assert.equal(busy(), ''); box.evaluate('state.respect=29'); assert.equal(busy(), 'Needs 30 Respect'); box.evaluate('state.respect=40;state.money=399'); assert.equal(busy(), 'Entry is $400'); box.evaluate('state.money=5000;state.day=45'); assert.equal(busy(), 'In 45 days'); box.evaluate('state.day=44;youYangsState().entered=true'); assert.match(busy(), /You Yangs/); box.evaluate('youYangsState().entered=false');
  box.evaluate('natsDrive()'); assert.equal(box.evaluate('state.screen'), 'natsOut'); assert.match(box.element('screen').innerHTML, /Turn back/); box.evaluate('natsTurnBack()'); assert.deepEqual([box.evaluate('state.money'), box.evaluate("'nats' in state")], [5000, false]); box.evaluate("natsDrive();show('garage');natsArrive()"); assert.equal(box.evaluate("'nats' in state"), false, 'a trip you left never arrives');
}

// A whole weekend.
{
  const box = ready(); box.evaluate("state.screen='nats';natsDrive();natsArrive()"); assert.equal(box.evaluate('state.money'), 4600); assert.equal(box.evaluate('awayNow()'), true); assert.equal(box.evaluate("skipCalendarDay();state.day"), 44, 'no days pass while you are there');
  const html = page(box), at = EVENTS.map(id => html.indexOf(`natsRun('${id}')`)); assert.ok(at.every((x, i) => x > 0 && (!i || x > at[i - 1])), 'listed go-to-whoa, burnouts, spuds, then the dyno');
  // Looking is free. Committing is saved at once, as a did-not-finish, so closing the game never gives it back.
  box.evaluate("natsRun('burnout')"); assert.deepEqual(json(box, 'natsSession().done'), {}); box.evaluate('ev.onClose()'); assert.match(page(box), /natsRun\('burnout'\)" ?>/);
  box.evaluate("natsRun('burnout');ev.begin()"); assert.equal(JSON.parse(box.storage.get('qmb_mvp_save')).nats.session.done.burnout.place, null); assert.equal(box.evaluate('ev.begin()'), false, 'never twice'); const quit = load(box.evaluate('JSON.stringify(state)')); assert.match(quit.evaluate("state.screen='nats';nats()"), /Did not finish/); assert.equal(quit.evaluate("natsRun('burnout')"), false);
  // Popped tyres and a cooked hose have to be seen to before anything else.
  const said = json(box, "ev.result({score:95,dnf:false,popped:2,boiled:false,temp:112})"); assert.match(said.title, /loved/); assert.equal(box.evaluate('natsSession().done.burnout.points'), 25); assert.equal(box.evaluate("natsRun('spud')"), false); assert.match(page(box), /Needs tyres[\s\S]*|New tyres \$240/);
  const cash = box.evaluate('state.money'); box.evaluate("natsFix('spares')"); assert.equal(box.evaluate('state.money'), cash); const spare = box.evaluate('natsSpec(natsCar(),natsCarState("t1")).grip'); box.evaluate("natsFix('tyres')"); assert.equal(box.evaluate('state.money'), cash - 240); assert.ok(box.evaluate('natsSpec(natsCar(),natsCarState("t1")).grip') > spare * 1.1, 'spares grip like spares');
  assert.equal(box.evaluate('natsSpec(natsCar(),natsCarState("t1")).hot'), 1, 'it goes to the dyno warm');
  // The knockout keeps the rounds already won if the game is closed part way.
  box.evaluate("natsRun('whoa');ev.begin();ev.round({won:1,time:7.4})"); assert.equal(box.evaluate('natsSession().done.whoa.place'), 3); box.evaluate("ev.round({won:3,time:7.1});ev.result({won:3,time:7.1})"); assert.deepEqual([box.evaluate('natsSession().done.whoa.place'), box.evaluate('state.nats.wins.whoa')], [1, 1]);
  const spud = json(box, "(natsRun('spud'),ev.begin(),ev.result({spuds:0,rocks:1}))"); assert.equal(spud.board.length, 4); assert.equal(box.evaluate('natsSession().done.spud.place'), 4);
  box.evaluate("natsRun('dyno');ev.begin();ev.hurt({hurt:.2,blown:false});ev.result({gain:7,blown:false,hurt:.2,place:1,order:['You','Deb','Macca','Old mate']})"); assert.equal(box.evaluate("(state.owned[0].issueNames||[]).includes('Rough idle')"), false);
  const table = json(box, 'natsStandings()'); assert.equal(table[0][0], 'You'); assert.equal(table[0][1], 25 * 3 + 6); assert.match(page(box), /See who won/);
  const before = json(box, '[state.money,state.respect]'); box.evaluate('natsLeave(true)'); assert.equal(box.evaluate('state.day'), 46, 'the weekend takes two days'); assert.deepEqual(json(box, '[state.money,state.respect]'), [before[0] + 2500, before[1] + 8]); assert.equal(box.evaluate('state.nats.session'), null);
  assert.deepEqual(json(box, "['nats_champion','nats_all_four'].map(b=>!!state.badges[b])"), [true, true]); assert.match(box.evaluate('natsPlaque()'), /gold/); box.evaluate('natsDriveHome()'); assert.match(box.element('screen').innerHTML, /seat belt/); box.evaluate('natsGetHome()'); assert.equal(box.evaluate('state.screen'), 'garage');
  // Everything survives a reload, and is kept but hidden if it is switched off again.
  const back = load(box.evaluate('JSON.stringify(state)')); assert.deepEqual(json(back, 'state.nats'), json(box, 'state.nats')); const off = load(box.evaluate('JSON.stringify(state)'), false); assert.equal(off.evaluate('state.nats.titles'), 1); assert.equal(off.evaluate('natsPlaque()'), '');
}
// A blown engine is a real one: saved as it happens, that car is finished, a second car can carry on, and the tow is paid.
{
  const box = ready(); give(box, 'starletgt', 's1'); box.evaluate("state.screen='nats';natsDrive();natsArrive();natsRun('dyno');ev.begin();ev.hurt({hurt:1,blown:true})"); assert.equal(JSON.parse(box.storage.get('qmb_mvp_save')).owned.find(c => c.uid === 't1').broken.part, 'engine'); box.evaluate("ev.result({gain:null,blown:true,hurt:1,place:4,order:['Deb','Macca','Old mate','You']})"); assert.equal(box.evaluate('natsSession().done.dyno.place'), null, 'no number, no points'); assert.equal(box.evaluate("natsRun('whoa')"), false); assert.match(page(box), /done for the weekend/);
  const cash = box.evaluate('state.money'); assert.equal(box.evaluate("natsAddCar('s1')"), true); assert.equal(box.evaluate('state.money'), cash - 200); assert.equal(box.evaluate("natsRun('whoa')"), true); assert.equal(box.evaluate('ev.car.id+ev.car.fwd'), 'starletgttrue');
  box.evaluate('natsLeave(false)'); assert.equal(box.evaluate('state.money'), cash - 200 - 350, 'no points, no prize, one tow'); assert.match(box.evaluate('natsBack()'), /tow truck/); assert.equal(box.evaluate("state.owned.find(c=>c.uid==='t1').broken.part"), 'engine'); assert.equal(box.evaluate("!!state.badges.nats_all_four"), false);
}
// Leaning on it until it pings gives it the fault that starts the big failures, once.
{ const box = ready(); box.evaluate("natsDrive();natsArrive();natsRun('dyno');ev.begin();ev.hurt({hurt:.5,blown:false});ev.hurt({hurt:.6,blown:false})"); assert.equal(json(box, "state.owned[0].issueNames").filter(n => n === 'Rough idle').length, 1); }
// Never owes money, and a damaged record is repaired rather than thrown away with the save.
{ const box = ready(); box.evaluate("natsDrive();natsArrive();state.money=100;breakCar(state.owned[0],'engine',null);natsLeave(false)"); assert.equal(box.evaluate('state.money'), 0); box.evaluate("state.nats={version:1,visits:'x',wins:[],session:{cars:'no'},keep:7}"); assert.deepEqual(json(box, 'natsState()'), { version: 1, visits: 0, wins: {}, bests: {}, session: null, keep: 7, best: 0, titles: 0, finished: 0 }); box.evaluate('state.nats=5'); assert.equal(box.evaluate('natsState()'), null); assert.match(page(box), /Down Under/); }
// Nev's Dyno: free, and nothing done to his engines touches a car or the money. A long go uses up the day, now and then, without a word about it.
{
  const box = ready(), get = x => box.evaluate(x), runs = n => get(`(()=>{let said=[];natsPractice();for(let i=0;i<${n};i++)said.push(ev.pulled());ev.onClose(true);return said.join('|')})()`), was = json(box, '[state.money,state.respect,state.owned]'); get('state.day=30'); assert.match(get('upgrades()'), /Nev's Dyno/);
  assert.equal(runs(0), ''); assert.equal(get("'bench' in state"), false, 'looking in, or reading his notes, leaves nothing behind'); assert.equal(runs(2), '|'); assert.equal(get('state.day'), 30); assert.equal(runs(1), 'Nev looks at the clock', 'runs add up over the day'); assert.equal(get('state.day'), 30);
  assert.equal(runs(1), 'It’s getting dark out'); assert.equal(get('state.day'), 31); assert.equal(get('skipStreak()'), 0, 'not a skipped day'); for (let i = 0; i < 12; i++) assert.equal(runs(6).replace(/\|/g, ''), ''); assert.equal(get('state.day'), 31, 'as many runs as you like, but it will not keep turning days over');
  get('state.day=36'); runs(6); assert.equal(get('state.day'), 36); get('state.day=37'); runs(6); assert.equal(get('state.day'), 38, 'a week on, it counts again'); get("state.day=60;natsPractice();ev.result({gain:null,blown:true,hurt:1,place:1,order:[]})"); assert.equal(get('ev.practice&&!ev.hurt'), true); assert.deepEqual(json(box, '[state.money,state.respect,state.owned]'), was);
  get("state.pendingArrival={}"); runs(6); assert.equal(get('state.day'), 60, 'never on the road'); get("state.pendingArrival=null;state.day=90;state.screen='nats';natsDrive();natsArrive()"); runs(6); assert.equal(get('state.day'), 90, 'never while you are away');
  get("state.bench={runs:'x',used:'y'}"); assert.deepEqual(json(box, 'natsBench()'), { runs: 0, used: null, week: null, day: 0 }); const back = load(get('JSON.stringify(state)')); assert.equal(back.evaluate('state.bench.runs'), 0);
}
// His notes: every page has something on it, and what they say is right is what the engines want.
{
  const box = makeGameContext({ seed: 3 }), text = json(box, 'NevNotes.PAGES.map(p=>p[0]+p[1]())'); assert.equal(text.length, 10); for (const t of text) assert.ok(t.length > 250); const gas = l => json(box, `NatsDyno.gas({adv:0},${l},false)`); assert.match(text[1], /12\.8 to 1[\s\S]*11\.8 to 1/); assert.deepEqual([(.87 * 14.7).toFixed(1), (.8 * 14.7).toFixed(1)], ['12.8', '11.8']);
  assert.ok(Math.abs(gas(.87).co - 5) < .5 && Math.abs(gas(.8).co - 7) < .5 && gas(.77).co > 8 && gas(.96).co < 2, 'the table on page five'); assert.ok(gas(1).co2 > gas(.9).co2 && gas(1).co2 > gas(1.1).co2 && gas(1.1).o2 > gas(1).o2 && gas(1.18).hc > gas(1).hc);
}

// Every car in the game, in every event: sane numbers, and it can be driven to a finish.
{
  const box = makeGameContext({ seed: 3 }), rows = json(box, `(()=>{const out=[],pull=(e)=>{const p=NatsDyno.newPull(e);while(!p.done)NatsDyno.pullStep(e,p,true,1/60);return p};
  for(const base of CARS)for(const built of [0,1]){const c=makeOwned(base,base.manual?'manual':'auto','D');if(built){Object.assign(c.upgradeStages,{intake:3,exhaust:3,tyres:4,ecu:3,weight:3});calculateBuildEffects(c)}const s=natsSpec(c),bad=Object.entries({...s,...s.dirt}).filter(([k,v])=>typeof v==='number'&&!Number.isFinite(v)).map(x=>x[0]);
    const w=NatsWhoa.newRun(s,1);while(w.finish===null&&!w.out&&w.t<20)NatsWhoa.step(w,...NatsWhoa.robot(w,{react:.2,go:1,stop:.95}),1/120,true);
    const rivals=NatsWhoa.RIVALS.map(r=>{const k=NatsWhoa.newRun(NatsWhoa.rivalCar(r,s),-1);while(k.finish===null&&!k.out&&k.t<20)NatsWhoa.step(k,...NatsWhoa.robot(k,r),1/120,true);return k.finish});
    const b=NatsBurnout.newRun(s);b.x=0;let turned=0;for(let i=0;i<360;i++){NatsBurnout.step(b,1,.9,1/120);b.events.length=0;turned=Math.max(turned,Math.abs(b.yaw))}const lit=b.smoke;while(!b.over&&b.time<90){NatsBurnout.step(b,1,.9,1/120);b.events.length=0}
    const d=NatsSpud.newRun(natsSpudSpec(c));d.things=[];for(let i=0;i<360;i++){NatsSpud.step(d,{x:0,y:.5},1/120);d.events.length=0}
    const p=pull(NatsDyno.newEngine(s));out.push({id:c.id,built,bad,time:w.finish,rivals,lit,turned,boil:b.over==='boil'?b.time:null,spud:d.vf,gain:NatsDyno.gain({car:s},p),cyl:s.cyl,can:NatsDyno.can(NatsDyno.newEngine(s))})}return out})()`);
  assert.equal(rows.length, box.evaluate('CARS.length') * 2);
  for (const r of rows) {
    const id = `${r.id} ${r.built ? 'built' : 'stock'}`; assert.deepEqual(r.bad, [], id); assert.ok(r.time > 4.5 && r.time < 11, `${id}: go-to-whoa in ${r.time}`);
    const [a, b, c] = r.rivals; assert.ok(a > b && b > c && c > r.time, `${id}: each round is harder, and the final can be won (${r.time} v ${r.rivals})`);
    assert.ok(r.lit > .4 && r.turned > 1, `${id}: it lights up and comes round`); assert.ok(r.boil > 10 && r.boil < 75, `${id}: held flat it cooks, at ${r.boil}`); assert.ok(r.spud > 3 && r.spud < 9, `${id}: gets moving on grass, ${r.spud}`); assert.ok(Math.abs(r.gain) < .5, `${id}: untouched it makes what it made, ${r.gain}`); assert.ok([4, 6, 8, 10, 12].includes(r.cyl), id);
  }
  const can = (id, built) => rows.find(r => r.id === id && r.built === built).can; assert.deepEqual(can('toranaslr5000', 0), { mix: true, adv: true, psi: false }); assert.deepEqual(can('vlturbo', 0), { mix: false, adv: false, psi: true }); assert.deepEqual(can('vlturbo', 1), { mix: true, adv: true, psi: true }); assert.deepEqual(can('commodorev6', 0), { mix: false, adv: false, psi: false });
  const e = box.evaluate("(()=>{const e=NatsDyno.newEngine(natsSpec(makeOwned(carById('vlturbo'),'manual','Manual')));e.psi=4;const p=NatsDyno.newPull(e);while(!p.done)NatsDyno.pullStep(e,p,true,1/60);return p.cut})()"); assert.equal(e, true, 'a standard computer cuts the fuel');
  const spin = (id, dir) => box.evaluate(`(()=>{const k=NatsBurnout.newRun(natsSpec(makeOwned(carById('${id}'),'manual','Manual')));k.x=0;NatsBurnout.shift(k,${dir});for(let i=0;i<360;i++)NatsBurnout.step(k,1,.9,1/120);return [Math.abs(k.yaw),k.backs]})()`); assert.ok(spin('starletgt', -1)[0] > spin('starletgt', 1)[0] * 2, 'front drive swings in reverse'); assert.ok(spin('toranaslr5000', 1)[0] > spin('toranaslr5000', -1)[0] * 2, 'rear drive swings in first'); assert.deepEqual([spin('starletgt', -1)[1], spin('toranaslr5000', -1)[1]], [0, 1], 'only rear drive pays for reversing');
}
// The car faces the way it is going, there and back: the road always runs right.
assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '../css/nats.css'), 'utf8'), /natsRoad[^}]*scaleX\(-1\)/, 'nobody reverses home from Canberra');
console.log('Down Under Nationals: checks passed');
