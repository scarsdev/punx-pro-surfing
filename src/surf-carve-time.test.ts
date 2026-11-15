import {isAirMovePhase} from './surf-carve-time';
import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_CLOCK,CARVE_ONSET_TAU,CARVE_RELEASE_TAU,CARVE_TIME_SCALE,airClockScale,airHang,airLanding,airPeak,airMoveTimeScale,createCarveTimeScale,setAirMoveTimeScale} from './surf-carve-time';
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

test('an air\'s clock: sped up off the lip, the air speed through the hang, real time into the landing, never a jump',()=>{
 assert.equal(airHang(0,2),0);assert.equal(airHang(1,0),0);assert.equal(airHang(1,2),1);assert.equal(airHang(1,undefined),1);
 assert.equal(airLanding(2),0);assert.equal(airLanding(0),1);assert.equal(airLanding(undefined),0);
 const clock=createCarveTimeScale(),air=airMoveTimeScale();
 assert.ok(Math.abs(clock.advance(.01,false,true,true,airHang(0,2),0,airLanding(2))-.01*AIR_CLOCK.launchEnd)<1e-12,'the launch sped up');
 assert.ok(Math.abs(clock.advance(.01,false,true,true,airHang(1,1),0,airLanding(1))-.01*air)<1e-12,'the hang at the air speed');
 // (Real time into touchdown: at 130% it read as "a magnetic pull ... too fake", the user, Nov 1 2026.)
 assert.ok(Math.abs(clock.advance(.01,false,true,true,airHang(1,0),0,airLanding(0))-.01*AIR_CLOCK.landEnd)<1e-12,'the landing in real time');
 assert.equal(AIR_CLOCK.landEnd,1);assert.ok(AIR_CLOCK.launchEnd>1.15&&AIR_CLOCK.launchEnd<1.6,'a speed ramp, not a fast-forward');
 // A 1.9 s air flown at 60 Hz: the clock eases with no step (from the first airborne frame: stepping off the board's own
 // speed into the sped-up pop is the point).
 const flight=1.9;let t=0,real=0,last=AIR_CLOCK.launchEnd;
 while(t<flight){const scale=airClockScale(airHang(t,flight-t),0,airLanding(flight-t),air),step=scale/60;assert.ok(Math.abs(scale-last)<.05,`clock step at ${t.toFixed(2)} s`);last=scale;t+=step;real+=1/60;}
 if(air<1)assert.ok(real<flight/air&&real>flight,`${real.toFixed(2)} s on the clock`);
 assert.ok(AIR_CLOCK.launch+AIR_CLOCK.landing<flight/2,'most of an ordinary air is hang');
});
test('every level dips a little through the hang: CT100 too, never below its own air speed',()=>{
 try{
  for(const [level,hangScale] of [[.75,.75],[.85,.85],[.925,AIR_CLOCK.hang],[1,AIR_CLOCK.hang]] as const){
   setAirMoveTimeScale(level);const clock=createCarveTimeScale();
   assert.ok(Math.abs(clock.advance(.01,false,true,true,airHang(1,2))-.01*hangScale)<1e-12,`${level} through the hang`);
   assert.ok(Math.abs(clock.advance(.01,false,true,true,airHang(0,2))-.01*AIR_CLOCK.launchEnd)<1e-12,`${level} off the lip`);
  }
  assert.ok(AIR_CLOCK.hang<1&&AIR_CLOCK.hang>=.85,'a tad');
 }finally{setAirMoveTimeScale(.75);}
});
test('time slows most at the top: the peak dips the hang further, easing off as he speeds up either way',()=>{
 assert.equal(airPeak(0,20),1);assert.equal(airPeak(AIR_CLOCK.peakBand*20,20),0);assert.equal(airPeak(-AIR_CLOCK.peakBand*20,20),0);
 assert.ok(airPeak(.5,20)>airPeak(1,20)&&airPeak(1,20)>0,'eases, no step');assert.equal(airPeak(1,0),0);assert.equal(airPeak(NaN,20),0);
 const clock=createCarveTimeScale(),hang=Math.min(airMoveTimeScale(),AIR_CLOCK.hang);
 assert.ok(Math.abs(clock.advance(.01,false,true,true,1,1)-.01*hang*AIR_CLOCK.peak)<1e-12,'the top');
 assert.ok(Math.abs(clock.advance(.01,false,true,true,1,0)-.01*hang)<1e-12,'the rest of the hang');
 assert.ok(Math.abs(clock.advance(.01,false,true,true,0,1)-.01*AIR_CLOCK.launchEnd)<1e-12,'the launch stays quick');
 assert.ok(AIR_CLOCK.peak<1&&AIR_CLOCK.peak>=.5);
});
