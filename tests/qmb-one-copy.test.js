'use strict';
// Careers never mix: only one open copy of the game saves, entering a recovery code never replaces a career by accident, and buying or selling a car reaches the online save.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');
const KEY = /QMB_RECOVERY_STORAGE='([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'))[1];
const OLD = 'QMB-0123ABCD-' + 'A'.repeat(32), NEW = 'QMB-0123ABCE-' + 'B'.repeat(32);
// A stand-in server with two garages. `down` makes saving fail.
const make = ({ code = OLD, gasso = true } = {}) => { const db = { [OLD]: { name: 'Jacquie', state: null }, [NEW]: { name: '<b>Gasso', state: null } }, flags = { down: false };
  const g = makeGameContext({ seed: 2, storage: code ? { [KEY]: code } : {}, fetchReply: r => { const a = db[r.body.recoveryCode]; if (!a) return { ok: false, json: { error: 'That recovery code is not valid.' } }; if (r.body.action === 'save') { if (flags.down) return { ok: false, json: { error: 'down' } }; a.state = r.body.state; } return { ok: true, json: { profile: { displayName: a.name, friendCode: '0' }, friends: [], save: a.state ? { state: a.state, updatedAt: 0 } : null } }; } });
  g.evaluate(`globalThis.sheet='';render=()=>{};openSheet=h=>{sheet=h};closeCarSheet=()=>{sheet=''};alert=m=>{sheet='alert '+m};prompt=()=>'${NEW}';confirm=()=>{throw new Error('no plain question')};
    globalThis.career=(car,money,day)=>{let s=freshState();s.car=makeOwned(carById(car),'manual','Manual');s.owned=[s.car];s.activeCarId=s.car.uid;s.money=money;s.day=day;return s}`);
  if (gasso) db[NEW].state = JSON.parse(g.evaluate(`JSON.stringify((()=>{let s=career('mx5',8093,1);s.badges={kick_the_tyres:{id:'kick_the_tyres'}};return s})())`));
  g.evaluate(`state=career('audirs4b7',55525,173);state.badges={worth_it:{id:'worth_it'}};${code ? `socialData={profile:{displayName:'Jacquie',friendCode:'0'},friends:[],save:null};` : ''}startAutosave()`);
  const line = s => s && `${s.car.id} ${s.money}`; return { ...g, db, flags, here: () => line(JSON.parse(g.evaluate('JSON.stringify(state)'))), online: c => line(db[c].state), code: () => g.evaluate('localStorage.getItem(QMB_RECOVERY_STORAGE)'), sheet: () => g.evaluate('sheet') }; };
const RS4 = 'audirs4b7 55525', MX5 = 'mx5 8093';

(async () => {
  { // An older copy left open: it saves nothing, here or online, until it takes over.
    const g = make(); await g.evaluate('cloudSave(false)'); assert.equal(g.online(OLD), RS4); assert.equal(g.evaluate('copyStale()'), false);
    g.evaluate(`localStorage.setItem(COPY_PLAYING,'another copy');localStorage.setItem(QMB_RECOVERY_STORAGE,'${NEW}');localStorage.setItem('qmb_mvp_save','newer')`); const before = g.requests.length;
    g.evaluate('state.money=1'); assert.equal(g.evaluate('autosaveNow()'), false); assert.equal(await g.evaluate('cloudSave(false)'), false); assert.equal(await g.evaluate('syncPublicStats(true)'), false); await g.evaluate('recoverGarage()'); g.evaluate('careerSaveCars()');
    assert.equal(g.requests.length, before); assert.equal(g.evaluate(`localStorage.getItem('qmb_mvp_save')`), 'newer'); assert.equal(g.online(NEW), MX5);
    g.evaluate('copyClaim()'); assert.equal(g.evaluate('copyStale()'), false); assert.equal(g.evaluate('autosaveNow()'), true);
  }
  { // An answer that arrives after switching garages is ignored.
    const g = make(); const p = g.evaluate(`socialRequest({action:'getSocial'})`); g.evaluate(`localStorage.setItem(QMB_RECOVERY_STORAGE,'${NEW}');socialData={profile:{displayName:'Gasso'}}`); assert.equal(await p, null); assert.equal(g.evaluate('socialData.profile.displayName'), 'Gasso');
  }
  { // Entering another garage's code: both careers are shown, and closing the question changes nothing.
    const g = make(); await g.evaluate('recoverGarage()'); const s = g.sheet(); assert.match(s, /Day 1 · \$8,093 · Mazda MX-5/); assert.match(s, /Day 173 · \$55,525 · Audi RS4 B7/); assert.match(s, /saved to Jacquie’s garage first/); assert.doesNotMatch(s, /<b>Gasso/);
    assert.deepEqual([g.here(), g.code(), g.online(NEW), g.online(OLD)], [RS4, OLD, MX5, null]);
    // Load theirs: this device's career goes to its own garage first, and trophies stay with the career that earned them.
    g.evaluate(`localStorage.setItem(STORY_OUTBOX,'[{"code":"yangs_250"}]')`); await g.evaluate('careerLoad()'); assert.deepEqual([g.here(), g.code(), g.online(NEW), g.online(OLD)], [MX5, NEW, MX5, RS4]);
    assert.deepEqual(JSON.parse(g.evaluate('JSON.stringify(["kick_the_tyres","worth_it"].map(b=>!!state.badges[b]))')), [true, false]); assert.equal(g.evaluate('storyOutbox().length'), 0, 'no feat is told under the wrong name');
    // And back again, with the last question long gone.
    g.evaluate(`prompt=()=>'${OLD}'`); await g.evaluate('careerLoad()'); assert.equal(g.here(), MX5); await g.evaluate('recoverGarage()'); await g.evaluate('careerLoad()'); assert.deepEqual([g.here(), g.online(NEW), g.online(OLD)], [RS4, MX5, RS4]);
  }
  { // Keeping this device's career takes a second, plain answer.
    const g = make(); await g.evaluate('recoverGarage()'); g.evaluate('careerKeep()'); assert.match(g.sheet(), /Replace &lt;b&gt;Gasso’s career\?[\s\S]*\$8,093[\s\S]*gone for good/); assert.equal(g.online(NEW), MX5);
    await g.evaluate('careerReplace()'); assert.deepEqual([g.here(), g.code(), g.online(NEW)], [RS4, NEW, RS4]); assert.equal(g.evaluate('!!state.badges.kick_the_tyres'), false);
  }
  { // If this device's career can't be saved first, nothing happens without another answer.
    const g = make(); g.flags.down = true; await g.evaluate('recoverGarage()'); await g.evaluate('careerLoad()'); assert.match(g.sheet(), /could not be saved online first/); assert.deepEqual([g.here(), g.code()], [RS4, OLD]); await g.evaluate('careerLoad(true)'); assert.deepEqual([g.here(), g.code()], [MX5, NEW]);
    const h = make({ code: null }); await h.evaluate('recoverGarage()'); assert.match(h.sheet(), /isn’t saved online/); await h.evaluate('careerLoad()'); assert.equal(h.here(), MX5);
    const e = make({ gasso: false }); await e.evaluate('recoverGarage()'); assert.deepEqual([e.sheet(), e.here(), e.code()], ['', RS4, NEW]); // an empty garage has nothing to lose
    const bad = make(); bad.evaluate(`prompt=()=>'QMB-NO'`); await bad.evaluate('recoverGarage()'); assert.match(bad.sheet(), /not valid/); assert.equal(bad.code(), OLD);
  }
  { // Buying or selling a car puts the career online; nothing else new does, and never in the middle of a race.
    const g = make(); const saves = () => g.requests.filter(r => r.body.action === 'save').length; g.evaluate('careerSaveCars()'); assert.equal(saves(), 0);
    g.evaluate(`state.owned.push(makeOwned(carById('g6eturbo')||carById('civic'),'auto','D'));liveRun={finished:false};careerSaveCars()`); assert.equal(saves(), 0); g.evaluate('liveRun=null;careerSaveCars()'); await new Promise(r => setTimeout(r, 15)); assert.equal(saves(), 1); assert.equal(g.db[OLD].state.owned.length, 2);
    g.evaluate('careerSaveCars()'); assert.equal(saves(), 1); g.flags.down = true; g.evaluate('state.owned.pop();careerSaveCars()'); await new Promise(r => setTimeout(r, 15)); g.flags.down = false; g.evaluate('careerSaveCars()'); await new Promise(r => setTimeout(r, 15)); assert.equal(g.db[OLD].state.owned.length, 1, 'tried again after a failure');
  }
  console.log('One copy checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
