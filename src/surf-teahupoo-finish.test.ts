import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPosition,breakPeelTime,BREAK_IDS,TEAHUPOO_FINISH} from './break-profile';
import {breakOpportunities} from './break-cues';
import {ridingDefaults} from './wave';
import {breakTravel} from './break-pacing';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {airTrickDemoInput,createAirTrick} from './surf-air-tricks';
import {createSurfScoring} from './surf-scoring';
import {perfectFinishCatch} from './surf-teahupoo-finish';
import {eligibleForFinish} from './ride-finish';

for(const hz of [30,60,120])for(const timing of ['perfect','clean','sloppy-early','sloppy-late','missed',null] as const)test(`Teahupoo finale: ${timing??'no trick'} at ${hz}Hz`,t=>{
 const s={...ridingDefaults,profile:createBreakProfile('teahupoo')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.trick.catchMode='manual';
 // Super-air practice fills the Flowmeter (main.ts), so the final launch is a Super Air.
 m.aerial.superAirReady=true;
 const score=createSurfScoring();let launched=false,peak=0;
 for(let i=0;i<hz*8&&!m.reason&&!score.last;i++){
  stepDynamicRide(m,0,1/hz,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),
   trick:timing==='missed'?{id:'christ',held:m.aerial.flightTime>.32&&m.aerial.flightTime<.5}:airTrickDemoInput(timing?'christ':null,m.aerial.trick,m.aerial.flightTime,m.aerial.height,timing??'clean')},{stall:0,armDrag:0});
  launched ||= !!m.aerial.superAir;peak=Math.max(peak,m.aerial.height);score.step(m,1/hz);
 }
 t.diagnostic(JSON.stringify({timing,hz,launched,peak,phase:m.aerial.phase,reason:m.reason,result:score.last?.status,grade:m.aerial.trick.timing,x:m.x,impact:m.aerial.impact}));
 assert.ok(launched,'real load/release input must reach the final super-air apex');assert.ok(peak>4);
 if(timing==='perfect'){
  assert.equal(m.reason,'');assert.equal(score.last?.status,'banked');assert.equal(score.last?.timing,'perfect');assert.equal(m.aerial.finishAirLanded,true);
 }else{
  assert.equal(m.aerial.phase,'wipeout');assert.match(m.aerial.failure,/PERFECT/);assert.equal(score.total,0);assert.notEqual(m.aerial.finishAirLanded,true);
 }
});
for(const id of BREAK_IDS)for(const hz of [30,60,120])test(`${id}: standing riders cross the end without a forced wipeout at ${hz}Hz`,()=>{
 const s={...ridingDefaults,profile:createBreakProfile(id),waveSpeed:breakTravel(id)??ridingDefaults.waveSpeed},end=breakPosition(s.profile,1);
 const time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,end-6,s.speed);
 const m=startDynamicRide(time,s);
 Object.assign(m,{x:end-.12,u:.12,heading:0,course:0,speed:12,velocityAlong:12,velocityAcross:0});
 for(let i=0;i<hz&&!m.reason&&m.x<end;i++)stepDynamicRide(m,0,1/hz,time+m.age,s);
 assert.equal(m.reason,'');assert.equal(m.aerial.phase,'grounded');assert(m.x>=end);
 assert(!m.aerial.finishAirLanded,'surviving the wave does not require the optional finale');
 assert(eligibleForFinish(m.x,end,!!m.reason,true,false,'idle'));
 assert(!eligibleForFinish(m.x,end,false,false,false,'idle'),'finish waits for an airborne rider');
 assert(!eligibleForFinish(m.x,end,true,true,false,'idle'),'real wipeouts cannot become ride-outs');
 assert(!eligibleForFinish(m.x,end,false,true,true,'idle'),'finish waits for a trick to bank');
});
test('all specials in a sequence need perfect timing; no catch is not perfect',()=>{
 const trick=createAirTrick();assert.equal(perfectFinishCatch(trick,[]),false);
 Object.assign(trick,{id:'christ',phase:'caught',timing:'perfect'});
 assert.equal(perfectFinishCatch(trick,[{kind:'special',id:'christ',turns:1,timing:'perfect'}]),true);
 assert.equal(perfectFinishCatch(trick,[{kind:'special',id:'christ',turns:1,timing:'clean'}]),false);
 trick.phase='executing';assert.equal(perfectFinishCatch(trick,[{kind:'special',id:'christ',turns:1,timing:'perfect'}]),false);
});
test('one final launch across seeds and scaled ride lengths',()=>{
 for(const seed of [1,7,31])for(const length of [160,240,720]){
  const p=createBreakProfile('teahupoo',seed,length),airs=breakOpportunities(p).filter(e=>e.kind==='air');
  assert.equal(airs.length,1);assert.equal(airs[0].progress,TEAHUPOO_FINISH.apex);
 }
});
