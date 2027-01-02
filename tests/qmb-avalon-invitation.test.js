const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const { SAVE_FIXTURES, readInput, loadAndResave } = require('./helpers/golden-cases');

const json = (box, e) => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
const load = (save, on = true, seed = 3) => { const box = makeGameContext({ seed, storage: save ? { qmb_mvp_save: save } : {} }); box.evaluate(`AVALON.enabled=${on};refreshListings();loadGame(false);render()`); return box; };
const READY = "Object.assign(state,{respect:300,money:20000});Object.assign(youYangsState(),{invited:true,visits:2,introJourneyDone:true,tiers:{standingKilometre:'silver',highSpeed:'gold',acceleration:'silver'}});";
const ready = seed => { const box = load(null, true, seed); box.evaluate(READY + 'render()'); return box; };
const av = box => json(box, 'state.specialEventPrestige.avalon||null');
const days = (box, n) => box.evaluate(`advanceGameDays(${n});render()`);
const nights = (box, n) => box.evaluate(`for(let i=0;i<${n};i++)state.badgeHistory.racerEntries.push({id:'night_'+state.day+'_'+i,day:state.day,eventId:'calder_test'})`);
const toInvite = box => { for (let i = 0; i < 20 && !av(box).invite; i++) days(box, 1); return av(box); };

// Switched off: nothing shown, nothing saved, no random draw, even for a player who qualifies.
assert.equal(makeGameContext().evaluate('AVALON.enabled'), true, 'ships switched on');
// A save from before the event, opened with it on. Nothing else in it changes; the first invitation is 5 to 15 days away.
for (const [ready, respect] of [[true, 340], [false, 340], [true, 299]]) {
  const old = load(null, false); old.evaluate(READY); old.evaluate(`state.respect=${respect};${ready ? '' : "youYangsState().tiers.highSpeed='bronze';"}render()`); const save = old.evaluate('JSON.stringify(state)');
  const now = load(save), want = JSON.parse(load(save, false).evaluate('JSON.stringify(state)')), got = JSON.parse(now.evaluate('JSON.stringify(state)')), a = got.specialEventPrestige.avalon; if (ready && respect >= 300) { assert.ok(a.nextInviteDay - got.day >= 5 && a.nextInviteDay - got.day <= 15); assert.equal(a.invite, null); }
  delete got.specialEventPrestige.avalon; assert.deepEqual(got, want, 'the rest of the save is untouched'); assert.equal(!!a, ready && respect >= 300);
  days(now, 15); assert.equal(!!(av(now) && av(now).invite), ready && respect >= 300, 'invited within 15 days, or not at all');
}
{
  const box = load(null, false); box.evaluate(READY); const draws = box.math.calls; box.evaluate('avCheckInvitation()'); assert.equal(box.math.calls, draws);
  box.evaluate('render()'); days(box, 40); assert.equal(av(box), null); assert.doesNotMatch(box.evaluate('event()'), /Avalon/); assert.equal(json(box, "state.notifications.filter(n=>n.event==='avalon').length"), 0);
  box.evaluate("show('avalon')"); assert.equal(box.evaluate('state.screen'), 'event');
}

// 300 Respect and Silver or better in all three You Yangs challenges.
for (const [name, change, ok] of [['299 Respect', 'state.respect=299.9', false], ['no medal in one', "youYangsState().tiers.acceleration='unranked'", false], ['a Bronze', "youYangsState().tiers.standingKilometre='bronze'", false], ['only a time', "youYangsState().tiers.highSpeed='entrant'", false], ['all three', '', true]]) {
  const box = load(null); box.evaluate(READY + change); box.evaluate('render()'); assert.equal(!!av(box), ok, name);
}

// The first invitation: 5 to 15 days on, never on the spot, and a reload can't change the day.
const waits = new Set();
for (let seed = 1; seed <= 40; seed++) { const box = ready(seed), a = av(box), wait = a.nextInviteDay - a.qualifiedDay; waits.add(wait); assert.ok(wait >= 5 && wait <= 15); assert.equal(a.invite, null); assert.deepEqual(av(load(box.evaluate('JSON.stringify(state)'), true, seed + 100)), a); }
assert.ok(waits.size > 6);
{
  const box = ready(1), due = av(box).nextInviteDay; days(box, due - box.evaluate('state.day') - 1); assert.equal(av(box).invite, null); days(box, 1);
  const a = av(box); assert.deepEqual([a.invites, a.invite], [1, { sentDay: due, lastDay: due + 14, seen: false }]);
  const notes = () => json(box, "state.notifications.filter(n=>n.event==='avalon')"); assert.equal(notes().length, 1); box.evaluate('render();render()'); assert.equal(notes().length, 1, 'sent once');
  // The notice opens Avalon, not the You Yangs, and the Calendar has the way back.
  assert.match(box.evaluate('event()'), /You're invited<[\s\S]*You Yangs Proving Ground/); box.evaluate('nav()'); assert.match(box.element('nav').innerHTML, /private invitation waiting/);
  box.evaluate("state.notifications.forEach(n=>{if(n.event!=='avalon')n.dismissed=true});openPendingNotification()");
  assert.equal(box.evaluate('state.screen'), 'avalon'); assert.equal(notes()[0].dismissed, true); assert.equal(box.evaluate('youYangsState().invitationShown'), false);
  assert.doesNotMatch(box.element('nav').innerHTML, /private invitation waiting/, 'no dot while reading it');
  const page = box.element('screen').innerHTML; assert.match(page, /\$5,000/); assert.match(page, new RegExp(`Day ${due + 14}`)); assert.match(box.evaluate('event()'), /14 days left/); box.evaluate('nav()'); assert.doesNotMatch(box.element('nav').innerHTML, /private invitation waiting/);
  // Losing Respect afterwards doesn't take it away.
  box.evaluate('state.respect=120;render()'); assert.ok(av(box).invite);
  // Open to the end of its last day, then gone.
  days(box, 14); assert.ok(av(box).invite); assert.match(box.evaluate('event()'), /Last day/); days(box, 1);
  const m = av(box); assert.equal(m.invite, null); assert.ok(m.nextInviteDay - box.evaluate('state.day') >= 20 && m.nextInviteDay - box.evaluate('state.day') <= 30); assert.doesNotMatch(box.evaluate('event()'), /Avalon/);
  // Skipping days alone never brings the next one; three race nights as well do, and it is a new notice.
  days(box, 200); assert.equal(av(box).invite, null); nights(box, 2); box.evaluate('render()'); assert.equal(av(box).invite, null); nights(box, 1); box.evaluate('render()');
  assert.equal(av(box).invites, 2); assert.deepEqual(notes().map(n => n.id), ['avalon_invite_1', 'avalon_invite_2']); assert.equal(notes()[1].dismissed, false);
  // An unread notice goes when its invitation does.
  days(box, 15); assert.equal(notes()[1].dismissed, true);
}
// A week at the tyre shop can't use up an invitation unseen: the window starts when it is shown.
{ const box = ready(2), due = av(box).nextInviteDay; days(box, due - box.evaluate('state.day') - 1); days(box, 7); const i = av(box).invite; assert.equal(i.lastDay - box.evaluate('state.day'), 14); days(box, 7); assert.ok(av(box).invite); }

// Old saves: loaded and saved again exactly as before while it is off, and only added to once a player qualifies when it is on.
for (const name of SAVE_FIXTURES) {
  assert.doesNotMatch(loadAndResave(readInput(name)).saved, /avalon/i, name);
  const box = load(readInput(name)), before = json(box, 'state'); box.evaluate(READY + 'render()'); const after = json(box, 'state');
  assert.ok(after.specialEventPrestige.avalon, name); assert.deepEqual(Object.fromEntries(Object.keys(before.badges).map(k => [k, after.badges[k]])), before.badges, `${name} badges`); for (const k of ['owned', 'activeCarId', 'saveVersion', 'accounting', 'eventSummaries', 'bestETs']) assert.deepEqual(after[k], before[k], `${name} ${k}`);
  assert.deepEqual(after.specialEventPrestige.youYangs.carRecords, before.specialEventPrestige.youYangs.carRecords, name);
}
// A save with an invitation goes through the online copy, survives the feature being off, and keeps fields it doesn't know.
{
  const box = ready(4); toInvite(box); box.evaluate('state.specialEventPrestige.avalon.later={x:1}'); const save = box.evaluate('JSON.stringify(state)'), a = av(box);
  assert.deepEqual(av(load(save, false)), a); assert.deepEqual(av(load(save)), a);
  box.evaluate('socialData={profile:{displayName:"x"},friends:[],save:{state:clone(state)}};applyCloudCareer()'); assert.deepEqual(av(box), a);
}
// Damaged records are put right rather than breaking the game or losing what is still good.
for (const [bad, check] of [['{}', a => a.invite === null && a.nextInviteDay > 0], ['{version:1,invites:3,invite:{lastDay:null},nextInviteDay:"x",visits:2}', a => a.invites === 3 && a.visits === 2 && a.invite === null && Number.isFinite(a.nextInviteDay)], ['[]', a => a.version === 1 && a.invites === 0], ['"gone"', a => a.version === 1]]) {
  const box = ready(5); box.evaluate(`state.specialEventPrestige.avalon=${bad};render()`); assert.ok(check(av(box)), bad); box.evaluate("show('event')"); assert.equal(box.evaluate('state.screen'), 'event');
}
console.log('Avalon invitation checks passed.');
