# Modularisation notes

Phases 0–3 were done on `refactor/modular-game-foundation`, started from `main` at `55b5307` and merged as `60bb698`. Phase 4 is on `refactor/opponent-generation-module`, started from `main` at `9344cc2`.

Every phase is a structural refactor only: the game must behave and look exactly as it did at the commit the phase started from. It prepares later work on music and audio, a larger Melbourne NPC population, opponent and event-lineup generation, opt-in simulated community racers and event presentation. None of those features belong in this branch.

## Approved decisions

Recorded on 2026-11-01 from the game director's review of the read-only inspection.

1. **CSS is split into four files by contiguous range.** The links appear in exactly the same order as the original style block, so the cascade and source order are unchanged. There is no `garage.css` yet: garage rules are interleaved through the base styles, and moving them would reorder the cascade.
2. **The bootstrap stays in `index.html` for now.** The startup line (`refreshListings();loadGame(false);render();…`), the global listeners and initialisation remain inline. Extracting a bootstrap (`js/app.js`) is a later, dedicated change, once the dependency structure is clearer.
3. **One modular release version.** Every extracted `<link>` and `<script>` tag carries the same `?v=` value, so a player can't get a mix of new HTML and stale cached assets. See "Updating extracted files" below.
4. **Golden expected outputs.** Save, cloud and race behaviour is pinned by deterministic goldens: seeded random numbers, a fixed date, a manual clock, recorded timers that never fire, and stubbed network calls. An intentional change to save shapes or race maths requires a separately reviewed regeneration of only the affected golden.

Also decided during the inspection:

- **Classic scripts, not ES modules.** Extracted files are ordinary `<script src>` tags with no `defer` or `async`, placed where the inline script runs today, so timing is identical. ES modules would break:
  - opening `index.html` from a local file (`file://`), which browsers block for modules;
  - the 144 inline `on*` handlers, which call global functions;
  - the 17 load-time wrappers that reassign functions (`show=function…`), because imported bindings are read-only;
  - the code's sloppy-mode semantics, since modules are always strict;
  - the Node `vm` test harness.
- **Nothing is renamed and there's no namespace yet.** Every function and `const`/`let` stays global under its existing name. Classic scripts share one global scope, and no two files declare the same name.
- **Out of scope for the foundation branch (Phases 0–3):** save loading, cloud synchronisation, core race physics, progression calculations, audio and opponent generation. Opponent generation moved in Phase 4, with the driver-name list unchanged inside `makeOpponents`. Save loading, cloud synchronisation, race physics, progression and audio are still inline.

## Layout

| File | Contains (verbatim from `55b5307` `index.html`) | Loaded |
|---|---|---|
| `css/base.css` | Lines 8–94: `:root` tokens, base layout and components, with garage, market, event, onboarding, daily briefing, badges and the responsive rules interleaved | 1st `<link>` in `<head>` |
| `css/you-yangs.css` | Lines 95–117: You Yangs special event (begins with the original blank separator line) | 2nd `<link>` |
| `css/race-night.css` | Lines 118–261: Race Night live race (from `feature/race-night-visual-prototype`) and player reaction time (from `feature/player-reaction-time`) | 3rd `<link>` |
| `css/event-presentation.css` | Lines 262–400: event travel trip card, venue scenes, spectator timing tower and coasting | 4th `<link>` |
| `css/sound-panel.css` | The Sound panel in the Progress card (added by `feature/music-and-atmosphere`, not moved from `index.html`) | 5th `<link>` |
| `css/garage-scene.css` | The garage expansion scene (added by `feature/garage-expansion-scene`) | 6th `<link>` |
| `css/shed.css` | The Shed: one car at a time in its bay (added by `feature/shed-bay`) | 7th `<link>` |
| `css/avalon.css` | Avalon's runway and opponent list (added by `feature/avalon-opponents`) | 8th `<link>` |
| `css/karts.css` | Take a Sickie: the hire kart racing layer, scoped to `.kart`, and the Shed wall with a third plaque (added by `feature/take-a-sickie`) | 9th `<link>` |
| `css/nats.css` | Down Under Nationals: the calendar row, the gate, the pits and the plaque (added by `feature/down-under-nationals`). The four events style themselves inside a shadow root, from `nats-kit.js` | 10th `<link>` |
| `css/strip-view.css` | The strip view: the track in the top half of a live race, with the names and times laid over the sky (added by `feature/strip-view`) | 11th `<link>`, last |
| `js/data/vehicles.js` | Lines 457–1352: `CARS`, `TECH_DATA`, `STALL_RPM`, the `CARS.forEach(...)` enrichment line, `ISSUES`, `UPGRADE_PATHS`, `DYNO_TUNE`, `TOYOTA_LEXUS_IDS` | 1st classic `<script src>` |
| `js/data/events.js` | Lines 1507–1514 (`EVENT_CALENDAR`), then lines 1808–1881 (`EVENT_STORIES`), each block unchanged and in that order | 2nd classic `<script src>` |
| `js/data/names.js` | `NPC_GIVEN_NAMES` (180 given names), `NPC_NICKNAMES` (12) and `NPC_NICKNAME_SHARE` (0.12): plain data, added by `feature/population-rework` (not moved from `index.html`) | 3rd classic `<script src>` |
| `js/data/car-profiles.js` | `CAR_SHAPES` (six generic side profiles) and `CAR_PROFILES` (car ID to shape and factory colour): plain data, added by `feature/shed-bay`. Presentation only. To give a car a truer profile, change its entry here; no screen reads the shapes directly | After `names.js` |
| `js/data/avalon-cars.js` | `AVALON_CARS` and `AVALON_FIELD`: the rare cars raced at Avalon, kept out of `CARS` so they can never be sold, owned or met elsewhere. Added by `feature/avalon-opponents` | After `car-profiles.js` |
| `js/data/buyers.js` | `BUYER_STORIES`, `BUYER_STORY_SHARE`, `BUYER_NEWS_DAYS` and `REGULARS`: buyers with a story and those who turn up at later events, plain data, added by `feature/buyer-stories`. Story IDs are saved with offers | After `car-profiles.js` |
| `js/data/soundscapes.js` | `SOUNDSCAPES` (procedural ambience profiles: garage, six travel scenes, Heathcote, Calder Park, Mildura, the You Yangs, Avalon and a generic dragway) and `SOUNDSCAPE_CROWD`: plain data, added by `feature/music-and-atmosphere` | 4th classic `<script src>` |
| `js/systems/opponent-generation.js` | From `9344cc2` `index.html`, in source order: `eventProfile` (line 604); `makeOpponents`, `perfIndex` and `pickRaceSlots` (606–617); `visibleClues` (622); `shuffleIndexes` and `buildNpcPairIndexes` (627–628). Plus `pickDriverName`, added by `feature/population-rework`; `makeOpponents` now calls it in place of the old inline name list | 5th classic `<script src>` |
| `js/systems/car-art.js` | `carProfile`, `carArt` and `carThumb`: turn a car ID into its drawing. `carMove` turns the wheels and rides the body of a drawing made with `carArt(id, cls, true)`; it reads the run and never writes to it. Function declarations only. Added by `feature/shed-bay`; `carMove` by `feature/car-motion` | After `opponent-generation.js` |
| `js/systems/audio.js` | `QmbAudio`: audio preferences (`qmb_audio_prefs_v1`) and the audio manager (buses, unlock, soundscapes, ducking, hidden-page handling), plus `QMB_AUDIO_PREFS_KEY` and `QMB_AUDIO_DEFAULTS`. Added by `feature/music-and-atmosphere` | 6th classic `<script src>` |
| `js/systems/garage-scene.js` | `QmbGarageScene`: the skippable full-screen scene shown when the Shed gains a bay. Presentation only: it reads and writes no game state. Added by `feature/garage-expansion-scene` | After `audio.js` |
| `js/systems/avalon.js` | `AVALON` (settings, `enabled` switches the whole event on or off) and the `av…` functions: the invitation and its saved record (`state.specialEventPrestige.avalon`), and the standing mile in fixed time steps on the game's own `yyStep`. The visit (`avEnter` to `avLeave`) drives the You Yangs run screen with `challenge:'avalonMile'`. `?avalon=try` opens a test drive on a copy of the game kept in the browser tab. Added by `feature/standing-mile`, `feature/avalon-invitation` and `feature/avalon-solo`. The drive there and home (`avDrive` to `avHome`, on the shared travel screen; the fee is paid on arrival) and `AVALON_TROPHIES` (joined to `BADGE_DEFINITIONS` only while the event is on) were added by `feature/avalon-journey` | After `garage-scene.js` |
| `js/systems/avalon-scene.js` | Avalon's runway: hangars, fuel bay, lights, piano keys, tarmac and speed blur (`avDrawTar`, added by `feature/avalon-speed`), and the camera that holds both cars; and the road there and back (`avRoadArt`). Presentation only. Added by `feature/avalon-opponents`; the road by `feature/avalon-journey` | After `avalon.js` |
| `js/systems/yangs-scene.js` | `YY_ROAD` and the You Yangs road during a run, drawn on a canvas at the car's own scale so it passes at the car's real speed (`yyMoveView`), plus wind noise from the real speed (`yyWind`, also used at Avalon). Presentation only: it reads the run, and writes only its own `r.motion`. Added by `feature/yangs-speed` | After `avalon-scene.js` |
| `js/systems/kart-race.js` | `KartRace`: the hire kart racing. `open(game)` lays it over the page, `close()` removes it. Tracks, tyres, the other drivers, the picture, controls and heats. It never reads or changes the save. Added by `feature/take-a-sickie` | After `avalon-scene.js` |
| `js/systems/karts.js` | `KARTS` (`enabled` switches it on or off) and the `kart…` functions: the quiet-day calendar row, the drive past work and home (`kartDrive` to `kartBack`, on the shared travel screen, added by `feature/sickie-drive`), the fee and day, records in `state.karting`, the trophy and the plaque. `?sickie=try` opens a test drive on a copy of the game, as for Avalon. Added by `feature/take-a-sickie` | Last, immediately before the inline `<script>` |
| `js/systems/nats-kit.js` | `NatsKit`: what the four Nationals events share. `mount` lays an event over the page in its own shadow root; cars stood up in 3D from `CAR_SHAPES`, the crowd, smoke, dials and sound (through `gameAudio`). Never reads or changes the save. Added by `feature/down-under-nationals` | After `karts.js` |
| `js/systems/nats-burnout.js`, `nats-whoa.js`, `nats-spud.js`, `nats-dyno.js` | `NatsBurnout`, `NatsWhoa`, `NatsSpud`, `NatsDyno`: one event each. The run itself is plain functions with no drawing, so the tests drive it; `open(game)` plays it. They never read or change the save | After `nats-kit.js` |
| `js/systems/nev-notes.js` | `NevNotes`: the slides on the laptop at Nev's Dyno, on mixture, the four gases, timing, pinging and boost. Its gas page draws from `NatsDyno.gas`. Reads and changes nothing in the save | After the four events |
| `js/systems/nats.js` | `NATS` (`enabled` switches it on or off; on since 2027.01.01-71) and the `nats…` functions: the calendar row, scrutineering, the drive, the pits, turning an owned car into each event's numbers (`natsSpec`), what each event does to the car, points, prizes, `state.nats`, the trophies and plaque, and Nev's practice engine. `?nats=try` is a test drive on a copy of the save | After `nev-notes.js` |
| `js/systems/strip-view.js` | `STRIP` (`enabled` switches it on or off, on since 2027.01.01-71; `venues` says which events have a drawn track), `STRIP_TRACKS` (one entry a track), `StripView` (the picture) and the `strip…` functions that read a live race into it. Presentation only: it never writes to the run or the save, and uses its own random numbers. Borrows `NatsKit`. Test drive: `?strip=try` |
| `js/systems/launch.js` | `LAUNCH` (`enabled` switches it on or off; on since 2027.01.01-71) and the `launch…` functions: clutch, wheelspin and bogging for the player's manual cars on the quarter mile, the rev needle off the line, and easing off to catch a spin. Rivals and automatics keep `launchPhysics()`. Nothing is saved. Test drive: `?launch=try` |
| `js/systems/paddock.js` | `PADDOCK` and the `paddock…` functions: the Start Line's news of other online drivers' passes, read from the `qmb-paddock` online function, and sending each race with its event. Falls back to `qmb-api-v2` for races. Nothing is saved |
| `js/systems/grudges.js` | `GRUDGES` and the `grudge…` functions: calling out another online driver, rebuilding their car from the game's own data (`grudgeCar`), bringing them to the next race night, the result, the ready-made lines and the messages. Results wait in `qmb_grudge_outbox` on the device until sent. Table and rules are in `supabase/` |
| `js/systems/stories.js` | The `story…` functions: paddock stories about special things other online drivers have done. The server passes on a code and the wording is here, with places a player has not been invited to never named. Codes wait in `qmb_story_outbox` on the device until sent. Rules are in `supabase/migrations/*_qmb_stories.sql` |
| `js/systems/car-club.js` | The `club…` functions: the Car Club page. One ladder (Quickest, Power, Respect, Grudges, Net worth) from the `ladder` action of `qmb-paddock`, a sheet comparing one driver with the player, and Your garage (sync, recovery code, friends). Net worth is cash plus `estimateCarValue` for each car in the last online save. Replaced the leaderboard tables, rival cards and profile overlay in `index.html` |
| `js/systems/boards.js` | The `board…` functions: the mini game leaderboards (karts, You Yangs, Nationals, Nev's engine of the week). `boardOpen(kind, at)` shows one from inside its own mini game. |
| `js/systems/name-filter.js` | `nameRude` and `nameShown`: a basic check on new nicknames, and on other drivers’ names wherever they are shown |
| `js/systems/nickname.js` | The `nick…` functions: asks drivers still using the default name to pick one, now, in a week or never. The answer is in `qmb_nickname_answer` on the device |
| `js/systems/one-copy.js` | The `copy…` functions: only the copy of the game last looked at saves, here or online. Others stop until opened again, when they reload the newest save. Which copy is playing is in `qmb_copy_playing` on the device |
| `js/systems/keep-awake.js` | The `awake…` functions: keeps the screen on at race nights, the You Yangs, Avalon and the karts. The choice is in `qmb_keep_awake` on the device |
| `js/systems/phone-messages.js` | The `phone…` functions: optional phone messages. Hidden unless the server offers them (`qmb_push_settings.mode`: `off`, `test` or `on`). The choice is in `qmb_phone_messages` on the device, not in the save. `sw.js` holds the wording and is registered only after a Yes; each phone sends its time zone every visit and keeps its own 9 am to 9 pm; one message that comes up overnight waits for the morning (`qmb_push_held`, sent by a database timer, `qmb_push_wake`); sending is in `supabase/functions/qmb-paddock/webpush.js` |
| `js/systems/special-cars.js` | `SPECIAL_CARS` (each car's scene and lines), `SPECIAL_CAR_CHANCE`, and the functions that bring one to a race night, tell its story and give its owner the last word. Cars met are saved in `state.specialEventPrestige.specialCars.met` |
| `js/systems/rare-finds.js` | `RARE_FINDS` (each car's ad and, for some, the ordinary car its seller takes it for), `RARE_ODDS`, and the functions that settle by calendar day when one is for sale. Saved in the optional `state.rareFinds` |
| `js/systems/repairs.js` | `REPAIRS` and `REPAIR_COSTS`: what each fault costs on a given car, fixing it yourself or at the mechanic, and buyers who point at faults. The optional saved fields are listed at the top of the file |
| `js/systems/wear.js` | `WEAR` (what each pass takes from the tyres, clutch, auto fluid and engine) and the functions that turn it into an ordinary fault. Settled by the car's ID; the optional saved fields are listed at the top of the file |
| `js/systems/breakdowns.js` | `BREAKS`, `BREAK_ODDS` and `WRECKERS`: a gearbox, engine or diff letting go after a fault is raced on, the tow home, fixing it, and working off a used part. Settled by the car's ID and race count; the optional saved fields are listed at the top of the file |
| `js/systems/engine-swap.js` | Engine swaps (`ENGINE_SWAPS` and `BUILT_CARS` in `vehicles.js`): the scene where the tuner shows you the engine, starting a swap yourself or with him, and `fitSwap`, which turns the car into its built version |
| `js/systems/buying.js` | `BUYING`: faults an ad leaves out, the inspection report, and offers. Settled by the ad's ID; the optional ad fields are listed at the top of the file |
| `js/systems/drive-home.js` | `HOME_FEELS` (what you notice at the wheel for each fault) and the `home…` functions: the skippable drive home after a race night or in a car just bought, on the shared travel screen. Presentation only; nothing is saved |
| `index.html` | Markup, the rest of the game script and the startup line. This includes `platformBrand` and the upgrade helpers; the shared helpers `rand`, `choice` and `makeOwned`; travel and arrival (`travelToEvent`, `finishTravel`); event story text (`hashSeed`, `seededPick`, `eventSeed`, `eventNarrative`, `weatherForEvent`); round management (`chooseRoundOpponent`, `prepareSpectatorRound` and the queue); race-slot display and race records; and everything that reads vehicle or event data | — |

Each CSS file starts with two added lines:
- `@charset "UTF-8";`, because the styles contain a non-ASCII `·`, so the encoding doesn't depend on the server or on `file://`;
- a comment naming its source lines.

Everything below those two lines is the original text, unchanged. **The link order must stay base, you-yangs, race-night, event-presentation, sound-panel, garage-scene, shed, avalon, karts, nats, strip-view.** The cascade depends on source order, and later files override earlier ones; for example, Race Night and event presentation restyle shared classes such as `.treeBulb` and `.laneFill`.

Each JS file starts with one added comment line naming its source lines; everything below it is the original text. The inline script keeps a one-line pointer comment where each block used to be (`events.js` has two, one for each collection; `opponent-generation.js` has four, one for each run of lines).

`opponent-generation.js` holds only top-level function declarations. Like inline function declarations, they become global functions (`window` properties), so every caller and the tests reach them under the same names. The file runs no code when it loads; the functions read `CARS`, `EVENT_CALENDAR`, `state`, `choice`, `rand`, `makeOwned` and `carById` only when called, which happens after startup (travelling to an event, rendering call-ups, starting a round).

**Script order:** `js/data/vehicles.js`, `js/data/events.js`, `js/data/names.js`, `js/data/car-profiles.js`, `js/data/avalon-cars.js`, `js/data/buyers.js`, `js/data/soundscapes.js`, then `js/systems/opponent-generation.js`, `js/systems/car-art.js`, `js/systems/audio.js`, `js/systems/garage-scene.js`, `js/systems/avalon.js`, `js/systems/avalon-scene.js`, `js/systems/yangs-scene.js`, `js/systems/kart-race.js`, `js/systems/karts.js`, `js/systems/nats-kit.js`, `js/systems/nats-burnout.js`, `js/systems/nats-whoa.js`, `js/systems/nats-spud.js`, `js/systems/nats-dyno.js`, `js/systems/nev-notes.js`, `js/systems/nats.js`, `js/systems/strip-view.js`, `js/systems/launch.js`, `js/systems/paddock.js`, `js/systems/grudges.js`, `js/systems/stories.js`, `js/systems/car-club.js`, `js/systems/boards.js`, `js/systems/name-filter.js`, `js/systems/nickname.js`, `js/systems/one-copy.js`, `js/systems/keep-awake.js`, `js/systems/phone-messages.js`, `js/systems/special-cars.js`, `js/systems/rare-finds.js`, `js/systems/repairs.js`, `js/systems/buying.js`, then the inline game script. Classic scripts share one global scope: `const` declarations in the data files are global lexical bindings, not `window` properties, exactly as they were inline. Nothing in the game reads them through `window`, `globalThis` or a dynamic lookup.

**Missing-file risk.** The data files have no fallback copy in `index.html`, by design: a duplicate would drift. If a data file fails to load (an incomplete deploy, a typo in a path, a blocked request), the browser still runs the inline script, which stops with a `ReferenceError` the first time it reads `CARS` or `EVENT_CALENDAR`, so the game doesn't start. If `js/data/names.js` fails to load, the game still starts, but travelling to an event throws a `ReferenceError` (`NPC_NICKNAME_SHARE is not defined`) when the field is generated. If `js/systems/opponent-generation.js` fails to load, the game still starts, but travelling to an event or showing race call-ups throws a `ReferenceError` (for example, `eventProfile is not defined`). If `js/systems/avalon.js` fails to load, the game doesn't start (`avCheckInvitation is not defined`). Before code was moved out of `index.html`, none of these failures could happen. To guard against it: **Audio is the exception and is deliberately optional:** if `js/systems/audio.js` or `js/data/soundscapes.js` fails to load, the game still starts and plays silently (the inline script reaches audio only through `gameAudio`, a silent stand-in when `QmbAudio` is missing), and `qmb-modular-loading` tests both cases. The garage scene is optional in the same way: if `js/systems/garage-scene.js` fails to load, the inline script uses a stand-in, the bay still unlocks, and only the scene is missing.
- deploy `index.html` and every extracted file together, from one commit;
- keep the shared `?v=` release version, so a cached `index.html` is never paired with a newer or older data file;
- after a deploy, open the live site and check the browser console and network panel for a failed `css/` or `js/` request.

Garage styles have no file of their own yet. They're interleaved through `base.css`, and moving them out would reorder the cascade; that needs its own reviewed change.

## Updating extracted files (release version)

1. Change the extracted CSS or JS file.
2. In `index.html`, change the `?v=` value on **every** extracted `<link>` and `<script>` tag to one new value, such as the next date-based release (`2026.11.01-7`).
3. Run `node tests/helpers/asset-manifest.js --write` to record the version and each file's content hash in `tests/fixtures/asset-version.json`.
4. Run the full test suite.

`tests/qmb-modular-loading.test.js` fails if any extracted file's content no longer matches the manifest, or if the tags carry different versions. So step 2 can't be forgotten silently.

## Golden outputs

| Golden | Covers | Test |
|---|---|---|
| `tests/fixtures/expected/saves.json` | A new game, plus load and re-save of the frozen inputs in `tests/fixtures/saves/`: v1 pre-garage, v2 garage with upgrades and history, Race Night mid-event with reaction data, You Yangs mid-session, You Yangs first journey | `qmb-save-compat` |
| `tests/fixtures/expected/cloud-save.json` | Requests a cloud save makes (captured by a fetch stub, never sent) | `qmb-save-compat` |
| `tests/fixtures/expected/opponent-generation.json` | Driver names produced for fixed rolls; night sizes at every band edge with each event's `fieldMult`, `opponentBoost` and `reqRespect`; complete opponent records for Heathcote, Mildura and The Bend; call-ups with and without a player car, including the 0.88 slower-car boundary; NPC pairing; random-draw counts per stage; travel, arrival, queueing, save and reload | `qmb-opponent-generation` |
| `tests/fixtures/expected/race-baseline.json` | `simulate()` for four cars (player and NPC paths, auto and manual), and `eventProfile`/`makeOpponents`/`pickRaceSlots` for three events, with random-draw counts | `qmb-race-baseline` |
| `tests/fixtures/expected/you-yangs-runs.json` | You Yangs runs for eight car and driver combinations in all three challenges, from launch to the saved result, at uneven frame times | `qmb-run-step` |

**The input saves are frozen historical snapshots and are never regenerated.** They were built from the game at `55b5307`; the v1 save uses the pre-garage shape from before `GARAGE_SAVE_VERSION`.

**To change a golden on purpose:**
1. Make the reviewed rule change.
2. Run `node tests/helpers/regenerate-goldens.js saves|cloud|race|opponents|runs`, naming only the affected golden.
3. Review the diff.
4. Commit the regenerated file separately with the reason.

A golden must never be regenerated to make a refactor pass.

## Verification for every extraction

The shared test loader (`tests/helpers/game-source.js`) reads every file with LF line endings. Git stores LF, but a Windows checkout with `core.autocrlf=true` presents CRLF, which once made a CSS assertion fail on an unchanged game.


- **All test files.** Run `node tests/<file>.test.js`, one file at a time.
- **A rebuild check.** Put the phase's extracted file back inline; the result must reproduce `index.html` at the phase's starting commit byte for byte, apart from the tags and the bumped `?v=`. Putting every extracted file back must reproduce `55b5307`, apart from intentional changes merged since (so far only the splash image's `?v=2`).
- **`git diff --check`.**
- **A browser check in headless Edge**, over both `file://` and a local static server:
  - no startup errors, and every asset loads;
  - the principal screens at desktop and phone widths, compared pixel for pixel with the baseline;
  - old saves load and re-save.

## Phase log

- **Phase 0 (baseline):**
  - shared test loader `tests/helpers/game-source.js`, so tests follow `<link>`/`<script src>` in document order;
  - deterministic sandbox `tests/helpers/game-context.js`;
  - golden cases and their regeneration script;
  - save-compatibility, race-baseline and modular-loading tests;
  - an empty asset manifest.

  No game files changed.
- **Phase 1 (CSS):** the inline `<style>` (lines 8–400) moved into the four files above, with release version `2026.11.01-1`.
  - **Rebuild check:** putting the four files back inline reproduces `55b5307` `index.html` byte for byte (415,310 bytes).
  - **Rule count:** loaded over HTTP, the four stylesheets hold 196 + 39 + 110 + 117 = 462 rules, the same as the original single sheet.
  - **Screenshots:** 19 screens at 1366 and 390 px, loaded both from `file://` and from a local HTTP server, are byte-identical to the baseline (76 of 76).
    - The 19 screens: new-game start, start line, shed, Trading Post buy and sell, Speed Shop, calendar, trophies, Earn Cash, The Books, Race Journal, Car Club, paused travel, arrival, Race Night hub, race start, spectator stage, You Yangs hub and You Yangs journey.
  - **Startup:** no errors; every stylesheet returns 200.
  - **Test change:** `qmb-core`'s CSS assertions now read the loaded stylesheets instead of the HTML file.
- **Phase 2 (vehicle data):** lines 457–1352 moved verbatim into `js/data/vehicles.js`, release version `2026.11.01-2` on every tag.
  - **Execution order:** the only statements that used to run before the block were three string constants (`QMB_API_URL`, `QMB_PUBLISHABLE_KEY`, `QMB_RECOVERY_STORAGE`); they now run just after it. The block references none of them and calls no game function (only `CARS.forEach` and `Object.assign`), so the reorder can't change a value. The enrichment still completes before any game code runs.
  - **Rebuild check:** putting the file back at its pointer line, and the stylesheets back inline, reproduces `55b5307` `index.html` byte for byte.
  - **Tests:** `qmb-modular-loading` now also checks that `vehicles.js` loads before the inline script, leaves every car enriched on its own, defines no functions and draws no random numbers.
  - **Screenshots:** the same 19 screens, at both widths, over `file://` and HTTP. The first run matched 75 of 76 images. The single mismatch (The Books at 390 px over `file://`, 8 bytes of PNG with the same visible content) appeared to be a capture glitch. A complete rerun matched 76 of 76 images byte for byte.
- **Phase 3 (event data):** `EVENT_CALENDAR` (lines 1507–1514) and `EVENT_STORIES` (lines 1808–1881) moved verbatim into `js/data/events.js`, loaded after `vehicles.js`. Release version `2026.11.01-3` on every tag. The vehicle pointer comment now says "loads before this script", since `events.js` sits between them.
  - **Static data:** both collections are plain object and array literals with string, number and boolean values. They call nothing and read no state, constants, dates, random numbers or browser state.
  - **Initialisation order:** both now exist before any inline code runs. Before the move, any code that ran before them and read them would have thrown a temporal-dead-zone `ReferenceError`; startup never threw, so no such code ran. The only top-level code before them was function reassignments, aliases and `let state=freshState()`; `freshState` and its helpers (`freshBadgeHistory`, `freshDailyBriefing`, `freshGuidance`, `realWeekKey`) never read event data, and no `try` could have hidden a failure. Every read of either collection in the inline script is inside a function body (`eventById`, `eventProfile`, `weatherForEvent`, `eventNarrative`, `finishLiveRace` and others), so none runs at load time.
  - **Rebuild check:** putting both blocks back at their pointer lines (and the vehicle file and stylesheets back inline) reproduces `55b5307` `index.html` byte for byte.
  - **Tests:** `qmb-modular-loading` now checks the exact order (`vehicles.js`, `events.js`, inline), that the event data holds no functions, defines no helpers, draws no random numbers, and keeps the baseline event IDs in order in both collections. Each of these assertions was confirmed by a deliberate mutation.
  - **Screenshots:** the same 19 screens at both widths, over `file://` and HTTP, match the Phase 0 baseline byte for byte (76 of 76).
- **Phase 4 (opponent generation):** seven functions moved verbatim, in source order, from four runs of lines into `js/systems/opponent-generation.js`, loaded after `events.js`: `eventProfile`, `makeOpponents`, `perfIndex`, `pickRaceSlots`, `visibleClues`, `shuffleIndexes` and `buildNpcPairIndexes`. Release version `2026.11.01-4` on every tag. The splash image keeps its own `?v=2`, because it isn't an extracted asset.
  - **Tests first:** `qmb-opponent-generation` and its golden were committed separately, against the unmodified game at `9344cc2`. Twelve deliberate mutations were all caught, both before and after the move:
    - a renamed or reordered driver name;
    - the strip chance, the price cap of the opponent pool, the 0.88 slower-car threshold and a night-size band edge;
    - an extra random draw, or swapped power and grip draws;
    - the pairing order, the `entryId` format, a visible-clue text and a dropped `opponentBoost`.

    The same commit made the test loader read files with LF line endings (see above).
  - **Unchanged behaviour:** the save, cloud, race and opponent goldens all match without regeneration. `qmb-modular-loading` now checks:
    - the four-script order;
    - that the file declares exactly the seven functions and runs no other top-level code;
    - that it draws nothing when loaded;
    - that its functions are global;
    - that none of them is still defined inline.
  - **Lineups in a browser:** with a seeded random-number generator and a fixed date, the Heathcote, Mildura and The Bend lineups produced through the real travel and arrival path are identical to `9344cc2`, over both `file://` and HTTP: draw counts, night sizes, call-ups, drivers and complete opponent records.
  - **Rebuild check:**
    - putting `opponent-generation.js` back at its four pointer lines reproduces `9344cc2` `index.html` byte for byte, apart from the bumped `?v=`;
    - putting every extracted file back reproduces `55b5307` byte for byte, apart from the splash image's `?v=2`.
  - **New baselines:** the rebuild and screenshot baselines were recaptured at `9344cc2`. The approved splash artwork (`9344cc2`) changed `index.html` and the splash image after the Phase 0–3 baselines were taken, so those baselines no longer describe `main`.
  - **Screenshots:** 76 captures against the `9344cc2` baseline.
    - At desktop width (`file://` and HTTP) and at phone width over HTTP, all 57 are byte-identical.
    - At phone width over `file://`, the unmodified `9344cc2` build doesn't capture reproducibly either: across six runs, it produced two variants each of the spectator and Trading Post sell screens.
    - Every variant differs by at most 69 pixels, each off by 1/255 in one colour channel, all in the header and navigation band (y = 75–154 px).
    - Over five runs of the new build, every capture matched a variant seen from `9344cc2`, except one shed capture with the same ±1 difference in that same band.
    - Screen, page height and page width matched in every capture.

## Changes after the split

- **NPC population rework (`feature/population-rework`):** generated opponents get display names from `js/data/names.js`. This replaces the 18-name list that was inside `makeOpponents`.
  - **The pools:**
    - 180 given names: the 17 original given names first, in their original order, then 163 more;
    - 12 nicknames: Davo (the 18th original), Macca, Loz, Kaz, Simmo, Tez, Robbo, Jono, Benno, Tommo, Gazza and Hammo.

    The data carries no ethnicity, gender or other metadata, and no name is linked to a vehicle, performance, venue or progression.
  - **Selection:** `pickDriverName(roll, used)` turns the one existing name draw into a name.
    - Rolls below `NPC_NICKNAME_SHARE` (0.12) pick a nickname; all other rolls pick a given name, in proportion to the roll.
    - A name already in the lineup is skipped by stepping forward through the same pool (wrapping around), then through the other pool from the position the same roll maps to there.
    - A name repeats only when all 192 are used. The largest possible field is 111.
    - It never rerolls, draws no random numbers itself, and doesn't modify `used`; `makeOpponents` records each name.
  - **Unchanged:** the number and order of random draws, vehicles, attributes, entry IDs, UIDs, lineup sizes, call-ups, pairing and performance. A field-by-field comparison of the old and new opponent and race goldens found 397 differing values, all of them `driver` values; the only other change, the arrival opponent hash, re-derives exactly when the old names are put back. Save and cloud goldens are unchanged.
  - **Saved events keep their names:** names are stored on each opponent, and loading never regenerates them. Existing saves keep their original names, including historical duplicates and names that aren't in the new pools.
  - **Goldens:** `opponent-generation.json` and the `driver` fields of `race-baseline.json` were regenerated in a separate commit, with that comparison as the review.
  - **Version:** release version `2026.11.01-5` on every tag.

- **Audio Phase 1 (`feature/music-and-atmosphere`):** a modular audio foundation with restrained, grounded ambience for the garage, each journey and each venue. The continuous chiptune themes (`RETRO_THEMES` and their sequencer) are retired.
  - **Graph:** music, ambience, engine and effects buses feed a master gain, then a compressor, then the speakers.
    - Effects (UI clicks, notifications, money chimes) follow master volume; there is no visible effects slider yet.
    - Engines, spectator voices and the travel cruise keep every value and timing. Only their output node changed.
  - **Unlocking:** the context is created only after a genuine interaction (`pointerdown`, `keydown`, `touchend` or `click`, honouring `navigator.userActivation`).
  - **Hidden, muted, or master at 0:** the master fades to 0, scheduling stops and the context suspends. It resumes afterwards without a burst of queued sounds.
  - **Soundscapes:** procedural beds and occasional one-shots, all synthesised in the browser.
    - Turnout and weather shape each venue: crowd density, crickets or cicadas, wind.
    - Travel scenes follow `TRAVEL_PROFILES`, and Arrive now crossfades to the venue in 0.4 s.
    - Ambience ducks under race, dyno, spectator and You Yangs engines, but not under the travel cruise.
    - A single short arrival stinger is the only use of the music bus.
    - The manager uses a private random generator and never `Math.random`, so audio cannot change gameplay draws. `qmb-audio` proves the same play-through draws the same numbers and leaves the same state with and without audio.
  - **Preferences:** stored in `qmb_audio_prefs_v1` (`{version:1, master, music, ambience, engine, effects, muted}`, levels 0–1), in localStorage only, never in `qmb_mvp_save` or the cloud payload.
    - **Migration:** done once from the old keys. Music Off becomes music 0; Effects Off becomes ambience, engine and effects 0; anything else gets the defaults (master 0.8, music 0.6, ambience 0.5, engine 0.8).
    - **Authority:** after migration the object is authoritative. `qmb_sound_enabled` and `qmb_music_enabled` are rewritten only as mirrors, for rollback, and an unreadable object is rebuilt from them.
    - **Runtime gates:** `soundEnabled` and `musicEnabled` are derived from the object, never stored separately.
  - **Sound panel:** Mute plus master, music, ambience and engine sliders with visible values, replacing the Effects and Music buttons.
  - **Assets and provenance:** Phase 1 ships no audio files; everything is synthesised, so there is nothing to license. Any future recording or composition must be original, commissioned, or CC0. Before it is committed it needs an entry in `assets/audio/PROVENANCE.md`: source, author, licence, URL, date and edits. Commercial music is never used.
  - **Tests:**
    - `tests/qmb-audio.test.js`, using the fake Web Audio in `tests/helpers/fake-audio.js`: preferences and migration, the manager, screen mapping, routing, ducking, hidden and mute behaviour, and no gameplay draws;
    - `qmb-modular-loading`: the script order and playing without the audio files;
    - `qmb-save-compat`: the old keys are respected, and mute is saved.
  - **Version:** release version `2026.11.01-6` on every tag. No golden was regenerated.

- **Garage expansion scene (`feature/garage-expansion-scene`, Development Assignment 01, Stage B):** a short, skippable scene when the Shed gains a bay.
  - **Unchanged:** the thresholds (20, 75, 150 and 300 Respect in `garageCapacityForRespect`), the capacity writer (`normaliseGarageState`), money, Respect and every save field's meaning.
  - **When a bay is new:** `garageCapacity` is already saved, so a bay counts as new only when capacity rises during a session. Every load path (startup, Load, cloud load, Reset) replaces the state object, which resets the session baseline, so a reload never replays a scene, and bays an old save already qualifies for arrive silently, as before.
  - **Once per bay:** each new bay adds one `{id:'garage_bay_N', type:'garage', bay:N, dismissed:false, …}` entry to the existing `notifications` array, saved at once. The toast ignores this type, so older builds ignore it too. Finishing or skipping the scene sets `dismissed`; a scene cut off by closing the tab plays once on return.
  - **When it plays:** at the next quiet moment, never over a live race, dyno pull, You Yangs run, spectator run, journey, arrival, event or the splash screen. Several bays earned at once share one scene.
  - **Scene:** CSS and inline SVG, no image assets. The new bay's roller door lifts and its tube lights flicker on, then the new capacity and the next threshold appear. Skip, Escape, Continue or a tap ends it; reduced motion shows the finished frame at once. The Shed's capacity pill also names the next bay.
  - **Sound:** `QmbAudio.cue('garageExpanded')` on the effects bus, synthesised (roller door, clunk, tube tinks, mains hum). A cue that cannot play (locked, hidden, muted, effects or master at 0) is dropped, never queued.
  - **Tests:** `tests/qmb-garage-expansion.test.js` (thresholds, loading, once-only, reload, penalties, quiet moments, the Shed pill and the cue); `qmb-modular-loading` (order, the one global, playing without the scene file). `qmb-event-presentation` now reads its reduced-motion rules from the travel block rather than the last block in the CSS.
  - **Version:** release version `2026.11.01-7` on every tag. No golden was regenerated.

- **Cash, upgrade and milestone sounds (`feature/milestone-sounds`, Development Assignment 01, Stage C):** distinct, synthesised cues through `QmbAudio.cue` on the effects bus.
  - **Cues:** `cashIn` (two soft notes and a paper tick; fuller from $5,000), `cashOut` (a low till-drawer thunk), `upgradeInstalled` (ratchet clicks and a torque-wrench click), `achievement` (a timing-slip printer chatter and one bell), `garageExpanded` (Stage B's roller door).
  - **Where they fire:** `playFinanceSound` (every cash movement through `logChange`), a same-day upgrade, a workshop job collected, a dyno tune applied, and `announceBadgeUnlocks` (one cue for several badges). The square-wave money bleeps are retired; other `playSfx` sounds (clicks, shifts, race chords) are unchanged.
  - **No piling up:** priorities cash 1, upgrade 2, achievement 3, garage 4. Cues within 0.6 s collapse to the most important (a stronger one fades out a weaker one already playing; a weaker one is dropped). Cooldowns: cash 0.4 s, upgrade 0.6 s, achievement 1 s, garage 3 s. The race result chord calls `QmbAudio.reserve(2, 0.8)`: no cash or upgrade cue over it, and a badge waits until it ends. So a fitted upgrade sounds like an upgrade, not money leaving.
  - **Settings and browser rules:** a cue plays only when the context is running, effects and master are above 0, audio isn't muted and the tab is visible. Anything else is dropped, never queued, so nothing from startup or a locked page plays on the first tap.
  - **Restoring a save is silent:** `loadGame` (startup and the Load button) and `cloudLoad` run inside `whileRestoring`, which sets `restoringState`. Loading re-runs `normaliseState()`, which can complete a due workshop job or announce migrated badges; `milestoneCue` plays nothing while the flag is set, even with audio already unlocked. The same job completed by normal calendar progression plays one installation cue. The flag is released in a `finally`, so a failed load can't leave the game silent.
  - **Safety:** cues use the audio module's private random generator. `tests/qmb-milestone-sounds.test.js` proves identical gameplay random draws and identical game state with and without audio, and that no square-wave oscillator is created for money.
  - **Version:** release version `2026.11.01-8` on every tag. No golden was regenerated.

- **Release `2026.12.24-1` (`next-version`):**
  - **Launch rule:** automatics are judged against the lower of the engine target and the fitted converter's stall limit (`autoDriverTarget`). `race-baseline.json` was regenerated in its own commit. Peak-torque matching and a choice of stall speed are planned separately.
  - **Phone race view:** at the end of `race-night.css`, scoped to `#rnStage`. The launch and shift controls share one position.
  - **Race focus:** `raceFocus` holds notices from staging until the report closes. It is in memory only.
  - **Home Screen install:** `manifest.webmanifest` and `assets/icons/`. There is deliberately no service worker, so players can't be left on an old cached version.
  - **Fair opponents (`feature/fair-opponents`):** opponent power no longer grows with the player's Respect. `npcPowerLevel` limits it by type of car, `fieldPace` in `events.js` sets how strongly an event attracts quicker cars, and `npcSleeper` marks the rare built 4WD or economy car. There is still one car draw per opponent. `opponent-generation.json` and `race-baseline.json` were regenerated in a separate commit; at Heathcote only power, weight, mods and clues can change.

- **Release `2027.01.01-72` (`feature/computer-layout`):**
  - **Computer layout:** `css/computer.css`, linked last. Every rule needs a window wider than 860px, so phones are unchanged. The race fills the window, 861 to 1100px puts the menu across the top, and short laptop windows get a tighter frame. `js/systems/window-fit.js` sets `--z`, the big-window scale (1 to 2). Karts and the Nationals events sit outside `main` and are not scaled.
  - **Rematches:** `js/systems/rematch.js`. A driver beaten by 0.25 s or less, in a car not slower on paper, asks three times in four, once a night. Beating them again pays in full. Turning down a stirrer in a close car, with nothing wrong with yours, costs 0.5 Respect. Optional saved field: `lastEvent.rematch {index, state}`. No random draws.

- **Release `2027.01.02-73` (`feature/car-neutral-race`):**
  - **Borrowed cars:** `raceLoan` in the inline script, in memory only. The launch and race screens read `raceCar()` and `raceNight()`, which are `state.car` and `state.lastEvent` unless a car is on loan. A borrowed car must never become `state.car`: `normaliseGarageState` would add it to the Shed. Start one with `renderLoanSetup({car, rival, night, back, done})`. The result goes to `done`, and nothing is paid, recorded, worn or broken. `done` must build any timing slip before it calls `render()` or `log()`, because a render ends the loan. Nothing uses it yet.

- **Release `2027.01.02-74` (`feature/fox-showcase`):**
  - **Fox's showcase:** `js/systems/sponsors.js` and `css/sponsors.css`. Ships with `SPONSOR.enabled` false, so nothing shows and nothing is saved. Test drive: `?sponsor=try`. Optional saved record: `specialEventPrestige.sponsors.fox`, described in the file and made only once the player has Avalon and 400 Respect. It holds the car's ID, never a car. `raceLoan` gained `label` and `left()`, which uses up and saves the run as the car leaves. Being caught betting calls `sponsorCaught()` from `placeLineupBet()`.

- **Release `2027.01.02-75` (`feature/fox-standing`):**
  - **Fox and Respect:** still behind `SPONSOR.enabled`. `foxStanding()` warns a driver who falls under 360 Respect, and ends the deal if they are under 320 at least 14 days later. It runs only at home and never cuts an accepted job short. New optional fields on the Fox record: `warnedDay` and `slipped`. Test drive: `?sponsor=try&fox=notice`.

- **Release `2027.01.02-76` (`feature/fox-collection`):**
  - **Fox's collection:** still behind `SPONSOR.enabled`. `SPONSOR.cars` lists the W1, the 959 and the XJ220, each with its own target. A showcase that comes off earns the next one; after the last he goes round again. The Fox record keeps `cars {carId: {nights, best}}` in place of its single `best`, which no player's save ever held. Test drives: `?sponsor=try&fox=porsche` and `&fox=jaguar`.

- **Release `2027.01.02-80` (`feature/badges-and-boards`):**
  - **Badges:** four more for Respect (`RESPECT_BADGES`) and five for secret stories (`secret:true`). A secret one, and any at a place the player hasn't been invited to, is only a padlock until then (`badgeSecret`, `badgeLocks`). `badgeCatchUp()` awards them from what the save shows, so older careers get theirs.
  - **Power:** a fifth Car Club ranking, by each driver's most powerful car. Cars with an engine swap are passed over (`clubPower`).
  - **Mini game leaderboards:** `js/systems/boards.js`, with the `boards` action in `qmb-paddock` and `qmb_paddock_boards()` in the database. They read careers already saved online; You Yangs scores only go to drivers who have been invited.
  - **Nev's engine of the week:** the same engine for everyone, three pulls, one go a week (`natsWeekly`).
  - **Saved:** optional `state.nats.bests` and `state.bench.week`. **Order of release:** apply the migration and deploy the function before merging. Until then the boards show only the player's own scores.
- **Release `2027.01.02-79` (`feature/fox-live`):** `SPONSOR.enabled` is now true, so Fox's whole story is live: the W1, the 959, the XJ220 and the VL. He rings 30 to 45 game days after the last night, and a test keeps that at three weeks or more. To take him away again, set it back to false; what players have is kept.
- **Release `2027.01.02-78` (`feature/supercharger-whine`):** every supercharged car now whines under throttle (GT-P, IS200 TTE, TMR 380, and Avalon's W1), louder with each intake, exhaust and ECU stage. Fox's VL is louder again. `blowerLevel` in `index.html` sets it. Sound only: no physics, balance or save change.
- **Release `2027.01.02-77` (`feature/fox-commodore`):**
  - **Fox's VL:** still behind `SPONSOR.enabled`. The fourth entry in `SPONSOR.cars` has `builds`: four test nights and a showcase, each fitting a part for good. `foxCar()` lays a build's `spec` and Speed Shop `stages` over Avalon's `av_walkinshaw`, for his car only. The Fox record adds `steps`, the quickest in each build. `raceNight().quiet` empties the track of people, and a car with `blower` gets a supercharger whine in the inline engine sound. Test drives: `?sponsor=try&fox=commodore` and `&fox=eights`.
