'use strict';
// Paddock news: who appears, in what order, what is escaped, and that a race is recorded once wherever it goes.
const assert = require('node:assert/strict');
const { makeGameContext, FIXED_NOW } = require('./helpers/game-context');
const at = h => new Date(FIXED_NOW - h * 3600000).toISOString();
const row = (driver, et, h, more = {}) => ({ driver, car_name: 'Honda Civic', elapsed_time: et, event_id: null, ran_at: at(h), personal_best: false, beat_you: false, ...more });
const news = [row('Newest', 15.1, 0), row('<b>x', 14.2, 30, { event_id: 'calder_test', personal_best: true }), row('Third', 13.3, 40), row('Quicker', 11.166, 60, { event_id: 'made_up', beat_you: true, personal_best: true })];
const isPaddock = r => /qmb-paddock$/.test(r.url);
const make = (paddockReply = () => ({ ok: true, json: { news, recorded: true } })) => {
  const g = makeGameContext({ seed: 1, storage: { qmb_recovery_code: 'TEST-CODE' }, fetchReply: r => isPaddock(r) ? paddockReply(r) : { ok: true, json: { profile: { displayName: 'Me' } } } });
  g.evaluate(`render=()=>{globalThis.drawn=(globalThis.drawn||0)+1};state=freshState();state.screen='home'`); return g;
};
(async () => {
  const g = make();
  await g.evaluate('paddockRefresh(true)');
  assert.equal(g.requests.length, 0, 'nothing is asked without an online garage');
  g.evaluate(`socialData={profile:{displayName:'Me'}}`);
  assert.equal(g.evaluate('paddockNewsHtml()'), '', 'no news, no card');
  const before = g.evaluate('JSON.stringify(state)');
  await g.evaluate('paddockRefresh(true)');
  assert.deepEqual(g.requests.filter(isPaddock).map(r => [r.method, r.body]), [['POST', { action: 'board', recoveryCode: 'TEST-CODE' }]]);
  const html = g.evaluate('paddockNewsHtml()');
  assert.equal((html.match(/<li>/g) || []).length, 3, 'three lines at most');
  assert.ok(html.indexOf('Quicker') < html.indexOf('Newest') && html.indexOf('Newest') < html.indexOf('&lt;b&gt;x'), 'beat you first, then latest');
  assert.match(html, /<b>11\.17<\/b><small>/, 'an unknown track is left out'); assert.match(html, /14\.20<\/b> at Calder/);
  assert.match(html, /Beat your best/); assert.match(html, /New best/); assert.doesNotMatch(html, /<b>x/);
  assert.equal(g.evaluate('JSON.stringify(state)'), before, 'the save is untouched'); assert.equal(g.evaluate('drawn'), 1);
  await g.evaluate('paddockRefresh()'); assert.equal(g.requests.filter(isPaddock).length, 1, 'not asked again for five minutes');
  await g.evaluate('paddockRefresh(true)'); assert.equal(g.evaluate('drawn'), 1, 'the same news does not redraw the screen');
  g.evaluate('socialData=null'); assert.equal(g.evaluate('paddockNewsHtml()'), '');

  const race = async reply => {
    const h = make(reply);
    h.evaluate(`socialData={profile:{displayName:'Me'}};state.car=makeOwned(carById('civic'),'manual');state.lastEvent={eventId:'calder_test'};cloudSave=async()=>{}`);
    await h.evaluate('queueSocialRace({et:14.5,trap:150},true)');
    return h.requests.filter(r => r.body.action === 'recordRace');
  };
  const good = await race(() => ({ ok: true, json: { recorded: true } }));
  assert.equal(good.length, 1); assert.ok(isPaddock(good[0])); assert.equal(good[0].body.race.eventId, 'calder_test');
  const down = await race(() => ({ ok: false, json: { error: 'down' } }));
  assert.deepEqual(down.map(isPaddock), [true, false], 'the original service takes the race when the new one cannot');
  const broken = make(() => ({ ok: false, json: {} })); broken.evaluate(`socialData={}`);
  await broken.evaluate('paddockRefresh(true)'); assert.equal(broken.evaluate('paddockNewsHtml()'), '', 'no card when the service is down');

  // The in-game message: only for being beaten, once per driver per day, and it opens the news.
  const m = make(); m.evaluate(`socialData={};state.notifications=[];state.screen='garage'`);
  assert.equal(m.evaluate('pendingGuidanceNotification()'), null);
  const saved = m.evaluate('JSON.stringify(state)');
  await m.evaluate('paddockRefresh()');
  assert.equal(m.evaluate('globalThis.drawn'), undefined, 'other screens are not redrawn');
  assert.equal(m.element('guidanceToastTitle').textContent, 'Your best has been beaten');
  assert.equal(m.element('guidanceToastMessage').textContent, 'Quicker ran 11.17.');
  m.evaluate('openPendingNotification()');
  assert.equal(m.evaluate('state.screen'), 'home'); assert.equal(m.evaluate('pendingGuidanceNotification()'), null, 'read');
  await m.evaluate('paddockRefresh(true)'); assert.equal(m.evaluate('pendingGuidanceNotification()'), null, 'not announced twice');
  m.evaluate(`paddockNews=paddockNews.concat([{driver:'Sam',car_name:'Mazda MX-5',elapsed_time:10.9,event_id:'calder_test',ran_at:new Date().toISOString(),beat_you:true},{driver:'Dave',car_name:'Mazda MX-5',elapsed_time:10.8,event_id:null,ran_at:new Date().toISOString(),beat_you:true}])`);
  assert.equal(m.evaluate('pendingGuidanceNotification().message'), 'Sam ran 10.90 at Calder. 1 other got you too.');
  m.evaluate(`state.notifications.push({id:'you_yangs_invite',type:'special',title:'PRIVATE INVITATION',message:'',dismissed:false})`);
  assert.equal(m.evaluate('pendingGuidanceNotification().type'), 'special', 'an invitation comes first');
  m.evaluate('state.notifications=[];dismissGuidanceNotification()'); assert.equal(m.evaluate('pendingGuidanceNotification()'), null, 'dismissing covers both');
  m.evaluate(`state.screen='garage'`); assert.equal(m.evaluate('JSON.stringify(state.notifications)'), JSON.stringify(JSON.parse(saved).notifications), 'nothing goes in the save');
  console.log('Paddock news checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
