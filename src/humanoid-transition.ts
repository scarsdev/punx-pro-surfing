import type {Bone, Quaternion, Vector3} from 'three';

type Joint = {bone:Bone};
export type BonePose = {p:Vector3;q:Quaternion}[];

export function captureBonePose(joints:Iterable<Joint>):BonePose {
 return [...joints].map(({bone})=>({p:bone.position.clone(),q:bone.quaternion.clone()}));
}

/** The target is already on the skeleton. Preserve it before writing the blend. */
export function blendBonePose(joints:Iterable<Joint>,from:BonePose,weight:number) {
 const w=Math.max(0,Math.min(1,weight));
 [...joints].forEach(({bone},i)=>{
  const target=bone.quaternion.clone();
  bone.position.lerpVectors(from[i].p,bone.position,w);
  // slerpQuaternions copies its first argument before reading its second:
  // passing bone.quaternion as that second argument loses the target pose.
  bone.quaternion.slerpQuaternions(from[i].q,target,w);
 });
}
