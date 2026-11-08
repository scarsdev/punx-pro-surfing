/** PURIST: a cutback drawn with the sticks (purist-mode.ts stepPuristArc) wears the Circle cutback's own styling: its
 * body clip (FrontsideCutback / BacksideCutback), board rail roll and frame, spray and gaze (surf-cutback.ts), timed by
 * how far round the rider's own arc has come instead of by the move's clock. Pose only: the physics keeps the board,
 * the canned carrier (stepCutback) never runs. The user, Nov 8: "it should mimic the styling of the cutback with
 * circle button".
 * - It starts as a carve down from the top (the way the Circle cutback turns) has come PURIST_CUTBACK_POSE.from round
 *   with the rail set, from where a Circle press could start one (along the line or climbing, high on the face).
 * - Through the arc its clip time is where the Circle cutback's own arc would be at this heading (cutbackArcHeading).
 * - Come round to where the Circle cutback's turn runs out, it is let go there: the drive's pose, then the glide out.
 * - Let go of the rail (or switched) before that: the Circle cutback's early exit, the speed carve, out of the pose
 *   from wherever the arc had got to. */
import {createTailFlair,tailFlairActive,type TailFlairState} from './surf-tail-flair';
import {CUTBACK,cutbackArcHeading,cutbackDriveTime,cutbackLetGoTime} from './surf-cutback';
import type {DynamicRide} from './surf-dynamics';

export const PURIST_CUTBACK_POSE={
 /** A carve down from the top takes the cutback's styling once it has turned this far (rad) with the rail set at
  * least this hard (bank, rad), at least this fast (m/s), this high on the face (u). */
 from:.14,bank:.22,minSpeed:CUTBACK.minSpeed-1,minU:.17,
 /** How long (s) its styling takes to ease in from the ride's own look (the board frame, the body's weight). */
 blendIn:.15,
} as const;

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const smooth=(x:number)=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
/** The pose's own unwrapped heading, kept on the state. */
type Pose=TailFlairState&{unwrapped?:number};

/** Where (0-1) along the Circle cutback's arc from `entry` it points at `heading` (unwrapped, turning down). */
export function cutbackArcProgress(entry:number,heading:number){
 if(heading>=entry)return 0;if(heading<=-Math.PI)return 1;
 let lo=0,hi=1;for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(cutbackArcHeading(entry,mid)>heading)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}

/** One physics step of the pose (the game calls it in purist mode after the arc is followed). */
export function stepPuristCutbackPose(m:DynamicRide,dt:number){
 const P=PURIST_CUTBACK_POSE,a=m.puristArc;
 const riding=m.aerial.phase==='grounded'&&!m.barrel.inside&&!tailFlairActive(m.tailFlair)&&!m.reason&&(!m.takeoff||m.takeoff.phase==='riding');
 if(!riding||!a||!(dt>0)){m.puristCutbackPose=undefined;return;}
 let f=m.puristCutbackPose as Pose|undefined;
 if(!f){
  // (The heading this carve set out from: a.turned is how far it has come since.)
  const entry=wrap(m.heading-a.turned);
  // (A steep climb turned at the lip is a lip move's styling, purist-lip-pose.ts, not a cutback's.)
  if(m.puristLipPose||m.u>=.225&&entry>=.8)return;
  if(a.posed||!(a.turned<=-P.from&&Math.abs(m.bank)>=P.bank&&m.speed>=P.minSpeed&&m.u>=P.minU&&entry>=CUTBACK.minHeading&&entry<=CUTBACK.maxHeading))return;
  f={...createTailFlair(),phase:'pivot',mode:'cutback',yawDir:-1,id:-1,entryHeading:entry,entryU:m.u,entrySpeed:m.speed,startSpeed:m.speed,
   exitHeading:-Math.PI+CUTBACK.rest,heading:m.heading,travel:m.course,backside:m.backside,arcTime:1,driveLeft:10,held:0,letGo:false,speedCarve:false,
   releaseRequired:false,extra:0,quality:1,blendIn:0,unwrapped:entry+a.turned};
  m.puristCutbackPose=f;a.posed=true;
 }else{f.unwrapped=(f.unwrapped??m.heading)+wrap(m.heading-(f.heading??m.heading));f.heading=m.heading;}
 const entry=f.entryHeading,heading=f.unwrapped??m.heading;
 if(f.phase==='pivot'){
  const g=cutbackArcProgress(entry,heading);
  f.blendIn=Math.min(1,(f.blendIn??1)+dt/P.blendIn);f.time=g;f.weight=smooth(g/.2)*smooth(f.blendIn);
  // Come round to where the Circle cutback's turn runs out: let go there, into the drive's pose and out.
  if(heading<=-Math.PI+CUTBACK.rest){f.phase='slide';f.slideTime=0;f.letGo=true;f.held=f.arcTime;f.weight=1;f.blendIn=1;}
  // Let go of the rail, or switched to the other one, before then: the early exit (the speed carve).
  else if(a.turned>-.02||Math.abs(m.bank)<P.bank*.5){f.phase='slide';f.slideTime=0;f.letGo=true;f.speedCarve=true;f.exitFrom=heading;f.weight=1;f.blendIn=1;}
  return;
 }
 f.slideTime+=dt;
 if(f.slideTime>=cutbackDriveTime(f)+cutbackLetGoTime(f))m.puristCutbackPose=undefined;
}

/** The ride as the rider's look sees it: in purist mode, while a stick cutback is being drawn, its tail flair is the
 * cutback's pose (stepPuristCutbackPose), so the body, board frame, spray and gaze style it as the Circle cutback; the
 * ride itself (and every other reading of it) is untouched. One view a ride, reused. */
const views=new WeakMap<DynamicRide,DynamicRide>();
export function puristPoseView(m:DynamicRide):DynamicRide{
 const pose=m.puristCutbackPose??m.puristLipPose;
 if(!pose||tailFlairActive(m.tailFlair)||m.aerial.phase!=='grounded')return m;
 let view=views.get(m);
 if(!view){view=Object.create(m) as DynamicRide;views.set(m,view);}
 (view as {tailFlair:TailFlairState}).tailFlair=pose;
 return view;
}
