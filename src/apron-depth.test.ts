import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide,APRON_FLOOR_U,APRON_NEUTRAL_FLOOR_U} from './surf-dynamics';
import {ridingDefaults} from './wave';

const ride=(rail:number)=>{
 const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4,m=startDynamicRide(t,s);
 Object.assign(m,{u:.11,heading:-.9,course:-.9,speed:13,velocityAlong:13*Math.cos(-.9),velocityAcross:13*Math.sin(-.9)});
 let minU=m.u,stopped=false;
 for(let i=0;i<120&&!m.reason;i++){const before=m.u;stepDynamicRide(m,rail,1/120,t+m.age,s);minU=Math.min(minU,m.u);if(m.velocityAcross< -3&&Math.abs(m.u-before)<1e-6&&m.u<.09)stopped=true;}
 return {m,minU,stopped};
};
test('a committed bottom turn runs deeper than the old apron wall without stopping dead',()=>{
 const carve=ride(1);
 assert(carve.minU<APRON_NEUTRAL_FLOOR_U-.01,`reached u ${carve.minU}`);
 assert(carve.minU>=APRON_FLOOR_U-1e-9);
 assert.equal(carve.stopped,false,'never pinned with speed still pointing at the beach');
 assert(carve.m.speed>6,'keeps usable speed');
});
