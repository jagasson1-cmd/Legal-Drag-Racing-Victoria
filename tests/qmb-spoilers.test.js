'use strict';
// The secret places stay secret: nothing an uninvited player can open, on any screen, names the You Yangs or Avalon. Once invited, each is named again.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { makeGameContext } = require('./helpers/game-context');
const YANGS = /you\s*yangs|proving[\s-]*ground/i, AVALON = /avalon/i, visible = h => String(h).replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*?(?:aria-label|title|alt|placeholder)="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]*>/g, ' ');
const SCREENS = ['home', 'classifieds', 'garage', 'badges', 'event', 'upgrades', 'work', 'social', 'log', 'accounting'];
const make = respect => { const g = makeGameContext({ seed: 6 }); g.evaluate(`state=freshState();state.car=makeOwned(carById('silvia'),'manual','Manual');state.owned=[state.car];state.money=60000;state.respect=${respect};globalThis.sheets=[];openSheet=h=>{sheets.push(h)};refreshListings();checkYouYangsInvitation();avCheckInvitation();kartCheck()`); assert.ok(g.evaluate("!!BADGE_DEFINITIONS.avalon_guest&&!!BADGE_DEFINITIONS.kart_all_tracks")); return g; };
const names = g => JSON.parse(g.evaluate('JSON.stringify(Object.keys(DAILY_CHALLENGES))'));
const everything = g => { const out = {}; for (const s of SCREENS) out[s] = g.evaluate(`typeof ${s}==='function'?${s}():''`); for (const id of names(g)) { g.evaluate(`ensureDailyBriefing();state.dailyBriefing.challengeId='${id}'`); out['daily ' + id] = g.evaluate('dailyBriefingHtml()'); }
  for (const e of JSON.parse(g.evaluate('JSON.stringify(EVENT_CALENDAR.map(e=>e.id))'))) { g.evaluate(`sheets.length=0;openEvent('${e}')`); out['event ' + e] = g.evaluate('sheets.join("")'); }
  g.evaluate('sheets.length=0;resetGame()'); out.reset = g.evaluate('sheets.join("")'); out.messages = g.evaluate('JSON.stringify((state.notifications||[]).map(n=>[n.title,n.message]))'); return out; };

const page = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8'), fixed = visible(page.slice(page.indexOf('<body')).replace(/<style[\s\S]*?<\/style>/g, ' ')); assert.doesNotMatch(fixed, YANGS); assert.doesNotMatch(fixed, AVALON);
for (const respect of [0, 20, 60, 90]) { const g = make(respect), all = everything(g); assert.equal(g.evaluate("storyKnows('yangs')||storyKnows('avalon')"), false); assert.ok(all.home.length > 200 && all.badges.length > 200);
  for (const [where, html] of Object.entries(all)) { assert.doesNotMatch(visible(html), YANGS, `${where} at ${respect} Respect`); assert.doesNotMatch(visible(html), AVALON, `${where} at ${respect} Respect`); } }
{ // Invited to one: that one is named, the other still isn't.
  const g = make(60); g.evaluate("youYangsState().invited=true"); const all = everything(g); assert.match(visible(all['daily race']), YANGS); assert.match(visible(all.badges), /during a You Yangs challenge/); for (const [where, html] of Object.entries(all)) assert.doesNotMatch(visible(html), AVALON, where);
  assert.equal((all.badges.match(/🔒/g) || []).length, 9, 'four at Avalon and five stories'); assert.doesNotMatch(visible(all.badges), /Cleared for Take-off|Put the Cat Out/); g.evaluate('state.specialEventPrestige.avalon={version:1,qualifiedDay:1,invites:1,visits:0,nextInviteDay:9}'); const b = visible(g.evaluate('badges()')); assert.match(b, /Spend a day at Avalon/); assert.equal((b.match(/🔒/g) || []).length, 5);
}
{ // A trophy already won says what it was for.
  const g = make(0); g.evaluate(`state.badges.avalon_guest={gameDay:3}`); assert.match(g.evaluate("badgeCard('avalon_guest')"), /Your name was there/);
}
{ // A secret badge is a padlock and nothing more until it is won: no name, hint, icon or place.
  const g = make(60), all = everything(g), defs = JSON.parse(g.evaluate("JSON.stringify(Object.entries(BADGE_DEFINITIONS).filter(([id,d])=>badgeSecret(id)).map(([id,d])=>[d.name,d.hint,d.description]))")); assert.equal(defs.length, 14); assert.equal((all.badges.match(/🔒/g) || []).length, 14);
  for (const d of defs) for (const words of d) assert.ok(!all.badges.includes(words), words); assert.doesNotMatch(visible(all.badges), /Fox|Barra/);
  g.evaluate("state.badges.barra_swap={gameDay:3}"); const won = g.evaluate('badges()'); assert.match(won, /Hey\.\.\. Hey\.\.\./); assert.equal((won.match(/🔒/g) || []).length, 13);
}
console.log('Spoiler checks passed.');
