import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {outsideGrabRail,stepGrabRail,wantsPigdog} from './surf-grab';
import {handedRail} from './surf-input-mapping';

test('selected rail lies away from the arc centre in both reflected wave worlds',()=>{
 for(const wave of [-1,1])for(const control of [-1,1])for(const heading of [-2,-.4,0,1.7]){
  const yaw=handedRail(control*.7,wave),rail=outsideGrabRail(-yaw,-yaw,yaw);
  // Independent geometric construction: normal × forward is positive yaw's
  // tangent direction. The rail is forward × normal. Reflect both in X as
  // the actual waveWorld does; outside must still oppose the turn centre.
  const up=new Vector3(0,1,0),forward=new Vector3(Math.cos(heading),0,-Math.sin(heading));
  const centre=up.clone().cross(forward).multiplyScalar(Math.sign(yaw));
  const grip=forward.clone().cross(up).multiplyScalar(rail);
  centre.x*=wave;grip.x*=wave;
  assert.ok(centre.dot(grip)<-.999999);
 }
});
test('actual arc wins over opposing lean; a new arc falls back to lean then steering',()=>{
 assert.equal(outsideGrabRail(-.7,-1,.4),1);assert.equal(outsideGrabRail(.7,1,-.4),-1);
 assert.equal(outsideGrabRail(.7,-1),1);assert.equal(outsideGrabRail(-.7,1),-1);
 assert.equal(outsideGrabRail(.02,-1),-1);assert.equal(outsideGrabRail(-.02,1),1);
 assert.equal(outsideGrabRail(NaN,-1,NaN),-1);assert.equal(outsideGrabRail(NaN,NaN,NaN),1);
});
test('holding through an arc reversal releases contact before swapping outside rails',()=>{
 let rail:1|-1=1,amount=1;let changed=false;
 for(let f=0;f<180;f++){
  const next=stepGrabRail(rail,amount,1,-.8,-1,-.5);
  if(next.rail!==rail){assert.ok(amount<.02,'Cannot switch a closed grip across the deck');changed=true;}
  if(next.rail===1)assert.equal(next.grab,0,'Old rail becomes inside and must release');
  amount+=(next.grab-amount)*(1-Math.exp(-1/60/.12));rail=next.rail;
 }
 assert.equal(rail,-1);assert.ok(changed&&amount>.99);
 assert.deepEqual(stepGrabRail(1,.6,1,-.8,-1,.5),{rail:1,grab:1},'Countersteering within the same arc retains outside contact');
 assert.deepEqual(stepGrabRail(1,.6,0,.8,1,.5),{rail:1,grab:0});
});

test('pigdog pins the toe rail through barrel steering and releases before a heel-to-toe hand change',()=>{
 let amount=1,rail:1|-1=-1;
 for(let f=0;f<180;f++){
  const next=stepGrabRail(rail,amount,1,-.7,-1,-.4,1);
  if(next.rail!==rail)assert.ok(amount<.02);
  amount+=(next.grab-amount)*(1-Math.exp(-1/60/.12));rail=next.rail;
 }
 assert.equal(rail,1);assert.ok(amount>.99);
 assert.deepEqual(stepGrabRail(rail,amount,1,-.7,-1,-.4,1),{rail:1,grab:1});
});

test('pigdog requires backside cover, holds through exit, and clears on release, air, frontside or wipeout',()=>{
 const input={requested:1,stanceSign:1 as const,grounded:true,inside:true,ready:true};
 assert.equal(wantsPigdog(false,input),true);
 assert.equal(wantsPigdog(false,{...input,inside:false}),false);
 assert.equal(wantsPigdog(true,{...input,inside:false}),true);
 for(const change of [{requested:0},{stanceSign:-1 as const},{grounded:false},{ready:false}])assert.equal(wantsPigdog(true,{...input,...change}),false);
});
