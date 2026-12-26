// Take a Sickie: a day at the hire karts, offered on the calendar only when no event is on. The fee, the day it uses, the records, the trophy and the plaque.
// The racing itself is js/systems/kart-race.js. Classic script: loads after avalon.js and before the inline game script, and uses its helpers when called.
// enabled: the switch. With it off nothing is shown and nothing is written to a save; records players already have are kept.
const KARTS={enabled:true,trial:false,fee:50};
// Added to the Trophies page only while it is on. The ID is permanent.
const KART_TROPHIES={kart_all_tracks:{name:'Doctor\'s Certificate',category:'Racing',icon:'🩺',description:'Fit as a fiddle. A final won on every kart track.',hint:'Win a final on every kart track.'}};
const KART_TRACKS=['club','tight','fast'],KART_TYRES=['grip','drift'],KART_DRIVERS={deb:'Deb',macca:'Macca',kid:'Birthday kid'};
// state.karting, made by the first sickie. best and wins are kept by track and tyre ('club grip'); beaten counts the finals each driver finished behind you.
function kartState(){let k=state.karting;if(!k||typeof k!=='object'||Array.isArray(k))return null;for(let f of['best','wins','beaten'])if(!k[f]||typeof k[f]!=='object'||Array.isArray(k[f]))k[f]={};for(let f of['sickies','finals'])if(!Number.isFinite(k[f]))k[f]=0;return k}
// A quiet day: no event anywhere on the calendar, even one still locked, and nowhere else to be. An open You Yangs gate or an Avalon invitation doesn't count.
function kartDay(){return KARTS.enabled&&!awayNow()&&!state.pendingArrival&&!youYangsState().entered&&(KARTS.trial||EVENT_CALENDAR.every(e=>daysUntil(e)>0))}
function kartCheck(){if(!KARTS.enabled)return;if(!BADGE_DEFINITIONS.kart_all_tracks)Object.assign(BADGE_DEFINITIONS,KART_TROPHIES);if(KARTS.trial){if(hasEventSession())state.lastEvent=null;youYangsState().entered=false;state.guidance.onboardingDismissed=true;state.money=Math.max(state.money,1000)}}
function kartCalendarRow(){if(!kartDay())return '';let k=kartState(),short=state.money<KARTS.fee,won=k?KART_TRACKS.filter(t=>kartWon(k,t)).length:0;return `<button type="button" class="slimRow kartRow" onclick="kartOpen()" ${short?'disabled':''}><span class="slimHead"><b>Take a Sickie</b><span class="slimPrice">${fmt(KARTS.fee)}</span></span><span class="slimLine">Hire karts · uses up the day${won?` · ${won} of ${KART_TRACKS.length} tracks won`:''}</span></button>`}
function kartWon(k,track,tyre=null){return (tyre?[tyre]:KART_TYRES).some(t=>k.wins[track+' '+t]>0)}
let kartNewPlaque=false;
function kartOpen(){if(!kartDay()||state.money<KARTS.fee||typeof KartRace==='undefined')return;kartNewPlaque=false;let k=kartState();
  KartRace.open({fee:fmt(KARTS.fee),bests:k?{...k.best}:{},wins:k?{...k.wins}:{},pay:kartPay,onBest(key,time){let k=kartState();if(!k||k.best[key]<=time)return;k.best[key]=time;this.bests[key]=time;kartSave()},onFinal:kartFinal,onClose(){state.screen=kartNewPlaque?'garage':'event';render()}})}
function kartSave(){localStorage.setItem('qmb_mvp_save',JSON.stringify(state));scheduleAutosave()}
// The fee and the day go together, before the first start, so closing the game at the track never gives the day back.
function kartPay(){if(!kartDay()||state.money<KARTS.fee)return false;let before=snapshot();if(!kartState())state.karting={version:1,sickies:0,finals:0,best:{},wins:{},beaten:{}};state.karting.sickies++;state.money-=KARTS.fee;advanceGameDays(1);logChange('Took a sickie and went karting.',before,'event',[`Hire karts ${fmt(KARTS.fee)}`,`Calendar now Day ${state.day}`]);processMarketDay();kartSave();return true}
function kartFinal(r){let k=kartState();if(!k)return '';let had=kartAllTracks(k);k.finals++;for(let id of r.beaten)if(KART_DRIVERS[id])k.beaten[id]=(Number(k.beaten[id])||0)+1;if(r.won){let key=r.track+' '+r.feel;k.wins[key]=(Number(k.wins[key])||0)+1}
  let all=kartAllTracks(k);if(all&&!had){kartNewPlaque=true;checkRelevantBadges('kart_final',{everyTrack:true,venue:'Hire karts'})}kartSave();
  return kartNewPlaque?'Every track won. There is a plaque for the Shed.':`Finals so far: ${k.finals}. You beat ${Object.entries(KART_DRIVERS).map(([id,name])=>`${name} ${k.beaten[id]||0}`).join(', ')}.`}
function kartAllTracks(k,tyre=null){return KART_TRACKS.every(t=>kartWon(k,t,tyre))}
// Silver for a final won on every track, gold for every track on both kinds of tyre.
function kartPlaque(){let k=KARTS.enabled?kartState():null;if(!k||!kartAllTracks(k))return '';let best=KART_TYRES.every(t=>kartAllTracks(k,t))?'gold':'silver';return `<div class="yyPlaque kartPlaque ${best}" role="img" aria-label="Hire karts plaque, ${best}"><svg viewBox="0 0 72 22" aria-hidden="true"><path d="M12 13H22L27 7H33L31 13H44L48 10H60L64 14V17H12Z"/><circle cx="20" cy="17" r="4.6"/><circle cx="55" cy="17" r="4.6"/><circle cx="31" cy="3.6" r="3.2"/><path d="M39 6L45 12" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>Hire karts</span></div>`}
// Test drive: ?sickie=try. A copy of this device's game, as for ?avalon=try, with karting on offer every day.
avTrialStart('sickie',KARTS);
