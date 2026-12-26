// Paddock stories: word of something special another online driver has just done. Classic script: loads after grudges.js, before the inline game script.
// The server only passes on a code from its own list; the wording is here. Places a player hasn't been invited to yet are never named. Nothing here is in the save.
const STORY_OUTBOX='qmb_story_outbox',STORY_READ='qmb_story_read',STORY_SPEEDS=[250,275,300,350];
let paddockStories=[],storyPopped=false,storySending=false;
function storyKnows(place){let p=state.specialEventPrestige||{};return place==='yangs'?!!(p.youYangs&&p.youYangs.invited):!!(p.avalon&&(p.avalon.invites>0||p.avalon.visits>0))}
// What follows the driver's name, or '' for a code this version doesn't know.
function storyText(code){let [kind,what]=String(code).split(/_(.*)/s),n=Number(what);
  if(kind==='pass'&&n>=9&&n<=13)return `just ran their first ${n}.`;
  if(kind==='legend'){let s=specialCar(what),c=s&&s.legend&&carById(what);return c?`beat a ${s.name||c.name}.`:''}
  if(code==='grudge_3')return 'has won three grudges on the trot.';
  if(code==='willowbank_win')return 'won at Willowbank.';
  if(kind!=='yangs'&&kind!=='avalon')return '';
  let known=storyKnows(kind);
  if(what==='invite')return known?`got the call from ${kind==='avalon'?'Avalon':'the You Yangs'}.`:'got a letter. Won\u2019t say who from.';
  if(kind==='yangs'&&STORY_SPEEDS.includes(n))return known?`just pulled ${n} at the You Yangs.`:`did ${n} somewhere. Nobody\u2019s saying where.`;
  if(kind==='avalon'&&n>=3&&n<=5)return known?`beat ${n===5?'all five':n+' of 5'} at Avalon.`:'came home with a grin and dust on the car.';
  return ''}
// The bigger the feat, the higher the number. Only decides which one gets the message.
const STORY_RANK=['pass_13','pass_12','pass_11','yangs_invite','grudge_3','legend','avalon_invite','yangs_250','pass_10','willowbank_win','yangs_275','avalon_3','yangs_300','avalon_4','pass_9','yangs_350','avalon_5'];
function storyRank(s){return STORY_RANK.indexOf(s.code.startsWith('legend_')?'legend':s.code)}
function storyTake(data){paddockStories=namesClean(data&&Array.isArray(data.stories)?data.stories:[]).filter(s=>s&&typeof s.code==='string'&&s.driver&&s.at&&Number.isFinite(Number(s.id))&&storyText(s.code))}
function storyLines(){return paddockStories.slice().sort((a,b)=>Number(b.id)-Number(a.id)).slice(0,2)}
function storyRow(s){let car=carById(s.car_id);return `<li><span>${grudgeDriver(s.driver_id)?`<button type="button" class="driverLink" onclick="openCallOut('${s.driver_id}')">${esc(s.driver)}</button>`:`<b>${esc(s.driver)}</b>`} ${esc(storyText(s.code))}<small>${car?esc(car.name)+' \u00b7 ':''}${paddockWhen(s.at)}</small></span></li>`}

// One message a visit, for the best of what's new. Reading it counts the rest as heard: they are in Paddock news.
function storyMessage(){if(storyPopped)return null;let read=Number(localStorage.getItem(STORY_READ))||0,fresh=paddockStories.filter(s=>Number(s.id)>read);if(!fresh.length)return null;
  let s=fresh.reduce((a,b)=>storyRank(b)>storyRank(a)||storyRank(b)===storyRank(a)&&Number(b.id)>Number(a.id)?b:a);
  return {type:'paddock',story:s.id,title:'Word in the paddock',message:`${s.driver} ${storyText(s.code)}`,icon:'🏁'}}
function storyMarkRead(){storyPopped=true;localStorage.setItem(STORY_READ,String(Math.max(Number(localStorage.getItem(STORY_READ))||0,...paddockStories.map(s=>Number(s.id)))))}

// ---- Telling the others ---- Kept on the device until the server has it; sending one twice changes nothing there. Passes, grudges and Willowbank are worked out by the server.
function storyOutbox(){try{let a=JSON.parse(localStorage.getItem(STORY_OUTBOX));return Array.isArray(a)?a.filter(x=>x&&x.code):[]}catch{return []}}
function storyTell(code,carId=null){if(!localStorage.getItem(QMB_RECOVERY_STORAGE)||!storyText(code))return;let box=storyOutbox();if(!box.some(x=>x.code===code))localStorage.setItem(STORY_OUTBOX,JSON.stringify([...box,{code,carId}].slice(-20)));storySend()}
async function storySend(){if(storySending||!socialData)return;storySending=true;try{for(let x;(x=storyOutbox()[0]);){await callPaddock({action:'story',...x});localStorage.setItem(STORY_OUTBOX,JSON.stringify(storyOutbox().filter(y=>y.code!==x.code)))}}catch{}finally{storySending=false}}
// Only a mark not passed before, and only the highest of them.
function storySpeed(was,now,car){let hit=STORY_SPEEDS.filter(v=>now>=v&&!(was>=v)).pop();if(hit)storyTell('yangs_'+hit,car&&car.id)}
