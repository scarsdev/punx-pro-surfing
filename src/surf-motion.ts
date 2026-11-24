import type {PaddleEntry} from './surf-takeoff';
import {faceContact} from './surf-contact';
import {sampleTravellingWave,peelPosition,waveLifecycle,type WaveSettings} from './wave';

export const SURF_STEP=1/120;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
export interface SurfMotion {takeoff?:PaddleEntry;x:number;u:number;heading:number;course:number;speed:number;bank:number;lean:number;lateralAcceleration:number;pressure:number;yawRate:number;compression:number;age:number;distance:number;reason:string;path:{x:number;u:number;age:number;bank:number;drive?:number;spray?:number;speed?:number}[]}
export function startSurf(time:number,s:WaveSettings):SurfMotion{
 return {x:peelPosition(waveLifecycle(time,s).peelTime,s)+(s.profile?16:6),u:.205,heading:0,course:0,speed:5.5,bank:0,lean:0,lateralAcceleration:0,pressure:0,yawRate:0,compression:.25,age:0,distance:0,reason:'',path:[]};
}
/** Reduced-order weight transfer, not a calibrated hydrodynamic solver.
 * Inward centre-of-mass offset demands lateral support; rail engagement and
 * speed bound that support. Crouching improves loading response, not propulsion.
 */
export function leanSupport(lean:number,bank:number,speed:number){
 const demand=.36*9.81*Math.tan(clamp(lean,-.95,.95));
 const engagement=clamp(Math.abs(bank)/.22,0,1);
 const grip=4.8*engagement*clamp(speed*speed/25,0,1);
 return Math.sign(bank)===Math.sign(lean)?clamp(demand,-grip,grip):0;
}
/** Authored moving-face assist, NOT measured water flow or buoyancy.
 * Velocity direction follows rail grip gradually; steering never teleports it.
 * Face parameter confinement is the only contact constraint in this slice.
 */
export function stepSurf(m:SurfMotion,rail:number,dt:number,time:number,s:WaveSettings,crouch=0){
 if(m.reason||dt<=0)return;
 rail=clamp(rail,-1,1);
 m.pressure+=(rail-m.pressure)*(1-Math.exp(-dt/(rail===0?.06:.10)));
 m.compression+=(clamp(.25+Math.abs(m.pressure)*.45+crouch*.3,.25,.95)-m.compression)*(1-Math.exp(-dt/.18));
 m.lean+=(m.pressure*.95-m.lean)*(1-Math.exp(-dt/(rail===0?.075:.12)));
 // Body shifts first, then the board rolls under the transferred weight.
 m.bank+=(m.lean*(.55/.95)-m.bank)*(1-Math.exp(-dt/(rail===0?.07:.08-.025*m.compression)));
 m.lateralAcceleration=leanSupport(m.lean,m.bank,m.speed);
 const turnRate=m.lateralAcceleration/Math.max(3,m.speed);
 m.yawRate+=(turnRate-m.yawRate)*(1-Math.exp(-dt/.18));
 m.heading=angle(m.heading+m.yawRate*dt);
 const slip=angle(m.heading-m.course);
 m.course=angle(m.course+clamp(slip*5.5,-2,2)*dt);
 const c=faceContact(m.x,m.u,time,s);
 // Explicit trim assist supplies baseline drive. Climbing costs speed; descending
 // returns some energy. Rail/slip drag means holding a turn is not a speed boost.
 const climb=c.along.y*Math.cos(m.course)+c.across.y*Math.sin(m.course);
 m.speed=clamp(m.speed+((5.5-m.speed)*.38-3.2*climb-.22*Math.abs(m.bank)-.6*slip*slip)*dt,1,10);
 const du=.0001;
 const p=sampleTravellingWave(m.x,m.u+du,time,s),q=sampleTravellingWave(m.x,m.u-du,time,s);
 const tangent=[(p[0]-q[0])/(2*du),(p[1]-q[1])/(2*du),(p[2]-q[2])/(2*du)];
 const acrossMetric=tangent[0]*c.across.x+tangent[1]*c.across.y+tangent[2]*c.across.z;
 const uSpeed=m.speed*Math.sin(m.course)/Math.max(1,acrossMetric);
 const velocityX=m.speed*(c.along.x*Math.cos(m.course)+c.across.x*Math.sin(m.course));
 m.x+=velocityX*dt;m.u+=uSpeed*dt;m.age+=dt;m.distance+=m.speed*dt;
 if(m.u<.105)m.reason='Out into the flats — steer up the face earlier.';
 if(m.u>.265)m.reason='Reached the lip — release the rail and redirect earlier.';
 if(Math.abs(m.x)>80)m.reason='End of the carving test zone.';
 if(m.speed<1.1)m.reason='Lost speed climbing — draw the turn lower.';
 m.u=clamp(m.u,.105,.265);
 const last=m.path[m.path.length-1];
 if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed});if(m.path.length>128)m.path.shift();}
}

/** Reproducible input script, not a prescribed position or hidden line assist. */
export function carvingTestRail(age:number){return age<.7?0:age<3.3?.45:age<4.1?0:age<5.8?-.62:age<6.5?0:age<8?.40:0;}
export function startCarvingTest(time:number,s:WaveSettings){const m=startSurf(time,s);m.heading=m.course=-.3;return m;}

/** Frame-rate-independent advancement. Pausing is implemented by not advancing. Each step is SURF_STEP of ride time,
 * or `size` (no longer) while the play is slowed: see slowedSurfStep. */
export function createSurfClock(){
 let remainder=0;
 return {reset(){remainder=0;},advance(dt:number,step:(h:number)=>void,size=SURF_STEP){
  const h=Math.min(SURF_STEP,Math.max(SURF_STEP/32,size));
  remainder+=Math.max(0,dt);
  while(remainder+1e-10>=h){step(h);remainder-=h;}
 }};
}
/** The step for play slowed to `scale` of real time (a snap's slow motion, its hit-stop, bullet time): SURF_STEP
 * shortened with it, so the ride still steps about 120 times a real second. At whole steps a half-speed snap got one
 * step a frame on average at 60 Hz, none on some frames and two on the next, and the rider and the wave (whose clock
 * follows the ride's) stuttered through every slowed move (user, Oct 2026: "the motion setting is playing up when i do
 * snaps": the game's MOTION setting is what turns on the snaps' slow motion and hit-stop). */
export const slowedSurfStep=(scale:number)=>Number.isFinite(scale)&&scale<.999?SURF_STEP*Math.max(1/32,scale):SURF_STEP;
