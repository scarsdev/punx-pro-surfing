import test from 'node:test';
import assert from 'node:assert/strict';
import {createAerialState} from './surf-aerial';
import {superAirRotationDegrees,createAirRotationMilestones,SUPER_AIR_ROTATION_MILESTONES,type RotationSoundSnapshot} from './surf-air-rotation-milestones';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createBreakProfile} from './break-profile';
import {ridingDefaults} from './wave';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {airSequenceDemoInput} from './surf-air-sequence-demo';
import {setSuperAirGrade} from './surf-super-air';
// (Multi-flip and linked-special super airs: the pro grade's long flight, surf-super-air.ts SUPER_AIR_GRADES, kept for the
// unlock to come; a learner's flies 1.5x an ordinary air.)
setSuperAirGrade('pro');
const sample=(degrees=0,time=1,phase:RotationSoundSnapshot['phase']='flight',fire=true):RotationSoundSnapshot=>({phase,fire,flightTime:time,rotationDegrees:degrees});
test('each exact requested milestone fires once during flight, not again after reversing or at contact',()=>{
 const tracker=createAirRotationMilestones(),calls:number[]=[];
 let before=sample(0,0,'grounded');
 for(const degrees of [0,539.99,540,700,720,899.99,900,1080,1240,1259.99,1260,1420,1439.99,1440,900,1440,1600]){
  const after=sample(degrees,before.flightTime+.02),crossed=tracker.step(before,after);
  if([1240,1259.99,1420,1439.99].includes(degrees))assert.deepEqual(crossed,[],'Do not announce corrected milestones early');
  calls.push(...crossed);before=after;
  assert.deepEqual(tracker.step(after,after),[],'Held frames do not repeat');
 }
 assert.deepEqual(calls,[540,720,900,1080,1260,1440]);
 for(const phase of ['landing','grounded','wipeout'] as const)assert.deepEqual(tracker.step(before,sample(1800,5,phase)),[]);
 assert.deepEqual(tracker.step(sample(0,0,'grounded'),sample(905)),[540,720,900],'Do not miss thresholds on coarse steps');
});
test('ordinary airs, resets in mid-flight, invalid values and repeated flights cannot produce stale milestones',()=>{
 const tracker=createAirRotationMilestones();
 assert.deepEqual(tracker.step(sample(0),sample(1500,1,'flight',false)),[]);
 assert.deepEqual(tracker.step(sample(540),sample(540)),[],'Attach/reset midway does not replay old milestones');
 tracker.reset();assert.deepEqual(tracker.step(sample(900),sample(905)),[]);
 assert.deepEqual(tracker.step(sample(905),sample(1080)),[1080]);
 assert.deepEqual(tracker.step(sample(1080),sample(NaN)),[]);
 assert.deepEqual(tracker.step(sample(1080,4),sample(540,.5)),[540],'A restarted flight re-arms');
 assert.deepEqual(tracker.step(sample(540),sample(720,2,'flight',false)),[]);
});
test('rotation totals include in-progress and linked flips once, proper half-turn/McTwist angles and no catch yaw or held poses',()=>{
 const a=createAerialState();a.phase='flight';a.scoringSpin=-Math.PI;
 a.trick.id='backflip';a.trick.phase='executing';a.trick.rotation=Math.PI*3;
 assert.equal(superAirRotationDegrees(a),720);
 a.trick.completed=[{id:'backflip',turns:2,timing:'clean'}];a.trick.phase='caught';
 assert.equal(superAirRotationDegrees(a),900,'The caught trick moves into the total only once');
 a.trick.phase='executing';a.trick.rotation=Math.PI;a.trick.id='mctwist';
 assert.equal(superAirRotationDegrees(a),1170);
 a.trick.id='madonna';assert.equal(superAirRotationDegrees(a),990);
 a.trick.id='christ';a.trick.rotation=100;assert.equal(superAirRotationDegrees(a),900);
 a.trick.id='backflip';a.trick.phase='retry';assert.equal(superAirRotationDegrees(a),900);
 a.spin=100;a.yaw=100;assert.equal(superAirRotationDegrees(a),900,'Automatic catch alignment earns no rotation');
});
test('real four-flip Super Air crosses all six milestones before landing at 60 and 120 Hz',()=>{
 for(const hz of [60,120]){
  const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')},setup=superAirPracticeSetup(s)!;
  const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.superAirReady=true;
  const tracker=createAirRotationMilestones(),calls:{degrees:number;phase:string;time:number}[]=[];
  const snap=()=>sample(superAirRotationDegrees(m.aerial),m.aerial.flightTime,m.aerial.phase,!!m.aerial.superAir);
  for(let i=0;i<hz*7&&!m.reason&&m.aerial.landings===0;i++){
   const before=snap(),input=airSequenceDemoInput({specials:Array.from({length:4},()=>({id:'backflip',turns:1}))},m.aerial);
   stepDynamicRide(m,0,1/hz,setup.time+m.age,s,0,0,0,0,0,{catchMode:'auto',held:superAirDemoHeld(m),...input},{stall:0,armDrag:0});
   calls.push(...tracker.step(before,snap()).map(degrees=>({degrees,phase:m.aerial.phase,time:m.aerial.flightTime})));
  }
  assert.deepEqual(calls.map(c=>c.degrees),[...SUPER_AIR_ROTATION_MILESTONES],`${hz} Hz`);
  assert.ok(calls.every(c=>c.phase==='flight'),'Every cue occurs while airborne');
  assert.equal(m.aerial.phase,'landing');
 }
});
