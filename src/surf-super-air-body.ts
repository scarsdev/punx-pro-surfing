import * as T from 'three';
import {limbFrame,solveHinge} from './humanoid-popup';
import type {AerialState} from './surf-aerial';

/** Velocity-driven body drag during powered ascent/fall. Physics owns the board;
 * authored grabs, tricks and landing preparation retain immediate pose ownership.
 * Apply on the unreflected driver before foot contact, then mirror in the caller.
 * Restore before the mixer. Simulation age keeps paused frames/replays exact. */
export function createSuperAirBodyPose(model:T.Object3D){
 const names=['pelvis','spine_01','spine_02','spine_03','neck_01',
  'clavicle_l','upperarm_l','lowerarm_l','hand_l','clavicle_r','upperarm_r','lowerarm_r','hand_r',
  'thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'];
 const bones=names.map(name=>model.getObjectByName(name));
 const saved=bones.map(b=>({b,p:new T.Vector3(),q:new T.Quaternion()}));
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const point=new T.Vector3(),q=new T.Quaternion(),parent=new T.Quaternion(),delta=new T.Quaternion();
 const along=new T.Vector3(1,0,0),up=new T.Vector3(0,1,0),across=new T.Vector3(0,0,1);
 const flow=new T.Vector3(),carrier=new T.Quaternion();
 let applied=false;
 const metrics={weight:0,ascent:0,descent:0,arms:0};
 function restore(){
  if(applied){for(const s of saved)if(s.b){s.b.position.copy(s.p);s.b.quaternion.copy(s.q);}model.updateWorldMatrix(true,true);}
  applied=false;metrics.weight=metrics.ascent=metrics.descent=metrics.arms=0;
 }
 function position(b:T.Object3D){return b.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);}
 function orientation(b:T.Object3D,out:T.Quaternion){
  b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);
  return out.setFromRotationMatrix(rotation.extractRotation(relative)).normalize();
 }
 function setOrientation(b:T.Object3D,desired:T.Quaternion){
  orientation(b.parent!,parent);b.quaternion.copy(parent.invert().multiply(desired)).normalize();b.updateWorldMatrix(false,true);
 }
 function turn(b:T.Object3D|undefined,axis:T.Vector3,angle:number){
  if(!b||Math.abs(angle)<1e-8)return;
  orientation(b,q);delta.setFromAxisAngle(axis,angle);setOrientation(b,q.premultiply(delta));
 }
 model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
 // Calibrate each anatomical hinge once from the initial rig pose. Keep
 // the elbow bend and wrist alignment; never stretch a segment to reach a pose.
 const arms=(['l','r'] as const).flatMap(side=>{
  const [clavicle,upper,lower,hand]=['clavicle','upperarm','lowerarm','hand'].map(n=>model.getObjectByName(`${n}_${side}`));
  if(!clavicle||!upper||!lower||!hand)return [];
  const d0=position(lower).sub(position(upper)),d1=position(hand).sub(position(lower));
  const normal=new T.Vector3().crossVectors(d0,d1).normalize();
  const lowerQ=orientation(lower,new T.Quaternion());
  return [{side,clavicle,upper,lower,hand,lengths:[d0.length(),d1.length()],
   correction:[limbFrame(d0,normal).invert().multiply(orientation(upper,new T.Quaternion())),
    limbFrame(d1,normal).invert().multiply(lowerQ)],
   wrist:lowerQ.clone().invert().multiply(orientation(hand,new T.Quaternion()))}];
 });
 const legs=(['l','r'] as const).flatMap(side=>{
  const [thigh,calf,foot]=['thigh','calf','foot'].map(n=>model.getObjectByName(`${n}_${side}`));
  return thigh&&calf&&foot?[{thigh,calf,foot}]:[];
 });
 function aim(b:T.Object3D,child:T.Object3D,target:T.Vector3){
  const start=position(b),current=position(child).sub(start).normalize(),desired=target.clone().sub(start).normalize();
  const orient=orientation(b,new T.Quaternion());
  setOrientation(b,orient.premultiply(new T.Quaternion().setFromUnitVectors(current,desired)));
 }
 function trailArms(amount:number,flutter:number,ripple:number){
  if(arms.length!==2||!bones[1]||!bones[4])return;
  // Build the chest frame from the posed shoulders/spine, not the board axes.
  // A flight vector can point through the chest after a yaw or mirrored stance.
  const lateral=position(arms[0].upper).sub(position(arms[1].upper)).normalize();
  const chestUp=position(bones[4]).sub(position(bones[1]));
  chestUp.addScaledVector(lateral,-chestUp.dot(lateral)).normalize();
  const back=new T.Vector3().crossVectors(chestUp,lateral).normalize();
  // Preserve the stream's aft/up-down direction. Correct only the component
  // that would pull a hand through the chest. Hands may sweep inward behind
  // the back; elbows route around the ribs before the forearms follow.
  const trailingFlow=flow.clone().addScaledVector(back,Math.max(0,.62-flow.dot(back))).normalize();
  for(const arm of arms){
   const side=arm.side==='l'?1:-1,noise=side===1?flutter:ripple;
   turn(arm.clavicle,up,side*.07*amount);
   const start=position(arm.upper),reach=(arm.lengths[0]+arm.lengths[1])*.98;
   // Long, almost extended arms stream along the rocket wake, not a broad
   // sideways bird pose. Keep a little separation and soft elbow flexion.
   const trailing=trailingFlow.clone().addScaledVector(lateral,side*.055)
    .addScaledVector(chestUp,.012*noise).normalize();
   const target=start.clone().addScaledVector(trailing,reach);
   const pole=back.clone().multiplyScalar(.90).addScaledVector(lateral,side*.40).addScaledVector(chestUp,.04);
   const hinge=solveHinge(start,target,pole,arm.lengths[0],arm.lengths[1]);
   const base=[arm.upper,arm.lower,arm.hand].map(b=>b.quaternion.clone());
   for(const [bone,end,correction] of [[arm.upper,hinge.joint,arm.correction[0]],[arm.lower,hinge.end,arm.correction[1]]] as const){
    const direction=end.clone().sub(position(bone)).normalize();
    setOrientation(bone,limbFrame(direction,hinge.normal).multiply(correction));
   }
   setOrientation(arm.hand,orientation(arm.lower,new T.Quaternion()).multiply(arm.wrist));
   turn(arm.hand,along,.065*noise);
   [arm.upper,arm.lower,arm.hand].forEach((b,i)=>b.quaternion.slerpQuaternions(base[i],b.quaternion.clone(),amount));
   arm.upper.updateWorldMatrix(false,true);
  }
 }
 return {restore,clear:restore,metrics,update(a:AerialState|undefined,age:number,stanceSign:1|-1=1){
  restore();
  if(!a?.superAir||!['launch','flight'].includes(a.phase))return;
  if(a.grab.weight>.001||a.trick.weight>.001||!['idle','caught'].includes(a.trick.phase))return;
  if(![age,a.flightTime,a.launchVy,a.height,a.progress,a.grab.weight,a.trick.weight,...a.velocity,...a.orientation].every(Number.isFinite)
   ||a.launchVy<=0||a.height<0||a.flightTime<0||a.remainingTime!==undefined&&!Number.isFinite(a.remainingTime))return;
  const smooth=T.MathUtils.smoothstep;
  // Respond to current air speed. Dividing by launch speed made a larger
  // Super Air look relaxed at the same fast ascent/fall speed.
  const rise=smooth(a.velocity[1],1.5,11);
  const fall=smooth(-a.velocity[1],1.5,6);
  const extension=1-smooth(a.progress,.82,.99);
  const landing=a.remainingTime===undefined?extension:Math.min(extension,smooth(a.remainingTime,.10,.35));
  const weight=smooth(a.flightTime,.07,.40)*landing,strength=rise+fall;
  if(weight*strength<1e-6)return;
  metrics.weight=weight;metrics.ascent=rise;metrics.descent=fall;
  for(const s of saved)if(s.b){s.p.copy(s.b.position);s.q.copy(s.b.quaternion);}applied=true;
  model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
  const feet=legs.map(leg=>({target:position(leg.foot),q:orientation(leg.foot,new T.Quaternion())}));
  carrier.fromArray(a.orientation).normalize().invert();
  flow.fromArray(a.velocity).applyQuaternion(carrier).negate().normalize();
  flow.z*=stanceSign;flow.applyQuaternion(model.quaternion.clone().invert());
  const flutter=Math.sin((age%(Math.PI*2/17.3))*17.3),ripple=Math.sin((age%(Math.PI*2/11.1))*11.1+1.7);
  const hips=bones[0];
  if(hips){
   hips.getWorldPosition(point).applyMatrix4(inverse);
   point.x+=(-.05*rise-.10*fall)*weight;
   // Compress into the board under acceleration and tuck deeper for the dive.
   // The following foot-contact solve bends the knees around planted soles.
   point.y-=((.085*rise+.11*fall)+.004*fall*flutter)*weight;
   model.localToWorld(point);hips.parent!.worldToLocal(point);hips.position.copy(point);hips.updateWorldMatrix(false,true);
  }
  // Bring the knees toward each other with the rear knee tucked forward.
  // Keep the feet wide on the board; lowering the pelvis alone makes a squat.
  legs.forEach((leg,i)=>{
   const hip=position(leg.thigh),knee=position(leg.calf),ankle=position(leg.foot);
   const axis=feet[i].target.clone().sub(hip).normalize();
   const pole=knee.clone().sub(hip);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const tuck=new T.Vector3(leg.thigh.name.endsWith('_l')?-.8:.8,.3,1);tuck.addScaledVector(axis,-tuck.dot(axis)).normalize();
   pole.lerp(tuck,weight*strength*.85).normalize();
   const solved=solveHinge(hip,feet[i].target,pole,hip.distanceTo(knee),knee.distanceTo(ankle));
   aim(leg.thigh,leg.calf,solved.joint);aim(leg.calf,leg.foot,solved.end);setOrientation(leg.foot,feet[i].q);
  });
  // Face into the rush before sweeping the arms. Leaving the shoulders in
  // the side-on surfing stance folds the leading arm across the back.
  if(arms.length===2){
   const lateral=position(arms[0].upper).sub(position(arms[1].upper)).normalize();
   const forward=new T.Vector3().crossVectors(lateral,up).normalize();
   const target=Math.atan2(-flow.x,-flow.z),current=Math.atan2(forward.x,forward.z);
   const yaw=Math.atan2(Math.sin(target-current),Math.cos(target-current));
   // Sin keeps the bounded twist continuous as a spinning board crosses 180°.
   const brace=T.MathUtils.clamp(Math.sin(yaw)*1.4,-.9,.9)*strength*weight;
   for(let i=1;i<=3;i++)turn(bones[i],up,brace/3);
  }
  const chest=(-.20*rise-.66*fall+.018*strength*ripple)*weight;
  for(let i=1;i<=3;i++)turn(bones[i],across,chest/3);
  turn(bones[3],up,.035*strength*flutter*weight);
  turn(bones[4],across,-chest*.38);
  // Ease out at the apex; rebuild a nose-down brace and trailing arms as fall
  // speed grows. Landing extension releases the full overlay before contact.
  metrics.arms=weight*smooth(strength,0,.85);
  trailArms(metrics.arms,flutter,ripple);
 }};
}
