// Special cars: now and then a rare, much-loved car turns up at a race night, with its own short scene. Classic script: loads after grudges.js, before the inline game script.
// IDs are car IDs and are saved once met (state.specialEventPrestige.specialCars.met), so never reuse one for a different story.
// {light} becomes the venue and weather, {car} the player's car. legend marks the ultra-desirable ones, which count for two badges.
const SPECIAL_CAR_CHANCE=.1;
const SPECIAL_CARS=[
  {id:'xyfalcongt',legend:true,owner:'Ray',name:'Ford XY Falcon GT-HO',scene:'A crowd is bustling around something. Up close, everyone is keeping a respectful distance. The owner lifts the bonnet, and his matching-numbers XY GT-HO gleams {light}.',says:'I might not be the quickest here tonight, but I think I might have the most fun!',beaten:'Told you. Most fun here.',won:"She's still got it. So have I."},
  {id:'chargere49',legend:true,owner:'Rosa',scene:'You hear it before you see it. Three Webers, clearing their throats {light}. A green E49 idles past and nobody finishes their sentence.',says:'Dad bought it new. He said if I ever put it on a trailer, he\'d come back and haunt me.',beaten:"He'd have been furious. Good run.",won:'That one was for Dad.'},
  {id:'toranaslr5000',legend:true,owner:'Trev',scene:'A kid on his father\'s shoulders is pointing. The orange Torana is just parked on the grass. No rope, no sign, keys in it.',says:"People keep telling me what it's worth. I keep telling them what it's for.",beaten:'Worth every cent.',won:"See? That's what it's for."},
  {id:'r34gtr',legend:true,owner:'Mei',scene:'Phones are up, dozens of them. Between the screens, a slice of deep blue. An R34 GT-R, ticking as it cools {light}.',says:'I had the poster when I was nine. The poster was cheaper to run.',beaten:"I won't tell the poster.",won:'Nine-year-old me is losing her mind.'},
  {id:'r32gtr',legend:true,owner:'Dean',scene:'An old bloke in a faded Holden jacket is walking slow laps of a grey R32 GT-R. He stops at the badge and shakes his head.',says:"He booed this car for years. He's been here twenty minutes.",beaten:"He's cheering you. He's actually cheering.",won:"He just shook my hand. Didn't say a word."},
  {id:'toyota2000gt',legend:true,owner:'Kenji',scene:'Nobody is talking. A white Toyota 2000GT sits {light}, and for a minute the whole place forgets about the racing.',says:'They only made 351. One of them should have some fun.',beaten:'It waited since 1967 to lose to a {car}. Thank you.',won:"Please don't tell the museum."},
  {id:'interceptor',owner:'Margaret',scene:'A Jensen Interceptor burbles in, all glass and chrome. The driver climbs out, finds the hot chips, and only then looks at the track.',says:"It drinks, it leaks and it's been to Perth twice. Don't you dare call it a collectable.",beaten:'Well done. I had chips on the passenger seat.',won:'And I had chips on the passenger seat.'},
  {id:'vlturbo',owner:'Con',scene:"Someone yells for a skid before the car has even stopped. A VL Turbo, dead standard. No wing, no big pipe, no holes in the dash. Nobody can believe it.",says:"Nearly forty years of blokes telling me to fit a bigger turbo. It's staying as it is.",beaten:"Don't say it. Don't say bigger turbo.",won:'Standard, mate. Dead standard.'},
  {id:'datsun1600',owner:'Wally',scene:'A cream Datsun 1600, dented sill, rally dust still in the door seams. The queue to talk to its owner is longer than the one for coffee.',says:'Gravel, tarmac, groceries. Never once let me down.',beaten:"Fair enough. I've still got to get milk on the way home.",won:'They called them giant killers, you know.'},
  {id:'supraturbo',owner:'Priya',scene:'A red Supra with the bonnet up {light}, and everything where Toyota put it. Three people are photographing the factory airbox.',says:"One turbo swap and it's the same as all the others. This is the rare version.",beaten:'Still factory. Still happy.',won:'All factory. Tell your friends.'},
  {id:'tmr380',owner:'Vince',scene:"A red 380 with a faint whine under the bonnet. Most people walk straight past. The ones who don't are ringing their mates.",says:"Nineteen years on the line at Tonsley Park. They finished twenty of these. I wasn't letting this one go to a stranger.",beaten:'Good run. She was never the problem, you know.',won:'Not bad for the car nobody bought.'}
];
function specialCar(id){return SPECIAL_CARS.find(s=>s.id===id)||null}
function specialCarsMet(){let p=state.specialEventPrestige,m=p&&p.specialCars&&p.specialCars.met;return Array.isArray(m)?m:[]}
function specialText(s,e){let temp=Number(e.weather&&e.weather.temp),track=PADDOCK_TRACKS[e.eventId],place=track&&e.eventId!=='state_grudge'?` at ${track}`:'',light=(temp<=12?'in the cold night air':temp>=22?'in the warm night air':'under the lights')+place;
  return t=>t.replaceAll('{light}',light).replaceAll('{car}',state.car?state.car.name:'faster car')}
// Settled by the event and the day, so turning back and arriving again changes nothing and no random draws are used.
function specialCarTonight(e){let seed=eventSeed({...e.eventDef,id:'special_'+e.eventId});if(seed%1000>=SPECIAL_CAR_CHANCE*1000)return null;
  let met=specialCarsMet(),fresh=SPECIAL_CARS.filter(s=>!met.includes(s.id)),pool=fresh.length?fresh:SPECIAL_CARS;return pool[Math.floor(seed/1000)%pool.length]}
// Nights with an old regular or a grudge already have their moment.
function bringSpecialCar(e){if(!e||e.hello||e.grudgeHello||!e.opponents.length)return;let s=specialCarTonight(e),base=s&&carById(s.id);if(!base)return;
  let c=makeOwned(base,base.manual?'manual':'auto'),index=e.opponents.length-1;normaliseBuild(c);calculateBuildEffects(c);
  Object.assign(c,{name:s.name||base.name,driver:s.owner,special:s.id,eventIndex:index,entryId:'special_'+s.id+'_'+state.day,label:'crowd favourite',visible:'factory standard'});
  e.opponents[index]=c;if(e.kind==='race')e.raceSlots=[index,...e.raceSlots.filter(i=>i!==index)];e.special={id:s.id,index,seen:false}}
function openSpecialCar(){let e=state.lastEvent,h=e&&e.special,s=h&&specialCar(h.id);if(!s||h.seen||panelOpen())return;h.seen=true;
  let p=state.specialEventPrestige||(state.specialEventPrestige={}),met=specialCarsMet();if(!met.includes(s.id))p.specialCars={met:[...met,s.id]};
  let say=specialText(s,e),race=e.kind==='race'&&canRaceAgain(e);
  openSheet(`<div class="settingsHead"><h2 id="carSheetTitle">${esc(e.opponents[h.index].name)}</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div><p class="specialScene">${esc(say(s.scene))}</p><div class="adPhoto">${carArt(s.id)}</div><p class="helloSays">“${esc(say(s.says))}”</p><div class="adDo${race?'':' adOne'}"><button class="btn secondary" onclick="closeCarSheet()">Beautiful car</button>${race?`<button class="btn" onclick="closeCarSheet();chooseRoundOpponent(${h.index})">Race ${esc(s.owner)}</button>`:''}</div>`);
  checkRelevantBadges('special_car_met',{carId:s.id})}
// What the owner says at the other end of the track.
function specialCarPanel(){let o=liveRun&&liveRun.rivalCar,s=o&&specialCar(o.special),e=state.lastEvent,r=e&&(e.raceReports||[]).at(-1);if(!s||!r||r.result==='DEAD HEAT')return '';
  return `<p class="helloSays specialSays">“${esc(specialText(s,e)(r.win?s.beaten:s.won))}” <span class="muted">${esc(s.owner)}</span></p>`}
// Any legend counts, whether it came as a special car or in the ordinary field. Grudge cars belong to other players and don't.
function legendResult(rival,win,tied){let s=rival&&!rival.grudge&&specialCar(rival.id);return s&&s.legend&&!tied?(win?'beat':'lost'):null}
