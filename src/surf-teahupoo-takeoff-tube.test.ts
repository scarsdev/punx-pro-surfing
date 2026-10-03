import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPeelTime} from './break-profile';
import {ridingDefaults} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {startPaddleEntry,stepPaddleEntry,entryPeelLead,takeoffSpotShift} from './surf-takeoff';
import {entryZone} from './surf-entry-zones';

/** Real paddle → pop-up → ride at a heavy tube break, then a riding policy. */
function ride(id:'teahupoo'|'desert-point',seed:number,policy:'neutral'|'race'|'tube'){
 const s={...ridingDefaults,height:4,profile:createBreakProfile(id,seed,undefined,0)};
 const peak=entryZone(s.profile,'peak'),zone={...peak,x:peak.x+takeoffSpotShift(s)},origin=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,zone.x-entryPeelLead(s),s.speed);
 const m=startDynamicRide(origin,s),start=startPaddleEntry(m,origin,s,zone),dt=1/120;
 while(m.age<12&&m.takeoff?.phase!=='riding'&&!m.reason)stepPaddleEntry(m,dt,start+m.age,s,{effort:1,crossShore:.45,rail:0,pop:true});
 assert.equal(m.takeoff?.phase,'riding');
 const t0=m.age;let covered=-1,minU=1,maxU=0,coverHeading=NaN,coverU=NaN;
 while(m.age<t0+16&&!m.reason){
  const t=m.age-t0,drive=policy==='race'||policy==='tube'&&covered>=0&&t>covered+1.2?1:0;
  stepDynamicRide(m,0,dt,start+m.age,s,0,-drive,0,0,0,{held:false},{stall:0,drive,armDrag:0});
  if(m.barrel.inside&&covered<0){covered=t;coverHeading=m.heading;coverU=m.u;}
  if(t>(id==='teahupoo'?2.5:3)&&covered<0){minU=Math.min(minU,m.u);maxU=Math.max(maxU,m.u);}
 }
 return {m,covered,minU,maxU,coverHeading,coverU};
}
test('heavy tube breaks: hands off after the drop, the lip covers you on a parallel line and the foamball takes you',()=>{
 for(const id of ['teahupoo','desert-point'] as const)for(const seed of [1,3,7]){
  const r=ride(id,seed,'neutral');
  // Teahupoo is taken off inside the throw: the tube closes over the rider moments after they stand.
  assert.ok(r.covered>0&&r.covered<(id==='teahupoo'?4:10),`${id} ${seed}: covered ${r.covered}s after standing`);
  if(id==='teahupoo'){
   // Covered while still carving off the bottom: the board is coming round
   // parallel to the tube and low on the face, not diving down a diagonal.
   assert.ok(Math.abs(r.coverHeading)<.7&&r.coverU>1/7&&r.coverU<.21,`at cover: heading ${r.coverHeading.toFixed(2)}, u ${r.coverU.toFixed(3)}`);
  }else assert.ok(r.maxU-r.minU<.01&&r.minU>1/7,'the waiting line is parallel to the tube, not a diagonal off the face');
  assert.match(r.m.reason,/foamball|lip/);assert.equal(r.m.barrel.completed,0);
 }
});
test('heavy tube breaks: drive once covered makes the barrel; racing from the drop escapes the lip',()=>{
 for(const seed of [1,3,7]){
  const tube=ride('teahupoo',seed,'tube');assert.equal(tube.m.reason,'');assert.equal(tube.m.barrel.completed,1);
  const race=ride('teahupoo',seed,'race');assert.equal(race.m.reason,'');assert.ok(race.covered<0,'racing the shoulder outruns the tube');
 }
});
test('a blowout shoves a covered rider up the face toward the lip',()=>{
 const r=ride('teahupoo',1,'neutral');void r;
 const s={...ridingDefaults,height:4,profile:createBreakProfile('teahupoo',1,undefined,0)};
 const run=(blow:boolean)=>{
  const peak=entryZone(s.profile,'peak'),zone={...peak,x:peak.x+takeoffSpotShift(s)};
  const origin=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,zone.x-entryPeelLead(s),s.speed);
  const m=startDynamicRide(origin,s),start=startPaddleEntry(m,origin,s,zone),dt=1/120;
  while(m.age<12&&m.takeoff?.phase!=='riding')stepPaddleEntry(m,dt,start+m.age,s,{effort:1,crossShore:.45,rail:0,pop:true});
  while(!m.barrel.inside&&!m.reason)stepDynamicRide(m,0,dt,start+m.age,s,0,0,0,0,0,{held:false},{stall:0,drive:0,armDrag:0});
  m.blowout.cooldown=99;if(blow)Object.assign(m.blowout,{active:true,age:0,strength:1,cooldown:0});
  const u0=m.u;let top=u0,forward=0;const x0=m.x;
  for(let i=0;i<120*1.2&&!m.reason;i++){stepDynamicRide(m,0,dt,start+m.age,s,0,0,0,0,0,{held:false},{stall:0,drive:0,armDrag:0});top=Math.max(top,m.u);}
  forward=m.x-x0;return {rise:top-u0,forward};
 };
 const calm=run(false),blast=run(true);
 assert.ok(blast.rise>calm.rise+.005,`pushed up toward the lip: ${blast.rise.toFixed(3)} vs ${calm.rise.toFixed(3)}`);
 assert.ok(blast.forward>calm.forward+1,'and spat forward');
});
