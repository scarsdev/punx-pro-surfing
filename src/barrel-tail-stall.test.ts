import {createSurfScoring} from './surf-scoring';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPeelTime,breakPosition} from './break-profile';
import {ridingDefaults} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {startV4Ride} from './surf-line-demo';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
function approach(seed=1,takeoff=false,flow=false,hz=120){
 const s={...ridingDefaults,height:4,profile:createBreakProfile('skeleton-bay',seed,undefined,0)};
 const x=breakPosition(s.profile,takeoff?0:.12);
 const start=40/(s.waveSpeed/3.6)+29/s.speed+(takeoff?0:breakPeelTime(s.profile,x-8,s.speed));
 const m=takeoff?startV4Ride(start,s):startDynamicRide(start,s);
 if(!takeoff)Object.assign(m,{x,u:.189,heading:0,course:0,velocityAlong:13,velocityAcross:0,speed:13});
 const score=createSurfScoring(()=>undefined,()=>flow);
 const tick=(stall:number,drive:number)=>{stepDynamicRide(m,0,1/hz,start+m.age,s,0,flow?0:stall-drive,0,0,0,undefined,{stall,drive,armDrag:0},false,undefined,flow?{turn:0,pumpAcceleration:0,tuck:0}:undefined);score.step(m,1/hz,1,{stalled:m.barrel.stall>.1});};
 return {s,m,tick,hz,score};
}
test('Skeleton Bay: one Down press catches the barrel from a fast trim and the normal descending start',()=>{
 for(const takeoff of [false,true])for(const flow of [false,true])for(let seed=1;seed<=10;seed++){
  const f=approach(seed,takeoff,flow),tag=JSON.stringify({seed,takeoff,flow});
  // From the takeoff the stalled board sits on Skeleton Bay's drained base
  // (reef-draw.ts), which keeps a touch more speed: allow 4.2 s, not 4.
  while(f.m.age<4.2&&!f.m.barrel.inside&&!f.m.reason)f.tick(1,0);
  assert.equal(f.m.reason,'',tag);assert.ok(f.m.barrel.inside,`Down must enter cover: ${tag} u=${f.m.u}`);
  assert.ok(f.m.rearLoad>.75,'stall visibly loads the rear foot');
  assert.ok(f.m.age<(takeoff?4.2:2.8),'the lip catches the stalled board promptly');
  const initialDepth=f.m.barrel.distance;
  for(let n=0;n<f.hz*.25;n++)f.tick(.4,0);
  assert.ok(f.m.barrel.distance>initialDepth+.5,'Down takes the rider deeper');
  while(f.m.age<12&&!f.m.barrel.completed&&!f.m.reason)f.tick(0,1);
  assert.equal(f.m.reason,'',tag);assert.equal(f.m.barrel.completed,1,`Up must drive back out: ${tag} u=${f.m.u}`);
  assert.ok(f.m.u>.16&&f.m.u<.215,'depth controls retain the face line');
  f.score.finishRide();assert.ok(f.score.byKind.barrel>0,`clean stall-to-tube exit must score: ${tag}`);
 }
});
test('stall and drive produce the same entry and exit at 30, 60 and 120 Hz',()=>{
 const results=[30,60,120].map(hz=>{const f=approach(1,false,false,hz);while(f.m.age<4&&!f.m.barrel.inside&&!f.m.reason)f.tick(1,0);const entry=f.m.age;
  while(f.m.age<12&&!f.m.barrel.completed&&!f.m.reason)f.tick(0,1);assert.equal(f.m.reason,'');assert.equal(f.m.barrel.completed,1);return {entry,exit:f.m.age};});
 for(const r of results){assert.ok(Math.abs(r.entry-results[2].entry)<.12);assert.ok(Math.abs(r.exit-results[2].exit)<.2);}
});
test('both control plans use grounded stick and D-pad Down / Up for stall / drive and release in air or blur',()=>{
 for(const plan of ['classic','flow'] as const)for(const dpad of [false,true]){
  const p:SurfPad={index:0,id:'test',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  const read=createSurfGamepad();
  if(dpad)p.buttons[13].pressed=true;else p.axes=[0,1,0,0];
  assert.equal(read.read([p],true,false,plan).stall,1,plan);
  assert.equal(read.read([p],true,true,plan).stall,0);assert.equal(read.read([p],false,false,plan).stall,0);
  p.buttons[13].pressed=false;if(dpad)p.buttons[12].pressed=true;else p.axes=[0,-1,0,0];
  assert.equal(read.read([p],true,false,plan).drive,1);
  assert.equal(read.read([p],true,true,plan).drive,0);
 }
});

test('holding Down into the foamball cannot bank a Flow barrel',()=>{
 const f=approach(1,false,true);while(f.m.age<12&&!f.m.reason)f.tick(1,0);assert.match(f.m.reason,/foamball|lip/);f.score.finishRide();assert.equal(f.score.byKind.barrel,0);
});
