import * as T from 'three';
/** Upper-body counterbalance layered over the existing crouched stance.
 * Restore before every mixer sample; feet remain owned by the shared deck IK. */
export function createTailFlairPose(model:T.Object3D){
 const saved=new Map<T.Object3D,T.Quaternion>();
 const p=new T.Vector3(),end=new T.Vector3(),direction=new T.Vector3(),worldQ=new T.Quaternion(),parentQ=new T.Quaternion(),delta=new T.Quaternion(),rootQ=new T.Quaternion();
 function restore(){for(const [bone,q]of saved)bone.quaternion.copy(q);saved.clear();}
 function aim(bone:T.Object3D|undefined,child:T.Object3D|undefined,wanted:T.Vector3,weight:number){
  if(!bone||!child||!bone.parent)return;
  saved.set(bone,bone.quaternion.clone());bone.getWorldPosition(p);child.getWorldPosition(end);
  direction.copy(end).sub(p).normalize();wanted.normalize();
  delta.setFromUnitVectors(direction,wanted);bone.getWorldQuaternion(worldQ);bone.parent.getWorldQuaternion(parentQ);
  const target=parentQ.invert().multiply(delta.multiply(worldQ));bone.quaternion.slerp(target,weight);bone.updateWorldMatrix(false,true);
 }
 const leftShoulder=new T.Vector3(),rightShoulder=new T.Vector3(),spread=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3();
 return {restore,update(weight:number,balance:number,_stance:1|-1){
  if(weight<=0)return;model.updateWorldMatrix(true,true);model.getWorldQuaternion(rootQ);
  const left=model.getObjectByName('upperarm_l'),right=model.getObjectByName('upperarm_r');
  if(!left||!right)return;
  left.getWorldPosition(leftShoulder);right.getWorldPosition(rightShoulder);
  // Use the posed shoulder line so each arm opens away from the chest in
  // either stance, including the mirrored rider and a twisting torso.
  spread.copy(leftShoulder).sub(rightShoulder).normalize();
  up.set(0,1,0).applyQuaternion(rootQ);up.addScaledVector(spread,-up.dot(spread)).normalize();
  forward.crossVectors(spread,up).normalize();
  const wobble=T.MathUtils.clamp(balance,-1,1)*.16;
  for(const side of ['l','r']){
   const sign=side==='l'?1:-1;
   const upper=spread.clone().multiplyScalar(sign).addScaledVector(up,.06+wobble*sign).addScaledVector(forward,.10);
   const forearm=spread.clone().multiplyScalar(sign*.92).addScaledVector(up,-.16+wobble*sign).addScaledVector(forward,.24);
   aim(model.getObjectByName('upperarm_'+side),model.getObjectByName('lowerarm_'+side),upper,weight);
   aim(model.getObjectByName('lowerarm_'+side),model.getObjectByName('hand_'+side),forearm,weight);
  }
 }};
}
