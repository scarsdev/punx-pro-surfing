import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfLineDemo,startV4Ride} from './surf-line-demo';
import {stepDynamicRide} from './surf-dynamics';
import {ridingDefaults as s} from './wave';
import {railDriveResponse} from './surf-hydrodynamics';

test('full-line demonstrations hold the bottom arc, finish the power carve on the face and leave with carry',()=>{
 const time=40/(s.waveSpeed/3.6)+29/s.speed;
 for(const hz of [60,120])for(const kind of ['power','grab','extended'] as const){
  const m=startV4Ride(time,s),demo=createSurfLineDemo(kind),starts=new Map<number,number>();
  let min=Infinity,flatPowerTime=0,grabTime=0;
  for(let frame=0;frame<hz*12&&!demo.finished;frame++){
   const a=demo.update(m,1/hz);if(!starts.has(demo.phase))starts.set(demo.phase,m.age);
   if(kind!=='grab')assert.equal(a.grab,0,'normal KS-style line never presses Circle');
   if(a.grab)grabTime+=1/hz;
   stepDynamicRide(m,a.rail,1/hz,time+m.age,s,a.crouch,a.foreAft,a.power,a.grab,0,undefined,{stall:0,armDrag:0});
   min=Math.min(min,m.speed);if(m.u<1/7&&m.power>.2)flatPowerTime+=1/hz;
   assert.equal(m.reason,'');
  }
  assert.ok(demo.finished);assert.equal(starts.size,6);
  const bottomDuration=starts.get(2)!-starts.get(1)!;
  // Preserved apron momentum completes the long line sooner; it still holds
  // over two seconds versus the normal line's roughly 1.5 seconds.
  assert.ok(kind==='power'?bottomDuration>1.4&&bottomDuration<2:bottomDuration>2,'reference rhythm and extended hold need distinct durations');
  assert.ok(starts.get(4)!>starts.get(3)!,'face carve must complete before the next bottom turn');
  assert.ok(flatPowerTime<.05,'power loading must end with the curved face');
  assert.ok(min>9,'connected line must retain planing speed');
  assert.ok(Math.abs(m.heading)<.35,'rebound must finish down the line');
  if(kind==='grab')assert.ok(grabTime>1.7);
 }
});
test('held power keeps a progressive analog arc instead of bypassing the stick curve',()=>{
 // Stronger initial bite still leaves analog room for a fully committed rail.
 assert.ok(railDriveResponse(.2,1)<.85);
 assert.ok(railDriveResponse(.2,1)>railDriveResponse(.2,0));
 assert.ok(railDriveResponse(.6,1)>railDriveResponse(.2,1));
 assert.equal(railDriveResponse(.665,1),1);
});
