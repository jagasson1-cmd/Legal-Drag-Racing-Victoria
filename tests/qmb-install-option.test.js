'use strict';
// Hiding the Start Line install card must not lose the option: the same steps stay in Settings until the game is installed.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const g = makeGameContext({ seed: 1 });
const ev = s => g.evaluate(s);
ev(`globalThis.phone=true;globalThis.installed=false;mediaMatches=q=>/standalone/.test(q)?installed:phone;globalThis.box={innerHTML:''};
globalThis.find=document.getElementById.bind(document);document.getElementById=id=>id==='installPanel'?box:find(id)`);
const panel = () => { ev('renderInstallPanel()'); return ev('box.innerHTML'); };

assert.match(ev('installCard()'), /Hide this/);
ev(`localStorage.setItem(QMB_INSTALL_HIDDEN,'1')`);
assert.equal(ev('installCard()'), '', 'the Start Line card stays hidden');
assert.match(panel(), /Install on Home Screen/); assert.doesNotMatch(panel(), /Hide this/);
assert.match(panel(), /closeSettings\(\);show\('social'\)/, 'its link closes Settings first');
ev('installPromptEvent={}'); assert.match(panel(), /onclick="installGame\(\)">Install</);
ev('installed=true'); assert.equal(panel(), '', 'gone once installed');
ev('installed=false;phone=false'); assert.equal(panel(), '', 'phones and tablets only, as before');
console.log('Install option checks passed.');
