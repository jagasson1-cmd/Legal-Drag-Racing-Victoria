'use strict';
// Mini game leaderboards: what is listed and in what order, rubbish from online, what gets recorded and when it is sent, Nev's engine of the week, and the badges that look back.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');
const KEY = /QMB_RECOVERY_STORAGE='([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'))[1];
const make = (boards, more = {}) => { const asked = []; const g = makeGameContext({ seed: 4, storage: more.offline ? {} : { [KEY]: 'QMB-0123ABCD-' + 'A'.repeat(32) }, fetchReply: r => { asked.push(r.body.action); if (more.down) throw new Error('down'); return { ok: true, json: r.body.action === 'boards' ? { boards } : {} }; } });
  g.evaluate(`state=freshState();state.car=makeOwned(carById('civic'),'manual','Manual');state.owned=[state.car];state.respect=40;normaliseState();render=()=>{};globalThis.sheet='';openSheet=h=>{sheet=h};globalThis.ev=null;NatsDyno.open=x=>{ev=x;return true};${more.offline ? '' : "socialData={profile:{displayName:'Me'},friends:[],save:null}"}`);
  return { ...g, asked, get: x => g.evaluate(x), json: x => JSON.parse(g.evaluate(`JSON.stringify(${x})`)), wait: () => new Promise(r => setTimeout(r, 10)), body: () => g.element('boardBody').innerHTML }; };
const names = h => [...h.matchAll(/<span><b>([^<]*)<\/b>/g)].map(m => m[1]), figures = h => [...h.matchAll(/clubFigure">([^<]*)</g)].map(m => m[1]);

(async () => {
  const week = make([]).get('boardWeek()');
  const rows = [{ id: 'me', driver: 'Me', you: true, karting: { 'club grip': 1 } },
    { id: 'a', driver: 'Ann', karting: { 'club grip': 21.5, 'club drift': 24 }, nats: { whoa: { v: 9.1, car: 'm5' }, 'dyno na': { v: 4.2, car: 'civic' }, 'dyno turbo': { v: 11, car: 'wrx' } }, nev: { no: week, gain: 6.1 }, yangs: { standingKilometre: 23.4, highSpeed: 281.4, acceleration: null, cars: [{ id: 'civic', highSpeed: 190 }, { id: 'm5', highSpeed: 281.4, standingKilometre: 23.4 }] } },
    { id: 'b', driver: '<i>Bo</i>', karting: { 'club grip': 20.25 }, nats: { whoa: { v: 8.5, car: 'cortinabarra' } }, nev: { no: week - 1, gain: 9 }, yangs: { highSpeed: 300 } },
    { id: 'c', driver: 'Cy', karting: { 'club grip': 'quick' }, nats: 7, nev: { no: week, gain: null }, yangs: [] }, null, { id: '"><x', driver: 'Bad' }, { id: 'e', driver: 'Fast', karting: { 'club grip': .01 } }];
  { // Quickest lap first, for the track and tyre you were on. Your own comes from this device, not the online copy.
    const g = make(rows); g.get("state.karting={version:1,sickies:1,finals:0,best:{'club grip':20.9},wins:{},beaten:{}};boardOpen('karting',['club','grip'])"); assert.match(g.get('sheet'), /Getting the others/); await g.wait(); const h = g.body();
    assert.deepEqual(names(h), ['&lt;i&gt;Bo&lt;/i&gt;', 'Me', 'Ann']); assert.deepEqual(figures(h), ['20.25 s', '20.90 s', '21.50 s']); assert.equal((h.match(/clubYou/g) || []).length, 1);
    g.get("boardPick(1,'drift')"); assert.deepEqual(names(g.body()), ['Ann']); g.get("boardPick(0,'fast')"); assert.match(g.body(), /Nobody yet/); g.get("boardOpen('karting')"); assert.deepEqual(g.asked.filter(a => a === 'boards').length, 1, 'asked once in a while, not on every tap');
  }
  { // Higher is better where it should be, with the car that did it. Nobody's swap is named.
    const g = make(rows); g.get("boardOpen('yangs')"); await g.wait(); g.get("boardPick(0,'highSpeed')"); assert.deepEqual(figures(g.body()), ['300 km/h', '281 km/h']); assert.match(g.body(), /M5/); g.get("boardPick(0,'acceleration')"); assert.match(g.body(), /Nobody yet/);
    g.get("boardOpen('nats')"); g.get("boardPick(0,'whoa')"); assert.deepEqual(figures(g.body()), ['8.50 s', '9.10 s']); assert.match(g.body(), /TD Cortina/); assert.doesNotMatch(g.body(), /barra|Turbo</i);
    g.get("boardPick(0,'dyno')"); assert.match(g.body(), /Aspirated/); assert.deepEqual(figures(g.body()), ['+4.2%']); g.get("boardPick(1,'turbo')"); assert.deepEqual(figures(g.body()), ['+11.0%']); g.get("boardPick(0,'spud')"); assert.equal(g.json('boardAt.at').length, 1);
    g.get("boardOpen('nev')"); g.get('boardDraw()'); assert.deepEqual(names(g.body()), ['Ann'], 'only this week, and only with a number');
  }
  { // No online garage, or no answer: your own still shows, and nothing is asked without one.
    const off = make([], { offline: true }); off.get("state.karting={version:1,best:{'club grip':20},wins:{},beaten:{}};boardOpen('karting')"); assert.match(off.get('sheet'), /20\.00 s[\s\S]*Set up online saves/); assert.deepEqual(off.asked, []);
    const down = make([], { down: true }); down.get("boardOpen('karting')"); await down.wait(); assert.match(down.body(), /not answering/);
  }
  { // What the Nationals keep: the best of each event, and nothing for a run that didn't finish.
    const g = make([]); g.get("state.nats={version:1};globalThis.c=state.car;natsBest('whoa',9,c,true);natsBest('whoa',9.5,c,true);natsBest('whoa',NaN,c,true);natsBest('spud',5,c);natsBest('spud',4,c);natsBest('burnout',0,c);natsBest('dyno na',-1.234,c)");
    assert.deepEqual(g.json('state.nats.bests'), { whoa: { v: 9, car: 'civic' }, spud: { v: 5, car: 'civic' }, 'dyno na': { v: -1.23, car: 'civic' } });
    g.get("globalThis.saves=0;cloudSave=async()=>{saves++};boardSend();boardSend()"); assert.equal(g.get('saves'), 1, 'sent once');
  }
  { // Nev's engine of the week: the same for everyone, different next week, and one go, used up when it is strapped down.
    const g = make([]), engine = n => g.json(`(()=>{let e=NatsDyno.newEngine({},1,natsWeekRoll(${n}));return [e.lam0,e.want,e.room]})()`); assert.deepEqual(engine(week), engine(week)); assert.notDeepEqual(engine(week), engine(week + 1));
    const days = ['2027-01-03T23:59:59Z', '2027-01-04T00:00:00Z', '2027-01-10T23:59:59Z'].map(d => g.get(`boardWeek(${Date.parse(d)})`)); assert.equal(days[1], days[0] + 1, 'turns over on Monday'); assert.equal(days[2], days[1]);
    const was = g.json('[state.money,state.respect,state.owned]'); g.get('natsPractice()'); assert.deepEqual(g.json('ev.more.map(x=>x[0])'), ['Engine of the week', 'This week’s leaderboard']); assert.equal(g.get('!!ev.week'), false);
    assert.equal(g.get('natsWeekly()'), true); assert.equal(g.get('!!state.bench'), false, 'looking is free'); assert.equal(g.get('ev.begin()'), true); assert.deepEqual(g.json('state.bench.week'), { no: week, gain: null }); g.get('ev.best(4.567)'); assert.equal(g.get('state.bench.week.gain'), 4.57);
    assert.equal(g.get('ev.begin()'), false); assert.equal(g.get('natsWeekly()'), false); g.get('natsPractice()'); assert.deepEqual(g.json('ev.more.map(x=>x[0])'), ['This week’s leaderboard']); assert.deepEqual(g.json('[state.money,state.respect,state.owned]'), was);
    g.get('state.bench.week.no--'); assert.equal(g.get('natsWeekly()'), true, 'a new week, a new engine');
  }
  { // Badges that look back. Each Respect badge at its own mark, kept if Respect falls; the stories from what the save says was done.
    const g = make([], { offline: true }), has = () => g.json('Object.keys(state.badges)'); g.get('state.respect=99.9;normaliseState()'); assert.ok(!has().includes('first_name_basis')); g.get('state.respect=500;normaliseState()'); for (const id of ['first_name_basis', 'save_me_a_spot', 'ask_them_theyd_know']) assert.ok(has().includes(id)); assert.ok(!has().includes('part_of_the_furniture')); g.get('state.respect=10;normaliseState()'); assert.ok(has().includes('ask_them_theyd_know'));
    const count = g.get('state.notifications.length'); g.get('normaliseState();normaliseState()'); assert.equal(g.get('state.notifications.length'), count, 'announced once');
    const fox = cars => { g.get(`state.specialEventPrestige.sponsors={version:1,fox:{access:'in',showcases:0,nextInviteDay:999,cars:${JSON.stringify(cars)}}};normaliseState()`); return has().filter(x => x.startsWith('fox_')); };
    assert.deepEqual(fox({}), []); assert.deepEqual(fox({ av_w1: { nights: 1 } }), ['fox_first_showcase']); assert.deepEqual(fox({ av_w1: { nights: 1 }, av_959: { nights: 1 }, av_xj220: { nights: 1 }, av_walkinshaw: { nights: 4 } }), ['fox_first_showcase', 'fox_collection']); assert.equal(fox({ av_walkinshaw: { nights: 5 } }).length, 3);
    g.get("state.owned.push(makeOwned(carById('cortinatd'),'manual','Manual'));state.owned[1].bestET=9.5;normaliseState()"); assert.ok(!has().includes('barra_swap')); g.get("state.owned[1].bestET=12;fitSwap(state.owned[1]);normaliseState()"); assert.ok(has().includes('barra_swap')); assert.ok(!has().includes('barra_nine')); g.get('state.owned[1].bestET=9.99;normaliseState()'); assert.ok(has().includes('barra_nine'));
  }
  console.log('Leaderboard and badge checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
