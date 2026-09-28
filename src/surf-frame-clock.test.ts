import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameClock} from './surf-frame-clock';
import {createSurfClock,SURF_STEP} from './surf-motion';
import {defaults,peelPosition,waveLifecycle} from './wave';

test('render-to-simulation clock preserves real-time wave travel at 4–144 fps',()=>{
 for(const hz of [4,5,10,20,30,60,144]) for(const rate of [1,.25]) {
  const frame=createFrameClock(),physics=createSurfClock();let time=0;
  frame.sample(0);
  for(let i=1;i<=hz*4;i++)physics.advance(frame.sample(i*1000/hz)*rate,()=>time+=SURF_STEP);
  assert.ok(Math.abs(time-4*rate)<1e-8,`${hz} fps, ${rate} playback: ${time}s`);
  const start=waveLifecycle(26,defaults),end=waveLifecycle(26+time,defaults);
  assert.ok(Math.abs(end.z-start.z-4*rate*defaults.waveSpeed/3.6)<1e-8);
  assert.ok(Math.abs(peelPosition(end.peelTime,defaults)-peelPosition(start.peelTime,defaults)-4*rate*defaults.speed)<1e-8);
 }
});
test('pause, hidden-tab resume and long stalls cannot fast-forward a ride',()=>{
 const c=createFrameClock();assert.equal(c.sample(0),0);assert.equal(c.sample(100),.1);
 assert.equal(c.sample(200,false),0);assert.equal(c.sample(30200,true),0);
 assert.equal(c.sample(30300),.1);assert.equal(c.sample(90300),.25);
 c.reset();assert.equal(c.sample(190300),0);assert.equal(c.sample(190400),.1);
 assert.equal(c.sample(NaN),0);
});

test('explicit pause edges discard time even when pause and resume occur between rendered frames',()=>{
 const c=createFrameClock();c.sample(0);c.reset();c.reset();
 assert.equal(c.sample(250),0);assert.equal(c.sample(300),.05);
});
