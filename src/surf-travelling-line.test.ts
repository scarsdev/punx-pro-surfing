import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createBreakProfile,breakPeelTime,breakPosition} from './break-profile';
import {ridingDefaults,localWaveSettings,sampleTravellingWave,barrelDimensions} from './wave';
import {faceContact} from './surf-contact';
import {travellingBoardForward} from './surf-travelling-line';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {startV4Ride} from './surf-line-demo';
import {barrelEntryTime} from './surf-barrel-line';

test('moving tube trim points shoreward while remaining tangent to the actual face',()=>{
 const s={...ridingDefaults,height:5,profile:createBreakProfile('skeleton-bay',1,undefined,0)};
 const x=breakPosition(s.profile,.12),time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x+6,s.speed);
 for(const u of [.175,.189])for(const speed of [0,8,14]){
  const c=faceContact(x,u,time,s),f=travellingBoardForward(c,0,speed,x,u,time,s);
  assert.ok(f.x>0&&f.z>.15,JSON.stringify({u,speed,f}));
  assert.ok(Math.abs(f.dot(c.normal))<1e-9,'wet tangent frame');
  assert.ok(f.angleTo(c.along)>.15,'visibly beachward rather than sideways');
  assert.ok(travellingBoardForward(c,0,speed,x,u,time,s,0).distanceTo(c.along)<1e-9,'manual/non-trim frame preserved');
 }
});
test('faster wave travel increases the beachward trim angle',()=>{
 const s={...ridingDefaults,height:5,wallVariance:0,profile:createBreakProfile('skeleton-bay',1,undefined,0)};
 const direction=(waveSpeed:number)=>{const w={...s,waveSpeed},x=breakPosition(w.profile,.12),t=40/(w.waveSpeed/3.6)+29/w.speed+breakPeelTime(w.profile,x+6,w.speed),c=faceContact(x,.189,t,w);return travellingBoardForward(c,0,8,x,.189,t,w).z;};
 assert.ok(direction(30)>direction(18)+.08);
});
test('Skeleton Bay neutral takeoff settles into a rideable barrel line; rails remain available',()=>{
 for(const flow of [false,true])for(const height of [3,4,5])for(const seed of [1,3,7]){
  const s={...ridingDefaults,height,profile:createBreakProfile('skeleton-bay',seed,undefined,0)};
  const origin=40/(s.waveSpeed/3.6)+29/s.speed,time=barrelEntryTime(origin,s),m=startV4Ride(origin,s);
  while(m.age<8&&!m.barrel.inside&&!m.reason)stepDynamicRide(m,0,1/120,time+m.age,s,0,0,0,0,0,undefined,{stall:0,drive:0,armDrag:0},false,undefined,flow?{turn:0,pumpAcceleration:0,tuck:0}:undefined);
  assert.equal(m.reason,'',JSON.stringify({flow,height,seed}));
  assert.ok(m.barrel.inside,JSON.stringify({flow,height,seed,u:m.u,d:m.barrel.distance}));
  assert.ok(m.u>.17&&m.u<.21);
  const entryLine=m.u;
  for(let i=0;i<180&&!m.reason;i++)stepDynamicRide(m,0,1/120,time+m.age,s,0,0,0,0,0,undefined,{stall:0,drive:0,armDrag:0});
  assert.equal(m.reason,'');assert.ok(Math.abs(m.u-entryLine)<.006,'coasting keeps the chosen face line even when the board slows');
  // In the tube the rail steers the trim line (it once let go, and the slow board slid onto the lip).
  const line=m.barrelLine.u!;
  for(let i=0;i<36&&!m.reason;i++)stepDynamicRide(m,1,1/120,time+m.age,s,0,0,0,0,0,undefined,{stall:0,drive:0,armDrag:0});
  assert.equal(m.reason,'');assert.ok(m.barrelLine.strength>.9&&m.barrelLine.u!>line+.01,'the rail raises the trim line');
 }
});
test('Skeleton Bay has a thicker folded lip without closing its inner cavity',()=>{
 const profile=createBreakProfile('skeleton-bay',1,undefined,0),s={...ridingDefaults,height:5,profile},x=breakPosition(profile,.12);
 const local=localWaveSettings(s,x),base=localWaveSettings({...s,profile:{...profile,id:'g-land'}},x);
 assert.ok(local.thickness>.8&&local.thickness>base.thickness*1.7);
 const thin={...s,thickness:s.thickness/2.2};
 const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(profile,x+6,s.speed);
 for(const u of [.17,.189,.25,2/7])assert.deepEqual(sampleTravellingWave(x,u,time,s),sampleTravellingWave(x,u,time,thin),'inner riding face unchanged');
 assert.ok(new Vector3(...sampleTravellingWave(x,4/7,time,s)).distanceTo(new Vector3(...sampleTravellingWave(x,4/7,time,thin)))>.2);
 assert.deepEqual(barrelDimensions(s,x),barrelDimensions(thin,x),'same available corridor');
});
