'use strict';
// Rare finds: how often they come, how long they stay, that reloading or waiting can't change them, sellers who don't know, and buying one.
const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');
const make = (salt = 7) => { const g = makeGameContext({ seed: 3 }); g.evaluate(`render=()=>{};cloudSave=async()=>{};alert=()=>{};state=freshState();state.rareFinds={salt:${salt},shown:{},sold:null}`); return g; };
const json = (g, e) => JSON.parse(g.evaluate(`JSON.stringify(${e})`));

const g = make(), finds = json(g, 'RARE_FINDS'), cars = json(g, 'CARS');
// Every rare car has an ad and every ad a car; a seller who doesn't know needs an ordinary car to mistake it for, worth less.
assert.deepEqual(finds.map(f => f.id).sort(), cars.filter(c => c.rare).map(c => c.id).sort());
assert.equal(new Set(finds.map(f => f.says)).size, finds.length);
for (const f of finds) { assert.ok(f.says, f.id); assert.ok(!f.sly || f.base, f.id); if (f.base) { const base = cars.find(c => c.id === f.base); assert.ok(base && !base.rare && base.price < cars.find(c => c.id === f.id).price, f.id); assert.ok(!f.dream, f.id); } }

// Twenty careers of 1,000 days.
let starts = 0, dreams = 0, slyOnes = 0, days = 0;
for (let salt = 1; salt <= 20; salt++) {
  const h = make(salt * 7919), seen = [], runs = {}; h.evaluate('state.listings=[]');
  for (let day = 1; day <= 1000; day++) {
    days++; const { n, rares } = json(h, `(()=>{state.day=${day};rotateClassifieds(${day});return {n:state.listings.length,rares:state.listings.filter(l=>carById(l.carId).rare)}})()`);
    assert.equal(n, 16, 'the number of ads never gives it away'); assert.ok(rares.length <= 1, 'one at a time');
    if (day < 4) assert.equal(rares.length, 0);
    for (const l of rares) { if (!runs[l.rare]) { runs[l.rare] = 0; seen.push(l.carId); starts++; if (finds.find(f => f.id === l.carId).dream) dreams++; if (l.sly) slyOnes++; } runs[l.rare]++; assert.deepEqual(l.issues, []); assert.ok(l.price > 0); }
  }
  assert.ok(Object.values(runs).every(r => r <= 3), 'gone within three days');
  const usual = seen.filter(id => !finds.find(f => f.id === id).dream); assert.equal(new Set(usual.slice(0, 11)).size, Math.min(11, usual.length), 'all eleven before any repeats');
}
assert.ok(starts / days > 1 / 26 && starts / days < 1 / 17, `one every ${(days / starts).toFixed(1)} days`);
assert.ok(dreams / starts > .13 && dreams / starts < .27, `${dreams} dreams of ${starts}`); assert.ok(slyOnes > 20 && slyOnes / starts < .3, `${slyOnes} sly of ${starts}`);

{ // The calendar settles it: the same car, price and ad after a reload or a second look, with no random draws. Different careers differ.
  const spells = salt => { const h = make(salt); return json(h, `Array.from({length:300},(_,i)=>rareSpell(i+1)).filter(Boolean).map(s=>s.start)`); };
  assert.deepEqual(spells(5), spells(5)); assert.notDeepEqual(spells(5), spells(6));
  const h = make(5), day = spells(5)[0]; const first = json(h, `(()=>{state.day=${day};rotateClassifieds(${day});return state.listings.find(l=>l.rare!==undefined)})()`);
  h.evaluate('state=migrateGameState(JSON.parse(JSON.stringify(state)));state.listings=[]'); assert.deepEqual(json(h, `(()=>{rotateClassifieds(${day});return state.listings.find(l=>l.rare!==undefined)})()`), first);
  h.evaluate(`globalThis.draws=0;globalThis.keep=Math.random;Math.random=()=>{draws++;return keep()};rareListing(${day});Math.random=keep`); assert.equal(h.evaluate('draws'), 0);
  // Inspected stays inspected. Bought is gone, and doesn't come back the next day.
  h.evaluate(`state.listings.find(l=>l.rare!==undefined).inspected=true;rotateClassifieds(${day})`); assert.equal(h.evaluate('state.listings.find(l=>l.rare!==undefined).inspected'), true);
  h.evaluate(`state.money=9e6;buyCar('${first.id}')`); assert.equal(h.evaluate('state.owned[0].id'), first.carId); assert.equal(h.evaluate('state.rareFinds.sold'), first.rare);
  for (const d of [day, day + 1]) assert.equal(h.evaluate(`(()=>{rotateClassifieds(${d});return state.listings.some(l=>l.rare===${first.rare})})()`), false);
}
{ // A seller who doesn't know: ordinary name and price until it is inspected, but the drawing, power and gearbox don't lie.
  const h = make(); h.evaluate(`state.money=20000;state.listings=[{id:'x',carId:'soarermanual',trans:'manual',issues:[],price:15500,inspected:false,rare:9,sly:true}]`);
  let card = h.evaluate('listingCard(state.listings[0])'), ad = h.evaluate('adHtml(state.listings[0])');
  assert.match(card, /<b>Toyota Soarer<\/b>/); assert.match(card, /Manual/); assert.match(ad, /Toyota Soarer<\/h2>/); assert.match(ad, /GT Sleeper/); assert.match(ad, /not an automatic/); assert.doesNotMatch(card + ad, /Soarer Manual|Three-Pedal/);
  h.evaluate(`inspectCar('x')`); ad = h.evaluate('adHtml(state.listings[0])'); assert.match(ad, /Toyota Soarer Manual/);
  h.evaluate(`buyCar('x')`); assert.equal(h.evaluate('state.car.name'), 'Toyota Soarer Manual'); assert.equal(h.evaluate('state.money'), 20000 - 150 - 15500);
  assert.doesNotMatch(h.evaluate(`adHtml({id:'y',carId:'corolla',trans:'auto',issues:[],price:5000,inspected:false})`), /helloSays/, 'ordinary ads are as they were');
}
{ // Saves from before this, or damaged, load and carry on. Nothing is added on the first days.
  const h = makeGameContext({ seed: 3 }); h.evaluate('state=freshState();rotateClassifieds(1)'); assert.equal(h.evaluate("'rareFinds' in state"), false);
  for (const v of ['undefined', 'null', '"x"', '[]', '{}', '{shown:[]}']) { h.evaluate(`state.rareFinds=${v};for(let d=1;d<200;d++)rotateClassifieds(d)`); assert.equal(h.evaluate('state.listings.length'), 16, v); }
}
console.log(`Rare finds checks passed. One every ${(days / starts).toFixed(1)} days, ${dreams} dream finds and ${slyOnes} unaware sellers in ${starts}.`);
