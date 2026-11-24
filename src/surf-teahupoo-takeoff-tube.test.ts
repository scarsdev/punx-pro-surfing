import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPeelTime} from './break-profile';
import {ridingDefaults} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {startPaddleEntry,stepPaddleEntry,entryPeelLead,takeoffSpotShift} from './surf-takeoff';
import {entryZone} from './surf-entry-zones';
import {BLOWOUT} from './surf-blowout';

/** The drop's line is the rider's (surf-takeoff POPUP_TURN_RATE): popping, he steers the nose round to this, Teahupoʻo's
 * straight down under the throw and Desert Point's a little less (the lines the pop-up used to force on everyone). */
const DROP_LINE={teahupoo:-1.25,'desert-point':-.78} as const;
const dropRail=(m:{heading:number;takeoff?:{phase:string}},line:number)=>m.takeoff?.phase==='popup'?Math.max(-1,Math.min(1,(line-m.heading)*4)):0;
/** Real paddle → pop-up → ride at a heavy tube break, then a riding policy. */
function ride(id:'teahupoo'|'desert-point',seed:number,policy:'neutral'|'race'|'tube',blowouts=true){
 const s={...ridingDefaults,height:4,profile:createBreakProfile(id,seed,undefined,0)};
 const peak=entryZone(s.profile,'peak'),zone={...peak,x:peak.x+takeoffSpotShift(s)},origin=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,zone.x-entryPeelLead(s),s.speed);
 const m=startDynamicRide(origin,s),start=startPaddleEntry(m,origin,s,zone),dt=1/120;
 if(!blowouts)m.blowout.cooldown=Infinity;
 while(m.age<12&&m.takeoff?.phase!=='riding'&&!m.reason)stepPaddleEntry(m,dt,start+m.age,s,{effort:1,crossShore:.45,rail:dropRail(m,DROP_LINE[id]),pop:true});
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
  // (No random blowout: one spits a hands-off rider out onto the shoulder instead, tested below.)
  const r=ride(id,seed,'neutral',false);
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
test('a blowout spits a covered rider forward out of the tube, level on their line: only a hard stall holds them deep',()=>{
 const s={...ridingDefaults,height:4,profile:createBreakProfile('teahupoo',1,undefined,0)};
 const run=(policy:'calm'|'coast'|'half'|'hard')=>{
  const peak=entryZone(s.profile,'peak'),zone={...peak,x:peak.x+takeoffSpotShift(s)};
  const origin=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,zone.x-entryPeelLead(s),s.speed);
  const m=startDynamicRide(origin,s),start=startPaddleEntry(m,origin,s,zone),dt=1/120;
  const step=(stall:number,drive:number)=>stepDynamicRide(m,0,dt,start+m.age,s,0,stall-drive,0,0,0,{held:false},{stall,drive,armDrag:0});
  while(m.age<12&&m.takeoff?.phase!=='riding')stepPaddleEntry(m,dt,start+m.age,s,{effort:1,crossShore:.45,rail:dropRail(m,DROP_LINE.teahupoo),pop:true});
  while(!m.barrel.inside&&!m.reason)step(0,0);
  // Staying half deep for the score, feathering the stall and drive.
  m.blowout.cooldown=99;
  for(let i=0;i<120*1.5&&!m.reason;i++){const e=.5-m.barrel.depth;step(Math.max(0,Math.min(1,e*4)),Math.max(0,Math.min(1,-e*4)));}
  if(policy!=='calm')Object.assign(m.blowout,{active:true,age:0,strength:1,cooldown:0});
  const u0=m.u,d0=m.barrel.distance,stall=policy==='hard'?1:policy==='half'?.5:0;let top=u0,shallowest=d0,out=false;
  for(let i=0;i<120*BLOWOUT.duration&&!m.reason;i++){step(stall,0);top=Math.max(top,m.u);shallowest=Math.min(shallowest,m.barrel.distance);out||=!m.barrel.inside;}
  return {rise:top-u0,lost:d0-shallowest,out,reason:m.reason};
 };
 const calm=run('calm'),coast=run('coast'),half=run('half'),hard=run('hard');
 for(const r of [coast,half,hard])assert.ok(r.rise<.01,`level on the line, not up into the roof: rose ${r.rise.toFixed(3)}`);
 assert.ok(!calm.out,'without a blowout the coasting rider stays in');
 assert.ok(coast.out&&coast.reason==='',`no stall (below WARM): spat out onto the shoulder, still riding ('${coast.reason}')`);
 assert.ok(half.lost>3,`a half stall loses ground: ${half.lost.toFixed(1)} m`);
 assert.ok(!hard.out&&hard.reason===''&&hard.lost<1,`a hard stall holds them deep: lost ${hard.lost.toFixed(1)} m`);
});
