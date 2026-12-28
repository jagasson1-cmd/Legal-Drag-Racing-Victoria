// Opponent generation and lineup management: eventProfile, makeOpponents, perfIndex, pickRaceSlots, visibleClues, shuffleIndexes, buildNpcPairIndexes (moved verbatim from index.html at 9344cc2), and pickDriverName (driver display names). See docs/MODULARISATION.md. Classic script: loads after js/data/names.js and before the inline game script.
function eventProfile(ev=EVENT_CALENDAR[0]){let roll=Math.random();let base=roll<.25?{name:'Quiet night',runs:10,raceSlots:4,cars:18,watch:18}:roll<.6?{name:'Normal night',runs:6,raceSlots:6,cars:34,watch:30}:roll<.87?{name:'Busy night',runs:4,raceSlots:8,cars:56,watch:44}:{name:'Packed night',runs:2,raceSlots:8,cars:74,watch:58};base.cars=Math.round(base.cars*(ev.fieldMult||1));base.watch=Math.round(base.watch*(ev.fieldMult||1));base.raceSlots=Math.min(base.raceSlots+Math.floor((ev.reqRespect||0)/10),14);return base;}
// Driver display name from one random roll in [0,1): below NPC_NICKNAME_SHARE picks a nickname, otherwise a given name, each
// in proportion to the roll. A name already in `used` is skipped by stepping forward through the same pool (wrapping), then
// through the other pool from the position the same roll maps to there. No extra random draws and no rerolls. Returns the
// first choice again only if every name in both pools is used. Does not modify `used`; the caller records the result.
function pickDriverName(roll,used){
  let nick=roll<NPC_NICKNAME_SHARE,pos=nick?roll/NPC_NICKNAME_SHARE:(roll-NPC_NICKNAME_SHARE)/(1-NPC_NICKNAME_SHARE);
  let pools=nick?[NPC_NICKNAMES,NPC_GIVEN_NAMES]:[NPC_GIVEN_NAMES,NPC_NICKNAMES],first=null;
  for(const pool of pools){
    let start=Math.floor(pos*pool.length);
    if(first===null)first=pool[start];
    for(let k=0;k<pool.length;k++){let name=pool[(start+k)%pool.length];if(!used.has(name))return name;}
  }
  return first;
}
// How far above stock an ordinary opponent's power can go, by type of car. Difficulty comes from the cars an event attracts
// (`fieldPace` in js/data/events.js) and these limits; it never grows with the player's Respect.
function npcCarClass(c){if(c.drive==='4WD')return 'heavy4wd';if(c.asp==='turbo'||c.disp>=5)return 'quick';if(c.disp<=2&&c.power<170)return 'economy';return 'ordinary'}
// raw: this car's build level from the usual rolls, 0 = stock. Below stock is a tired car; above stock uses up the class limit.
function npcPowerLevel(c,raw){let limit={heavy4wd:.15,economy:.15,ordinary:.30,quick:.50}[npcCarClass(c)];return raw<=0?1+raw:1+limit*Math.min(1,raw/.5)}
// 4% of heavy 4WDs and economy cars are properly built sleepers, always with clues that say so. buildRoll is the interior-strip roll.
function npcSleeper(c,buildRoll){return buildRoll<.04&&['heavy4wd','economy'].includes(npcCarClass(c))}
// One random draw. CAR_TURNOUT (js/data/vehicles.js) says how common each car is; pace 0 leaves it at that, and higher values favour quicker cars.
function pickFieldCar(pool,pace){let ranked=pool.slice().sort((a,b)=>perfIndex({...a,grip:a.baseGrip})-perfIndex({...b,grip:b.baseGrip})||(a.id<b.id?-1:1)),weights=ranked.map((c,i)=>(CAR_TURNOUT[c.id]===undefined?1:CAR_TURNOUT[c.id])*Math.exp((pace||0)*(2*i/Math.max(1,ranked.length-1)-1))),roll=Math.random()*weights.reduce((s,w)=>s+w,0);for(let i=0;i<ranked.length;i++){roll-=weights[i];if(roll<0)return ranked[i]}return ranked[ranked.length-1]}
// Cars from $34,000 don't race as ordinary opponents unless the event sets its own `priceCap` (js/data/events.js).
// An event's `built` setting. quick is the chance that a quick car is properly built, using the player's own parts; other cars are a third as likely, so 3 means every car. from/to say how far
// through each upgrade path they are, 1 being everything. Set by the event, never by the player's car or Respect.
function buildOpponent(o,built){let level=rand(built.from,built.to);normaliseBuild(o);
  for(const [path,p] of Object.entries(UPGRADE_PATHS)){let top=p.stages.length-1;o.upgradeStages[path]=Math.max(0,Math.min(top,Math.round(level*top+rand(-.6,.6))))}
  o.dynoQuality=rand(.85,1.05);o.tuneFresh=true;o.tuneSignature=buildSignature(o);calculateBuildEffects(o);o.built=true;
  for(const [path,p] of Object.entries(UPGRADE_PATHS))for(let i=1;i<=o.upgradeStages[path];i++){let part=partFor(p.stages[i],o);if(part)o.mods.push(part.name)}}
function makeOpponents(n,ev=null){let pool=CARS.filter(c=>!c.guest&&c.price<(ev&&ev.priceCap||34000));let usedNames=new Set();return Array.from({length:n},(_,i)=>{let base=pickFieldCar(pool,ev&&ev.fieldPace||0);let trans=base.manual&&(!base.auto||Math.random()<.55)?'manual':'auto';let o=makeOwned(base,trans);let tier=i/n;if(ev&&ev.built&&Math.random()<ev.built.quick/(npcCarClass(base)==='quick'?1:3))buildOpponent(o,ev.built);else{let raw=rand(.9,1.14)+(tier>.75?rand(.02,.12):0)+(ev?ev.opponentBoost||0:0)-1;o.grip+=rand(-.035,.09)+(tier>.75?.025:0);let buildRoll=Math.random(),sleeper=npcSleeper(base,buildRoll);if(sleeper){o.power*=1.65+Math.max(-.1,Math.min(.15,raw));o.grip+=.04;o.asp='turbo';o.mods.push('Turbo conversion','Stripped interior')}else o.power*=npcPowerLevel(base,raw);if(buildRoll<.18){o.weight-=rand(25,90);if(!sleeper)o.mods.push('Light interior strip');}}o.visible=visibleClues(o);o.label=o.built?'built car':tier>.88?'quick regular':tier>.7?'serious local':'local car';o.driver=pickDriverName(Math.random(),usedNames);usedNames.add(o.driver);o.eventIndex=i;o.entryId=o.id+'_'+i+'_'+Math.random().toString(16).slice(2);return o;});}
function perfIndex(c){let driveBonus=(c.drive==='AWD'||c.drive==='4WD')?1.035:1;let aeroPenalty=1-Math.max(0,(c.aero||.32)-.32)*.12;return (c.power/Math.max(700,c.weight))*paceGrip(c)*driveBonus*aeroPenalty;}
function pickRaceSlots(field,n){
  if(!state.car){return field.slice(0,Math.min(n,field.length)).map((_,i)=>i)}
  let playerScore=perfIndex(state.car);
  let scored=field.map((o,i)=>({i,score:perfIndex(o),gap:Math.abs(perfIndex(o)-playerScore)}));
  let matched=scored.slice().sort((a,b)=>a.gap-b.gap).slice(0,Math.min(n,field.length));
  let obviouslySlower=scored.filter(x=>x.score<playerScore*.88);
  let combined=[];
  for(const item of [...matched,...obviouslySlower]){if(!combined.includes(item.i))combined.push(item.i)}
  return combined.sort((a,b)=>a-b);
}
function visibleClues(o){let clues=[],mods=o.mods||[];if(o.built){let s=o.upgradeStages;return ['built car',s.tyres>=3?'drag tyres':'good street tyres',s.weight>=2?'stripped interior':'',s.exhaust>=2?'big exhaust':''].filter(Boolean).join(', ')}if(mods.includes('Turbo conversion'))clues.push('turbo conversion');if(mods.includes('Stripped interior'))clues.push('stripped interior');let built=clues.length>0;if(o.grip>.93)clues.push('serious tyres');else if(o.grip>.87)clues.push('good street tyres');else clues.push('street tyres');if(!built&&o.power>carById(o.id)?.power*1.08)clues.push('non-factory exhaust');if(!built&&o.asp==='turbo'&&o.power>230)clues.push('possible intercooler');if(!built&&o.weight<carById(o.id)?.weight-25)clues.push('looks stripped');return clues.join(', ')}
function shuffleIndexes(arr){let out=arr.slice();for(let i=out.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function buildNpcPairIndexes(e,exclude=[]){let banned=new Set(exclude);let indexes=shuffleIndexes(e.opponents.map((_,i)=>i).filter(i=>!banned.has(i)));let pairs=[];for(let i=0;i<indexes.length-1;i+=2){pairs.push([indexes[i],indexes[i+1]]);}return pairs;}
