import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {tailFlairFrame,tailFlairFollow} from './surf-tail-flair-frame';
import {createTailFlair,TAIL_FLAIR_SLIDE_PITCH} from './surf-tail-flair';
import {ridingDefaults} from './wave';
import {BOARD,boardBottom} from './surf-board';

test('tail half stays offshore and nose stays over the face across curling sections',()=>{
 for(const time of [10,20,30,40])for(const x of [-10,10,30,60])for(const balance of [-1,0,1]){
  const f={...createTailFlair(),balance,pitch:TAIL_FLAIR_SLIDE_PITCH};const frame=tailFlairFrame(x,time,ridingDefaults,f);
  const nose=new Vector3(BOARD.nose,0,0).applyQuaternion(frame.orientation);
  const tail=new Vector3(BOARD.tail,0,0).applyQuaternion(frame.orientation);
  assert.ok(nose.dot(frame.face)>.6,'nose points shoreward even where local crest tangent reverses');
  assert.ok(tail.dot(frame.face)<-.6,'fins hang offshore');
  assert.ok(tail.y-nose.y>.3,'tail stays higher than nose across balance range');
  const pivot=new Vector3(0,boardBottom(0),0).applyQuaternion(frame.orientation).add(frame.position);
  assert.ok(pivot.distanceTo(frame.crest)<1e-8,'underside midpoint remains on crest through balance changes');
 }
});
test('balance visibly rocks the nose and tail in opposite directions and follow mirrors both breaks',()=>{
 const left=tailFlairFrame(30,30,ridingDefaults,{...createTailFlair(),balance:-1,pitch:TAIL_FLAIR_SLIDE_PITCH});
 const right=tailFlairFrame(30,30,ridingDefaults,{...createTailFlair(),balance:1,pitch:TAIL_FLAIR_SLIDE_PITCH});
 const nose=new Vector3(BOARD.nose,0,0),tail=new Vector3(BOARD.tail,0,0);
 assert.ok(nose.clone().applyQuaternion(left.orientation).y-nose.clone().applyQuaternion(right.orientation).y>.25);
 assert.ok(tail.clone().applyQuaternion(right.orientation).y-tail.clone().applyQuaternion(left.orientation).y>.25);
 const leftNose=nose.clone().applyQuaternion(left.orientation),rightNose=nose.clone().applyQuaternion(right.orientation);
 const pitch=(v:Vector3)=>Math.atan2(v.y,Math.hypot(v.x,v.z));
 assert.ok(Math.abs(pitch(leftNose)-pitch(rightNose)-.36)<1e-8,'balance retains its full angular travel at the steeper base tilt');
 const regular=tailFlairFollow(left.position,left.along,left.face,1),mirror=tailFlairFollow(left.position,left.along,left.face,-1);
 assert.equal(regular.position.x,-mirror.position.x);assert.equal(regular.target.x,-mirror.target.x);
 assert.ok(regular.position.clone().sub(left.position).dot(left.along)<-6);
});


test('the additional whole-board tilt raises the tail six inches about the lip pivot',()=>{
 const oldFrame=tailFlairFrame(30,30,ridingDefaults,{...createTailFlair(),pitch:-.38});
 const newFrame=tailFlairFrame(30,30,ridingDefaults,{...createTailFlair(),pitch:TAIL_FLAIR_SLIDE_PITCH});
 const tail=new Vector3(BOARD.tail,0,0);
 const rise=tail.clone().applyQuaternion(newFrame.orientation).y-tail.clone().applyQuaternion(oldFrame.orientation).y;
 assert.ok(Math.abs(rise-.1524)<1e-8,`tail rise ${rise}m`);
});
