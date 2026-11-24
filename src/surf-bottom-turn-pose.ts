import * as T from 'three';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';

export interface BottomTurnPoseInput {
 dt:number; enabled:boolean; grounded:boolean; stanceSign:1|-1;
 commitment:number; extension:number; grab:number; clip:string; bank?:number;
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const riding=new Set(['Trim','Pump','BottomTurn','BottomTurnExit','TopCarve','TopCarveExit','PowerCarve','PowerCarveExit','BottomTurnHeel','BottomTurnHeelExit','TopTurnToe','TopTurnToeExit','TopTurnToeHack','TopTurnToeHackExit','TopTurnToeCarve','TopTurnToeCarveExit','TopTurnToeVert','TopTurnToeVertExit']);
const wrap=(a:number)=>T.MathUtils.euclideanModulo(a+Math.PI,2*Math.PI)-Math.PI;

/** Frontside bottom-turn arms on the existing compressed riding pose.
 * Canonical rider coordinates: +X nose, +Y deck up, +Z toes/inside rail.
 * Apply after the body/secondary layers, before grabs and the display mirror.
 * The trailing palm lowers outside the toe rail; the leading hand guides the nose.
 * The loaded crouch keeps the soles fixed; no board or water forces are changed. */
export function createBottomTurnPose(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig;
 const get=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Missing bottom-turn joint ${n}`);return r;};
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);return new T.Quaternion().setFromRotationMatrix(rotation).normalize();};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(orientation(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const chains=(['l','r'] as const).map(side=>{
  const upper=get(`upperarm_${side}`),lower=get(`lowerarm_${side}`),hand=get(`hand_${side}`);
  const normal=V(0,side==='l'?-1:1);
  return {side,upper,lower,hand,
   upperFrame:limbFrame(lower.p.clone().sub(upper.p),normal).invert().multiply(upper.q),
   lowerFrame:limbFrame(hand.p.clone().sub(lower.p),normal).invert().multiply(lower.q),
   handFrame:limbFrame(get(`middle_01_${side}`).p.clone().sub(hand.p),V(0,1)).invert().multiply(hand.q),
   saved:[upper,lower,hand].map(r=>({bone:r.bone,q:new T.Quaternion()}))};
 });
 const core=['pelvis','spine_01','spine_02','spine_03','neck_01',
  'thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'].map(n=>({bone:get(n).bone,p:V(),q:new T.Quaternion()}));
 const legs=(['l','r'] as const).map(side=>({side,thigh:get(`thigh_${side}`).bone,calf:get(`calf_${side}`).bone,foot:get(`foot_${side}`).bone}));
 const aim=(bone:T.Object3D,child:T.Object3D,target:T.Vector3)=>{
  const at=point(bone),from=point(child).sub(at).normalize(),to=target.clone().sub(at).normalize();
  orient(bone,orientation(bone).premultiply(new T.Quaternion().setFromUnitVectors(from,to)));
 };
 let weight=0,release=0,bank=0,applied=false;
 const metrics={weight:0};
 function restore(){if(!applied)return;for(const c of chains)for(const s of c.saved)s.bone.quaternion.copy(s.q);for(const c of core){c.bone.position.copy(c.p);c.bone.quaternion.copy(c.q);}applied=false;root.updateWorldMatrix(true,true);}
 function clear(){restore();weight=release=bank=metrics.weight=0;}
 return {restore,clear,metrics,update(input:BottomTurnPoseInput){
  restore();
  if(!input.enabled||!input.grounded||input.stanceSign!==-1||input.grab>.001||!riding.has(input.clip)){clear();return;}
  if(input.dt>0&&Number.isFinite(input.dt)){
   bank=Number.isFinite(input.bank)?T.MathUtils.clamp(input.bank!,-1.2,1.2):0;
   const dt=Math.min(input.dt,.1),target=T.MathUtils.clamp(input.commitment,0,1);
   weight+=(target-weight)*(1-Math.exp(-dt/(target>weight?.12:.22)));
   release+=(T.MathUtils.clamp(input.extension,0,1)-release)*(1-Math.exp(-dt/.12));
   if(target===0&&weight<1e-5)weight=0;
  }
  metrics.weight=weight;if(weight===0)return;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  for(const c of chains)for(const s of c.saved)s.q.copy(s.bone.quaternion);
  for(const c of core){c.p.copy(c.bone.position);c.q.copy(c.bone.quaternion);}applied=true;
  const rearShoulder=point(chains[1].upper.bone);
  const feet=legs.map(l=>({p:point(l.foot),q:orientation(l.foot)}));
  const load=weight*(1-release*.85),hips=get('pelvis').bone;
  const seat=point(hips).add(V(.035,-.17,.025).multiplyScalar(load));
  hips.position.copy(hips.parent!.worldToLocal(root.localToWorld(seat)));hips.updateWorldMatrix(false,true);
  const lateral=point(chains[0].upper.bone).sub(point(chains[1].upper.bone)).normalize();
  for(const name of ['spine_01','spine_02','spine_03','neck_01']){
   const bone=get(name).bone,angle=(name==='neck_01'?-.09:.20/3)*load;
   orient(bone,orientation(bone).premultiply(new T.Quaternion().setFromAxisAngle(lateral,angle)));
  }
  // A folded rear knee and a leading thigh under the chest avoid a symmetric
  // squat. Retain each ankle and sole orientation through the deeper load.
  legs.forEach((leg,i)=>{
   const hip=point(leg.thigh),knee=point(leg.calf),ankle=point(leg.foot),axis=feet[i].p.clone().sub(hip).normalize();
   const pole=knee.clone().sub(hip);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const tuck=V(i===0?-.25:.85,.2,1);tuck.addScaledVector(axis,-tuck.dot(axis)).normalize();
   pole.lerp(tuck,load*(i===0?.35:.65)).normalize();
   const bend=solveHinge(hip,feet[i].p,pole,hip.distanceTo(knee),knee.distanceTo(ankle));
   aim(leg.thigh,leg.calf,bend.joint);aim(leg.calf,leg.foot,bend.end);orient(leg.foot,feet[i].q);
  });
  for(const c of chains){
   const front=c.side==='l',a=point(c.upper.bone),b=point(c.lower.bone),d=point(c.hand.bone);
   const upper=a.distanceTo(b),lower=b.distanceTo(d);
   const wrist=orientation(c.lower.bone).invert().multiply(orientation(c.hand.bone));
   let arm:{joint:T.Vector3;end:T.Vector3;normal:T.Vector3};
   if(front){
    // Classic-style leading arm: establish the humerus alongside the torso
    // first, then flex the forearm towards the nose. A wrist-first target
    // can put the hand in place while flaring the elbow ahead of the chest.
    const down=point(get('pelvis').bone).sub(point(get('spine_03').bone)).normalize();
    const forward=V(1,-.10+.25*release,.20);
    forward.addScaledVector(down,-forward.dot(down)).normalize();
    const normal=V().crossVectors(down,forward).normalize();
    const sourceUpper=b.clone().sub(a).normalize(),sourceLower=d.clone().sub(b).normalize();
    const sourceNormal=V().crossVectors(sourceUpper,sourceLower).normalize();
    const frame=limbFrame(sourceUpper,sourceNormal).slerp(limbFrame(down,normal),weight);
    const along=V(0,1).applyQuaternion(frame),plane=V(0,0,1).applyQuaternion(frame);
    const bend=T.MathUtils.lerp(sourceUpper.angleTo(sourceLower),(85-8*release)*Math.PI/180,weight);
    const joint=a.clone().addScaledVector(along,upper);
    arm={joint,end:joint.clone().addScaledVector(along.clone().applyAxisAngle(plane,bend),lower),normal:plane};
   }else{
   const offset=V(-.15,-.26,.30).lerp(V(-.15,-.24,.20),release);
   const target=d.clone().lerp(rearShoulder.clone().add(offset),weight),reach=target.clone().sub(a);
   if(reach.length()>(upper+lower)*.97)target.copy(a).add(reach.setLength((upper+lower)*.97));
   const axis=target.clone().sub(a).normalize();
   const sourceAxis=d.clone().sub(a).normalize(),pole=b.clone().sub(a);
   pole.addScaledVector(sourceAxis,-pole.dot(sourceAxis)).normalize();
   pole.lerp(V(-.6,-.4,.25).normalize(),weight);
   const parent=orientation(c.upper.bone.parent!).invert(),armAxis=c.lower.localP.clone().normalize();
   const candidate=(angle:number)=>{
    const solution=solveHinge(a,target,pole.clone().applyAxisAngle(axis,angle),upper,lower);
    const q=limbFrame(solution.joint.clone().sub(a),solution.normal).multiply(c.upperFrame);
    const delta=c.upper.localQ.clone().normalize().invert().multiply(parent.clone().multiply(q)).normalize();
    return {solution,roll:wrap(2*Math.atan2(V(delta.x,delta.y,delta.z).dot(armAxis),delta.w))};
   };
   // Rotate one shared elbow plane to avoid forearm counter-twist or a
   // reversed hinge. Preserve continuous shoulder roll during the blend.
   const source=c.upper.localQ.clone().normalize().invert().multiply(c.saved[0].q).normalize();
   const roll=wrap(2*Math.atan2(V(source.x,source.y,source.z).dot(armAxis),source.w));
   const desired=wrap(roll+wrap(15*Math.PI/180-roll)*weight);
   let angle=0,result=candidate(angle);
   for(let i=0;i<8&&Math.abs(wrap(result.roll-desired))>1e-5;i++){
    const derivative=wrap(candidate(angle+.001).roll-result.roll)/.001;if(Math.abs(derivative)<.05)break;
    angle-=T.MathUtils.clamp(wrap(result.roll-desired)/derivative,-.6,.6);result=candidate(angle);
   }
   arm=result.solution;

   }
   orient(c.upper.bone,limbFrame(arm.joint.clone().sub(a),arm.normal).multiply(c.upperFrame));
   orient(c.lower.bone,limbFrame(arm.end.clone().sub(arm.joint),arm.normal).multiply(c.lowerFrame));
   const handQ=orientation(c.lower.bone).multiply(wrist);
   const fingers=front?V(.8,-.3,.10):V(1,0,.25).applyAxisAngle(V(1),-bank);
   const palm=front?V(0,1,.6):V(0,1).applyAxisAngle(V(1),-bank);
   handQ.slerp(limbFrame(fingers,palm).multiply(c.handFrame),Math.sqrt(weight)*(1-release*.45));
   orient(c.hand.bone,handQ);
  }
 }};
}
