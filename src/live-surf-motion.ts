import type {ReferenceTurnPose} from './reference-turn';
import type {BodyMotion} from './surf-body-motion';

type Point=[number,number,number];
const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
const damp=(x:number,target:number,dt:number,tau:number)=>x+(target-x)*-Math.expm1(-dt/tau);
const point=(a:Point,b:Point,w:number):Point=>a.map((x,i)=>x+(b[i]-x)*w) as Point;
export interface LiveSurfMotion {
 lean:number;load:number;drive:number;turn:number;trail:number;energy:number;power:number;
 pose:ReferenceTurnPose;
}
export function createLiveSurfMotion():LiveSurfMotion {
 return {lean:0,load:0,drive:0,turn:0,trail:0,energy:0,power:0,
  pose:{kind:'normal',phase:0,weight:1,pelvis:[-.25,.612, -.10],fold:.40,twist:0,handFrame:'anatomical',hands:[[.20,-.30,.23],[-.30,-.24,.04]]}};
}
/** Continuous live response, never a looping canned maneuver. Pressure sustains
 * the crouch; release extends it. Different arm response times create follow-
 * through while speed/yaw change the reach. Fixed simulation dt owns all lag.
 * This layer is visual only and must never feed forces back into the board. */
export function stepLiveSurfMotion(s:LiveSurfMotion,input:{lean:number;compression:number;speed:number;yawRate:number;power:number;grab:number;armDrag?:number;stanceSign?:1|-1;action:Pick<BodyMotion,'load'|'drive'|'follow'|'look'|'side'>},dt:number){
 if(!Number.isFinite(dt)||dt<=0)return;
 const step=Math.min(dt,.1),lean=clamp(input.lean,-1,1),pressure=Math.abs(lean);
 const energy=clamp((input.speed-2)/10),power=clamp(input.power);
 const depth=clamp((input.compression-.20)/.45);
 // Keep the established ordinary .65 rail hold. Reserve a separate, capped
 // 4cm of pelvis travel for deliberate compression up to .95; do not amplify
 // load or torso fold, which would collapse an already deeply hinged carve.
 const extra=clamp((input.compression-.65)/.30);
 const extraDepth=.04*extra*extra*(3-2*extra);
 s.lean=damp(s.lean,lean,step,.075);
 s.energy=damp(s.energy,energy,step,.24);s.power=damp(s.power,power,step,.12);
 s.load=damp(s.load,Math.max(clamp(input.action.load),depth*pressure),step,.11);
 s.drive=damp(s.drive,clamp(input.action.drive),step,.085);
 const turn=clamp(input.action.look*.65+clamp(input.yawRate,-2,2)*.18,-1,1);
 s.turn=damp(s.turn,turn,step,.085);s.trail=damp(s.trail,turn,step,.25);
 const sign=input.stanceSign??1;
 const loading=s.load,release=s.drive,heel=(s.lean*sign+1)/2;
 // The leading hand guides the rail and the rear arm trails outside the turn.
 // Cross-rail interpolation changes roles without a sign-based arm swap.
 const toe:[Point,Point]=[[.10,-.40,.24],[-.35,-.10,-.12]];
 const heels:[Point,Point]=[[.34,-.08,.16],[-.12,-.38,.22]];
 const base:[Point,Point]=[[.20,-.30,.23],[-.30,-.24,.04]];
 const extension:[Point,Point]=[[.28,-.12,.25],[-.36,-.07,-.04]];
 const hands=base.map((hand,i)=>{
  let target=point(hand,point(toe[i],heels[i],heel),loading);
  target=point(target,extension[i],release);
  const flow=(i===0?s.turn:s.trail)*sign;
  target[0]+=(i===0?1:-1)*.045*s.energy*(loading+release);
  target[1]+=(i===0?-1:1)*flow*(.055+.075*s.power);
  target[2]+=(i===0?-.065:.13)*flow*(.4+.6*s.energy);
  // The trailing hand drops beside the water, not across to the opposite rail.
  // Drag input is already smoothed by the fixed-step contact mechanic.
  const drag=input.grab>.1?0:clamp(input.armDrag??0);
  if(i===1)target=point(target,[-.20,-.45,.16],drag);
  // Preserve soft elbows, especially during powered arm sweeps.
  const length=Math.hypot(...target),limit=.48;
  if(length>limit)target=target.map(x=>x*limit/length) as Point;
  return s.pose.hands[i].map((x,j)=>damp(x,target[j],step,i===0?.075:.16)) as Point;
 }) as [Point,Point];
 s.pose={kind:input.grab>.1?'grab':power>.1?'power':'normal',phase:loading,weight:1,handFrame:'anatomical',
  pelvis:[-.25-.04*loading,.64-.25*depth-.035*loading+.06*release-extraDepth,-.10-.23*s.lean],
  fold:.40+.30*loading+.10*s.power-.14*release,
  twist:.42*s.turn+.12*(s.turn-s.trail),hands};
 return s.pose;
}
