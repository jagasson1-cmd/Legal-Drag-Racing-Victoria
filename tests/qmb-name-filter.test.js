'use strict';
// The name filter: catches the obvious (kept shifted in the fixture), lets ordinary names and cars through, and hides rude names already online everywhere they would show.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const open = s => s.replace(/[a-z]/gi, c => String.fromCharCode((c.charCodeAt(0) & 96) + ((c.charCodeAt(0) & 31) + 12) % 26 + 1)), bad = require('./fixtures/rude-names.json').map(open);
const g = makeGameContext({ seed: 1 }), rude = n => g.evaluate(`nameRude(${JSON.stringify(n)})`);
for (const n of bad) assert.equal(rude(n), true, n);
// Real drivers, places, people and cars, including the classic traps.
for (const n of ['Jacquie', 'Yrelle', 'stexths', 'Gasso', 'Mattdoink', 'Dafabs', 'ICEMANLIVESON', 'Determined', 'Driver E04A', 'Dick Johnson', 'Scunthorpe Sid', 'Matsushita', 'Therapist', 'Torpedo', 'Basic Untuned', 'Mac Untamed', 'Classic Cass', 'Bass Strait', 'Passat', 'Assassin', 'Hancock', 'Peacock', 'Cockatoo', 'Nigel', 'Nigeria', 'Raccoon', 'Tycoon', 'Document', 'Cumberland', 'Grape Ape', 'Skyline R34', 'S15 Silvia', 'A55 Cambridge', 'XY GT-HO', 'L67 V6', 'RS4 B7', '1JZ', 'K K Slider', 'A Team', 'Spicy', 'Analog', 'Shiitake', 'Burnout Bill', '李雷', '', '69', 'J.D.']) assert.equal(rude(n), false, n);
for (const n of JSON.parse(g.evaluate('JSON.stringify([...NPC_GIVEN_NAMES,...NPC_NICKNAMES,...CARS.map(c=>c.name),...SPECIAL_CARS.map(s=>s.owner)])'))) assert.equal(rude(n), false, n);

// Lookbehind stops the whole file loading on iPhones before iOS 16.4.
assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '../js/systems/name-filter.js'), 'utf8'), /\(\?<[=!]/);

(async () => {
  const word = bad[0], id = 'ab12cd34-0000-4000-8000-000000000001', at = '2025-12-31T23:00:00Z';
  { // Names already online, or set some other way, never reach another player's screen.
    const h = makeGameContext({ seed: 1 }); h.evaluate(`render=()=>{};globalThis.sheet='';openSheet=x=>{sheet=x};state=freshState();state.screen='home';socialData={profile:{displayName:'Me',friendCode:'0'},friends:[]};localStorage.setItem(QMB_RECOVERY_STORAGE,'x')`);
    const board = { news: [{ driver_id: id, driver: word, car_name: 'Civic', elapsed_time: 12, ran_at: at, beat_you: true }], drivers: [{ id, driver: word, car_id: 'civic', you: 0, them: 1 }], open: [{ id: 'g1', rival_id: id, driver: word, car: { id: 'civic' } }], results: [{ id: 'g2', driver_id: id, driver: word, result: 'lost', margin: .1, car_id: 'civic' }], stories: [{ id: 1, driver_id: id, driver: word, code: 'pass_12', car_id: 'civic', at }] };
    h.context.fetch = async () => ({ ok: true, json: async () => board }); await h.evaluate('paddockRefresh(true)'); h.evaluate(`clubTake({ladder:[{id:'${id}',driver:${JSON.stringify(word)},best_et:12},{id:'me',driver:'Me',you:true,best_et:13}]});clubAskedAt=1`);
    let all = h.evaluate('paddockNewsHtml()+JSON.stringify([paddockNews,grudgeBoard,paddockStories,clubRows,paddockMessage()])+social()'); for (const f of ['openGrudgeList()', `openCallOut('${id}')`, `clubDriver('${id}')`]) { h.evaluate(f); all += h.evaluate('sheet'); }
    assert.ok(!all.toLowerCase().includes(word)); assert.ok((all.match(/Driver AB12/g) || []).length > 8);
  }
  { // New names: refused when added or changed. Someone who already has one is offered a new one.
    const h = makeGameContext({ seed: 1, fetchReply: r => ({ ok: true, json: { profile: { displayName: r.body.displayName, friendCode: '0' }, friends: [] } }) }); h.evaluate(`render=()=>{};globalThis.sheet='';openSheet=x=>{sheet=x};closeCarSheet=()=>{sheet=''};localStorage.setItem(QMB_RECOVERY_STORAGE,'x');state.screen='home';garageSceneQuiet=()=>true;panelOpen=()=>false;socialData={profile:{displayName:${JSON.stringify(word)},friendCode:'0'},friends:[]}`);
    h.evaluate('nickMaybe()'); assert.match(h.evaluate('sheet'), /Add your nickname/); assert.ok(!h.evaluate('sheet').includes(word));
    h.evaluate(`socialData.profile.displayName='Old "Name"';renameDriver()`); assert.match(h.evaluate('sheet'), /Change your nickname[\s\S]*value="Old &quot;Name&quot;"/); assert.doesNotMatch(h.evaluate('sheet'), /Never/);
    h.element('nickInput').value = word; await h.evaluate('nickSave()'); assert.match(h.element('nickNote').textContent, /Keep it clean/); assert.equal(h.requests.length, 0);
    h.element('nickInput').value = 'New Name'; await h.evaluate('nickSave()'); assert.equal(h.requests[0].body.displayName, 'New Name'); assert.equal(h.evaluate('sheet'), '');
  }
  console.log('Name filter checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
