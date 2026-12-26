const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Rolling wheels and suspension on the run screens. Presentation only: the picture follows the run and never changes it.
const root = path.resolve(__dirname, '..'), box = vm.createContext({});
vm.runInContext(['js/data/vehicles.js', 'js/data/car-profiles.js', 'js/data/avalon-cars.js', 'js/systems/car-art.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') + '\nthis.move=carMove;this.art=carArt;this.ids=[...Object.keys(CAR_PROFILES),...AVALON_CARS.map(c=>c.id)]', box);

// Every car has a moving drawing with a body and two wheels; the still drawing has no moving parts.
for (const id of box.ids) { const live = box.art(id, '', true); assert.equal(live.match(/class="caWheel"/g).length, 2, id); assert.equal(live.match(/class="caBody"/g).length, 1, id); assert.doesNotMatch(live, /undefined|NaN/); assert.doesNotMatch(box.art(id), /caBody|caWheel/); }

const part = x => ({ dataset: { x }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, lastElementChild: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } } });
function car() { const body = part(), wheels = [part(70), part(240)], svg = { querySelector: () => body, querySelectorAll: () => wheels }; return { host: { querySelector: () => svg }, body, wheels, m: {}, t: 0 }; }
const drive = (c, seconds, speed, g, hz = 60, rough = 0) => { const angles = []; for (let i = 0; i < Math.round(seconds * hz); i++) { c.t += 1 / hz; const was = c.m.angle || 0; box.move(c.host, c.m, Object.freeze({ speed, g, time: c.t, rough })); angles.push((c.m.angle - was + 360) % 360); } return angles; };

// Standing still nothing moves. Under power the nose comes up, a lift lets it down, brakes put it below level.
const c = car(); drive(c, 1, 0, 0); assert.equal(c.m.angle, 0); assert.equal(c.m.pitch, 0);
drive(c, 2, 60, .6); const power = c.m.pitch; assert.ok(power < -.8 && power > -1.2, `${power}`);
drive(c, .15, 60, .05); assert.ok(c.m.pitch > power, 'it nods on a gear change'); drive(c, 2, 60, -.34); assert.ok(c.m.pitch > .4 && c.m.pitch < .8);
// However hard the car pulls, it stays subtle, at any frame rate and after a long stall.
for (const hz of [20, 60, 144]) { const x = car(); let most = 0; for (const g of [2, -2, 2, 0]) for (let i = 0; i < hz; i++) { drive(x, 1 / hz, 200, g, hz); most = Math.max(most, Math.abs(x.m.pitch)); } assert.ok(most < 2.4, `${hz} ${most}`); drive(x, 3, 200, 0, hz); assert.ok(Math.abs(x.m.pitch) < .02); x.t += 30; drive(x, .1, 200, 0, hz); assert.ok(Number.isFinite(x.m.angle)); }
// Wheels always turn forwards: the hub repeats about every 60 degrees, so a frame never moves it half of that.
for (const speed of [5, 40, 120, 400]) { const turns = drive(car(), 1, speed, 0); assert.ok(turns.slice(1).every(a => a > 0 && a < 28), `${speed} ${Math.max(...turns)}`); }
const slow = car(), fast = car(); drive(slow, 1, 10, 0); drive(fast, 1, 200, 0); assert.equal(slow.wheels[0].lastElementChild.attrs.opacity, '0.00'); assert.equal(fast.wheels[1].lastElementChild.attrs.opacity, '0.75');
// A missing or still drawing is left alone.
box.move(null, {}, { speed: 1, g: 0, time: 0 }); box.move({ querySelector: () => null }, {}, { speed: 1, g: 0, time: 0 });
console.log('Car motion: checks passed');
