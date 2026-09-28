import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {paddleArmPose} from './paddle-pose';

test('paddle cycle retains arm lengths, outboard elbows and continuous bends',()=>{
 for(const sign of [-1,1]){
  const shoulder=new Vector3(.25,.24,sign*.205);
  let last=paddleArmPose(shoulder,sign,0);
  for(let step=0;step<=1000;step++){
   const arm=paddleArmPose(shoulder,sign,step/1000);
   assert.ok(Math.abs(arm.elbow.distanceTo(shoulder)-.29)<1e-8);
   assert.ok(Math.abs(arm.elbow.distanceTo(arm.hand)-.29)<1e-8);
   assert.ok((arm.elbow.z-shoulder.z)*sign>0);
   assert.ok(arm.elbow.y-shoulder.y<.15,'recovery elbow must not lift over the back');
   assert.ok(arm.elbow.x-shoulder.x>-.25,'limit rearward upper-arm extension');
   assert.ok((arm.hand.z-shoulder.z)*sign>0);
   assert.ok(arm.elbow.distanceTo(last.elbow)<.01,'no elbow flips');
   assert.ok(arm.hand.distanceTo(last.hand)<.01,'no wrist jumps');
   last=arm;
  }
 }
});
test('paddle pulls underwater and recovers with elbow above the wrist',()=>{
 const shoulder=new Vector3(.25,.24,.205);
 for(const phase of [.18,.28,.38])assert.ok(paddleArmPose(shoulder,1,phase).hand.y<0);
 for(const phase of [.67,.75,.82]){
  const arm=paddleArmPose(shoulder,1,phase);
  assert.ok(arm.hand.y>.10,'recovery hand clears the water without lifting over the shoulder');
  assert.ok(arm.elbow.y>arm.hand.y);
 }
 assert.ok(paddleArmPose(shoulder,1,0).hand.x>shoulder.x);
 assert.ok(paddleArmPose(shoulder,1,.55).hand.x<shoulder.x);
});
