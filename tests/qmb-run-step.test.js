const assert = require('node:assert/strict');
const { runCases, readExpected } = require('./helpers/golden-cases');
const { makeGameContext } = require('./helpers/game-context');

// Whole You Yangs runs match the recorded ones: every sample along the way, the number of ticks and the saved result.
function close(a, b, where) {
  if (typeof a === 'number' && typeof b === 'number') return assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${where}: ${a} vs ${b}`);
  if (b && typeof b === 'object') { assert.deepEqual(Object.keys(a), Object.keys(b), `${where}: fields`); for (const k of Object.keys(b)) close(a[k], b[k], `${where}.${k}`); return; }
  assert.equal(a, b, where);
}
const expected = readExpected('runs');
close(runCases(), expected, 'runs');
assert.equal(Object.keys(expected).length, 24);
