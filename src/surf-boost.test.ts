import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBoostState,stepBoost,boostAcceleration,type BoostState} from './surf-boost';

function advance(state:BoostState,seconds:number,requested:boolean,enabled=true){
 for(let frame=0;frame<Math.round(seconds*60);frame++)stepBoost(state,requested,enabled,1/60);
}
const close=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} != ${expected}`);

test('boost starts full and idle; a held tank supplies three seconds',()=>{
 const state=createBoostState();
 assert.deepEqual(state,{charge:1,intensity:0,armed:true});
 assert.equal(stepBoost(state,true,true,1/60),state);
 close(state.intensity,1);
 advance(state,1.5-1/60,true);close(state.charge,.5);
 advance(state,1.5,true);assert.equal(state.charge,0);assert.equal(state.armed,false);
 stepBoost(state,true,true,1/60);assert.equal(state.intensity,0);
});

test('an empty tank recharges in five seconds when released',()=>{
 const state=createBoostState();advance(state,3,true);
 advance(state,2.5,false);close(state.charge,.5);assert.equal(state.intensity,0);
 advance(state,2.5,false);close(state.charge,1);assert.equal(state.armed,true);
 advance(state,10,false);assert.equal(state.charge,1);
});

test('depletion locks boost while held even after a complete recharge',()=>{
 const state=createBoostState();advance(state,3,true);
 for(let frame=0;frame<600;frame++){
  stepBoost(state,true,true,1/60);assert.equal(state.intensity,0);assert.equal(state.armed,false);
 }
 assert.equal(state.charge,1);
 stepBoost(state,false,true,1/60);assert.equal(state.armed,true);
 stepBoost(state,true,true,1/60);assert.equal(state.intensity,1);
});

test('release below threshold does not bypass empty-tank lockout',()=>{
 const state=createBoostState();advance(state,3,true);
 advance(state,.5,false);assert.equal(state.armed,false);
 advance(state,.25,true);assert.equal(state.intensity,0);
 advance(state,.5,false);assert.equal(state.armed,true);
 stepBoost(state,true,true,1/60);assert.equal(state.intensity,1);
});

test('release stops intensity immediately and partially used tanks can resume',()=>{
 const state=createBoostState();advance(state,1,true);const remaining=state.charge;
 stepBoost(state,false,true,1/60);assert.equal(state.intensity,0);assert.ok(state.charge>remaining);
 stepBoost(state,true,true,1/60);assert.equal(state.intensity,1);
});

test('disabled boost clears intensity and neither consumes nor recharges secretly',()=>{
 const state=createBoostState();advance(state,1,true);const remaining=state.charge;
 advance(state,10,true,false);assert.equal(state.intensity,0);assert.equal(state.charge,remaining);
 advance(state,10,false,false);assert.equal(state.charge,remaining);
 stepBoost(state,true,true,1/60);assert.equal(state.intensity,1);
 advance(state,3,true);assert.equal(state.armed,false);
 stepBoost(state,false,false,1);assert.equal(state.armed,false);
});

test('invalid or negative dt does not advance time; large dt is capped at 100 ms',()=>{
 for(const requested of [true,false])for(const dt of [NaN,Infinity,-Infinity,-1,0]){
  const state={charge:.5,intensity:1,armed:true};
  stepBoost(state,requested,true,dt);assert.equal(state.charge,.5);assert.equal(state.intensity,0);
 }
 for(const requested of [true,false]){
  const state={charge:.5,intensity:0,armed:true},expected={...state};
  stepBoost(state,requested,true,Number.MAX_VALUE);stepBoost(expected,requested,true,.1);
  assert.deepEqual(state,expected);
 }
});

test('partial last step scales intensity by available charge',()=>{
 const state={charge:.001,intensity:0,armed:true};
 stepBoost(state,true,true,.1);close(state.intensity,.03);assert.equal(state.charge,0);
 assert.equal(state.armed,false);
});

test('charge and intensity remain finite and bounded with malformed state and long input sequences',()=>{
 for(const charge of [NaN,Infinity,-Infinity,-2,2]){
  const state={charge,intensity:NaN,armed:true};
  for(let frame=0;frame<2000;frame++){
   stepBoost(state,frame%61<30,frame%13!==0,[1/60,.1,NaN,-1,Infinity][frame%5]);
   for(const value of [state.charge,state.intensity])assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
  }
 }
});

test('forward acceleration is bounded and tapers from the normal cap to 18 m/s',()=>{
 assert.equal(boostAcceleration(0,1),4);assert.equal(boostAcceleration(14,1),4);
 assert.equal(boostAcceleration(16,1),2);assert.equal(boostAcceleration(17,1),1);
 assert.equal(boostAcceleration(18,1),0);assert.equal(boostAcceleration(24,1),0);
 assert.equal(boostAcceleration(14,.5),2);assert.equal(boostAcceleration(14,0),0);
 for(const speed of [-100,0,14,17.99,18,100,NaN,Infinity,-Infinity]){
  for(const intensity of [-2,0,.5,1,2,NaN,Infinity,-Infinity]){
   const acceleration=boostAcceleration(speed,intensity);
   assert.ok(Number.isFinite(acceleration)&&acceleration>=0&&acceleration<=4);
  }
 }
});
