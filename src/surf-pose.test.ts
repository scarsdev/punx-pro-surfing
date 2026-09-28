import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {surferPose,SURF_STANCE} from './surf-pose';
test('rear forearm follows the front forearm through trim and both loaded turns',()=>{
 const args=[new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)] as const;
 for(const lean of [-.95,-.6,-.2,0,.2,.6,.95])for(const compression of [.15,.6,.95]){
  const p=surferPose(...args,lean*.7,compression,lean,.65);
  const rear=p.hands[0].clone().sub(p.elbows[0]).normalize();
  const front=p.hands[1].clone().sub(p.elbows[1]).normalize();
  assert.ok(rear.dot(front)>Math.cos(10*Math.PI/180),'forearms should point almost parallel');
  assert.ok(Math.abs(p.hands[0].distanceTo(p.elbows[0])-.29)<1e-8);
 }
});
test('arms and grab targets remain continuous when crossing neutral rail',()=>{
 const args=[new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)] as const;
 for(const grab of [0,1]){
  const left=surferPose(...args,0,.6,-.00001,.6,grab),right=surferPose(...args,0,.6,.00001,.6,grab);
  for(let i=0;i<2;i++){
   assert.ok(left.hands[i].distanceTo(right.hands[i])<.001);
   assert.ok(left.elbows[i].distanceTo(right.elbows[i])<.001);
  }
 }
});
test('shoulders follow an orthonormal torso frame and elbows stay on their side of the chest',()=>{
 const args=[new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)] as const;
 for(const lean of [-.9,-.4,0,.4,.9]){
  const p=surferPose(...args,lean*.7,.6,lean,.6);
  assert.ok(Math.abs(p.shoulderAxis.dot(p.torsoUp))<1e-8);
  assert.ok(Math.abs(p.chestFacing.length()-1)<1e-8);
  assert.ok(Math.abs(p.shoulders[0].distanceTo(p.shoulders[1])-.41)<1e-8);
  p.elbows.forEach((elbow,i)=>{
   const offset=elbow.clone().sub(p.shoulders[i]);
   // A loaded elbow may tuck inside its shoulder, but must not cross the chest.
   const center=p.shoulders[0].clone().add(p.shoulders[1]).multiplyScalar(.5);
   assert.ok(elbow.clone().sub(center).dot(p.shoulderAxis)*(i===0?-1:1)>.08);
   assert.ok(offset.dot(p.torsoUp)<0);
  });
 }
});
test('loaded stance keeps planted feet and constant limb lengths',()=>{
 for(const rear of [.25,.5,.8])for(const slope of [0,.4,.8,1.1])for(const heading of [-.6,0,.6])for(const bank of [-.55,0,.55])for(const load of [.25,.7,.95]){
  const normal=new Vector3(0,Math.cos(slope),Math.sin(slope));
  const forward=new Vector3(1,0,0).applyAxisAngle(normal,heading),side=new Vector3().crossVectors(forward,normal);
  const up=normal.clone().applyAxisAngle(forward,-bank),railSide=new Vector3().crossVectors(forward,up);
  const pose=surferPose(new Vector3(),forward,up,railSide,bank,load,bank*.95/.55,rear);
  for(let i=0;i<2;i++){
   assert.ok(Math.abs(pose.feet[i].distanceTo(pose.knees[i])-.43)<1e-6);
   assert.ok(Math.abs(pose.sockets[i].distanceTo(pose.knees[i])-.43)<1e-6);
   assert.ok(Math.abs(pose.shoulders[i].distanceTo(pose.elbows[i])-.29)<1e-6);
   assert.ok(Math.abs(pose.hands[i].distanceTo(pose.elbows[i])-.29)<1e-6);
   assert.ok(pose.feet[i].toArray().every(Number.isFinite));
  }
 }
});
test('feet sit near the tail and 60 percent forward; tail load shifts the pelvis, not the feet',()=>{
 const args=[new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)] as const;
 const neutral=surferPose(...args,0,.6,0,.5),tailLoaded=surferPose(...args,0,.6,0,.75);
 assert.ok(Math.abs((neutral.feet[0].x-SURF_STANCE.tail)/SURF_STANCE.length-.1)<1e-9);
 assert.ok(Math.abs((neutral.feet[1].x-SURF_STANCE.tail)/SURF_STANCE.length-.6)<1e-9);
 assert.deepEqual(neutral.feet,tailLoaded.feet);
 assert.ok(tailLoaded.hip.x<neutral.hip.x-.15);
});
test('positive steering leans toward positive course, not away from the turn',()=>{
 const p=surferPose(new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1),.4,.6);
 assert.ok(p.hip.z<0);assert.ok(p.head.z<0);
});
test('compression lowers the pelvis without moving the feet',()=>{
 const args=[new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)] as const;
 const ready=surferPose(...args,0,.25),loaded=surferPose(...args,0,.9);
 assert.ok(loaded.hip.y<ready.hip.y-.1);assert.deepEqual(ready.feet,loaded.feet);
});
test('independent body lean shifts mass inside the rail without moving feet',()=>{
 const args=[new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)] as const;
 const upright=surferPose(...args,.3,.65,0),loaded=surferPose(...args,.3,.65,.6);
 assert.deepEqual(upright.feet,loaded.feet);
 assert.ok(loaded.hip.z<upright.hip.z-.2);
 assert.ok(loaded.head.z<upright.head.z-.45);
});
test('rail grab lowers the stance and brings the hand toward the rail without moving feet',()=>{
 const args=[new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)] as const;
 for(const lean of [-.6,0,.6]){
  const normal=surferPose(...args,lean*.7,.8,lean,.7,0),grab=surferPose(...args,lean*.7,.8,lean,.7,1);
  assert.deepEqual(normal.feet,grab.feet);assert.ok(grab.hip.y<normal.hip.y);
  assert.ok(grab.hands[1].y<normal.hands[1].y);
  for(let i=0;i<2;i++)assert.ok(Math.abs(grab.hands[i].distanceTo(grab.elbows[i])-.29)<1e-6);
 }
});
