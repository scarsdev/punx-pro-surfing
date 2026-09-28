import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleAnimation,type Sequence} from './animation-sequences';
import {Vector3} from 'three';
import {boardDeck} from './surf-board';
test('both feet draw forward together, then the front foot pivots on the deck',()=>{
 const initial=sampleAnimation('paddle',4.70).pose;
 const final=sampleAnimation('paddle',8).pose;
 for(let t=4.72;t<5.035;t+=.005){
  const p=sampleAnimation('paddle',t).pose;
  const travel=p.feet.map((f,i)=>(f.x-initial.feet[i].x)/(final.feet[i].x-initial.feet[i].x));
  assert.ok(travel.every(v=>v>0&&v<1),'both feet move throughout the same transfer');
  assert.ok(Math.abs(travel[0]-travel[1])<1e-8,'shared draw timing, not two separate steps');
 }
 let previous=-Infinity;
 for(let t=4.82;t<=5.16;t+=.005){
  const foot=sampleAnimation('paddle',t).pose.feet[1];
  assert.ok(foot.x>=previous);previous=foot.x;
  assert.ok(Math.abs(foot.y-boardDeck(foot.x,foot.z)-.0275)<1e-8,'front foot follows the deck during drag');
 }
 const sliding=sampleAnimation('paddle',4.82).pose;
 assert.ok(sliding.footDirections[1].distanceTo(new Vector3(1,0,0))<1e-8,'front foot rolls forward before the stance pivot');
 assert.ok(sampleAnimation('paddle',5.04).pose.feet[1].distanceTo(final.feet[1])<1e-8);
 assert.ok(sampleAnimation('paddle',5.04).pose.footDirections[1].distanceTo(final.footDirections[1])>.05,'front foot still pivots after drawing forward');
 for(let t=5.16;t<=8;t+=.005)for(let i=0;i<2;i++){
  const p=sampleAnimation('paddle',t).pose;
  assert.ok(p.feet[i].distanceTo(final.feet[i])<1e-8);
  assert.ok(p.footDirections[i].distanceTo(final.footDirections[i])<1e-8);
 }
});
test('dragging toes stay on deck and the ankle rolls before the knee-foot stance pivot',()=>{
 for(let t=4.70;t<=4.82;t+=.002){
  const p=sampleAnimation('paddle',t).pose;
  for(let i=0;i<2;i++){
   const f=p.feet[i],toeHeight=f.y+p.footDirections[i].y*.13;
   assert.ok(Math.abs(toeHeight-boardDeck(f.x,f.z)-.0275)<1e-8,'toe contact, not a floating foot');
   assert.ok(Math.abs(p.footDirections[i].dot(p.footNormals[i]))<1e-8);
  }
 }
 for(let t=4.82;t<=5.16;t+=.002){
  const p=sampleAnimation('paddle',t).pose;
  for(let i=0;i<2;i++){
   const shin=p.knees[i].clone().sub(p.feet[i]);shin.y=0;
   assert.ok(shin.normalize().dot(p.footDirections[i])>0,'planted knee must not face opposite the toes');
  }
 }
});
test('planted soles and palms retain their board-relative orientation during the pop-up',()=>{
 const final=sampleAnimation('paddle',8).pose;
 for(let t=4.6;t<=5.16;t+=.005){
  const p=sampleAnimation('paddle',t).pose;
  for(let i=0;i<2;i++){
   assert.ok(p.handDirections[i].distanceTo(new Vector3(1,0,0))<1e-8,'fingers point along the deck');
   assert.ok(p.handNormals[i].distanceTo(new Vector3(0,1,0))<1e-8,'palms stay flat');
  }
 }
 for(let t=5.16;t<=8;t+=.005){
  const p=sampleAnimation('paddle',t).pose;
  assert.ok(p.footDirections[0].distanceTo(final.footDirections[0])<1e-8,'rear toes must not turn with the ribcage');
  assert.ok(p.footDirections[1].distanceTo(final.footDirections[1])<1e-8);
  for(const normal of p.footNormals)assert.ok(normal.distanceTo(new Vector3(0,1,0))<1e-8);
 }
});
test('pelvis turns with the threading feet before hand release',()=>{
 const p=sampleAnimation('paddle',5.16).pose;
 const sockets=p.sockets[1].clone().sub(p.sockets[0]).normalize();
 assert.ok(sockets.x>.99,'hips align to the riding stance before standing');
 for(let i=0;i<2;i++)assert.ok(p.knees[i].z<p.sockets[i].z,'knees tuck toward the toe side, not into a frog squat');
});
test('pop-up raises the pelvis over tucked knees instead of bridging under raised knees',()=>{
 for(let t=4.72;t<=5.16;t+=.002){
  const p=sampleAnimation('paddle',t).pose;
  for(const knee of p.knees)assert.ok(knee.y<p.hip.y+.04,`knee above pelvis at ${t}`);
 }
 const transfer=sampleAnimation('paddle',4.84).pose;
 assert.ok(transfer.hip.y>=transfer.shoulders[0].y-.01,'pelvis clears the threading legs while shoulders stay over hands');
});
test('loaded board normal banks toward rider weight on both turn directions',()=>{
 for(const t of [2,2.5,5,5.5]){
  const a=sampleAnimation('turn',t),normal=new Vector3(0,1,0).applyQuaternion(a.boardQuaternion);
  const center=a.pose.feet[0].clone().add(a.pose.feet[1]).multiplyScalar(.5);
  const weight=a.pose.hip.clone().sub(center);weight.y=0;normal.y=0;
  assert.ok(normal.dot(weight)>0,'board must not counter-bank against the rider');
 }
});
test('every preview sequence is deterministic, finite and retains limb lengths',()=>{
 for(const seq of ['turn','air','paddle','stance'] as Sequence[])for(let t=0;t<=8;t+=.1){
  const a=sampleAnimation(seq,t),p=a.pose;assert.deepEqual(a,sampleAnimation(seq,t));
  for(let i=0;i<2;i++){
   for(const v of [p.feet[i],p.knees[i],p.hands[i],p.elbows[i],p.head])assert.ok(v.toArray().every(Number.isFinite));
   assert.ok(Math.abs(p.feet[i].distanceTo(p.knees[i])-.43)<1e-6);
   assert.ok(Math.abs(p.sockets[i].distanceTo(p.knees[i])-.43)<1e-6);
   assert.ok(Math.abs(p.shoulders[i].distanceTo(p.elbows[i])-.29)<1e-6);
   assert.ok(Math.abs(p.hands[i].distanceTo(p.elbows[i])-.29)<1e-6);
  }
 }
});
test('board-relative feet remain planted through authored turn, air and weight shift',()=>{
 for(const seq of ['turn','air','stance'] as Sequence[]){
  const initial=sampleAnimation(seq,0).pose.feet;
  for(let t=0;t<=8;t+=.05){
   const a=sampleAnimation(seq,t),inverse=a.boardQuaternion.clone().invert();
   for(let i=0;i<2;i++){
    const foot=a.pose.feet[i].clone();foot.y-=a.lift;foot.applyQuaternion(inverse);
    assert.ok(foot.distanceTo(initial[i])<1e-8);
   }
  }
 }
});
test('paddle finishes with both palms planted before the pop-up transition',()=>{
 for(const t of [4.6,4.75,4.95]){
 const a=sampleAnimation('paddle',t).pose;
 for(let i=0;i<2;i++){
  assert.ok(Math.abs(a.hands[i].x-.08)<1e-8);
  assert.ok(Math.abs(a.hands[i].y-boardDeck(a.hands[i].x,a.hands[i].z)-.022)<1e-8);
 }
 }
});
test('air has compression, extension, flight and landing absorption',()=>{
 assert.ok(sampleAnimation('air',1.8).compression>.9);
 assert.ok(sampleAnimation('air',2.2).compression<.2);
 assert.ok(sampleAnimation('air',3.5).lift>1);
 assert.equal(sampleAnimation('air',4.8).lift,0);
 assert.ok(sampleAnimation('air',4.8).compression>.9);
});
test('pop-up plants feet before releasing palms and never slides the planted stance',()=>{
 const landing=sampleAnimation('paddle',5.04).pose;
 for(let i=0;i<2;i++)assert.ok(Math.abs(landing.hands[i].y-boardDeck(landing.hands[i].x,landing.hands[i].z)-.022)<1e-8);
 for(let t=5.04;t<=8;t+=.01)for(let i=0;i<2;i++)
  assert.ok(sampleAnimation('paddle',t).pose.feet[i].distanceTo(landing.feet[i])<1e-8);
 assert.ok(sampleAnimation('paddle',5.28).pose.hip.y<.5,'land in a low stance');
});
test('dense pop-up sweep preserves reach and prevents knee flips through the deck',()=>{
 for(let t=4.6;t<5.8;t+=.001){
  const p=sampleAnimation('paddle',t).pose,previous=sampleAnimation('paddle',t-.001).pose;
  for(let i=0;i<2;i++){
   assert.ok(p.knees[i].y>.10);
   assert.ok(p.knees[i].distanceTo(previous.knees[i])<.02);
   assert.ok(p.shoulders[i].distanceTo(p.hands[i])<.58);
   assert.ok(Math.abs(p.sockets[i].distanceTo(p.knees[i])-.43)<1e-6);
  }
 }
});
test('turn feet stay planted while arms and gaze change',()=>{
 const a=sampleAnimation('turn',0),b=sampleAnimation('turn',2);
 assert.notDeepEqual(a.pose.hands,b.pose.hands);assert.notEqual(a.headYaw,b.headYaw);
 assert.equal(a.lift,0);assert.equal(b.lift,0);
});
