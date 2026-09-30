import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AIR_LAG_MAX,airHaze,airPunch,createCameraLift} from './air-drama';

test('the lens punches in at launch and eases out through the hang',()=>{
 assert.equal(airPunch(0),0);assert(airPunch(.08)>.95);assert(airPunch(.4)<airPunch(.2));assert.equal(airPunch(.8),0);
 assert.equal(airPunch(NaN),0);
});
test('air distortion follows vertical speed',()=>{
 assert.equal(airHaze(0),0);assert.equal(airHaze(-1.5),0);assert(airHaze(17)>.99&&airHaze(-17)>.99);
});
test('the camera trails the rider up, never by more than the cap, and is exact on the ground',()=>{
 const lift=createCameraLift();let y=0,cam=lift.update(0,false,false,1/60),worst=0;
 for(let i=0;i<30;i++){y+=17/60;cam=lift.update(y,true,true,1/60);worst=Math.max(worst,y-cam);}
 assert(worst>1.5,'visibly trails the rocket');assert(worst<=AIR_LAG_MAX+1e-9);
 for(let i=0;i<60;i++)cam=lift.update(y,true,false,1/60);
 assert(Math.abs(cam-y)<.01,'caught up by the hang');
 assert.equal(lift.update(.3,false,false,1/60),.3);
});
