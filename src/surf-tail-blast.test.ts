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

test('a lip hit past vertical (pointing back at the barrel) becomes a carving 360 carried by the lip, never ground back through it',async()=>{
 const {startTailBlast}=await import('./surf-tail-flair');
 for(const mode of ['blast','snap'] as const){
  const m=startDynamicRide(t,s),h=Math.PI/2+.5;
  Object.assign(m,{u:.25,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),yawRate:2});
  assert(startTailBlast(m,mode));assert.equal(m.tailFlair.mode,'carve360');
  let x=m.x,back=0,maxU=0,turned=0,prev=m.heading;const names:string[]=[],scoring=createSurfScoring();
  for(let i=0;i<120*2.5&&!m.reason;i++){
   stepDynamicRide(m,0,1/120,t+m.age,s);back=Math.max(back,x-m.x);x=Math.max(x,m.x);maxU=Math.max(maxU,m.u);
   if(m.tailFlair.mode==='carve360'&&m.tailFlair.phase!=='landed'&&m.tailFlair.phase!=='idle'){turned+=Math.abs(Math.atan2(Math.sin(m.heading-prev),Math.cos(m.heading-prev)));}prev=m.heading;
   for(const e of scoring.step(m,1/120,1))names.push(e.name);
  }
  assert.equal(m.reason,'');assert(back<.05,`${mode}: moved ${back.toFixed(2)} m back toward the barrel`);
  assert(maxU<=.28+1e-9,'stays out of the folded roof');
  assert(m.u<.215,`${mode}: dropped back down the face (u ${m.u.toFixed(3)})`);assert(turned>3.5,`${mode}: carried round ${(turned*57.3).toFixed(0)} deg`);
  assert(Math.cos(m.heading)>.5,'rides on down the line');assert(names.includes('Carving 360'),JSON.stringify(names));
 }
 // A normal fin blast (still pointing along the line) is unchanged.
 const n=startDynamicRide(t,s);Object.assign(n,{u:.25,heading:1.2,course:1.2,speed:13,yawRate:2});startTailBlast(n);assert.equal(n.tailFlair.mode,'blast');
});

test('backside past vertical blasts the lip instead of carving a 360, and rides away cleanly',async()=>{
 const {startTailBlast}=await import('./surf-tail-flair');
 const m=startDynamicRide(t,s),h=Math.PI/2+.5;
 Object.assign(m,{u:.25,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),yawRate:2,backside:true});
 assert(startTailBlast(m,'blast'));assert.equal(m.tailFlair.mode,'blast','backside riders do the lip blast');
 const x0=m.x;for(let i=0;i<120*2.5&&!m.reason;i++)stepDynamicRide(m,0,1/120,t+m.age,s);
 assert.equal(m.reason,'');assert.ok(m.velocityAlong>0&&m.x>x0,'re-enters riding forward, away from the barrel');
 const front=startDynamicRide(t,s);Object.assign(front,{u:.25,heading:h,course:h,speed:13,velocityAlong:13*Math.cos(h),velocityAcross:13*Math.sin(h),yawRate:2,backside:false});
 assert(startTailBlast(front,'blast'));assert.equal(front.tailFlair.mode,'carve360','frontside keeps the carving 360');
});
