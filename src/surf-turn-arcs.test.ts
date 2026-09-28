import test from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults as settings} from './wave';
import {faceRailLift} from './surf-hydrodynamics';

test('a committed bottom turn carries a broad arc while Square stays drawn out on the upper face',()=>{
 const time=40/(settings.waveSpeed/3.6)+29/settings.speed;
 for(const hz of [60,120]){
  const turn=(top:boolean)=>{
   const m=startDynamicRide(time,settings),initial=top?.9:-.65,sign=top?-1:1;
   m.u=top?.232:.14;m.heading=m.course=initial;m.speed=12;
   m.velocityAlong=12*Math.cos(initial);m.velocityAcross=12*Math.sin(initial);
   let course=initial,previous=initial,minimum=12;
   while(m.age<4&&sign*(course-initial)<Math.PI/2){
    stepDynamicRide(m,sign,1/hz,time+m.age,settings,.8,.55,top?1:0);
    course+=Math.atan2(Math.sin(m.course-previous),Math.cos(m.course-previous));previous=m.course;
    minimum=Math.min(minimum,m.speed);assert.equal(m.reason,'');
   }
   return {duration:m.age,distance:m.distance,minimum,course,initial,sign};
  };
  const bottom=turn(false),top=turn(true);
  assert.ok(bottom.sign*(bottom.course-bottom.initial)>=Math.PI/2,'lower arc must still complete');
  assert.ok(bottom.duration>1.3&&bottom.duration<2.1,'allow a sustained lean and time to read the lip');
  // Full-pressure Square now has a stronger bite; retain a readable loaded arc
  // rather than requiring the previous deliberately softened timing.
  assert.ok(top.duration>.6&&top.duration<1.1,'upper-face Square carve must stay readable rather than snap');
  // Square is deliberately drawn out on this large face, while the bottom
  // turn still takes longer and covers more ground than the powered carve.
  assert.ok(bottom.duration>top.duration*1.3&&bottom.distance>top.distance*1.5,'bottom and top need distinct travel arcs');
  assert.ok(bottom.minimum>10,'broad turn must preserve drive rather than slowing the board to widen the arc');
 }
});

test('rail authority blends smoothly across the face and keeps analog pressure and turn direction',()=>{
 for(const power of [0,.5,1])for(const sign of [-1,1]){
  let previous=faceRailLift(sign*35,12,sign*.5,.14,power);
  for(let u=.141;u<=.26;u+=.001){
   const force=faceRailLift(sign*35,12,sign*.5,u,power);
   assert.equal(Math.sign(force),sign);assert.ok(Math.abs(force-previous)<1);
   assert.ok(Math.abs(force)<=35);previous=force;
  }
 }
 assert.ok(faceRailLift(5,12,.16,.14)<faceRailLift(35,12,.65,.14));
 assert.equal(faceRailLift(0,12,0,.14),0);
});
