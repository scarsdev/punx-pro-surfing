import test from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {defaults,ridingDefaults,sampleTravellingWave} from './wave';
import {AERIAL_GRABS} from './surf-aerial-grabs';
import {tryAerialLaunch,stepAerial,isAirborne,aerialSurface,aerialLipSurface} from './surf-aerial';
const DT=1/120,TIME=26.125;

test('hinted lip query preserves front-face roots and sub-millimetre contact over changing wave profiles',t=>{
 let count=0,maxRootError=0,maxContactDifference=0;
 for(const speed of [1.6,6.5])for(const height of [2,4.2,7])for(const hollow of [.3,.75,1])for(const waveSpeed of [12,18,24]){
  const s={...ridingDefaults,speed,height,hollow,waveSpeed};
  for(const time of [4,12.461538,26.125,35])for(const x of [-10,10,40,80,120])for(const u of [.235,.245,.255])for(const offset of [-.04,0,.04]){
   const z=sampleTravellingWave(x,u,time,s)[2]+offset,full=aerialSurface(x,z,time,s),hinted=aerialLipSurface(x,z,time,s,u);count++;
   assert.equal(!!hinted,!!full,`Root admission changed at ${JSON.stringify({x,u,time,s,offset})}`);
   if(full&&hinted){
    const rootError=Math.abs(hinted.position.z-z),difference=full.position.distanceTo(hinted.position);
    assert.ok(rootError<1e-5,'Vertical root stays within 0.01 mm');
    assert.ok(difference<1e-5,'Hint must select the same receiving branch as the full query');
    assert.ok(hinted.normal.y>.08,'Never accept a curled roof');
    maxRootError=Math.max(maxRootError,rootError);maxContactDifference=Math.max(maxContactDifference,difference);
   }
  }
 }
 t.diagnostic(JSON.stringify({count,maxRootError,maxContactDifference}));
});

test('unknown lip hints, distant queries and a sub-cell folded pair preserve the generic fallback',()=>{
 for(const hint of [null,NaN,-1,.1,.5,.245])for(const z of [70,83.5,100]){
  assert.deepEqual(aerialLipSurface(10,z,TIME,defaults,hint),aerialSurface(10,z,TIME,defaults));
 }
 const s={...defaults,height:7};const z=sampleTravellingWave(-10,.235,35,s)[2]-.04;
 assert.equal(aerialSurface(-10,z,35,s),undefined);
 assert.equal(aerialLipSurface(-10,z,35,s,.235),undefined,'A close folded pair must not create a new collision branch');
});
function launch(yawRate=0,heading=1.05,charge=.5){
 const m=startDynamicRide(TIME,defaults);m.u=.236;m.heading=m.course=heading;m.speed=9;
 m.velocityAlong=9*Math.cos(heading);m.velocityAcross=9*Math.sin(heading);m.yawRate=yawRate;
 m.aerial.charge=charge;m.aerial.wasHeld=true;assert.ok(tryAerialLaunch(m,false,DT,TIME,defaults));return m;
}
function flight(heading=1.05,charge=.5,steer:(time:number)=>number=()=>0){
 const m=launch(0,heading,charge),samples=[];
 for(let f=0;f<400&&isAirborne(m.aerial);f++){
  stepAerial(m,steer(m.aerial.flightTime),DT,TIME+m.age,defaults);
  samples.push({time:m.aerial.flightTime,progress:m.aerial.progress,height:m.aerial.height,vy:m.aerial.velocity[1],spin:m.aerial.spin,rate:m.aerial.yawRate,phase:m.aerial.phase});
 }
 return {m,samples};
}

test('lip release carries bounded ground angular momentum and preserves the ballistic trajectory',()=>{
 const positive=launch(1.2),negative=launch(-1.2);
 assert.ok(Math.abs(positive.aerial.yawRate)>.01,'Do not discard approach torque at lip release');
 assert.ok(Math.abs(positive.aerial.yawRate+negative.aerial.yawRate)<1e-9,'Opposite ground torque gives opposite spin carry');
 assert.ok(Math.abs(launch(100).aerial.yawRate)<=4.3,'Projection near a vertical nose remains bounded');
 const neutral=structuredClone(positive);neutral.aerial.yawRate=0;
 for(let i=0;i<30;i++){
  stepAerial(positive,0,DT,TIME+positive.age,defaults);stepAerial(neutral,0,DT,TIME+neutral.age,defaults);
  assert.deepEqual(positive.aerial.position,neutral.aerial.position);assert.deepEqual(positive.aerial.velocity,neutral.aerial.velocity);
 }
});

test('releasing spin before apex coasts in the committed direction instead of immediately reversing',t=>{
 for(const direction of [-1,1]){
  const {m,samples}=flight(1.2,.5,time=>time<.45?direction:0);
  const at=(time:number)=>samples.find(s=>s.time>=time)!;
  const release=at(.45),coast=at(.63);
  assert.ok(coast.rate*direction>.3&&(coast.spin-release.spin)*direction>.15,'Early release should retain the committed spin through the apex approach');
  assert.equal(m.aerial.phase,'landing','Preparation and existing magnetic catch still seat the board');
  t.diagnostic(JSON.stringify({direction,release,coast,landedSpin:m.aerial.spin,flightTime:m.aerial.flightTime}));
 }
});

test('prelanding pose finishes shortly before actual contact across launch energies and never regresses',t=>{
 const measurements=[];
 for(const [heading,charge] of [[.7,.15],[1.2,.5],[1.35,.7]] as const){
  const {m,samples}=flight(heading,charge);assert.equal(m.aerial.phase,'landing');
  let prior=0;for(const sample of samples){assert.ok(sample.progress>=prior-1e-9,'Wave motion must not rewind the pose');prior=sample.progress;}
  const extended=samples.find(s=>s.progress>=.98)!;
  const remaining=m.aerial.flightTime-extended.time;
  assert.ok(remaining>=.015&&remaining<.20,`Extended pose held too early or too late: ${remaining}s`);
  const pre=samples.find(s=>s.time>=m.aerial.flightTime-.35)!;
  assert.ok(pre.progress>.68&&pre.progress<.98,'Landing preparation is visible, not an instant collision squat');
  measurements.push({heading,charge,flight:m.aerial.flightTime,extensionLead:remaining,progress350msBeforeContact:pre.progress});
 }
 t.diagnostic(JSON.stringify(measurements));
});


test('V4 faster peel profile still launches, releases all eight grabs and lands on its moving lip',t=>{
 const settings={...ridingDefaults,waveSpeed:18};
 const start=40/(settings.waveSpeed/3.6)+29/settings.speed;
 const results=[];
 for(const spinInput of [0,.8])for(const grab of AERIAL_GRABS){
  const m=startDynamicRide(start,settings);m.u=.202;m.heading=m.course=1.05;m.speed=8.8;m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);
  let acquired=false,openBeforeContact=false,extendedAt:number|null=null,maxLipZError=0;
  for(let f=0;f<500&&m.aerial.phase!=='landing'&&!m.reason;f++){
   const steer=m.aerial.phase==='flight'&&m.aerial.flightTime<.8?spinInput:0;
   stepDynamicRide(m,steer,DT,start+m.age,settings,0,0,0,0,0,{held:m.aerial.phase==='grounded'&&m.u<.234,grab:grab.id});
   const a=m.aerial;if(a.grab.weight>.99)acquired=true;
   if((a.phase==='launch'||a.phase==='flight')&&a.lipU!==null){const z=sampleTravellingWave(a.position[0],a.lipU,start+m.age,settings)[2]+a.lipOffsetZ;maxLipZError=Math.max(maxLipZError,Math.abs(a.position[2]-z));}
   if(a.phase==='flight'&&a.progress>=.98&&extendedAt===null)extendedAt=a.flightTime;
   // (Within .3 m of the face, or the last step before it: the slam covers more than that in one step.)
   if(a.phase==='flight'&&a.velocity[1]<0&&a.height<Math.max(.3,-a.velocity[1]*DT*1.5)){assert.equal(a.grab.weight,0,grab.id);openBeforeContact=true;}
  }
  assert.equal(m.aerial.phase,'landing',`${grab.id}: ${m.reason||m.aerial.failure}`);
  assert.ok(acquired&&openBeforeContact,`${grab.id}: readable grab and precontact release`);
  assert.ok(m.aerial.grab.performed.includes(grab.id));
  assert.ok(maxLipZError<1e-8,'Preserves exact horizontal projection over the moving launch line');
  assert.ok(m.u>.22&&m.u<.25,'Receiving contact remains on the upper face despite changing curl');
  assert.ok(m.speed>7,'Landing retains useful travel momentum');
  results.push({grab:grab.id,spinInput,spin:m.aerial.spin,flight:m.aerial.flightTime,extensionLead:m.aerial.flightTime-extendedAt!,landingSpeed:m.speed,maxLipZError,landingU:m.u,launchU:m.aerial.lipU});
 }
 t.diagnostic(JSON.stringify({start,settings,results}));
});
