import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {SURF_STEP,createSurfClock} from './surf-motion';
import {boardForces,railRedirect,waveDrive,startDynamicRide,stepDynamicRide,dynamicDemoInput,recoverFaceEdge} from './surf-dynamics';
import {hullAndFins} from './surf-hydrodynamics';
test('steering integrates a hull and tail moment rather than commanded yaw',()=>{
 for(const rail of [-.6,.6]){
  const m=startDynamicRide(26,defaults);
  m.pressure=rail;m.lean=rail*.95;m.bank=m.lean*.7;
  const vf=m.velocityAlong*Math.cos(m.heading)+m.velocityAcross*Math.sin(m.heading);
  const force=hullAndFins(vf,0,0,m.bank,m.rearLoad,0,0,m.u);
  stepDynamicRide(m,rail,SURF_STEP,26,defaults);
  assert.ok(Math.abs(m.yawRate-force.torque/1.4*SURF_STEP)<1e-10);
 }
});
test('a grounded fins-first heading recovers instead of locking out steering',()=>{
 for(const hz of [30,60,120,144]){
  const m=startDynamicRide(26,defaults);
  m.heading=Math.PI;m.course=0;m.velocityAlong=8;m.velocityAcross=0;m.speed=8;
  for(let i=0;i<hz*2;i++)stepDynamicRide(m,0,1/hz,26+m.age,defaults);
  const noseToTravel=Math.cos(m.heading-m.course);
  assert.ok(noseToTravel>0,`${hz} Hz: board nose should turn back toward travel`);
  assert.equal(m.reason,'',`${hz} Hz: recoverable reverse heading must not end the ride`);
  assert.ok(m.speed>3,`${hz} Hz: rider should retain controllable forward movement`);
 }
});
test('toe/heel rail selection does not silently load the tail',()=>{
 for(const rail of [-.7,0,.7]){
  const m=startDynamicRide(26,defaults);
  for(let i=0;i<60;i++)stepDynamicRide(m,rail,SURF_STEP,26+m.age,defaults);
  assert.equal(m.rearLoad,.5);
  assert.equal(Math.sign(m.bank),Math.sign(rail));
 }
});
test('back-foot loading alone does not select a turn direction',()=>{
 const m=startDynamicRide(26,defaults);
 for(let i=0;i<60;i++)stepDynamicRide(m,0,SURF_STEP,26+m.age,defaults,0,1);
 assert.ok(m.rearLoad>.7);assert.equal(m.bank,0);
 // Gravity may create sideslip and a restoring fin moment on a sloped face.
 assert.equal(hullAndFins(8,0,0,0,.75).torque,0);
});
test('passive board forces dissipate energy and never exceed grip',()=>{
 for(const vf of [-8,0,2,8])for(const vs of [-4,0,4])for(const bank of [-.6,0,.6]){
  const f=boardForces(vf,vs,bank,.6);
  assert.ok(f.forward*vf+f.side*vs<=1e-9);
  assert.ok(Math.abs(f.side)<=f.capacity);
 }
 assert.ok(boardForces(2,2,.4,.6).capacity<boardForces(8,2,.4,.6).capacity);
});
test('momentum replay links a bottom turn, climb, carve and recovery',()=>{
 const m=startDynamicRide(26.125,defaults);let low=1,high=0,phase=0,minSpeed=20;
 for(let i=0;i<840;i++){
  const input=dynamicDemoInput(m);stepDynamicRide(m,input.rail,SURF_STEP,26.125+m.age,defaults,input.crouch,input.foreAft);
  assert.equal(m.reason,'');low=Math.min(low,m.u);if(m.phase===3)high=Math.max(high,m.u);
  minSpeed=Math.min(minSpeed,m.speed);assert.ok(m.phase>=phase);phase=m.phase;
 }
 assert.equal(m.phase,4);assert.ok(high-low>.025);
 assert.ok(minSpeed>3);assert.ok(m.distance>40);assert.ok(m.path.length>100&&m.path.length<=128);
 assert.ok(m.speed<16,'bounded wave drive does not produce runaway speed');
});
test('wave drive needs planing contact and does not propel a stationary board',()=>{
 assert.equal(waveDrive(0,0,1,1,.2),0);
 assert.equal(waveDrive(-8,0,1,1,.2),0);
 assert.equal(waveDrive(8,0,1,1,.02),0);
 assert.ok(waveDrive(8,0,1,1,.1)>0,"projected lower-face turns retain bounded arcade drive");
 assert.equal(waveDrive(16,0,1,1,.2),0);
 assert.ok(waveDrive(8,8,.8,.9,.2)<waveDrive(8,0,.8,.9,.2));
});
test('full bottom turns link two upper-face carves without momentum collapse',()=>{
 for(const s of [defaults,{...defaults,height:5.6,waveSpeed:36}]){
  const m=startDynamicRide(26.125,s);let phase=0,carves=0,high=0,low=.3,minSpeed=20;
  for(let i=0;i<900;i++){
   if(phase===0&&m.u<.17)phase=1;
   if(phase===1&&m.heading>.5)phase=2;
   if(phase===2&&m.u>.225){phase=3;carves++;}
   if(phase===3&&m.u<.17&&m.velocityAcross<0)phase=1;
   const target=[-.4,.65,.65,-.5][phase];
   const rail=Math.max(-1,Math.min(1,(target-m.heading)*3-m.yawRate*.6));
   stepDynamicRide(m,rail,SURF_STEP,26.125+m.age,s,.6,phase===1||phase===3?1:0,phase===3?1:0);
   assert.equal(m.reason,'');high=Math.max(high,m.u);low=Math.min(low,m.u);minSpeed=Math.min(minSpeed,m.speed);
  }
  assert.ok(carves>=2);assert.ok(high>.24);assert.ok(low<.16);
  assert.ok(minSpeed>7,'retain more than 25.2 km/h through connected upper-face turns');
 }
});
test('rail lift redirects momentum without adding or removing kinetic energy',()=>{
 for(const yaw of [-4,-.5,0,.5,4])for(const dt of [1/120,1/30]){
  const v=railRedirect(8,2,yaw,20,dt);
  assert.ok(Math.abs(v.along*v.along+v.across*v.across-68)<1e-10);
  assert.ok(Math.abs(v.acceleration)<=20);
 }
});
test('descent carries speed into a higher climb on small and large faces',()=>{
 for(const s of [defaults,{...defaults,height:5.6,waveSpeed:36}]){
  const m=startDynamicRide(26.125,s);let low=m.u,high=0,climbSpeed=0;
  for(let i=0;i<480;i++){
   const a=dynamicDemoInput(m);stepDynamicRide(m,a.rail,SURF_STEP,26.125+m.age,s,a.crouch,a.foreAft);
   assert.equal(m.reason,'');low=Math.min(low,m.u);
   if(m.phase>=2&&m.u>high){high=m.u;climbSpeed=m.speed;}
  }
  assert.ok(high-low>.025);assert.ok(climbSpeed>5.5,'carry at least 19.8 km/h at the highest point');
  assert.ok(m.speed>6,'recover into the next descent');
 }
});
test('new dynamics are frame-rate independent and pause safely',()=>{
 const run=(hz:number)=>{const m=startDynamicRide(26,defaults),clock=createSurfClock();for(let i=0;i<hz;i++)clock.advance(1/hz,()=>stepDynamicRide(m,.4,SURF_STEP,26+m.age,defaults));return m;};
 assert.deepEqual(run(30),run(60));assert.deepEqual(run(60),run(144));
 const m=run(60),before=structuredClone(m);stepDynamicRide(m,1,0,27,defaults);assert.deepEqual(m,before);
});
test('rear foot changes steering leverage; sustained stall still ends the ride',()=>{
 const front=startDynamicRide(26,defaults),rear=startDynamicRide(26,defaults);
 for(let i=0;i<120;i++){
  stepDynamicRide(front,.65,SURF_STEP,26+front.age,defaults,.6,-1);
  stepDynamicRide(rear,.65,SURF_STEP,26+rear.age,defaults,.6,1);
 }
 assert.ok(rear.rearLoad>front.rearLoad);assert.ok(rear.yawRate>front.yawRate);
 // Stronger rail grip can now recover the old 2m/s diagonal entry. Verify
 // the actual stall rule, not that a particular old trajectory must fail.
 const slow=startDynamicRide(26,defaults);slow.velocityAlong=1;slow.velocityAcross=0;
 for(let i=0;i<600&&!slow.reason;i++)recoverFaceEdge(slow,SURF_STEP);
 assert.match(slow.reason,/Stalled/);
});
test('committed rails redirect travel progressively in both directions',()=>{
 const run=(rail:number)=>{
  const m=startDynamicRide(26,defaults);
  let continuousCourse=m.course,previous=m.course;
  for(let i=0;i<120;i++){
   stepDynamicRide(m,rail,SURF_STEP,26+m.age,defaults,.6,1);
   const change=m.course-previous;
   continuousCourse+=Math.atan2(Math.sin(change),Math.cos(change));previous=m.course;
  }
  assert.equal(m.reason,'');return {...m,continuousCourse};
 };
 const light=run(.25),hard=run(1),opposite=run(-1);
 // The broader bottom arc still responds to pressure and carries the path.
 // Its completion time is checked separately against the upper-face carve.
 assert.ok(hard.continuousCourse>-.06,"positive rail must redirect the descent");
 assert.ok(opposite.continuousCourse<-.9,"opposite rail must turn in the opposite direction");
 assert.ok(hard.continuousCourse-light.continuousCourse>.25,"full rail must still exceed gentle steering");
 assert.ok(hard.speed>4);assert.ok(opposite.speed>4);
 assert.ok(Math.abs(hard.heading-hard.course)<.4,'rail must carry the path into the turn');
});
test('releasing a hard lean unloads the rail without reversing it',()=>{
 const m=startDynamicRide(26,defaults);
 for(let i=0;i<60;i++)stepDynamicRide(m,.85,SURF_STEP,26+m.age,defaults,.6,1);
 const bank=m.bank;
 for(let i=0;i<60;i++)stepDynamicRide(m,0,SURF_STEP,26+m.age,defaults);
 assert.equal(m.reason,'');assert.ok(Math.abs(m.bank)<bank*.1);
});
// The drawn-out |Δcourse|<.2 bound belonged to the 13 Sep soft tune the user rejected; the requested 3.3 force carve tightens the arc again (artifacts/face-turns).
test('power button loads the tail and tightens the travel arc without steering by itself',()=>{
 const run=(rail:number,power:number)=>{const m=startDynamicRide(26,defaults);for(let i=0;i<90;i++)stepDynamicRide(m,rail,SURF_STEP,26+m.age,defaults,0,0,power);return m;};
 const normal=run(.55,0),power=run(.55,1),straight=run(0,1);
 assert.equal(power.reason,'');assert.ok(power.rearLoad>normal.rearLoad+.15);
 assert.ok(power.course>normal.course+.08);assert.ok(Math.cos(power.course)>0,'Square cannot force an abrupt heading reversal');assert.ok(power.speed>4);
 assert.equal(straight.bank,0);assert.equal(hullAndFins(8,0,0,0,.75,1).torque,0);
});
test('tail fins resist local slip and yaw, with passive energy loss',()=>{
 for(const vf of [-8,0,2,8,14])for(const vs of [-3,0,1,3])for(const yaw of [-2,0,2])for(const bank of [-.665,0,.665])for(const u of [undefined,.12,.18,.21,.24]){
  const f=hullAndFins(vf,vs,yaw,bank,.8,1,0,u);
  assert.ok(f.along*vf+f.across*vs+f.torque*yaw<=1e-9);
 }
 assert.ok(hullAndFins(8,2,0,0,.6).torque>0,'tail weathercocks into travel');
 assert.ok(hullAndFins(8,0,1,0,.6).torque<0,'tail damps rotation');
 assert.equal(hullAndFins(0,0,1,0,.6).usage,0);
 assert.equal(hullAndFins(-8,.05,.1,0,.6).usage,0);
});
test('upper face retains drive and lip recovery does not delete speed',()=>{
 assert.ok(waveDrive(8,0,.8,.9,.275)>waveDrive(8,0,.8,.9,.2)*.95);
 const m=startDynamicRide(26,defaults);m.u=.281;m.velocityAcross=5;
 const before=Math.hypot(m.velocityAlong,m.velocityAcross);
 recoverFaceEdge(m,1/120);assert.ok(Math.abs(m.speed-before)<1e-12);
 assert.ok(m.velocityAcross>0&&m.velocityAcross<5,'progressive return, not a one-frame reflection');
});
test('grab loads the stance and its extra resistance cannot add energy',()=>{
 const m=startDynamicRide(26,defaults);
 for(let i=0;i<60;i++)stepDynamicRide(m,0,SURF_STEP,26+m.age,defaults,0,0,0,1);
 assert.ok(m.grab>.95);assert.ok(m.compression>.65);assert.equal(m.bank,0);
 for(const vf of [-8,2,8])for(const vs of [-4,0,4]){
  const f=boardForces(vf,vs,.6,.75,1,1);assert.ok(f.forward*vf+f.side*vs<=0);
 }
});
