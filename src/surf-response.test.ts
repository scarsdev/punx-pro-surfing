import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {SURF_STEP} from './surf-motion';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';
const BANK=.95*.7,DT=SURF_STEP;
const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));
function step(m:DynamicRide,rail:number){
 stepDynamicRide(m,rail,DT,26+m.age,defaults,.6,1);
 assert.equal(m.reason,'');assert.ok(Math.abs(m.bank)<=BANK+1e-5);
 for(const value of [m.bank,m.rollRate,m.yawRate,m.speed,m.course])assert.ok(Number.isFinite(value));
}
test('full rail reaches half bank within150ms and90percent within300ms',()=>{
 for(const sign of [-1,1]){
  const m=startDynamicRide(26,defaults);let half=Infinity,loaded=Infinity;
  for(let i=0;i<120;i++){step(m,sign);if(m.bank*sign>=BANK*.5)half=Math.min(half,(i+1)*DT);if(m.bank*sign>=BANK*.9)loaded=Math.min(loaded,(i+1)*DT);}
  assert.ok(half<=.15);assert.ok(loaded<=.30);assert.ok(Math.abs(m.bank-sign*BANK)<1e-5);
 }
});
test('opposite rail reverses bank within140ms and travel-turn direction within320ms',()=>{
 for(const sign of [-1,1]){
  const m=startDynamicRide(26,defaults);for(let i=0;i<60;i++)step(m,-sign);
  let bank=Infinity,yaw=Infinity,course=Infinity,consecutive=0,previous=m.course;
  for(let i=0;i<120;i++){
   step(m,sign);if(m.bank*sign>=0)bank=Math.min(bank,(i+1)*DT);if(m.yawRate*sign>=0)yaw=Math.min(yaw,(i+1)*DT);
   consecutive=wrap(m.course-previous)*sign>0?consecutive+1:0;previous=m.course;
   if(consecutive>=3)course=Math.min(course,(i-1)*DT);
  }
  assert.ok(bank<=.14);assert.ok(yaw<=.34);assert.ok(course<=.32);
 }
});
