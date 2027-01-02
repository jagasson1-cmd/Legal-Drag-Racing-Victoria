'use strict';
// Phone messages, server side: the encryption against RFC 8291's own example, where a message may go, and the real qmb-paddock function
// run with a stand-in database. Nothing here touches the network or production.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), { stripTypeScriptTypes } = require('node:module');
const dir = path.join(__dirname, '../supabase/functions/qmb-paddock');
const { subtle } = globalThis.crypto, un = s => new Uint8Array(Buffer.from(s, 'base64url')), b64 = b => Buffer.from(b).toString('base64url');
const PHONE = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };

(async () => {
  const push = await import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(path.join(dir, 'webpush.js'))).toString('base64'));

  // RFC 8291, section 5.
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', raw = un(pub), jwk = { kty: 'EC', crv: 'P-256', x: b64(raw.slice(1, 33)), y: b64(raw.slice(33)) }, ecdh = { name: 'ECDH', namedCurve: 'P-256' };
  const pair = { publicKey: await subtle.importKey('jwk', jwk, ecdh, true, []), privateKey: await subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, ecdh, true, ['deriveBits']) };
  assert.equal(b64(await push.encrypt('When I grow up, I want to be a watermelon', PHONE.p256dh, PHONE.auth, { pair, salt: un('DGv6ra1nlYgDCS1FRnbzlw') })),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  assert.notEqual(b64(await push.encrypt('grudge', PHONE.p256dh, PHONE.auth)), b64(await push.encrypt('grudge', PHONE.p256dh, PHONE.auth)), 'never the same twice');

  // The signature checks out against the half the phone holds, and that half is not the secret.
  const key = await push.makeKey(), shown = push.publicKey(key), secret = JSON.parse(key).d;
  assert.match(shown, /^[\w-]{87}$/); assert.ok(!shown.includes(secret));
  const header = await push.authorization(new URL('https://web.push.apple.com/abc'), key, 'https://example.test/', 1000000), [, token, k] = /^vapid t=(.+), k=(.+)$/.exec(header), [h, c, sig] = token.split('.');
  assert.equal(k, shown); assert.deepEqual(JSON.parse(Buffer.from(c, 'base64url')), { aud: 'https://web.push.apple.com', exp: 4600, sub: 'https://example.test/' });
  assert.ok(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await subtle.importKey('raw', un(shown), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), un(sig), Buffer.from(h + '.' + c)));

  // Only the browser makers' delivery services.
  const good = ['https://fcm.googleapis.com/fcm/send/abc:def', 'https://web.push.apple.com/QOx', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x'];
  const bad = ['http://fcm.googleapis.com/x', 'https://evil.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://evil.com/fcm.googleapis.com', 'https://me@fcm.googleapis.com/x', 'https://fcm.googleapis.com@evil.com/x', 'https://fcm.googleapis.com:8443/x', 'https://evilpush.apple.com/x', 'https://169.254.169.254/latest', 'https://localhost/x', 'https://notify.windows.com/x', 'file:///etc/passwd', '', null, 7, {}, 'https://fcm.googleapis.com/' + 'x'.repeat(900)];
  for (const u of good) assert.ok(push.allowedEndpoint(u), u);
  for (const u of bad) assert.equal(push.allowedEndpoint(u), null, String(u).slice(0, 60));
  let asked = 0; assert.equal(await push.send({ endpoint: 'https://evil.com/x', ...PHONE }, 'grudge', key, 'https://example.test/', async () => { asked++; }), 'gone'); assert.equal(asked, 0, 'a bad address is never contacted');
  const answers = {}; for (const status of [201, 410, 404, 302, 500]) answers[status] = await push.send({ endpoint: good[0], ...PHONE }, 'grudge', key, 'https://example.test/', async (u, init) => { assert.equal(init.redirect, 'manual'); return { status, body: null }; });
  assert.deepEqual(answers, { 201: 'sent', 410: 'gone', 404: 'gone', 302: 'failed', 500: 'failed' });

  // ---- The function itself ----
  const ME = '00000000-0000-4000-8000-000000000001', RIVAL = '00000000-0000-4000-8000-000000000002', G = '00000000-0000-4000-8000-00000000000a', code = 'QMB-0123ABCD-' + 'A'.repeat(32);
  const boot = async ({ mode = 'on', open = true, fail = {}, status = 201, stories = [], clash = false, due = [] } = {}) => {
    const log = [], posts = [], waits = []; let handler, stored = null;
    const rpc = async (name, args) => { log.push([name, args]); if (fail[name]) return { data: null, error: new Error(name) };
      if (name === 'qmb_push_allowed') return { data: mode, error: null }; if (name === 'qmb_push_key') { if (!stored && args) stored = args.p_new; return { data: stored, error: null }; }
      if (name === 'qmb_push_due') return { data: due, error: null };
      if (name === 'qmb_paddock_stories') return { data: stories, error: null };
      if (name === 'qmb_push_claim') return { data: mode ? [{ endpoint: good[0], ...PHONE }] : [], error: null }; if (name === 'qmb_push_beaten') return { data: [RIVAL], error: null };
      return { data: name === 'qmb_push_on' ? !!mode : { news: [], drivers: [] }, error: null }; };
    const from = table => { const q = { op: 'select' }, done = () => { log.push([table, q]); if (table === 'qmb_accounts') return { data: { id: ME }, error: null }; if (q.op === 'insert') return { data: { id: 9 }, error: clash ? { code: '23505' } : null }; return { data: q.op === 'update' && open ? [{ rival_id: RIVAL }] : [], error: null }; };
      const chain = new Proxy({}, { get: (_, p) => p === 'then' ? (a, b) => Promise.resolve(done()).then(a, b) : (...a) => { if (['insert', 'update', 'delete'].includes(p)) { q.op = p; q.values = a[0]; } else if (p === 'eq') (q.where ||= {})[a[0]] = a[1]; return chain; } }); return chain; };
    const code = stripTypeScriptTypes(fs.readFileSync(path.join(dir, 'index.ts'), 'utf8')).replace(/^import .*$/gm, '');
    const quiet = { ...console, error: () => {} }, post = async (url, init) => { posts.push({ url, init }); return { status, body: null }; };
    const mine = { ...push, send: (d, m, k, s) => push.send(d, m, k, s, post) };
    new Function('createClient', 'Deno', 'EdgeRuntime', 'console', 'allowedEndpoint', 'makeKey', 'publicKey', 'send', 'globalThis', code)(() => ({ rpc, from }), { env: { get: () => 'x' }, serve: f => { handler = f; } }, null, quiet, push.allowedEndpoint, push.makeKey, push.publicKey, mine.send, { EdgeRuntime: { waitUntil: p => waits.push(p) } });
    const call = async body => { const r = await handler(new Request('https://x.test', { method: 'POST', body: JSON.stringify({ recoveryCode: code_, ...body }) })), out = { status: r.status, body: await r.json() }; await Promise.all(waits.splice(0)); return out; };
    return { call, log, posts, key: () => stored, did: n => log.filter(x => x[0] === n) };
  };
  const code_ = code, device = { endpoint: good[0], keys: { p256dh: PHONE.p256dh, auth: PHONE.auth } };

  { // Off: the board looks exactly as it did, no key is made and nothing can be switched on.
    const s = await boot({ mode: null }), r = await s.call({ action: 'board' }); assert.deepEqual(r.body, { news: [], drivers: [] }); assert.equal(s.key(), null);
    assert.equal((await s.call({ action: 'phoneOn', device, grudge: true })).status, 403); assert.deepEqual((await s.call({ action: 'phoneTest' })).body, { sent: 0 }); assert.equal(s.posts.length, 0);
  }
  { // On: the phone gets its half of the key and never the secret.
    const s = await boot(), r = await s.call({ action: 'board' }), secret = JSON.parse(s.key()).d; assert.deepEqual(r.body.phone, { key: push.publicKey(s.key()), test: false }); assert.ok(!JSON.stringify(r.body).includes(secret));
    assert.equal((await (await boot({ mode: 'test' })).call({ action: 'board' })).body.phone.test, true);
  }
  // Trouble with messages never spoils the board, a race or a grudge.
  assert.deepEqual((await (await boot({ fail: { qmb_push_key: 1 } })).call({ action: 'board' })).body, { news: [], drivers: [] });
  for (const fail of [{ qmb_push_claim: 1 }, { qmb_push_beaten: 1 }, { qmb_push_key: 1 }]) { const s = await boot({ fail }); assert.equal((await s.call({ action: 'recordRace', race: { et: 12, trap: 180, power: 300 } })).status, 201); assert.deepEqual((await s.call({ action: 'grudgeResult', id: G, result: 'won', rivalEt: 13 })).body, { settled: true }); assert.equal(s.posts.length, fail.qmb_push_beaten ? 1 : 0); }
  { // A settled grudge tells the rival once. Reporting it again tells nobody.
    const s = await boot(); await s.call({ action: 'grudgeResult', id: G, result: 'won', rivalEt: 13 }); assert.deepEqual(s.did('qmb_push_claim').map(x => x[1]), [{ p_account: RIVAL, p_kind: 'grudge' }]); assert.equal(s.posts.length, 1); assert.equal(s.posts[0].url, good[0]);
    const again = await boot({ open: false }); await again.call({ action: 'grudgeResult', id: G, result: 'won', rivalEt: 13 }); assert.equal(again.posts.length, 0);
    const race = await boot(); await race.call({ action: 'recordRace', race: { et: 12, trap: 180, power: 300 } }); assert.deepEqual(race.did('qmb_push_claim').map(x => x[1].p_kind), ['best']);
  }
  { // A phone that has turned messages off is forgotten; one that is only having trouble is not.
    const s = await boot({ status: 410 }); await s.call({ action: 'grudgeResult', id: G, result: 'won', rivalEt: 13 }); assert.deepEqual(s.did('qmb_push_devices').map(x => [x[1].op, x[1].where]), [['delete', { endpoint: good[0] }]]);
    const t = await boot({ status: 503 }); await t.call({ action: 'grudgeResult', id: G, result: 'won', rivalEt: 13 }); assert.equal(t.did('qmb_push_devices').length, 0);
  }
  { // Morning: what was kept overnight goes through the same checks, nobody's code is needed, and the caller learns nothing.
    const s = await boot({ due: [{ account_id: RIVAL, kind: 'grudge' }, { account_id: ME, kind: 'best' }] }), r = await s.call({ action: 'morning', recoveryCode: null, account_id: ME, kind: 'test' }); assert.deepEqual(r, { status: 200, body: { ok: true } });
    assert.deepEqual(s.did('qmb_push_claim').map(x => x[1]), [{ p_account: RIVAL, p_kind: 'grudge' }, { p_account: ME, p_kind: 'best' }]); assert.equal(s.posts.length, 2); assert.equal(s.did('qmb_accounts').length, 0);
    const none = await boot(); assert.deepEqual((await none.call({ action: 'morning' })).body, { ok: true }); assert.equal(none.posts.length, 0);
    const broken = await boot({ fail: { qmb_push_due: 1 } }); assert.equal((await broken.call({ action: 'morning' })).status, 200); assert.equal(broken.posts.length, 0);
    // Opening the game drops the caller's own waiting message.
    await s.call({ action: 'board' }); assert.deepEqual(s.did('qmb_push_held').map(x => [x[1].op, x[1].where]), [['delete', { account_id: ME }]]);
  }
  { // Signing up is checked; signing off only ever touches the caller's own phone.
    const s = await boot(); assert.deepEqual((await s.call({ action: 'phoneOn', device, grudge: true, best: 'yes', zone: 'Europe/London' })).body, { on: true }); assert.deepEqual(s.did('qmb_push_on')[0][1], { p_account: ME, p_endpoint: good[0], p_p256dh: PHONE.p256dh, p_auth: PHONE.auth, p_grudge: true, p_best: false, p_zone: 'Europe/London' });
    for (const wrong of [{ device }, { grudge: true }, { grudge: true, device: { ...device, endpoint: 'https://evil.com/x' } }, { grudge: true, device: { endpoint: good[0], keys: { p256dh: 'x', auth: PHONE.auth } } }, { grudge: true, device: { endpoint: good[0] } }]) assert.equal((await s.call({ action: 'phoneOn', ...wrong })).status, 400);
    assert.equal(s.did('qmb_push_on').length, 1); await s.call({ action: 'phoneOff', endpoint: good[1] }); assert.deepEqual(s.did('qmb_push_devices')[0][1].where, { account_id: ME, endpoint: good[1] });
  }
  { // So are the mini game boards.
    const s = await boot(); assert.equal((await s.call({ action: 'boards' })).status, 200); assert.deepEqual(s.did('qmb_paddock_boards')[0][1], { p_account: ME }); assert.equal((await (await boot({ fail: { qmb_paddock_boards: 1 } })).call({ action: 'boards' })).status, 500);
  }
  { // The Car Club ladder is the caller's own view, and an error says so rather than showing an empty ladder.
    const s = await boot(); assert.equal((await s.call({ action: 'ladder' })).status, 200); assert.deepEqual(s.did('qmb_paddock_ladder')[0][1], { p_account: ME }); assert.equal((await (await boot({ fail: { qmb_paddock_ladder: 1 } })).call({ action: 'ladder' })).status, 500);
  }
  { // Paddock stories: only codes the game is allowed to report, once each, and never in the way of the board.
    const s = await boot({ mode: null, stories: [{ id: 1 }] }); assert.deepEqual((await s.call({ action: 'board' })).body.stories, [{ id: 1 }]);
    assert.deepEqual((await (await boot({ mode: null, fail: { qmb_paddock_stories: 1 } })).call({ action: 'board' })).body, { news: [], drivers: [] });
    assert.deepEqual((await s.call({ action: 'story', code: 'yangs_275', carId: 'r34gtr', id: 7, account_id: RIVAL })).body, { told: true }); assert.deepEqual(s.did('qmb_stories')[0][1].values, { account_id: ME, code: 'yangs_275', car_id: 'r34gtr' });
    await s.call({ action: 'story', code: 'avalon_3', carId: '<b>' }); assert.equal(s.did('qmb_stories')[1][1].values.car_id, null);
    for (const code of ['pass_9', 'grudge_3', 'willowbank_win', 'yangs_400', 'avalon_2', 'legend_corolla', 'Hello everyone', 'yangs_275\n', '', null]) assert.equal((await s.call({ action: 'story', code })).status, 400, String(code)); assert.equal(s.did('qmb_stories').length, 2);
    assert.equal((await (await boot({ clash: true })).call({ action: 'story', code: 'yangs_275' })).status, 200, 'telling it twice is fine');
    const r = await boot(); await r.call({ action: 'recordRace', race: { et: 12, trap: 180, power: 300, carId: 'civic' } }); assert.deepEqual(r.did('qmb_story_race')[0][1], { p_account: ME, p_race: 9, p_car: 'civic' });
    for (const [result, n] of [['won', 1], ['lost', 0]]) { const g = await boot(); await g.call({ action: 'grudgeResult', id: G, result, rivalEt: 13 }); assert.equal(g.did('qmb_story_grudge').length, n); }
  }
  console.log('Phone message and story server checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
