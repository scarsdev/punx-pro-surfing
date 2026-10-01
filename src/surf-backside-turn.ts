import * as T from 'three';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';

export interface BacksideTurnInput {
 /** Simulation seconds; zero freezes the envelope and sampled pose controls. */
 dt:number;
 enabled:boolean;
 grounded:boolean;
 /** surferStanceSign(stance, handedness): +1 is backside on either wave. */
 stanceSign:1|-1;
 /** Semantic bottom-turn commitment [0,1], from the live maneuver state.
  * Do NOT derive this from V4's clip name: TopCarve also supplies heelside bank. */
 bottomTurn:number;
 compression:number;
 /** Release/drive extension [0,1]; hips rise before the trailing arm recovers. */
 extension?:number;
 /** Authored board bank around its longitudinal axis, in the anatomy frame. */
 boardBank?:number;
 grab?:number;
 /** V4 clip when available. Entry, paddle, air and wipeout clips are excluded. */
 clip?:string;
}

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const X=V(1),Y=V(0,1),Z=V(0,0,1);
const unit=(v:number)=>Number.isFinite(v)?T.MathUtils.clamp(v,0,1):0;
const ridingClips=new Set(['Trim','Pump','BottomTurn','TopCarve','PowerCarve',
 'BottomTurnExit','TopCarveExit','PowerCarveExit','BottomTurnHeel','BottomTurnHeelExit','TopTurnToe','TopTurnToeExit','TopTurnToeHack','TopTurnToeHackExit','TopTurnToeCarve','TopTurnToeCarveExit','TopTurnToeVert','TopTurnToeVertExit']);

/** Original procedural heelside gesture on the existing humanoid hierarchy.
 * Inputs are unreflected gameplay values; targets are in rig.root's metre frame:
 * +X nose, +Y deck up, +Z toes, -Z heels. Parent wave/body mirrors cancel here.
 *
 * Integration (both V3 and V4): restore() BEFORE the next base pose/mixer;
 * update() AFTER the base pose/stance/drive overlays, BEFORE final foot contact.
 * Restore later overlays first (reverse application order). Call update every
 * frame, including V3 frames whose cached base pose did not change; restore()
 * retains the envelope so dt=0 can reapply the same gesture. clear() restores
 * and resets on model/stance/reset/dispose. Do not create this from a posed rig
 * without its original createHumanoidPopup rests.
 *
 * This layer owns no board transform, clip clock, forces or water contact.
 * Hands express the turn, not water contact; a sampled contact pass may follow.
 */
export function createSurfBacksideTurn(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig;
 const get=(name:string)=>{const rest=rests.get(name);if(!rest)throw new Error(`Missing backside turn joint: ${name}`);return rest;};
 const core=['pelvis','spine_01','spine_02','spine_03','neck_01','Head','clavicle_l','clavicle_r'];
 const limbs=['l','r'].map(side=>({side,
  thigh:get(`thigh_${side}`).bone,calf:get(`calf_${side}`).bone,foot:get(`foot_${side}`).bone,
  upper:get(`upperarm_${side}`).bone,lower:get(`lowerarm_${side}`).bone,hand:get(`hand_${side}`).bone}));
 const bones=[...core.map(n=>get(n).bone),...limbs.flatMap(l=>[l.thigh,l.calf,l.foot,l.upper,l.lower,l.hand])];
 const saved=new Map<T.Object3D,{p:T.Vector3;q:T.Quaternion}>();
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const frames=new Map<string,T.Quaternion>();
 const handFrames=new Map(limbs.map(({side})=>[side,limbFrame(get(`middle_01_${side}`).p.clone().sub(get(`hand_${side}`).p),Y).invert().multiply(get(`hand_${side}`).q)]));
 for(const {side} of limbs){
  for(const [bone,child,normal] of [
   [`thigh_${side}`,`calf_${side}`,X],[`calf_${side}`,`foot_${side}`,X],
   [`upperarm_${side}`,`lowerarm_${side}`,side==='l'?Y.clone().negate():Y],
   [`lowerarm_${side}`,`hand_${side}`,side==='l'?Y.clone().negate():Y],
  ] as const)frames.set(bone,limbFrame(get(child).p.clone().sub(get(bone).p),normal).invert().multiply(get(bone).q));
 }
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{
  b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);
  rotation.extractRotation(relative);return new T.Quaternion().setFromRotationMatrix(rotation).normalize();
 };
 function orient(b:T.Object3D,q:T.Quaternion){
  b.quaternion.copy(orientation(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);
 }
 const aim=(b:T.Object3D,target:T.Vector3,normal:T.Vector3)=>
  orient(b,limbFrame(target.clone().sub(point(b)),normal).multiply(frames.get(b.name)!));
 function position(b:T.Object3D,target:T.Vector3){
  b.position.copy(b.parent!.worldToLocal(root.localToWorld(target.clone())));b.updateWorldMatrix(false,true);
 }
 let weight=0,lead=0,trail=0,compression=0,extension=0,boardBank=0;
 const metrics={weight:0,lead:0,trail:0,maxFootError:0};
 function restore(){
  for(const [b,s] of saved){b.position.copy(s.p);b.quaternion.copy(s.q);}saved.clear();
  root.updateWorldMatrix(true,true);
 }
 function clear(){restore();weight=lead=trail=compression=extension=boardBank=0;Object.assign(metrics,{weight:0,lead:0,trail:0,maxFootError:0});}
 return {restore,clear,metrics,update(input:BacksideTurnInput){
  restore();
  // Hard contact/ownership boundaries never crossfade this pose into a grab,
  // entry or aerial. Ordinary release uses bottomTurn=0 with enabled=true.
  if(!input.enabled||!input.grounded||input.stanceSign!==1||(input.grab??0)>.001
   ||(input.clip!==undefined&&!ridingClips.has(input.clip))){clear();return metrics;}
  const dt=Number.isFinite(input.dt)?Math.max(0,Math.min(input.dt,.1)):0;
  if(dt>0){
   boardBank=Number.isFinite(input.boardBank)?T.MathUtils.clamp(input.boardBank!,-1.4,1.4):0;
   const target=unit(input.bottomTurn);
   weight+=(target-weight)*(1-Math.exp(-dt/(target>weight?.15:.20)));
   // Lead into the turn quickly, but keep looking/driving through its exit.
   lead+=(target-lead)*(1-Math.exp(-dt/(target>lead?.065:.24)));
   // Follow the body envelope, not the stick: the rear-arm sweep arrives last.
   trail+=(weight-trail)*(1-Math.exp(-dt/.18));
   compression+=(unit(input.compression)-compression)*(1-Math.exp(-dt/.10));
   extension+=(unit(input.extension??0)-extension)*(1-Math.exp(-dt/.10));
   if(target===0&&Math.max(weight,lead,trail)<1e-5)weight=lead=trail=0;
  }
  Object.assign(metrics,{weight,lead,trail,maxFootError:0});
  if(Math.max(weight,lead,trail)===0)return metrics;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  for(const b of bones)saved.set(b,{p:b.position.clone(),q:b.quaternion.clone()});
  const baseQ=new Map(bones.map(b=>[b,orientation(b)]));
  const chains=limbs.map(l=>({...l,ankle:point(l.foot),knee:point(l.calf),hip:point(l.thigh),
   wrist:point(l.hand),elbow:point(l.lower),shoulder:point(l.upper)}));
  const hips=get('pelvis').bone;
  const support=chains[0].ankle.clone().lerp(chains[1].ankle,.56-.06*extension);
  // The reference compresses over the feet, not into a chair behind the rail.
  // Keep the pelvis above the shins, then recenter and rise into the drive.
  const seat=support.clone().add(V(.015,.54-.10*compression+.13*extension,-.07+.04*extension));
  position(hips,point(hips).lerp(seat,weight));
  const hipsQ=new T.Quaternion().setFromEuler(new T.Euler(.08,.28+.14*extension,-.10,'YXZ'));
  const chestQ=new T.Quaternion().setFromEuler(new T.Euler(.18-.06*extension,.95+.25*extension,-.20+.08*extension,'YXZ'));
  const gazeQ=new T.Quaternion().setFromEuler(new T.Euler(-.10,1.42+.12*extension,-.12,'YXZ'));
  // Authored bank already tips the entire board/rider. Counter some of it at
  // the hips/chest rather than stacking a second full laid-back inclination.
  const bank=boardBank;
  const counterBank=new T.Quaternion().setFromAxisAngle(X,-bank*.62);
  const armCounterBank=new T.Quaternion().setFromAxisAngle(X,-bank);
  hipsQ.premultiply(counterBank);chestQ.premultiply(counterBank);gazeQ.premultiply(counterBank);
  function corePose(name:string,q:T.Quaternion,amount:number){
   const b=get(name).bone;orient(b,baseQ.get(b)!.clone().slerp(q.clone().multiply(get(name).q),amount));
  }
  corePose('pelvis',hipsQ,weight);
  ['spine_01','spine_02','spine_03'].forEach((name,i)=>corePose(name,hipsQ.clone().slerp(chestQ,(i+1)/3),lead));
  corePose('neck_01',chestQ.clone().slerp(gazeQ,.6),lead);corePose('Head',gazeQ,lead);
  for(const {side} of limbs)corePose(`clavicle_${side}`,chestQ,lead);
  // Project the pelvis into BOTH reach shells before the leg solves. Changing
  // only joint rotations below preserves the physical lengths of every bone.
  for(let pass=0;pass<16;pass++){
   let error=0;
   for(const c of chains){
    const a=c.hip.distanceTo(c.knee),b=c.knee.distanceTo(c.ankle);
    const min=Math.sqrt(a*a+b*b+2*a*b*Math.cos(135*Math.PI/180))+.002,max=a+b-.006;
    const offset=point(c.thigh).sub(c.ankle),distance=offset.length();
    const wanted=T.MathUtils.clamp(distance,min,max),difference=wanted-distance;
    if(Math.abs(difference)>1e-7){
     position(hips,point(hips).addScaledVector(offset.normalize(),difference));error=Math.max(error,Math.abs(difference));
    }
   }
   if(error<1e-7)break;
  }
  for(const c of chains){
   const front=c.side==='l',a=c.hip.distanceTo(c.knee),b=c.knee.distanceTo(c.ankle);
   const axis=c.ankle.clone().sub(c.hip).normalize();
   const oldPole=c.knee.clone().sub(c.hip);oldPole.addScaledVector(axis,-oldPole.dot(axis)).normalize();
   // Front knee tracks forward; the rear knee folds inward under the seat.
   const pole=oldPole.lerp(V(front?.20:1.10,front?.28:1.20,front?1:.50).normalize(),weight);
   const leg=solveHinge(point(c.thigh),c.ankle,pole,a,b);
   // Blend limb roll from the source as well as the positional pole. A small
   // envelope must not replace a V4 shoulder/knee roll in one frame.
   const solveAim=(bone:T.Object3D,child:T.Object3D,target:T.Vector3,normal:T.Vector3,amount:number)=>{
    const old=orientation(bone),from=point(child).sub(point(bone)).normalize(),to=target.clone().sub(point(bone)).normalize();
    const swung=new T.Quaternion().setFromUnitVectors(from,to).multiply(old);
    aim(bone,target,normal);orient(bone,swung.slerp(orientation(bone),amount));
   };
   solveAim(c.thigh,c.calf,leg.joint,leg.normal,weight);solveAim(c.calf,c.foot,leg.end,leg.normal,weight);
   orient(c.foot,baseQ.get(c.foot)!);
   metrics.maxFootError=Math.max(metrics.maxFootError,point(c.foot).distanceTo(c.ankle));
   // Correct the silhouette early in the load. Leaving half of TopCarve's
   // raised arms here kept the rear elbow folded against the torso at .93s.
   const shoulder=point(c.upper),amount=T.MathUtils.smoothstep(front?lead:trail,0,.35);
   // Hold the reference silhouette through the load. As the hips extend on
   // exit, lower the outstretched rear arm and lift the leading hand a little.
   // Interpolate along an arc so neither elbow folds halfway through the swap.
   const armExit=T.MathUtils.smoothstep(extension,.15,.85);
   const armOffset=(front?V(.015,-.49,.035).lerp(V(.17,-.405,.20),armExit)
    :V(0,-.005,.49).lerp(V(0,-.34,.35),armExit)).setLength(.49);
   const destination=shoulder.clone().add(armOffset.applyQuaternion(armCounterBank));
   const target=c.wrist.clone().lerp(destination,amount),reach=target.clone().sub(shoulder);
   const upper=c.shoulder.distanceTo(c.elbow),lower=c.elbow.distanceTo(c.wrist),limit=(upper+lower)*.96;
   if(reach.length()>limit)target.copy(shoulder).add(reach.setLength(limit));
   // Interpolate the bend plane, not two independent humerus/forearm rolls.
   // Separate quaternion blends introduced 58 degrees of counter-twist while
   // the hands were still entering the turn, despite a valid fully-held pose.
   const sourceAxis=c.wrist.clone().sub(c.shoulder).normalize();
   const sourcePole=c.elbow.clone().sub(c.shoulder);sourcePole.addScaledVector(sourceAxis,-sourcePole.dot(sourceAxis)).normalize();
   const wantedPole=(front?V(.25,-.65,.25):V(-.20,-.55,.60)).applyQuaternion(armCounterBank).normalize();
   const armPole=sourcePole.lerp(wantedPole,amount),reachAxis=target.clone().sub(shoulder).normalize();
   // A mathematically valid solve can roll the humerus through 140 degrees.
   // Rotate the common elbow plane around the reach axis until shoulder roll
   // is safe. This keeps the hand target AND the anatomical elbow hinge; a
   // post-solve shoulder clamp alone moves the relaxed hand away from the hip.
   const upperRest=get(c.upper.name),armAxis=get(c.lower.name).localP.clone().normalize();
   const parentInverse=orientation(c.upper.parent!).invert();
   const wrap=(a:number)=>T.MathUtils.euclideanModulo(a+Math.PI,2*Math.PI)-Math.PI;
   const candidate=(angle:number)=>{
    const solution=solveHinge(shoulder,target,armPole.clone().applyAxisAngle(reachAxis,angle),upper,lower);
    const q=limbFrame(solution.joint.clone().sub(shoulder),solution.normal).multiply(frames.get(c.upper.name)!);
    const delta=upperRest.localQ.clone().normalize().invert().multiply(parentInverse.clone().multiply(q)).normalize();
    return {solution,twist:wrap(2*Math.atan2(V(delta.x,delta.y,delta.z).dot(armAxis),delta.w))};
   };
   let plane=0,result=candidate(plane);
   // Pick one continuous roll from source to relaxed pose. Choosing the
   // nearest +/- limit independently flips 120 degrees at the angle seam.
   const sourceDelta=upperRest.localQ.clone().normalize().invert().multiply(saved.get(c.upper)!.q).normalize();
   const sourceRoll=wrap(2*Math.atan2(V(sourceDelta.x,sourceDelta.y,sourceDelta.z).dot(armAxis),sourceDelta.w));
   const relaxedRoll=(front?20:30)*Math.PI/180;
   const desired=wrap(sourceRoll+wrap(relaxedRoll-sourceRoll)*amount);
   for(let pass=0;pass<8&&Math.abs(wrap(result.twist-desired))>1e-5;pass++){
    const derivative=wrap(candidate(plane+.001).twist-result.twist)/.001;
    if(Math.abs(derivative)<.05)break;
    plane-=T.MathUtils.clamp(wrap(result.twist-desired)/derivative,-.6,.6);result=candidate(plane);
   }
   const arm=result.solution;aim(c.upper,arm.joint,arm.normal);aim(c.lower,arm.end,arm.normal);
   // Keep the lowered front wrist relaxed, fingers following its down/side
   // reach rather than pointing ahead with the old raised presentation hand.
   const localWrist=baseQ.get(c.lower)!.clone().invert().multiply(baseQ.get(c.hand)!);
   const wristQ=orientation(c.lower).multiply(localWrist);
   // Calibrate the actual finger axis, not a guessed twist of the wrist.
   const fingerDirection=front?V(.05,-1,.02).lerp(V(.15,-.96,.20),armExit)
    :V(.02,-.69,.72).lerp(V(.02,-.94,.34),armExit);
   wristQ.slerp(limbFrame(fingerDirection,front?Z:Y).multiply(handFrames.get(c.side)!).premultiply(armCounterBank),amount);
   orient(c.hand,wristQ);
  }
  root.updateWorldMatrix(true,true);return metrics;
 }};
}
