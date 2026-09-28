import test from 'node:test';
import assert from 'node:assert/strict';
import {airTrickCue} from './surf-air-trick-cue';
import {createAirTrick,airTrickCanCatch,airTrickTimingGrade,stepAirTrick} from './surf-air-tricks';

test('rodeo cue matches the actual catch predicate at every rotation, not a separate forgiving window',()=>{
 const t=createAirTrick(false,'manual');t.id='rodeo';t.phase='executing';
 for(let degree=0;degree<750;degree+=.25){
  t.rotation=degree*Math.PI/180;
  const cue=airTrickCue(t);
  assert.equal(cue.stage==='ready',airTrickCanCatch(t));
  assert.ok(cue.progress>=0&&cue.progress<=1);
 }
});

test('rodeo: hold, readable release, catch then ride-out instruction at 60 and 120Hz',()=>{
 for(const hz of [60,120]){
  const t=createAirTrick(false,'manual'),dt=1/hz;let elapsed=0;
  while(airTrickTimingGrade(t)!=='clean'&&elapsed<1.4){
   stepAirTrick(t,{held:true,id:'rodeo',strength:1},dt,.4+elapsed,3);elapsed+=dt;
  }
  assert.equal(airTrickCue(t).label,'RELEASE SQUARE NOW');
  assert.ok(elapsed>.95&&elapsed<1.05);
  stepAirTrick(t,{held:false,id:null},dt,2,3);
  assert.equal(airTrickCue(t).stage,'recovering');
  for(let i=0;i<Math.ceil(.24*hz);i++)stepAirTrick(t,{held:false,id:null},dt,2,3);
  assert.equal(airTrickCue(t).stage,'caught');
  assert.match(airTrickCue(t).label,/RIDE OUT/);
 }
});

test('a failed attempt never displays a green cue, even if its rotation lies within the release band',()=>{
 const t=createAirTrick(false,'manual');t.id='rodeo';t.phase='failed';t.rotation=2*Math.PI;t.message='Failed catch';
 assert.equal(airTrickCue(t).stage,'failed');assert.equal(airTrickCue(t).label,t.message);
 t.id='christ';t.phase='executing';t.heldTime=.31;assert.equal(airTrickCue(t).stage,'extend');
 t.heldTime=.37;assert.match(airTrickCue(t).label,/SLOPPY/);
 t.heldTime=.38;assert.equal(airTrickCue(t).stage,'ready');
 assert.equal(airTrickCue(createAirTrick(false,'manual')).stage,'idle');
});
