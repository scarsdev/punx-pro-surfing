import test from 'node:test';
import assert from 'node:assert/strict';
import {startV4Ride,createSurfLineDemo} from './surf-line-demo';
import {stepDynamicRide,waveDrive} from './surf-dynamics';
import {ridingDefaults as s,peelPosition,waveLifecycle} from './wave';

test('projected bottom turns retain entry momentum while the pocket stays connected',{todo:'KI-3 slower 5 m/s peel leaves the pocket behind. See KNOWN_ISSUES.md'},()=>{
 const time=40/(s.waveSpeed/3.6)+29/s.speed;
 for(const hz of [60,120])for(const kind of ['power','extended'] as const){
  const m=startV4Ride(time,s),demo=createSurfLineDemo(kind);
  let entry=0,min=Infinity,maxPocket=0,lowerTime=0;
  for(let i=0;i<hz*12&&!demo.finished;i++){
   const a=demo.update(m,1/hz);
   if(demo.phase===1){
    entry ||= m.speed;min=Math.min(min,m.speed);
    if(m.u<.115)lowerTime+=1/hz;
   }
   maxPocket=Math.max(maxPocket,m.x-peelPosition(waveLifecycle(time+m.age,s).peelTime,s));
   stepDynamicRide(m,a.rail,1/hz,time+m.age,s,a.crouch,a.foreAft,a.power,a.grab,0,undefined,{stall:0,armDrag:0});
   assert.equal(m.reason,'');
  }
  assert.ok(demo.finished,'whole line must complete');
  assert.ok(lowerTime>.5,'exercise the lower apron where propulsion previously disappeared');
  assert.ok(min/entry>.94,'bottom turn cannot lose more than 6% of its entry speed');
  assert.ok(maxPocket<24,'the moving breaking section must stay with the projected line');
 }
});

test('lower-apron drive remains bounded, aligned and unavailable to stationary or backward boards',()=>{
 for(const u of [.025,.06,.10,.14]){
  assert.equal(waveDrive(0,0,0,0,u),0);
  assert.equal(waveDrive(-8,0,0,0,u),0);
  assert.equal(waveDrive(16,0,0,0,u),0);
  assert.ok(waveDrive(8,8,0,0,u)<=waveDrive(8,0,0,0,u));
 }
 assert.ok(waveDrive(12,0,0,0,.085)>2,'a planing surfer must keep driving through the projected arc');
});
