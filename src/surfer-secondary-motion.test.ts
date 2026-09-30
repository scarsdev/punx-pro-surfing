import test from 'node:test';
import assert from 'node:assert/strict';
import {createSecondaryMotionState,type SecondaryMotionInput} from './surf-secondary-motion';
import {createClothMotion} from './surfer-cloth-motion';
const input:SecondaryMotionInput={time:0,enabled:true,stanceSign:1,lean:0,compression:.25,extension:0,speed:9,yawRate:0,power:0,airborne:false,windup:0};

test('load transfers through hips, shoulders and separate arms, then settles without idle wobble',()=>{
 const state=createSecondaryMotionState();state.update(input);
 let deepest=0,arms=0;
 for(let frame=1;frame<300;frame++){
  const r=state.update({...input,time:frame/60,lean:.8,compression:.85,speed:12,yawRate:1.5});
  deepest=Math.min(deepest,r.sink);arms=Math.max(arms,Math.abs(r.leadArm-r.trailArm));
  assert.ok(r.sink>=-.028&&r.sink<=.020);
 }
 assert.ok(deepest<-.015,'weight shift has a readable knee response');assert.ok(arms>.10,'arms react asymmetrically');
 for(const v of Object.values(state.result))assert.ok(Math.abs(v)<1e-6,'steady inputs stop secondary movement');
});
test('secondary motion holds on pause and restarts cleanly on rewind',()=>{
 const state=createSecondaryMotionState();state.update(input);
 for(let f=1;f<=10;f++)state.update({...input,time:f/60,lean:.9,compression:.9});
 const frozen={...state.result};state.update({...input,time:10/60});assert.deepEqual(state.result,frozen);
 state.update(input);assert.deepEqual(state.result,{sink:0,sway:0,chest:0,twist:0,leadArm:0,trailArm:0,wrist:0});
});
test('body response agrees at 30, 60 and 120 fps and protects powered carve core and air feet',()=>{
 const run=(fps:number,power=0,airborne=false)=>{
  const state=createSecondaryMotionState();state.update(input);
  for(let f=1;f<=fps/5;f++)state.update({...input,time:f/fps,lean:.8,compression:.85,power,airborne});
  return {...state.result};
 };
 const reference=run(120);
 for(const fps of [30,60])for(const k of Object.keys(reference) as (keyof typeof reference)[])assert.ok(Math.abs(run(fps)[k]-reference[k])<1e-7,k);
 // Square keeps 60% of the body's secondary motion (was 15%, which read as a stiff mannequin).
 assert.ok(Math.abs(run(60,1).sink)<Math.abs(reference.sink)*.601);assert.ok(run(60,0,true).sink===0);
});
test('fabric phase is continuous at speed changes even late in a ride, and frozen at pause',()=>{
 const cloth=createClothMotion();cloth.update(1000,8,-1,0);
 for(let f=1;f<=120;f++)cloth.update(1000+f/60,8,-1,0);
 const before={...cloth.result};cloth.update(1002,25,1,0);assert.deepEqual(cloth.result,before,'same-time gust cannot teleport folds');
 cloth.update(1002+1/60,25,1,0);
 assert.ok(cloth.result.phase-before.phase<.5);assert.ok(cloth.result.hemX<0,'hem trails the turn');
 assert.ok(cloth.result.cuffX>cloth.result.hemX,'cuff responds ahead of wet hem');
 for(let f=2;f<=180;f++)cloth.update(1002+f/60,25,1,0);
 assert.ok(cloth.result.hemX>1.64);cloth.update(0,8,-1,0);assert.equal(cloth.result.phase,0);
});
test('fabric response and phase agree at normal rendering frame rates',()=>{
 const sample=(fps:number)=>{const c=createClothMotion();c.update(0,4,-1,0);for(let f=1;f<=fps;f++)c.update(f/fps,20,1,0);return {...c.result};};
 const expected=sample(120);
 for(const fps of [30,60]){const r=sample(fps);for(const key of ['hemX','cuffX','strength'] as const)assert.ok(Math.abs(r[key]-expected[key])<1e-9);assert.ok(Math.abs(r.phase-expected.phase)<.003);}
});
