// Rematches: someone you only just beat may ask to go again. Classic script: loads after rare-finds.js and wear.js, before the inline game script.
// Settled by the driver's entry and name, so there are no random draws and reloading changes nothing.
// Optional saved field on the event: rematch {index, state}: asked, then done (raced again) or no (turned down). One a night.
// Only from a car that isn't slower on paper, so there is nothing to gain by lifting off against an easy one. The same driver always has the same temper.
const REMATCH={margin:.25,chance:.75,stirrers:.5,cost:.5,lines:{
  mate:{ask:['That was close. Go again?','Jeez, that was tight. One more?','Nothing in it. Want to do that again?'],no:['No worries. Next time.','Fair enough. Good race.'],beaten:['Alright, that settles it.','Twice. Fair enough.'],won:["One-all. That's more like it.",'One-all. Now that was fun.']},
  stirrer:{ask:['You got lucky. Line up again.','Everyone saw how close that was. Do it twice.',"Once is luck, mate. Let's go again."],no:['Thought so.',"Yeah, I'd quit while I was ahead too."],beaten:['Yeah, yeah. Well done.','Alright. It wasn\'t luck.'],won:['One-all. Not so lucky now.','One-all. Told you.'],hurt:["Fair enough. That doesn't sound healthy."],quick:["Smart. You wouldn't get me twice."]}
}};
let rematchSaid=null;
function rematchTemper(o){return hashRoll(`${o.driver}|temper`)<REMATCH.stirrers?'stirrer':'mate'}
function rematchLine(o,kind){let t=REMATCH.lines[rematchTemper(o)],list=t[kind]||t.no;return list[Math.floor(hashRoll(`${getOpponentRaceKey(o)}|${kind}`)*list.length)]}
function rematchRival(e=state.lastEvent){let r=e&&e.rematch;return r&&r.state==='asked'&&e.opponents&&e.opponents[r.index]||null}
// Waiting for an answer, and there is still a run to do it with.
function rematchAsked(){let o=rematchRival();return o&&canRematch(state.lastEvent.rematch.index)?o:null}
// They asked, so beating them again pays in full. Used by calculateRaceRewards.
function rematchPaysFull(o){let r=rematchRival();return !!(r&&o&&getOpponentRaceKey(r)===getOpponentRaceKey(o))}
// Called once a pass has a result and its rewards are in.
function rematchSettle(o,index,report){let e=state.lastEvent;rematchSaid=null;if(!e||!o)return;
  if(rematchPaysFull(o)){e.rematch.state='done';if(report.result!=='DEAD HEAT')rematchSaid={who:o.driver,says:rematchLine(o,report.win?'beaten':'won')};return}
  if(e.rematch||!report.win||report.foul||!(report.margin<=REMATCH.margin)||!o.driver||o.grudge||o.special||payTier(o)==='slower'||getEventRaceRecord(o).attempts!==1||!canRematch(index))return;
  if(hashRoll(`${getOpponentRaceKey(o)}|again`)<REMATCH.chance)e.rematch={index,state:'asked'}}
// Saying no only costs you when it looks like ducking: a stirrer, in a car close to yours, with nothing wrong with yours.
function rematchExcuse(o){return rematchTemper(o)==='mate'?'no':!state.car||carFaults(state.car).length||state.car.reliability<70?'hurt':payTier(o)==='quicker'?'quick':null}
function rematchRefuse(){let o=rematchAsked();if(!o)return null;let excuse=rematchExcuse(o),cost=excuse?0:Math.min(REMATCH.cost,Math.max(0,state.respect)),before=snapshot();state.lastEvent.rematch.state='no';state.respect-=cost;
  rematchSaid={who:o.driver,says:rematchLine(o,excuse||'no'),cost};logChange(`You turned down a rematch with ${o.driver}.`,before,'race',[]);return rematchSaid}
function rematchNo(){if(!rematchRefuse())return;topStats();let box=document.getElementById('rematchAsk');if(box&&raceFocus)box.outerHTML=rematchReply()+raceNextActions();else{rematchSaid.fresh=true;render()}}
function rematchPanel(){let o=rematchAsked();if(!o)return '';let e=state.lastEvent,pays=calculateRaceRewards(true,o,e.eventDef||EVENT_CALENDAR[0],getEventRaceRecord(o)).cash;
  return `<div class="rematchAsk" id="rematchAsk" role="status"><p class="helloSays">“${esc(rematchLine(o,'ask'))}” <span class="muted">${esc(o.driver)}</span></p><div class="btns rnNext"><button class="btn" onclick="rematchRace(${e.rematch.index})">You’re on</button><button class="btn secondary" onclick="rematchNo()">Not tonight</button></div><p class="small muted">${pays?`Win ${fmt(pays)}. `:''}${e.runsLeft} run${e.runsLeft===1?'':'s'} left tonight.</p></div>`}
function rematchReply(){let s=rematchSaid;return s?`<p class="helloSays specialSays">“${esc(s.says)}” <span class="muted">${esc(s.who)}</span>${s.cost?` <span class="badText small">Respect −${s.cost.toFixed(1)}</span>`:''}</p>`:''}
// Back at the event: the same offer until your next race is queued, or what they said when you turned it down.
function rematchAtEvent(){if(rematchSaid&&rematchSaid.fresh){rematchSaid.fresh=false;return rematchReply()}return (state.lastEvent.lineup||[]).some(r=>r.type==='player'&&!r.done)?'':rematchPanel()}
