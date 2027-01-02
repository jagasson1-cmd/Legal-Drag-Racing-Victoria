// The Car Club page: one ladder of every online driver who has raced, five ways, then the player's own garage settings behind a button. Classic script: loads after stories.js, before the inline game script.
// The ladder comes from qmb-paddock with each driver's cars as last saved online. What those cars are worth is worked out here with the game's own valuation, so it matches the Sell page.
const CLUB_TABS=[['quickest','Quickest'],['power','Power'],['respect','Respect'],['grudges','Grudges'],['worth','Net worth']];
let clubRows=null,clubError=false,clubTab='quickest',clubFriends=false,clubGarage=false,clubAskedAt=0;
function clubNumber(v){return v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v):0}
function clubWorth(money,cars){return clubNumber(money)+cars.reduce((sum,c)=>sum+estimateCarValue(c).privateValue,0)}
function clubTake(data){if(!data||!Array.isArray(data.ladder))throw new Error('No ladder.');
  clubRows=data.ladder.filter(r=>r&&/^[\w-]{1,40}$/.test(r.id)&&r.driver&&clubNumber(r.best_et)>0).map(r=>{let me=r.you===true,cars=me?(state.owned||[]).map(c=>{let x=clone(c);calculateBuildEffects(x);return x}):(Array.isArray(r.garage)?r.garage:[]).map(clubCar).filter(Boolean);
    return {id:r.id,driver:me?String(r.driver):nameShown(String(r.driver),r.id),you:me,friend:r.friend===true,best:clubNumber(r.best_et),bestCar:builtCarName(String(r.best_car||'')),respect:me?state.respect:clubNumber(r.respect),wins:clubNumber(r.wins),races:clubNumber(r.races),won:clubNumber(r.grudges_won),lost:clubNumber(r.grudges_lost),worth:clubWorth(me?state.money:r.money,cars),cars:cars.length,power:clubPower(cars),carId:me?(state.car&&state.car.id):r.car_id}})}
function clubCar(copy){let c=grudgeCar(copy);if(!c)return null;let et=clubNumber(copy.bestET),scene=clubNumber(copy.sceneValueBase);c.bestET=et>=5&&et<=40?et:null;c.sceneValueBase=Math.max(0,Math.min(20,scene));return c}
function clubReset(){boardReset();clubRows=null;clubError=false;clubFriends=false;clubGarage=false;clubAskedAt=0}
async function clubRefresh(){if(!socialData||!localStorage.getItem(QMB_RECOVERY_STORAGE))return;clubAskedAt=Date.now();let was=JSON.stringify([clubRows,clubError]);try{clubTake(await callPaddock({action:'ladder'}));clubError=false}catch{clubError=true}if(JSON.stringify([clubRows,clubError])!==was)clubDraw()}
function clubDraw(){if(state.screen==='social'&&!clubGarage)document.getElementById('screen').innerHTML=social()}
function clubShow(tab){clubTab=tab;clubDraw()}
function clubOnlyFriends(){clubFriends=!clubFriends;clubDraw()}
function clubOpenGarage(open){clubGarage=open;recoveryCodeRevealed=false;document.getElementById('screen').innerHTML=social();if(!open)clubRefresh()}

// The most powerful car a driver owns. An engine swap is its owner's to tell, so that car is passed over; with nothing else to show, the power is a question mark and they go last.
function clubPower(cars){let shown=cars.filter(c=>rivalPower(c.id,c.power)).sort((a,b)=>b.power-a.power)[0];return shown?{hp:Math.round(shown.power),car:shown.name}:cars.length?{hp:0,car:cars[0].name}:null}
function clubPowerText(r){return !r.power?'–':r.power.hp?r.power.hp+' hp':'? hp'}
// In order, best first. Power leaves out anyone with no car. Grudges only lists drivers who have settled one.
function clubSorted(){let rows=(clubRows||[]).filter(r=>!clubFriends||r.friend||r.you),name=(a,b)=>a.driver.localeCompare(b.driver);
  if(clubTab==='power')return rows.filter(r=>r.power).sort((a,b)=>b.power.hp-a.power.hp||name(a,b));
  if(clubTab==='respect')return rows.sort((a,b)=>b.respect-a.respect||name(a,b));
  if(clubTab==='grudges')return rows.filter(r=>r.won+r.lost).sort((a,b)=>b.won-a.won||a.lost-b.lost||name(a,b));
  if(clubTab==='worth')return rows.sort((a,b)=>b.worth-a.worth||name(a,b));
  return rows.sort((a,b)=>a.best-b.best||name(a,b))}
function clubCarName(r){let c=carById(r.carId);return c?c.name:'No car'}
function clubCell(r){return clubTab==='power'?[r.power.car,clubPowerText(r)]:clubTab==='respect'?[`${r.wins} win${r.wins===1?'':'s'}`,Math.round(r.respect)]:clubTab==='grudges'?[clubCarName(r),`${r.won}\u2013${r.lost}`]:clubTab==='worth'?[`${r.cars} car${r.cars===1?'':'s'}`,fmt(r.worth)]:[r.bestCar,r.best.toFixed(2)]}
function clubLadderHtml(){if(!clubRows)return `<p class="muted">${clubError?'The paddock is not answering.':'Getting the times...'}</p>${clubError?'<button class="btn secondary" onclick="clubRefresh()">Try again</button>':''}`;
  let rows=clubSorted(),group=null;if(!rows.length)return `<p class="muted">${clubTab==='grudges'?'No grudges settled yet.':'Nobody has raced yet.'}</p>`;
  return `<ol class="clubRows">${rows.map((r,i)=>{let [small,big]=clubCell(r),g=clubTab==='quickest'?Math.floor(r.best):null,head=g!==null&&g!==group?`<li class="clubClass">${g}s</li>`:'';group=g;
    return head+`<li><button type="button" class="clubRow${r.you?' clubYou':''}" onclick="clubDriver('${esc(r.id)}')"><span class="clubPlace">${i+1}</span><span><b>${esc(r.driver)}</b><small>${esc(small)}${r.you?' \u00b7 You':''}</small></span><span class="clubFigure">${esc(String(big))}</span></button></li>`}).join('')}</ol>`}

// One driver, next to you.
function clubDriver(id){let r=(clubRows||[]).find(x=>x.id===id),me=(clubRows||[]).find(x=>x.you);if(!r)return;let d=grudgeDriver(r.id),lines=x=>[x.best.toFixed(2),x.bestCar,Math.round(x.respect),`${x.wins} of ${x.races}`,`${x.won}\u2013${x.lost}`,fmt(x.worth),clubPowerText(x),clubCarName(x)],labels=['Best time','In','Respect','Races won','Grudges','Net worth','Most power','Driving'],theirs=lines(r),yours=me&&!r.you?lines(me):null;
  openSheet(`<div class="settingsHead"><h2 id="carSheetTitle">${esc(r.driver)}</h2><button class="gearBtn" type="button" onclick="closeCarSheet()" aria-label="Close" autofocus>×</button></div>${carById(r.carId)?`<div class="adPhoto">${carArt(r.carId)}</div>`:''}<table class="clubVs">${yours?`<thead><tr><td></td><th scope="col">${esc(r.driver)}</th><th scope="col">You</th></tr></thead>`:''}<tbody>${labels.map((k,i)=>`<tr><th scope="row">${k}</th><td>${esc(String(theirs[i]))}</td>${yours?`<td>${esc(String(yours[i]))}</td>`:''}</tr>`).join('')}</tbody></table>${d?`<div class="adDo adOne"><button class="btn" onclick="openCallOut('${d.id}')">Call them out</button></div>`:''}`)}

function clubPage(){if(clubGarage)return clubGarageHtml();if(!clubRows&&!clubAskedAt)clubRefresh();
  return `<section class="card clubCard"><div class="paddockHead"><h2>Car Club</h2><button type="button" class="btn secondary" onclick="clubOpenGarage(true)">Your garage</button></div><div class="tpTabs clubTabs">${CLUB_TABS.map(([k,label])=>`<button type="button" aria-pressed="${clubTab===k}" onclick="clubShow('${k}')">${label}</button>`).join('')}</div>${(socialData.friends||[]).length?`<label class="phoneTick clubFriends"><input type="checkbox" ${clubFriends?'checked':''} onchange="clubOnlyFriends()"><span>Friends only</span></label>`:''}${clubLadderHtml()}</section>`}

// Codes, sync and friends.
function clubGarageHtml(){let p=socialData.profile,saved=socialData.save&&socialData.save.updatedAt,invite=socialData.invite&&socialData.invite.code,code=localStorage.getItem(QMB_RECOVERY_STORAGE)||'',n=(socialData.friends||[]).length,part=(title,note,body)=>`<div class="clubPart"><h3>${title}</h3>${note?`<p class="muted small">${note}</p>`:''}${body}</div>`;
  return `<section class="card clubCard"><div class="paddockHead"><h2>Your garage</h2><button type="button" class="btn secondary" onclick="clubOpenGarage(false)">Back</button></div>${socialError?`<p class="socialNotice warning">${esc(socialError)}</p>`:''}
  ${part(esc(p.displayName),saved?`Saved online ${esc(new Date(saved).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}))}`:'Nothing saved online yet.',`<div class="clubButtons"><button class="btn" onclick="cloudSave(true)">Sync now</button><button class="btn secondary" onclick="renameDriver()">Change name</button><button class="btn secondary" onclick="cloudLoad()" ${socialData.save?'':'disabled'}>Load online career</button></div>`)}
  ${part('Recovery code','Keep it private. It is the only way to open this garage on another device.',`${recoveryCodeRevealed?`<div class="socialCode clubSecret">${esc(code)}</div>`:''}<div class="clubButtons"><button class="btn" onclick="copyRecoveryCode()">Copy recovery code</button><button class="btn secondary" onclick="toggleRecoveryCode()">${recoveryCodeRevealed?'Hide':'Show'}</button></div>`)}
  ${part('Friends',`${n} so far. Your friend code is <b>${esc(p.friendCode)}</b>`,`<div class="clubButtons"><button class="btn" onclick="shareInviteLink()" ${invite?'':'disabled'}>Invite someone new</button><button class="btn secondary" onclick="copyInviteLink()" ${invite?'':'disabled'}>Copy link</button></div><div class="clubAdd"><input class="select" id="friendCodeInput" maxlength="8" placeholder="Their friend code" aria-label="Friend code"><button class="btn secondary" onclick="addFriend()">Add</button></div>`)}
  <button class="settingsReset" type="button" onclick="forgetGarage()">Forget this device</button></section>`}
