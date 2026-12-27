// Optional phone messages. The game asks once, after a grudge race, and the phone's own question only follows a Yes. Classic script: loads after grudges.js, before the inline game script.
// Nothing shows unless the server offers it (`phone` on the paddock board). The choice is kept on this device, not in the save. The messages are in sw.js.
const PHONE_CHOICE='qmb_phone_messages',PHONE_ASKED='qmb_phone_asked';
let phoneOffer=null,phoneBusy=false,phoneNote='',phoneSyncedAs='';
function phoneChoice(){try{let c=JSON.parse(localStorage.getItem(PHONE_CHOICE));return c&&(c.grudge===true||c.best===true)?{grudge:c.grudge===true,best:c.best===true}:null}catch{return null}}
function phoneIsPhone(){return mediaMatches('(hover: none) and (pointer: coarse)')}
function phoneAble(){return phoneIsPhone()&&!!navigator.serviceWorker&&typeof PushManager==='function'&&typeof Notification==='function'}
// The phone's own time zone, sent each visit, so messages keep to daytime wherever the player is.
function phoneZone(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||null}catch{return null}}
function phoneBlocked(){return typeof Notification==='function'&&Notification.permission==='denied'}
async function phoneCurrent(){let reg=await navigator.serviceWorker.getRegistration('./');return {reg,sub:reg?await reg.pushManager.getSubscription():null}}
function phoneKeyBytes(key){return Uint8Array.from(atob(key.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
function phoneSameKey(sub,key){let has=sub.options&&sub.options.applicationServerKey;return !has||String(new Uint8Array(has))===String(phoneKeyBytes(key))}

// From every board. Once per visit, a phone that is on is confirmed with the server; one the player has since blocked goes back to off.
function phoneTake(data){let p=data&&data.phone;phoneOffer=p&&typeof p.key==='string'&&/^[\w-]{87}$/.test(p.key)?{key:p.key,test:p.test===true}:null;renderPhonePanel();return phoneSync()}
async function phoneSync(){let choice=phoneChoice(),code=localStorage.getItem(QMB_RECOVERY_STORAGE);if(!phoneOffer||!choice||!phoneAble()||!code||phoneBusy||phoneSyncedAs===code)return;phoneSyncedAs=code;
  try{let {sub}=await phoneCurrent();if(!sub||Notification.permission!=='granted'||!phoneSameKey(sub,phoneOffer.key))await phoneOff();else await callPaddock({action:'phoneOn',device:sub.toJSON(),zone:phoneZone(),...choice})}catch{}renderPhonePanel()}

async function phoneSet(choice){if(phoneBusy||!phoneOffer||!phoneAble())return;phoneBusy=true;phoneNote='';let kept=phoneChoice();
  // The phone only allows its own question straight after a tap, so that comes before anything else.
  try{if(!choice.grudge&&!choice.best){await phoneOff();return}
    if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){phoneNote=phoneBlocked()?'':'No worries. Nothing was turned on.';return}
    renderPhonePanel();await navigator.serviceWorker.register('sw.js',{scope:'./'});let reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
    if(sub&&!phoneSameKey(sub,phoneOffer.key)){await sub.unsubscribe();sub=null}
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:phoneKeyBytes(phoneOffer.key)});
    await callPaddock({action:'phoneOn',device:sub.toJSON(),zone:phoneZone(),...choice});localStorage.setItem(PHONE_CHOICE,JSON.stringify(choice));phoneSyncedAs=localStorage.getItem(QMB_RECOVERY_STORAGE)}
  catch{if(!kept)await phoneOff();phoneNote='That didn\u2019t work. Try again later.'}
  finally{phoneBusy=false;renderPhonePanel()}}
// Off means gone: the server forgets this phone, the phone drops its address and the message script is removed. Works even if the server can't be reached.
async function phoneOff(code=localStorage.getItem(QMB_RECOVERY_STORAGE)){localStorage.removeItem(PHONE_CHOICE);phoneSyncedAs='';if(!navigator.serviceWorker)return;
  try{let {reg,sub}=await phoneCurrent();if(sub){if(code)await callPaddock({action:'phoneOff',endpoint:sub.endpoint},code).catch(()=>{});await sub.unsubscribe()}if(reg)await reg.unregister()}catch{}}

// ---- Settings ----
function renderPhonePanel(){let box=document.getElementById('phonePanel');if(box)box.innerHTML=phonePanelHtml()}
function phonePanelHtml(){if(!phoneOffer||!phoneIsPhone())return '';let head='<h3>Phone messages</h3>',c=phoneChoice()||{grudge:false,best:false},wrap=x=>`<div class="settingsSaves phoneMessages">${head}${x}</div>`;
  if(!phoneAble())return isAppleMobile()&&!runningInstalled()?wrap('<p class="muted">Put the game on your Home Screen first. iPhones only allow messages from there.</p>'):'';
  if(phoneBlocked())return wrap('<p class="muted">Blocked in your phone\u2019s settings. Allow notifications there first.</p>');
  let tick=(k,label)=>`<label class="phoneTick"><input type="checkbox" id="phone_${k}" ${c[k]?'checked':''} ${phoneBusy?'disabled':''} onchange="phoneTicked('${k}',this.checked)"><span>${label}</span></label>`;
  return wrap(`<p class="muted">One a day at most. Nothing overnight.</p>${tick('grudge','Someone races my car')}${tick('best','Someone beats my best time')}${phoneNote?`<p class="warning" role="status">${phoneNote}</p>`:''}${phoneOffer.test&&phoneChoice()?'<button class="btn secondary" onclick="phoneTest()">Send a test</button>':''}`)}
function phoneTicked(k,on){return phoneSet({...(phoneChoice()||{grudge:false,best:false}),[k]:on})}
async function phoneTest(){try{let r=await callPaddock({action:'phoneTest'});phoneNote=r.sent?'Sent.':'Nothing was sent.'}catch(err){phoneNote='That didn\u2019t work. Try again later.'}renderPhonePanel()}

// ---- Asking, once, on the report of a grudge race ----
function phoneAskHtml(){return grudgeSlip&&phoneOffer&&phoneAble()&&!phoneChoice()&&Notification.permission!=='denied'&&!localStorage.getItem(PHONE_ASKED)?`<div class="grudgeSlip" id="phoneAsk"><b>Want to know when someone comes for you?</b><p class="muted">A message on your phone, one a day at most. Change it any time in Settings.</p><div class="grudgeLines"><button type="button" class="btn" onclick="phoneAnswer(true)">Yes</button><button type="button" class="btn secondary" onclick="phoneAnswer(false)">Not now</button></div></div>`:''}
async function phoneAnswer(yes){localStorage.setItem(PHONE_ASKED,'1');let say=x=>{let box=document.getElementById('phoneAsk');if(box)box.outerHTML=x?`<p class="small muted" id="phoneAsk" role="status">${x}</p>`:''};if(!yes)return say('');
  await phoneSet({grudge:true,best:true});say(phoneChoice()?'Done. We\u2019ll let you know.':phoneNote||'Nothing was turned on. It\u2019s in Settings if you change your mind.')}
// Tapping a message while the game is already open brings the news up to date.
if(typeof navigator!=='undefined'&&navigator.serviceWorker&&navigator.serviceWorker.addEventListener)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='paddock')paddockRefresh(true)});
