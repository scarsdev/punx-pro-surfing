import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPeelTime,type BreakId} from './break-profile';
import {ridingDefaults,peelPosition,waveLifecycle,sampleTravellingWave,type WaveSettings} from './wave';
import {startV4Ride} from './surf-line-demo';
import {calmTakeoffMiss,createPaddleEntry,heavyTakeoffCue,HEAVY_TAKEOFF,takeoffFaceShare,beginPaddleEntry,startPaddleEntry,entryPeelLead,takeoffSpotShift,stepPaddleEntry,takeoffWindow,paddleLocalWaveState,paddleFacesBeach,TOO_EARLY_MESSAGE,EARLY_TAKEOFF_PUMPS,TAKEOFF_CREST_U,TAKEOFF_PLANT_SECONDS,PADDLE_APPROACH_DISTANCE,PADDLE_ENTRY_LEAD_TIME,PADDLE_INSIDE_TRAVEL,PADDLE_INSIDE_WARNING,PADDLE_START_HEADING,takeoffApexGap,takeoffBehindLip,TAKEOFF_LIP_LANDS,autoPopNow,paddleBoardContact,POPUP_STEER} from './surf-takeoff';
import {stepDynamicRide} from './surf-dynamics';
import {createV4ClipController} from './surf-v4-animation';
import {entryZone,type EntryZoneId} from './surf-entry-zones';
import {renderedSurfaceContact} from './surf-water-contact';
import {REEF_DRAIN_SPEED} from './reef-draw';
function fixture(id:BreakId='teahupoo',seed=2,zoneId?:EntryZoneId){const s={...ridingDefaults,profile:createBreakProfile(id,seed)},origin=40/(s.waveSpeed/3.6)+29/s.speed,zone=zoneId?entryZone(s.profile!,zoneId):undefined,start=origin+(zone?breakPeelTime(s.profile!,zone.x-16,s.speed):0),m=startV4Ride(start,s),time=start-PADDLE_ENTRY_LEAD_TIME;beginPaddleEntry(m,zone,waveLifecycle(time,s).travel+PADDLE_APPROACH_DISTANCE);return {s,m,time};}
function selectedFixture(zoneId:EntryZoneId='runner'){const f=fixture('snapper',1,zoneId);f.m.x=entryZone(f.s.profile!,zoneId).x;return f;}
function paddle(f:ReturnType<typeof fixture>,seconds:number,effort=1,pop=false,rail=0,hz=120,depth=0){for(let i=0;i<Math.round(seconds*hz)&&!f.m.reason;i++){stepPaddleEntry(f.m,1/hz,f.time,f.s,{effort,rail,pop,depth});f.time+=1/hz;}}
function mapped(f:ReturnType<typeof fixture>,seconds:number,direction:'in'|'out'|'hold'='in',pop=false,hz=120){const effort=direction==='in'?1:0,crossShore=direction==='in'?.45:direction==='out'?-.85:0;for(let i=0;i<Math.round(seconds*hz)&&!f.m.reason;i++){stepPaddleEntry(f.m,1/hz,f.time,f.s,{effort,crossShore,rail:0,pop});f.time+=1/hz;}}
// Place a powered rider on the rendered face at the requested along-break
// timing. Movement/approach from the actual drop-off is covered separately.
function catchWave(id:BreakId='teahupoo',gap=22,seed=2,hz=120,zoneId?:EntryZoneId){
 const f=fixture(id,seed,zoneId);f.time+=PADDLE_ENTRY_LEAD_TIME;
 f.m.x=peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s)+gap;
 const e=f.m.takeoff!;e.speed=5;e.worldZ=sampleTravellingWave(f.m.x,.25,f.time,f.s)[2];e.initialWorldZ=e.worldZ;
 stepPaddleEntry(f.m,1/hz,f.time,f.s,{effort:1,crossShore:0,rail:0,pop:true});f.time+=1/hz;
 paddle(f,2.1,1,false,0,hz);return f;
}
test('paddling builds speed; neutral never automatically stands up and eventually misses',()=>{const idle=fixture(),active=fixture();paddle(idle,2,0);paddle(active,2);assert.ok(active.m.speed>idle.m.speed+2);assert.equal(active.m.takeoff!.phase,'paddling');paddle(idle,15,0);assert.equal(idle.m.takeoff!.phase,'missed');assert.match(idle.m.reason,/Wave passed/);});
test('Atlas drop-off choice changes the actual start line and retains section metadata',()=>{const peak=fixture('jbay',2,'peak'),shoulder=fixture('jbay',2,'shoulder');assert.equal(peak.m.takeoff!.zoneId,'peak');assert.equal(shoulder.m.takeoff!.zoneId,'shoulder');assert.equal(peak.m.takeoff!.section,entryZone(peak.s.profile!,'peak').section);assert.equal(shoulder.m.takeoff!.section,entryZone(shoulder.s.profile!,'shoulder').section);assert.ok(Math.abs(peak.m.x-shoulder.m.x)>20,'drop-off zones are real along-break positions');assert.notEqual(peak.m.takeoff!.startU,shoulder.m.takeoff!.startU,'zones also expose a different offshore depth');});
test('inward paddling warns and retreat recovers without declaring a wipeout from travel alone',()=>{
 // A break without reef draw-down: at Teahupoʻo the drain holds an inward
 // paddler back (covered below), so the plain warning is checked at Duranbah
 // (J-Bay's authored pacing, break-pacing.ts, and Lowers' softened performance
 // walls, initial-breaks.ts, bring their waves in sooner).
 const f=fixture('duranbah');mapped(f,3,'in');assert.equal(f.m.reason,'');assert.match(f.m.takeoff!.message,/S \/ hold Down/);
 mapped(f,1.5,'out');assert.equal(f.m.reason,'');assert.ok(f.m.takeoff!.worldZ!-f.m.takeoff!.initialWorldZ!<PADDLE_INSIDE_WARNING);
});
test('Snapper mapped paddling permits a late front-face pop at 30/60/120 Hz',()=>{
 for(const zone of ['peak','runner'] as const)for(const hz of [30,60,120]){
  const f=selectedFixture(zone);let popped=false;
  for(let n=0;n<20*hz&&!f.m.reason&&f.m.takeoff!.phase!=='riding';n++){
   const e=f.m.takeoff!,local=paddleLocalWaveState(f.m.x,e.worldZ!,f.time,f.s);
   const nearCrest=local.catchable&&e.worldZ!<local.faceMinZ+(local.faceMaxZ-local.faceMinZ)*.45;
   const pop=!popped&&nearCrest&&e.speed>=2.3;if(pop)popped=true;
   stepPaddleEntry(f.m,1/hz,f.time,f.s,{effort:1,crossShore:.45,rail:0,pop});f.time+=1/hz;
  }
  assert.ok(popped,`${zone} ${hz}Hz late face window`);assert.equal(f.m.reason,'');assert.equal(f.m.takeoff!.phase,'riding');
 }
});
test('breaking contact is local, excludes forewater and backside, and an unbroken late face survives',()=>{
 for(const hz of [30,60,120]){
  const f=selectedFixture();f.time+=PADDLE_ENTRY_LEAD_TIME;f.m.x=peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s)-45;
  for(const u of [.02,.9]){
   const z=sampleTravellingWave(f.m.x,u,f.time,f.s)[2];assert.equal(paddleLocalWaveState(f.m.x,z,f.time,f.s).breakingWater,false);
  }
  const e=f.m.takeoff!;e.worldZ=sampleTravellingWave(f.m.x,.22,f.time,f.s)[2];e.initialWorldZ=e.worldZ-10;
  assert.equal(paddleLocalWaveState(f.m.x,e.worldZ,f.time,f.s).breakingWater,true);
  stepPaddleEntry(f.m,1/hz,f.time,f.s,{effort:0,crossShore:0,rail:0,pop:false});assert.match(f.m.reason,/Caught inside/);
  const clear=selectedFixture();clear.time+=PADDLE_ENTRY_LEAD_TIME;clear.m.x=peelPosition(waveLifecycle(clear.time,clear.s).peelTime,clear.s)+22;
  const ce=clear.m.takeoff!;ce.worldZ=sampleTravellingWave(clear.m.x,.26,clear.time,clear.s)[2];ce.initialWorldZ=ce.worldZ-10;ce.speed=5;
  assert.equal(paddleLocalWaveState(clear.m.x,ce.worldZ,clear.time,clear.s).breakingWater,false);
  stepPaddleEntry(clear.m,1/hz,clear.time,clear.s,{effort:1,crossShore:0,rail:0,pop:true});assert.equal(clear.m.reason,'');assert.equal(ce.phase,'popup');
 }
});
test('a physically passed wave cannot be caught using sticky arrival',()=>{
 const f=selectedFixture(),e=f.m.takeoff!;f.time+=PADDLE_ENTRY_LEAD_TIME;e.arrived=e.faceSeen=true;e.speed=6;
 e.worldZ=waveLifecycle(f.time,f.s).z-40;e.initialWorldZ=e.worldZ;
 stepPaddleEntry(f.m,.25,f.time,f.s,{effort:1,crossShore:0,rail:0,pop:true});assert.equal(e.phase,'missed');assert.match(f.m.reason,/Wave passed/);
});
test('timed mapped strokes reach a forgiving catch window without auto-stand',()=>{
 const f=fixture(),window=takeoffWindow(f.s);let attempted=false;
 for(let i=0;i<15*120&&!f.m.reason&&f.m.takeoff!.phase!=='riding';i++){
  const seconds=i/120,direction=seconds<2?'in':seconds<4?'out':'in',entry=f.m.takeoff!,distance=f.m.x-peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s),ready=paddleLocalWaveState(f.m.x,entry.worldZ!,f.time,f.s).catchable&&entry.speed>=window.minSpeed,pop=ready&&!attempted;
  if(pop)attempted=true;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:direction==='in'?1:0,crossShore:direction==='in'?.45:-.85,rail:0,pop});f.time+=1/120;
 }
 assert.equal(attempted,true);assert.equal(f.m.reason,'');assert.equal(f.m.takeoff!.phase,'riding');assert.ok(f.m.speed>6);assert.ok(f.m.takeoff!.quality>0);
});
test('no-input waiting holds world position while the wave closes, and an inward stroke translates the rider',()=>{
 const idle=fixture('jbay'),idleEntry=idle.m.takeoff!;stepPaddleEntry(idle.m,1/120,idle.time,idle.s,{effort:0,rail:0,pop:false,crossShore:0});idle.time+=1/120;const x=idle.m.x,z=idleEntry.worldZ!,before=idleEntry.waveDistance;
 for(let i=0;i<15*120&&!idle.m.reason;i++){stepPaddleEntry(idle.m,1/120,idle.time,idle.s,{effort:0,rail:0,pop:false,crossShore:0});idle.time+=1/120;}
 assert.equal(idle.m.x,x);assert.equal(idleEntry.worldZ,z);assert.ok(idleEntry.waveDistance<before);assert.match(idle.m.reason,/Wave passed/);
 const stroke=fixture(),strokeEntry=stroke.m.takeoff!;stepPaddleEntry(stroke.m,1/120,stroke.time,stroke.s,{effort:0,rail:0,pop:false,crossShore:0});stroke.time+=1/120;const strokeX=stroke.m.x,strokeZ=strokeEntry.worldZ!;
 for(let i=0;i<1*120;i++){stepPaddleEntry(stroke.m,1/120,stroke.time,stroke.s,{effort:1,rail:0,pop:false,crossShore:1});stroke.time+=1/120;}
 assert.ok(stroke.m.x>strokeX);assert.ok(strokeEntry.worldZ!>strokeZ);assert.ok(stroke.m.heading<-.4,'an unsteered paddle-in points toward the beach');
});
/** The game's own paddle-in at the chosen peak (main.ts startRide). */
function peakEntry(id:BreakId,seed=2){
 const s={...ridingDefaults,profile:createBreakProfile(id,seed)},peak=entryZone(s.profile!,'peak'),zone={...peak,x:peak.x+takeoffSpotShift(s)};
 const origin=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile!,zone.x-entryPeelLead(s),s.speed),m=startV4Ride(origin,s);
 return {s,m,time:startPaddleEntry(m,origin,s,zone)};
}
test('heavy reef draw-down: a waiting paddler sinks below sea level and is drained out toward the face',()=>{
 for(const id of ['teahupoo','pipeline','cloudbreak'] as const){
  const f=peakEntry(id),e=f.m.takeoff!;stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:0,rail:0,pop:false,crossShore:0});f.time+=1/120;
  const x=f.m.x,z0=e.worldZ!;let lowest=Infinity,drain=0;
  for(let i=0;i<15*120&&!f.m.reason&&!paddleLocalWaveState(f.m.x,e.worldZ!,f.time,f.s).frontFace;i++){
   stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:0,rail:0,pop:false,crossShore:0});f.time+=1/120;
   const c=renderedSurfaceContact(f.m.x,e.worldZ!,f.time,f.s,0,1/7);if(c)lowest=Math.min(lowest,c.position.y);drain=Math.max(drain,e.drain);
  }
  assert.equal(f.m.x,x,`${id}: the drain is cross-shore only`);
  assert.ok(e.worldZ!<z0-1,`${id}: pulled seaward ${(z0-e.worldZ!).toFixed(2)} m before the face arrives`);
  assert.ok(lowest<-.5,`${id}: forewater under the board drains below sea level (${lowest.toFixed(2)} m)`);
  assert.ok(drain>.5&&drain<=REEF_DRAIN_SPEED,`${id}: drain ${drain.toFixed(2)} m/s`);
 }
 // The same strokes cover less ground against Teahupoʻo's drain than at J-Bay.
 const heavy=peakEntry('teahupoo'),open=peakEntry('jbay');mapped(heavy,2.5,'in');mapped(open,2.5,'in');
 assert.ok(heavy.m.takeoff!.worldZ!-heavy.m.takeoff!.initialWorldZ!<open.m.takeoff!.worldZ!-open.m.takeoff!.initialWorldZ!-.5);
});
test('breaks without reef draw-down never drain the waiting paddler',()=>{
 for(const id of ['jbay','lowers','duranbah'] as const){
  const f=fixture(id),e=f.m.takeoff!;
  for(let i=0;i<6*120&&!f.m.reason;i++){stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:0,rail:0,pop:false,crossShore:0});f.time+=1/120;assert.equal(e.drain,0,id);}
 }
});
test('retry after a no-input miss keeps the chosen drop-off and catches after renewed input',()=>{const first=fixture('jbay',2,'shoulder');paddle(first,15,0);assert.equal(first.m.takeoff!.phase,'missed');assert.match(first.m.reason,/Wave passed/);const retry=catchWave('jbay',22,2,120,'shoulder');assert.equal(retry.m.takeoff!.zoneId,'shoulder');assert.equal(retry.m.takeoff!.phase,'riding');assert.equal(retry.m.reason,'');});
test('holding an early pop commits when the wave arrives; no repeated precision press needed',()=>{
 for(const id of ['hts','snapper','cloudbreak','jbay','teahupoo','desert-point'] as const)for(const hz of [30,60,120]){
  const f=fixture(id);mapped(f,12,'in',true,hz);
  assert.equal(f.m.reason,'',`${id} ${hz}Hz`);assert.equal(f.m.takeoff!.phase,'riding',`${id} ${hz}Hz`);
 }
});
test('a tap before the wave can lift the board is called too early and dropped; a hold waits; retreat cancels',()=>{
 // (The user, Oct 26 2026: a warning "Too early! Not Yet!" instead of the early tap, once held over two seconds,
 // standing the rider up later under the lip: "Caught inside".)
 const f=fixture(),e=f.m.takeoff!;stepPaddleEntry(f.m,1/60,f.time,f.s,{effort:1,pop:true,rail:0});f.time+=1/60;
 assert.equal(e.tooEarly,1);assert.equal(e.popBuffer,0,'the tap is not held over');assert.equal(e.message,TOO_EARLY_MESSAGE);
 paddle(f,1,1,false);assert.equal(e.phase,'paddling');assert.equal(e.popBuffer,0);
 paddle(f,1,1,true);assert.equal(e.tooEarly,2,'a new press is called again, a hold only once');assert.ok(e.popBuffer>0,'a held press waits for the wave');
 stepPaddleEntry(f.m,1/60,f.time,f.s,{effort:0,pop:false,rail:0,crossShore:-.85});assert.equal(e.popBuffer,0);
});
test('the surfer plants on the open face and drops continuously beside the apex',()=>{
 // (Popped up the face: from in front of it or low on it, it is an early takeoff, below. He stands where the board is,
 // still drawn up the face as he gets to his feet, rather than put up at a set spot by the crest: the user, Nov 4 2026.)
 const f=fixture('hts');let caught=false,lastU=1,sawPeak=false,sawDrop=false,popU=NaN,peakU=0;
 for(let i=0;i<15*120&&!f.m.reason&&f.m.takeoff!.phase!=='riding';i++){
  const local=paddleLocalWaveState(f.m.x,f.m.takeoff!.worldZ!,f.time,f.s),pop=local.catchable&&takeoffFaceShare(f.m.takeoff!.worldZ!,local)<.5;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,crossShore:.45,rail:0,pop});f.time+=1/120;
  const e=f.m.takeoff!;if(e.phase!=='popup')continue;if(!caught)popU=e.startU;caught=true;peakU=Math.max(peakU,f.m.u);
  // (His feet land at .46 s and he rides off by .8, TAKEOFF_DURATION: the user, Nov 14 2026, "its a very fast process
  // irl". They landed at .7-.85 s of a 1.95 s pop-up and the drop came after 1 s.)
  if(e.popupTime>=.38&&e.popupTime<=.48){assert.ok(f.m.u>popU&&f.m.u<TAKEOFF_CREST_U,`feet plant up the face from where he popped (${popU.toFixed(3)}), below the crest: ${f.m.u.toFixed(3)}`);assert.ok(!takeoffBehindLip(f.m.x,f.time,f.s),'popup must remain shoulder-side of the moving curl');sawPeak=true;}
  if(e.popupTime>.6){assert.ok(f.m.u<=lastU,'drop moves down the face');sawDrop=true;}
  lastU=f.m.u;
 }
 assert.ok(caught&&sawPeak&&sawDrop);assert.equal(f.m.takeoff!.phase,'riding');assert.ok(f.m.u<.22);
 // (Riding by .8 s, on his way down the face from as high as he got (hts .216 -> .187), the rest of the drop his: the
 // user, Nov 14 2026, "its a very fast process irl". Over the 1.95 s pop-up he was handed over well down it, .03+.)
 assert.ok(f.m.u<peakU-.02,`dropped down from as high as he got: ${peakU.toFixed(3)} -> ${f.m.u.toFixed(3)}`);assert.ok(f.m.speed>8);
});
test('no magnet at the pop: the board carries on from where the paddle had it, at the paddle speed, and builds from there',()=>{
 // (The user, Nov 4 2026: the game "relocates the surfer further toward the shoulder like a magnet pulling them";
 // "anchor the paddlers location so that he gradually is sucked up the face like IRL". The pop used to put him up at a
 // set spot by the crest, metres up and back from the board, and throw him along the line at the drop's speed at once.)
 // Where the board is drawn: on the water at its spot while paddling, on the face at its u once up.
 const shown=(f:{m:ReturnType<typeof startV4Ride>;time:number;s:WaveSettings})=>{const e=f.m.takeoff!;
  if(e.phase==='paddling'){const c=paddleBoardContact(f.m.x,e.worldZ!,f.time,f.s,e.faceU);return [f.m.x,c?c.position.y:0,e.worldZ!];}
  const p=sampleTravellingWave(f.m.x,f.m.u,f.time,f.s);return [f.m.x,p[1],p[2]];};
 for(const [id,early] of [['waimea',false],['pipeline',false],['hts',false],['jbay',false],['jbay',true],['snapper',true]] as const)for(const hz of [30,120]){
  const f=peakEntry(id),e=f.m.takeoff!,dt=1/hz,label=`${id}${early?' early':''} ${hz} Hz`;
  let last:number[]|undefined,lastV:number[]|undefined,popped=false,climbed=0;
  for(let i=0;i<25*hz&&!f.m.reason&&e.phase!=='riding';i++){
   const local=paddleLocalWaveState(f.m.x,e.worldZ!,f.time,f.s);
   const pop=early||(HEAVY_TAKEOFF[id]?autoPopNow(f.m,f.time,f.s):local.catchable&&takeoffFaceShare(e.worldZ!,local)<.5);
   stepPaddleEntry(f.m,dt,f.time,f.s,{effort:1,rail:0,pop});f.time+=dt;
   if(e.phase!=='paddling'&&e.phase!=='popup')break;
   const at=shown(f),v=last&&at.map((p,k)=>(p-last![k])/dt);
   if(v&&last){
    // (The face sweeping in under a board lying on it lifts it as fast as the wave runs times its slope: near the
    // steep top of the face, faster than the wave runs.)
    assert.ok(Math.abs(v[1])<16&&Math.abs(v[2])<22,`${label}: the board jumped ${v.map(n=>(n*dt).toFixed(2))} m in a tick at ${e.phase} ${e.popupTime.toFixed(2)}`);
    // Along the line no faster than gravity down a steep face picks him up: the old pop went from a paddle's ~2 m/s to ~9 within a quarter second.
    if(lastV)assert.ok(Math.abs(v[0]-lastV[0])<30*dt+.05,`${label}: thrown along the line (${lastV[0].toFixed(1)} → ${v[0].toFixed(1)} m/s) at ${e.phase} ${e.popupTime.toFixed(2)}`);
   }
   if(e.phase==='popup'){if(!popped)climbed=f.m.u;popped=true;climbed=Math.max(climbed,f.m.u);}
   last=at;lastV=v;
  }
  assert.ok(popped,label);assert.equal(f.m.reason,'',label);
  assert.ok(climbed>=e.startU,`${label}: still drawn up the face as he gets up`);
 }
});
test('popped early, the surfer stands where the board is and pumps for speed instead of dropping',()=>{
 // (The user, Oct 26 2026: "stand up and realise theyre too early and they pump their board up and down a few times".)
 for(const id of ['hts','jbay','snapper','cloudbreak'] as const){
  const f=fixture(id),e=f.m.takeoff!;let startU=NaN,maxU=0,pumpSpeeds:number[]=[],lastPump=-1,minSpeed=Infinity;
  for(let i=0;i<15*120&&!f.m.reason&&e.phase!=='riding';i++){
   stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:0,pop:true});f.time+=1/120;
   if(e.phase!=='popup')continue;
   if(Number.isNaN(startU))startU=f.m.u;maxU=Math.max(maxU,f.m.u);
   if(e.popupTime<TAKEOFF_PLANT_SECONDS)continue;
   minSpeed=Math.min(minSpeed,f.m.speed);
   const pump=Math.floor(e.pumps??0);if(pump!==lastPump){pumpSpeeds.push(f.m.speed);lastPump=pump;}
  }
  pumpSpeeds.push(f.m.speed);
  assert.equal(f.m.reason,'',id);assert.equal(e.phase,'riding',id);assert.equal(e.early,true,`${id}: held from the start, the first chance is early`);
  assert.equal(e.tooEarly,1,`${id}: the hold was called too early once`);
  assert.ok(maxU<TAKEOFF_CREST_U-.03,`${id}: never put up at the crest to drop (max u ${maxU.toFixed(3)})`);
  assert.ok(startU<.2,`${id}: stood up low, where the board was (u ${startU.toFixed(3)})`);
  assert.ok((e.pumps??0)>=EARLY_TAKEOFF_PUMPS,`${id}: pumped ${e.pumps}`);
  assert.ok(pumpSpeeds.every((v,k)=>k===0||v>pumpSpeeds[k-1]),`${id}: each pump adds speed ${pumpSpeeds.map(v=>v.toFixed(1))}`);
  assert.ok(f.m.speed>minSpeed+2&&f.m.speed>6,`${id}: carries pumped speed into the ride (${f.m.speed.toFixed(1)})`);
 }
});
test('all six breaks can be caught with player input and carry speed into the real ride',()=>{for(const id of ['teahupoo','desert-point','hts','snapper','cloudbreak','jbay'] as const){const f=catchWave(id,takeoffWindow(fixture(id).s).sweet);assert.equal(f.m.reason,'',id);assert.equal(f.m.takeoff!.phase,'riding',id);assert.ok(f.m.speed>6,id);assert.ok(f.m.u>.19&&f.m.u<.22);assert.ok(f.m.takeoff!.blockAir);}});
test('an apex entry carries speed continuously into the normal solver',()=>{
 const f=catchWave('teahupoo',22),x=f.m.x,u=f.m.u,speed=f.m.speed;
 assert.equal(f.m.reason,'');stepDynamicRide(f.m,0,1/120,f.time,f.s);
 assert.ok(Math.abs(f.m.x-x)<.3);assert.ok(Math.abs(f.m.u-u)<.002);assert.ok(Math.abs(f.m.speed-speed)<1);
});
test('a late pop beside the apex rides away; only the lip landing on the board is caught inside, at every frame rate and break',()=>{
 // (The user, Nov 5 2026: "remove the strictness of a late takeoff that doesnt even look too late at all".)
 for(const id of ['teahupoo','desert-point','hts','snapper','cloudbreak','jbay'] as const)for(const hz of [30,60,120]){
  const late=catchWave(id,2,2,hz);assert.equal(late.m.reason,'',`${id} ${hz}Hz`);assert.equal(late.m.takeoff!.phase,'riding',`${id} ${hz}Hz`);
  const landed=catchWave(id,-TAKEOFF_LIP_LANDS-1,2,hz);assert.equal(landed.m.takeoff!.phase,'missed');assert.match(landed.m.reason,/Caught inside/);assert.equal(landed.m.takeoff!.popupTime,0);
 }
});
test('a late pop-up is carried with the curl, never snapped back; the lip landing on the board ends it',()=>{
 for(const [offset,caught] of [[takeoffApexGap(fixture('cloudbreak').s)-.5,false],[2,false],[-TAKEOFF_LIP_LANDS-.5,true]] as const){
  const f=fixture('cloudbreak');f.time+=PADDLE_ENTRY_LEAD_TIME;const e=f.m.takeoff!;e.phase='popup';e.popupTime=.6;e.speed=4;e.entryHeading=-1.2;
  const apex=()=>peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s);
  f.m.x=apex()+offset;e.gap=offset;const x=f.m.x;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:-1,pop:false});f.time+=1/120;
  if(caught){assert.match(f.m.reason,/Caught inside/);assert.equal(e.phase,'missed');assert.ok(f.m.x-x<.3);continue;}
  for(let i=0;i<60&&e.phase==='popup';i++){stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:-1,pop:false});f.time+=1/120;}
  assert.equal(f.m.reason,'');assert.ok(f.m.x-apex()>=offset-.1,`the curl doesn't gain on a late drop at ${offset} m: ${(f.m.x-apex()).toFixed(2)}`);
 }
});
test('Teahupoo: standing inside the throw survives, the lip landing on the board does not',()=>{
 for(const [offset,caught] of [[takeoffApexGap(fixture('teahupoo').s)-.5,false],[-3.5,true]] as const){
  const f=fixture('teahupoo');f.time+=PADDLE_ENTRY_LEAD_TIME;const e=f.m.takeoff!;e.phase='popup';e.popupTime=.6;e.speed=4;e.entryHeading=-1.2;
  f.m.x=peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s)+offset;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:0,pop:false});
  if(caught)assert.match(f.m.reason,/Caught inside/);else assert.equal(f.m.reason,'','the pitching lip overhead is the Teahupoo takeoff');
 }
});
test('steering changes the entry angle; pause is a no-op; 30/60/120Hz agree',()=>{const f=fixture(),x=f.m.x;stepPaddleEntry(f.m,0,f.time,f.s,{effort:1,rail:1,pop:true});assert.equal(f.m.x,x);assert.equal(f.m.age,0);paddle(f,1,1,false,1);assert.ok(f.m.heading>0);const runs=[30,60,120].map(h=>catchWave('teahupoo',22,2,h));for(const r of runs){assert.equal(r.m.takeoff!.phase,'riding');assert.ok(Math.abs(r.m.x-runs[2].m.x)<1);assert.ok(Math.abs(r.m.u-runs[2].m.u)<.003);}});
test('paddling is steered freely: the nose turns all the way round, holds when let go, and strokes go where it points',()=>{
 // (The user, Oct 25 2026: "freely choose direction to paddle when about to catch a wave".)
 const f=fixture('jbay');paddle(f,1.5,1);
 assert.ok(Math.abs(f.m.heading-PADDLE_START_HEADING)<1e-9,'nothing steers an unsteered board onto a line');
 let turned=0,last=f.m.heading;
 for(let i=0;i<4*120;i++){stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:0,rail:1,pop:false});f.time+=1/120;turned+=Math.atan2(Math.sin(f.m.heading-last),Math.cos(f.m.heading-last));last=f.m.heading;}
 assert.ok(turned>Math.PI,`held steering keeps turning past seaward and round (${turned.toFixed(2)} rad)`);
 for(const heading of [-2.4,-Math.PI/2,-.3,.9,2.6]){
  const g=fixture('jbay');paddle(g,.5,1);g.m.heading=g.m.course=heading;
  const x=g.m.x,z=g.m.takeoff!.worldZ!;paddle(g,1,1);
  assert.ok(Math.abs(g.m.heading-heading)<1e-9,'a let-go nose holds where it was turned');
  const along=g.m.x-x,shore=g.m.takeoff!.worldZ!-z;
  assert.ok(Math.hypot(along,shore)>1,'a stroke moves the board');
  assert.ok(Math.abs(Math.atan2(-shore,along)-heading)<.02,`heading ${heading}: travel follows the nose, no sideways strafe`);
 }
});
test('a board pointed along the face or out to sea cannot catch the wave; turned toward the beach it can',()=>{
 const placed=(heading:number)=>{
  const f=selectedFixture();f.time+=PADDLE_ENTRY_LEAD_TIME;f.m.x=peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s)+22;
  const e=f.m.takeoff!;e.worldZ=sampleTravellingWave(f.m.x,.26,f.time,f.s)[2];e.initialWorldZ=e.worldZ-10;e.speed=5;f.m.heading=f.m.course=heading;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:0,pop:true});f.time+=1/120;return f;
 };
 for(const heading of [0,.8,Math.PI/2,2.6,Math.PI]){
  assert.equal(paddleFacesBeach(heading),false);const f=placed(heading);
  assert.equal(f.m.takeoff!.phase,'paddling',`heading ${heading}`);assert.match(f.m.takeoff!.message,/Turn toward the beach/);
 }
 for(const heading of [-.4,-Math.PI/2,-2.6]){assert.equal(paddleFacesBeach(heading),true);assert.equal(placed(heading).m.takeoff!.phase,'popup',`heading ${heading}`);}
});
test('the drop starts on the heading the board was paddled on',()=>{
 const runs=[-.45,-1.35].map(heading=>{
  const f=fixture('jbay');f.time+=PADDLE_ENTRY_LEAD_TIME;f.m.x=peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s)+takeoffWindow(f.s).sweet;
  const e=f.m.takeoff!;e.speed=5;e.worldZ=sampleTravellingWave(f.m.x,.25,f.time,f.s)[2];e.initialWorldZ=e.worldZ;f.m.heading=f.m.course=heading;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:0,pop:true});f.time+=1/120;
  assert.equal(e.phase,'popup');assert.equal(e.entryHeading,heading);
  const x=f.m.x;stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:0,pop:false});f.time+=1/120;
  assert.ok(Math.abs(f.m.heading-heading)<.02,`heading ${heading}: no snap onto a preset line at the pop`);
  // (Over the first part of the drop: speed along the line builds from the paddle's now, no throw onto the line.)
  paddle(f,.8,1);return {f,along:f.m.x-x};
 });
 assert.ok(runs[0].along>runs[1].along+.5,'an angled paddle carries the pop further along the line than a straight-in one');
 for(const {f} of runs){paddle(f,2,1);assert.equal(f.m.reason,'');assert.equal(f.m.takeoff!.phase,'riding');}
});
test('the pop-up never re-aims the nose: straight in, angled or early, it holds where it was paddled; steered, it stays turned',()=>{
 // (The user, Nov 9 2026: "every single takeoff i try to take off deep and pointed directly at the beach ... the game
 // always rearranges me and points me down the line towards the shoulder ... Let the user takeoff any angle they choose".)
 const pop=(heading:number)=>{
  const f=fixture('jbay');f.time+=PADDLE_ENTRY_LEAD_TIME;f.m.x=peelPosition(waveLifecycle(f.time,f.s).peelTime,f.s)+takeoffWindow(f.s).sweet;
  const e=f.m.takeoff!;e.speed=5;e.worldZ=sampleTravellingWave(f.m.x,.25,f.time,f.s)[2];e.initialWorldZ=e.worldZ;f.m.heading=f.m.course=heading;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:0,pop:true});f.time+=1/120;assert.equal(e.phase,'popup');return f;
 };
 for(const heading of [-.45,-1.35,-Math.PI/2,-2.2]){
  const f=pop(heading),e=f.m.takeoff!;
  while(e.phase==='popup'&&!f.m.reason){stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail:0,pop:false});f.time+=1/120;
   assert.ok(Math.abs(f.m.heading-heading)<1e-9,`heading ${heading.toFixed(2)}: re-aimed to ${f.m.heading.toFixed(2)} at ${e.popupTime.toFixed(2)} s`);}
  assert.equal(f.m.reason,'');assert.equal(e.phase,'riding');
 }
 // A straight drop gives up nothing for its angle.
 assert.ok(pop(-Math.PI/2).m.takeoff!.quality>=pop(-.45).m.takeoff!.quality-1e-9,'straight in is as good a line as angled');
 // Steered through the drop: turned toward the shoulder, then let go, it stays where he put it.
 const f=pop(-Math.PI/2),e=f.m.takeoff!;let turned=NaN;
 // (Over by .8 s now, TAKEOFF_DURATION, the user Nov 14 2026: "its a very fast process irl". It was steered to 1.2 s,
 // and turned some .5 rad; to .75 s, the turn coming in over POPUP_STEER, it's some .2.)
 while(e.phase==='popup'&&!f.m.reason){const rail=e.popupTime<.75?1:0;stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,rail,pop:false});f.time+=1/120;
  if(e.popupTime<POPUP_STEER[0])assert.ok(Math.abs(f.m.heading+Math.PI/2)<1e-9,'no turning while the hands are still on the rails');
  if(rail===0&&Number.isNaN(turned))turned=f.m.heading;}
 assert.ok(turned>-Math.PI/2+.15,`steered round toward the line: ${turned.toFixed(2)}`);
 assert.ok(Math.abs(f.m.heading-turned)<1e-9,'and nothing turns it back');
 // Early (forewater) takeoffs keep the nose too, and the face still carries them ahead of the curl.
 for(const heading of [-.5,-Math.PI/2]){
  const g=fixture('jbay'),ge=g.m.takeoff!;let held=true;
  for(let i=0;i<15*120&&!g.m.reason&&ge.phase!=='riding';i++){
   if(ge.phase==='paddling')g.m.heading=g.m.course=heading;
   stepPaddleEntry(g.m,1/120,g.time,g.s,{effort:1,rail:0,pop:true});g.time+=1/120;
   if(ge.phase==='popup')held&&=Math.abs(g.m.heading-heading)<1e-9;
  }
  assert.equal(g.m.reason,'',`early ${heading.toFixed(2)}`);assert.equal(ge.early,true);assert.ok(held,`early ${heading.toFixed(2)}: the nose held`);
 }
});
test('animation keeps paddling beyond old timer, commits only on popup input, then returns to riding',()=>{const c=createV4ClipController();c.reset();const input={dt:1/60,age:10,lean:0,compression:0,power:0,grab:0,u:.26,yawRate:0,stanceSign:1 as const};for(let i=0;i<300;i++)assert.equal(c.update({...input,paddle:{phase:'paddling',time:i/60}}).clipName,'Paddle');const popup=c.update({...input,paddle:{phase:'popup',time:.5}});assert.equal(popup.clipName,'PaddleToStand');assert.equal(popup.clipTime,2.9);assert.equal(c.update(input).clipName,'Trim');});
test('Pipeline: a pop mid-face makes the drop; too early or too late is pitched part way down (heavy takeoff)',()=>{
 // Paddle in and pop when the board reaches `at` on the face (0 lip, 1 foot), or at the first chance.
 const go=(id:BreakId,at?:number)=>{
  const f=fixture(id,1);let popped=false;
  for(let i=0;i<120*20&&!f.m.reason&&f.m.takeoff!.phase!=='riding';i++){
   const e=f.m.takeoff!,local=paddleLocalWaveState(f.m.x,e.worldZ!,f.time,f.s),share=takeoffFaceShare(e.worldZ!,local);
   const pop=!popped&&local.catchable&&e.speed>=2.3&&(at===undefined||local.wavePresent&&share<=at);if(pop)popped=true;
   stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,crossShore:.45,rail:0,pop});f.time+=1/120;
  }
  return f;
 };
 const made=go('pipeline',.42);assert.equal(made.m.reason,'');assert.equal(made.m.takeoff!.phase,'riding');
 const early=go('pipeline');assert.match(early.m.reason,/too early/);
 const late=go('pipeline',.05);assert.match(late.m.reason,/too late/);
 // He takes off either way: a mistimed drop plays out as a wipeout, never a calm reset
 // (the player, Oct 2026: the wave seemed to reset whenever they stood up).
 for(const f of [early,late]){assert.equal(f.m.takeoff!.wipedOut,true);assert.equal(calmTakeoffMiss(f.m.takeoff),false);}
 // Elsewhere the same early pop still rides.
 assert.equal(go('cloudbreak').m.reason,'');
});
test('Waimea draws a waiting shortboard up the face and over the falls; a gun paddles through it',()=>{
 const wait=(board:'shortboard'|'gun')=>{
  const f=fixture('waimea');f.s.equipment=board;let suck=0;
  for(let i=0;i<120*14&&!f.m.reason&&f.m.takeoff!.phase==='paddling';i++){stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,crossShore:.42,rail:0,pop:false});suck=Math.max(suck,f.m.takeoff!.suck??0);f.time+=1/120;}
  return {f,suck};
 };
 const short=wait('shortboard'),gun=wait('gun');
 assert.ok(short.suck>gun.suck*2,'the face pulls hardest on a short board');
 assert.match(short.f.m.reason,/over the falls/,'a shortboard that never pops is sucked over');
 assert.equal(calmTakeoffMiss(short.f.m.takeoff),false,'and that is a wipeout, played out');
 assert.doesNotMatch(gun.f.m.reason,/over the falls/,'a gun paddles through the suck');
 // A shortboard that pops mid-face before the suck wins still makes the drop.
 const f=fixture('waimea',1);let popped=false;
 for(let i=0;i<120*20&&!f.m.reason&&f.m.takeoff!.phase!=='riding';i++){
  const e=f.m.takeoff!,local=paddleLocalWaveState(f.m.x,e.worldZ!,f.time,f.s);
  const pop=!popped&&local.catchable&&e.speed>=2.3&&local.wavePresent&&takeoffFaceShare(e.worldZ!,local)<=.6;if(pop)popped=true;
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,crossShore:.45,rail:0,pop});f.time+=1/120;
 }
 assert.equal(f.m.reason,'');assert.equal(f.m.takeoff!.phase,'riding');
});

test('a heavy drop reads out its timing: wait while low on the face, pop in the band, too late past it',()=>{
 const band=HEAVY_TAKEOFF.waimea!.band;
 assert.match(heavyTakeoffCue(.95,band),/^Wait/);
 assert.match(heavyTakeoffCue((band[0]+band[1])/2,band),/^POP NOW/);
 assert.match(heavyTakeoffCue(band[0]*.5,band),/^Too late/);
 // Paddling into Waimea, the first catchable moment says wait, not "catch the peak".
 const f=fixture('waimea',1);let first='';
 for(let i=0;i<120*20&&!f.m.reason&&!first;i++){
  stepPaddleEntry(f.m,1/120,f.time,f.s,{effort:1,crossShore:.45,rail:0,pop:false});f.time+=1/120;
  const e=f.m.takeoff!,local=paddleLocalWaveState(f.m.x,e.worldZ!,f.time,f.s);
  if(local.catchable&&e.speed>=2.3&&/^(Wait|POP NOW|Too late)/.test(e.message))first=e.message;
 }
 assert.match(first,/^Wait/);
});

test('only a wave that simply passed is a calm retry; a takeoff wipeout plays out',()=>{
 const e=createPaddleEntry();e.phase='missed';
 assert.equal(calmTakeoffMiss(e),true,'the wave passed');
 e.wipedOut=true;assert.equal(calmTakeoffMiss(e),false);
 assert.equal(calmTakeoffMiss(undefined),false);
 e.phase='riding';e.wipedOut=false;assert.equal(calmTakeoffMiss(e),false);
});
