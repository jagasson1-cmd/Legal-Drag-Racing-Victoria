'use strict';
// The Car Club ladder: order on each tab, classes, net worth from the game's own valuation, who is left out, and the garage page behind its button.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');
const KEY = /QMB_RECOVERY_STORAGE='([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'))[1];
const SECRET = 'QMB-0123ABCD-' + 'A'.repeat(32);
const row = (id, driver, best, more = {}) => ({ id, driver, best_et: best, best_car: 'Nissan Silvia', respect: 5, money: 1000, races: 10, wins: 4, grudges_won: 0, grudges_lost: 0, garage: [], car_id: 'silvia', you: false, friend: false, ...more });
const make = (ladder, more = {}) => { const asked = []; const g = makeGameContext({ seed: 4, storage: { [KEY]: SECRET }, fetchReply: r => { asked.push(r.body.action); if (more.down) throw new Error('offline'); return { ok: true, json: r.body.action === 'ladder' ? { ladder } : {} }; } });
  g.evaluate(`state=freshState();state.car=makeOwned(carById('civic'),'manual','Manual');state.owned=[state.car];state.money=5000;state.respect=40;render=()=>{document.getElementById('screen').innerHTML=state.screen==='social'?social():''};socialData={profile:{displayName:'Me',friendCode:'0A1B2C3D'},invite:{code:'0123456789AB'},friends:${JSON.stringify(more.friends || [])},save:null}`);
  const page = () => g.element('screen').innerHTML; return { ...g, asked, page, open: async () => { g.evaluate("show('social')"); await new Promise(r => setTimeout(r, 10)); return page(); }, tab: t => { g.evaluate(`clubShow('${t}')`); return page(); } }; };
const names = html => [...html.matchAll(/<span><b>([^<]*)<\/b>/g)].map(m => m[1]), figures = html => [...html.matchAll(/clubFigure">([^<]*)</g)].map(m => m[1]), classes = html => [...html.matchAll(/clubClass">([^<]*)</g)].map(m => m[1]);

(async () => {
  const ladder = [row('me', 'Me', 12.4, { you: true, money: 1, respect: 1, grudges_won: 2, grudges_lost: 1 }), row('a', 'Ann', 10.35, { respect: 422, money: 20000 }), row('b', 'Bo', 10.8, { respect: 30, money: 90000, grudges_won: 2, friend: true }), row('c', 'Cy', 13.33, { respect: 90, grudges_lost: 1 }), row('d', 'Never raced', null)];
  { // Four tabs, each in its own order. The player's own figures are live, not from the last sync.
    const g = make(ladder), html = await g.open(); assert.deepEqual(names(html), ['Ann', 'Bo', 'Me', 'Cy']); assert.deepEqual(figures(html), ['10.35', '10.80', '12.40', '13.33']); assert.deepEqual(classes(html), ['10s', '12s', '13s']);
    assert.equal((html.match(/clubYou/g) || []).length, 1); assert.doesNotMatch(html, /Never raced|Friends only/);
    const respect = g.tab('respect'); assert.deepEqual([names(respect), figures(respect), classes(respect)], [['Ann', 'Cy', 'Me', 'Bo'], ['422', '90', '40', '30'], []]);
    const grudges = g.tab('grudges'); assert.deepEqual([names(grudges), figures(grudges)], [['Bo', 'Me', 'Cy'], ['2–0', '2–1', '0–1']]);
    assert.deepEqual(names(g.tab('worth')).slice(0, 2), ['Bo', 'Ann']);
  }
  { // Power: the most powerful car each driver owns. An engine swap is never given away, only skipped or shown as a question mark, and nobody without a car is listed.
    const car = (id, more = {}) => ({ id, trans: 'manual', upgradeStages: {}, issueNames: [], ...more });
    const g = make([row('me', 'Me', 12, { you: true }), row('a', 'Ann', 9.5, { garage: [car('cortinabarra'), car('civic')] }), row('b', 'Bo', 11, { garage: [car('civic'), car('m5')] }), row('c', 'Cy', 9.9, { garage: [car('cortinabarra')] }), row('d', 'Di', 13)]); await g.open(); const html = g.tab('power');
    const hp = id => Math.round(g.evaluate(`carById('${id}').power`)) + ' hp', order = names(html); assert.equal(order[0], 'Bo'); assert.equal(order.at(-1), 'Cy'); assert.equal(order.length, 4); assert.ok(!order.includes('Di'));
    assert.equal(figures(html)[0], hp('m5')); assert.equal(figures(html).at(-1), '? hp'); assert.ok(!html.includes(hp('cortinabarra'))); assert.doesNotMatch(html, /barra/i); assert.ok(figures(html).includes(hp('civic')));
    g.evaluate(`globalThis.sheet='';openSheet=h=>{sheet=h};clubDriver('a')`); assert.match(g.evaluate('sheet'), /Most power/); assert.ok(!g.evaluate('sheet').includes(hp('cortinabarra')));
  }
  { // Net worth is cash plus what the Sell page calls private value, for cars rebuilt from the online save. Rubbish is worth nothing, not a crash.
    const g = make([]); const both = JSON.parse(g.evaluate(`(()=>{let c=makeOwned(carById('silvia'),'manual','Manual');normaliseBuild(c);c.upgradeStages.exhaust=3;c.upgradeStages.ecu=2;c.issueNames=[];c.bestET=11.9;c.sceneValueBase=4;calculateBuildEffects(c);let copy={};for(const k of ['id','trans','upgradeStages','issueNames','basePower','baseWeight','baseGrip','basePeak','baseReliability','sceneValueBase','tuneFresh','tuneSignature','tuneVariance','dynoQuality','bestET'])copy[k]=c[k];return JSON.stringify([estimateCarValue(c).privateValue,JSON.parse(JSON.stringify(copy))])})()`));
    const stock = g.evaluate(`estimateCarValue(makeOwned(carById('silvia'),'manual','Manual')).privateValue`); assert.ok(both[0] > stock);
    const h = make([row('a', 'Ann', 11, { money: 2500, garage: [both[1], { id: 'no_such_car' }, null, 7] }), row('b', 'Bo', 12, { money: 'x', garage: 'x' })]); await h.open(); assert.deepEqual(JSON.parse(h.evaluate('JSON.stringify(clubRows.map(r=>[r.worth,r.cars]))')), [[both[0] + 2500, 1], [0, 0]]);
    const me = make([row('me', 'Me', 12, { you: true })]); await me.open(); assert.equal(me.evaluate('clubRows[0].worth'), 5000 + me.evaluate('estimateCarValue(clone(state.car)).privateValue'));
    const before = make(ladder); const was = before.evaluate('JSON.stringify([state.money,state.respect,state.owned])'); await before.open(); before.tab('worth'); assert.equal(before.evaluate('JSON.stringify([state.money,state.respect,state.owned])'), was, 'looking changes nothing');
  }
  { // Friends only appears once there are friends, and keeps the player in.
    const g = make(ladder, { friends: [{}] }); assert.match(await g.open(), /Friends only/); g.evaluate('clubOnlyFriends()'); assert.deepEqual(names(g.page()), ['Bo', 'Me']);
  }
  { // One driver beside you, with the button only for drivers who can be called out.
    const g = make(ladder); await g.open(); g.evaluate(`globalThis.sheet='';openSheet=h=>{sheet=h};clubDriver('b')`); assert.match(g.evaluate('sheet'), /Bo<\/th><th scope="col">You[\s\S]*10\.80<\/td><td>12\.40/); assert.doesNotMatch(g.evaluate('sheet'), /Call them out/);
    g.evaluate(`grudgeBoard.drivers=[{id:'b',driver:'Bo'}];clubDriver('b')`); assert.match(g.evaluate('sheet'), /openCallOut\('b'\)/); g.evaluate(`clubDriver('me')`); assert.doesNotMatch(g.evaluate('sheet'), /scope="col">You|Call them out/); g.evaluate(`sheet='';clubDriver('zz')`); assert.equal(g.evaluate('sheet'), '');
  }
  { // Offline says so and offers another go. Asked once on opening, then no more than every 30 seconds.
    const g = make([], { down: true }); assert.match(await g.open(), /not answering[\s\S]*Try again/);
    const h = make(ladder); await h.open(); assert.equal(h.asked.filter(a => a === 'ladder').length, 1); await h.evaluate('refreshCompetitiveData()'); assert.equal(h.asked.filter(a => a === 'ladder').length, 1); await h.evaluate('clubAskedAt-=30000;refreshCompetitiveData()'); assert.equal(h.asked.filter(a => a === 'ladder').length, 2);
    assert.match(await make([]).open(), /Nobody has raced yet/);
  }
  { // Everything the old page did is behind Your garage. The code stays hidden until asked for, and again after leaving.
    const g = make(ladder); assert.doesNotMatch(await g.open(), /Recovery code|Friend code/); g.evaluate('clubOpenGarage(true)'); const html = g.page();
    for (const f of ['cloudSave(true)', 'renameDriver()', 'cloudLoad()', 'copyRecoveryCode()', 'toggleRecoveryCode()', 'shareInviteLink()', 'copyInviteLink()', 'addFriend()', 'forgetGarage()']) assert.ok(html.includes(f), f); assert.match(html, /id="friendCodeInput"/); assert.match(html, /0A1B2C3D/);
    assert.ok(!html.includes(SECRET)); g.evaluate('toggleRecoveryCode()'); assert.ok(g.page().includes(SECRET)); g.evaluate('clubOpenGarage(false);clubOpenGarage(true)'); assert.ok(!g.page().includes(SECRET)); g.evaluate("toggleRecoveryCode();show('home');show('social');clubOpenGarage(true)"); assert.ok(!g.page().includes(SECRET));
    g.evaluate("clubOpenGarage(true);forgetGarage()"); assert.equal(g.evaluate('clubRows'), null); assert.equal(g.evaluate('clubGarage'), false); assert.match(g.page(), /<h2>Car Club<\/h2>[\s\S]*Use recovery code/);
  }
  console.log('Car Club checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
