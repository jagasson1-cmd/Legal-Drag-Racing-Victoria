'use strict';
// Phone messages in the game: hidden until the server offers them, asked once at the right moment, and off means gone. Also what sw.js will show.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { makeGameContext } = require('./helpers/game-context');
const KEY = 'B' + 'A'.repeat(86), CODE = 'QMB-0123ABCD-' + 'A'.repeat(32), ADDRESS = 'https://fcm.googleapis.com/fcm/send/me';

function make({ answer = 'granted', permission = 'default', phone = true, push = true, apple = false, reply = () => ({ ok: true, json: { on: true } }), storage = {} } = {}) {
  const g = makeGameContext({ seed: 1, storage, fetchReply: reply }), log = [];
  const c = g.context; c.log = log; c.answer = answer; c.permission = permission; c.atob = atob;
  g.evaluate(`(()=>{let sub=null,reg=null;const make=()=>({endpoint:'${ADDRESS}',options:{},toJSON(){return {endpoint:this.endpoint,keys:{p256dh:'p',auth:'a'}}},async unsubscribe(){log.push('unsubscribe');sub=null;return true}});
    globalThis.matchMedia=q=>({matches:${phone}&&q.includes('coarse')});
    globalThis.Notification=function(){};Object.defineProperty(Notification,'permission',{get:()=>permission});Notification.requestPermission=async()=>{log.push('ask');return permission=answer};
    globalThis.reg=()=>reg;const registration={pushManager:{getSubscription:async()=>sub,subscribe:async o=>{log.push('subscribe:'+o.userVisibleOnly);return sub=make()}},unregister:async()=>{log.push('unregister');reg=null}};
    if(${push}){globalThis.PushManager=function(){};navigator.serviceWorker={register:async(u,o)=>{log.push('register:'+u+':'+o.scope);return reg=registration},get ready(){return Promise.resolve(registration)},getRegistration:async()=>reg||undefined}}
    if(${apple})navigator.userAgent='iPhone';render=()=>{};state.screen='home';socialData={}})()`);
  const board = (more = {}) => g.evaluate(`phoneTake(${JSON.stringify({ phone: { key: KEY, test: false, ...more } })})`);
  return { ...g, log, board, sent: a => g.requests.filter(r => r.body && r.body.action === a), html: () => g.evaluate('phonePanelHtml()'), slip: () => g.evaluate(`grudgeSlip={id:'x',driver:'Sam',result:'won',score:'',said:null}`), ask: () => g.evaluate('phoneAskHtml()'), choice: () => JSON.parse(g.evaluate('JSON.stringify(phoneChoice())')) };
}
const storageKey = /QMB_RECOVERY_STORAGE='([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'))[1];

(async () => {
  const on = o => make({ ...o, storage: { [storageKey]: CODE, ...(o && o.storage) } });
  { // Not offered: no panel, no question and the phone is never asked anything.
    const g = on(); g.slip(); for (const data of ['{}', '{phone:null}', '{phone:{key:7}}', "{phone:{key:'<b>'}}", 'null']) { await g.evaluate(`phoneTake(${data})`); assert.equal(g.html(), ''); assert.equal(g.ask(), ''); }
    await g.evaluate(`phoneSet({grudge:true,best:true})`); assert.deepEqual(g.log, []); assert.equal(g.requests.length, 0);
  }
  { // Offered: only after a grudge race, only once, and the phone's own question only after Yes.
    const g = on(); await g.board(); assert.equal(g.ask(), ''); g.slip(); assert.match(g.ask(), /Want to know when someone comes for you\?/); assert.deepEqual(g.log, []);
    await g.evaluate('phoneAnswer(false)'); assert.deepEqual(g.log, []); assert.equal(g.ask(), ''); assert.equal(g.choice(), null); assert.match(g.html(), /Someone races my car/);
  }
  { // Yes: the phone is asked first, then it is set up, then the server is told.
    const g = on(); await g.board(); g.slip(); await g.evaluate('phoneAnswer(true)'); assert.deepEqual(g.log, ['ask', 'register:sw.js:./', 'subscribe:true']);
    assert.deepEqual(g.sent('phoneOn').map(r => [r.body.device.endpoint, r.body.grudge, r.body.best, r.body.zone]), [[ADDRESS, true, true, Intl.DateTimeFormat().resolvedOptions().timeZone]]); assert.deepEqual(g.choice(), { grudge: true, best: true }); assert.equal(g.ask(), ''); assert.doesNotMatch(g.html(), /Send a test/);
    await g.board(); assert.equal(g.sent('phoneOn').length, 1, 'not repeated on every board');
    await g.evaluate(`phoneTicked('best',false)`); assert.deepEqual(g.choice(), { grudge: true, best: false }); assert.equal(g.log.filter(x => x === 'ask').length, 1);
    await g.evaluate(`phoneTicked('grudge',false)`); assert.equal(g.choice(), null); assert.deepEqual(g.sent('phoneOff').map(r => r.body.endpoint), [ADDRESS]); assert.deepEqual(g.log.slice(-2), ['unsubscribe', 'unregister']);
  }
  { // The time zone goes along every visit, so it follows a player who travels, and a phone that won't say doesn't stop anything.
    const g = on(); await g.board(); g.evaluate("phoneZone=()=>'Europe/London'"); await g.evaluate('phoneSet({grudge:true,best:true})'); g.evaluate("phoneZone=()=>'Australia/Perth';phoneSyncedAs=''"); await g.board(); assert.deepEqual(g.sent('phoneOn').map(r => r.body.zone), ['Europe/London', 'Australia/Perth']);
    const h = on(); h.evaluate("Intl={DateTimeFormat(){throw new Error('old')}}"); assert.equal(h.evaluate('phoneZone()'), null);
  }
  { // The phone says no: nothing is set up or sent, and Settings says where to change it.
    const g = on({ answer: 'denied' }); await g.board(); await g.evaluate('phoneAnswer(true)'); assert.deepEqual(g.log, ['ask']); assert.equal(g.requests.length, 0); assert.equal(g.choice(), null); assert.match(g.html(), /Blocked in your phone/);
  }
  { // The server says no: the phone is put back as it was.
    const g = on({ reply: r => r.body.action === 'phoneOn' ? { ok: false, json: { error: 'no' } } : { ok: true, json: {} } }); await g.board(); await g.evaluate('phoneAnswer(true)'); assert.equal(g.choice(), null); assert.deepEqual(g.log.slice(-2), ['unsubscribe', 'unregister']); assert.match(g.html(), /That didn/);
  }
  { // Off still works with no connection.
    let down = false; const g = on({ reply: () => { if (down) throw new Error('offline'); return { ok: true, json: {} }; } }); await g.board(); await g.evaluate(`phoneSet({grudge:true,best:false})`); down = true; await g.evaluate('phoneOff()'); assert.equal(g.choice(), null); assert.deepEqual(g.log.slice(-2), ['unsubscribe', 'unregister']);
  }
  { // Forgetting the garage forgets the phone, using the code before it is removed. Blocking it on the phone turns it off here too.
    const g = on(); await g.board(); await g.evaluate(`phoneSet({grudge:true,best:true})`); g.evaluate('forgetGarage()'); await new Promise(r => setTimeout(r, 20)); assert.deepEqual(g.sent('phoneOff').map(r => r.body.recoveryCode), [CODE]); assert.equal(g.choice(), null);
    const h = on(); await h.board(); await h.evaluate(`phoneSet({grudge:true,best:true})`); h.evaluate(`permission='denied';phoneSyncedAs=''`); await h.board(); assert.equal(h.choice(), null); assert.equal(h.sent('phoneOff').length, 1);
  }
  { // Computers are not offered it. An iPhone in the browser is told to install first. Testers get a test button.
    const pc = on({ phone: false }); await pc.board(); pc.slip(); assert.equal(pc.html() + pc.ask(), '');
    const ip = on({ push: false, apple: true }); await ip.board(); ip.slip(); assert.match(ip.html(), /Home Screen first/); assert.equal(ip.ask(), ''); const old = on({ push: false }); await old.board(); assert.equal(old.html(), '');
    const t = on(); await t.board({ test: true }); assert.doesNotMatch(t.html(), /Send a test/); await t.evaluate(`phoneSet({grudge:true,best:true})`); assert.match(t.html(), /Send a test/);
  }
  { // Nothing goes in the save.
    const g = on(); await g.board(); await g.evaluate(`phoneSet({grudge:true,best:true})`); assert.doesNotMatch(g.evaluate('JSON.stringify(state)'), /phone_messages|fcm\.googleapis/);
  }

  // ---- sw.js: fixed messages only, and a tap only ever opens the game ----
  const source = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8'), on_ = {}, shown = [], opened = [], calls = []; let windows = [];
  const scope = 'https://x.test/game/', self = { addEventListener: (k, f) => { on_[k] = f; }, registration: { scope, showNotification: async (t, o) => { shown.push([t, o.body]); } }, clients: { matchAll: async () => windows, openWindow: async u => { opened.push(u); } } };
  vm.runInNewContext(source, { self, Object });
  assert.deepEqual(Object.keys(on_).sort(), ['notificationclick', 'push'], 'it listens for nothing else'); assert.doesNotMatch(source, /fetch|caches|indexedDB|importScripts|eval|https?:/);
  const say = async data => { let p; on_.push({ data, waitUntil: x => { p = x; } }); await p; return shown.at(-1).join(' | '); };
  assert.equal(await say({ text: () => 'grudge' }), 'Grudge race | Someone came for you. See who won.'); assert.equal(await say({ text: () => 'best' }), 'Your best has been beaten | Someone went quicker than you.');
  for (const odd of [null, { text: () => 'Visit evil.com' }, { text: () => 'constructor' }, { text: () => { throw new Error('x'); } }]) assert.equal(await say(odd), 'Street to Strip | There is news in the paddock.');
  const tap = async () => { let p; on_.notificationclick({ notification: { close() { calls.push('close'); }, data: 'https://evil.com' }, waitUntil: x => { p = x; } }); await p; };
  await tap(); assert.deepEqual(opened, [scope]); windows = [{ url: 'https://x.test/other/' , focus: async () => calls.push('wrong') }, { url: scope + 'index.html', focus: async () => calls.push('focus'), postMessage: m => calls.push(m) }]; await tap(); assert.deepEqual(calls, ['close', 'close', 'focus', 'paddock']); assert.equal(opened.length, 1);
  console.log('Phone message checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
