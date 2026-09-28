import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createBoostState,stepBoost} from './surf-boost';
test('boost adds forward acceleration without setting speed or steering directly',()=>{
 const regular=startDynamicRide(26,defaults),boosted=structuredClone(regular);
 stepDynamicRide(regular,0,1/120,26,defaults);
 stepDynamicRide(boosted,0,1/120,26,defaults,0,0,0,0,1);
 assert.ok(boosted.speed>regular.speed);assert.ok(boosted.speed-regular.speed<4/120+.001);
 assert.equal(boosted.heading,regular.heading);assert.equal(boosted.yawRate,regular.yawRate);
});
test('a three-second tank gains distance and remains finite after release',()=>{
 const run=(enabled:boolean)=>{const m=startDynamicRide(26,defaults),b=createBoostState();
  for(let i=0;i<480;i++){stepBoost(b,i<360,enabled,1/120);stepDynamicRide(m,0,1/120,26+m.age,defaults,0,0,0,0,b.intensity);assert.ok(Number.isFinite(m.speed));}
  return {m,b};};
 const plain=run(false),boosted=run(true);
 assert.ok(boosted.m.distance>plain.m.distance+2);assert.equal(boosted.b.intensity,0);assert.ok(boosted.b.charge>.19);
 assert.ok(boosted.m.speed<20);
});
