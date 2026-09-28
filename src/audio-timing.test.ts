import test from 'node:test';
import assert from 'node:assert/strict';
import {audioTiming,playTimedMedia,validAudioOffset} from './audio-timing';
import {createFlowDrainTiming,FLOW_DRAIN_TIME,createFlowFullCue,createFlowTransferTiming,FLOW_ABSORB_AT,FLOW_SCORE_READ} from './surf-flowmeter-timing';

test('instant cues delay positive offsets or skip negative clip lead-in',()=>{
 assert.deepEqual(audioTiming(-1),{delay:0,seek:1});assert.deepEqual(audioTiming(.7),{delay:.7,seek:0});assert.deepEqual(audioTiming(),{delay:0,seek:0});
 for(const value of [NaN,Infinity,'1',-3.1,3.1])assert.equal(validAudioOffset(value),false);
});
test('orb minus one anticipates impact without skipping any of the clip',()=>{
 assert(Math.abs(audioTiming(-1,FLOW_ABSORB_AT).delay-.2)<1e-8);assert.equal(audioTiming(-1,FLOW_ABSORB_AT).seek,0);
 const flight=createFlowTransferTiming(-1);assert.deepEqual(flight.update(.1),{absorb:false,cue:false});assert.deepEqual(flight.update(.1),{absorb:false,cue:true});
 for(let i=0;i<9;i++)assert.deepEqual(flight.update(.1),{absorb:false,cue:false});
 assert.deepEqual(flight.update(.1),{absorb:true,cue:false});assert.equal(flight.done,true);assert.deepEqual(flight.update(.1),{absorb:false,cue:false});
});
test('positive orb offset does not delay energy absorption; pausing freezes pending cue',()=>{
 const flight=createFlowTransferTiming(.5);assert.deepEqual(flight.update(1.2),{absorb:true,cue:false});assert.equal(flight.absorbed,true);assert.equal(flight.done,false);
 for(let i=0;i<100;i++)assert.deepEqual(flight.update(0),{absorb:false,cue:false});
 assert.deepEqual(flight.update(.49),{absorb:false,cue:false});assert.deepEqual(flight.update(.01),{absorb:false,cue:true});assert.equal(flight.done,true);
});
test('extreme early cues clamp to combo bank and reduced motion keeps only a brief straight transfer',()=>{
 const early=createFlowTransferTiming(-3);assert.deepEqual(early.update(0),{absorb:false,cue:false});assert.deepEqual(early.update(.01),{absorb:false,cue:true});
 // Since 23 Sep reduced motion keeps a short score-to-gauge transfer (FLOW_SCORE_READ+.24 s);
 // only the long liquid curl and letter melt are dropped (surf-flowmeter-timing.ts).
 const reduced=createFlowTransferTiming(-1,true);assert.deepEqual(reduced.update(.01),{absorb:false,cue:true});assert.equal(reduced.done,false);
 assert.deepEqual(reduced.update(FLOW_SCORE_READ+.24-.01),{absorb:true,cue:false});assert.equal(reduced.done,true);
});
class Media extends EventTarget {readyState=1;duration=8;currentTime=0;plays=0;paused=true;load(){}play(){this.plays++;this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
test('delayed HTML playback fires once and can be cancelled before its deadline',t=>{
 t.mock.timers.enable({apis:['setTimeout']});const m=new Media(),cancel=playTimedMedia(m as unknown as HTMLAudioElement,audioTiming(1));
 t.mock.timers.tick(999);assert.equal(m.plays,0);t.mock.timers.tick(1);assert.equal(m.plays,1);cancel();assert.equal(m.paused,true);
 const n=new Media(),stop=playTimedMedia(n as unknown as HTMLAudioElement,audioTiming(1));stop();t.mock.timers.tick(2000);assert.equal(n.plays,0);
});
test('negative playback offset waits for metadata and a cancelled load cannot start later',()=>{
 const m=new Media();m.readyState=0;const stop=playTimedMedia(m as unknown as HTMLAudioElement,audioTiming(-1));assert.equal(m.plays,0);m.dispatchEvent(new Event('loadedmetadata'));assert.equal(m.plays,1);assert.equal(m.currentTime,1);stop();
 const n=new Media();n.readyState=0;const cancel=playTimedMedia(n as unknown as HTMLAudioElement,audioTiming(-1));cancel();n.dispatchEvent(new Event('loadedmetadata'));assert.equal(n.plays,0);
});

test('full Flowmeter cue fires once, defers while paused/hidden, and rearms after spending',()=>{
 const cue=createFlowFullCue();assert.equal(cue.step(false,true),false);
 assert.equal(cue.step(true,false),false);assert.equal(cue.step(true,true),true);
 for(let i=0;i<120;i++)assert.equal(cue.step(true,true),false);
 assert.equal(cue.step(true,false),false);assert.equal(cue.step(true,true),false);
 assert.equal(cue.step(false,false),false);assert.equal(cue.step(true,false),false);assert.equal(cue.step(true,true),true);
 cue.reset();assert.equal(cue.step(true,true),true);
});

test('Flowmeter drains once per spend on the HUD clock, pauses and cancels on reset',()=>{
 for(const hz of [30,60,120]){
  const d=createFlowDrainTiming();d.start();let cues=0;
  for(let n=0;n<hz*.5;n++)cues+=Number(d.update(1/hz));
  const progress=d.progress;assert.ok(progress>.4&&progress<.5);assert.equal(d.active,true);
  for(let n=0;n<120;n++)assert.equal(d.update(0),false);assert.equal(d.progress,progress);
  for(let n=0;n<hz*FLOW_DRAIN_TIME;n++)cues+=Number(d.update(1/hz));
  assert.equal(cues,1);assert.equal(d.active,false);assert.equal(d.progress,1);
  d.start();d.reset();assert.equal(d.update(1),false);assert.equal(d.active,false);
  d.start();assert.equal(d.update(1/hz,true),true);assert.equal(d.active,false);assert.equal(d.progress,1);
 }
});
