import {Vector3,Quaternion,Matrix4} from 'three';
import {surferPose,bendJoint} from './surf-pose';
import {paddleArmPose} from './paddle-pose';
import {boardDeck} from './surf-board';
export type Sequence='turn'|'air'|'paddle'|'stance';
export const sequenceDuration=8;
const ease=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function curve(t:number,keys:number[][]){for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){const [a,v]=keys[i-1],[b,w]=keys[i];return v+(w-v)*ease((t-a)/(b-a));}return keys.at(-1)![1];}
const x=new Vector3(1,0,0),y=new Vector3(0,1,0),z=new Vector3(0,0,1);
type Pose=ReturnType<typeof surferPose>;
// Preview-only chest lead and arm carriage, independent of board/ride physics.
function upperBody(p:Pose,twist:number,armSwing:number){
 const turn=new Quaternion().setFromAxisAngle(p.torsoUp,twist);
 for(const key of ['chest','neck','head'] as const)p[key].sub(p.hip).applyQuaternion(turn).add(p.hip);
 for(const key of ['shoulders','elbows','hands'] as const)for(const v of p[key])v.sub(p.hip).applyQuaternion(turn).add(p.hip);
 p.shoulderAxis.applyQuaternion(turn);p.chestFacing.applyQuaternion(turn);
 const swing=new Quaternion().setFromAxisAngle(p.shoulderAxis,armSwing);
 for(let i=0;i<2;i++)for(const v of [p.elbows[i],p.hands[i]])v.sub(p.shoulders[i]).applyQuaternion(swing).add(p.shoulders[i]);
 for(const key of ['handDirections','handNormals'] as const)for(const v of p[key])v.applyQuaternion(turn).applyQuaternion(swing);
}
function rotatePose(p:Pose,q:Quaternion,pivot:Vector3){
 for(const key of ['hip','chest','neck','head'] as const)p[key].sub(pivot).applyQuaternion(q).add(pivot);
 for(const key of ['feet','sockets','knees','shoulders','hands','elbows'] as const)for(const v of p[key])v.sub(pivot).applyQuaternion(q).add(pivot);
 for(const key of ['torsoUp','shoulderAxis','chestFacing'] as const)p[key].applyQuaternion(q);
 for(const key of ['footDirections','footNormals','handDirections','handNormals'] as const)for(const v of p[key])v.applyQuaternion(q);
}
/** Preview-only authored timing. Never reads or writes ride dynamics. */
export function sampleAnimation(sequence:Sequence,time:number){
 const t=Math.max(0,Math.min(sequenceDuration,time));let lean=0,compression=.25,rear=.5,grab=0,lift=0,bank=0,phase='Trim',twist=0,armSwing=.32,heading=0,pitch=0,headYaw=-.65;
 if(sequence==='turn'){
  lean=curve(t,[[0,0],[1,.10],[2.5,.85],[3.4,.45],[4,0],[5.5,-.72],[6.4,-.25],[8,0]]);
  compression=curve(t,[[0,.25],[1,.42],[2.5,.88],[4,.2],[5.5,.78],[6.4,.4],[8,.25]]);rear=.5+Math.abs(lean)*.3;bank=-lean*.78;
  phase=t<1?'Anticipate':t<2?'Load bottom turn':t<3.4?'Drive through turn':t<4.5?'Release / extend':t<6?'Face carve':'Recover / trim';
  // Head/chest begin the redirect before the board reaches its deepest rail.
  twist=curve(t,[[0,0],[.7,-.22],[2.5,-.12],[3.5,.24],[5.5,.32],[6.6,0],[8,0]]);
  armSwing=curve(t,[[0,.12],[.8,.25],[2.5,.10],[4,.30],[5.5,.25],[6.5,.18],[8,.12]]);
  heading=curve(t,[[0,0],[1,0],[2.8,-.58],[4,-.88],[5.8,.24],[7,0],[8,0]]);
  pitch=curve(t,[[0,0],[2.5,-.10],[4,.22],[5.5,.05],[6.5,-.08],[8,0]]);
  headYaw=curve(t,[[0,-.65],[.7,-.95],[2.5,-.7],[3.5,-.3],[5.5,-.4],[7,-.65],[8,-.65]]);
 }else if(sequence==='air'){
  compression=curve(t,[[0,.25],[1.8,.95],[2.2,.12],[3.2,.90],[4,.86],[4.5,.32],[4.8,.96],[6,.4],[8,.25]]);
  lift=t>2.2&&t<4.8?1.1*Math.sin((t-2.2)/2.6*Math.PI):0;
  grab=curve(t,[[0,0],[2.5,0],[3.1,.8],[3.8,.8],[4.4,0],[8,0]]);rear=.65;
  phase=t<1?'Approach':t<2.2?'Compress / pop':t<4.4?'Airborne balance / grab':t<4.8?'Prepare landing':t<5.6?'Absorb landing':'Recover';
  twist=curve(t,[[0,0],[1.8,-.15],[2.5,.18],[3.5,.3],[4.5,.10],[6,0],[8,0]]);
  armSwing=curve(t,[[0,.12],[1.8,.05],[2.3,.55],[2.9,0],[4,0],[4.5,.35],[4.8,.15],[6,.12],[8,.12]]);
  pitch=curve(t,[[0,0],[1.8,.16],[2.25,.42],[3.2,.08],[4.4,-.16],[4.8,0],[8,0]]);
  heading=curve(t,[[0,0],[2.2,0],[3.5,.55],[4.8,0],[8,0]]);
  headYaw=curve(t,[[0,-.65],[1.8,-.9],[3.2,-.35],[4.3,-.85],[6,-.65],[8,-.65]]);
 }else if(sequence==='stance'){
  rear=curve(t,[[0,.5],[2,.78],[4,.3],[6,.65],[8,.5]]);compression=curve(t,[[0,.25],[2,.72],[4,.32],[6,.65],[8,.25]]);
  phase=t<3?'Back-foot loading':t<5?'Front-foot trim':'Reset stance';
  twist=curve(t,[[0,0],[1.2,-.15],[2,-.08],[3.3,.12],[4,.08],[6,-.1],[8,0]]);
  armSwing=curve(t,[[0,.12],[2,.08],[4,.20],[6,.12],[8,.12]]);
  headYaw=curve(t,[[0,-.65],[2,-.8],[4,-.55],[6,-.75],[8,-.65]]);
 }
 const normal=y.clone().applyAxisAngle(x,bank),side=new Vector3().crossVectors(x,normal);
 const pose=surferPose(new Vector3(0,lift,0),x,normal,side,bank,compression,lean,rear,grab);
 if(sequence!=='paddle')upperBody(pose,twist*(1-grab),armSwing*(1-grab));
 if(sequence==='paddle'){
  // Rigidly lay the torso along the board, then author alternating stroke targets.
  const q=new Quaternion().setFromUnitVectors(pose.torsoUp,x),origin=pose.hip.clone();
  const transform=(v:Vector3)=>v.sub(origin).applyQuaternion(q).add(new Vector3(-.18,.20,0));
  const prone=surferPose(new Vector3(),x,y,z,0,.25);
  for(const key of ['hip','chest','neck','head'] as const)prone[key].copy(transform(pose[key].clone()));
  prone.head.y+=.12;prone.neck.y+=.08;prone.chest.y+=.04;
  prone.torsoUp.copy(x);prone.shoulderAxis.copy(z);prone.chestFacing.set(0,-1,0);
  const plant=ease((t-4.0)/.6);
  // Small alternating ribcage roll and shoulder reach, fading to a stable
  // support frame before the palms load. The arms do not orbit fixed sockets.
  const paddleRoll=.035*Math.sin(t*3.2)*(1-plant);
  prone.shoulderAxis.copy(z).applyAxisAngle(x,paddleRoll);
  prone.chestFacing.crossVectors(prone.shoulderAxis,x);
  for(let i=0;i<2;i++){
   const sign=i===0?-1:1;
   prone.sockets[i].set(-.18,.20,sign*.09);prone.feet[i].set(-.99,.12,sign*.08);
   prone.footDirections[i].set(-1,0,0);prone.footNormals[i].copy(y).negate();
   prone.knees[i].copy(bendJoint(prone.feet[i],prone.sockets[i],new Vector3(0,.25,sign)));
   prone.shoulders[i].set(.25+sign*.018*Math.cos(t*3.2)*(1-plant),.24,0).addScaledVector(prone.shoulderAxis,sign*.205);
   const arm=paddleArmPose(prone.shoulders[i],sign,t*3.2/(Math.PI*2)+i*.5);
   prone.hands[i].copy(arm.hand);
   prone.hands[i].lerp(new Vector3(.08,boardDeck(.08,sign*.19)+.022,sign*.19),plant);
   const elbowPole=arm.elbow.clone().sub(prone.shoulders[i]).normalize().lerp(new Vector3(-.65,.25,sign*.35).normalize(),plant);
   prone.elbows[i].copy(bendJoint(prone.shoulders[i],prone.hands[i],elbowPole,.29));
   prone.handDirections[i].copy(prone.hands[i]).sub(prone.elbows[i]).normalize().lerp(x,plant).normalize();
   prone.handNormals[i].copy(y);
  }
  if(t<=4.6){Object.assign(pose,prone);}
  else{
   // KS take-off reference: lift the pelvis over the threading legs while
   // the chest stays over the palms. Both feet draw together, then pivot.
   const settled=surferPose(new Vector3(),x,y,z,0,curve(t,[[4.6,.88],[5.4,.88],[5.9,.4],[8,.4]]));
   const frame=(axis:Vector3,up:Vector3)=>new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(axis,up,new Vector3().crossVectors(axis,up)));
   const progress=curve(t,[[4.6,0],[4.88,0],[5.04,.05],[5.16,.08],[5.40,1],[8,1]]);
   const supportUp=x;
   const rotation=frame(z,supportUp).slerp(frame(settled.shoulderAxis,settled.torsoUp),progress);
   pose.shoulderAxis.copy(x).applyQuaternion(rotation);pose.torsoUp.copy(y).applyQuaternion(rotation);
   pose.chestFacing.crossVectors(pose.shoulderAxis,pose.torsoUp);
   pose.hip.set(curve(t,[[4.6,-.18],[4.82,-.27],[5.04,-.25],[5.40,settled.hip.x],[8,settled.hip.x]]),
    curve(t,[[4.6,.20],[4.82,.54],[5.04,.48],[5.40,settled.hip.y],[8,settled.hip.y]]),0);
   for(const [key,length,arch] of [['chest',.26,.04],['neck',.54,.08],['head',.69,.12]] as const)
    pose[key].copy(pose.hip).addScaledVector(pose.torsoUp,length).addScaledVector(y,arch*(1-progress));
   const release=ease((t-5.16)/.24);
   const pelvisTurn=ease((t-4.82)/.34);
   const socketAxis=z.clone().lerp(x,pelvisTurn).normalize();
   const step=ease((t-4.70)/.34);
   for(let i=0;i<2;i++){
    const sign=i===0?-1:1;
    pose.sockets[i].copy(pose.hip).addScaledVector(socketAxis,sign*.09);
    // One shared leg draw; no rear-foot-first step or front-foot hop.
    pose.feet[i].lerpVectors(prone.feet[i],settled.feet[i],step);
    const pivot=i===0?ease((t-4.84)/.20):ease((t-4.82)/.26);
    // Prone toes point aft with the instep down. Roll over the dragging toes
    // into a flat, forward-facing foot, then turn the whole leg into stance.
    // Keeping the prone foot flat/up while the knee bends forward reverses
    // the ankle. The contact point, not the ankle height, follows the deck.
    const ankleRoll=Math.PI*ease((t-4.60)/.22);
    pose.footDirections[i].copy(prone.footDirections[i]).applyAxisAngle(z,ankleRoll);
    pose.footNormals[i].copy(prone.footNormals[i]).applyAxisAngle(z,ankleRoll);
    const stanceYaw=Math.atan2(-settled.footDirections[i].z,settled.footDirections[i].x)*pivot;
    pose.footDirections[i].applyAxisAngle(y,stanceYaw);
    pose.footNormals[i].applyAxisAngle(y,stanceYaw);
    if(i===1){
     pose.feet[i].z-=.10*Math.sin(Math.PI*step);
     const deck=boardDeck(pose.feet[i].x,pose.feet[i].z)+.0275;
     const contact=ease(step/.18);
     pose.feet[i].y=prone.feet[i].y*(1-contact)+deck*contact;
    }
    const deck=boardDeck(pose.feet[i].x,pose.feet[i].z)+.0275;
    const toeContact=ease((t-4.6)/.10);
    pose.feet[i].y=pose.feet[i].y*(1-toeContact)+(deck+Math.max(0,-pose.footDirections[i].y)*.13)*toeContact;
    const kneePole=new Vector3(0,.25,sign).lerp(new Vector3(1,i===0?.40:0,i===0?-.45:-.25),ease((t-4.6)/.22))
     .applyAxisAngle(y,stanceYaw)
     .lerp(settled.knees[i].clone().sub(settled.feet[i]).normalize(),release);
    pose.knees[i].copy(bendJoint(pose.feet[i],pose.sockets[i],kneePole));
    // Shoulder sockets rotate with the ribcage, never independently.
    pose.shoulders[i].copy(pose.hip).addScaledVector(pose.torsoUp,.425).addScaledVector(pose.shoulderAxis,sign*.205);
    // Preserve the original prone shoulder at the start of the push.
    const push=ease((t-4.6)/.22);
    pose.shoulders[i].lerpVectors(prone.shoulders[i],pose.shoulders[i].clone(),push);
    pose.hands[i].lerpVectors(prone.hands[i],settled.hands[i],release);
    const reach=pose.hands[i].clone().sub(pose.shoulders[i]);
    if(release>0&&reach.length()>.565)pose.hands[i].copy(pose.shoulders[i]).add(reach.setLength(.565));
    const pole=new Vector3(-.65,.25,sign*.35).normalize().lerp(new Vector3(0,-1,0).addScaledVector(pose.shoulderAxis,sign*.4),release);
    pose.elbows[i].copy(bendJoint(pose.shoulders[i],pose.hands[i],pole,.29));
    pose.handDirections[i].lerpVectors(x,settled.handDirections[i],release).normalize();
    pose.handNormals[i].lerpVectors(y,settled.handNormals[i],release).normalize();
   }
  }
  phase=t<4.6?'Alternating paddle strokes':t<4.70?'Press / lift pelvis':t<4.82?'Both feet draw / front foot slides':t<5.16?'Plant tail / pivot front foot':t<5.40?'Release hands / low stance':'Settle into stance';
  if(t>=4&&t<4.6)phase='Finish stroke / plant palms';
  headYaw=0;
 }
 const orientation=new Quaternion().setFromAxisAngle(y,heading).multiply(new Quaternion().setFromAxisAngle(z,pitch));
 rotatePose(pose,orientation,new Vector3(0,lift,0));
 const boardQuaternion=orientation.clone().multiply(new Quaternion().setFromAxisAngle(x,bank));
 return {pose,phase,lift,bank,headYaw,compression,boardQuaternion};
}
