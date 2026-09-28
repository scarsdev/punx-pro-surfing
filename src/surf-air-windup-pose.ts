import * as T from 'three';

/** Lead an air with the chest and gaze, keeping the pelvis and both feet on deck.
 * The lab supplies an unreflected model, then mirrors the completed stance. */
export function createAirWindupPose(model:T.Object3D){
 const spine=['spine_01','spine_02','spine_03'].map(n=>model.getObjectByName(n)).filter((b):b is T.Object3D=>!!b);
 const neck=model.getObjectByName('neck_01');
 const saved=new Map<T.Object3D,T.Quaternion>();
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const q=new T.Quaternion(),parent=new T.Quaternion(),delta=new T.Quaternion(),up=new T.Vector3(0,1,0);
 const orientation=(bone:T.Object3D,out:T.Quaternion)=>{
  bone.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,bone.matrixWorld);
  return out.setFromRotationMatrix(rotation.extractRotation(relative)).normalize();
 };
 function restore(){for(const [bone,value]of saved)bone.quaternion.copy(value);saved.clear();}
 function turn(bone:T.Object3D,angle:number){
  saved.set(bone,bone.quaternion.clone());orientation(bone,q);orientation(bone.parent!,parent);
  delta.setFromAxisAngle(up,angle);bone.quaternion.copy(parent.invert().multiply(q.premultiply(delta)));
  bone.updateWorldMatrix(false,true);
 }
 return {restore,update(amount:number,stanceSign:number){
  restore();if(!Number.isFinite(amount)||Math.abs(amount)<.0001)return;
  model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
  const angle=T.MathUtils.clamp(amount,-1,1)*stanceSign*T.MathUtils.degToRad(44);
  for(const bone of spine)turn(bone,angle/3);
  if(neck)turn(neck,angle*.20);
 }};
}
