import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createAirLipPiercePose,lipPiercePoseWeight} from './surf-lip-pierce-pose';

test('lip-pierce tuck holds through impact and eases out through recovery',()=>{
 assert.equal(lipPiercePoseWeight(-.1),0);assert.equal(lipPiercePoseWeight(Number.NaN),0);
 assert.equal(lipPiercePoseWeight(.12),1);assert.ok(lipPiercePoseWeight(.62)>0&&lipPiercePoseWeight(.62)<1);
 assert.equal(lipPiercePoseWeight(.92),0);
});

test('lip-pierce pose dives the head forward and restores the authored rig exactly',()=>{
 const root=new T.Group(),model=new T.Group();root.add(model);
 let parent:T.Object3D=model;
 for(const name of ['pelvis','spine_01','spine_02','spine_03','neck_01','Head']){
  const bone=new T.Bone();bone.name=name;bone.position.y=name==='pelvis'?0:.2;parent.add(bone);parent=bone;
 }
 const head=model.getObjectByName('Head')!,headBefore=head.getWorldPosition(new T.Vector3());
 const bones:T.Bone[]=[];model.traverse(object=>{if(object instanceof T.Bone)bones.push(object);});
 const rotations=bones.map(bone=>bone.quaternion.clone()),lengths=bones.slice(1).map((bone,index)=>bone.getWorldPosition(new T.Vector3()).distanceTo(bones[index].getWorldPosition(new T.Vector3()))),pose=createAirLipPiercePose(root,model);
 assert.equal(pose.update(.12),1);const headAfter=head.getWorldPosition(new T.Vector3());
 assert.ok(headAfter.x>headBefore.x+.2,'neck and shoulders fold into the wave face');
 assert.ok(headAfter.y<headBefore.y-.1,'head drops into the lip');
 const dippedLengths=bones.slice(1).map((bone,index)=>bone.getWorldPosition(new T.Vector3()).distanceTo(bones[index].getWorldPosition(new T.Vector3())));
 assert.ok(dippedLengths.every((length,index)=>Math.abs(length-lengths[index])<1e-12),'joint rotations retain segment lengths');
 const dipped=bones.map(bone=>bone.quaternion.clone());
 pose.update(.12);assert.deepEqual(bones.map(bone=>bone.quaternion.toArray()),dipped.map(q=>q.toArray()),'sampling the same landing time never accumulates rotation');
 pose.restore();root.updateWorldMatrix(true,true);
 assert.deepEqual(bones.map(bone=>bone.quaternion.toArray()),rotations.map(q=>q.toArray()));
 assert.ok(head.getWorldPosition(new T.Vector3()).distanceTo(headBefore)<1e-8);
});
