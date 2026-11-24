import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SURF_ACTION_SOUNDS,PERFECT_CHEER_URLS,FIRE_AUDIO_FADE,createSurfActionAudio,aerialSoundSnapshot,aerialSoundEvents,scoreSoundEvents,type SurfActionSound} from './surf-action-audio';
import {createAerialState} from './surf-aerial';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createBreakProfile} from './break-profile';
import {ridingDefaults} from './wave';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {airTrickDemoInput} from './surf-air-tricks';
import {AUDIO_STORAGE_KEY,refreshAudioAssignments} from './audio-allocations';
import {createSuperAirApproachCue} from './surf-super-air-approach';
import {SCORE_BANDS,SCORE_BAND_TAKES,scoreBandClips} from './score-bands';

class Source {
 buffer:{duration:number}|null=null;loop=false;onended:(()=>void)|null=null;stopped=false;disconnected=false;
 stops:number[]=[];
 connect(){}disconnect(){this.disconnected=true;}start(){}stop(time=0){this.stops.push(time);this.stopped=true;}
}
class Param {
 value=1;events:{kind:string;value?:number;time:number}[]=[];
 setValueAtTime(value:number,time:number){this.events.push({kind:'set',value,time});}
 linearRampToValueAtTime(value:number,time:number){this.events.push({kind:'ramp',value,time});}
 cancelScheduledValues(time:number){this.events.push({kind:'cancel',time});}
}
class Context {
 static latest:Context;state='suspended';destination={};sources:Source[]=[];gains:Param[]=[];currentTime=0;failResume=false;
 constructor(){Context.latest=this;}
 createGain(){const gain=new Param();this.gains.push(gain);return {gain,connect(){},disconnect(){}};}
 createBufferSource(){const source=new Source();this.sources.push(source);return source;}
 async decodeAudioData(){return {duration:21};}
 async resume(){if(this.failResume)throw new Error('Gesture required');this.state='running';}
 async suspend(){this.state='suspended';}async close(){this.state='closed';}
}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
async function withAudio(run:()=>Promise<void>,fetcher?:typeof fetch){
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=fetcher??(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 try{await run();}finally{globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
}

test('all supplied action audio files exist',()=>{
 for(const clip of Object.values(SURF_ACTION_SOUNDS))assert.ok(readFileSync(new URL(`../public${clip.url}`,import.meta.url)).length>1000);
 for(const url of PERFECT_CHEER_URLS)assert.ok(readFileSync(new URL(`../public${url}`,import.meta.url)).length>1000);
 assert.ok(readFileSync(new URL('../public/audio/jetski-motor.mp3',import.meta.url)).length>1000);
});
test('real approach plays one non-looping warning; muted misses never replay late and restart re-arms',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();await audio.unlock();const ctx=Context.latest;
 const s={...ridingDefaults,profile:createBreakProfile('jbay')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);const approach=createSuperAirApproachCue();
 const tick=()=>{if(approach.step(m,setup.time,s))audio.cue('superAirApproach');};
 tick();assert.equal(audio.status.starts.superAirApproach,1);assert.equal(ctx.sources[0].loop,false);
 for(let i=0;i<300;i++)tick();assert.equal(ctx.sources.length,1);
 audio.setMuted(true);approach.reset();tick();audio.setMuted(false);tick();
 assert.equal(audio.status.starts.superAirApproach,1);assert.deepEqual(audio.status.playing,[]);
 audio.reset();approach.reset();tick();assert.equal(audio.status.starts.superAirApproach,2);
 audio.update(true);assert.deepEqual(audio.status.playing,[]);audio.update(false);await flush();
 assert.equal(audio.status.starts.superAirApproach,2);audio.dispose();
}));
test('perfect release starts one shuffled crowd cheer, with no repeats or second reward on catch/landing',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio(7);await audio.unlock();const ctx=Context.latest,clips:string[]=[];
 for(let attempt=0;attempt<6;attempt++){
  const a=createAerialState();a.phase='flight';a.trick.id='backflip';a.trick.phase='executing';
  const before=aerialSoundSnapshot(a);a.trick.timing='perfect';a.trick.phase='recovering';
  audio.aerialStep(before,aerialSoundSnapshot(a));clips.push(audio.status.lastPerfectClip);
  const after=aerialSoundSnapshot(a);
  for(let i=0;i<100;i++)audio.aerialStep(after,after);
  a.trick.phase='caught';audio.aerialStep(after,aerialSoundSnapshot(a));
  a.phase='landing';audio.aerialStep(after,aerialSoundSnapshot(a));
  assert.equal(audio.status.starts.perfect,attempt+1);
 }
 assert.equal(ctx.sources.length,6);assert(ctx.sources.every(s=>!s.loop));
 assert.equal(new Set(clips.slice(0,3)).size,3);assert.equal(new Set(clips.slice(3)).size,3);
 for(let i=1;i<clips.length;i++)assert.notEqual(clips[i],clips[i-1]);
 assert(ctx.sources.slice(0,-1).every(s=>s.disconnected),'a new cheer replaces the previous tail');
 const a=createAerialState();a.phase='wipeout';audio.aerialStep(aerialSoundSnapshot(a),aerialSoundSnapshot(a));
 assert(!audio.status.playing.includes('perfect'));audio.dispose();
}));
test('sloppy and clean releases never cheer; mute, visibility and restart discard rather than queue perfect rewards',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();assert.equal(audio.cue('perfect'),false);await audio.unlock();
 for(const timing of ['sloppy','clean'] as const){
  const a=createAerialState();a.phase='flight';a.trick.phase='executing';a.trick.id='rodeo';
  const before=aerialSoundSnapshot(a);a.trick.phase='recovering';a.trick.timing=timing;
  audio.aerialStep(before,aerialSoundSnapshot(a));assert.equal(audio.status.starts.perfect,0);
 }
 audio.setMuted(true);assert.equal(audio.cue('perfect'),false);audio.setMuted(false);
 audio.update(true);assert.equal(audio.cue('perfect'),false);audio.update(false);await flush();
 assert.equal(audio.status.starts.perfect,0);assert.equal(audio.cue('perfect'),true);
 audio.reset();assert.deepEqual(audio.status.playing,[]);audio.update(false);assert.equal(audio.status.starts.perfect,1);
 audio.dispose();
}));
test('only a newly earned fire launch, confirmed touchdown and actual shove-it execution emit events',()=>{
 const a=createAerialState();let before=aerialSoundSnapshot(a);
 a.phase='launch';assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[],'ordinary air has no fire cue');
 before=aerialSoundSnapshot(a);a.phase='flight';a.trick.id='shoveit';a.trick.phase='executing';
 assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),['shoveit']);
 before=aerialSoundSnapshot(a);for(let i=0;i<300;i++)assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
 a.phase='wipeout';assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[],'wipeout is not a successful landing');
 a.phase='landing';a.landings=1;assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),['landing']);
 before=aerialSoundSnapshot(a);assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
});
test('Rodeo Clown sounds on execution only, never on selection, holding, recovery or failure',()=>{
 const a=createAerialState();a.phase='flight';a.trick.id='rodeo';
 let before=aerialSoundSnapshot(a);
 assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
 a.trick.phase='executing';assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),['rodeo']);
 before=aerialSoundSnapshot(a);
 for(let i=0;i<300;i++)assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
 a.trick.phase='caught';assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
 a.phase='wipeout';a.trick.phase='executing';assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
});
test('Superman air starts the supplied one-shot once at execution, never while held or recovering',()=>{
 const a=createAerialState();a.phase='flight';let before=aerialSoundSnapshot(a);
 a.trick.id='superman';a.trick.phase='executing';
 assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),['superman']);
 before=aerialSoundSnapshot(a);
 for(let i=0;i<300;i++)assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
 a.trick.phase='recovering';assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),[]);
 before=aerialSoundSnapshot(a);a.trick.phase='executing';assert.deepEqual(aerialSoundEvents(before,aerialSoundSnapshot(a)),['superman'],'a distinct execution edge may cue again');
});
// Six points bands, each its own sound with variations (user, Oct 2026), replacing 0-999 / 1000-2000 / 2001+.
test('score stamps select the six points bands at their edges; a move not banked yet only the first',()=>{
 const cases:[number,SurfActionSound][]=[[0,'score'],[5000,'score'],[5001,'score5k'],[9999,'score5k'],[10000,'score10k'],[20000,'score10k'],[20001,'score20k'],[49999,'score20k'],[50000,'score50k'],[99999,'score50k'],[100000,'score100k'],[2e6,'score100k']];
 for(const [points,kind] of cases)assert.deepEqual(scoreSoundEvents({points,status:'banked'}),[kind],String(points));
 for(const status of ['building','bailed'] as const)for(const points of [999,60000])assert.deepEqual(scoreSoundEvents({points,status}),['score']);
 for(const band of SCORE_BANDS)for(const clip of scoreBandClips(band))assert.ok(readFileSync(new URL(`../public${clip}`,import.meta.url)).length>1000,clip);
});
test('a band plays once, replaces the previous band and respects mute',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();await audio.unlock();
 audio.scorePopup({points:4000,status:'banked'});
 const old=Context.latest.sources.at(-1)!;
 audio.scorePopup({points:12000,status:'banked'});
 assert(old.stopped);assert.deepEqual(audio.status.playing,['score10k']);assert.equal(audio.status.starts.score10k,1);
 for(let i=0;i<300;i++)audio.update(false);
 assert.equal(audio.status.starts.score10k,1,'frame updates do not repeat the celebration');
 audio.scorePopup({points:15000,status:'banked'});assert.equal(audio.status.starts.score10k,2);
 audio.scorePopup({points:150000,status:'banked'});assert.deepEqual(audio.status.playing,['score100k']);
 audio.setMuted(true);audio.scorePopup({points:60000,status:'banked'});audio.setMuted(false);
 assert.equal(audio.status.starts.score50k,0);assert.deepEqual(audio.status.playing,[]);audio.dispose();
}));
test('each band shuffles its four built-in takes, never the same take twice running',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();await audio.unlock();const ctx=Context.latest;
 for(const band of SCORE_BANDS){
  const used:unknown[]=[];
  for(let i=0;i<12;i++){assert.equal(audio.cue(band.kind),true);used.push(ctx.sources.at(-1)!.buffer);}
  assert.equal(new Set(used).size,SCORE_BAND_TAKES.length,`${band.kind}: every take heard`);
  assert(used.every((b,i)=>!i||b!==used[i-1]),`${band.kind}: never twice running`);
 }
 audio.dispose();
}));
test('real super-air tricks emit fire, their execution sound and landing once on both breaks and frame rates',()=>{
 for(const trickId of ['shoveit','rodeo'] as const)for(const id of ['cloudbreak','jbay'] as const)for(const hz of [60,120]){
  const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
  const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.superAirReady=true;const events:SurfActionSound[]=[];
  for(let i=0;i<hz*6&&!m.reason&&m.aerial.landings===0;i++){
   const before=aerialSoundSnapshot(m.aerial),trick=airTrickDemoInput(trickId,m.aerial.trick,m.aerial.flightTime,m.aerial.height);
   stepDynamicRide(m,0,1/hz,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),trick},{stall:0,armDrag:0});
   events.push(...aerialSoundEvents(before,aerialSoundSnapshot(m.aerial)));
  }
  assert.equal(m.aerial.phase,'landing',`${trickId} ${id} ${hz}`);assert.deepEqual(events,['fire',trickId,'landing']);
 }
});
test('cue before gesture/load is discarded; simultaneous events stay distinct and identical events replace old tails',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();assert.equal(audio.cue('score'),false);await audio.unlock();const ctx=Context.latest;
 assert.equal(ctx.sources.length,0);assert.equal(audio.status.ready,true);
 for(const kind of Object.keys(SURF_ACTION_SOUNDS) as SurfActionSound[])assert.equal(audio.cue(kind),true);
 const kinds=Object.keys(SURF_ACTION_SOUNDS);
 assert.equal(ctx.sources.length,kinds.length);assert.deepEqual(ctx.sources.map(s=>s.loop),kinds.map(k=>k==='fire'));assert(ctx.sources.every(s=>!s.stopped));
 for(let i=0;i<300;i++)audio.update(false);assert.equal(ctx.sources.length,kinds.length);
 audio.cue('score');assert.equal(ctx.sources[0].stopped,true);assert.equal(ctx.sources[0].disconnected,true);
 assert.equal(ctx.sources[1].stopped,false,'unrelated score/landing one-shots do not interrupt the flight bed');
 assert.deepEqual(audio.status.starts,Object.fromEntries(kinds.map(k=>[k,k==='score'?2:1])));
 ctx.sources.at(-1)!.onended?.();assert(!audio.status.playing.includes('score'));audio.dispose();
}));
test('a band starts once, a move not banked yet never celebrates its band, and mute never queues a delayed reward',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();await audio.unlock();audio.scorePopup({points:23000,status:'building'});
 assert.equal(audio.status.starts.score20k,0);
 audio.scorePopup({points:23000,status:'banked'});
 assert.deepEqual(audio.status.playing,['score20k']);assert.equal(audio.status.starts.score20k,1);
 for(let i=0;i<300;i++)audio.update(false);
 assert.equal(audio.status.starts.score20k,1);
 audio.setMuted(true);audio.scorePopup({points:42000,status:'banked'});audio.setMuted(false);
 assert.equal(audio.status.starts.score20k,1);assert.deepEqual(audio.status.playing,[]);audio.dispose();
}));
test('fire fades in once, sustains long flights and fades out once at every flight exit',async()=>withAudio(async()=>{
 for(const exit of ['landing','wipeout','grounded'] as const){
  const audio=createSurfActionAudio();await audio.unlock();const ctx=Context.latest;
  const before=aerialSoundSnapshot(createAerialState()),flight={...before,phase:'launch' as const,fire:true};
  ctx.currentTime=10;audio.aerialStep(before,flight);
  const source=ctx.sources[0],gain=ctx.gains[1];
  assert.deepEqual(gain.events,[{kind:'set',value:0,time:10},{kind:'ramp',value:.55,time:10+FIRE_AUDIO_FADE.in}]);
  assert.equal(audio.status.fireState,'attack');assert(source.loop,'fire must sustain beyond the source length');
  ctx.currentTime=40;for(let i=0;i<100;i++)audio.aerialStep(flight,flight);
  assert.equal(audio.status.starts.fire,1);assert.equal(source.stopped,false);assert.equal(audio.status.fireState,'sustain');
  const landed={...flight,phase:exit,landings:exit==='landing'?1:0};audio.aerialStep(flight,landed);
  assert.equal(audio.status.fireState,'release');
  assert.deepEqual(gain.events.slice(-3),[{kind:'cancel',time:40},{kind:'set',value:.55,time:40},{kind:'ramp',value:0,time:40+FIRE_AUDIO_FADE.out}]);
  for(let i=0;i<100;i++){ctx.currentTime+=.02;audio.aerialStep(landed,landed);}
  assert.deepEqual(source.stops,[40+FIRE_AUDIO_FADE.out+.02],'later ground frames must not extend the fade');
  source.onended?.();assert.equal(audio.status.fireState,'off');assert(!audio.status.playing.includes('fire'));
  assert.equal(audio.status.starts.landing,exit==='landing'?1:0);audio.dispose();
 }
}));
test('early exit fades from the current attack level and a new flight replaces the fading voice',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();await audio.unlock();const ctx=Context.latest;
 const ground=aerialSoundSnapshot(createAerialState()),flight={...ground,phase:'launch' as const,fire:true};
 audio.aerialStep(ground,flight);ctx.currentTime=FIRE_AUDIO_FADE.in/2;
 audio.aerialStep(flight,{...flight,phase:'wipeout'});
 assert.deepEqual(ctx.gains[1].events.slice(-2),[{kind:'set',value:.275,time:ctx.currentTime},{kind:'ramp',value:0,time:ctx.currentTime+FIRE_AUDIO_FADE.out}]);
 const old=ctx.sources[0];audio.aerialStep(ground,flight);
 assert(old.disconnected);assert.equal(old.onended,null);assert.equal(audio.status.starts.fire,2);assert.equal(audio.status.fireState,'attack');
 audio.reset();assert.equal(audio.status.fireState,'off');audio.dispose();
}));
test('hidden tabs suspend existing tails, discard new events and resume without replay; mute clears tails',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();await audio.unlock();audio.cue('fire');const ctx=Context.latest;
 audio.update(true);assert.equal(ctx.state,'suspended');assert.deepEqual(audio.status.playing,[]);assert.equal(audio.cue('landing'),false);
 audio.update(false);await flush();assert.deepEqual(audio.status.playing,['fire']);assert.equal(audio.status.starts.fire,1);
 audio.setMuted(true);assert(ctx.sources[0].stopped);assert.equal(audio.cue('score'),false);
 audio.setMuted(false);assert.deepEqual(audio.status.playing,[]);audio.cue('shoveit');audio.reset();assert.deepEqual(audio.status.playing,[]);
 assert.equal(ctx.sources.length,2);audio.setVolume(0);assert.equal(audio.cue('score'),false);audio.dispose();
}));
test('failed load retries, concurrent unlocks share loading, and disposal cancels a late load',async()=>{
 let fail=true,fetches=0;
 await withAudio(async()=>{
  const audio=createSurfActionAudio();await Promise.all([audio.unlock(),audio.unlock()]);assert.equal(fetches,Object.values(SURF_ACTION_SOUNDS).reduce((n,sound)=>n+((sound as {takes?:readonly string[]}).takes?.length??1),0)+PERFECT_CHEER_URLS.length-1,'every built-in take is fetched once');assert.match(audio.status.error,/404/);
  assert.equal(audio.cue('fire'),false);fail=false;await audio.unlock();assert.equal(audio.status.ready,true);assert.equal(Context.latest.sources.length,0);audio.dispose();
 },(async()=>{fetches++;return {ok:!fail,status:404,arrayBuffer:async()=>new ArrayBuffer(1)};}) as unknown as typeof fetch);
 let finish!:()=>void;const gate=new Promise<void>(resolve=>{finish=resolve;});
 await withAudio(async()=>{
  const audio=createSurfActionAudio(),pending=audio.unlock();await flush();audio.dispose();finish();await pending;
  assert.equal(audio.status.ready,false);assert.equal(audio.cue('fire'),false);assert.equal(Context.latest.state,'closed');
 },(async()=>{await gate;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};}) as unknown as typeof fetch);
});
test('blocked resume needs a new gesture and never queues a stale cue',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();await audio.unlock();const ctx=Context.latest;audio.update(true);ctx.failResume=true;
 audio.update(false);await flush();assert.match(audio.status.error,/Gesture/);assert.equal(audio.cue('fire'),false);
 ctx.failResume=false;await audio.unlock();assert.equal(audio.status.error,'');assert.equal(ctx.sources.length,0);
 audio.cue('score');audio.dispose();assert(ctx.sources[0].stopped&&ctx.sources[0].disconnected);assert.equal(ctx.sources[0].onended,null);
}));
test('entry jetski loop shares effects lifecycle, fades on stop and never duplicates on retry',async()=>withAudio(async()=>{
 const audio=createSurfActionAudio();assert.equal(audio.startLoop('entry-jetski','jetski',.17),false,'a loop cannot bypass gesture unlock');await audio.unlock();await flush();
 const ctx=Context.latest;assert.equal(audio.status.looping.includes('entry-jetski'),true);assert.equal(ctx.sources.length,1);assert.equal(ctx.sources.at(-1)!.loop,true);
 audio.startLoop('entry-jetski','jetski',.17);audio.startLoop('entry-jetski','jetski',.17);assert.equal(ctx.sources.length,1,'frame updates do not layer motors');
 audio.stopLoop('entry-jetski',.5);assert.equal(audio.status.looping.includes('entry-jetski'),true,'fading source remains tracked until it ends');assert.equal(audio.status.playing.includes('entry-jetski'),false);assert.equal(ctx.sources.at(-1)!.stopped,true);
 audio.reset();assert.equal(audio.status.looping.length,0);audio.startLoop('entry-jetski','jetski',.17);await flush();assert.equal(ctx.sources.length,2,'a reset permits one fresh retry');
 audio.setMuted(true);assert.equal(audio.status.looping.length,0);audio.setMuted(false);assert.equal(audio.status.playing.includes('entry-jetski'),false);audio.dispose();
}));

test('Super Air voice and SFX play independently once at launch and respect mute/reset',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:{paused:boolean;volume:number;url:string}[]=[];
 class Media{paused=true;volume=1;onended=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={'sfx:super-air':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:.25},'trick:super-air':{clip:SURF_ACTION_SOUNDS.landing.url,volume:.5},'trick:backflip':{clip:SURF_ACTION_SOUNDS.landing.url,volume:1}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  await audio.unlock();const grounded=aerialSoundSnapshot(createAerialState()),launch={...grounded,phase:'launch' as const,fire:true},flight={...launch,phase:'flight' as const};
  audio.aerialStep(grounded,{...launch,fire:false});assert.equal(played.length,0,'ordinary airs stay silent');
  audio.aerialStep(grounded,launch);assert.equal(played.length,2);assert.equal(played[0].volume,.4);assert.equal(played[1].volume,.2);assert.equal(played[1].url,SURF_ACTION_SOUNDS.hiddenPath.url);assert(played.every(p=>!p.paused));
  audio.aerialStep(launch,flight);for(let i=0;i<120;i++)audio.aerialStep(flight,flight);assert.equal(played.length,2);
  audio.aerialStep(flight,{...flight,specialId:'backflip'});assert.equal(played.length,3);assert(played.slice(0,2).every(p=>!p.paused),'trick cue does not cut off either Super Air voice');
  audio.setMuted(true);assert(played.every(p=>p.paused));audio.aerialStep(grounded,launch);assert.equal(played.length,3);
  audio.setMuted(false);audio.aerialStep(grounded,launch);assert.equal(played.length,5);audio.reset();assert(played.every(p=>p.paused));
  audio.update(true);audio.aerialStep(grounded,launch);assert.equal(played.length,5);
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));

test('orb filling cue stays independent and follows effects volume, mute, visibility and reset',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:{paused:boolean;volume:number;url:string}[]=[];
 class Media{paused=true;volume=1;onended=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={'sfx:orb-filling':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:.5},'score:smash':{clip:SURF_ACTION_SOUNDS.landing.url,volume:1}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  audio.orbFill();assert.equal(played.length,1);assert.equal(played[0].url,SURF_ACTION_SOUNDS.hiddenPath.url);assert.equal(played[0].volume,.4);
  audio.scoreSmash();assert.equal(played.length,2);assert(played.every(p=>!p.paused),'score cue must not interrupt the orb');
  audio.setVolume(.6);assert.equal(played[0].volume,.3);
  audio.setMuted(true);assert(played.every(p=>p.paused));audio.orbFill();assert.equal(played.length,2);
  audio.setMuted(false);audio.update(true);audio.orbFill();assert.equal(played.length,2);
  audio.update(false);audio.orbFill();assert.equal(played.length,3);audio.reset();assert(played.every(p=>p.paused));
  audio.dispose();audio.orbFill();assert.equal(played.length,3);
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));

test('full gauge cue stays independent and follows effects volume, mute, visibility and reset',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:{paused:boolean;volume:number;url:string}[]=[];
 class Media{paused=true;volume=1;onended=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={'sfx:flowmeter-full':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:.5},'score:smash':{clip:SURF_ACTION_SOUNDS.landing.url,volume:1}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  audio.flowFull();assert.equal(played.length,1);assert.equal(played[0].url,SURF_ACTION_SOUNDS.hiddenPath.url);assert.equal(played[0].volume,.4);
  audio.scoreSmash();assert.equal(played.length,2);assert(played.every(p=>!p.paused),'score cue must not interrupt the orb');
  audio.setVolume(.6);assert.equal(played[0].volume,.3);
  audio.setMuted(true);assert(played.every(p=>p.paused));audio.flowFull();assert.equal(played.length,2);
  audio.setMuted(false);audio.update(true);audio.flowFull();assert.equal(played.length,2);
  audio.update(false);audio.flowFull();assert.equal(played.length,3);audio.reset();assert(played.every(p=>p.paused));
  audio.dispose();audio.flowFull();assert.equal(played.length,3);
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));

test('Super Air drain cue stays independent and follows effects volume, mute, visibility and reset',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:{paused:boolean;volume:number;url:string}[]=[];
 class Media{paused=true;volume=1;onended=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={'sfx:use-super-air':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:.5},'score:smash':{clip:SURF_ACTION_SOUNDS.landing.url,volume:1}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  audio.useSuperAir();assert.equal(played.length,1);assert.equal(played[0].url,SURF_ACTION_SOUNDS.hiddenPath.url);assert.equal(played[0].volume,.4);
  audio.scoreSmash();assert.equal(played.length,2);assert(played.every(p=>!p.paused),'score cue must not interrupt the orb');
  audio.setVolume(.6);assert.equal(played[0].volume,.3);
  audio.setMuted(true);assert(played.every(p=>p.paused));audio.useSuperAir();assert.equal(played.length,2);
  audio.setMuted(false);audio.update(true);audio.useSuperAir();assert.equal(played.length,2);
  audio.update(false);audio.useSuperAir();assert.equal(played.length,3);audio.reset();assert(played.every(p=>p.paused));
  audio.dispose();audio.useSuperAir();assert.equal(played.length,3);
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));

test('rotation announcer starts each milestone immediately, records replay timing and never duplicates on landing',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:Media[]=[];
 class Media{paused=true;volume=1;onended:(()=>void)|null=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments=Object.fromEntries([540,720,900,1080,1260,1440].map(n=>['air-rotation:'+n,{clip:SURF_ACTION_SOUNDS.landing.url as string,volume:.5}]));
 assignments['spin:900']={clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:1};assignments['trick:backflip']={clip:SURF_ACTION_SOUNDS.rodeo.url,volume:1};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>k===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  await audio.unlock();audio.beginReplayRecording(0);
  const a=createAerialState();a.phase='flight';a.superAir={wedge:'test',multiplier:2,liftScale:1.22};a.flightTime=1;
  const tick=(degrees:number)=>{const before=aerialSoundSnapshot(a);a.scoringSpin=degrees*Math.PI/180;a.flightTime+=.1;audio.setReplayTime(a.flightTime);audio.aerialStep(before,aerialSoundSnapshot(a));};
  tick(539);assert.equal(played.length,0);tick(540);assert.equal(played.length,1);assert.equal(played[0].volume,.4);
  tick(720);assert.equal(played.length,2);assert.ok(played[0].paused,'720 takes priority over the old 540 tail');
  tick(900);assert.equal(played.length,3);assert.ok(played[1].paused);assert.equal(played[2].paused,false);
  const before=aerialSoundSnapshot(a);a.trick.id='backflip';a.trick.phase='executing';audio.aerialStep(before,aerialSoundSnapshot(a));
  assert.equal(played.length,4);assert.equal(played[2].paused,false,'Other trick audio cannot interrupt the rotation channel');
  played[0].onended?.();assert.equal(played.length,4,'An old clip ending cannot replay a stale milestone');
  tick(1080);tick(1260);tick(1440);assert.equal(played.length,7,'All six start before any simulated recording ends');
  const flight=aerialSoundSnapshot(a);a.phase='landing';a.landings++;audio.aerialStep(flight,aerialSoundSnapshot(a));
  assert.ok(played[6].paused,'Landing stops the flight announcer');
  played[6].onended?.();assert.equal(played.length,7,'No number starts after contact');
  audio.scorePopup({kind:'air',rotation:900,points:2000,status:'banked',superAir:true});assert.equal(played.length,7);
  const events=audio.takeReplayEvents(),rotations=events.filter(e=>e.target==='assigned'&&e.group==='rotation');
  assert.deepEqual(rotations.map(e=>e.target==='assigned'?e.id:''),[540,720,900,1080,1260,1440].map(n=>'air-rotation:'+n));
  assert.ok(rotations.every(e=>e.time<1.8));assert.ok(events.some(e=>e.target==='rotation-stop'));
  audio.endReplayRecording();audio.reset();
  for(const event of rotations.slice(0,2))audio.replayEvent(event);
  assert.equal(played.length,9);assert.ok(played[7].paused);assert.equal(played[8].paused,false);
  audio.replayEvent({time:2,target:'rotation-stop'});assert.ok(played[8].paused);
  audio.scorePopup({kind:'air',rotation:900,points:2000,status:'banked'});assert.equal(played.at(-1)!.url,SURF_ACTION_SOUNDS.hiddenPath.url,'Ordinary-air landing SFX remain configured');
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));

test('muted and hidden rotation milestones are consumed, unmute never replays a backlog, and a new flight re-arms',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:Media[]=[];
 class Media{paused=true;volume=1;onended:(()=>void)|null=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments=Object.fromEntries([540,720,900,1080,1260,1440].map(n=>['air-rotation:'+n,{clip:SURF_ACTION_SOUNDS.landing.url,volume:1}]));
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>k===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  await audio.unlock();const a=createAerialState();a.phase='flight';a.superAir={wedge:'test',multiplier:2,liftScale:1.22};
  const tick=(degrees:number)=>{const before=aerialSoundSnapshot(a);a.scoringSpin=degrees*Math.PI/180;a.flightTime+=.1;audio.aerialStep(before,aerialSoundSnapshot(a));};
  tick(540);assert.equal(played.length,1);audio.setMuted(true);tick(720);audio.setMuted(false);tick(721);assert.equal(played.length,1);
  tick(900);assert.equal(played.length,2);audio.update(true);tick(1080);audio.update(false);tick(1081);assert.equal(played.length,2);
  audio.setVolume(0);tick(1260);audio.setVolume(.8);tick(1261);assert.equal(played.length,2);
  tick(1440);assert.equal(played.length,3);
  const before=aerialSoundSnapshot(a);a.phase='wipeout';audio.aerialStep(before,aerialSoundSnapshot(a));assert.ok(played[2].paused);
  const grounded=aerialSoundSnapshot(a);a.phase='launch';a.flightTime=0;a.scoringSpin=0;audio.aerialStep(grounded,aerialSoundSnapshot(a));tick(540);assert.equal(played.length,4);
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));


test('1260 and 1440 landed-air allocations play independently at their saved trim',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:Media[]=[];
 class Media{paused=true;volume=1;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={'spin:1260':{clip:SURF_ACTION_SOUNDS.landing.url,volume:.5},'spin:1440':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:.25}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>k===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  await audio.unlock();
  for(const rotation of [1260,1440])audio.scorePopup({kind:'air',rotation,points:2000,status:'banked'});
  assert.deepEqual(played.map(p=>[p.url,p.volume]),[[SURF_ACTION_SOUNDS.landing.url,.4],[SURF_ACTION_SOUNDS.hiddenPath.url,.2]]);
  audio.scorePopup({kind:'air',rotation:1440,points:2000,status:'banked',superAir:true});
  assert.equal(played.length,2,'Super Air keeps its separate rotation announcer');
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));

test('the lifeguard and the girl talk on voices of their own: nobody cuts them short, a new wave neither; their level follows them',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:{paused:boolean;volume:number;url:string}[]=[];
 class Media{paused=true;volume=1;onended=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={'sfx:lifeguard-yell':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:1},'sfx:bikini-girl-call':{clip:SURF_ACTION_SOUNDS.landing.url,volume:1},'sfx:wipeout-upset':{clip:SURF_ACTION_SOUNDS.fire.url,volume:1},'sfx:kayaker-abuse':{clip:SURF_ACTION_SOUNDS.rodeo.url,volume:1}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  audio.lifeguardYell(1);audio.bikiniGirlCall(1);const [guard,girl]=played,full=guard.volume;
  audio.wipeoutUpset();audio.kayakerAbuse();
  assert.equal(guard.paused,false,'his line plays on through the rider\'s own yell and the kayakers\'');assert.equal(girl.paused,false,'hers too');
  assert.ok(audio.crewTalking('lifeguard')&&audio.crewTalking('girl'));
  audio.crewVoiceLevel('girl',.4);assert.ok(Math.abs(girl.volume-full*.4)<1e-9,'as loud as she is near him now');
  audio.reset(true);assert.equal(guard.paused,false,'a new wave starting: his line plays on to its end');assert.ok(audio.crewTalking('lifeguard'));
  audio.reset();assert.equal(guard.paused,true,'back to the menu: stopped');assert.ok(!audio.crewTalking('lifeguard')&&!audio.crewTalking('girl'));
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));

test('the lifeguard and the bikini girl call out as loud as the surfer is near them, silent out of earshot',()=>withAudio(async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:{paused:boolean;volume:number;url:string}[]=[];
 class Media{paused=true;volume=1;onended=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={'sfx:lifeguard-yell':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:1},'sfx:bikini-girl-call':{clip:SURF_ACTION_SOUNDS.landing.url,volume:1}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  audio.lifeguardYell();const full=played[0].volume;assert.ok(full>0);
  audio.lifeguardYell(.25);assert.ok(Math.abs(played[1].volume-full*.25)<1e-9,'a quarter as loud from further off');
  audio.lifeguardYell(0);assert.equal(played.length,2,'out of earshot: not heard');
  audio.bikiniGirlCall(.5);assert.equal(played[2].url,SURF_ACTION_SOUNDS.landing.url);assert.ok(Math.abs(played[2].volume-full*.5)<1e-9);
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
}));
