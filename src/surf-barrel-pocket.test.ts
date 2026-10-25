import {test} from 'node:test';
import {Vector3} from 'three';
import {nearestWater} from './surf-water-contact';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPeelTime} from './break-profile';
import {ridingDefaults,sampleTravellingWave} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {paddleLocalWaveState,startPaddleEntry,stepPaddleEntry,takeoffFaceShare} from './surf-takeoff';
import {entryZone} from './surf-entry-zones';
import {createSurfScoring} from './surf-scoring';
import {TUBE_LINE_MIN} from './surf-barrel-line';

function paddleIn(height=6,seed=1,hz=120,flow=false){
 const s={...ridingDefaults,height,profile:createBreakProfile('skeleton-bay',seed,undefined,0)};
 const zone=entryZone(s.profile,'peak'),origin=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,zone.x-16,s.speed);
 const m=startDynamicRide(origin,s),start=startPaddleEntry(m,origin,s,zone),dt=1/hz;
 const score=createSurfScoring(()=>undefined,()=>flow);
 const tick=(stall=0,drive=0,rail=0)=>{
  const time=start+m.age;
  // (Popped up the face for the drop; at the first chance it would be an early, pumping takeoff: surf-takeoff.test.ts.)
  if(m.takeoff?.phase!=='riding'){const e=m.takeoff!,local=paddleLocalWaveState(m.x,e.worldZ!,time,s);stepPaddleEntry(m,dt,time,s,{effort:1,crossShore:.45,rail:0,pop:local.catchable&&takeoffFaceShare(e.worldZ!,local)<.5});}
  else{
   stepDynamicRide(m,rail,dt,time,s,0,flow?0:stall-drive,0,0,0,{held:false},{stall,drive,armDrag:0},false,undefined,flow?{turn:0,pumpAcceleration:0,tuck:0}:undefined);
   score.step(m,dt,1,{stalled:m.barrel.stall>.1});
  }
 };
 while(m.age<10&&m.takeoff?.phase!=='riding'&&!m.reason)tick();
 assert.equal(m.reason,'');assert.equal(m.takeoff?.phase,'riding','real paddle and pop completed');
 return {s,m,dt,start,score,tick};
}
function stallIntoTube(f:ReturnType<typeof paddleIn>,delay=.5){
 const standing=f.m.age;
 while(f.m.age<standing+delay&&!f.m.reason)f.tick();
 while(f.m.age<standing+18&&!f.m.barrel.inside&&!f.m.reason)f.tick(1);
 assert.equal(f.m.reason,'');assert.ok(f.m.barrel.inside,`stall after ${delay}s must reach cover, u=${f.m.u}`);
 assert.ok(f.m.rearLoad>.7,'rear foot loads the tail');
}
function coastCovered(f:ReturnType<typeof paddleIn>,seconds:number){
 const started=f.m.age,entryU=f.m.u;
 let minMargin=Infinity,minClearance=Infinity;
 while(f.m.age<started+seconds&&!f.m.reason){
  f.tick();
  assert.ok(f.m.barrel.inside,'neutral must sustain uninterrupted cover');
  const t=f.start+f.m.age,board=sampleTravellingWave(f.m.x,f.m.u,t,f.s),lip=sampleTravellingWave(f.m.x,3/7,t,f.s);
  minMargin=Math.min(minMargin,lip[2]-board[2]);minClearance=Math.min(minClearance,f.m.barrel.clearance);
  assert.ok(board[2]<lip[2],'board stays inside the actual landing lip');
  const floor=sampleTravellingWave(f.m.x,1/7,t,f.s),crown=sampleTravellingWave(f.m.x,2/7,t,f.s);
  const fraction=(board[1]-floor[1])/Math.max(1,crown[1]-floor[1]);
  assert.ok(fraction<=.18,`neutral trim belongs on the lower curve, not ${(fraction*100).toFixed(1)}% up the wall`);
  const bodyHeight=1.35-.5*f.m.compression;
  for(const [height,radius] of [[bodyHeight,.16],[bodyHeight*.62,.20]]){
   const body=new Vector3(board[0],board[1]+height,board[2]+.12);
   assert.ok(nearestWater(body,t,f.s,1/7,2/7).distance-radius>.20,'head and torso retain space from the rising wall');
  }
  assert.ok(Math.abs(f.m.u-entryU)<.006,'neutral holds the face line');
 }
 assert.equal(f.m.reason,'');assert.ok(f.m.age>=started+seconds);assert.ok(minClearance>=0,'head and chest clear the rendered roof');
 return minMargin;
}

test('real paddle → takeoff → delayed stall → neutral holds Skeleton Bay for 8 s across heights, seeds and control plans',()=>{
 for(const height of [3,4,6])for(const seed of [1,3,7])for(const flow of [false,true]){
  const f=paddleIn(height,seed,120,flow);stallIntoTube(f);assert.ok(coastCovered(f,8)>.25);
  assert.equal(f.m.barrel.completed,0);assert.equal(f.m.barrel.score,0,'tube points remain provisional until exit');
 }
});
test('stall timing is forgiving after a genuine pop-up at 30, 60 and 120 Hz',()=>{
 for(const hz of [30,60,120])for(const delay of [0,1,2]){
  const f=paddleIn(6,1,hz);stallIntoTube(f,delay);coastCovered(f,8);
 }
});
test('Down chooses a deeper line, release sustains it, and Up exits and banks the real tube',()=>{
 const f=paddleIn();stallIntoTube(f);coastCovered(f,3);
 const shallow=f.m.barrel.distance;
 for(let n=0;n<60;n++)f.tick(1);
 assert.ok(f.m.barrel.distance>shallow+1,'stall moves deeper');
 coastCovered(f,3);
 assert.ok(f.m.barrel.distance>shallow+1,'neutral does not drag the rider back to a fixed safe depth');
 const held=f.m.barrel.distance;
 for(let n=0;n<120;n++)f.tick();
 assert.ok(Math.abs(f.m.barrel.distance-held)<.35,'settled natural line follows the moving tube');
 for(let n=0;n<12*120&&!f.m.barrel.completed&&!f.m.reason;n++)f.tick(0,1);
 assert.equal(f.m.reason,'');assert.equal(f.m.barrel.completed,1);assert.ok(f.m.barrel.lastExit!.points>0);
 const distance=f.m.barrel.distance;for(let n=0;n<60;n++)f.tick();
 assert.ok(f.m.barrel.distance<distance,'no recapture after the exit');
 f.score.finishRide();assert.ok(f.score.byKind.barrel>0);
});
test('holding Down still wipes out and cannot bank the tube; either rail steers the held line',()=>{
 const held=paddleIn();stallIntoTube(held);
 for(let n=0;n<15*120&&!held.m.reason;n++)held.tick(1);
 assert.match(held.m.reason,/lip|foamball/);held.score.finishRide();assert.equal(held.score.byKind.barrel,0);
 // In the tube the rail raises or lowers the line (surf-barrel-line.ts TUBE_LINE_RATE) rather than letting go.
 for(const rail of [-1,1]){
  const f=paddleIn();stallIntoTube(f);coastCovered(f,2);const u=f.m.u,line=f.m.barrelLine.u!;
  for(let n=0;n<60&&!f.m.reason;n++)f.tick(0,0,rail);
  assert.equal(f.m.reason,'');assert.ok(f.m.barrelLine.strength>.9);
  // (Skeleton's trim line sits low already: down takes it to the floor of the band.)
  const target=rail<0?Math.max(TUBE_LINE_MIN,line-.01):line+.01;
  assert.ok((f.m.barrelLine.u!-target)*rail>=-1e-9&&(f.m.u-u)*rail>.002,`rail ${rail}: line ${line} -> ${f.m.barrelLine.u}, u ${u} -> ${f.m.u}`);
 }
});

test('manual boost retains forward drive inside a neutral-trimmed barrel',()=>{
 const coast=paddleIn(),boost=paddleIn();
 for(const f of [coast,boost]){stallIntoTube(f);coastCovered(f,2);}
 const before=boost.m.speed;
 for(let n=0;n<90;n++){
  coast.tick();
  stepDynamicRide(boost.m,0,boost.dt,boost.start+boost.m.age,boost.s,0,0,0,0,1,{held:false},{stall:0,drive:0,armDrag:0});
 }
 assert.equal(boost.m.reason,'');assert.ok(boost.m.speed>before+.5);assert.ok(boost.m.speed>coast.m.speed+.5);
 assert.ok(boost.m.barrel.distance<coast.m.barrel.distance,'boost still projects toward the exit');
});
