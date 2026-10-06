import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,setBreakVariant,breakForkX,breakProgress,sampleBreak,BREAK_IDS} from './break-profile';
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

test('the rider\'s line at the split picks the path: high stays outside, low or angled down takes the inside branch',()=>{
 const main:WaveSettings={...ridingDefaults,profile:createBreakProfile('pipeline',1)},origin=breakForkX(main.profile!)!;
 const pick=(u:number,heading:number)=>{
  const fork=createWaveFork();fork.prepare(main,origin);
  fork.step({x:origin-5,u,heading});assert.equal(fork.path,undefined,'nothing chosen before the split');assert.equal(fork.ahead(origin-5),5);
  fork.step({x:origin+.1,u,heading});return fork;
 };
 const high=pick(.215,.1),low=pick(.17,.1),down=pick(.215,-.3);
 assert.equal(high.path,'outside');assert.equal(high.settings(main),main);
 assert.equal(low.path,'inside');assert.equal(low.settings(main),low.branch);assert.equal(low.branch!.fork!.origin,origin);
 assert.equal(down.path,'inside');
 // Chosen once: later lines don't switch.
 low.step({x:origin+20,u:.24,heading:.3});assert.equal(low.path,'inside');
 low.reset();assert.equal(low.path,undefined);assert.equal(low.branch,undefined);assert.equal(low.settings(main),main);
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

test('a rider who takes the inside branch rides on round its bend',()=>{
 const main:WaveSettings={...ridingDefaults,profile:createBreakProfile('pipeline',1)},origin=breakForkX(main.profile!)!;
 const fork=createWaveFork();fork.prepare(main,origin);const branch=fork.branch!,dt=1/120;
 const time=40/(main.waveSpeed/3.6)+29/main.speed+breakPeelTime(main.profile!,origin-12,main.speed);
 const m=startDynamicRide(time,main);m.x=origin-4;m.u=.2;m.speed=13;m.heading=m.course=0;m.velocityAlong=13;m.velocityAcross=0;
 let minU=1,maxU=0;
 for(let i=0;i<120*4&&!m.reason;i++){
  const t=time+m.age;fork.step(m);const s=fork.settings(main);
  if(i===0)assert.equal(s,main);
  const rail=Math.max(-.7,Math.min(.7,(.2-m.u)*12-m.yawRate*.4));
  stepDynamicRide(m,rail,dt,t,s,.3,0,0,0,0,{held:false,grab:null});
  if(m.x>origin+10){minU=Math.min(minU,m.u);maxU=Math.max(maxU,m.u);}
 }
 // Taken high: stays outside; ridden low into it the branch carries the rider round.
 assert.equal(m.reason,'');assert.ok(Number.isFinite(m.x)&&m.x>origin+30,'rides on past the split');
 assert.ok(minU>.08&&maxU<.32,`stays on the face (${minU.toFixed(3)}-${maxU.toFixed(3)})`);
 const lowFork=createWaveFork();lowFork.prepare(main,origin);lowFork.step({x:origin+1,u:.16,heading:0});
 const r=startDynamicRide(time,main);r.x=origin+1;r.u=.17;r.speed=13;r.heading=r.course=-.05;r.velocityAlong=13;r.velocityAcross=0;
 const s=lowFork.settings(main);assert.equal(s,lowFork.branch);let lo=1,hi=0;
 for(let i=0;i<120*4&&!r.reason;i++){const t=time+r.age;const rail=Math.max(-.7,Math.min(.7,(.2-r.u)*12-r.yawRate*.4));stepDynamicRide(r,rail,dt,t,s,.3,0,0,0,0,{held:false,grab:null});if(r.x>origin+15){lo=Math.min(lo,r.u);hi=Math.max(hi,r.u);}}
 assert.equal(r.reason,'');assert.ok(r.x>origin+30&&lo>.08&&hi<.32,`rides the inside branch round its bend (${r.x.toFixed(1)}, ${lo.toFixed(3)}-${hi.toFixed(3)})`);
});
