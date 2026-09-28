import * as T from 'three';
import type {createHumanoidPopup} from './humanoid-popup';

/** Neck/head-only lip spotting. Target is in `reference` coordinates, so the
 * same sampled crest works on lefts/rights and natural/goofy without a yaw sign.
 * Restore FIRST on the next frame (after this was applied LAST to the body).
 * Caller gates entry, grabs, airs and wipeouts. No body/board movement is owned. */
export function createSurfTurnGaze(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>,reference:T.Object3D){
 const {root,rests}=rig;
 const neck=rests.get('neck_01')!,head=rests.get('Head')!,chest=rests.get('spine_03')!;
 const bones=[neck.bone,head.bone],saved=new Map<T.Object3D,T.Quaternion>();
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 let weight=0;
 function restore(){for(const [b,q] of saved)b.quaternion.copy(q);saved.clear();root.updateWorldMatrix(true,true);}
 function clear(){restore();weight=0;}
 function orientation(b:T.Object3D){
  b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);
  return new T.Quaternion().setFromRotationMatrix(rotation).normalize();
 }
 function orient(b:T.Object3D,q:T.Quaternion){b.quaternion.copy(orientation(b.parent!).invert().multiply(q));b.updateWorldMatrix(false,true);}
 return {restore,clear,get weight(){return weight;},update(dt:number,amount:number,target:T.Vector3,enabled=true){
  restore();if(!enabled||!Number.isFinite(amount)||!target.toArray().every(Number.isFinite)){clear();return;}
  const wanted=T.MathUtils.clamp(amount,0,1);
  if(dt>0&&Number.isFinite(dt))weight+=(wanted-weight)*(1-Math.exp(-Math.min(dt,.1)/(wanted>weight?.09:.18)));
  if(wanted===0&&weight<1e-5)weight=0;if(weight===0)return;
  inverse.copy(root.matrixWorld).invert();
  const at=reference.localToWorld(target.clone()).applyMatrix4(inverse);
  const origin=head.bone.getWorldPosition(v()).applyMatrix4(inverse),forward=at.sub(origin).normalize();
  if(forward.lengthSq()<.5)return;
  // Gravity/reference up, not the rolled board up, avoids a sideways head.
  const zero=reference.localToWorld(v()).applyMatrix4(inverse);
  const up=reference.localToWorld(v(0,1)).applyMatrix4(inverse).sub(zero).normalize();
  const right=v().crossVectors(up,forward);if(right.lengthSq()<1e-8)return;right.normalize();
  const correctedUp=v().crossVectors(forward,right).normalize();
  const desired=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,correctedUp,forward));
  const torso=orientation(chest.bone).multiply(chest.q.clone().invert());
  const angle=torso.angleTo(desired),limit=T.MathUtils.degToRad(80);
  if(angle>limit)desired.copy(torso.slerp(desired,limit/angle));
  const original=bones.map(b=>orientation(b));bones.forEach(b=>saved.set(b,b.quaternion.clone()));
  orient(neck.bone,original[0].slerp(desired.clone().multiply(neck.q),weight*.45));
  orient(head.bone,original[1].slerp(desired.multiply(head.q),weight));
 }};
}
