import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {ridingDefaults} from './wave';
import {createSurfScoring} from './surf-scoring';

const s={...ridingDefaults},t=40/(s.waveSpeed/3.6)+29/s.speed+4;
function carve(rail:number,seconds=2.5){
 const m=startDynamicRide(t,s),scoring=createSurfScoring();
 Object.assign(m,{u:.21,heading:1.0,course:1.0,speed:13,velocityAlong:13*Math.cos(1),velocityAcross:13*Math.sin(1)});
 let blasted=false,maxU=0,turned=0,landed:{u:number;across:number;speed:number}|undefined;const names:string[]=[];let start=0;
 for(let i=1;i<=seconds*120&&!m.reason;i++){
  stepDynamicRide(m,rail,1/120,t+m.age,s,.7,.6,1,0,0,undefined,{stall:0,armDrag:0},true);
  if(m.tailFlair.mode==='blast'&&m.tailFlair.phase!=='idle'){if(!blasted)start=m.heading;blasted=true;}
  if(blasted&&m.tailFlair.phase!=='landed')turned=Math.max(turned,Math.abs(Math.atan2(Math.sin(m.heading-start),Math.cos(m.heading-start))));
  if(blasted&&!landed&&m.tailFlair.phase==='landed')landed={u:m.u,across:m.velocityAcross,speed:m.speed};
  maxU=Math.max(maxU,m.u);
  for(const e of scoring.step(m,1/120,1,{squareHeld:true}))names.push(e.name);
 }
 return {m,blasted,maxU,turned,names,landed};
}
test('an over-committed Square carve into the lip blasts the tail out instead of stopping dead',()=>{
 const r=carve(1);
 assert(r.blasted,'blasts');assert.equal(r.m.reason,'','no wipeout');
 assert.equal(r.m.tailFlair.phase,'landed','re-enters down the face');
 assert(r.turned>2,`keeps rotating round (${(r.turned*57.3).toFixed(0)} deg)`);
 // At the landing (Square still held afterwards turns him back up the face).
 assert(r.landed&&r.landed.u<.25&&r.landed.across<0,'heading back down the face');
 assert(r.landed!.speed>9,'carries its speed');
 assert(r.maxU<=.28+1e-9,`rides just below the crest, never the folded roof (${r.maxU})`);
 assert(r.names.includes('Tail blast'),JSON.stringify(r.names));
});
test('a carve that comes back down before the lip does not blast',()=>{
 // Only the first carve: held long enough, it comes round and hits the lip again.
 const r=carve(-1,1.2);
 assert.equal(r.blasted,false);assert.equal(r.m.reason,'');
});
