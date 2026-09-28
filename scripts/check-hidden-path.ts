import {hiddenPreviewInput} from '../src/hidden-path-preview';
import {createHiddenPath,hiddenPracticeSetup} from '../src/surf-hidden-path';
import {startDynamicRide,stepDynamicRide} from '../src/surf-dynamics';
import {createBreakProfile} from '../src/break-profile';
import {ridingDefaults} from '../src/wave';
const s={...ridingDefaults,profile:createBreakProfile((process.argv[2]??'jbay') as 'jbay',1)};
const setup=hiddenPracticeSetup(s)!,m=startDynamicRide(setup.time,s),path=createHiddenPath();Object.assign(m,setup);delete (m as any).time;
let phase='',lastAir='',last=0;
for(let i=0;i<120*35;i++){
 const t=setup.time+m.age,dt=1/120;
 const event=path.before(m,dt,t,s),input=hiddenPreviewInput(m,path,t,path.settings(s));
 stepDynamicRide(m,input.rail,dt,t,path.settings(s),input.crouch,0,0,0,0,{held:input.held,grab:null},{stall:input.stall,armDrag:0});
 path.after(m,t+dt,s,true);
 if(phase!==path.phase||lastAir!==m.aerial.phase||m.age-last>2){console.log(JSON.stringify({age:+m.age.toFixed(2),phase:path.phase,air:m.aerial.phase,u:+m.u.toFixed(3),x:+m.x.toFixed(2),heading:+m.heading.toFixed(2),speed:+m.speed.toFixed(2),pos:m.aerial.position.map(v=>+v.toFixed(2)),remaining:path.remaining,reason:m.reason,failure:m.aerial.failure,angle:m.aerial.landingAngle,impact:m.aerial.impact,audio:event,barrel:m.barrel.inside,d:m.barrel.distance,barrels:m.barrel.completed}));phase=path.phase;lastAir=m.aerial.phase;last=m.age;}
 if(m.reason||path.phase==='complete')break;
}
