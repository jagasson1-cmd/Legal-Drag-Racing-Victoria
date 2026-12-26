'use strict';
// Modern and hot hatch batch: every place a car is described knows these five, and stock times sit near the road tests
// listed in docs/CAR_SPECS.md.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const g = makeGameContext({ seed: 11 });
const ev = s => g.evaluate(s);

const cars = {
  lasertx3: { price: 12000, manual: 5, et: [14.8, 15.9] },
  velosterturbo: { price: 15000, manual: 6, auto: 6, et: [14.8, 15.8] },
  gt86: { price: 19000, manual: 6, auto: 6, et: [14.8, 15.8] },
  bmw135i: { price: 21000, manual: 6, auto: 6, et: [13.0, 14.0] },
  stingergt: { price: 33000, auto: 8, et: [12.7, 13.4] }
};

for (const [id, want] of Object.entries(cars)) {
  assert.equal(ev(`carById('${id}').price`), want.price);
  assert.ok(want.price < 34000, `${id} can be an opponent`);
  assert.equal(ev(`Object.hasOwn(CAR_PROFILES,'${id}')`), true, `${id} has a body shape and colour`);
  assert.ok(ev(`REPRESENTATIVE_MODEL_YEARS['${id}']`) > 1980, `${id} has a model year`);
  assert.ok(ev(`CAR_TURNOUT['${id}']`) > 0, `${id} turns up at events`);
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
assert.equal(ev(`TOYOTA_LEXUS_IDS.includes('gt86')`), true, 'the 86 has the locked Toyota computer');

console.log('Modern and hot hatch cars checks passed.');
