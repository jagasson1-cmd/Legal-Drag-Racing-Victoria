'use strict';
// Cars added in the December 2026 expansion: every place a car is described knows each one, and stock times stay in the
// range recorded in docs/CAR_SPECS.md.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const g = makeGameContext({ seed: 11 });
const ev = s => g.evaluate(s);

const cars = {
  lasertx3: { price: 12000, manual: 5, et: [14.8, 15.9] },
  velosterturbo: { price: 15000, manual: 6, auto: 6, et: [14.8, 15.8] },
  gt86: { price: 19000, manual: 6, auto: 6, et: [14.8, 15.8] },
  bmw135i: { price: 21000, manual: 6, auto: 6, et: [13.0, 14.0] },
  stingergt: { price: 33000, auto: 8, et: [12.7, 13.4] },
  g6eturbo: { price: 18000, auto: 6, et: [13.3, 14.2] },
  f6typhoon: { price: 30000, manual: 6, auto: 6, et: [13.6, 14.4] },
  fpvf6: { price: 42000, manual: 6, auto: 6, et: [13.0, 13.8], collector: true },
  fpvgtp: { price: 50000, manual: 6, auto: 6, et: [12.8, 13.6], collector: true },
  malooute: { price: 33000, manual: 6, auto: 6, et: [13.3, 14.0] },
  cortinatd: { price: 22000, manual: 4, auto: 3, et: [16.2, 17.5] },
  s2000: { price: 32000, manual: 6, et: [13.9, 14.7] },
  wrxsti: { price: 33000, manual: 6, et: [13.2, 14.0] },
  r32gtr: { price: 75000, manual: 5, et: [12.8, 13.6], collector: true },
  supraturbo: { price: 85000, manual: 6, auto: 4, et: [12.8, 14.1], collector: true },
  r34gtr: { price: 160000, manual: 6, et: [12.2, 13.0], collector: true },
  datsun1600: { price: 28000, manual: 4, et: [17.3, 18.6] },
  interceptor: { price: 70000, auto: 3, et: [14.8, 15.8], collector: true },
  tr7: { price: 14000, manual: 4, et: [17.0, 18.1] },
  mgb: { price: 22000, manual: 4, et: [17.4, 18.7] },
  roversd1: { price: 16000, manual: 5, auto: 3, et: [16.8, 17.8] },
  toyota2000gt: { price: 280000, manual: 5, et: [15.9, 16.8], collector: true },
  mazda929: { price: 18000, manual: 4, auto: 3, et: [18.9, 20.8] },
  mr2sw20: { price: 13500, manual: 5, et: [14.7, 15.7] },
  mr2sw20t: { price: 22000, manual: 5, et: [13, 15], rare: true },
  magnaawd: { price: 8900, auto: 5, et: [15.3, 16.3] },
  mitsu380: { price: 8500, manual: 5, auto: 5, et: [15.2, 16.1] },
  tmr380: { price: 49000, auto: 5, et: [14.4, 15.4], rare: true },
  soarermanual: { price: 28000, manual: 5, et: [14.0, 15.2], rare: true },
  is200tte: { price: 14500, manual: 6, auto: 4, et: [15.0, 16.4], rare: true },
  tr7sprint: { price: 32000, manual: 5, et: [16.4, 17.5], rare: true },
  ralliartmagna: { price: 12500, manual: 5, auto: 5, et: [14.4, 16.1], rare: true },
  mx5sp: { price: 26000, manual: 6, et: [13.9, 14.9], rare: true },
  hsvcoupe4: { price: 62000, auto: 4, et: [13.9, 14.8], rare: true },
  hsvgtsr: { price: 150000, manual: 6, et: [14.2, 15.1], rare: true },
  fpvf6x: { price: 19500, auto: 6, et: [13.5, 14.6], rare: true },
  rx4coupe: { price: 42000, manual: 4, auto: 3, et: [16.4, 17.8], rare: true },
  toranaa9x: { price: 330000, manual: 4, et: [14.2, 15.4], rare: true },
  sti22b: { price: 380000, manual: 5, et: [13.3, 14.2], rare: true },
  jensenff: { price: 160000, auto: 3, et: [15.2, 16.5], rare: true }
};

for (const [id, want] of Object.entries(cars)) {
  assert.equal(ev(`carById('${id}').price`), want.price);
  if (!want.rare) assert.equal(want.price < 34000, !want.collector, `${id} is an opponent unless it is a collector car`);
  assert.equal(ev(`Object.hasOwn(CAR_PROFILES,'${id}')`), true, `${id} has a body shape and colour`);
  assert.ok(ev(`REPRESENTATIVE_MODEL_YEARS['${id}']`) > 1960, `${id} has a model year`);
  assert.equal(!!ev(`carById('${id}').rare`), !!want.rare);
  if (!want.rare) assert.ok(ev(`CAR_TURNOUT['${id}']`) > 0, `${id} turns up at events`);
  for (const [box, mode] of [['manual', 'Manual'], ['auto', 'D']]) {
    assert.equal(ev(`carById('${id}').${box}`), !!want[box]);
    if (!want[box]) continue;
    const top = JSON.parse(ev(`JSON.stringify(TECH_DATA['${id}'].${box}Max)`));
    assert.equal(top.length, want[box]);
    assert.ok(top.every((v, i) => !i || v > top[i - 1]), `${id} ${box} gears climb`);
    const typical = ev(`(()=>{let c=makeOwned(carById('${id}'),'${box}','${mode}'),n=[];for(let i=0;i<121;i++)n.push(simulate(c,null,true).et);return n.sort((a,b)=>a-b)[60]})()`);
    assert.ok(typical > want.et[0] && typical < want.et[1], `${id} ${box} runs ${typical.toFixed(2)}`);
  }
}
for (const id of ['gt86', 'supraturbo', 'toyota2000gt', 'soarermanual', 'is200tte', 'mr2sw20']) assert.equal(ev(`TOYOTA_LEXUS_IDS.includes('${id}')`), true, `${id} has the locked Toyota computer`);
// Every car can turn up for sale, the dearest included.
assert.deepEqual(JSON.parse(ev(`JSON.stringify(CARS.filter(c=>!CLASSIFIED_MIX.some(b=>c.price>=b.min&&c.price<b.max)).map(c=>c.id))`)), []);

// A rare car is never in an ordinary ad (tests/qmb-rare-finds.test.js has the special ones) or an ordinary field, even where dear cars race.
const seen = JSON.parse(ev(`(()=>{state=freshState();let sale=new Set(),field=new Set();for(let i=0;i<400;i++)rotateClassifieds(i+1).filter(l=>l.rare===undefined).forEach(l=>sale.add(l.carId));for(let i=0;i<150;i++)for(const e of ['bend_open','heathcote_legal'])makeOpponents(34,eventById(e)).forEach(o=>field.add(o.id));return JSON.stringify([[...sale],[...field]])})()`));
for (const [i, list] of seen.entries()) { assert.ok(!list.some(x => cars[x] && cars[x].rare), 'rare cars stay rare'); for (const id of ['magnaawd', 'mitsu380']) assert.ok(list.some(x => x.startsWith(id)), `${id} missing from ${i ? 'the field' : 'the Trading Post'}`); }

console.log('New cars checks passed.');
