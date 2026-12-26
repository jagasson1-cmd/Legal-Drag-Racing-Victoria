'use strict';
// Reset career: trophies stay unless the box is ticked, and wiped trophies don't come back from the online save or an older copy.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');
const KEY = /QMB_RECOVERY_STORAGE='([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'))[1], CODE = 'QMB-0123ABCD-' + 'A'.repeat(32);
const make = (online = true) => { const db = { state: null }; const g = makeGameContext({ seed: 5, storage: online ? { [KEY]: CODE } : {}, fetchReply: r => { if (r.body.action === 'save') db.state = r.body.state; return { ok: true, json: { profile: { displayName: '<i>Gasso', friendCode: '0' }, friends: [], save: db.state ? { state: db.state, updatedAt: 0 } : null } }; } });
  g.evaluate(`globalThis.sheet='';render=()=>{};openSheet=h=>{sheet=h};closeCarSheet=()=>{};confirm=()=>true;alert=()=>{};state=freshState();state.car=makeOwned(carById('audirs4b7'),'manual','Manual');state.owned=[state.car];state.day=173;state.respect=346;ensureBadgeState();state.badges={worth_it:{unlockedAt:'x'},meet_your_heroes:{unlockedAt:'x'}};state.badgeHistory.racedVenueIds=['calder_test'];${online ? "socialData={profile:{displayName:'<i>Gasso',friendCode:'0'},friends:[],save:null};" : ''}startAutosave()`);
  return { ...g, db, have: () => JSON.parse(g.evaluate('JSON.stringify([state.day,state.respect,state.owned.length,Object.keys(state.badges).length])')), online: () => Object.keys(db.state.badges).length }; };

(async () => {
  { // The question: what goes, what stays, box not ticked. Asking changes nothing.
    const g = make(); g.evaluate('resetGame()'); const s = g.evaluate('sheet'); assert.match(s, /Day 173/); assert.match(s, /1 car /); assert.match(s, /Wipe my 2 trophies too/); assert.doesNotMatch(s, /checked>|checked=|<i>Gasso/); assert.match(s, /&lt;i&gt;Gasso’s online career/); assert.deepEqual(g.have(), [173, 346, 1, 2]);
    g.evaluate('state.badges={};resetGame()'); assert.doesNotMatch(g.evaluate('sheet'), /trophies|trophy/); assert.doesNotMatch((() => { const o = make(false); o.evaluate('resetGame()'); return o.evaluate('sheet'); })(), /online career/);
  }
  for (const online of [true, false]) { // Kept by default, online or not.
    const g = make(online); if (online) await g.evaluate('cloudSave(false)'); g.evaluate('resetCareer()'); assert.deepEqual(g.have(), [1, 0, 0, 2]); assert.equal(g.evaluate('state.badgeHistory.racedVenueIds.length'), 1);
    if (online) { await g.evaluate('cloudSave(false)'); assert.equal(g.online(), 2); assert.equal(g.db.state.day, 1); }
  }
  { // Wiped means wiped: through a sync, a reload, and an older copy of the career arriving later.
    const g = make(); await g.evaluate('cloudSave(false)'); const old = JSON.stringify(g.db.state); g.evaluate('resetCareer(true)'); assert.deepEqual(g.have(), [1, 0, 0, 0]);
    g.evaluate('autosaveNow();loadGame(false)'); assert.deepEqual(g.have(), [1, 0, 0, 0]); await g.evaluate('cloudSave(false)'); assert.equal(g.online(), 0); assert.deepEqual(g.have(), [1, 0, 0, 0]);
    assert.equal(g.evaluate(`Object.keys(mergeBadgeCareer(state,${old}).badges).length`), 0); assert.equal(g.evaluate(`Object.keys(mergeBadgeCareer(${old},state).badges).length`), 0);
    // New trophies build up and sync as usual.
    g.evaluate(`state.badges.kick_the_tyres={unlockedAt:'y'}`); await g.evaluate('cloudSave(false)'); assert.equal(g.online(), 1); assert.equal(g.evaluate(`Object.keys(mergeBadgeCareer(freshState(),state).badges).length`), 1);
  }
  { // Changing your mind before it syncs: loading the online career brings its trophies back.
    const g = make(); await g.evaluate('cloudSave(false)'); g.evaluate('resetCareer(true)'); await g.evaluate('cloudLoad()'); assert.deepEqual(g.have(), [173, 346, 1, 2]);
  }
  console.log('Reset checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
