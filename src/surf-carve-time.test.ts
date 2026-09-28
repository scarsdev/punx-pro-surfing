import {isAirMovePhase} from './surf-carve-time';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CARVE_ONSET_TAU,CARVE_RELEASE_TAU,CARVE_TIME_SCALE,createCarveTimeScale} from './surf-carve-time';
import {createSurfClock,SURF_STEP} from './surf-motion';
import {defaults,waveLifecycle,peelPosition} from './wave';

test('Square slows the shared simulation to 28% with the same easing at 15–144 FPS',()=>{
 const totals:number[]=[];
 const expected=CARVE_TIME_SCALE*2+(1-CARVE_TIME_SCALE)*CARVE_ONSET_TAU;
 for(const hz of [15,30,60,120,144]){
  const slow=createCarveTimeScale(),clock=createSurfClock();let elapsed=0,simulated=0;
  for(let i=0;i<hz*2;i++){
   const dt=slow.advance(1/hz,true);elapsed+=dt;clock.advance(dt,()=>simulated+=SURF_STEP);
  }
  totals.push(elapsed);assert.ok(Math.abs(elapsed-expected)<1e-8);
  assert.ok(Math.abs(simulated-elapsed)<SURF_STEP+1e-9);
  assert.ok(Math.abs(slow.scale-CARVE_TIME_SCALE)<1e-9);
  const before=waveLifecycle(26,defaults),after=waveLifecycle(26+simulated,defaults);
  assert.ok(Math.abs(after.z-before.z-simulated*defaults.waveSpeed/3.6)<1e-8);
  assert.ok(Math.abs(peelPosition(after.peelTime,defaults)-peelPosition(before.peelTime,defaults)-simulated*defaults.speed)<1e-8);
 }
 assert.ok(Math.max(...totals)-Math.min(...totals)<1e-10);
});
test('release eases back in real time; disabling, restart and ineligible states restore normal speed',()=>{
 const slow=createCarveTimeScale();slow.advance(2,true);
 const releaseDt=1/60,first=slow.advance(releaseDt,false);
 const expectedFirst=releaseDt+(CARVE_TIME_SCALE-1)*CARVE_RELEASE_TAU*(1-Math.exp(-releaseDt/CARVE_RELEASE_TAU));
 assert.ok(Math.abs(first-expectedFirst)<1e-9);assert.ok(first>CARVE_TIME_SCALE/60&&first<1/60);
 for(let i=0;i<120;i++)slow.advance(1/60,false);
 assert.ok(slow.scale>.9998);
 slow.advance(1,true);assert.equal(slow.advance(.1,true,false),.1);assert.equal(slow.scale,1);
 slow.advance(1,true);slow.reset();assert.equal(slow.scale,1);
 assert.equal(slow.advance(.1,false),.1);
});
test('pause never advances the easing or simulation and repeated button changes stay bounded',()=>{
 const slow=createCarveTimeScale();slow.advance(.1,true);const paused=slow.scale;
 assert.equal(slow.advance(0,false,false),0);assert.equal(slow.scale,paused);
 assert.equal(slow.advance(NaN,true),0);assert.equal(slow.advance(-1,true),0);
 for(let i=0;i<1000;i++){
  const dt=slow.advance(1/60,i%7<4);
  assert.ok(dt>=CARVE_TIME_SCALE/60-1e-9&&dt<=1/60);assert.ok(slow.scale>=CARVE_TIME_SCALE&&slow.scale<=1);
 }
});


test('every lip air runs at 75 percent until touchdown, independent of trick buttons and carve toggle',()=>{
 for(const hz of [15,30,60,144])for(const enabled of [false,true]){
  const clock=createCarveTimeScale();clock.advance(1,true,true);let elapsed=0;
  for(let n=0;n<hz*2;n++)elapsed+=clock.advance(1/hz,n%2===0,enabled,true);
  assert.ok(Math.abs(elapsed-1.5)<1e-10);
  assert.equal(clock.scale,.75);
  assert.equal(clock.advance(1/hz,true,false,false),1/hz,'landing returns to normal, even holding a trick');
  assert.equal(clock.scale,1);
  clock.advance(1/hz,false,false,true);clock.reset();assert.equal(clock.scale,1);
 }
});

test('air slowdown starts on launch and covers flight only, not charging, landing or wipeout',()=>{
 for(const phase of ['grounded','landing','wipeout',undefined])assert.equal(isAirMovePhase(phase),false);
 for(const phase of ['launch','flight'])assert.equal(isAirMovePhase(phase),true);
 const clock=createCarveTimeScale();assert.equal(clock.advance(0,false,false,true),0);
 assert.ok(Math.abs(clock.advance(.1,false,false,isAirMovePhase('launch'))-.075)<1e-12);
 assert.equal(clock.advance(.1,false,false,isAirMovePhase('landing')),.1);
});
