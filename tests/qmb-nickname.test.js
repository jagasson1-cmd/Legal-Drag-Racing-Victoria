'use strict';
// The nickname question: who is asked, when, each of the three answers, and what counts as a name.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { makeGameContext, FIXED_NOW } = require('./helpers/game-context');
const KEY = /QMB_RECOVERY_STORAGE='([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'))[1], WEEK = 7 * 864e5;
const make = ({ name = 'Driver E04A', storage = {}, down = false } = {}) => { const g = makeGameContext({ seed: 1, storage: { [KEY]: 'QMB-0123ABCD-' + 'A'.repeat(32), ...storage }, fetchReply: r => down ? { ok: false, json: { error: 'down' } } : { ok: true, json: { profile: { displayName: r.body.displayName || name, friendCode: 'AB12CD34' }, friends: [], save: null } } });
  g.evaluate(`globalThis.sheet='';render=()=>{};openSheet=h=>{sheet=h};closeCarSheet=()=>{sheet=''};garageSceneQuiet=()=>true;panelOpen=()=>!!sheet;state=freshState();state.screen='home';socialData={profile:{displayName:${JSON.stringify(name)},friendCode:'AB12CD34'},friends:[],save:null}`);
  return { ...g, ask: () => { g.evaluate('nickAsked=false;nickMaybe()'); return g.evaluate('sheet'); }, type: async v => { g.element('nickInput').value = v; await g.evaluate('nickSave()'); return g.element('nickNote').textContent; }, sent: () => g.requests.filter(r => r.body.action === 'profile').map(r => r.body.displayName) }; };

(async () => {
  // Only the made-up names, exactly.
  for (const n of ['Driver E04A', 'Driver']) assert.match(make({ name: n }).ask(), /Add your nickname\?/, n);
  for (const n of ['Jacquie', 'Driver Dan', 'Driver e04a', 'Driver E04A1', 'Mini Driver']) assert.equal(make({ name: n }).ask(), '', n);
  { // Once a visit, and only with nothing in the way.
    const g = make(); assert.ok(g.evaluate('nickMaybe()')); g.evaluate("sheet=''"); assert.equal(g.evaluate('nickMaybe()'), false);
    for (const busy of ["state.screen='garage'", "sheet='open'", 'garageSceneQuiet=()=>false', 'socialData=null', "localStorage.setItem(COPY_PLAYING,'other')"]) { const h = make(); h.evaluate(busy); h.evaluate('nickMaybe()'); assert.doesNotMatch(h.evaluate('sheet'), /nickname/, busy); assert.equal(h.evaluate('nickAsked'), false, busy); }
    const i = make(); await i.evaluate('initSocial()'); assert.match(i.evaluate('sheet'), /Remind me in a week[\s\S]*Never/);
  }
  { // In a week, never, and closing it. Each garage has its own answer.
    const g = make(); g.ask(); g.evaluate('nickLater()'); assert.equal(g.ask(), ''); assert.equal(JSON.parse(g.storage.get('qmb_nickname_answer')).until, FIXED_NOW + WEEK);
    const at = until => make({ storage: { qmb_nickname_answer: JSON.stringify({ who: 'AB12CD34', until }) } }).ask() !== ''; assert.deepEqual([at(FIXED_NOW + 1), at(FIXED_NOW), at('never')], [false, true, false]);
    const n = make(); n.ask(); n.evaluate('nickNever()'); assert.equal(n.ask(), ''); n.evaluate(`socialData.profile.friendCode='FF00FF00'`); assert.notEqual(n.ask(), '');
    const c = make(); c.ask(); c.evaluate('closeCarSheet()'); assert.notEqual(c.ask(), ''); assert.notEqual(make({ storage: { qmb_nickname_answer: '{broken' } }).ask(), '');
  }
  { // Now.
    const g = make(); g.ask(); g.evaluate(`grudgeBoard.drivers=[{id:'x',driver:'Yrelle'}]`);
    for (const [v, why] of [['', /Two letters/], [' a ', /Two letters/], ['<>', /Two letters/], ['Driver', /yours/], ['yrelle', /already has/]]) assert.match(await g.type(v), why, v); assert.deepEqual(g.sent(), []);
    await g.type('  <b>Burnout   Bill  '); assert.deepEqual(g.sent(), ['bBurnout Bill']); assert.equal(g.evaluate('sheet'), ''); assert.equal(g.ask(), '', 'not asked again once named');
    await make().type('x'.repeat(50)); const d = make({ down: true }); d.ask(); assert.match(await d.type('Bill'), /didn’t save/); assert.notEqual(d.evaluate('sheet'), '');
    assert.doesNotMatch(g.evaluate('JSON.stringify(state)'), /nickname|Burnout/);
  }
  console.log('Nickname checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
