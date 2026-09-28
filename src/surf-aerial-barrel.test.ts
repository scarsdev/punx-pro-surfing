import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch} from './surf-aerial';
import {createAirWindup} from './surf-air-windup';
import {defaults,peelPosition,waveLifecycle} from './wave';
const TIME=26,DT=1/120,peel=peelPosition(waveLifecycle(TIME,defaults).peelTime,defaults);
function tube(inside=true){
 const m=startDynamicRide(TIME,defaults);
 Object.assign(m,{x:peel-4,u:.24,compression:.95,heading:.4,course:.4,velocityAlong:9.2,velocityAcross:3.9,speed:10});
 m.barrel.inside=inside;Object.assign(m.aerial,{charge:.6,wasHeld:true,releaseBuffer:.15,releaseCharge:.6});
 m.aerial.windup.amount=.8;m.aerial.windup.boost=1;
 return m;
}
test('held and released Cross cannot punt through a barrel roof, including the first covered frame',()=>{
 for(const inside of [true,false])for(const held of [true,false]){
  const m=tube(inside);
  stepDynamicRide(m,0,DT,TIME,defaults,held?1:0,0,0,0,0,{held},{stall:0,drive:1,armDrag:0});
  assert.equal(m.reason,'');assert.equal(m.aerial.phase,'grounded');assert.equal(m.aerial.armed,false);
  assert.equal(m.aerial.charge,0);assert.equal(m.aerial.releaseCharge,0);assert.equal(m.aerial.releaseBuffer,0);assert.equal(m.aerial.wasHeld,false);
  assert.deepEqual(m.aerial.windup,createAirWindup());
 }
});
test('leaving cover while holding cannot reuse its load; neutral then a fresh shoulder approach can launch',()=>{
 const m=tube();assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults,undefined,1),false);
 m.barrel.inside=false;m.x=peel+6;m.u=.236;m.heading=m.course=1.05;m.speed=8.8;m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);
 for(let i=0;i<60;i++)assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults,undefined,1),false);
 assert.equal(m.aerial.charge,0);assert.equal(m.aerial.armed,false);
 assert.equal(tryAerialLaunch(m,false,DT,TIME,defaults),false);assert.equal(m.aerial.armed,true);
 for(let i=0;i<50;i++)assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults),false);
 assert.equal(tryAerialLaunch(m,false,DT,TIME,defaults),true);assert.equal(m.aerial.phase,'launch');
});
test('a tube still supports a compression-release pump without aerial preparation',()=>{
 const m=tube();m.x-=4; // Leave room for a full pump stroke under the faster drive.
 m.u=.189;m.heading=m.course=0;m.velocityAcross=0;
 for(let i=0;i<48;i++)stepDynamicRide(m,0,DT,TIME+m.age,defaults,1,0,0,0,0,{held:true},{stall:0,drive:1,armDrag:0});
 const compressed=m.compression;assert.ok(compressed>.8);assert.equal(m.aerial.charge,0);
 for(let i=0;i<36&&!m.reason;i++)stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:false},{stall:0,drive:1,armDrag:0});
 assert.equal(m.reason,'');assert.equal(m.aerial.phase,'grounded');assert.ok(m.compression<compressed);assert.ok(m.barrel.pumpCycles>=1);
});
test('a paused covered frame preserves all input and windup state exactly',()=>{
 const m=tube(),before=structuredClone(m);assert.equal(tryAerialLaunch(m,false,0,TIME,defaults),false);assert.deepEqual(m,before);
});
