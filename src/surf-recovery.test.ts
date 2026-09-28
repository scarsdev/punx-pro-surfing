import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {startDynamicRide,recoverFaceEdge,stepDynamicRide} from './surf-dynamics';
test('manual physics keeps integrating beyond replay and old global time limits',()=>{
 const m=startDynamicRide(55,defaults);let phase=0;
 for(let i=0;i<1800;i++){
  if(phase===0&&m.u<.17)phase=1;
  if(phase===1&&m.heading>.5)phase=2;
  if(phase===2&&m.u>.205)phase=3;
  if(phase===3&&m.u<.17&&m.velocityAcross<0)phase=1;
  const target=[-.4,.65,.65,-.5][phase],rail=Math.max(-1,Math.min(1,(target-m.heading)*3-m.yawRate*.6));
  stepDynamicRide(m,rail,1/120,55+m.age,defaults,.6,phase===1||phase===3?1:0);
  assert.equal(m.reason,'');
 }
 assert.ok(m.age>14.9);assert.ok(m.distance>80);
});
test('lip and flats redirect outward carry without deleting kinetic energy',()=>{
 for(const u of [.079,.10,.267,.29]){
  const m=startDynamicRide(30,defaults);m.u=u;m.velocityAlong=9;m.velocityAcross=u>.2?3:-3;
  recoverFaceEdge(m,1/120);assert.equal(m.reason,'');
  if(u>.2){
   assert.ok(Math.abs(m.speed*m.speed-90)<1e-10);
   assert.ok(m.velocityAlong>=9,'lip redirect carries momentum along the face');
  }else {
   assert.ok(Math.abs(m.speed*m.speed-90)<1e-10);
   assert.ok(m.velocityAlong>=9,'outward carry becomes useful down-line motion');
  }
  assert.ok(m.u>=.08&&m.u<=.28);
  m.u=.18;recoverFaceEdge(m,1/120);assert.equal(m.recovery,'face');
 }
});
test('brief stall is recoverable, prolonged stall ends ride',()=>{
 const m=startDynamicRide(30,defaults);m.velocityAlong=0;m.velocityAcross=0;
 for(let i=0;i<120;i++)recoverFaceEdge(m,1/120);assert.equal(m.reason,'');
 m.velocityAlong=8;recoverFaceEdge(m,1/120);assert.equal(m.stallTime,0);
 m.velocityAlong=0;for(let i=0;i<500;i++)recoverFaceEdge(m,1/120);assert.match(m.reason!,/four seconds/);
});
