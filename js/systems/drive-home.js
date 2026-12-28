// The drive home after a race night, and in a car you have just bought. Classic script: loads after buying.js, before the inline game script.
// Uses the same travel screen as every other trip. Presentation only: the night is already over, or the car already paid for, before it starts, so skipping or closing the game loses nothing.
// homeTrip: what this drive is, in memory only. After a reload you are simply home.
let homeTrip=null;
// What you notice at the wheel, for each fault in ISSUES.
const HOME_FEELS={
  'Worn tyres':['It slides around on a damp roundabout.','The back steps out leaving the servo.'],
  'Tired clutch':['The clutch slips on the last hill.','The revs climb. The speed doesn\'t.'],
  'Poor service history':['The glovebox is empty. Not one receipt.','The service sticker is older than your phone.'],
  'Rough idle':['It shakes at every red light.','It nearly stalls at the lights.'],
  'Old auto fluid':['The gearbox thinks about every change.','It clunks into third the whole way home.'],
  'Minor body damage':['One guard is a different colour under the servo lights.','The door seal whistles on the freeway.'],
  'Cheap previous mods':['Something behind the dash has started to buzz.','The dash lights go out over every bump.'],
  'Whining diff':['The diff sings the whole way home.','You turn the radio up. The diff is louder.']
};
const HOME_SEEN=.45; // How far into the drive you notice, as a share of it. 
function homeLine(lines,key){return lines[Math.floor(hashRoll(key)*lines.length)]}
function homeSetOff(trip,id,car){cancelWatchRun();homeTrip=trip;trip.profile=TRAVEL_PROFILES[id]?id:'home_night';avSetOff(trip.profile,'driveHome',homeArrive,car);trip.clock=travelClock}

// ---------- After a race night ----------
// No drive if the car was sold there: the buyer has it. With no car at all, a mate drops you home.
function homeFromEvent(e,sentHome=false){if(!e||!e.dayAdvanced)return false;let c=findOwnedCar(e.vehicleId),tow=!!(c&&c.broken&&e.broke===c.uid);if(e.vehicleId&&!c)return false;if(c&&c.broken&&!tow)c=null;
  let faults=c&&!tow?carFaults(c).filter(n=>HOME_FEELS[n]&&!(c.parts||{})[n]):[],key=`home|${e.eventId}|${state.day}`,tonight=(e.raceReports||[]).map(r=>r.wore).filter(n=>faults.includes(n)).pop(),fault=tonight||faults[Math.floor(hashRoll(key)*faults.length)];
  homeSetOff({kind:'event',uid:c?c.uid:null,carId:c?c.id:'mate',from:(e.eventDef&&e.eventDef.venue)||e.eventName||'The strip',title:e.eventName||'Race night',tow,story:tow?homeLine(['The driver has seen worse. He won\'t say where.','You both listen to the football.'],key):homeStory(e,c,sentHome,key),feels:fault?homeLine(HOME_FEELS[fault],key+fault):'',summary:e.eventSummary||null},'home_'+travelProfile(e.eventId,e.eventDef).scene,tow?null:c);if(tow)driveAnother(c);return true}
function homeStory(e,c,sentHome,key){if(!c)return 'A mate drops you home.';if(sentHome)return 'Nobody says much at the gate.';let s=e.eventSummary||{},races=s.raceCount||0,wins=s.winCount||0;
  if(!races)return homeLine(['Good racing. You\'d have driven it differently, of course.','Your ears are still ringing.'],key);
  return homeLine(wins===races?['Windows down. You earned it.','You take the long way, just to enjoy it.']:wins?['Not bad. You go over the ones that got away.','You replay every launch at the lights.']:['A quiet drive. Plenty to think about.','Radio off. There\'s always next time.'],key)}

// ---------- In a car you have just bought ----------
// fault: one the ad left out, if nobody checked.
function homeFromSeller(c,ad,fault){let key=`home|${ad.id}`;
  homeSetOff({kind:'bought',uid:c.uid,carId:c.id,from:'The seller\'s place',title:c.name,ad,fault:fault||null,story:homeLine(ad.rare!==undefined?['You keep checking the mirror. It\'s really yours.','Two people wave before you reach the freeway.']:['Seat back, mirrors, radio. It\'s yours.','You find three of the old owner\'s coins and a parking fine.'],key),feels:fault?homeLine(HOME_FEELS[fault.name],key+fault.name):''},'home_bought',c)}

// ---------- Home ----------
// Skip before you'd have noticed a fault the ad left out, and you find it in the shed instead.
function homeArrive(){let t=homeTrip,k=travelClock,noticed=!k||performance.now()-k.start>=k.ms*HOME_SEEN;avStopTrip();homeTrip=null;if(state.screen!=='driveHome')return;
  if(!t||t.kind==='bought'){state.screen='garage';if(t)shedBay=t.uid;render();if(t&&t.fault&&!noticed)surpriseSheet(t.ad,t.fault);return}
  state.screen='currentEvent';render()}
function driveHome(){let t=homeTrip;if(!t){state.screen='garage';return garage()}let c=findOwnedCar(t.uid),s=t.summary,fact=(k,v)=>`<div><dt>${k}</dt><dd>${v}</dd></div>`,late=travelClock?` style="animation-delay:${Math.round(travelClock.ms*HOME_SEEN-Math.max(0,performance.now()-travelClock.start))}ms"`:'';
  return tvJourneyHtml({id:t.profile,profile:travelProfile(t.profile),eyebrow:t.kind==='bought'?'Just bought':'Heading home',title:t.title,venueLine:t.kind==='bought'?'First drive':esc(t.from),tag:t.kind==='bought'?'Yours':t.tow?'Towed':'Night over',from:t.from,dest:'Your shed',arrive:'homeArrive()',arriveText:'Straight home',art:homeRoadArt(t),
    body:`<p class="tvStory">${esc(t.story)}</p>${t.feels?`<p class="homeFeel"${late}>${esc(t.feels)}${t.fault?' <span>The ad didn\'t mention that.</span>':''}</p>`:''}${s?`<div class="tvPanel"><dl class="tvFacts">${s.raceCount?fact('Won',`${s.winCount} of ${s.raceCount}`):''}${fact('Cash',signedMoney(s.cashNet))}${fact('Respect',signedNumber(s.respectNet,1))}</dl></div>`:`<div class="tvPanel">${tvCarHtml(c,'')}</div>`}`})}
// Your car in the dark with its headlights on. The shed, door up and lights on, slides in at the end.
function homeRoadArt(t){let k=travelClock,time=k?` style="animation-duration:${k.ms}ms;animation-delay:-${Math.round(Math.max(0,performance.now()-k.start))}ms"`:'';
  return `<div class="homeShed${k?'':' homeShedHeld'}"${time}><svg viewBox="0 0 170 80" width="170" height="80"><path d="M0 80V26L85 4 170 26V80Z" fill="#2f3743"/><path d="M0 26L85 4 170 26V33L85 11 0 33Z" fill="#ffb02e"/><path d="M22 80V38H148V80Z" fill="#ffe2a0"/><path d="M22 38H148V45H22Z" fill="#8a7a55"/></svg></div><div class="homeBeam${t.tow?' towBeam':''}"></div>${t.tow?towArt():''}<div class="avTripCar homeCar${t.tow?' towCar':''}">${carArt(t.carId,k&&!t.tow?'caRoll':'',true)}</div>`}
function towArt(){let wheel=x=>`<circle cx="${x}" cy="46" r="8" fill="#14171c"/><circle cx="${x}" cy="46" r="3.5" fill="#8b939d"/>`;return `<div class="towTruck" aria-hidden="true"><svg viewBox="0 0 182 56" width="182" height="56"><path d="M4 32H128V40H4Z" fill="#8d959e"/><path d="M124 40V8Q124 4 128 4H150Q154 4 157 8L166 22H174Q178 22 178 26V44H4V40Z" fill="#d9dde2"/><path d="M134 10H149L158 23H134Z" fill="#1d2531"/><path d="M132 4V0H146V4Z" fill="#ffb02e"/><path d="M173 28H178V34H173Z" fill="#ffe9b0"/>${wheel(30)}${wheel(48)}${wheel(154)}</svg></div>`}
