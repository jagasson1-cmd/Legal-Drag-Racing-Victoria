// Clutch and wheelspin for the player's manual cars on the quarter mile. Classic script: loads after avalon.js (avTrialStart), before the inline game script.
// On since 2027.01.01-71. enabled is the switch: with it false nothing here is reached and launchPhysics() keeps its long-standing rules. Rivals and automatics always do.
// loss: the most a launch can add to the time, as a share of it. A perfect launch adds nothing, the same as before, so old records still stand.
// slip: what easing the clutch in costs, the same in every car, so grip you have paid for always shows up in the time.
// ready: seconds of spin before easing off will work. grace: how long the moment lasts. save: the most of the loss it brings back.
const LAUNCH={enabled:true,trial:false,loss:.19,slip:.007,ready:.45,grace:.35,save:.7,offer:1};
const launchOn=()=>LAUNCH.enabled;
const launchUnit=v=>Math.max(0,Math.min(1,v));
// How hard first gear can push against what the driven tyres will hold. 1 is right on the edge; most street cars are past it.
function launchPush(c){let base=carById(c.id)||c,torque=(c.torque||300)*(c.power/(base.power||c.power)),awd=c.drive==='AWD'||c.drive==='4WD',
  push=torque*c.red/gearMaxes(c)[0]*.377*.85/(c.weight*9.81),hold=(c.grip+(c.launchBonus||0)*.5+diffInfo(c).bonus*.6)*(awd?1:c.drive==='FWD'?.55:.66);return push/hold}
// What a launch at these revs does. Everything is gradual: no rpm where a clean launch turns into a ruined one.
function launchRead(c,rpm,style){let dump=style==='dump',ideal=idealLaunch(c),over=(rpm-ideal)/1000,eager=launchUnit((launchPush(c)-1)/.6),
  hit=Math.max(0,Math.max(0,over)*.35*(.6+.8*eager)*(dump?1:.6)+(dump?.45*eager:0)-Math.max(0,-over)*.3-.05-.2*(1-eager)),spinLoss=LAUNCH.loss*(1-Math.exp(-.5*hit)),
  under=Math.max(0,-over),sag=launchUnit((under-.2)/1),bogLoss=(.03*under+.12*sag*sag*(3-2*sag))*(dump?1:.55),softLoss=dump?0:LAUNCH.slip,wasteLoss=.014*Math.max(0,over-.2);
  return {ideal,over,eager,hit,spinLoss,bogLoss,softLoss,wasteLoss,loss:spinLoss+bogLoss+softLoss+wasteLoss,spins:spinLoss>.004,bogs:bogLoss>.035}}
// The manual half of launchPhysics(), in the same shape.
function launchManual(c,rpm,style){let r=launchRead(c,rpm,style),dump=style==='dump',base=5.825*Math.pow(c.weight*2.20462/c.power,1/3),lost=r.spinLoss*base*tractionMod(c),
  spin=r.spins&&!r.bogs?Math.min(2.6,.3+1.1*lost):0,shock=dump?.8*launchUnit((c.torque-250)/350)*launchUnit((c.grip-.75)/.25):0,
  stress=.25+.25*Math.max(0,r.over)+shock,feedback=r.bogs?'Bogged launch. ':r.spinLoss>.03?'Wheelspin on launch. ':r.spins?'A chirp off the line. ':'Clean enough launch. ';
  if(shock>.4)feedback+='Drivetrain shock risk. ';if(!dump)feedback+='Clutch slip softened the hit. ';
  return {launchMod:1+r.loss,feedback,stress,grip:c.grip+(c.launchBonus||0),effectiveLaunchRpm:rpm,profile:{kind:'manual',style,startRpm:rpm,holdRpm:rpm,flashRpm:rpm,blendTime:dump?.25:.6,ideal:r.ideal,spin,spinLoss:r.spinLoss,bogged:r.bogs,easedAt:null,easedEarly:false}}}
// The needle. Spinning tyres hold the revs up; they fall as the tyres bite. A bog drags them down at once.
function launchNeedle(c,road,t,p){let floor=Math.min(p.startRpm,p.ideal)*(p.bogged?.45:p.style==='dump'?.8:.92),down=(from,at,over)=>{let k=launchUnit((t-at)/over);return Math.max(road,from+(Math.max(floor,road)-from)*k*k*(3-2*k))};
  if(!p.spin||p.bogged)return down(p.startRpm,0,p.bogged?.4:p.blendTime);
  let high=Math.min(c.red,p.startRpm+(c.red-p.startRpm)*.55*launchUnit(p.spinLoss/.06)),flare=p.startRpm+(high-p.startRpm)*launchUnit(Math.min(t,p.easedAt===null?t:p.easedAt)/.3);
  if(p.easedAt!==null){if(t<p.easedAt)return Math.max(road,flare);if(p.easedEarly)floor*=.6;return down(flare,p.easedAt,.35)}
  let bite=p.spin*.7;return t<bite?Math.max(road,flare):down(flare,bite,p.spin-bite+.15)}
// Which stage the spin is at: null, 'wait' (too soon to lift) or 'ease'.
function launchPhase(run,t){let p=run.playerBase&&run.playerBase.launchProfile;if(!p||!p.spin||p.easedAt!==null||run.gear>1||run.broke||run.playerFinish||t>=p.spin)return null;return p.spin<LAUNCH.offer?'chirp':t<LAUNCH.ready?'wait':'ease'}
// Until the revs have come down off the launch, first gear isn't ready to shift, whatever the needle says.
function launchSettling(run,t){let p=run.playerBase&&run.playerBase.launchProfile;return !!p&&p.spin!==undefined&&run.gear===1&&!run.broke&&!run.playerFinish&&t<(p.easedAt!==null?p.easedAt+.5:Math.max(p.spin+.3,p.blendTime+.2))}
function launchSpinning(run,t){let p=run.playerBase&&run.playerBase.launchProfile;return !!p&&p.spin>0&&!run.broke&&t<(p.easedAt===null?p.spin:p.easedAt+.2)}
// How much of the loss lifting at this moment brings back. Too soon is a little worse than not lifting at all.
function launchSaved(p,t){if(t<LAUNCH.ready)return -.12;let last=LAUNCH.ready+LAUNCH.grace;return LAUNCH.save*(1-launchUnit((t-last)/Math.max(.1,p.spin-last)))}
// A press while the wheels spin. True when it was used up here, so it never counts as a gear change.
function launchPress(run,t){let p=run.playerBase&&run.playerBase.launchProfile;if(!launchOn()||!launchSettling(run,t))return false;
  if(p.spin<LAUNCH.offer||p.easedAt!==null||t>=p.spin)return true;// Nothing to catch, or just too late. First gear isn't finished, so it isn't a shift either.
  let b=run.playerBase,part=launchSaved(p,t),share=part*p.spinLoss,saved=b.et*share/b.launchMod;p.easedAt=t;p.easedEarly=t<LAUNCH.ready;p.saved=saved;
  run.playerBase={...b,et:b.et-saved,launchMod:b.launchMod-share,sixty:b.sixty-saved*.12-share*2.2,eighth:b.eighth-saved*.64};run.launchLockUntil=run.start+t*1000+400;
  run.note=p.easedEarly?'Too soon. It fell on its face.':part>LAUNCH.save*.8?'Caught it. The tyres hooked up.':'It hooked up, a bit late.';return true}
// The shift button and light, borrowed while the wheels spin.
function launchPaint(run,t){if(!launchOn())return;let phase=launchPhase(run,t),b=document.getElementById('touchShiftBtn'),light=document.getElementById('shiftLight');if(!phase&&!launchSettling(run,t))return;
  if(light){light.className='value shiftLight '+(phase==='ease'?'on':'');light.textContent=phase==='ease'?'EASE':phase?'SPIN':'WAIT'}
  if(b){b.className='btn touchShiftBtn mobileOnly '+(phase==='ease'?'ready':'');b.textContent=phase==='ease'?'EASE OFF':phase==='wait'?'WHEELSPIN':'TAP TO SHIFT'}}
// Slipping it in a car that would go quicker with a dump at the same revs.
function launchTimid(c,rpm,style){return style!=='dump'&&launchRead(c,rpm,'dump').loss<launchRead(c,rpm,'slip').loss-.002}
function launchHelp(c,rpm,style){let r=launchRead(c,rpm,style);return (style==='dump'?'Dump clutch: ':'Slip clutch: ')+(r.bogs?'not enough revs, it may bog.':r.spinLoss>.06?'it will light the tyres up.':r.spinLoss>.03?'expect wheelspin.':r.spins?'a chirp, then it should go.':r.wasteLoss>.008?'more revs than it needs.':launchTimid(c,rpm,style)?'safe, but this car can take a harder hit.':'it should hook up.')}
// The launch part of the race report.
function launchReport(run){let p=run.playerBase.launchProfile,rpm=Math.round(p.startRpm).toLocaleString(),r=launchRead(run.playerCar,p.startRpm,p.style),way=p.style==='dump'?'dumped':'slipped';
  if(p.bogged)return {headline:'Bogged launch',detail:`At ${rpm} rpm there wasn't enough engine speed when the clutch came in.`,issue:{score:.27,type:'bog',message:`The soft launch cost the most. Try more revs${p.style==='dump'?', or slip the clutch':''}.`}};
  if(p.spinLoss>.03){let cost=run.playerBase.et*(run.playerBase.launchMod-1-r.bogLoss-r.softLoss-r.wasteLoss)/run.playerBase.launchMod,sec=Math.max(0,cost).toFixed(1),eased=p.easedAt!==null;
    return {headline:eased?(p.easedEarly?'Lifted too soon':'Wheelspin, and you caught it'):'Wheelspin',detail:`${rpm} rpm with the clutch ${way} was more than the tyres could hold. ${eased&&!p.easedEarly?`Easing off saved about ${Math.max(0,p.saved).toFixed(1)} s, and the spin still cost ${sec} s.`:`It cost about ${sec} s.`}`,issue:{score:eased&&!p.easedEarly?.14:.32,type:'wheelspin',message:`Wheelspin cost the most. Fewer revs${p.style==='dump'?', or slip the clutch':''}, or stickier tyres.`}}}
  return {headline:'Clean launch',detail:p.spin?`A chirp at ${rpm} rpm, then it hooked up.`:`${rpm} rpm with the clutch ${way} hooked up cleanly.${r.wasteLoss>.008?' Fewer revs would do the same job.':launchTimid(run.playerCar,p.startRpm,p.style)?' This car could take a harder hit.':''}`,issue:null}}
// Test drive: ?launch=try. Works beside ?strip=try and ?nats=try.
avTrialStart('launch',LAUNCH);
