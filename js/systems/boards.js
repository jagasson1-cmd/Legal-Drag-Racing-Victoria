// Mini game leaderboards, each opened from inside its own mini game: hire kart laps, the You Yangs, the Nationals events and Nev's engine of the week. Classic script: loads after car-club.js, before the inline game script.
// The scores come from each driver's career as last saved online, through qmb-paddock. The player's own are always the ones on this device. With no online garage a board still shows those.
// The server leaves the You Yangs out for anyone who hasn't been invited there.
const BOARD_STALE=30000;
const BOARDS={
  karting:{title:'Lap times',groups:()=>[[['club','Club'],['tight','Tight'],['fast','Fast']],[['grip','Grip'],['drift','Drift']]],range:[5,300],show:v=>`${v.toFixed(2)} s`},
  yangs:{title:'You Yangs',groups:()=>[[['standingKilometre','Kilometre'],['highSpeed','Top speed'],['acceleration','0–200']]],range:[1,900],high:k=>k==='highSpeed',show:(v,k)=>k==='highSpeed'?`${Math.round(v)} km/h`:`${v.toFixed(2)} s`},
  // A turbo finds more on a dyno than anything else can, so they have their own list.
  nats:{title:'Nationals bests',groups:at=>[[['whoa','Whoa'],['burnout','Burnouts'],['spud','Spuds'],['dyno','Dyno']],...(at==='dyno'?[[['na','Aspirated'],['turbo','Turbo']]]:[])],range:[-50,500],high:k=>k!=='whoa',show:(v,k)=>k==='whoa'?`${v.toFixed(2)} s`:k.startsWith('dyno')?boardGain(v):String(Math.round(v))},
  nev:{title:'Nev’s engine of the week',groups:()=>[],range:[-50,100],high:()=>true,show:v=>boardGain(v)}
};
function boardGain(v){return `${v>=.05?'+':v<=-.05?'−':''}${Math.abs(v).toFixed(1)}%`}
// The same engine for everyone, Monday to Sunday by the clock in Greenwich.
function boardWeek(now=Date.now()){return Math.floor((now/86400000+3)/7)}

// ---------- The player's own ----------
function boardMine(){let y=youYangsState(),k=kartState(),n=natsState(),b=natsBench(),best=y.best||{};
  return {karting:k?k.best:null,nats:n?n.bests:null,nev:b?b.week:null,yangs:{standingKilometre:best.standingKilometre&&best.standingKilometre.time,highSpeed:best.highSpeed&&best.highSpeed.peakSpeed,acceleration:best.acceleration&&best.acceleration.zeroTo200,
    cars:Object.values(y.carRecords||{}).map(r=>({id:r.carId,standingKilometre:r.best&&r.best.standingKilometre&&r.best.standingKilometre.time,highSpeed:r.best&&r.best.highSpeed&&r.best.highSpeed.peakSpeed,acceleration:r.best&&r.best.acceleration&&r.best.acceleration.zeroTo200}))}}}
// One driver's score on one board as {v, car}, or null. Anything missing or damaged simply isn't listed.
function boardScore(row,kind,key){let d=row&&row[kind],b=BOARDS[kind],num=v=>v===null||v===undefined||v===''?NaN:Number(v),v,car='';if(!d||typeof d!=='object')return null;
  if(kind==='karting')v=num(d[key]);
  else if(kind==='nev'){if(num(d.no)!==boardWeek())return null;v=num(d.gain)}
  else if(kind==='nats'){let x=d[key];if(!x||typeof x!=='object')return null;v=num(x.v);car=x.car}
  else{v=num(d[key]);let high=b.high(key),top=(Array.isArray(d.cars)?d.cars:[]).filter(c=>c&&num(c[key])>0).sort((p,q)=>high?num(q[key])-num(p[key]):num(p[key])-num(q[key]))[0];car=top&&top.id}
  if(!Number.isFinite(v)||v<b.range[0]||v>b.range[1])return null;let c=typeof car==='string'&&car?carById(car):null;return {v,car:c?c.name:''}}

// ---------- Everyone's ----------
let boardData=null,boardAskedAt=0,boardFailed=false,boardAt=null,boardUnsent=false;
function boardOnline(){return !!(socialData&&localStorage.getItem(QMB_RECOVERY_STORAGE))}
function boardReset(){boardData=null;boardAskedAt=0;boardFailed=false}
function boardTake(data){if(!data||!Array.isArray(data.boards))throw new Error('No boards.');boardData=data.boards.filter(r=>r&&/^[\w-]{1,40}$/.test(r.id)&&r.driver).map(r=>({...r,you:r.you===true,driver:r.you===true?String(r.driver):nameShown(String(r.driver),r.id)}))}
async function boardAsk(){if(!boardOnline()||Date.now()-boardAskedAt<BOARD_STALE)return;boardAskedAt=Date.now();try{boardTake(await callPaddock({action:'boards'}));boardFailed=false}catch{boardFailed=true;boardAskedAt=0}boardDraw()}
// A new best goes online with the next career save. This asks for one, once nothing is being played.
function boardNew(){boardUnsent=true}
function boardSend(){if(!boardUnsent||!boardOnline())return;boardUnsent=false;boardAskedAt=0;cloudSave(false)}
function boardKey(){return boardAt.at.join(' ')}
function boardRows(kind,key){let high=(BOARDS[kind].high||(()=>false))(key),me=boardMine(),name=socialData&&socialData.profile?socialData.profile.displayName:'You';
  let rows=(boardData||[]).filter(r=>!r.you).map(r=>({driver:r.driver,you:false,...boardScore(r,kind,key)})).concat({driver:name,you:true,...boardScore(me,kind,key)}).filter(r=>r.v!==undefined);
  return rows.sort((a,b)=>(high?b.v-a.v:a.v-b.v)||a.driver.localeCompare(b.driver))}

// ---------- The sheet ----------
function boardOpen(kind,at=[]){let b=BOARDS[kind];if(!b)return;boardAt={kind,at:b.groups(at[0]).map((g,i)=>g.some(([k])=>k===at[i])?at[i]:g[0][0])};
  // A mini game puts the rest of the page out of reach while it is open, this sheet included.
  let d=document.getElementById('carSheet');if(d)d.inert=false;openSheet(yySheetHead(b.title)+`<div id="boardBody">${boardBody()}</div>`);boardAsk()}
function boardPick(i,k){let b=BOARDS[boardAt.kind],at=boardAt.at.slice();at[i]=k;boardAt.at=b.groups(at[0]).map((g,j)=>g.some(([x])=>x===at[j])?at[j]:g[0][0]);boardDraw(`${i} ${k}`)}
function boardDraw(focus=''){let el=boardAt&&document.getElementById('boardBody');if(!el)return;el.innerHTML=boardBody();let b=focus&&el.querySelector(`[data-pick="${focus}"]`);if(b)b.focus({preventScroll:true})}
function boardBody(){let {kind,at}=boardAt,b=BOARDS[kind],key=boardKey(),rows=boardRows(kind,key),note=!boardOnline()?'Set up online saves in the Car Club to see everyone else.':boardFailed?'The paddock is not answering. Only yours is shown.':!boardData?'Getting the others...':'';
  return b.groups(at[0]).map((g,i)=>`<div class="tpTabs clubTabs boardTabs">${g.map(([k,label])=>`<button type="button" data-pick="${i} ${k}" aria-pressed="${at[i]===k}" onclick="boardPick(${i},'${k}')">${label}</button>`).join('')}</div>`).join('')
    +(rows.length?`<ol class="clubRows boardRows">${rows.map((r,i)=>`<li class="clubRow${r.you?' clubYou':''}"><span class="clubPlace">${i+1}</span><span><b>${esc(r.driver)}</b>${r.car||r.you?`<small>${[r.car?esc(r.car):'',r.you?'You':''].filter(Boolean).join(' · ')}</small>`:''}</span><span class="clubFigure">${b.show(r.v,key)}</span></li>`).join('')}</ol>`:!note||note.startsWith('Set')?'<p class="muted">Nobody yet.</p>':'')+(note?`<p class="muted small">${note}</p>`:'')}
function boardButton(kind,label='Leaderboard',at=''){return `<button type="button" class="btn secondary" onclick="boardOpen('${kind}'${at?`,['${at}']`:''})">${label}</button>`}
