// Paddock news: what other online drivers have been running, on the Start Line. Classic script: loads after karts.js, before the inline game script.
// Read from the qmb-paddock online function with the player's own recovery code. Nothing here is in the save, and with no
// connection or no online garage there is simply no card.
const PADDOCK={url:'https://elebvltrvcqqyyjwwydi.supabase.co/functions/v1/qmb-paddock',shown:3,staleMs:300000};
const PADDOCK_TRACKS={heathcote_legal:'Heathcote',calder_test:'Calder',mildura_regional:'Mildura',state_grudge:'Grudge Night',bend_open:'The Bend',sydney_challenge:'Sydney',willowbank_shootout:'Willowbank'};
let paddockNews=[],paddockAskedAt=0;
async function callPaddock(payload,recoveryCode=localStorage.getItem(QMB_RECOVERY_STORAGE)){if(!recoveryCode)throw new Error('No online garage.');
  let res=await fetch(PADDOCK.url,{method:'POST',headers:{'Content-Type':'application/json','apikey':QMB_PUBLISHABLE_KEY},body:JSON.stringify({...payload,recoveryCode})}),data=await res.json();
  if(!res.ok)throw new Error(data.error||'The paddock is not answering.');return data}
async function paddockRecordRace(race){try{return !!(await callPaddock({action:'recordRace',race})).recorded}catch{return false}}
async function paddockRefresh(force=false){if(!socialData||(!force&&(document.hidden||Date.now()-paddockAskedAt<PADDOCK.staleMs)))return;
  paddockAskedAt=Date.now();try{grudgeSend();let data=await callPaddock({action:'board'}),next=namesClean(Array.isArray(data.news)?data.news:[]),seen=JSON.stringify([paddockNews,grudgeBoard,paddockStories]);paddockNews=next;grudgeTakeBoard(data);storyTake(data);storySend();phoneTake(data);let changed=JSON.stringify([paddockNews,grudgeBoard,paddockStories])!==seen;if(changed&&!raceFocus)state.screen==='home'?render():updateGuidanceNotification()}catch{}}
function paddockWhen(iso,now=new Date()){let d=new Date(iso),day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),ago=Math.round((day(now)-day(d))/86400000);return ago<=0?'Today':ago===1?'Yesterday':d.toLocaleDateString('en-AU',{weekday:'long'})}
// Anyone who has just gone quicker than you comes first, then the latest.
// A run already told as a story isn't listed twice. Four lines at most, two of them stories.
function paddockLines(told=[]){let same=n=>told.some(s=>s.code.startsWith('pass_')&&s.driver_id===n.driver_id&&paddockWhen(s.at)===paddockWhen(n.ran_at));return paddockNews.filter(n=>n&&!same(n)&&Number(n.elapsed_time)>0&&n.ran_at).sort((a,b)=>(b.beat_you?1:0)-(a.beat_you?1:0)||new Date(b.ran_at)-new Date(a.ran_at)).slice(0,Math.min(PADDOCK.shown,4-told.length))}
function paddockNewsHtml(){let told=socialData?storyLines():[],rows=socialData?paddockLines(told):[],waiting=socialData?grudgeOpen():[];if(!socialData||!rows.length&&!told.length&&!grudgeBoard.drivers.length)return '';
  return `<section class="card paddockCard" id="paddockCard" tabindex="-1" aria-label="Paddock news"><div class="paddockHead"><h2>Paddock news</h2>${grudgeBoard.drivers.length?'<button type="button" class="btn secondary" onclick="openGrudgeList()">Call someone out</button>':''}</div><ul>${waiting.map(g=>`<li><span><b>${esc(g.driver)}</b> is waiting<small>${esc((carById(g.car&&g.car.id)||{}).name||'')} · Your next race night</small></span><span class="pill paddockBeat">Grudge</span></li>`).join('')}${told.map(storyRow).join('')}${rows.map(n=>{let track=PADDOCK_TRACKS[n.event_id],tag=n.beat_you?'<span class="pill paddockBeat">Beat your best</span>':n.personal_best?'<span class="pill">New best</span>':'';
    return `<li><span>${grudgeDriver(n.driver_id)?`<button type="button" class="driverLink" onclick="openCallOut('${n.driver_id}')">${esc(n.driver)}</button>`:`<b>${esc(n.driver)}</b>`} ran <b>${Number(n.elapsed_time).toFixed(2)}</b>${track?` at ${track}`:''}<small>${esc(builtCarName(n.car_name))} · ${paddockWhen(n.ran_at)}</small></span>${tag}</li>`}).join('')}</ul></section>`}
// Being beaten also comes as an in-game message, once per driver per day. Which ones have been read is kept on this device, not in the save.
const PADDOCK_READ='qmb_paddock_read';
function paddockRead(){try{let a=JSON.parse(localStorage.getItem(PADDOCK_READ));return Array.isArray(a)?a:[]}catch{return []}}
function paddockKey(n){return n.driver+'|'+new Date(n.ran_at).toLocaleDateString('en-CA')}
function paddockMessage(){if(!socialData)return null;let grudge=grudgeMessage();if(grudge)return grudge;let read=new Set(paddockRead()),fresh=paddockNews.filter(n=>n&&n.beat_you&&n.ran_at&&!read.has(paddockKey(n)));if(!fresh.length)return storyMessage();
  let n=fresh[0],track=PADDOCK_TRACKS[n.event_id],others=fresh.length-1;
  return {type:'paddock',title:'Your best has been beaten',message:`${n.driver} ran ${Number(n.elapsed_time).toFixed(2)}${track?` at ${track}`:''}.${others?` ${others} other${others===1?'':'s'} got you too.`:''}`,icon:'🏁',keys:fresh.map(paddockKey)}}
function paddockMarkRead(note){if(note.story)return storyMarkRead();if(note.grudge)return void grudgeRead(note.grudge);localStorage.setItem(PADDOCK_READ,JSON.stringify([...paddockRead(),...note.keys].slice(-40)))}
function paddockOpenNews(note){if(note.grudge)return openGrudgeResult(note.grudge);paddockMarkRead(note);show('home');let card=document.getElementById('paddockCard');if(card){card.scrollIntoView({block:'center'});card.focus({preventScroll:true})}}
