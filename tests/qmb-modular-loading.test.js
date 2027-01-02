const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const loadGameSource = require('./helpers/game-source');
const { createSandbox } = require('./helpers/game-context');
const { MANIFEST, currentAssets } = require('./helpers/asset-manifest');

// Modular loading contract (docs/MODULARISATION.md): extracted files are ordinary classic scripts and stylesheets,
// loaded in document order from paths that exist, all tagged with one modular release version whose manifest matches
// their content; each script loads on its own (as separate <script> elements do) and the game boots without errors.
const src = loadGameSource();

// ---------- Tags ----------
assert.doesNotMatch(src.html, /<script[^>]*type=["']module["']/i, 'no ES module scripts (they break file:// and global handlers)');
for (const tag of src.html.match(/<script\b[^>]*>/g)) {
  assert.doesNotMatch(tag, /\b(defer|async)\b/, `${tag}: no defer/async, so scripts run in document order with the inline game script`);
  assert.ok(tag === '<script>' || /^<script src="[^"]+">$/.test(tag), `${tag}: plain classic script tag`);
}
for (const a of [...src.stylesheets, ...src.scripts].filter(x => x.ref)) {
  assert.ok(!/^(https?:)?\/\//.test(a.ref), `${a.ref}: extracted assets are local files`);
  assert.ok(fs.existsSync(path.join(src.root, a.name)), `${a.name}: file exists`);
  assert.ok(a.source.trim().length > 0, `${a.name}: not empty`);
}
// Stylesheets stay in the head, before the body markup, so nothing renders unstyled.
const headEnd = src.html.indexOf('</head>');
for (const a of src.stylesheets.filter(x => x.ref)) assert.ok(src.html.indexOf(a.ref) < headEnd, `${a.name}: linked in <head>`);

// ---------- Release version and manifest ----------
const { versions, files } = currentAssets();
const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
assert.ok(versions.length <= 1 && !versions.includes(null), `one ?v= release version on every extracted asset tag (found: ${versions.join(', ')})`);
assert.equal(versions[0] || null, manifest.version, 'index.html ?v= matches tests/fixtures/asset-version.json');
assert.deepEqual(Object.keys(files).sort(), Object.keys(manifest.files).sort(), 'manifest lists exactly the extracted files');
for (const [name, h] of Object.entries(manifest.files)) assert.equal(files[name], h, `${name} changed: bump the ?v= release version in index.html and run node tests/helpers/asset-manifest.js --write`);

// ---------- Each script on its own, in order, then a full startup ----------
const box = createSandbox({ seed: 3 });
for (const s of src.scripts) {
  // The inline script includes the real startup line, so this also boots the game.
  assert.doesNotThrow(() => vm.runInContext(s.source, box.context, { filename: s.name }), `${s.name} loads on its own`);
}
assert.equal(box.evaluate('state.screen'), 'home', 'startup reached the start screen');
assert.match(box.element('screen').innerHTML, /Start with your first car|Street to Strip|card/, 'start screen rendered');
assert.ok(box.evaluate('CARS.length') > 40 && box.evaluate('EVENT_CALENDAR.length') === 7, 'game data available');

// ---------- Vehicle data runs first and is complete on its own ----------
// js/data/vehicles.js must precede the inline script, and the CARS enrichment (TECH_DATA and stallRpm merged into
// each car) must already have happened when it finishes, before any game code can read a car.
const order = src.scripts.map(s => s.name);
assert.deepEqual(order, ['js/data/vehicles.js', 'js/data/events.js', 'js/data/names.js', 'js/data/car-profiles.js', 'js/data/avalon-cars.js', 'js/data/buyers.js', 'js/data/soundscapes.js', 'js/systems/opponent-generation.js', 'js/systems/car-art.js', 'js/systems/audio.js', 'js/systems/garage-scene.js', 'js/systems/avalon.js', 'js/systems/avalon-scene.js', 'js/systems/yangs-scene.js', 'js/systems/kart-race.js', 'js/systems/karts.js', 'js/systems/nats-kit.js', 'js/systems/nats-burnout.js', 'js/systems/nats-whoa.js', 'js/systems/nats-spud.js', 'js/systems/nats-dyno.js', 'js/systems/nev-notes.js', 'js/systems/nats.js', 'js/systems/strip-view.js', 'js/systems/launch.js', 'js/systems/paddock.js', 'js/systems/grudges.js', 'js/systems/stories.js', 'js/systems/car-club.js', 'js/systems/boards.js', 'js/systems/name-filter.js', 'js/systems/nickname.js', 'js/systems/one-copy.js', 'js/systems/keep-awake.js', 'js/systems/phone-messages.js', 'js/systems/special-cars.js', 'js/systems/rare-finds.js', 'js/systems/repairs.js', 'js/systems/wear.js', 'js/systems/breakdowns.js', 'js/systems/engine-swap.js', 'js/systems/buying.js', 'js/systems/drive-home.js', 'js/systems/rematch.js', 'js/systems/sponsors.js', 'js/systems/window-fit.js', 'inline'], 'script order: vehicles, events, names, car profiles and soundscapes data, then opponent-generation, car art, audio, the garage scene, Avalon, the You Yangs road, the karts, paddock news, grudges, stories, the Car Club, the name filter, nicknames, the one-copy guard, keeping the screen on, phone messages, special cars, rare finds, repairs, wear, big failures, buying and the drive home, then the inline game script');
const dataOnly = createSandbox({ seed: 3 });
vm.runInContext(src.scripts.find(s => s.name === 'js/data/vehicles.js').source, dataOnly.context, { filename: 'js/data/vehicles.js' });
assert.equal(dataOnly.evaluate("CARS.every(c=>typeof c.stallRpm==='number'&&c.stallRpm===(STALL_RPM[c.id]||2200))"), true, 'every car enriched with stallRpm when vehicles.js finishes');
assert.equal(dataOnly.evaluate("CARS.every(c=>Object.keys(TECH_DATA[c.id]||{}).every(k=>c[k]===TECH_DATA[c.id][k]))"), true, 'every car enriched with TECH_DATA when vehicles.js finishes');
assert.equal(dataOnly.evaluate('typeof platformBrand'), 'undefined', 'vehicles.js holds data only; helper functions stay in the inline script');
assert.equal(dataOnly.evaluate('Math.calls'), 0, 'vehicle data draws no random numbers');

// ---------- Event data is static and unchanged in identity and order ----------
// js/data/events.js holds only EVENT_CALENDAR and EVENT_STORIES as plain literals: no functions anywhere inside,
// no random draws, and the same event IDs in the same order as 55b5307.
const eventsOnly = createSandbox({ seed: 3 });
vm.runInContext(src.scripts.find(s => s.name === 'js/data/events.js').source, eventsOnly.context, { filename: 'js/data/events.js' });
assert.equal(eventsOnly.evaluate("(function walk(v){return typeof v!=='function'&&(v===null||typeof v!=='object'||Object.values(v).every(walk))})([EVENT_CALENDAR,EVENT_STORIES])"), true, 'event data contains no functions');
assert.equal(eventsOnly.evaluate("typeof hashSeed+typeof seededPick+typeof eventSeed+typeof freshState"), 'undefined'.repeat(4), 'events.js holds data only; event helpers stay in the inline script');
assert.equal(eventsOnly.evaluate('Math.calls'), 0, 'event data draws no random numbers');
const BASELINE_EVENT_IDS = ['heathcote_legal', 'calder_test', 'mildura_regional', 'state_grudge', 'bend_open', 'sydney_challenge', 'willowbank_shootout'];
assert.deepEqual(JSON.parse(eventsOnly.evaluate('JSON.stringify(EVENT_CALENDAR.map(e=>e.id))')), BASELINE_EVENT_IDS, 'EVENT_CALENDAR IDs and order match the baseline');
assert.deepEqual(JSON.parse(eventsOnly.evaluate('JSON.stringify(Object.keys(EVENT_STORIES))')), BASELINE_EVENT_IDS, 'EVENT_STORIES keys and order match the baseline');

// ---------- Name data is plain, static and global ----------
// js/data/names.js holds only NPC_GIVEN_NAMES, NPC_NICKNAMES and NPC_NICKNAME_SHARE: string arrays and a number, no
// functions, no random draws, and nothing else declared.
const namesSource = src.scripts.find(s => s.name === 'js/data/names.js').source;
assert.deepEqual([...namesSource.matchAll(/^(?:const|let|var|function) (\w+)/gm)].map(m => m[1]), ['NPC_GIVEN_NAMES', 'NPC_NICKNAMES', 'NPC_NICKNAME_SHARE'], 'names.js declares exactly the three name constants');
const namesOnly = createSandbox({ seed: 3 });
vm.runInContext(namesSource, namesOnly.context, { filename: 'js/data/names.js' });
assert.equal(namesOnly.evaluate("NPC_GIVEN_NAMES.every(n=>typeof n==='string')&&NPC_NICKNAMES.every(n=>typeof n==='string')&&typeof NPC_NICKNAME_SHARE==='number'"), true, 'name data is plain strings and a number');
assert.equal(namesOnly.evaluate('Math.calls'), 0, 'name data draws no random numbers');
assert.equal(namesOnly.evaluate('typeof pickDriverName'), 'undefined', 'names.js holds data only; selection lives in opponent-generation.js');

// ---------- Opponent generation defines exactly its thirteen functions and does nothing at load ----------
// js/systems/opponent-generation.js holds only top-level function declarations. Loaded on its own it runs no code
// (no random draws, no reads of CARS, EVENT_CALENDAR or state), and its functions are global, as they were inline.
const OPPONENT_FUNCTIONS = ['eventProfile', 'pickDriverName', 'npcCarClass', 'npcPowerLevel', 'npcSleeper', 'pickFieldCar', 'buildOpponent', 'makeOpponents', 'perfIndex', 'pickRaceSlots', 'visibleClues', 'shuffleIndexes', 'buildNpcPairIndexes'];
const opponentSource = src.scripts.find(s => s.name === 'js/systems/opponent-generation.js').source;
assert.deepEqual([...opponentSource.matchAll(/^function (\w+)\(/gm)].map(m => m[1]), OPPONENT_FUNCTIONS, 'opponent-generation.js declares exactly its thirteen functions, in source order');
assert.ok(opponentSource.split('\n').every(l => l === '' || l.startsWith('//') || l.startsWith('function ') || l.startsWith('  ') || l === '}'), 'opponent-generation.js has no top-level statements besides function declarations');
const opponentsOnly = createSandbox({ seed: 3 });
vm.runInContext(opponentSource, opponentsOnly.context, { filename: 'js/systems/opponent-generation.js' });
assert.equal(opponentsOnly.evaluate('Math.calls'), 0, 'opponent-generation.js draws no random numbers when it loads');
for (const name of OPPONENT_FUNCTIONS) assert.equal(opponentsOnly.evaluate(`typeof Object.getOwnPropertyDescriptor(globalThis,'${name}').value`), 'function', `${name} is a global function`);
assert.equal(opponentsOnly.evaluate("typeof CARS+typeof EVENT_CALENDAR+typeof NPC_GIVEN_NAMES+typeof rand+typeof choice+typeof makeOwned"), 'undefined'.repeat(6), 'opponent-generation.js defines no data or shared helpers of its own');
for (const name of OPPONENT_FUNCTIONS) assert.ok(!src.scripts.find(s => s.name === 'inline').source.includes(`function ${name}(`), `${name} is no longer defined inline`);

// ---------- Audio manager: three globals, safe to load without Web Audio ----------
// js/systems/audio.js declares only QMB_AUDIO_PREFS_KEY, QMB_AUDIO_DEFAULTS and QmbAudio. Loaded on its own with no
// AudioContext it must not throw, must draw no random numbers and must expose the manager.
const audioSource = src.scripts.find(s => s.name === 'js/systems/audio.js').source;
assert.deepEqual([...audioSource.matchAll(/^(?:const|let|var|function|class) (\w+)/gm)].map(m => m[1]), ['QMB_AUDIO_PREFS_KEY', 'QMB_AUDIO_DEFAULTS', 'QmbAudio'], 'audio.js declares exactly its three globals');
const audioOnly = createSandbox({ seed: 3 });
vm.runInContext(audioSource, audioOnly.context, { filename: 'js/systems/audio.js' });
assert.equal(audioOnly.evaluate('typeof QmbAudio.prefs'), 'function', 'QmbAudio is available');
assert.equal(audioOnly.evaluate('Math.calls'), 0, 'audio.js draws no game random numbers when it loads');

// ---------- Audio is optional: the game starts and plays if either audio file fails to load ----------
// Missing or unavailable audio must never prevent the game from starting or being played (approved requirement).
for (const missing of [['js/systems/audio.js'], ['js/data/soundscapes.js'], ['js/systems/audio.js', 'js/data/soundscapes.js'], ['js/systems/garage-scene.js']]) {
  const box = createSandbox({ seed: 3, storage: { qmb_mvp_save: fs.readFileSync(path.join(src.root, 'tests/fixtures/saves/v2-garage.json'), 'utf8') } });
  const label = 'without ' + missing.join(' and ');
  assert.doesNotThrow(() => { for (const s of src.scripts) if (!missing.includes(s.name)) vm.runInContext(s.source, box.context, { filename: s.name }); }, `${label}: the game starts`);
  assert.doesNotThrow(() => box.evaluate(`(()=>{let e=eventById('heathcote_legal');for(let i=0;i<40&&daysUntil(e)!==0;i++)state.day++;travelToEvent('heathcote_legal');finishTravel();confirmArrival('race');
    chooseRoundOpponent(state.lastEvent.raceSlots[0]);const ev=state.lastEvent;ev.queueIndex=ev.lineup.findIndex(x=>x.type==='player');goToMyRace();startLiveRace(currentLineupEntry().opponentIndex);show('garage');playSfx('click')})()`), `${label}: travel, arrival, a race and sounds all work`);
  assert.equal(box.evaluate('state.screen'), 'garage', `${label}: still playable`);
  if (missing.includes('js/systems/audio.js')) assert.equal(box.element('soundMute').textContent, 'Muted', `${label}: the Sound panel shows audio as unavailable (muted)`);
}

// ---------- Garage scene: one global, presentation only, optional ----------
// js/systems/garage-scene.js declares only QmbGarageScene. Loaded on its own it reads no game state, draws no random
// numbers and renders nothing without a document body. If it fails to load, the bay is still unlocked (tested above).
const sceneSource = src.scripts.find(s => s.name === 'js/systems/garage-scene.js').source;
assert.deepEqual([...sceneSource.matchAll(/^(?:const|let|var|function|class) (\w+)/gm)].map(m => m[1]), ['QmbGarageScene'], 'garage-scene.js declares exactly one global');
const sceneOnly = createSandbox({ seed: 3 });
vm.runInContext(sceneSource, sceneOnly.context, { filename: 'js/systems/garage-scene.js' });
assert.equal(sceneOnly.evaluate("QmbGarageScene.show({bays:[2],previous:1,capacity:2})"), false, 'no scene without a document body');
assert.equal(sceneOnly.evaluate('Math.calls'), 0, 'garage-scene.js draws no random numbers');
assert.equal(sceneOnly.evaluate("typeof state+typeof garageCapacityForRespect"), 'undefined'.repeat(2), 'garage-scene.js defines no game state or rules');
{
  const box = createSandbox({ seed: 3, storage: { qmb_mvp_save: fs.readFileSync(path.join(src.root, 'tests/fixtures/saves/v2-garage.json'), 'utf8') } });
  for (const s of src.scripts) if (s.name !== 'js/systems/garage-scene.js') vm.runInContext(s.source, box.context, { filename: s.name });
  box.evaluate("state.respect=80;render()");
  assert.equal(box.evaluate('state.garageCapacity'), 3, 'without the scene file: the bay still unlocks');
  assert.equal(box.evaluate("state.notifications.filter(n=>n.type==='garage'&&!n.dismissed).length"), 1, 'without the scene file: the bay waits for the scene, harmlessly');
}

// ---------- Avalon: its settings and functions, does nothing at load unless ?avalon=try is asked for ----------
const avalonSource = src.scripts.find(s => s.name === 'js/systems/avalon.js').source;
assert.deepEqual([...avalonSource.matchAll(/^(?:const|let|var|function|class) (\w+)/gm)].map(m => m[1]), ['AVALON', 'avMileRun', 'avAdvance', 'avCheckFinish', 'avQualifies', 'avRoll', 'avRaceNights', 'avState', 'avInvite', 'avCloseInvite', 'avMedalTime', 'AVALON_TROPHIES', 'avCheckInvitation', 'avOpenInvitation', 'avCalendarRow', 'AV_NOEL', 'avSession', 'awayNow', 'avTier', 'avNext', 'avTime', 'avSpeed', 'avSave', 'avSays', 'avEntryCar', 'avPickCar', 'avPicked', 'avReadyCars', 'avEnter', 'avPrepare', 'avLaunched', 'avTick', 'avFinishRun', 'avResultHtml', 'avLeave', 'avVisitBest', 'avDrawField', 'avRivalCar', 'avOpponent', 'avRivalRun', 'avRivalTime', 'avMoveRival', 'avRivalSound', 'avGapText', 'avWon', 'avVerdict', 'avRunList', 'avPlaque', 'avCarsButton', 'avOpenCars', 'avalon', 'avTrip', 'avStopTrip', 'avSetOff', 'avDrive', 'avArrive', 'avTurnBack', 'avTravel', 'avDriveHome', 'avGetHome', 'avHome', 'avTrialStart', 'avTrialSetup', 'trialFirst'], 'avalon.js declares exactly these globals');
const avalonOnly = createSandbox({ seed: 3 });
vm.runInContext(avalonSource, avalonOnly.context, { filename: 'js/systems/avalon.js' });
assert.equal(avalonOnly.evaluate('Math.calls'), 0, 'avalon.js draws no random numbers when it loads');
assert.equal(avalonOnly.evaluate('AVALON.enabled&&!AVALON.trial'), true, 'on, and never as a test drive by itself');
const avalonScene = src.scripts.find(s => s.name === 'js/systems/avalon-scene.js').source;
assert.deepEqual([...avalonScene.matchAll(/^(?:const|let|var|function|class) (\w+)/gm)].map(m => m[1]), ['AV_RUNWAY', 'avScene', 'avRoadArt', 'avHero', 'avCamera', 'avDrawTar', 'avMoveView'], 'avalon-scene.js declares exactly these globals');

// ---------- Karts: two files, nothing happens at load, never a test drive by itself ----------
const kartRace = src.scripts.find(s => s.name === 'js/systems/kart-race.js').source, kartGame = src.scripts.find(s => s.name === 'js/systems/karts.js').source;
const topNames = text => [...text.matchAll(/^(?:const|let|var|function|class) (\w+)/gm)].map(m => m[1]);
assert.ok(topNames(kartRace).includes('KartRace') && !/localStorage|\bstate\b\./.test(kartRace), 'the racing never touches the save');
assert.deepEqual(topNames(kartGame), ['KARTS', 'KART_TROPHIES', 'KART_TRACKS', 'kartState', 'kartDay', 'kartCheck', 'kartCalendarRow', 'kartWon', 'kartNewPlaque', 'kartTrip', 'kartRide', 'kartDrive', 'kartArrive', 'kartTurnBack', 'kartOut', 'kartDriveHome', 'kartGetHome', 'kartBack', 'kartRoadArt', 'kartOpen', 'kartSave', 'kartPay', 'kartFinal', 'kartAllTracks', 'kartPlaque'], 'karts.js declares exactly these globals');
const kartsOnly = createSandbox({ seed: 3 });
for (const f of [avalonSource, kartRace, kartGame]) vm.runInContext(f, kartsOnly.context);
assert.equal(kartsOnly.evaluate('Math.calls'), 0, 'the kart files draw no random numbers when they load');
assert.equal(kartsOnly.evaluate('typeof KartRace.open+KartRace.running()+KARTS.enabled+KARTS.trial'), 'functionfalsetruefalse');

// ---------- Down Under Nationals: the kit and the events never touch the save, and nothing happens at load ----------
const natsFiles = ['nats-kit', 'nats-burnout', 'nats-whoa', 'nats-spud', 'nats-dyno', 'nev-notes', 'nats'].map(n => src.scripts.find(s => s.name === `js/systems/${n}.js`).source);
assert.deepEqual(natsFiles.slice(0, 6).map(topNames).map(n => n.filter(x => /^(Nats|Nev)/.test(x))[0]), ['NatsKit', 'NatsBurnout', 'NatsWhoa', 'NatsSpud', 'NatsDyno', 'NevNotes']);
for (const f of natsFiles.slice(0, 6)) assert.doesNotMatch(f, /localStorage|\bstate\./, 'only nats.js touches the save');
const natsOnly = createSandbox({ seed: 3 });
for (const f of [avalonSource, ...natsFiles]) vm.runInContext(f, natsOnly.context);
assert.equal(natsOnly.evaluate('Math.calls'), 0, 'the Nationals files draw no random numbers when they load');
assert.equal(natsOnly.evaluate('NatsKit.running()+String(NATS.enabled)+NATS.trial'), 'falsetruefalse');

// ---------- Fox's showcase: switched on, and nothing happens at load ----------
const sponsorOnly = createSandbox({ seed: 3 });
for (const f of [avalonSource, src.scripts.find(s => s.name === 'js/systems/sponsors.js').source]) vm.runInContext(f, sponsorOnly.context);
assert.equal(sponsorOnly.evaluate('Math.calls+String(SPONSOR.enabled)+SPONSOR.trial'), '0truefalse');

// ---------- Soundscape data is plain data ----------
const scapeSource = src.scripts.find(s => s.name === 'js/data/soundscapes.js').source;
assert.deepEqual([...scapeSource.matchAll(/^(?:const|let|var|function|class) (\w+)/gm)].map(m => m[1]), ['SOUNDSCAPES', 'SOUNDSCAPE_CROWD'], 'soundscapes.js declares exactly its two constants');
const scapesOnly = createSandbox({ seed: 3 });
vm.runInContext(scapeSource, scapesOnly.context, { filename: 'js/data/soundscapes.js' });
assert.equal(scapesOnly.evaluate("(function walk(v){return typeof v!=='function'&&(v===null||typeof v!=='object'||Object.values(v).every(walk))})([SOUNDSCAPES,SOUNDSCAPE_CROWD])"), true, 'soundscape data contains no functions');
assert.equal(scapesOnly.evaluate('Math.calls'), 0, 'soundscape data draws no random numbers');

// ---------- Inline handlers resolve to global functions ----------
const handlers = new Set();
for (const m of (src.html + src.script).matchAll(/\bon(?:click|change|input|submit|keydown|keyup)=(\\?["'])([^"'\\]*)/g))
  for (const f of m[2].matchAll(/(?:^|[;\s(!])([A-Za-z_$][\w$]*)\s*\(/g)) handlers.add(f[1]);
for (const skip of ['if', 'event', 'Number', 'String']) handlers.delete(skip);
assert.ok(handlers.size > 60, 'handlers found');
for (const name of handlers) {
  if (name === 'getElementById') continue;
  assert.equal(box.evaluate(`typeof ${name}`), 'function', `inline handler ${name}() is a global function`);
}
console.log('Quarter Mile Builder modular loading checks passed.');
