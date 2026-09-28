import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch} from './surf-aerial';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
import {handedRail} from './surf-input-mapping';
import {defaults} from './wave';

const DT=1/120,TIME=26.125;
function airborne(){
 const m=startDynamicRide(TIME,defaults);
 m.u=.236;m.heading=m.course=1.05;m.speed=8.8;
 m.velocityAlong=m.speed*Math.cos(m.heading);m.velocityAcross=m.speed*Math.sin(m.heading);
 m.aerial.charge=.4;m.aerial.wasHeld=true;
 assert.ok(tryAerialLaunch(m,false,DT,TIME,defaults));
 for(let i=0;i<40;i++)stepDynamicRide(m,0,DT,TIME+m.age,defaults);
 assert.equal(m.aerial.phase,'flight');
 return m;
}
function steerFlight(rail:number){
 const m=airborne();
 for(let i=0;i<36;i++)stepDynamicRide(m,rail,DT,TIME+m.age,defaults);
 assert.equal(m.aerial.phase,'flight');
 return m.aerial;
}

test('airborne spin follows the swapped rail direction, including the rendered board',()=>{
 const neutral=steerFlight(0);
 const neutralNose=new Vector3(1,0,0).applyQuaternion(new Quaternion(...neutral.orientation));
 const neutralYaw=Math.atan2(-neutralNose.z,neutralNose.x);
 for(const rail of [-1,-.5,.5,1]){
  const a=steerFlight(rail);
  assert.equal(Math.sign(a.yaw-neutral.yaw),Math.sign(rail),'Manual air spin must no longer negate the mapped input');
  assert.equal(Math.sign(a.yawRate),Math.sign(rail));
  const nose=new Vector3(1,0,0).applyQuaternion(new Quaternion(...a.orientation));
  const renderedYaw=Math.atan2(-nose.z,nose.x);
  const visibleTurn=Math.atan2(Math.sin(renderedYaw-neutralYaw),Math.cos(renderedYaw-neutralYaw));
  assert.equal(Math.sign(visibleTurn),Math.sign(rail),'The tilted board nose must visibly turn with the swapped spin');
  assert.deepEqual(a.position,neutral.position,'Spin must not steer the airborne trajectory');
  assert.deepEqual(a.velocity,neutral.velocity);
 }
 assert.equal(neutral.yawRate,0,'Neutral input must not introduce spin');
});

test('PS5 left/right air spin swaps for both handers without changing the calibrated stick mapping',()=>{
 const pad:SurfPad={index:0,id:'DualSense standard',mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const reader=createSurfGamepad();
 for(const horizontal of [-1,-.6,.6,1]){
  pad.axes=[horizontal,0];const input=reader.read([pad]);
  assert.equal(Math.sign(input.rail),-Math.sign(horizontal),'Grounded PS5 calibration stays unchanged');
  const spins=[];
  for(const hand of [-1,1]){
   const mapped=handedRail(input.rail,hand),a=steerFlight(mapped);
   assert.equal(Math.sign(a.spin),Math.sign(mapped));
   spins.push(a.spin*hand);
  }
  assert.ok(Math.abs(spins[0]-spins[1])<1e-10,'Mirroring the wave reverses local yaw exactly once');
 }
});
