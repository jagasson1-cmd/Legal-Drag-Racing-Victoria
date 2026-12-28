// Rare finds: now and then a special version of a car turns up in the Trading Post for two or three days, unannounced. Classic script: loads after special-cars.js, before the inline game script.
// The cars themselves are in CARS, marked `rare`, which keeps them out of ordinary ads and fields. dream: much rarer again.
// base and sly: some sellers don't know what they have. The ad then carries the ordinary car's name and price until it is inspected or bought.
const RARE_ODDS={firstDay:4,start:.05,dream:.2,sly:.3};
const RARE_FINDS=[
  {id:'soarermanual',base:'soarer',says:'Factory five-speed. Yes, factory. Please stop asking.',sly:"Drives well, but it's not an automatic, so priced to sell."},
  {id:'is200tte',base:'is200',says:"Supercharged by Toyota's own rally team. My wife thinks it's a normal one.",sly:'Makes a whistling noise. Mechanic says leave it.'},
  {id:'tr7sprint',base:'tr7',says:'One of about sixty. Sixteen valves, and most of them seal.',sly:"Dad's old Triumph. He always said the engine was out of something else."},
  {id:'tmr380',says:"Paid nearly sixty for it new. They told me I was mad. I'd do it again."},
  {id:'ralliartmagna',base:'magnatj',says:'One of 500. The wing stays on.',sly:"Nan's Magna. No idea why she wanted the big wing."},
  {id:'mr2sw20t',base:'mr2sw20',says:'Straight off the boat from Japan. Keep it straight in the wet, too.',sly:"Dad's MR2. Seems quicker than the reviews say."},
  {id:'mx5sp',base:'mx5',says:'One of a hundred. It will try to bite you.',sly:'Weekend toy. Goes harder than I remember.'},
  {id:'hsvcoupe4',says:'Drives all four wheels. Drinks for all eight cylinders.'},
  {id:'hsvgtsr',says:"Yes, it's meant to be that yellow. No, it was never a taxi."},
  {id:'fpvf6x',base:'territoryturbo',says:'Did the school run in it for years. Nobody ever knew.',sly:"Family wagon. Kids have moved out."},
  {id:'rx4coupe',base:'mazda929',says:"You'll hear it before you find the street.",sly:"Old 929. Engine sounds odd, but it's always done that."},
  {id:'toranaa9x',dream:true,says:"I've had it since 1978. I'm not in a hurry."},
  {id:'sti22b',dream:true,says:'Five came to Australia. Yes, it drives. No, you can\'t.'},
  {id:'jensenff',dream:true,says:'Four-wheel drive and anti-lock brakes, in 1966. Nobody believed them either.'}
];
function rareFind(id){return RARE_FINDS.find(x=>x.id===id)||null}
// state.rareFinds is optional. salt makes each career's calendar its own; shown is the start day of each car's latest ad; sold is the ad already bought.
function rareState(){let r=state.rareFinds;if(!r||typeof r!=='object'||Array.isArray(r))r=state.rareFinds={salt:hashSeed(String(Date.now())),shown:{},sold:null};if(!r.shown||typeof r.shown!=='object'||Array.isArray(r.shown))r.shown={};return r}
// 0 to 1, settled by the career, the day and the question, so reloading changes nothing and no random draws are used.
function rareRoll(day,what){return hashRoll(`${rareState().salt}|${what}|${day}`)}
function hashRoll(text){let n=hashSeed(text);n=Math.imul(n^n>>>16,0x85ebca6b);n=Math.imul(n^n>>>13,0xc2b2ae35);return ((n^n>>>16)>>>0)/4294967296}
// The ad running on a day, if there is one: when it began and how long it runs. Never two at once.
function rareSpell(day){let live=null;for(let s=day-2;s<=day;s++){if(live&&s<live.start+live.days)continue;live=s>=RARE_ODDS.firstDay&&rareRoll(s,'start')<RARE_ODDS.start?{start:s,days:rareRoll(s,'days')<.5?2:3}:null}return live}
// Each car is shown once before any comes round again.
function rarePick(start){let shown=rareState().shown,same=RARE_FINDS.find(x=>shown[x.id]===start);if(same)return same;
  let tier=RARE_FINDS.filter(x=>!!x.dream===(rareRoll(start,'dream')<RARE_ODDS.dream)),last=Math.max(...tier.map(x=>Number(shown[x.id])||0)),fresh=tier.filter(x=>shown[x.id]===undefined),pool=fresh.length?fresh:tier.filter(x=>shown[x.id]!==last);
  let find=pool[Math.floor(rareRoll(start,'car')*pool.length)];shown[find.id]=start;return find}
function rareListing(day,current=[]){let spell=rareSpell(day);if(!spell||rareState().sold===spell.start)return null;
  let same=current.find(l=>l.rare===spell.start);if(same)return same;
  let find=rarePick(spell.start),car=carById(find.id),sly=!!find.sly&&rareRoll(spell.start,'sly')<RARE_ODDS.sly,worth=sly?carById(find.base).price:car.price;
  return {id:`${car.id}_rare_${spell.start}`,carId:car.id,trans:car.manual&&(!car.auto||rareRoll(spell.start,'box')<.5)?'manual':'auto',issues:[],price:Math.round(worth*(.94+.12*rareRoll(spell.start,'price'))/50)*50,inspected:false,rare:spell.start,sly}}
// Takes the place of the ordinary ad nearest in price, so the number of ads never gives it away.
function addRareListing(listings,day,current){let rare=rareListing(day,current);if(!rare)return listings;let swap=listings.reduce((best,l,i)=>Math.abs(l.price-rare.price)<Math.abs(listings[best].price-rare.price)?i:best,0);return listings.map((l,i)=>i===swap?rare:l)}
// The car as its ad describes it.
function adCar(l){let car=carById(l.carId),find=l.sly&&!l.inspected?rareFind(l.carId):null,base=find&&carById(find.base);return base?{...car,name:base.name,type:base.type}:car}
function rareAdLine(l){let find=l.rare===undefined?null:rareFind(l.carId);return find?`<p class="helloSays">“${esc(l.sly?find.sly:find.says)}”</p>`:''}
