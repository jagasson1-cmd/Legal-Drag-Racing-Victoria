'use strict';
// Keep the screen on: only at the races, only while wanted, and let go again when hidden, idle, switched off or left.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const make = ({ able = true, refuse = false, storage = {} } = {}) => { const g = makeGameContext({ seed: 1, storage }); g.evaluate(`globalThis.held=0;globalThis.asked=0;globalThis.refuse=${refuse};globalThis.now=1e12;Date.now=()=>now;awakeTouchedAt=now;document.hidden=false;document.querySelector=()=>null;
  ${able ? "navigator.wakeLock={request:async t=>{asked++;if(refuse||t!=='screen')throw new Error('no');held++;let off=[],done=false;return globalThis.lock={addEventListener:(k,f)=>off.push(f),release:async()=>{if(done)return;done=true;held--;off.forEach(f=>f())}}}};" : ''}
  state=freshState();state.car=makeOwned(carById('civic'),'manual','Manual');state.owned=[state.car];state.screen='home'`);
  const held = async () => { await g.evaluate('awakeCheck()'); await g.evaluate('awakeCheck()'); return g.evaluate('held'); }; return { ...g, held, night: () => g.evaluate("state.lastEvent={dayAdvanced:false};state.screen='currentEvent'") }; };

(async () => {
  { // Not on the ordinary pages; on at a race night; off again on leaving. Held once, however often it checks.
    const g = make(); assert.equal(await g.held(), 0); g.evaluate("state.screen='garage'"); assert.equal(await g.held(), 0); g.night(); assert.equal(await g.held(), 1); assert.equal(await g.held(), 1); assert.equal(g.evaluate('asked'), 1); g.evaluate("state.screen='home'"); assert.equal(await g.held(), 0);
    for (const where of ["youYangsState().entered=true;state.screen='youYangs'", "document.querySelector=q=>q==='.kart'?{}:null", "liveRun={finished:false}", "watchRaceActive=true"]) { const h = make(); h.evaluate(where); assert.equal(await h.held(), 1, where); }
    for (const not of ["state.screen='youYangs'", "liveRun={finished:true}", "yyRun={finished:true}"]) { const h = make(); h.evaluate(not); assert.equal(await h.held(), 0, not); }
  }
  { // Left alone, it lets the phone sleep: ten minutes between races, thirty with races running. A touch brings it back.
    const g = make(); g.night(); assert.equal(await g.held(), 1); g.evaluate('now+=9*6e4'); assert.equal(await g.held(), 1); g.evaluate('now+=2*6e4'); assert.equal(await g.held(), 0); g.evaluate('watchRaceActive=true'); assert.equal(await g.held(), 1); g.evaluate('now+=20*6e4'); assert.equal(await g.held(), 0); g.evaluate('awakeTouchedAt=now'); assert.equal(await g.held(), 1);
  }
  { // Hidden, or an older copy of the game: let go. The browser taking it back is noticed, and asked for again.
    const g = make(); g.night(); await g.held(); g.evaluate('document.hidden=true'); assert.equal(await g.held(), 0); g.evaluate('document.hidden=false'); assert.equal(await g.held(), 1); await g.evaluate('lock.release()'); assert.equal(g.evaluate('held'), 0); assert.equal(await g.held(), 1); g.evaluate("localStorage.setItem(COPY_PLAYING,'other')"); assert.equal(await g.held(), 0);
    const late = make(); late.night(); const p = late.evaluate('awakeCheck()'); late.evaluate("state.screen='home'"); await p; assert.equal(late.evaluate('held'), 0, 'left while it was still asking');
  }
  { // Refused, as on a low battery: no fuss, and not asked again for half a minute.
    const g = make({ refuse: true }); g.night(); assert.equal(await g.held(), 0); assert.equal(await g.held(), 0); assert.equal(g.evaluate('asked'), 1); g.evaluate('now+=31000;refuse=false'); assert.equal(await g.held(), 1);
  }
  { // The setting: on to start with, remembered on the device, and hidden where the browser can't do it.
    const g = make(); g.night(); await g.held(); g.evaluate('renderAwakePanel()'); assert.match(g.element('awakePanel').innerHTML, /checked/); g.evaluate('awakeSet(false)'); assert.equal(await g.held(), 0); g.evaluate('renderAwakePanel()'); assert.doesNotMatch(g.element('awakePanel').innerHTML, /checked /); assert.equal(g.storage.get('qmb_keep_awake'), 'off'); g.evaluate('awakeSet(true)'); assert.equal(await g.held(), 1); assert.doesNotMatch(g.evaluate('JSON.stringify(state)'), /awake/i);
    const old = make({ able: false }); old.night(); await old.evaluate('awakeCheck()'); old.evaluate('renderAwakePanel()'); assert.equal(old.element('awakePanel').innerHTML, '');
  }
  console.log('Keep awake checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
