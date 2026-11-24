import test from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_IDS,breakPeelTime,breakProgress,createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {entryZone,type EntryZoneId} from './surf-entry-zones';
import {peelPosition,ridingDefaults,waveLifecycle,waveLineSections,type WaveSettings} from './wave';
import {breakTravel} from './break-pacing';
import {startV4Ride} from './surf-line-demo';
import {paddleLocalWaveState,startPaddleEntry,stepPaddleEntry,takeoffFaceShare,ENTRY_PEEL_DELAY,ENTRY_PEEL_LEAD,HEAVY_TAKEOFF,TAKEOFF_SPOT_SHIFT} from './surf-takeoff';

function launch(id:BreakId|undefined,seed=1,zoneId?:EntryZoneId,variant=0){
 const settings:WaveSettings={...ridingDefaults,...(id?{profile:createBreakProfile(id,seed),waveSpeed:breakTravel(id)??ridingDefaults.waveSpeed}:{})};
 if(variant&&settings.profile)setBreakVariant(settings.profile,variant);
 // (A break's own take-off spot and entry timing, as the game's: Waimea's curl just behind its takeoff.)
 const picked=settings.profile?entryZone(settings.profile,zoneId):undefined,zone=picked&&{...picked,x:picked.x+(id?TAKEOFF_SPOT_SHIFT[id]??0:0)};
 const origin=40/(settings.waveSpeed/3.6)+29/settings.speed;
 const entryClock=origin+(settings.profile&&zone?breakPeelTime(settings.profile,zone.x-(id?ENTRY_PEEL_LEAD[id]??16:16),settings.speed)+(id?ENTRY_PEEL_DELAY[id]??0:0):0);
 const motion=startV4Ride(entryClock,settings),targetX=zone?.x??motion.x;
 const time=startPaddleEntry(motion,entryClock,settings,zone);
 return {settings,zone,motion,time,targetX,startX:motion.x};
}
function catchFromDrop(f:ReturnType<typeof launch>,late=false,hz=60){
 // Pipeline and Waimea's heavy drops only let a well-timed pop in
 // (HEAVY_TAKEOFF): there the paddler pops mid-face, as a skilled player does.
 let popped=false;const heavy=f.settings.profile?HEAVY_TAKEOFF[f.settings.profile.id]:undefined;
 for(let frame=0;frame<20*hz&&!f.motion.reason&&f.motion.takeoff!.phase!=='riding';frame++){
  const e=f.motion.takeoff!,local=paddleLocalWaveState(f.motion.x,e.worldZ!,f.time,f.settings);
  const nearCrest=e.worldZ!<local.faceMinZ+(local.faceMaxZ-local.faceMinZ)*.08;
  const share=takeoffFaceShare(e.worldZ!,local);
  const pop=!popped&&local.catchable&&e.speed>=2.3&&(heavy?local.wavePresent&&share<=(late?heavy.band[0]+.1:(heavy.band[0]+heavy.band[1])/2):!late||nearCrest);
  if(pop)popped=true;
  const beforeX=f.motion.x;
  stepPaddleEntry(f.motion,1/hz,f.time,f.settings,{effort:1,crossShore:.45,rail:0,pop});
  f.time+=1/hz;
  assert.ok(f.motion.x>=beforeX,'catch must not teleport the rider back along the wave');
 }
 assert.equal(f.motion.reason,'');
 assert.equal(f.motion.takeoff!.phase,'riding','a deliberate paddle and pop must still catch the incoming face');
 // (Nias's big fat wall reaches out and picks the paddler up sooner: break-pacing.ts.)
 // (Paddling, not the pop-up: this counted the pop-up's 1.95 s, over in TAKEOFF_DURATION since the user's Nov 14 2026
 // "its a very fast process irl"; the paddle in is as long as it was.)
 const e=f.motion.takeoff!;
 assert.ok(e.elapsed-e.popupTime>=(f.settings.profile?.id==='nias'?2.5:3)-1.95,'leave time to paddle and choose a line');
 assert.ok(f.motion.takeoff!.elapsed<12,'lead-in should remain short enough for repeated rides');
}

for(const id of [...BREAK_IDS,undefined]) for(const seed of [1,7]) test(`${id??'wave-pool'} seed ${seed}: paddle setup preserves the opening ride`,()=>{
 const f=launch(id,seed);catchFromDrop(f);
 assert.ok(f.startX<=f.targetX-20,'drop off upstream of the chosen takeoff zone');
 assert.ok(f.motion.x<=f.targetX+3,'paddling and pop-up must finish by the selected takeoff section');
 if(f.settings.profile)assert.ok(breakProgress(f.settings.profile,f.motion.x)<=0,'the complete wave must still be ahead at feet plant');
});
for(const zone of ['peak','runner','shoulder'] as const)for(const hz of [30,120])test(`Teahupoo ${zone}: late pop keeps the chosen section at ${hz}Hz`,()=>{
 const f=launch('teahupoo',2,zone);catchFromDrop(f,true,hz);
 assert.equal(f.motion.takeoff!.zoneId,zone);
 assert.ok(f.motion.x<=f.targetX,'even a late pop must finish before the selected section');
 if(zone==='peak')assert.ok(breakProgress(f.settings.profile!,f.motion.x)<=0);
 const retry=launch('teahupoo',2,zone);
 assert.equal(retry.startX,f.startX,'retry retains the upstream drop-off');
});
test('waiting still misses the moving wave instead of granting an automatic catch',()=>{
 const f=launch('teahupoo');
 for(let frame=0;frame<20*60&&!f.motion.reason;frame++){
  stepPaddleEntry(f.motion,1/60,f.time,f.settings,{effort:0,crossShore:0,rail:0,pop:false});f.time+=1/60;
 }
 assert.equal(f.motion.x,f.startX);
 assert.equal(f.motion.takeoff!.phase,'missed');
 assert.match(f.motion.reason,/Wave passed/);
});

for(const id of BREAK_IDS)for(const hz of [30,120])test(`${id}: latest crest catch still plants before 0% at ${hz}Hz`,()=>{
 const f=launch(id,7);catchFromDrop(f,true,hz);assert.ok(breakProgress(f.settings.profile!,f.motion.x)<=0,`${id}: ${breakProgress(f.settings.profile!,f.motion.x)*100}%`);
});

// (Was: its barrel "already begun ~20 m down the line" off a ledge section at the pop. The user, Nov 5 2026, found that
// "a huge fast closeout section" and asked for 1-2 s to pull under the lip of a fast peeling barrel: waimea-takeoff.test.ts.)
test('Waimea: you take off just ahead of the curl itself, with nothing breaking down the line',()=>{
 for(const variant of [1,4,7]){
  const f=launch('waimea',1,undefined,variant);catchFromDrop(f);
  const w=waveLifecycle(f.time,f.settings),behind=f.motion.x-peelPosition(w.peelTime,f.settings);
  assert.equal(waveLineSections(f.settings).length,0,`variant ${variant}: no section down the line`);
  assert.ok(behind>1&&behind<16,`variant ${variant}: the curl ${behind.toFixed(1)} m behind as he stands`);
  setBreakVariant(f.settings.profile!,0);
 }
});
