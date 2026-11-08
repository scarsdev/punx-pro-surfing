/** PURIST dynamic control: a top turn at the lip made with the body (twist, going light, the rail round: no button)
 * wears the authored lip moves' styling, as the stick cutback wears the Circle cutback's (purist-cutback-pose.ts):
 * - frontside, fins holding: the re-entry (FrontsideReo); frontside, the tail let go: the snap to tail release
 *   (FrontsideSnapRelease); backside: the fin blast (BacksideReo), its tailslide as far as the tail is out;
 * - timed by the board's own rotation off the lip, not the moves' clocks: the hit as it comes round from the climb to
 *   along the crest, the drop as it comes on round down the face, the regrab as the fins bite back in;
 * - its height and character from the ride: how vertical the approach (quality), how long he twisted into it (the
 *   frontside re-entry's tail height), how far the tail slid out (the backside tailslide).
 * Pose only: the physics keeps the board (no canned carrier runs), so no two look alike. The user, Nov 8: "I wasn't
 * able to do one re-entry or tail blast or lip trick" (the physics made them; they read as half carves). */
import {createTailFlair,tailFlairActive,type TailFlairState} from './surf-tail-flair';
import {pivotTimeOf,dropTimeOf,regrabOf} from './surf-frontside-snap';
import {REO} from './surf-backside-reo';
import type {DynamicRide} from './surf-dynamics';

export const PURIST_LIP_POSE={
 /** It starts at the top of the face (u), off a climb at least this steep (heading, rad, within climbFor s), whipped
  * round down faster than `yaw` rad/s. */
 fromU:.225,climb:.8,climbFor:.45,yaw:2.4,
 /** The hit runs from the climb round to `hitTo` (rad, along the crest), the drop on to `dropTo` (down the face). */
 hitTo:0,dropTo:-1.2,
 /** Frontside, the tail is let go (the snap to tail release, not the re-entry) with the fins' hold under `freeHold`
  * or the board this far off its travel (rad) as it starts. */
 freeHold:.6,freeSlip:.45,
 /** It hands back if the board stops coming round (yaw under stallYaw rad/s for stallTime s). */
 stallYaw:1,stallTime:.3,
} as const;

const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
type Pose=TailFlairState&{unwrapped?:number;stalled?:number;twisted?:number};
const climbs=new WeakMap<DynamicRide,{ago:number;heading:number;twisted:number}>();

/** One physics step (purist dynamic control): `twist` the body's twist into the turn this step (0-1). */
export function stepPuristLipPose(m:DynamicRide,dt:number,twist:number){
 const P=PURIST_LIP_POSE;
 const riding=m.aerial.phase==='grounded'&&!m.barrel.inside&&!tailFlairActive(m.tailFlair)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding');
 if(!riding||!(dt>0)){m.puristLipPose=undefined;climbs.delete(m);return;}
 // (The climb it comes off, and how long he has been twisting into it.)
 const c=climbs.get(m)??{ago:Infinity,heading:0,twisted:0};
 if(m.heading>P.climb&&m.heading<Math.PI-P.climb){c.ago=0;c.heading=Math.max(c.heading,m.heading);}else c.ago+=dt;
 c.twisted=twist>.25?c.twisted+dt:Math.max(0,c.twisted-dt);
 if(c.ago>1)c.heading=0;
 climbs.set(m,c);
 let f=m.puristLipPose as Pose|undefined;
 if(!f){
  if(m.puristCutbackPose||m.u<P.fromU||c.ago>P.climbFor||!(m.yawRate<-P.yaw)||Math.cos(m.heading)<-.2)return;
  const backside=!!m.backside,free=(m.finHold??1)<P.freeHold||Math.abs(m.slip??0)>P.freeSlip;
  f={...createTailFlair(),phase:'pivot',mode:backside?'reo':'release',yawDir:-1,id:-1,entryHeading:Math.max(m.heading,c.heading),entryU:m.u,entrySpeed:m.speed,
   release:backside?undefined:free,backside,heading:m.heading,travel:m.course,quality:clamp(Math.sin(Math.max(m.heading,c.heading))),extra:0,pushMax:0,
   held:c.twisted,letGo:true,weight:0,releaseRequired:false,unwrapped:m.heading,stalled:0,twisted:c.twisted};
  m.puristLipPose=f;
 }else{f.unwrapped=(f.unwrapped??m.heading)+wrap(m.heading-(f.heading??m.heading));f.heading=m.heading;}
 const entry=f.entryHeading,heading=f.unwrapped??m.heading;
 f.stalled=Math.abs(m.yawRate)<P.stallYaw?(f.stalled??0)+dt:0;
 if(f.phase==='pivot'){
  const g=clamp((entry-heading)/Math.max(.2,entry-P.hitTo));
  f.time=g*(f.mode==='reo'?REO.pivot:pivotTimeOf(f));f.weight=g;
  if(g>=1){f.phase='slide';f.slideTime=0;}
  else if((f.stalled??0)>P.stallTime){f.phase='reentry';f.time=0;}
  return;
 }
 if(f.phase==='slide'){
  const g=clamp((P.hitTo-heading)/(P.hitTo-P.dropTo));
  if(f.mode==='reo'){f.slideTime+=dt;f.extra=Math.max(f.extra??0,clamp(Math.abs(m.slip??0)/1.2)*REO.extraMax);}
  else f.slideTime=g*dropTimeOf(f);
  if(g>=1||(f.mode==='reo'&&f.slideTime>.3)||(f.stalled??0)>P.stallTime){
   // (The backside fin blast carries its hang into the recovery, as its own move does.)
   if(f.mode==='reo'){const t=clamp(f.slideTime/.1);f.hangPose=t*t*(3-2*t)*(.55+.45*clamp((f.extra??0)/REO.extraMax));}
   f.phase='reentry';f.time=0;
  }
  return;
 }
 f.time+=dt;
 if(f.time>=(f.mode==='reo'?REO.recover:regrabOf(f)))m.puristLipPose=undefined;
}
