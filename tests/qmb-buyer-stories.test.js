const assert = require('node:assert/strict');
const { makeGameContext } = require('./helpers/game-context');

// Buyers with a story: who can turn up, the last look before the sale, and the news that arrives days later.
const json = (box, e) => JSON.parse(box.evaluate(`JSON.stringify(${e})`));
function game(id = 'is200', seed = 4) {
  const box = makeGameContext({ seed });
  box.evaluate(`refreshListings();loadGame(false);(()=>{state.money=20000;let c=makeOwned(carById('${id}'),'auto','D');state.owned=[c];state.car=c;state.activeCarId=c.uid;state.garageCapacity=2;listCarForSale('fair');state.marketOffers=[];state.notifications=[]})()`);
  return box;
}
const fits = (box, id, kind = 'classified') => box.evaluate(`buyerStoryFits(buyerStory('${id}'),state.car,'${kind}')`);
const offerFrom = (box, id) => box.evaluate(`(()=>{let o=null;for(let i=0;i<4000&&!(o&&o.story==='${id}');i++){state.marketOffers=[];o=makeMarketOffer('classified',100)}globalThis.__o=o;return o&&o.story})()`);

// Data is sound.
{
  const box = game(), all = json(box, 'BUYER_STORIES'), cars = json(box, 'CARS');
  assert.equal(new Set(all.map(s => s.id)).size, all.length, 'unique IDs'); assert.equal(all.length, 24);
  for (const s of all) {
    assert.ok(s.buyer && s.line && s.pays >= .8 && s.pays <= 1.2, s.id);
    assert.ok(!!s.news !== !!s.regular, `${s.id}: news or a regular, not both`);
    if (s.news) assert.ok(s.news.includes('{car}'), s.id);
    else { for (const k of ['first', 'beat', 'quicker', 'slower', 'sell']) assert.ok(s.regular[k], `${s.id}.${k}`); assert.ok(s.regular.drivers.length); for (const d of s.regular.drivers) assert.ok(!json(box, 'NPC_GIVEN_NAMES.concat(NPC_NICKNAMES)').includes(d), `${d} is also a random driver`); }
    for (const id of (s.for && s.for.ids) || []) assert.ok(cars.some(c => c.id === id), `${s.id}: ${id}`);
    for (const c of (s.for && s.for.cats) || []) assert.ok(cars.some(x => x.cat === c), `${s.id}: ${c}`);
  }
}
// The right people want the right cars.
{
  const cheap = game('corolla'), rare = game('toranaslr5000');
  assert.equal(fits(cheap, 'collector'), false); assert.equal(fits(rare, 'collector'), true);
  assert.equal(fits(cheap, 'first_car'), true); assert.equal(fits(rare, 'first_car'), false);
  assert.equal(fits(rare, 'burnout'), true); assert.equal(fits(cheap, 'burnout'), false);
  rare.evaluate('state.car.modSpend=5000'); assert.equal(fits(rare, 'collector'), false, 'a modified car is no longer original');
  assert.equal(fits(cheap, 'beaten', 'pit'), false); cheap.evaluate('state.car.wins=2');
  assert.equal(fits(cheap, 'beaten', 'pit'), true); assert.equal(fits(cheap, 'beaten'), false, 'only at the track');
}
// Sale, last look, saved news, reload, delivery on the day, and one mention only.
{
  const box = game();
  assert.equal(offerFrom(box, 'film'), 'film');
  box.evaluate("show('market')");
  const html = box.element('screen').innerHTML;
  assert.match(html, /blown to pieces in the finale/, 'the player knows before accepting');
  assert.match(html, /openLastLook\('/); assert.doesNotMatch(html, /onclick="acceptCarOffer/, 'accepting asks first');
  const amount = box.evaluate('__o.amount'), money = box.evaluate('state.money');
  box.evaluate('acceptCarOffer(__o.id)');
  assert.equal(box.evaluate('state.money'), money + amount, 'paid what was offered');
  const news = json(box, "state.notifications.filter(n=>n.type==='buyerNews')");
  assert.equal(news.length, 1); assert.ok(news[0].dueDay >= 5 && news[0].dueDay <= 11);
  assert.match(news[0].message, /The Lexus IS200 got one take/);
  box.evaluate("state.notifications.filter(n=>n.type!=='buyerNews').forEach(n=>n.dismissed=true);localStorage.setItem('qmb_mvp_save',JSON.stringify(state))");
  assert.equal(box.evaluate('pendingGuidanceNotification()'), null, 'not announced early');
  const later = makeGameContext({ seed: 9, storage: { qmb_mvp_save: box.storage.get('qmb_mvp_save') } });
  later.evaluate("refreshListings();loadGame(false);state.notifications.filter(n=>n.type!=='buyerNews').forEach(n=>n.dismissed=true);advanceGameDays(12)");
  assert.equal(later.evaluate('pendingGuidanceNotification().type'), 'buyerNews', 'arrives after a reload');
  later.evaluate('advanceGameDays(1)');
  assert.equal(later.evaluate("state.log.filter(x=>/got one take/.test(x.msg)).length"), 1, 'one Race Journal entry');
  later.evaluate('dismissGuidanceNotification()');
  assert.equal(later.evaluate("!!(pendingGuidanceNotification()&&pendingGuidanceNotification().type==='buyerNews')"), false);
}
// A sale agreed at an event keeps its story until the buyer collects.
{
  const box = game(); offerFrom(box, 'film');
  box.evaluate("state.lastEvent={vehicleId:state.car.uid,dayAdvanced:false,over:false};acceptCarOffer(__o.id)");
  assert.equal(box.evaluate('state.pendingSale.story'), 'film');
  box.evaluate('state.lastEvent=null;processMarketDay()');
  assert.equal(box.evaluate("state.notifications.filter(n=>n.type==='buyerNews').length"), 1);
}
// Saves from before this feature: plain offers and pending sales behave as they did; an unknown story is harmless.
{
  const box = game();
  box.evaluate("state.marketOffers=[{id:'old',vehicleId:state.car.uid,carName:state.car.name,day:1,buyer:'Cash buyer',amount:9000,kind:'classified',message:'x',closed:false}];show('market')");
  assert.match(box.element('screen').innerHTML, /onclick="acceptCarOffer\('old'\)/);
  box.evaluate("state.marketOffers[0].story='gone';show('market')");
  assert.match(box.element('screen').innerHTML, /onclick="acceptCarOffer\('old'\)/);
  box.evaluate("state.pendingSale={vehicleId:state.car.uid,amount:9000,buyer:'Cash buyer'};processMarketDay()");
  assert.equal(box.evaluate("state.owned.length+state.notifications.filter(n=>n.type==='buyerNews').length"), 0);
}
// Museum plaque uses the real best time, and only for a car that has one.
{
  const box = game('toranaslr5000'); assert.equal(fits(box, 'museum'), false); box.evaluate('state.car.bestET=13.418'); assert.equal(fits(box, 'museum'), true);
  box.evaluate("completePendingSale(90000,'Museum in Bendigo',state.car.uid,'accepted','museum')");
  assert.match(box.evaluate("state.notifications.find(n=>n.type==='buyerNews').message"), /It says 13\.42 s\./);
}
// ---------- Regulars ----------
const dialogs = box => { const d = box.element('carSheet'); d.showModal = () => { d.open = true; }; d.close = () => { d.open = false; }; };
// Sells the current car to a regular, then buys a runabout so the player can still race.
function sellTo(id, car = 'is200') {
  const box = game(car, 11); dialogs(box);
  box.evaluate(`state.respect=400;normaliseGarageState();state.car.bestET=99;state.car.upgradeStages.exhaust=2;state.car.mods.push('High-flow Exhaust');calculateBuildEffects(state.car);globalThis.__hp=state.car.power;completePendingSale(9000,'x',state.car.uid,'accepted','${id}');state.money=500000;let c=makeOwned(carById('mx5'),'manual','manual');state.owned=[c];state.car=c;state.activeCarId=c.uid`);
  return box;
}
// One night at an event, the regular always turning up unless told otherwise.
function night(box, kind = 'race') {
  box.evaluate(`(()=>{REGULARS.turnUp=1;state.lastEvent=null;let ev=eventById('heathcote_legal');do{advanceGameDays(1)}while(daysUntil(ev)!==0);travelToEvent(ev.id);finishTravel();confirmArrival('${kind}')})()`);
  return json(box, 'state.lastEvent.hello||null');
}
{
  const box = sellTo('nurse');
  assert.equal(box.evaluate("state.notifications.some(n=>n.type==='buyerNews')"), false, 'a regular is met, not written about');
  assert.ok(Math.abs(box.evaluate('circuitCar(state.circuit[0]).power') - box.evaluate('__hp')) < 1e-6, 'they drive the car as it was built');
  const h = night(box), e = 'state.lastEvent';
  assert.equal(h.driver, 'Shaz'); assert.equal(h.part, null); assert.equal(h.seen, true);
  assert.match(box.element('carSheetBody').innerHTML, /in your old Lexus IS200/);
  assert.equal(box.evaluate(`${e}.opponents[${h.index}].regular`), 'nurse');
  assert.equal(box.evaluate(`${e}.raceSlots[0]`), h.index, 'first in the race list');
  assert.equal(box.evaluate(`new Set(${e}.raceSlots).size===${e}.raceSlots.length`), true);
  assert.equal(box.evaluate(`${e}.opponents.length===${e}.totalCars`), true, 'the field stays the same size');
  assert.match(box.evaluate(`raceSlotCard(${h.index})`), /Your old car/);
  box.evaluate(`chooseRoundOpponent(${h.index})`); assert.equal(box.evaluate(`${e}.selectedOpponentIndex`), h.index);
  box.evaluate('REGULARS.sellBack=0');
  const power = [], parts = [];
  for (let i = 0; i < 9; i++) { const x = night(box); if (x.part) parts.push(x.part); power.push(box.evaluate('circuitCar(state.circuit[0]).weight/circuitCar(state.circuit[0]).power')); assert.ok(Number.isFinite(x.et) && x.et > 8 && x.et < 25); assert.ok(x.says); }
  assert.equal(parts.length, 5, 'never more than the limit of added parts');
  assert.equal(box.evaluate('state.circuit[0].parts'), 5);
  for (const p of parts) assert.ok(box.evaluate(`circuitCar(state.circuit[0]).mods.includes(${JSON.stringify(p)})`), 'the part is really on the car');
  assert.ok(power[8] <= power[0]);
  // Survives a save and load.
  box.evaluate("localStorage.setItem('qmb_mvp_save',JSON.stringify(state))");
  const again = makeGameContext({ seed: 2, storage: { qmb_mvp_save: box.storage.get('qmb_mvp_save') } });
  again.evaluate('refreshListings();loadGame(false)');
  assert.deepEqual(json(again, 'state.circuit'), json(box, 'state.circuit'));
}
{ // Every line matches what happened.
  for (const id of ['apprentice', 'nurse', 'retired', 'rival', 'twins', 'mum', 'overconfident']) {
    const box = sellTo(id); box.evaluate('state.circuit[0].car.bestET=null;REGULARS.sellBack=0'); const g = json(box, `buyerStory('${id}').regular`); let best = null;
    for (let i = 0; i < 6; i++) { const h = night(box); assert.equal(h.says, i === 0 ? g.first : h.et < best ? g.quicker : g.slower, id); best = best === null ? h.et : Math.min(best, h.et); if (g.loop) assert.equal(h.driver, g.drivers[i % 2]); else assert.equal(h.driver, g.drivers[Math.min(i, g.drivers.length - 1)]); }
    box.evaluate('state.circuit[0].car.bestET=99'); assert.equal(night(box).says, g.beat); assert.notEqual(night(box).says, g.beat, 'only said once');
  }
}
{ // Expensive cars say hello but stay out of the field, as ordinary opponents do.
  const box = sellTo('nurse', 'toranaslr5000'), h = night(box);
  assert.equal(h.index, null); assert.equal(box.evaluate('state.lastEvent.opponents.some(o=>o.regular||carById(o.id).price>=34000)'), false);
  assert.doesNotMatch(box.element('carSheetBody').innerHTML, /chooseRoundOpponent/);
  const w = sellTo('nurse'); assert.ok(night(w, 'spectate')); assert.doesNotMatch(w.element('carSheetBody').innerHTML, /chooseRoundOpponent/, 'a spectator is not offered a race');
}
{ // Selling it back.
  const box = sellTo('mum'); box.evaluate('REGULARS.sellBack=1'); night(box); assert.equal(night(box).ask, null, 'not this early');
  const h = night(box); assert.ok(h.ask > 0); assert.equal(h.says, json(box, "buyerStory('mum').regular.sell"));
  assert.equal(box.evaluate('circuitAds().length'), 0, 'not while at the event');
  box.evaluate("state.lastEvent=null;show('classifieds')"); assert.match(box.element('screen').innerHTML, /Your old Lexus IS200/);
  box.evaluate("openBuyBack('mum')"); assert.match(box.element('carSheetBody').innerHTML, /buyBack\('mum'\)/);
  const keep = box.storage.get('qmb_mvp_save');
  // Refused when broke or full; nothing changes.
  box.evaluate("globalThis.__m=state.money;state.money=1;buyBack('mum')"); assert.equal(box.evaluate('state.owned.length'), 1);
  box.evaluate("state.money=__m;state.garageCapacity=1;state.respect=0;buyBack('mum')"); assert.equal(box.evaluate('state.owned.length'), 1);
  box.evaluate("state.respect=400;normaliseGarageState();buyBack('mum')");
  assert.equal(box.evaluate('state.owned.length'), 2); assert.equal(box.evaluate('state.money'), box.evaluate('__m') - h.ask);
  assert.equal(box.evaluate('state.car.id'), 'is200'); assert.equal(box.evaluate('state.car.bestET'), 99, 'your history with it is kept'); assert.ok(box.evaluate('state.car.upgradeStages.exhaust') >= 2);
  assert.equal(box.evaluate('state.circuit.length'), 0); box.evaluate("buyBack('mum')"); assert.equal(box.evaluate('state.owned.length'), 2);
  // Or left too long.
  const late = sellTo('mum'); late.evaluate('REGULARS.sellBack=1'); night(late); night(late); night(late); late.evaluate('state.lastEvent=null;advanceGameDays(15)');
  assert.equal(late.evaluate('circuitAds().length'), 0); assert.ok(night(late), 'back at the track');
}
{ // A save from before this feature.
  const box = game(); box.evaluate("delete state.circuit;localStorage.setItem('qmb_mvp_save',JSON.stringify(state))");
  const old = makeGameContext({ seed: 5, storage: { qmb_mvp_save: box.storage.get('qmb_mvp_save') } });
  old.evaluate("refreshListings();loadGame(false)"); dialogs(old); assert.equal(night(old), null); assert.equal(old.evaluate('state.circuit.length'), 0);
}
console.log('Buyer story checks passed.');
