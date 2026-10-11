import {Box3,Quaternion,Vector3} from 'three';
import {SECTION_CUE} from './section-cue';

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function surfCameraViewport(width:number,height:number,panel:{left:number;top:number;height:number}){
 const sidePanel=panel.height>height*.55||panel.top<height*.25;
 return {width:sidePanel?Math.max(160,panel.left-16):width,
  height:sidePanel?height:Math.max(220,panel.top-16)};
}
export interface SurfCameraInput {
 rider:Vector3; crest:Vector3; ahead:Vector3; // Wave-local coordinates, including moving-wave Z.
 height:number; speed:number; course:number; airHeight:number;airborne?:boolean;airOrientation?:Quaternion;
 handedness:number; aspect:number; fov:number;
 superAir?:boolean;giantBarrel?:boolean;
 airBounds?:Box3; // Animated body bounds in wave-local coordinates, when available.
 line?:number; yawRate?:number; pressure?:number; style?:'planning'|'action';tube?:number;power?:number;
 opportunity?:Vector3;anticipation?:number;
 lip?:Vector3; // The throwing edge, separate from the higher rear crown.
 /** A section coming down the line (section-cue.ts: a section, a backdoor or fast section), wave-local, and 0-1
  * how far to turn toward it. */
 sectionAt?:Vector3;sectionCue?:number;
}

export function surfCameraShot(input:Pick<SurfCameraInput,'course'|'airHeight'|'line'|'yawRate'|'pressure'|'power'|'airborne'>){
 if(input.airborne)return {yaw:-.55,lift:.65,distance:3.3,lead:0,context:0,phase:'Air · close-up'};
 const up=Math.max(0,Math.sin(input.course)),down=Math.max(0,-Math.sin(input.course));
 const high=clamp(((input.line??.19)-.19)/.065,0,1);
 const turn=clamp(Math.abs(input.yawRate??0)*.65+Math.abs(input.pressure??0)*.6,0,1);
 const carve=high*Math.max(turn,down),bottom=(1-high)*turn;
 const open=Math.max(up,high*Math.max(turn,.65));
 const air=Math.max(0,input.airHeight);
 // Keep the face readable through a committed power carve. Descent alone
 // otherwise swings the camera upward and around before the turn is complete.
 const attack=air>.3?0:clamp(input.power??0,0,1)*clamp(Math.abs(input.yawRate??0)/1.2,0,1);
 const frame=(normal:number,loaded:number)=>normal+(loaded-normal)*attack;
 return {
  yaw:frame(clamp(.25+.5*down-.35*bottom-1.45*open,-1.1,.8),-.72),
  lift:frame(Math.max(1.3,2.4+2.4*down+1.1*up-1.15*bottom+.8*open-.25*carve),2.25)+air*.35,
  distance:frame(7.0+up+1.4*open-.7*bottom-.4*carve,8.0)+air*.8,
  lead:frame(.65+1.5*open,1.7),
  context:frame(clamp(.25+.27*open+air*.04,.25,.85),.48),
  phase:air>.3?'Air / landing':Math.max(carve,attack)>.35?'Power carve · down the line':up>.3?'Climb · reveal the face':bottom>.3?'Bottom turn · lip in view':down>.3?'Drop · over shoulder':'Trim · close follow',
 };
}

/** Reference-informed action camera, not a recovered KS algorithm.
 * Course and turn load drive a bounded orbit on the shoreward side of the wave.
 */
export class SurfCameraRig {
 readonly position=new Vector3();readonly target=new Vector3();
 readonly desiredPosition=new Vector3();readonly desiredTarget=new Vector3();
 shot=surfCameraShot({course:0,airHeight:0});
 private anchor=new Vector3();private previous=new Vector3();private delta=new Vector3();
 private forward=new Vector3();private right=new Vector3();private up=new Vector3();
 private point=new Vector3();private offset=new Vector3();private initialized=false;
 private airRelease=0;
 reset(){this.initialized=false;this.airRelease=0;}
 update(input:SurfCameraInput,dt:number,snap=false){
  const {rider,crest,ahead,height,speed,course,airHeight,handedness}=input;
  const airborne=!!input.airborne,action=airborne||input.style!=='planning',tube=action&&!airborne?clamp(input.tube??0,0,1):0;this.shot=surfCameraShot(input);
  // After touchdown, let the wider wave framing return gradually. Its safety
  // fit must not instantly pull a close aerial camera back to the entire lip.
  if(snap||!this.initialized)this.airRelease=airborne?1:0;
  else if(airborne)this.airRelease=1;
  else this.airRelease*=Math.exp(-clamp(dt,0,.1)/.28);
  const face=action&&!airborne?(1-tube)*(1-clamp(airHeight/.6,0,1))*(1-this.airRelease):0;
  const lowFace=face*clamp((.23-(input.line??.19))/.06,0,1);
  // Begin looking along the upcoming face while still at the base, rather
  // than waiting for the board to point uphill and orbiting across the lip.
  this.shot.yaw+=(-.65-this.shot.yaw)*lowFace;
  this.shot.lift+=(2.4-this.shot.lift)*lowFace;
  const anticipation=action&&!airborne&&!tube&&airHeight<.3?clamp(input.anticipation??0,0,1):0;
  // A section coming: turn round to show it down the line (section-cue.ts).
  const section=action&&!airborne&&!tube&&airHeight<.3&&input.sectionAt?clamp(input.sectionCue??0,0,1):0;
  const lead=(action?Math.max(this.shot.lead,1.6*face):clamp(1.8+speed*.17,2.4,4.3))+anticipation*3;
  const groundY=rider.y-Math.max(0,airHeight);
  this.anchor.set(rider.x*handedness,groundY+Math.max(0,airHeight)*.45,rider.z);
  this.desiredTarget.set((rider.x+lead)*handedness,
   (action?groundY+.85:Math.max(groundY+.95,crest.y*.48+groundY*.52))+Math.max(0,airHeight)*.4,
   rider.z+clamp(ahead.z-rider.z,-3,3)*(action?.12:.25));
  // Share the frame between the surfer and the crest before the climb starts.
  // The old board-height target and partial-crest fit cropped the next decision.
  this.desiredTarget.y+=Math.max(0,crest.y-this.desiredTarget.y)*.4*face;
  this.desiredTarget.z+=(crest.z-this.desiredTarget.z)*.18*face;
  if(section>0){this.point.copy(input.sectionAt!);this.point.x*=handedness;this.desiredTarget.lerp(this.point,section*SECTION_CUE.aim);}
  if(airborne){
   // Follow the airborne board directly. Framing the sea below pulls high airs away.
   this.anchor.set(rider.x*handedness,rider.y,rider.z);
   // Keep the chase target steady through tricks, like following an aircraft.
   this.desiredTarget.set(0,.75,0);
   if(!input.superAir)this.desiredTarget.applyQuaternion(input.airOrientation??identity);
   this.desiredTarget.add(rider);
   this.desiredTarget.x*=handedness;
  }
  // Preserve the original planning offset as an optional comparison view.
  // Both modes remain shoreward of the folded lip.
  this.offset.set(-3.4*handedness,3.5+height*.32+Math.max(0,Math.sin(course))*.5,
   10.5+height*.45+clamp(speed,0,20)*.065+Math.max(0,airHeight)*.55);
  this.offset.z=Math.max(this.offset.z,crest.z-this.desiredTarget.z+5);
  if(action){
   this.shot.yaw+=(-.7-this.shot.yaw)*anticipation*.65;
   this.shot.lift+=anticipation*.8;
   // (Round behind the rider to look down the line at it; ahead of them, looking back, at a closeout behind them.)
   if(section>0)this.shot.yaw+=((input.sectionAt!.x>=rider.x?1:-1)*SECTION_CUE.yaw-this.shot.yaw)*section;
   this.shot.lift+=section*SECTION_CUE.lift;
   this.offset.set(Math.sin(this.shot.yaw)*this.shot.distance*handedness,this.shot.lift,
    Math.cos(this.shot.yaw)*this.shot.distance);
   if(!airborne)this.offset.z=Math.max(this.offset.z,crest.z-this.desiredTarget.z+2);
  }
  if(tube>0){
   // Behind the rider, looking toward the open exit rather than through the curtain.
   this.desiredTarget.y=Math.min(this.desiredTarget.y,groundY+.85);
   this.offset.x+=(-5.2*handedness-this.offset.x)*tube;
   this.offset.y+=(Math.max(.3,Math.min(.9,crest.y-this.desiredTarget.y-.5))-this.offset.y)*tube;
   this.offset.z+=(.65-this.offset.z)*tube;
  }
  // Look down the giant tube toward the clean exit. The low shoreward
  // offset reveals its rounded cross-section, mirrored with the local break.
  const giant=input.giantBarrel&&!airborne;
  if(giant){
   this.desiredTarget.set((rider.x+6)*handedness,groundY+2.5,rider.z+14);
   this.offset.set(-28*handedness,-1.8,0);
  }
  let distance=this.offset.length();this.forward.copy(this.offset).normalize().negate();
  this.right.crossVectors(this.forward,newUp).normalize();this.up.crossVectors(this.right,this.forward);
  if(!giant)distance=this.fitDistance(input,this.desiredTarget,distance,airborne?.90:.82,airborne?.86:.76,tube,face,anticipation,section);
  this.desiredPosition.copy(this.desiredTarget).addScaledVector(this.forward,-distance);
  if(snap||!this.initialized){this.position.copy(this.desiredPosition);this.target.copy(this.desiredTarget);this.initialized=true;}
  else{
   // Follow translation immediately; damp only reframing so fast waves cannot outrun the camera.
   this.delta.copy(this.anchor).sub(this.previous);this.position.add(this.delta);this.target.add(this.delta);
   const blend=1-Math.exp(-clamp(dt,0,.1)*(airborne?6:action?4:5));
   this.position.lerp(this.desiredPosition,blend);this.target.lerp(this.desiredTarget,blend);
  }
  // Damping must not crop the lip on a rail reversal or the rider on launch.
  // A looser outer margin permits smooth reframing; only dolly out if it is lost.
  if((face>.99||airborne)&&!giant){
   this.forward.subVectors(this.target,this.position).normalize();
   this.right.crossVectors(this.forward,newUp).normalize();this.up.crossVectors(this.right,this.forward);
   const current=this.position.distanceTo(this.target);
   const safe=this.fitDistance(input,this.target,current,airborne?.96:.9,airborne?.94:.86,tube,face,anticipation,section);
   if(safe>current)this.position.addScaledVector(this.forward,current-safe);
  }
  this.previous.copy(this.anchor);
 }
 private fitDistance(input:SurfCameraInput,target:Vector3,distance:number,marginX:number,marginY:number,tube:number,face:number,anticipation:number,section=0){
  const action=input.style!=='planning',tan=Math.tan(input.fov*Math.PI/360),aspect=Math.max(.45,input.aspect);
  if(input.airborne){
   // These small local envelopes rotate with the rendered carrier: launch
   // and inversions can put the head below the board, not above it.
   for(const [min,max] of airEnvelopes)for(let corner=0;corner<8;corner++){
    this.point.set(corner&1?max[0]:min[0],corner&2?max[1]:min[1],corner&4?max[2]:min[2]);
    this.point.applyQuaternion(input.airOrientation??identity).add(input.rider);
    this.point.x*=input.handedness;this.point.sub(target);
    const z=this.point.dot(this.forward);
    distance=Math.max(distance,Math.abs(this.point.dot(this.right))/(tan*aspect*marginX)-z,
     Math.abs(this.point.dot(this.up))/(tan*marginY)-z);
   }
   // Retain the original shot. Only pull back if the actual animated body
   // extends beyond the fallback envelope (e.g. a stretched Superman pose).
   if(input.superAir&&input.airBounds&&!input.airBounds.isEmpty()){
    const {min,max}=input.airBounds;
    for(let corner=0;corner<8;corner++){
     this.point.set(corner&1?max.x:min.x,corner&2?max.y:min.y,corner&4?max.z:min.z);
     this.point.x*=input.handedness;this.point.sub(target);
     const z=this.point.dot(this.forward);
     distance=Math.max(distance,Math.abs(this.point.dot(this.right))/(tan*aspect*marginX)-z,
      Math.abs(this.point.dot(this.up))/(tan*marginY)-z);
    }
   }
   return distance;
  }
  // (6: the section coming, part of the way down the line to it, as the camera turns toward it.)
  for(let i=0;i<7;i++){
   if(tube>.1&&i>=2)continue;
   if(i===4&&!action)continue;
   const p=i<2?input.rider:i===2?input.crest:i===3?input.ahead:i===4?input.lip:i===5?(anticipation>0?input.opportunity:undefined):section>0?input.sectionAt:undefined;
   if(!p)continue;
   this.point.copy(p);
   if(action&&i>=2){
    const context=i===5?anticipation:i===6?section*SECTION_CUE.fit:(i===2?Math.max(.35,this.shot.context):this.shot.context);
    this.point.lerpVectors(input.rider,p,i>=5?context:context+(1-context)*face);
   }
   this.point.x*=input.handedness;this.point.y+=i===1?1.85:0;this.point.sub(target);
   const z=this.point.dot(this.forward);
   distance=Math.max(distance,Math.abs(this.point.dot(this.right))/(tan*aspect*marginX)-z,
    Math.abs(this.point.dot(this.up))/(tan*marginY)-z);
  }
  return distance;
 }
}
const newUp=new Vector3(0,1,0),identity=new Quaternion();
const airEnvelopes=[
 [[-.7,-.15,-.65],[.7,2.1,.65]], // Surfer, arms and head.
 [[-1.55,-.35,-1.55],[1.55,.35,1.55]], // Independent board spins.
 [[-2,-.1,-1],[1,1.05,1]], // Extended Superman / grab poses.
] as const;
