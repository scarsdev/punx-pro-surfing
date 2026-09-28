import test from 'node:test';
import assert from 'node:assert/strict';
import {startV4Ride} from './surf-line-demo';
import {stepDynamicRide} from './surf-dynamics';
import {createV4ClipController} from './surf-v4-animation';
import {ridingDefaults as s} from './wave';
import {faceCarveSupport,faceCarveResistance} from './surf-face-turn';

const start=40/(s.waveSpeed/3.6)+29/s.speed;
test('held Square releases the powered turn and pose before continuing across the flat apron',t=>{
 const m=startV4Ride(start,s),animation=createV4ClipController(),dt=1/120;
 m.u=.235;m.heading=m.course=.7;m.speed=20;m.velocityAlong=20*Math.cos(.7);m.velocityAcross=20*Math.sin(.7);
 let flatPowerTime=0,flatPoseTime=0,facePowerTime=0,lastPose='',firstExit=0,peakPose=0;
 for(let i=0;i<360;i++){
  stepDynamicRide(m,-.5,dt,start+m.age,s,.6,0,1);
  const pose=animation.update({dt,age:m.age,lean:m.lean,compression:m.compression,power:m.power,grab:0,u:m.u,yawRate:m.yawRate,stanceSign:-1,flow:{bank:m.bank,releasing:m.drive.releasing,extension:m.drive.extension,push:m.drive.push}});
  if(m.u<1/7){
   firstExit ||= m.age;
   if(m.power>.2)flatPowerTime+=dt;
   if(pose.layers.some(l=>l.name==='PowerCarve'&&l.weight>.25))flatPoseTime+=dt;
  }else if(m.power>.5)facePowerTime+=dt;
  if(m.u>=1/7&&pose.clipName==='PowerCarve')peakPose=Math.max(peakPose,pose.clipTime);
  lastPose=pose.clipName;
 }
 t.diagnostic(JSON.stringify({flatPowerTime,flatPoseTime,facePowerTime,firstExit,peakPose,lastPose,u:m.u}));
 assert.ok(firstExit>1.05,'a full face carve must not blaze through in half a second');
 assert.ok(peakPose>1.2,'restored loading reaches the full power push on the face');
 assert.ok(flatPowerTime<.05,'Square must not sustain power-carve forces on the flat apron');
 assert.ok(flatPoseTime<.16,'the surfer must finish the power pose at the foot of the face');
});

test('the face boundary follows the wave spline and the opposite rail stays available on the flats',()=>{
 assert.equal(faceCarveSupport(1/7),0);assert.equal(faceCarveSupport(.12),0);assert.equal(faceCarveSupport(.23),1);
 assert.equal(faceCarveResistance(-10,1,4.2),0);assert.equal(faceCarveResistance(10,1,4.2),0);assert.ok(faceCarveResistance(20,1,4.2)>0);
 const m=startV4Ride(start,s);m.u=.1;m.heading=m.course=-.7;m.velocityAlong=12*Math.cos(-.7);m.velocityAcross=12*Math.sin(-.7);
 for(let i=0;i<30;i++)stepDynamicRide(m,-.5,1/120,start+m.age,s,.6,0,1);
 assert.ok(Math.abs(m.pressure)<.01);assert.equal(m.power,0);
 for(let i=0;i<30;i++)stepDynamicRide(m,.5,1/120,start+m.age,s,.6,0,1);
 assert.ok(m.pressure>.4,'the player can load the next bottom-turn rail immediately');
});

