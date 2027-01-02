// Keeps the screen on while racing or watching, so it doesn't go dark mid-run. Classic script: loads after one-copy.js, before the inline game script.
// Only at a race night, the You Yangs, Avalon, on a kart track or in an event at the Nationals. The choice is kept on this device, not in the save, and is on until it's switched off.
// Untouched for AWAKE_IDLE with no run going, or AWAKE_RUNNING with one, the phone may sleep as usual, so a forgotten game doesn't flatten the battery.
const AWAKE_CHOICE='qmb_keep_awake',AWAKE_IDLE=10*60*1000,AWAKE_RUNNING=30*60*1000,AWAKE_RETRY=30*1000;
let awakeLock=null,awakeAsking=false,awakeRefusedAt=-Infinity,awakeTouchedAt=Date.now();
function awakeAble(){return !!(navigator.wakeLock&&navigator.wakeLock.request)}
function awakeOn(){return localStorage.getItem(AWAKE_CHOICE)!=='off'}
function awakeRunning(){return !!(liveRun&&!liveRun.finished||yyRun&&!yyRun.finished||watchRaceActive||watchAllMode)}
function awakeAtRaces(){return !!document.querySelector('.kart')||!!document.querySelector('.natsEvent')||hasEventSession()&&state.screen==='currentEvent'||state.screen==='youYangs'&&youYangsState().entered||state.screen==='avalon'&&!!avSession()||state.screen==='sponsor'&&!!sponsorSession()}
function awakeWanted(){return awakeAble()&&awakeOn()&&!document.hidden&&!copyStale()&&(awakeRunning()||awakeAtRaces())&&Date.now()-awakeTouchedAt<(awakeRunning()?AWAKE_RUNNING:AWAKE_IDLE)}
// The browser lets go of the screen by itself whenever the game is hidden, and may refuse when the battery is low.
async function awakeCheck(){let want=awakeWanted();if(!want){let held=awakeLock;awakeLock=null;if(held)await held.release().catch(()=>{});return}
  if(awakeLock||awakeAsking||Date.now()-awakeRefusedAt<AWAKE_RETRY)return;awakeAsking=true;
  try{let lock=await navigator.wakeLock.request('screen');if(!awakeWanted())await lock.release();else{awakeLock=lock;lock.addEventListener('release',()=>{if(awakeLock===lock)awakeLock=null})}}catch{awakeRefusedAt=Date.now()}finally{awakeAsking=false}}
function awakeWatch(){for(const e of ['pointerdown','keydown'])document.addEventListener(e,()=>{awakeTouchedAt=Date.now()},{passive:true});document.addEventListener('visibilitychange',()=>{if(!document.hidden)awakeTouchedAt=Date.now();awakeCheck()});setInterval(awakeCheck,1000)}
function awakeSet(on){localStorage.setItem(AWAKE_CHOICE,on?'on':'off');awakeRefusedAt=-Infinity;awakeCheck()}
function renderAwakePanel(){let box=document.getElementById('awakePanel');if(box)box.innerHTML=awakeAble()?`<div class="settingsSaves"><h3>Screen</h3><label class="phoneTick"><input type="checkbox" id="awakeBox" ${awakeOn()?'checked':''} onchange="awakeSet(this.checked)"><span>Keep the screen on at the races</span></label></div>`:''}
