import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,landingSnap,LANDING_SNAP_SECONDS} from './surf-dynamics';
import {ridingDefaults} from './wave';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4;
const turn=(landed:boolean,rail:number)=>{
 const m=startDynamicRide(t,s);Object.assign(m,{u:.2,heading:-.6,course:-.6,speed:13,velocityAlong:13*Math.cos(-.6),velocityAcross:13*Math.sin(-.6)});
 if(landed){m.aerial.phase='landing';m.aerial.time=.2;}
 const c0=m.course;for(let i=0;i<120&&!m.reason;i++)stepDynamicRide(m,rail,1/120,t+m.age,s);
 return {turned:Math.abs(m.course-c0),speed:m.speed};
};
test('out of a landing the bottom turn is a much tighter arc, at the same speed',()=>{
 for(const rail of [1,-1]){
  const normal=turn(false,rail),landed=turn(true,rail);
  assert(landed.turned>normal.turned*1.3,`${landed.turned} vs ${normal.turned}`);
  assert(Math.abs(landed.speed-normal.speed)<1,'no speed gained or lost');
 }
});
test('the landing snap fades out over its window and only follows a landing',()=>{
 const m={aerial:{phase:'grounded'}};assert.equal(landingSnap(m,1/60),0);
 m.aerial.phase='landing';assert.equal(landingSnap(m,1/60),1);m.aerial.phase='grounded';
 const mid=landingSnap(m,LANDING_SNAP_SECONDS/2);assert(mid>.4&&mid<.6);
 assert.equal(landingSnap(m,LANDING_SNAP_SECONDS),0);assert.equal(landingSnap(m,1/60),0);
});
