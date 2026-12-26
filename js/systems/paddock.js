// Paddock news: what other online drivers have been running, on the Start Line. Classic script: loads after karts.js, before the inline game script.
// Read from the qmb-paddock online function with the player's own recovery code. Nothing here is in the save, and with no
// connection or no online garage there is simply no card.
const PADDOCK={url:'https://elebvltrvcqqyyjwwydi.supabase.co/functions/v1/qmb-paddock',shown:3,staleMs:300000};
const PADDOCK_TRACKS={heathcote_legal:'Heathcote',calder_test:'Calder',mildura_regional:'Mildura',state_grudge:'Grudge Night',bend_open:'The Bend',sydney_challenge:'Sydney'};
let paddockNews=[],paddockAskedAt=0;
async function callPaddock(payload){let recoveryCode=localStorage.getItem(QMB_RECOVERY_STORAGE);if(!recoveryCode)throw new Error('No online garage.');
  let res=await fetch(PADDOCK.url,{method:'POST',headers:{'Content-Type':'application/json','apikey':QMB_PUBLISHABLE_KEY},body:JSON.stringify({...payload,recoveryCode})}),data=await res.json();
  if(!res.ok)throw new Error(data.error||'The paddock is not answering.');return data}
async function paddockRecordRace(race){try{return !!(await callPaddock({action:'recordRace',race})).recorded}catch{return false}}
async function paddockRefresh(force=false){if(!socialData||(!force&&(state.screen!=='home'||document.hidden||Date.now()-paddockAskedAt<PADDOCK.staleMs)))return;
  paddockAskedAt=Date.now();try{let data=await callPaddock({action:'news'}),next=Array.isArray(data.news)?data.news:[],changed=JSON.stringify(next)!==JSON.stringify(paddockNews);paddockNews=next;if(changed&&state.screen==='home'&&!raceFocus)render()}catch{}}
function paddockWhen(iso,now=new Date()){let d=new Date(iso),day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),ago=Math.round((day(now)-day(d))/86400000);return ago<=0?'Today':ago===1?'Yesterday':d.toLocaleDateString('en-AU',{weekday:'long'})}
// Anyone who has just gone quicker than you comes first, then the latest.
function paddockLines(){return paddockNews.filter(n=>n&&Number(n.elapsed_time)>0&&n.ran_at).sort((a,b)=>(b.beat_you?1:0)-(a.beat_you?1:0)||new Date(b.ran_at)-new Date(a.ran_at)).slice(0,PADDOCK.shown)}
function paddockNewsHtml(){let rows=socialData?paddockLines():[];if(!rows.length)return '';
  return `<section class="card paddockCard" aria-label="Paddock news"><h2>Paddock news</h2><ul>${rows.map(n=>{let track=PADDOCK_TRACKS[n.event_id],tag=n.beat_you?'<span class="pill paddockBeat">Beat your best</span>':n.personal_best?'<span class="pill">New best</span>':'';
    return `<li><span><b>${esc(n.driver)}</b> ran <b>${Number(n.elapsed_time).toFixed(2)}</b>${track?` at ${track}`:''}<small>${esc(n.car_name)} · ${paddockWhen(n.ran_at)}</small></span>${tag}</li>`}).join('')}</ul></section>`}
