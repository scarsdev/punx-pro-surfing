import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPosition,breakPeelTime} from './break-profile';
import {ridingDefaults,peelPosition,waveLifecycle,type WaveSettings} from './wave';
import {startV4Ride} from './surf-line-demo';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {barrelEntryTime,TUBE_LINE_MIN,TUBE_LINE_MAX} from './surf-barrel-line';
function fixture(id:'teahupoo'|'desert-point'|'jbay'='teahupoo',seed=2,start=0){
 const s={...ridingDefaults,profile:createBreakProfile(id,seed,undefined,start)};
 const origin=40/(s.waveSpeed/3.6)+29/s.speed,m=startV4Ride(origin,s),time=barrelEntryTime(origin,s);
 return {s,m,time};
}
function advance(f:ReturnType<typeof fixture>,seconds:number,rail=0,stall=0,drive=0,hz=120,power=0){
 for(let n=0;n<Math.round(seconds*hz)&&!f.m.reason;n++){
  stepDynamicRide(f.m,rail,1/hz,f.time,f.s,0,0,power,0,0,undefined,{stall,drive,armDrag:0});f.time+=1/hz;
 }
}
function enterTube(f:ReturnType<typeof fixture>){
 for(let n=0;n<12*120&&!f.m.barrel.inside&&!f.m.reason;n++)advance(f,1/120);
 assert.equal(f.m.reason,'');assert.ok(f.m.barrel.inside,'the slower lip must still reach the chosen line');
 advance(f,1);
}
test('approach settles a safe line before cover across both reefs and seeds',()=>{
 for(const id of ['teahupoo','desert-point'] as const)for(const seed of [1,2,7]){
  const f=fixture(id,seed);assert.ok(Math.abs(f.m.x-breakPosition(f.s.profile,0))<1e-8);
  assert.ok(Math.abs(peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s)-f.m.x+4)<1e-6);
  advance(f,1);assert.ok(f.m.u>.18&&f.m.u<.20);assert.equal(f.m.barrel.inside,false);
  enterTube(f);assert.equal(f.m.reason,'');assert.ok(f.m.barrel.clearance>0);
 }
});
function committed(policy:'neutral'|'drive'|'pump'|'stall'|'precision',hz=120){
 const s={...ridingDefaults,profile:createBreakProfile('teahupoo',2,120,0)},x=breakPosition(s.profile,.3);
 const start=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x+(policy==='precision'?14:12),s.speed),m=startDynamicRide(start,s);
 Object.assign(m,{x,u:.189,heading:0,course:0,velocityAlong:4,velocityAcross:0});
 if(policy==='precision')m.barrel.skillLevel=1;
 let lowestU=m.u;
 for(let n=0;n<20*hz&&!m.reason&&!m.barrel.completed;n++){
  const age=n/hz,tuck=(policy==='pump'||policy==='precision')&&age%1<.45;
  const stall=policy==='stall'?1:policy==='precision'&&age<2?.3:0;
  const drive=policy==='neutral'||policy==='stall'?0:policy==='precision'&&age<2?.45:1;
  stepDynamicRide(m,0,1/hz,start+age,s,tuck?1:0,0,0,0,0,{held:tuck},{stall,drive,armDrag:0});
  lowestU=Math.min(lowestU,m.u);
 }
 // (The lowest it slid: a passive board that has lost the tube can outrun the curl into Teahupoʻo's open pass by the
 // end of the 20 s and ride back up its face there.)
 return Object.assign(m,{lowestU});
}
test('neutral loses cover and held stall wipes out while active drive and pumps make the same section',()=>{
 const passive=committed('neutral');
 assert.equal(passive.barrel.completed,0);assert.equal(passive.barrel.score,0);assert.equal(passive.barrel.lastExit,null);
 assert.equal(passive.barrel.inside,false);assert.ok(passive.lowestU<=1/7,'unpowered board loses planing and slides below the cover');
 const stalled=committed('stall');assert.match(stalled.reason,/lip|foamball/);assert.equal(stalled.barrel.completed,0);assert.equal(stalled.barrel.score,0);assert.equal(stalled.barrel.lastExit,null);
 const drive=committed('drive'),pump=committed('pump');
 for(const m of [drive,pump]){assert.equal(m.reason,'');assert.equal(m.barrel.completed,1);assert.ok(m.barrel.lastExit);assert.ok(m.u>.18&&m.u<.20);}
 assert.ok(pump.barrel.pumpCycles>=2);assert.ok(pump.barrel.time<drive.barrel.time-.08,'real compression cycles help punch through sooner');
});
test('precision stall makes a deep, higher scoring tube and the advanced skill remains physically earnable',()=>{
 const ordinary=committed('drive'),deep=committed('precision');assert.equal(deep.reason,'');
 const exit=deep.barrel.lastExit!;assert.ok(exit);assert.ok(exit.time>=5);assert.ok(exit.depth>=.65);assert.ok(exit.stallTime>=.6);assert.ok(exit.pumpCycles>0);assert.ok(exit.points>ordinary.barrel.lastExit!.points);
});
test('active tube line remains controllable while compression is held at 30, 60 and 120 Hz',()=>{
 const runs=[30,60,120].map(hz=>committed('pump',hz));for(const m of runs){assert.equal(m.reason,'');assert.equal(m.barrel.completed,1);assert.ok(m.barrel.pumpCycles>=2);assert.ok(Math.abs(m.barrel.time-runs[2].barrel.time)<.15);}
});
test('full rail and power immediately release line holding; released rail captures the new line',()=>{
 for(const rail of [-1,1]){const f=fixture();advance(f,3);const old=f.m.u;advance(f,.25,rail);
  assert.equal(f.m.barrelLine.strength,0);assert.ok(Math.abs(f.m.u-old)>.0001);assert.ok(Math.abs(f.m.yawRate)>.05);
 }
 const f=fixture();advance(f,3);advance(f,1/120,0,0,0,120,1);assert.equal(f.m.barrelLine.strength,0);
 f.m.u=.202;f.m.heading=f.m.course=0;f.m.velocityAcross=0;advance(f,.4);assert.equal(f.m.barrelLine.u,.202);assert.ok(Math.abs(f.m.u-.202)<.002);
});
test('Down applies a tail brake and Up projects faster over an equivalent covered interval',()=>{
 const runs=[fixture(),fixture(),fixture()];for(const f of runs)enterTube(f);
 advance(runs[0],.8);advance(runs[1],.8,0,1);advance(runs[2],.8,0,0,1);
 assert.ok(runs[1].m.speed<runs[0].m.speed);assert.ok(runs[2].m.speed>runs[0].m.speed+.3);
 for(const f of runs){assert.ok(f.m.barrel.inside);assert.ok(f.m.u>1/7&&f.m.u<2/7);assert.ok(f.m.barrel.clearance>=-.01,'comparison remains within clear barrel cover');}
});
test('line holding cannot recapture an intentional clean barrel exit',()=>{
 const f=fixture();enterTube(f);advance(f,4,0,0,1);assert.ok(f.m.barrel.completed>0);assert.equal(f.m.barrel.inside,false);
 const distance=f.m.barrel.distance;advance(f,.5);assert.ok(f.m.barrel.distance<distance,'neutral should not brake the rider back inside after an exit');
});
test('offshore, other breaks, flat apron, backward riding and airborne states get no assistance',()=>{
 const other=fixture('jbay');advance(other,1);assert.equal(other.m.barrelLine.strength,0);
 const plain:WaveSettings={...ridingDefaults};assert.equal(barrelEntryTime(25,plain),25);
 for(const mode of ['flat','backward','air','offshore']){const f=fixture();advance(f,2);
  if(mode==='flat')f.m.u=.12;if(mode==='backward')f.m.heading=2;
  if(mode==='air')f.m.aerial.phase='flight';if(mode==='offshore')f.time=0;
  advance(f,1/120);assert.equal(f.m.barrelLine.strength,0,mode);
 }
});
test('30, 60 and 120 Hz preserve entry timing and the same line',()=>{
 const runs=[30,60,120].map(hz=>{const f=fixture();advance(f,4,0,0,0,hz);return f.m;});
 for(const m of runs){assert.equal(m.reason,'');assert.ok(Math.abs(m.u-runs[2].u)<.002);assert.ok(Math.abs(m.barrel.distance-runs[2].barrel.distance)<.4);}
});
test('in the tube the rail moves the held line up or down the face instead of dropping the rider onto the lip',()=>{
 // Snapper's tube runs at the peel's ~4 m/s: too slow for the rail to climb, so releasing the line let
 // gravity take every steering rider down the face onto the landing lip. Pigdog (hand drag) and frontside.
 const s={...ridingDefaults,height:4,profile:createBreakProfile('snapper',1)},x=breakPosition(s.profile,.15);
 const start=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x+5,s.speed);
 const ride=(rail:number,pigdog:boolean,drive=0,hz=60,seconds=2.5)=>{
  const m=startDynamicRide(start,s);Object.assign(m,{x,u:.195,heading:0,course:0,velocityAlong:4.3,velocityAcross:0,pigdog});
  for(let n=0;n<seconds*hz&&!m.reason&&!m.barrel.completed;n++)stepDynamicRide(m,rail,1/hz,start+n/hz,s,0,0,0,pigdog?1:0,0,undefined,{stall:0,drive,armDrag:0,handContact:1});
  return m;
 };
 const held=ride(0,true),down=ride(-1,true),up=ride(1,true);
 for(const m of [held,down,up]){assert.equal(m.reason,'');assert.ok(m.barrel.inside);}
 assert.ok(Math.abs(held.u-.195)<.002,'hands off holds the line');
 assert.ok(down.u<.175&&down.u>=TUBE_LINE_MIN-.002,`rail down lowers it: ${down.u}`);
 assert.ok(up.u>.23&&up.u<=TUBE_LINE_MAX+.002,`rail up raises it: ${up.u}`);
 for(const hz of [30,120])assert.ok(Math.abs(ride(-1,true,0,hz).u-down.u)<.004,`${hz} Hz`);
 // Steering with drive carries the rider out of the tube, either stance.
 for(const pigdog of [true,false])for(const rail of [-1,1]){const m=ride(rail,pigdog,1,60,4);assert.equal(m.reason,'');assert.equal(m.barrel.completed,1,`${pigdog} ${rail}`);}
});
