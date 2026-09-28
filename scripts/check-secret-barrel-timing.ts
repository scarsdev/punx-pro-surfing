import {createHiddenPath,hiddenPracticeSetup} from '../src/surf-hidden-path';
import {startDynamicRide,stepDynamicRide} from '../src/surf-dynamics';
import {createBreakProfile} from '../src/break-profile';
import {createSurfScoring} from '../src/surf-scoring';
import {isAirborne} from '../src/surf-aerial';
import {ridingDefaults,peelPosition,waveLifecycle} from '../src/wave';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
for(const target of [.19,.195,.2,.205])for(const end of [10,9,8]){
 const s={...ridingDefaults,profile:createBreakProfile('jbay',1)},setup=hiddenPracticeSetup(s)!,m=startDynamicRide(setup.time,s),path=createHiddenPath(),score=createSurfScoring();Object.assign(m,setup);const barrels=[];
 for(let i=0;i<120*27&&!m.reason;i++){
  const dt=1/120,t=setup.time+m.age,phase=path.phase;path.before(m,dt,t,s);if(phase==='riding'&&path.cinematic)score.endSection();
  const wave=path.settings(s),riding=path.phase==='riding',tube=riding&&path.remaining<17&&path.remaining>end,d=peelPosition(waveLifecycle(t,wave).peelTime,wave)-m.x;
  const heading=riding?clamp(((tube?target:.195)-m.u)*17,-.65,.8):path.phase==='complete'?0:m.x<path.entrance-9?.1:1.05;
  const rail=isAirborne(m.aerial)||path.cinematic?0:clamp((heading-m.heading)*1.4-m.yawRate*.55,-.7,.7);
  stepDynamicRide(m,rail,dt,t,wave,tube?.7:.35,0,0,0,0,{held:(path.phase==='forming'||path.phase==='open')&&m.u<.242,grab:null},{stall:tube?clamp((m.velocityAlong-wave.speed-(d-3)*.8)*.08,0,.18):0,armDrag:0});path.after(m,t+dt,s,true);
  if(!path.cinematic)for(const e of score.step(m,dt,path.bonus))if(e.kind==='barrel')barrels.push({p:e.points,s:e.status,d:e.duration});
  if(path.phase==='complete')break;
 }
 console.log(JSON.stringify({target,end,barrels,phase:path.phase,reason:m.reason}));
}
