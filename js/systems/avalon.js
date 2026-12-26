// Avalon Invitational: the standing mile. Nothing in the game calls this yet. Classic script: loads before the inline game script and calls its yyNewRun and yyStep.
// stepSeconds: the mile is always worked out in steps this long, whatever the screen refresh rate. maxFrameSeconds: a longer gap (a locked phone) counts as this much.
// limitSeconds: a safety stop; every car is home well inside it when it is shifted.
const AVALON={mileMetres:1609.344,stepSeconds:1/120,maxFrameSeconds:.1,limitSeconds:180};
function avMileRun(c,launch=c.trans==='manual'?idealLaunch(c):autoIdealStall(c)){let r=yyNewRun(c,'avalonMile',launch);r.ready=false;r.started=true;r.owed=0;r.finish=null;return r}
// Moves a run on by one frame's worth of time in whole steps, and keeps the remainder for the next frame. True once the run is over.
function avAdvance(r,seconds){let s=AVALON.stepSeconds;r.owed+=Math.min(AVALON.maxFrameSeconds,Math.max(0,seconds));
  while(!r.finish&&r.owed>=s-1e-9){let d=r.distance,v=r.speed;r.owed-=s;yyStep(r,s);avCheckFinish(r,d,v)}
  return !!r.finish}
// The line falls between two steps, so the time and speed are taken at the line itself. time is null if the car never got there.
function avCheckFinish(r,d,v){let ok=Number.isFinite(r.speed)&&Number.isFinite(r.distance);if(ok&&r.distance>=AVALON.mileMetres){let part=(AVALON.mileMetres-d)/(r.distance-d);r.finish={time:r.elapsed-AVALON.stepSeconds*(1-part),speed:v+(r.speed-v)*part,gear:r.gear}}else if(!ok||r.elapsed>=AVALON.limitSeconds)r.finish={time:null,speed:null,gear:r.gear}}
