// Wear from racing: every pass takes a little, and how you drive decides what goes first. Classic script: loads after repairs.js, before buying.js.
// Each part wears towards its own limit, settled by the car's ID, so there are no random draws and reloading changes nothing. At the limit it becomes an ordinary fault from ISSUES, fixed as any other.
// Optional saved fields: car.wear {fault: points so far, n: faults worn into this car}, and wore (the fault) on a race report.
// Points a pass: base, plus stress (the launch, from launchPhysics), limiter (each second on it) and penalty (missed shifts). A part lasts about 100. says and tip: the race report. row: Details in the Shed.
const WEAR={strain:{fpvgtp:1.5},driveline:['Tired clutch','Old auto fluid','Whining diff'],least:60,spread:80,perReliability:.04,soundAt:88,slowest:.6,fastest:2.5,parts:{
  'Worn tyres':{row:'Tyre wear',base:.75,stress:.9,says:'The tyres are worn out.',tip:'Every pass takes some. Wheelspin takes more.'},
  'Tired clutch':{row:'Clutch wear',base:.2,stress:2.7,says:'The clutch is starting to slip.',tip:'Clutches hate slip and shock.'},
  'Old auto fluid':{row:'Fluid wear',base:.2,stress:2.7,says:'The gearbox is slow to change.',tip:'Hard launches cook the fluid.'},
  'Rough idle':{row:'Engine wear',base:.15,limiter:3,penalty:.5,says:'The engine won\'t idle cleanly.',tip:'Go easy on the limiter.'},
  'Whining diff':{row:'Diff wear',base:.1,stress:2,says:'The diff has started to whine.',tip:'Sticky tyres and hard launches do that.'}
}};
// The diff only suffers behind sticky tyres, and an upgraded one doesn't.
// A stronger clutch or a rebuilt auto shrugs it off, as carFaults already has it.
function wearParts(c){let fitted=c.upgradeStages&&c.upgradeStages.transmission>0;let sticky=c.upgradeStages&&c.upgradeStages.tyres>0&&!(c.upgradeStages.diff>0);return Object.keys(WEAR.parts).filter(n=>{if(n==='Whining diff')return !!sticky;let i=ISSUES.find(x=>x.name===n);return !(i.manualOnly&&(c.trans!=='manual'||fitted)||i.autoOnly&&(c.trans!=='auto'||fitted))})}
function wearLimit(c,name){return WEAR.least+WEAR.spread*hashRoll(`${c.uid}|${name}|${(c.wear&&c.wear.n)||0}`)}
function wearRate(c){return Math.max(WEAR.slowest,Math.min(WEAR.fastest,1+(WEAR.soundAt-(Number(c.reliability)||WEAR.soundAt))*WEAR.perReliability))}
// strain: a car whose added power is hard on its driveline. The more power over stock, the faster those parts wear.
function wearStrain(c,name){return WEAR.strain[c.id]&&WEAR.driveline.includes(name)?1+Math.max(0,c.power/(c.basePower||c.power)-1)*WEAR.strain[c.id]:1}
// The opposite of cureFault: exactly what makeOwned does for a car bought with the fault.
function giveFault(c,name){let i=ISSUES.find(x=>x.name===name);if(!i||(c.issueNames||[]).includes(name))return false;c.issueNames=[...(c.issueNames||[]),name];
  if(i.effect.grip)c.baseGrip+=i.effect.grip;if(i.effect.power)c.basePower*=1+i.effect.power;if(i.effect.reliability)c.baseReliability+=i.effect.reliability;calculateBuildEffects(c);return true}
// One pass. Returns the fault it brought on, if any: never more than one, and the rest wait for a later pass.
function wearPass(c,run){if(!c)return undefined;let w=c.wear=c.wear||{},rate=wearRate(c),part;for(const n of wearParts(c)){if((c.issueNames||[]).includes(n))continue;let p=WEAR.parts[n],points=['stress','limiter','penalty'].reduce((s,k)=>s+(p[k]||0)*Math.max(0,Number(run[k])||0),p.base);
    w[n]=Math.round(((w[n]||0)+points*rate*wearStrain(c,n))*100)/100;if(w[n]>=wearLimit(c,n)&&(!part||w[n]/wearLimit(c,n)>w[part]/wearLimit(c,part)))part=n}
  if(!part)return undefined;delete w[part];w.n=(w.n||0)+1;giveFault(c,part);return part}
function wearReport(report){let p=report&&WEAR.parts[report.wore];return p?`<p class="wearNote" role="status"><b>${p.says}</b> ${p.tip}</p>`:''}
// Details in the Shed.
function wearRows(c){return wearParts(c).map(n=>{let bad=(c.issueNames||[]).includes(n),share=((c.wear||{})[n]||0)/wearLimit(c,n);return [WEAR.parts[n].row,bad?'Needs fixing':share<.5?'Light':share<.8?'Some':'Nearly done']})}
