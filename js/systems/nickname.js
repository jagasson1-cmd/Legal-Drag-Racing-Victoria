// Helps drivers still called "Driver" and a code to pick a nickname. Classic script: loads after car-club.js, before the inline game script.
// Asked once a visit at most, on the Start Line or in the Car Club with nothing else open. The answer is kept on this device for that garage, not in the save.
const NICK_ANSWER='qmb_nickname_answer',NICK_WAIT=7*24*60*60*1000;
let nickAsked=false,nickBusy=false;
function nickDefault(name){return /^Driver( [0-9A-F]{4})?$/.test(String(name||'').trim())}
function nickAnswer(){try{let a=JSON.parse(localStorage.getItem(NICK_ANSWER));return a&&a.who===socialData.profile.friendCode?a:null}catch{return null}}
function nickDue(){if(!socialData||!socialData.profile||!(nickDefault(socialData.profile.displayName)||nameRude(socialData.profile.displayName)))return false;let a=nickAnswer();return !a||a.until!=='never'&&!(Number(a.until)>Date.now())}
function nickMaybe(){if(nickAsked||!nickDue()||!['home','social'].includes(state.screen)||!garageSceneQuiet()||garageScene.active()||panelOpen()||copyStale())return false;nickAsked=true;nickOpen();return true}
function nickOpen(change=false){let now=socialData.profile.displayName;openSheet(`<div class="settingsHead"><h2 id="carSheetTitle">${change?'Change your nickname':'Add your nickname?'}</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div>${change?'':`<p>Everyone else sees you as <b>${esc(nameShown(now,''))}</b>.</p>`}<input class="select nickInput" id="nickInput" maxlength="20" autocomplete="off" placeholder="Your nickname" aria-label="Your nickname" aria-describedby="nickNote" value="${change?esc(now):''}" onkeydown="if(event.key==='Enter')nickSave()"><p class="small muted" id="nickNote" role="status">A nickname, not your real name.${change?'':' You can change it in the Car Club.'}</p><button class="btn nickSave" id="nickSave" onclick="nickSave()">${change?'Save':'Add it now'}</button>${change?'':'<div class="adDo nickDo"><button class="btn secondary" onclick="nickLater()">Remind me in a week</button><button class="btn secondary" onclick="nickNever()">Never</button></div>'}`)}
function nickKeep(until){localStorage.setItem(NICK_ANSWER,JSON.stringify({who:socialData.profile.friendCode,until}));closeCarSheet()}
function nickLater(){nickKeep(Date.now()+NICK_WAIT)}
function nickNever(){nickKeep('never')}
function nickClean(v){return String(v||'').replace(/[<>]/g,'').replace(/\s+/g,' ').trim().slice(0,20)}
function nickTaken(name){let n=name.toLowerCase();return [...grudgeBoard.drivers,...(clubRows||[]).filter(r=>!r.you)].some(d=>String(d.driver).toLowerCase()===n)}
async function nickSave(){let input=document.getElementById('nickInput'),note=document.getElementById('nickNote'),button=document.getElementById('nickSave');if(!input||nickBusy)return;let name=nickClean(input.value),say=t=>{note.textContent=t;note.className='small warning'};
  if(name.length<2)return say('Two letters or more.');if(nickDefault(name))return say('Pick something that\u2019s yours.');if(nameRude(name))return say('Keep it clean. Try another.');if(nickTaken(name))return say('Someone already has that one.');
  nickBusy=true;button.disabled=true;let data=await socialRequest({action:'profile',displayName:name});nickBusy=false;button.disabled=false;if(!data)return say('That didn\u2019t save. Try again.');closeCarSheet();render()}
