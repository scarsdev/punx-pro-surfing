import test from 'node:test';
import assert from 'node:assert/strict';
import {createAirWindup,stepAirWindup,launchAirWindup,preparedAirSpinRate,airWindupPoseAmount,AIR_SPIN_RATE,AIR_PREPARED_SPIN_MULTIPLIER} from './surf-air-windup';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial} from './surf-aerial';
import {defaults} from './wave';
const TIME=26.125,DT=1/120;
function approach(){
 const m=startDynamicRide(TIME,defaults);
 Object.assign(m,{u:.21,heading:1.05,course:1.05,speed:9,velocityAlong:9*Math.cos(1.05),velocityAcross:9*Math.sin(1.05)});
 return m;
}
function launch(direction:number){
 const m=approach();
 for(let f=0;f<30;f++)assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults,undefined,direction),false);
 m.u=.236;assert.ok(tryAerialLaunch(m,false,DT,TIME,defaults,undefined,direction));return m;
}
test('winding up responds immediately and earns the same boost at 30/60/120 Hz',()=>{
 for(const hz of [30,60,120])for(const direction of [-1,1]){
  const w=createAirWindup();stepAirWindup(w,direction,true,1/hz);
  assert.equal(Math.sign(w.amount),direction,'body responds on the first frame');
  for(let i=1;i<hz/5;i++)stepAirWindup(w,direction,true,1/hz);
  const before=w.amount;launchAirWindup(w);
  assert.equal(w.boost,1);assert.equal(w.boostDirection,direction);
  assert.equal(preparedAirSpinRate(w,direction),direction*AIR_SPIN_RATE*AIR_PREPARED_SPIN_MULTIPLIER);
  assert.equal(preparedAirSpinRate(w,-direction),-direction*AIR_SPIN_RATE,'opposite rotation is not charged');
  assert.equal(airWindupPoseAmount(w,'launch',0),before,'pose is continuous at takeoff');
  assert.ok(Math.abs(airWindupPoseAmount(w,'flight',.28))<1e-12,'unwinds before grab/flight poses');
 }
});
test('release, opposite input, a tap and leaving the approach cannot bank stale preparation',()=>{
 for(const [input,eligible] of [[0,true],[-1,true],[1,false]] as const){
  const w=createAirWindup();stepAirWindup(w,1,true,.25);stepAirWindup(w,input,eligible,DT);launchAirWindup(w);
  assert.equal(w.boost,0);
 }
 const w=createAirWindup();stepAirWindup(w,1,true,.05);launchAirWindup(w);assert.equal(w.boost,0);
});
test('real grounded dynamics uses pre-launch shoulders without turning the board as an air spin',()=>{
 const neutral=approach(),prepared=approach();
 for(let f=0;f<6;f++){
  for(const [m,spin] of [[neutral,0],[prepared,1]] as const)stepDynamicRide(m,0,DT,TIME+m.age,defaults,1,0,0,0,0,{held:true,spin});
 }
 assert.equal(prepared.aerial.phase,'grounded');assert.ok(prepared.aerial.windup.amount>.4);
 assert.equal(prepared.heading,neutral.heading);assert.equal(prepared.x,neutral.x);assert.equal(prepared.u,neutral.u);
});
test('same launch, faster prepared spin; no added trajectory kick or in-air charge',()=>{
 for(const direction of [-1,1]){
  const slow=launch(0),fast=launch(direction);
  const launchPose=fast.aerial.windup.launchAmount;
  assert.equal(fast.aerial.windup.boost,1);assert.equal(slow.aerial.windup.boost,0);
  for(let f=0;f<48;f++)for(const m of [slow,fast])stepAerial(m,direction,DT,TIME+f*DT,defaults);
  assert.equal(fast.aerial.phase,'flight');assert.equal(slow.aerial.phase,'flight');
  assert.ok(Math.abs(fast.aerial.spin)>Math.abs(slow.aerial.spin)*1.55);
  assert.equal(Math.sign(fast.aerial.spin),direction);
  assert.deepEqual(fast.aerial.position,slow.aerial.position);assert.deepEqual(fast.aerial.velocity,slow.aerial.velocity);
  assert.equal(slow.aerial.windup.boost,0,'holding spin after takeoff does not charge it');
  assert.equal(fast.aerial.windup.launchAmount,launchPose);
  fast.aerial.phase='landing';stepAerial(fast,0,DT,TIME,defaults);
  assert.deepEqual(fast.aerial.windup,createAirWindup(),'new ride cannot inherit the old preparation');
 }
});
test('no winding up while paddling/flat, descending, stalled, unarmed or not preparing an air',()=>{
 for(const changes of [{u:.1},{u:.27},{heading:-1},{speed:2},{velocityAcross:0}] as Partial<ReturnType<typeof approach>>[]){
  const m=Object.assign(approach(),changes);tryAerialLaunch(m,true,.2,TIME,defaults,undefined,1);
  assert.equal(m.aerial.windup.amount,0);
 }
 const m=approach();tryAerialLaunch(m,false,.2,TIME,defaults,undefined,1);assert.equal(m.aerial.windup.amount,0);
 m.aerial.armed=false;tryAerialLaunch(m,true,.2,TIME,defaults,undefined,1);assert.equal(m.aerial.windup.amount,0);
});
