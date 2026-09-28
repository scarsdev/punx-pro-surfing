import test from 'node:test';import assert from 'node:assert/strict';
import {createV4ClipController} from './surf-v4-animation';
import {defaults,ridingDefaults,peelPosition,waveLifecycle} from './wave';
import {startDynamicRide,stepDynamicRide,dynamicDemoInput} from './surf-dynamics';

test('fast committed arcs load earlier; gentle turns still deepen and can hold indefinitely',()=>{
 const run=(yawRate:number,seconds:number)=>{const c=createV4ClipController();for(let i=0;i<seconds*120;i++)c.update({dt:1/120,age:i/120,lean:-.8,compression:.6,power:0,grab:0,u:.16,yawRate:-yawRate,stanceSign:1});return c.frame;};
 const gentle=run(.1,.6),fast=run(2,.6);
 assert.equal(fast.clipName,'BottomTurn');assert.ok(fast.clipTime>gentle.clipTime*2);
 assert.ok(fast.clipTime>=.9,'drive pose is reached while the fast arc is still happening');
 assert.ok(gentle.clipTime<.9,'a light arc can load and deepen gradually');
 const held=run(2,5),longer=run(2,12);assert.equal(held.status,'Holding');assert.equal(held.clipTime,longer.clipTime);
});
test('V4 pocket runs down the point while leaving room for linked turns',{todo:'KI-3 slower 5 m/s peel leaves the pocket behind. See KNOWN_ISSUES.md'},()=>{
 const run=(s:typeof defaults)=>{const time=40/(s.waveSpeed/3.6)+29/s.speed,m=startDynamicRide(time,s);let minSpeed=Infinity;
  for(let i=0;i<360;i++){const a=dynamicDemoInput(m);stepDynamicRide(m,a.rail,1/120,time+m.age,s,a.crouch,a.foreAft);minSpeed=Math.min(minSpeed,m.speed);}
  return {phase:m.phase,reason:m.reason,minSpeed,pocket:m.x-peelPosition(waveLifecycle(time+m.age,s).peelTime,s)};
 };
 const before=run(defaults),after=run(ridingDefaults);
 assert.equal(after.reason,'');assert.equal(after.phase,4);assert.ok(after.minSpeed>7);
 assert.ok(after.pocket<before.pocket*.55,'linked-turn rider no longer leaves the breaking pocket far behind');
 assert.ok(after.pocket>4,'wave must not close out over the matched turn sequence');
});

test('rail reversal reloads rather than using old-direction yaw to jump into a deep opposite pose',()=>{
 const c=createV4ClipController();let age=0;
 const step=(lean:number,yawRate:number)=>c.update({dt:1/120,age:age+=1/120,lean,compression:.6,power:0,grab:0,u:.16,yawRate,stanceSign:1});
 for(let i=0;i<120;i++)step(.8,2);
 assert.equal(c.frame.status,'Holding');
 for(let i=0;i<18;i++)step(-.8,2);
 assert.equal(c.frame.clipName,'BottomTurn');assert.ok(c.frame.clipTime<.25);
 assert.equal(c.frame.status,'Loading');
});
