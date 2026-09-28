import * as T from 'three';
import {solveHinge,type createHumanoidPopup} from './humanoid-popup';
const V=()=>new T.Vector3();
/** Rear-foot pressure on top of the authored ride. The hips settle toward the
 * tail and the rear knee folds while both soles retain their deck targets.
 * Applied in the canonical stance before mirroring, restored before sampling. */
export function createTailStallPose(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig;
 const bone=(name:string)=>rests.get(name)!.bone;
 const hips=bone('pelvis');
 const legs=(['l','r'] as const).map(side=>({thigh:bone(`thigh_${side}`),calf:bone(`calf_${side}`),foot:bone(`foot_${side}`)}));
 const saved=[hips,...legs.flatMap(l=>[l.thigh,l.calf,l.foot])].map(b=>({b,p:V(),q:new T.Quaternion()}));
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);return new T.Quaternion().setFromRotationMatrix(rotation).normalize();};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(orientation(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const aim=(b:T.Object3D,child:T.Object3D,target:T.Vector3)=>{
  const at=point(b),from=point(child).sub(at).normalize(),to=target.clone().sub(at).normalize();
  orient(b,orientation(b).premultiply(new T.Quaternion().setFromUnitVectors(from,to)));
 };
 let applied=false;
 function restore(){if(!applied)return;for(const s of saved){s.b.position.copy(s.p);s.b.quaternion.copy(s.q);}applied=false;root.updateWorldMatrix(true,true);}
 return {restore,clear:restore,update(stall:number,enabled:boolean){
  restore();const weight=enabled?T.MathUtils.clamp(stall/.8,0,1):0;if(weight<.001)return;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  for(const s of saved){s.p.copy(s.b.position);s.q.copy(s.b.quaternion);}applied=true;
  const feet=legs.map(l=>({p:point(l.foot),q:orientation(l.foot)}));
  const seat=point(hips).add(new T.Vector3(-.20,-.075,0).multiplyScalar(weight));
  hips.position.copy(hips.parent!.worldToLocal(root.localToWorld(seat)));hips.updateWorldMatrix(false,true);
  for(const [i,l] of legs.entries()){
   const hip=point(l.thigh),knee=point(l.calf),ankle=point(l.foot),axis=feet[i].p.clone().sub(hip).normalize();
   const pole=knee.clone().sub(hip).addScaledVector(axis,-knee.clone().sub(hip).dot(axis)).normalize();
   const bend=solveHinge(hip,feet[i].p,pole,hip.distanceTo(knee),knee.distanceTo(ankle));
   aim(l.thigh,l.calf,bend.joint);aim(l.calf,l.foot,bend.end);orient(l.foot,feet[i].q);
  }
 }};
}
