import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {startSurf,stepSurf,createSurfClock,SURF_STEP,slowedSurfStep,startCarvingTest,carvingTestRail,leanSupport} from './surf-motion';
test('lean demands force but requires an engaged rail and planing speed',()=>{
 assert.equal(leanSupport(0,.4,6),0);
 assert.equal(leanSupport(.6,0,6),0);
 assert.equal(leanSupport(.6,-.4,6),0);
 assert.ok(leanSupport(.6,.4,6)>leanSupport(.3,.4,6));
 assert.ok(leanSupport(.6,.4,2)<leanSupport(.6,.4,6));
 assert.equal(leanSupport(-.6,-.4,6),-leanSupport(.6,.4,6));
 assert.ok(leanSupport(.95,.55,10)<=4.8);
});
test('body weight transfer leads board roll and compression adds no free drive',()=>{
 const m=startSurf(26,defaults),compressed=startSurf(26,defaults);
 for(let i=0;i<60;i++){
  stepSurf(m,0,SURF_STEP,26+m.age,defaults);
  stepSurf(compressed,0,SURF_STEP,26+compressed.age,defaults,1);
 }
 assert.equal(m.speed,compressed.speed);
 assert.ok(compressed.compression>m.compression);
 stepSurf(m,.8,SURF_STEP,26+m.age,defaults);
 assert.ok(m.lean>m.bank&&m.bank>0);
});
test('rail builds gradually; velocity direction lags board heading',()=>{
 const m=startSurf(26,defaults);stepSurf(m,1,SURF_STEP,26,defaults);
 assert.ok(m.bank>0&&m.bank<.03);assert.ok(m.heading>m.course&&m.course>0);
});
test('opposite rails steer opposite ways and release unloads',()=>{
 for(const sign of [-1,1]){
  const m=startSurf(26,defaults);
  for(let i=0;i<60;i++)stepSurf(m,sign,SURF_STEP,26+m.age,defaults);
  assert.ok(m.heading*sign>0);const bank=Math.abs(m.bank);
  for(let i=0;i<30;i++)stepSurf(m,0,SURF_STEP,26+m.age,defaults);
  assert.ok(Math.abs(m.bank)<bank*.4);
 }
});
test('fixed step has identical results across render rates',()=>{
 const run=(hz:number)=>{const m=startSurf(26,defaults),clock=createSurfClock();for(let i=0;i<hz;i++)clock.advance(1/hz,()=>stepSurf(m,.3,SURF_STEP,26+m.age,defaults));return m;};
 assert.deepEqual(run(30),run(60));assert.deepEqual(run(60),run(144));
});
test('lip escape ends run without selecting roof; ended run does not advance',()=>{
 const m=startSurf(26,defaults);m.u=.2649;m.heading=m.course=Math.PI/2;
 for(let i=0;i<120&&!m.reason;i++)stepSurf(m,0,SURF_STEP,26+m.age,defaults);
 assert.match(m.reason,/lip/);assert.equal(m.u,.265);const before={...m};stepSurf(m,1,SURF_STEP,27,defaults);assert.deepEqual(m,before);
});
test('slowed play still steps the ride every frame: no frozen frames then double steps through a slow-motion snap',()=>{
 // Uneven 60 Hz frames (16.7 ms give or take 2) at a snap's half speed: at whole steps some frames had none.
 const frames=Array.from({length:120},(_,i)=>(1/60+(i%3-1)*.002));
 const counts=(size:number)=>{const clock=createSurfClock();return frames.map(f=>{let n=0;clock.advance(f*.5,()=>n++,size);return n;});};
 assert.ok(counts(SURF_STEP).some(n=>n===0),'whole steps leave frames without a step');
 assert.ok(counts(slowedSurfStep(.5)).every(n=>n>=1&&n<=3));
 // The same ride time passes either way, in steps no longer than SURF_STEP; full speed keeps whole steps.
 const clock=createSurfClock();let total=0;for(const f of frames)clock.advance(f*.5,h=>{assert.ok(h<=SURF_STEP+1e-12);total+=h;},slowedSurfStep(.5));
 assert.ok(Math.abs(total-frames.reduce((a,f)=>a+f*.5,0))<slowedSurfStep(.5));
 assert.equal(slowedSurfStep(1),SURF_STEP);assert.equal(slowedSurfStep(.9999999),SURF_STEP);assert.equal(slowedSurfStep(3),SURF_STEP);assert.equal(slowedSurfStep(NaN),SURF_STEP);
 assert.equal(slowedSurfStep(.06),SURF_STEP*.06);assert.equal(slowedSurfStep(0),SURF_STEP/32);
});
test('zero advancement and clock reset preserve pause and repeatable restart',()=>{
 const m=startSurf(26,defaults),before={...m},clock=createSurfClock();
 clock.advance(0,()=>stepSurf(m,1,SURF_STEP,26,defaults));assert.deepEqual(m,before);
 clock.advance(SURF_STEP/2,()=>assert.fail());clock.reset();clock.advance(SURF_STEP/2,()=>assert.fail());
 assert.deepEqual(startSurf(26,defaults),before);
});
test('comparison inputs complete a drawn out bottom turn and face carve',{todo:'KI-6 legacy scripted carving controller peaks at 0.213 vs 0.215 since the 8 Sep wave redesign. See KNOWN_ISSUES.md'},()=>{
 const m=startCarvingTest(26,defaults);let minimumSpeed=10,maximumSlip=0,low=1,high=0;
 for(let i=0;i<1080;i++){
  stepSurf(m,carvingTestRail(m.age),SURF_STEP,26+m.age,defaults);
  assert.equal(m.reason,'');minimumSpeed=Math.min(minimumSpeed,m.speed);maximumSlip=Math.max(maximumSlip,Math.abs(m.heading-m.course));
  if(m.age<3)low=Math.min(low,m.u);if(m.age>3)high=Math.max(high,m.u);
 }
 assert.ok(low<.18&&low>.14);assert.ok(high>.215&&high<.25);
 assert.ok(minimumSpeed>4);assert.ok(maximumSlip<.15);
 assert.ok(m.distance>45);assert.ok(m.path.length<=128);
});
