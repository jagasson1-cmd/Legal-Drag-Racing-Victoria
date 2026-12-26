// One copy of the game at a time. The installed app, a browser tab and a second window all share this device's save and recovery code, so an old copy left open
// could write its own career over a newer one, on the device and online. The copy last looked at is the one playing; any other stops saving until it is
// opened again, when it starts from the newest save. Classic script: loads before the inline game script. Nothing here is in the save.
const COPY_PLAYING='qmb_copy_playing';
const copyId=Date.now().toString(36)+'-'+performance.now().toString(36).replace('.','');
function copyClaim(){try{localStorage.setItem(COPY_PLAYING,copyId)}catch{}}
function copyStale(){let playing=localStorage.getItem(COPY_PLAYING);return !!playing&&playing!==copyId}
// Reloading is how a copy takes over: it reads the newest save instead of carrying on with what it had.
function copyTakeOver(){copyClaim();location.reload()}
// Two windows side by side: the one not being played says so. It can't be closed with Escape, as nothing done behind it would be kept.
function copyShow(){let d=document.getElementById('copyDialog');if(!d||!d.showModal)return;if(copyStale()&&!document.hidden){if(!d.open)d.showModal()}else if(d.open)d.close()}
function copyWatch(){copyClaim();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&copyStale())copyTakeOver()});
  window.addEventListener('pageshow',e=>{if(e.persisted&&copyStale())copyTakeOver()});
  window.addEventListener('storage',e=>{if(e.key===COPY_PLAYING)copyShow()})}
