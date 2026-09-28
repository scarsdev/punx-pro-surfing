import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfAchievements,type SurfAchievement} from './surf-achievements';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {stepBarrel} from './surf-barrel';
import {defaults,ridingDefaults,peelPosition,waveLifecycle} from './wave';
const DT=1/120,TIME=26.125;

test('a real lip air earns one cue only after a successful surface landing',()=>{
 const m=startDynamicRide(TIME,defaults),events=createSurfAchievements(),heard:SurfAchievement[]=[];
 m.u=.202;m.heading=m.course=1.05;m.speed=8.8;m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);
 for(let i=0;i<650&&!m.reason;i++){
  stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});
  const next=events.step(m,DT);if(next.includes('air'))assert.equal(m.aerial.phase,'landing');heard.push(...next);
 }
 assert.equal(m.aerial.landings,1);assert.deepEqual(heard,['air']);
});

test('actual bottom turns and power carves earn a cue from travel redirection, in either direction',()=>{
 const s=ridingDefaults,time=40/(s.waveSpeed/3.6)+29/s.speed;
 for(const top of [false,true]){
  const m=startDynamicRide(time,s),events=createSurfAchievements(),heard:SurfAchievement[]=[];
  const sign=top?-1:1;m.u=top?.232:.145;m.heading=m.course=top?.9:-.65;m.speed=12;
  m.velocityAlong=12*Math.cos(m.heading);m.velocityAcross=12*Math.sin(m.heading);
  let earnedAt=Infinity;
  for(let i=0;i<480&&m.age<earnedAt+.2&&!m.reason;i++){
   stepDynamicRide(m,sign,DT,time+m.age,s,.8,.55,top?1:0);
   const next=events.step(m,DT);heard.push(...next);if(next.includes('turn'))earnedAt=m.age;
  }
  assert.deepEqual(heard,['turn'],top?'power face carve':'bottom turn');
 }
});

test('real barrel cover must last 1.2s; one cue per tube, no extra exit cue',()=>{
 const m=startDynamicRide(TIME,defaults),events=createSurfAchievements(),heard:SurfAchievement[]=[];
 const peel=peelPosition(waveLifecycle(TIME,defaults).peelTime,defaults);
 m.x=peel-5;m.u=.189;m.heading=m.course=0;
 for(let i=0;i<300;i++){
  m.age+=DT;stepBarrel(m.barrel,m,DT,TIME,defaults);
  const next=events.step(m,DT);if(i<143)assert.deepEqual(next,[]);heard.push(...next);
 }
 assert.deepEqual(heard,['barrel']);
 m.x=peel+2;stepBarrel(m.barrel,m,DT,TIME,defaults);assert.deepEqual(events.step(m,DT),[]);
 m.x=peel-5;
 for(let i=0;i<160;i++){m.age+=DT;stepBarrel(m.barrel,m,DT,TIME,defaults);heard.push(...events.step(m,DT));}
 assert.deepEqual(heard,['barrel','barrel']);
});

test('stationary steering, trim, flat-water spins, small wiggles, failed air and pause do not earn praise',()=>{
 for(const mode of ['slow','flats','wiggle','trim','air','failed']){
  const m=startDynamicRide(TIME,defaults),events=createSurfAchievements();m.bank=.4;m.pressure=.8;m.speed=12;
  if(mode==='slow')m.speed=1;if(mode==='flats')m.u=.08;if(mode==='trim')m.pressure=0;
  if(mode==='air')m.aerial.phase='flight';if(mode==='failed'){m.reason='Sideways landing';m.aerial.landings=1;}
  for(let i=0;i<2400;i++){
   m.age+=DT;m.heading=m.course=mode==='wiggle'?Math.sin(i*.1)*.02:i*.01;
   assert.deepEqual(events.step(m,DT),[],mode);
  }
  assert.deepEqual(events.step(m,0),[]);
 }
});

test('held arc cannot farm cues; release/new turn and ride reset rearm correctly',()=>{
 const m=startDynamicRide(TIME,defaults),events=createSurfAchievements();m.bank=.4;m.pressure=.8;m.speed=12;
 const arc=()=>{const result:SurfAchievement[]=[];for(let i=0;i<160;i++){m.age+=DT;m.heading=m.course+=.012;result.push(...events.step(m,DT));}return result;};
 assert.deepEqual(arc(),['turn']);assert.deepEqual(arc(),[]);
 m.pressure=0;events.step(m,DT);m.pressure=.8;assert.deepEqual(arc(),['turn']);
 events.reset();m.age=0;assert.deepEqual(arc(),['turn']);
});
