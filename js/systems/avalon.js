// Avalon Invitational: the invitation and the standing mile. Classic script: loads before the inline game script and uses its helpers when called.
// enabled: off until the event is finished. While it is off nothing is shown and nothing is written to a save.
// Days are game days, [least, most]. raceNights: nights entered as a racer since the last invitation, so skipping days alone never brings the next one.
// stepSeconds: the mile is always worked out in steps this long, whatever the screen refresh rate. maxFrameSeconds: a longer gap (a locked phone) counts as this much.
// limitSeconds: a safety stop; every car is home well inside it when it is shifted.
const AVALON={enabled:false,respectRequired:300,entryFee:5000,runs:5,firstDelay:[5,15],returnDelay:[45,75],missedDelay:[20,30],windowDays:14,raceNights:3,
  mileMetres:1609.344,stepSeconds:1/120,maxFrameSeconds:.1,limitSeconds:180};
function avMileRun(c,launch=c.trans==='manual'?idealLaunch(c):autoIdealStall(c)){let r=yyNewRun(c,'avalonMile',launch);r.ready=false;r.started=true;r.owed=0;r.finish=null;return r}
// Moves a run on by one frame's worth of time in whole steps, and keeps the remainder for the next frame. True once the run is over.
function avAdvance(r,seconds){let s=AVALON.stepSeconds;r.owed+=Math.min(AVALON.maxFrameSeconds,Math.max(0,seconds));
  while(!r.finish&&r.owed>=s-1e-9){let d=r.distance,v=r.speed;r.owed-=s;yyStep(r,s);avCheckFinish(r,d,v)}
  return !!r.finish}
// The line falls between two steps, so the time and speed are taken at the line itself. time is null if the car never got there.
function avCheckFinish(r,d,v){let ok=Number.isFinite(r.speed)&&Number.isFinite(r.distance);if(ok&&r.distance>=AVALON.mileMetres){let part=(AVALON.mileMetres-d)/(r.distance-d);r.finish={time:r.elapsed-AVALON.stepSeconds*(1-part),speed:v+(r.speed-v)*part,gear:r.gear}}else if(!ok||r.elapsed>=AVALON.limitSeconds)r.finish={time:null,speed:null,gear:r.gear}}

// ---------- The invitation ----------
// Saved as state.specialEventPrestige.avalon, only once the player has qualified. From then on they stay qualified, whatever happens to their Respect.
function avQualifies(){return Number(state.respect)>=AVALON.respectRequired&&Object.keys(SPECIAL_EVENTS.youYangs.challenges).every(k=>['silver','gold'].includes(youYangsState().tiers[k]))}
function avRoll([least,most]){return least+Math.floor(Math.random()*(most-least+1))}
function avRaceNights(){return ((state.badgeHistory||{}).racerEntries||[]).length}
// The saved record with anything missing or damaged put right, or null before the player qualifies.
function avState(){let p=state.specialEventPrestige,a=p&&p.avalon;if(!a||typeof a!=='object'||Array.isArray(a))return null;
  let num=(o,k,d)=>{if(!Number.isFinite(o[k]))o[k]=d};num(a,'version',1);num(a,'qualifiedDay',state.day);num(a,'invites',0);num(a,'visits',0);num(a,'nightsAtLast',avRaceNights());
  if(!a.invite||!Number.isFinite(a.invite.lastDay))a.invite=null;if(!a.invite)num(a,'nextInviteDay',state.day+avRoll(a.invites?AVALON.missedDelay:AVALON.firstDelay));return a}
function avInvite(){let a=AVALON.enabled?avState():null;return a&&a.invite||null}
// The invitation is over, attended or not: put its notice away and set the earliest day for the next.
function avCloseInvite(delay){let a=avState(),id='avalon_invite_'+a.invites;for(let n of state.notifications||[])if(n&&n.id===id)n.dismissed=true;a.invite=null;a.nightsAtLast=avRaceNights();a.nextInviteDay=state.day+avRoll(delay)}
// Runs on every refresh. The delay is rolled once and saved, so reloading never changes it, and the window starts on the day the player sees the invitation.
function avCheckInvitation(){if(!AVALON.enabled)return;let a=avState();
  if(!a){if(!avQualifies())return;state.specialEventPrestige.avalon={version:1,qualifiedDay:state.day,invites:0,invite:null,nextInviteDay:state.day+avRoll(AVALON.firstDelay),nightsAtLast:avRaceNights(),visits:0};return}
  if(a.invite){if(state.day>a.invite.lastDay)avCloseInvite(AVALON.missedDelay);else if(state.screen==='avalon')a.invite.seen=true;return}
  if(state.day<a.nextInviteDay||(a.invites&&avRaceNights()-a.nightsAtLast<AVALON.raceNights))return;
  a.invites++;a.invite={sentDay:state.day,lastDay:state.day+AVALON.windowDays,seen:false};
  state.notifications.push({id:'avalon_invite_'+a.invites,type:'special',event:'avalon',title:'PRIVATE INVITATION',message:'Fox is opening the runway at Avalon.',icon:'✉',createdDay:state.day,dismissed:false})}
function avOpenInvitation(){state.screen='avalon';render()}
function avCalendarRow(){let i=avInvite();if(!i)return '';let left=i.lastDay-state.day;return `<button type="button" class="slimRow yyRow" onclick="show('avalon')"><span class="slimHead"><b>Avalon</b><span class="slimPrice price">${i.seen?left===0?'Last day':left===1?'Until tomorrow':`${left} days left`:"You're invited"}</span></span><span class="slimLine">By invitation</span></button>`}
// The invitation itself. Entry comes with the event.
function avalon(){let i=avInvite();if(!i){state.screen='event';return event()}
  return `<section class="yy" aria-label="Avalon invitation">${yyHero(null,'Avalon',"You're invited")}<p class="yySays">Fox is opening the runway. Your name is on the list.</p><ul class="yyList">${[['Standing mile',`${AVALON.runs} runs`],['Entry',fmt(AVALON.entryFee)],['Last day',`Day ${i.lastDay}`]].map(([k,v])=>`<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul>${yySays('One car, five runs. Bring the good one.','Noel, on the gate')}<button class="btn secondary" onclick="show('event')">Calendar</button></section>`}
