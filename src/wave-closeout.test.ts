import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWaveCloseout,sampleCloseoutRide,handoffWaveCloseout,CLOSEOUT_SECONDS,FADE_OUT_SECONDS,FADE_IN_SECONDS,WIPE_COVER_GIVE_UP,WIPE_OFF_SECONDS} from './wave-closeout';
import {advanceSurfHeat,newSurfHeat,recordHeatWave,sealSurfHeat,HEAT_SECONDS,heatStandings} from './surf-heat';
import {defaults,sampleTravellingWave} from './wave';
import {averageJudgeCards} from './surf-wave-judging';

test('wave keeps its whitewater power before a fully opaque handoff, then reveals paddle entry',()=>{
 const c=createWaveCloseout();c.start();c.step(3);
 assert(c.carrying);assert.equal(c.opacity,0);
 c.step(CLOSEOUT_SECONDS-3+FADE_OUT_SECONDS/2);assert.equal(c.phase,'out');assert(Math.abs(c.opacity-.5)<1e-10);
 assert.equal(c.reveal(),false);c.step(FADE_OUT_SECONDS/2+.001);assert.equal(c.phase,'black');assert.equal(c.opacity,1);
 c.step(100);assert.equal(c.phase,'black','cannot leak old scene through while waiting for new wave');
 assert(c.reveal());assert(!c.carrying);assert.equal(c.opacity,1);
 c.step(FADE_IN_SECONDS);assert(!c.active);assert.equal(c.opacity,0);
});
test('closeout is frame-rate independent and does not advance while paused',()=>{
 for(const hz of [30,60,120]){
  const c=createWaveCloseout();c.start();for(let i=0;i<hz*6;i++)c.step(1/hz);
  assert(Math.abs(c.age-6)<1e-10);const before=c.age;
  for(const dt of [0,-1,NaN,Infinity])c.step(dt);assert.equal(c.age,before);
  c.reset();assert(!c.active);assert(!c.carrying);assert.equal(c.opacity,0);
 }
});
test('horn during whitewater seals the original wave without inventing another wave or resetting heat',()=>{
 const h=newSurfHeat('cloudbreak',1,123),c=createWaveCloseout();
 advanceSurfHeat(h,176);recordHeatWave(h,averageJudgeCards([6,7,8,7,7]),'last-wave');c.start();
 assert(!sealSurfHeat(h));
 for(let i=0;i<Math.ceil((CLOSEOUT_SECONDS+FADE_OUT_SECONDS+.1)*60);i++){advanceSurfHeat(h,1/60);c.step(1/60);}
 assert.equal(c.phase,'black');assert.equal(h.elapsed,HEAT_SECONDS);assert(sealSurfHeat(h));
 assert.equal(h.entrants[0].waves.length,1);assert.equal(h.entrants[0].waves[0].score,7);
 assert(heatStandings(h).complete);assert(!sealSurfHeat(h));
 assert(!recordHeatWave(h,averageJudgeCards([9,9,9,9,9]),'last-wave'));
});
test('a completed wave with heat time remaining keeps the same heat and allows a distinct next wave',()=>{
 const h=newSurfHeat('cloudbreak',1,42);advanceSurfHeat(h,60);
 recordHeatWave(h,averageJudgeCards([5,5,5,5,5]),'wave-1');advanceSurfHeat(h,8);
 assert(!sealSurfHeat(h));assert.equal(h.elapsed,68);assert(!h.finished);
 recordHeatWave(h,averageJudgeCards([7,7,7,7,7]),'wave-2');assert.equal(h.entrants[0].waves.length,2);
});

test('new wave preparation runs under opaque black with the old carrying pose released',()=>{
 const c=createWaveCloseout();let prepared=0;
 assert(!handoffWaveCloseout(c,()=>prepared++));
 c.start();c.step(CLOSEOUT_SECONDS+FADE_OUT_SECONDS+.01);
 assert(handoffWaveCloseout(c,()=>{assert.equal(c.opacity,1);assert(!c.carrying);assert.equal(c.phase,'in');prepared++;}));
 assert.equal(prepared,1);
 assert(!handoffWaveCloseout(c,()=>prepared++));
});
test('a wipeout page wipe: no black, the next wave goes in only once the stinger has covered, then it sweeps off',()=>{
 const c=createWaveCloseout();c.start('wipeout','wipe');
 assert(c.wipe);assert.equal(c.opacity,0,'the stinger covers it, not the black');assert(c.covered);
 c.step(1);assert.equal(c.phase,'out','waits for the stinger, not the clock');assert(!handoffWaveCloseout(c,()=>{}));
 c.wipeCovered();assert.equal(c.phase,'black');let prepared=0;assert(handoffWaveCloseout(c,()=>prepared++));assert.equal(prepared,1);
 assert(c.covered,'still covered as the bars start off');c.step(WIPE_OFF_SECONDS);assert(!c.active);assert(!c.wipe);assert(!c.covered);
 const stuck=createWaveCloseout();stuck.start('wipeout','wipe');stuck.step(WIPE_COVER_GIVE_UP+.01);assert.equal(stuck.phase,'black','a stinger that never reports is given up on');
 const ridden=createWaveCloseout();ridden.start('completed','wipe');assert(!ridden.wipe,'a ridden wave keeps its runout and fade');
 ridden.reset();ridden.start('wipeout','wipe');ridden.reset();assert(!ridden.wipe&&!ridden.covered);
});
test('runout starts at the rider contact and stays on the original travelling wave',()=>{
 for(const height of [2,4,6]){
  const settings={...defaults,height},startTime=30;
  assert.deepEqual(sampleCloseoutRide(0,.22,8,0,startTime,settings),sampleTravellingWave(0,.22,startTime,settings));
  let previous=sampleCloseoutRide(0,.22,8,3,startTime+3,settings);
  for(let age=3.1;age<=CLOSEOUT_SECONDS;age+=.1){
   const p=sampleCloseoutRide(0,.22,8,age,startTime+age,settings);
   assert.deepEqual(p,sampleTravellingWave(p[0],.15,startTime+age,settings),'board rides the rendered wave, with no substitute foam surface');
   assert(p[2]>previous[2],'existing wave keeps carrying the board shoreward');
   assert(p.every(Number.isFinite));previous=p;
  }
 }
});

test('recovered wipeouts fade directly into the next wave without a standing whitewater pose',()=>{
 for(const hz of [30,60,120]){
  const cut=createWaveCloseout();cut.start('wipeout');
  assert.equal(cut.phase,'out');assert(cut.departing);assert(!cut.carrying);assert.equal(cut.opacity,0);
  cut.step(0);assert.equal(cut.opacity,0,'pause holds the transition');
  for(let i=0;i<Math.ceil(FADE_OUT_SECONDS*hz)+1;i++)cut.step(1/hz);
  assert.equal(cut.phase,'black');assert.equal(cut.opacity,1);assert(!cut.carrying);
  let next=0;assert(handoffWaveCloseout(cut,()=>{next++;assert(!cut.departing);assert.equal(cut.opacity,1);}));
  assert(!handoffWaveCloseout(cut,()=>next++));assert.equal(next,1);
  cut.step(FADE_IN_SECONDS);assert(!cut.active);
  cut.reset();cut.start();assert(cut.carrying,'a later successful ride still gets its whitewater runout');
 }
});

test('a face-plant cuts the finished ride\'s runout short with the page wipe, still a finished ride',()=>{
 const c=createWaveCloseout();
 assert.equal(c.endRunout(),false,'nothing to cut short before a ride ends');
 c.start();c.step(3);
 assert.equal(c.endRunout('wipe'),true);
 assert.equal(c.phase,'out');assert.equal(c.wipe,true);assert.equal(c.opacity,0,'no black under the wipe');
 assert.equal(c.carrying,true,'he stays where he lies under the wipe');assert.equal(c.covered,true);
 assert.equal(c.endRunout('wipe'),false,'once');
 c.wipeCovered();assert.equal(c.phase,'black');
 assert.equal(c.reveal(),true);c.step(WIPE_OFF_SECONDS+.01);assert.equal(c.phase,'idle');
 // With the game's MOTION off: the fade, now.
 const f=createWaveCloseout();f.start();f.step(2);f.endRunout('fade');
 assert.equal(f.wipe,false);assert.equal(f.phase,'out');f.step(FADE_OUT_SECONDS+.01);assert.equal(f.phase,'black');
});
