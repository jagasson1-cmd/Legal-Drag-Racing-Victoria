'use strict';
// Paddock stories: what is said, what is kept back from players who haven't been invited, one message a visit, and what gets reported.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { makeGameContext, FIXED_NOW } = require('./helpers/game-context');
const CODE = 'QMB-0123ABCD-' + 'A'.repeat(32), KEY = /QMB_RECOVERY_STORAGE='([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'))[1];
const make = ({ online = true, reply = () => ({ ok: true, json: { told: true } }) } = {}) => { const g = makeGameContext({ seed: 1, storage: online ? { [KEY]: CODE } : {}, fetchReply: reply }); g.evaluate(`render=()=>{};state=freshState();state.screen='home';socialData=${online ? '{}' : 'null'}`); return { ...g, told: () => g.requests.filter(r => r.body && r.body.action === 'story').map(r => r.body.code), box: () => JSON.parse(g.evaluate('JSON.stringify(storyOutbox().map(x=>x.code))')) }; };
const at = h => new Date(FIXED_NOW - h * 3600000).toISOString(), row = (id, driver, code, more = {}) => ({ id, driver, driver_id: 'd' + id, code, car_id: 'r34gtr', at: at(1), ...more });
const wait = () => new Promise(r => setTimeout(r, 15));

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, '../supabase/migrations/20261226110500_qmb_stories.sql'), 'utf8'), server = fs.readFileSync(path.join(__dirname, '../supabase/functions/qmb-paddock/index.ts'), 'utf8');
  const all = [...[9, 10, 11, 12, 13].map(n => 'pass_' + n), 'grudge_3', 'willowbank_win', 'yangs_invite', ...[250, 275, 300, 350].map(n => 'yangs_' + n), 'avalon_invite', 'avalon_3', 'avalon_4', 'avalon_5'];
  { // Every code has words, a place in the order and the database's blessing; the legends match the special cars.
    const g = make(), legends = JSON.parse(g.evaluate('JSON.stringify(SPECIAL_CARS.filter(s=>s.legend).map(s=>"legend_"+s.id))')), db = new RegExp(/code ~ '(.+)'\)/.exec(sql)[1]), told = new RegExp(/const told = \/(.+)\/;/.exec(server)[1]);
    for (const c of [...all, ...legends]) { assert.ok(g.evaluate(`storyText('${c}')`), c); assert.ok(g.evaluate(`storyRank({code:'${c}'})`) >= 0, c); assert.match(c, db); assert.equal(told.test(c), !/^(pass|grudge|willowbank)/.test(c), c); }
    for (const c of ['pass_8', 'pass_14', 'yangs_260', 'avalon_2', 'legend_corolla', 'legend_datsun1600', 'nope', '', 'constructor']) assert.equal(g.evaluate(`storyText('${c}')`), '', c);
    assert.equal(g.evaluate(`storyText('legend_xyfalcongt')`), 'beat a Ford XY Falcon GT-HO.');
  }
  { // Secret places are never named to someone who hasn't been invited, anywhere it can show. Each place is its own secret.
    const g = make(), stories = all.map((c, i) => row(i + 1, 'Sam', c)), secret = /You Yangs|Avalon|Fox|proving|runway|Geelong/i;
    const seen = () => { g.evaluate(`storyPopped=false;localStorage.removeItem(STORY_READ)`); return stories.map(s => { g.evaluate(`storyTake(${JSON.stringify({ stories: [s] })})`); return g.evaluate('paddockNewsHtml()') + g.evaluate('JSON.stringify(paddockMessage())'); }).join('\n'); };
    assert.doesNotMatch(seen(), secret); assert.match(seen(), /did 275 somewhere\. Nobody’s saying where\./); assert.match(seen(), /got a letter\. Won’t say who from\./); assert.match(seen(), /came home with a grin and dust on the car\./);
    g.evaluate('youYangsState().invited=true'); assert.match(seen(), /just pulled 275 at the You Yangs\./); assert.doesNotMatch(seen(), /Avalon/);
    g.evaluate('state.specialEventPrestige.avalon={version:1,qualifiedDay:1,invites:0,visits:0,nextInviteDay:9}'); assert.doesNotMatch(seen(), /Avalon/, 'qualifying is not being invited');
    g.evaluate('state.specialEventPrestige.avalon.invites=1'); assert.match(seen(), /beat 3 of 5 at Avalon\./); assert.match(seen(), /beat all five at Avalon\./);
  }
  { // One message a visit, for the best of them. The rest count as heard, and stay in the news.
    const g = make(), board = { stories: [row(5, 'Ann', 'pass_13'), row(4, '<b>Bo', 'yangs_300'), row(3, 'Cy', 'grudge_3')], news: [], drivers: [] }; g.evaluate(`storyTake(${JSON.stringify(board)})`);
    let m = JSON.parse(g.evaluate('JSON.stringify(paddockMessage())')); assert.equal(m.title, 'Word in the paddock'); assert.match(m.message, /^<b>Bo did 300 somewhere/); assert.doesNotMatch(g.evaluate('paddockNewsHtml()'), /<b>Bo/);
    const html = g.evaluate('paddockNewsHtml()'); assert.equal((html.match(/<li>/g) || []).length, 2); assert.match(html, /Ann<\/b> just ran their first 13\./);
    g.evaluate('paddockMarkRead(paddockMessage())'); assert.equal(g.evaluate('paddockMessage()'), null); board.stories.unshift(row(6, 'Di', 'avalon_5')); g.evaluate(`storyTake(${JSON.stringify(board)})`); assert.equal(g.evaluate('paddockMessage()'), null, 'not twice in one visit');
    g.evaluate('storyPopped=false'); assert.match(JSON.parse(g.evaluate('JSON.stringify(paddockMessage())')).message, /^Di /); g.evaluate('paddockOpenNews(paddockMessage());storyPopped=false'); assert.equal(g.evaluate('paddockMessage()'), null); assert.equal(g.evaluate('state.screen'), 'home');
    // Being beaten yourself still comes first.
    g.evaluate(`storyPopped=false;localStorage.removeItem(STORY_READ);paddockNews=[{driver:'Ed',elapsed_time:11,ran_at:'${at(1)}',beat_you:true}]`); assert.equal(JSON.parse(g.evaluate('JSON.stringify(paddockMessage())')).title, 'Your best has been beaten');
  }
  { // The run behind a story isn't listed as well, and rubbish from the server is ignored.
    const g = make(), run = (id, et) => ({ driver_id: id, driver: 'Sam', car_name: 'Civic', elapsed_time: et, ran_at: at(1) }); g.evaluate(`storyTake(${JSON.stringify({ stories: [row(1, 'Sam', 'pass_12')] })});paddockNews=${JSON.stringify([run('d1', 12.8), run('d9', 14)])}`); const html = g.evaluate('paddockNewsHtml()'); assert.doesNotMatch(html, /12\.80/); assert.match(html, /14\.00/);
    for (const bad of ['null', '{}', '{stories:7}', '{stories:[null,{},{id:1,code:7,driver:"x",at:"y"},{id:"x",code:"pass_9",driver:"x",at:"y"}]}']) { g.evaluate(`storyTake(${bad})`); assert.equal(g.evaluate('paddockStories.length'), 0, bad); }
  }
  { // What gets reported: only a new mark, only the highest, and nothing from before.
    const g = make(); const speed = (was, now) => { g.evaluate(`localStorage.removeItem(STORY_OUTBOX);storySending=true;storySpeed(${was},${now},{id:'r34gtr'})`); return g.box(); };
    assert.deepEqual([speed('null', 249.9), speed('null', 251), speed(251, 274), speed(251, 301), speed(301, 290), speed('undefined', 400)], [[], ['yangs_250'], [], ['yangs_300'], [], ['yangs_350']]);
    const h = make(); h.evaluate(`state.respect=130;checkYouYangsInvitation();checkYouYangsInvitation()`); await wait(); assert.deepEqual(h.told(), ['yangs_invite']); assert.deepEqual(h.box(), []);
    const old = make(); old.evaluate(`state.respect=130;youYangsState().invited=true;checkYouYangsInvitation()`); await wait(); assert.deepEqual(old.told(), []);
  }
  { // Avalon: three or more in a finished visit, and only when it beats the last best.
    const visit = async (most, wins) => { const g = make(); g.evaluate(`openSheet=()=>{};state.car=makeOwned(carById('r34gtr'),'manual','Manual');state.owned=[state.car];state.specialEventPrestige.avalon={version:1,qualifiedDay:1,invites:1,invite:null,nextInviteDay:99,nightsAtLast:0,visits:1,completed:1,mostWins:${most},best:null,carRecords:{},session:{carUid:state.car.uid,carId:'r34gtr',car:'x',day:1,runsLeft:0,field:avDrawField(),results:Array.from({length:4},(_,i)=>({time:i<${wins}?30:40,speed:200,rival:'x',rivalTime:35}))}};yyRun={car:state.car,finish:{time:40,speed:200},rivalId:'av_xj220',rivalTime:35,milestones:{},distanceSpeeds:{}};avFinishRun()`); await wait(); return g.told(); };
    assert.deepEqual([await visit(0, 2), await visit(0, 3), await visit(3, 3), await visit(3, 4)], [[], ['avalon_3'], [], ['avalon_4']]);
  }
  { // Kept until it gets through; nothing at all without an online garage.
    let down = true; const g = make({ reply: () => { if (down) throw new Error('offline'); return { ok: true, json: { told: true } }; } }); g.evaluate(`storyTell('yangs_250','r34gtr');storyTell('yangs_250','r34gtr')`); await wait(); assert.deepEqual(g.box(), ['yangs_250']); down = false; await g.evaluate('storySend()'); assert.deepEqual(g.box(), []);
    const off = make({ online: false }); off.evaluate(`storyTell('yangs_250','r34gtr')`); assert.deepEqual(off.box(), []); assert.equal(off.requests.length, 0);
    const s = make(); s.evaluate(`storyTell('yangs_250','r34gtr');storyTake(${JSON.stringify({ stories: [row(1, 'Zed', 'pass_9')] })})`); assert.doesNotMatch(s.evaluate('JSON.stringify(state)'), /Zed|yangs_250/, 'not in the save');
  }
  console.log('Paddock story checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
