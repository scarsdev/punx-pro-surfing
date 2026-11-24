import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,setBreakVariant,breakForkX,breakProgress,breakPosition,sampleBreak,BREAK_IDS} from './break-profile';
import {ridingDefaults,sampleTravellingWave,localWaveSettings,type WaveSettings} from './wave';
import {WAVE_FORK,FORK_WARNING,createWaveFork,forkOffset,type WaveFork} from './wave-fork';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {breakPeelTime} from './break-profile';

test('the inside branch bends smoothly off the outside line from the split, into a steady divergent angle',()=>{
 const f:WaveFork={origin:200,angle:WAVE_FORK.angle,side:1};
 assert.equal(forkOffset(f,150),0);assert.equal(forkOffset(f,200),0);
 let previous=0;
 for(let x=200.5;x<400;x+=.5){const o=forkOffset(f,x);assert.ok(o>=previous);assert.ok(o-previous<=Math.tan(f.angle)*.5+1e-9,'no kink sharper than the angle');previous=o;}
 assert.ok(Math.abs((forkOffset(f,350)-forkOffset(f,300))/50-Math.tan(f.angle))<1e-9,'a steady angle once bent');
});

test('Pipeline splits early in its second barrel, somewhere new each wave; no other break forks',()=>{
 for(const id of BREAK_IDS)if(id!=='pipeline')assert.equal(breakForkX(createBreakProfile(id,1)),undefined,id);
 const xs=new Set<string>();
 for(let variant=0;variant<=12;variant++){
  const p=createBreakProfile('pipeline',1);setBreakVariant(p,variant);const x=breakForkX(p)!,q=breakProgress(p,x);
  assert.ok(q>.6&&q<.75,`split at ${q}`);xs.add(x.toFixed(2));
  assert.equal(sampleBreak(p,q-.03).label,FORK_WARNING,'the choice is called out just before it');
  setBreakVariant(p,0);
 }
 assert.ok(xs.size>=10,'the split moves wave to wave');
});

test('every rider who reaches the split goes onto the double-up, whatever their line (user: "the behind wave should not be an option")',()=>{
 const main:WaveSettings={...ridingDefaults,profile:createBreakProfile('pipeline',1)},origin=breakForkX(main.profile!)!;
 const reach=(m:{u:number;heading:number;aerial?:{phase:string}})=>{
  const fork=createWaveFork();fork.prepare(main,origin);
  fork.step({x:origin-5,...m});assert.equal(fork.path,undefined,'nothing before the split');assert.equal(fork.ahead(origin-5),5);assert.equal(fork.settings(main),main);
  fork.step({x:origin+.1,...m});return fork;
 };
 for(const line of [{u:.26,heading:.4},{u:.215,heading:.1},{u:.17,heading:.1},{u:.215,heading:-.3},{u:.3,heading:.9,aerial:{phase:'flight'}}]){
  const fork=reach(line),label=JSON.stringify(line);
  assert.equal(fork.path,'inside',label);assert.equal(fork.settings(main),fork.branch,`${label}: at the split, straight onto it`);
  assert.equal(fork.branch!.fork!.origin,origin);assert.equal(fork.ahead(origin+1),Infinity);
  // Taken once: nothing later takes it back.
  fork.step({x:origin+60});assert.equal(fork.settings(main),fork.branch);
 }
 const fork=reach({u:.2,heading:0});fork.reset();assert.equal(fork.path,undefined);assert.equal(fork.branch,undefined);assert.equal(fork.settings(main),main);
});

test('reached past the split (a ride starting down the line of it), the rider is carried across onto the double-up',()=>{
 const main:WaveSettings={...ridingDefaults,profile:createBreakProfile('pipeline',1)},origin=breakForkX(main.profile!)!;
 const fork=createWaveFork();fork.prepare(main,origin);
 fork.step({x:origin+18,age:11.4});assert.equal(fork.path,'inside');assert.equal(fork.taken,0);
 const time=40/(main.waveSpeed/3.6)+29/main.speed+breakPeelTime(main.profile!,origin+6,main.speed);
 // Carried across, not jumped: from the outside line onto the branch, a little at a time.
 let age=11.4,x=origin+18,before=sampleTravellingWave(x,.2,time,main),steps=0,most=0;
 assert.ok(forkOffset(fork.branch!.fork!,x)>1.5,'the branch has already bent off here');
 for(;fork.settings(main)!==fork.branch&&steps<200;steps++){
  age+=1/120;x+=13/120;fork.step({x,age});
  const s=fork.settings(main);assert.notEqual(s,main);
  const p=sampleTravellingWave(x,.2,time,s);most=Math.max(most,Math.hypot(p[1]-before[1],p[2]-before[2]));
  before=sampleTravellingWave(x+13/120,.2,time,s);
 }
 assert.ok(steps>20&&steps<120,`across in ${steps} steps`);assert.ok(fork.taken>.98);
 assert.ok(most<.25,`no jump on the way across (${most.toFixed(3)} m a step)`);
 assert.deepEqual(sampleTravellingWave(x,.2,time,fork.settings(main)),sampleTravellingWave(x,.2,time,fork.branch!));
});

test('the double-up throws a barrel: stall into it at the split and drive out before the ride ends',()=>{
 const main:WaveSettings={...ridingDefaults,height:4,profile:createBreakProfile('pipeline',1)},origin=breakForkX(main.profile!)!;
 const fork=createWaveFork();fork.prepare(main,origin);const dt=1/120,at=origin+2,end=breakPosition(main.profile!,1);
 const time=40/(main.waveSpeed/3.6)+29/main.speed+breakPeelTime(main.profile!,at-8,main.speed);
 const m=startDynamicRide(time,main);m.x=at;m.u=.2;m.speed=11;m.heading=m.course=0;m.velocityAlong=11;m.velocityAcross=0;
 let covered=0,out=NaN;
 for(let i=0;i<120*8&&!m.reason&&!(out>0);i++){
  const t=time+m.age;fork.step(m);const s=fork.settings(main),hold=covered<.6;
  const rail=Math.max(-.7,Math.min(.7,(.2-m.u)*12-m.yawRate*.4));
  stepDynamicRide(m,rail,dt,t,s,0,hold?1:-1,0,0,0,{held:false},{stall:hold?1:0,drive:hold?0:1,armDrag:0});
  if(m.barrel.inside)covered+=dt;if(m.barrel.completed>=1)out=m.x;
 }
 assert.equal(fork.settings(main),fork.branch);assert.equal(m.reason,'');assert.ok(covered>1,`covered ${covered.toFixed(2)} s on the double-up`);
 // (Out on the double-up, past the split, before the ride's end: career-ladder.ts ct-pipe-double-up.)
 assert.ok(out>origin&&out<end,`out of it at ${out.toFixed(1)} (split ${origin.toFixed(1)}, end ${end})`);
});

test('the inside branch is the same wave before the split, then bends shoreward, hollower and a little smaller',()=>{
 const main:WaveSettings={...ridingDefaults,profile:createBreakProfile('pipeline',1)},origin=breakForkX(main.profile!)!;
 const fork=createWaveFork();fork.prepare(main,origin);const branch=fork.branch!;
 const time=40/(main.waveSpeed/3.6)+29/main.speed+breakPeelTime(main.profile!,origin+60,main.speed);
 assert.deepEqual(sampleTravellingWave(origin-20,.2,time,branch),sampleTravellingWave(origin-20,.2,time,main));
 const a=sampleTravellingWave(origin+80,1/7,time,main),b=sampleTravellingWave(origin+80,1/7,time,branch);
 assert.ok(b[2]-a[2]>forkOffset(branch.fork!,origin+80)*.8,'its crest lies shoreward of the outside line');
 const outside=localWaveSettings(main,origin+60),inside=localWaveSettings(branch,origin+60);
 assert.ok(inside.hollow>=outside.hollow&&inside.height<outside.height&&inside.thickness>outside.thickness);
});

test('a rider who reaches the split rides on round the double-up\'s bend',()=>{
 const main:WaveSettings={...ridingDefaults,profile:createBreakProfile('pipeline',1)},origin=breakForkX(main.profile!)!;
 const fork=createWaveFork();fork.prepare(main,origin);const branch=fork.branch!,dt=1/120;
 const time=40/(main.waveSpeed/3.6)+29/main.speed+breakPeelTime(main.profile!,origin-12,main.speed);
 const m=startDynamicRide(time,main);m.x=origin-4;m.u=.2;m.speed=13;m.heading=m.course=0;m.velocityAlong=13;m.velocityAcross=0;
 let minU=1,maxU=0;
 for(let i=0;i<120*4&&!m.reason;i++){
  const t=time+m.age;fork.step(m);const s=fork.settings(main);
  if(i===0)assert.equal(s,main);if(m.x>origin+1)assert.equal(s,branch);
  const rail=Math.max(-.7,Math.min(.7,(.2-m.u)*12-m.yawRate*.4));
  stepDynamicRide(m,rail,dt,t,s,.3,0,0,0,0,{held:false,grab:null});
  if(m.x>origin+10){minU=Math.min(minU,m.u);maxU=Math.max(maxU,m.u);}
 }
 // Up the face through the split: onto the branch, which carries the rider round its bend.
 assert.equal(m.reason,'');assert.ok(Number.isFinite(m.x)&&m.x>origin+30,'rides on past the split');
 assert.ok(minU>.08&&maxU<.32,`stays on the face (${minU.toFixed(3)}-${maxU.toFixed(3)})`);
 const lowFork=createWaveFork();lowFork.prepare(main,origin);lowFork.step({x:origin+1});
 const r=startDynamicRide(time,main);r.x=origin+1;r.u=.17;r.speed=13;r.heading=r.course=-.05;r.velocityAlong=13;r.velocityAcross=0;
 const s=lowFork.settings(main);assert.equal(s,lowFork.branch);let lo=1,hi=0;
 for(let i=0;i<120*4&&!r.reason;i++){const t=time+r.age;const rail=Math.max(-.7,Math.min(.7,(.2-r.u)*12-r.yawRate*.4));stepDynamicRide(r,rail,dt,t,s,.3,0,0,0,0,{held:false,grab:null});if(r.x>origin+15){lo=Math.min(lo,r.u);hi=Math.max(hi,r.u);}}
 assert.equal(r.reason,'');assert.ok(r.x>origin+30&&lo>.08&&hi<.32,`rides the inside branch round its bend (${r.x.toFixed(1)}, ${lo.toFixed(3)}-${hi.toFixed(3)})`);
});
