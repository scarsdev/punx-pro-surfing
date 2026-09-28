import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone,Vector3,Quaternion} from 'three';
import {captureBonePose,blendBonePose} from './humanoid-transition';

test('pose blending reaches the target rotation, not an aliased copy of the source',()=>{
 const bone=new Bone(),joints=[{bone}];
 const source=captureBonePose(joints);
 const target=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),1.2);
 for(const weight of [0,.25,.5,1]){
  bone.quaternion.copy(target);bone.position.set(2,1,0);
  blendBonePose(joints,source,weight);
  assert.ok(bone.quaternion.angleTo(new Quaternion().slerp(target,weight))<1e-7);
  assert.ok(bone.position.distanceTo(new Vector3(2,1,0).multiplyScalar(weight))<1e-7);
 }
 assert.equal(source[0].q.angleTo(new Quaternion()),0);
});
