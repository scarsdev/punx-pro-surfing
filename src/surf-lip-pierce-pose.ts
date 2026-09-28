import * as T from 'three';

const TARGETS:readonly [string,number][]=[
 ['spine_01',-.27],['spine_02',-.34],['spine_03',-.27],['neck_01',-.16],['Head',-.1],
];
const FORWARD_FOLD_AXIS=new T.Vector3(0,0,1);

/** Tuck into the face before impact, hold through the entry, then open out. */
export function lipPiercePoseWeight(time:number){
 if(!Number.isFinite(time)||time<0)return 0;
 return T.MathUtils.smoothstep(time,0,.08)*(1-T.MathUtils.smoothstep(time,.36,.92));
}

/** Upper-body dive layered over the aerial approach and carried through entry. */
export function createAirLipPiercePose(root:T.Object3D,model:T.Object3D){
 const byName=new Map<string,T.Bone>();
 model.traverse(object=>{if(object instanceof T.Bone)byName.set(object.name,object);});
 const joints=TARGETS.flatMap(([name,angle])=>{const bone=byName.get(name);return bone?[{bone,angle,original:new T.Quaternion(),saved:false}]:[];});
 const rootWorld=new T.Quaternion(),parentWorld=new T.Quaternion(),axis=new T.Vector3(),delta=new T.Quaternion();
 let weight=0;
 function restore(){
  for(const joint of joints)if(joint.saved){joint.bone.quaternion.copy(joint.original);joint.saved=false;}
  root.updateWorldMatrix(true,true);weight=0;
 }
 function update(time:number|null|undefined){
  restore();
  if(time===null||time===undefined)return 0;
  weight=lipPiercePoseWeight(time);if(weight<=0)return 0;
  for(const joint of joints){
   if(!joint.bone.parent)continue;
   root.updateWorldMatrix(true,true);root.getWorldQuaternion(rootWorld);joint.bone.parent.getWorldQuaternion(parentWorld);
   axis.copy(FORWARD_FOLD_AXIS).applyQuaternion(rootWorld).applyQuaternion(parentWorld.invert()).normalize();
   delta.setFromAxisAngle(axis,joint.angle*weight);joint.original.copy(joint.bone.quaternion);joint.saved=true;
   joint.bone.quaternion.premultiply(delta).normalize();
  }
  root.updateWorldMatrix(true,true);
  return weight;
 }
 return {restore,clear:restore,update,get weight(){return weight;}};
}
