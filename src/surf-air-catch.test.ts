import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial} from './surf-aerial';
import {ridingDefaults,type WaveSettings} from './wave';
import {faceContact} from './surf-contact';
import type {AirCatchMode,AirTrickId} from './surf-air-tricks';

function launch(mode:AirCatchMode,carry:boolean,dt:number){
 const time=20,s:WaveSettings={...ridingDefaults,height:3},m=startDynamicRide(time,s);
 m.u=.24;m.heading=m.course=carry?Math.PI/2:1.1;m.speed=12;m.velocityAlong=12*Math.cos(m.heading);m.velocityAcross=12*Math.sin(m.heading);
 m.aerial.charge=.4;m.aerial.wasHeld=true;m.aerial.carry.enabled=carry;m.aerial.trick.catchMode=mode;
 assert.ok(tryAerialLaunch(m,false,dt,time,s));return {m,s,time};
}
const deg=(r:number)=>r*180/Math.PI;
const nose=(q:Quaternion)=>new Vector3(1,0,0).applyQuaternion(q);
const angleBetween=(a:Vector3,b:Vector3)=>Math.acos(Math.max(-1,Math.min(1,a.clone().normalize().dot(b.clone().normalize()))));
for(const mode of ['auto','manual'] as const)for(const carry of [false,true])for(const id of ['mctwist','madonna','alley-oop','varial-sexchange','sean-penn'] as const){
 test(`${mode} ${id}, carry ${carry}: correct before touchdown and keep the actual landing heading`,()=>{
  for(const hz of [60,120]){
   const dt=1/hz,{m,s,time}=launch(mode,carry,dt);let fired=false,maxLateStep=0,previous=new Quaternion(...m.aerial.orientation);
   for(let i=0;i<hz*5&&['launch','flight'].includes(m.aerial.phase);i++){
    const a=m.aerial,press=!fired&&a.flightTime>.32;if(press)fired=true;
    const held=mode==='auto'?press:press||a.trick.phase==='executing'&&a.trick.rotation<Math.PI*2-.02;
    stepAerial(m,0,dt,time+m.age,s,null,{id,held});
    const rotation=new Quaternion(...a.orientation);
    if(a.trick.phase==='caught'&&a.remainingTime!==undefined&&a.remainingTime<.4)maxLateStep=Math.max(maxLateStep,previous.angleTo(rotation));
    previous=rotation;
   }
   assert.equal(m.aerial.phase,'landing',m.aerial.failure);
   assert.equal(m.aerial.tailFirst,false,'released-input assist must not aim the tail at touchdown');
   const c=faceContact(m.x,m.u,time+m.age,s),travel=c.along.clone().multiplyScalar(m.velocityAlong).addScaledVector(c.across,m.velocityAcross);
   assert.ok(deg(angleBetween(nose(previous),travel))<12,'the nose already follows the ride-out at contact');
   const grounded=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading));
   assert.ok(deg(angleBetween(nose(previous),grounded))<3,'touchdown must not reset heading by 180 degrees');
   assert.ok(maxLateStep<=6*dt+1e-5,`no last-second snap: ${deg(maxLateStep)} degrees per frame at ${hz}Hz`);
   const landedHeading=m.heading;
   stepDynamicRide(m,0,dt,time+m.age,s,0,0,0,0,0,{held:false,carryAssist:carry});
   assert.ok(Math.abs(Math.atan2(Math.sin(m.heading-landedHeading),Math.cos(m.heading-landedHeading)))<.1,'first grounded step keeps the caught heading');
  }
 });
}
for(const id of [null,'backflip','superman','shoveit'] as (AirTrickId|null)[])test(`ordinary ${id??'straight'} air still catches nose first`,()=>{
 const dt=1/120,{m,s,time}=launch('auto',true,dt);let fired=false;
 for(let i=0;i<600&&['launch','flight'].includes(m.aerial.phase);i++){
  const press=!fired&&m.aerial.flightTime>.32;if(press)fired=true;
  stepAerial(m,0,dt,time+m.age,s,null,{id,held:press});
 }
 assert.equal(m.aerial.phase,'landing',m.aerial.failure);assert.equal(m.aerial.tailFirst,false);
});
