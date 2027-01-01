// Big windows scale up: text, buttons and panels grow together as a computer window does. Classic script: loads before the inline game script.
// Presentation only. It sets --z, which css/computer.css uses; phones, laptops and half-width windows stay at 1.
const WINDOW_FIT={wide:1400,tall:860,most:2};
function windowScale(w,h){return Math.round(Math.max(1,Math.min(WINDOW_FIT.most,w/WINDOW_FIT.wide,h/WINDOW_FIT.tall))*100)/100||1}
function fitWindow(){let root=document.documentElement;if(root&&root.style&&root.style.setProperty)root.style.setProperty('--z',String(windowScale(innerWidth,innerHeight)))}
window.addEventListener('resize',fitWindow);fitWindow();
