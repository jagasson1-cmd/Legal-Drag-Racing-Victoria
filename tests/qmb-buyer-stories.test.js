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
  assert.equal(new Set(all.map(s => s.id)).size, all.length, 'unique IDs');
  for (const s of all) {
    assert.ok(s.buyer && s.line && s.news.includes('{car}') && s.pays >= .8 && s.pays <= 1.2, s.id);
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
console.log('Buyer story checks passed.');
