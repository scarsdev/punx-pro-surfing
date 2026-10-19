import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createWipeoutWaitingAudio,createSurfPraiseAudio,createPraiseShuffle,SURF_PRAISE_URLS,WAITING_AUDIO_URLS} from './surf-feedback-audio';
import {createSurfWipeout} from './surf-wipeout';
import {defaults} from './wave';
import {peelPosition,waveLifecycle} from './wave';
import {createSurfScoring} from './surf-scoring';
import {startDynamicRide} from './surf-dynamics';
import {stepBarrel} from './surf-barrel';
import {createWaveCloseout,handoffWaveCloseout,CLOSEOUT_SECONDS,FADE_OUT_SECONDS,FADE_IN_SECONDS} from './wave-closeout';
import {createPreviousWaveScore} from './previous-wave-score';
import {praiseTakes,NEW_HIGH_SCORE_TAKES} from './sound-takes';

class Source {
 buffer:{duration:number}|null=null;loop=false;onended:(()=>void)|null=null;at=-1;stopped=false;disconnected=false;
 connect(){}disconnect(){this.disconnected=true;}start(at=0){this.at=at;}stop(){this.stopped=true;}
}
class Context {
 static all:Context[]=[];state='suspended';destination={};currentTime=10;sources:Source[]=[];
 constructor(){Context.all.push(this);}
 createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
 createBufferSource(){const s=new Source();this.sources.push(s);return s;}
 async decodeAudioData(){return {duration:1};}
 async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
}
async function withAudio(run:()=>Promise<void>,fetcher?:typeof fetch){
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;Context.all=[];
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=fetcher??(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 try{await run();}finally{globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
}

test('all 16 supplied voice files and both waiting ambience files exist; absent pass 09 is not invented',()=>{
 assert.equal(SURF_PRAISE_URLS.length,16);assert(!SURF_PRAISE_URLS.some(url=>url.includes('-09.')));
 for(const url of [...SURF_PRAISE_URLS,...WAITING_AUDIO_URLS])assert(readFileSync(new URL(`../public${url}`,import.meta.url)).length>1000,url);
});

test('shuffle visits every clip once, avoids seam repeats, and is deterministic by seed',()=>{
 const draw=createPraiseShuffle(16,7),again=createPraiseShuffle(16,7),other=createPraiseShuffle(16,8);
 const sequence=Array.from({length:160},draw);
 assert.deepEqual(Array.from({length:160},again),sequence);assert.notDeepEqual(Array.from({length:160},other),sequence);
 for(let i=0;i<sequence.length;i+=16)assert.equal(new Set(sequence.slice(i,i+16)).size,16);
 for(let i=1;i<sequence.length;i++)assert.notEqual(sequence[i],sequence[i-1]);
 assert.equal(createPraiseShuffle(1)(),0);
});

test('birds and wind begin only after actual wipeout recovery, loop while awaiting restart and stop on restart',async()=>withAudio(async()=>{
 const audio=createWipeoutWaitingAudio(),w=createSurfWipeout();
 try{
  await audio.unlock();assert(Context.all.every(c=>c.sources.length===0));
  w.start(new T.Vector3(100,6,-100),new T.Quaternion(),8,1,defaults);
  for(let i=0;i<1200&&!w.finished;i++){
   w.step(1/120,26+i/120,defaults);audio.update(w.active&&w.finished,false);
   if(!w.finished)assert.equal(audio.status.playing,false);
  }
  assert(w.finished);assert.equal(audio.status.playing,true);assert.deepEqual(audio.status.starts,[1,1]);
  assert(Context.all.every(c=>c.sources[0].loop));
  for(let i=0;i<100;i++)audio.update(true,false);assert.deepEqual(audio.status.starts,[1,1]);
  audio.update(true,true);assert.equal(audio.status.playing,false);
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.playing,true);assert.deepEqual(audio.status.starts,[1,1]);
  audio.setMuted(true);assert.equal(audio.status.playing,false);audio.setMuted(false);assert.equal(audio.status.playing,true);
  w.clear();audio.reset();assert.equal(audio.status.playing,false);assert(Context.all.every(c=>c.sources[0].stopped));
  audio.update(false,false);assert.deepEqual(audio.status.starts,[1,1]);
 }finally{audio.dispose();}
}));

test('praise plays one shuffled line per cue, never overlaps, and keeps only the latest pending achievement',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio();
 try{
  await audio.unlock();const ctx=Context.all[0];assert.equal(ctx.sources.length,0);
  assert.equal(audio.cue({kind:'turn',points:1500,status:'banked'}),false);audio.update(true,false);assert.equal(audio.cue({kind:'air',points:1500,status:'banked'}),true);
  const first=audio.status.lastClip;assert.equal(audio.status.lastEvent,'air');assert.equal(ctx.sources.length,1);
  assert.equal(ctx.sources[0].loop,false);
  audio.cue({kind:'turn',points:1500,status:'banked'});audio.cue({kind:'barrel',points:1500,status:'banked'});assert.equal(ctx.sources.length,1);
  ctx.currentTime=11;ctx.sources[0].onended?.();audio.update(true,false);assert.equal(ctx.sources.length,1,'short breathing gap after voice');
  ctx.currentTime=11.5;audio.update(true,false);assert.equal(ctx.sources.length,2);assert.equal(audio.status.lastEvent,'barrel');assert.notEqual(audio.status.lastClip,first);
  for(let i=0;i<100;i++)audio.update(true,false);assert.equal(ctx.sources.length,2);
 }finally{audio.dispose();}
}));

test('pause resumes the same voice, while failure, mute and restart cancel voices and queued compliments',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio();
 try{
  await audio.unlock();const ctx=Context.all[0];audio.update(true,false);audio.cue({kind:'turn',points:1500,status:'banked'});audio.cue({kind:'air',points:1500,status:'banked'});
  audio.update(true,true);assert.equal(audio.status.playing,false);assert.equal(audio.cue({kind:'barrel',points:1500,status:'banked'}),false);
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.playing,true);assert.equal(ctx.sources.length,1);
  audio.update(false,false);assert.equal(ctx.sources[0].stopped,true);assert.equal(audio.status.queued,'');
  ctx.currentTime=20;audio.update(true,false);assert.equal(ctx.sources.length,1);audio.cue({kind:'barrel',points:1500,status:'banked'});
  audio.setMuted(true);assert.equal(audio.status.playing,false);assert.equal(audio.cue({kind:'turn',points:1500,status:'banked'}),false);
  audio.setMuted(false);assert.equal(ctx.sources.length,2);audio.cue({kind:'air',points:1500,status:'banked'});audio.reset();
  assert.equal(audio.status.queued,'');assert(ctx.sources.every(s=>s.stopped&&s.disconnected));
 }finally{audio.dispose();}
}));

test('late load never speaks stale praise; failed load retries and disposal prevents late sources',async()=>{
 let resolveLoad!:()=>void,fail=true;const loaded=new Promise<void>(resolve=>{resolveLoad=resolve;});
 await withAudio(async()=>{
  const audio=createSurfPraiseAudio(['voice']);
  try{
   const loading=audio.unlock();audio.update(true,false);assert.equal(audio.cue({kind:'air',points:1500,status:'banked'}),false);
   resolveLoad();await loading;assert.equal(audio.status.ready,false);assert.match(audio.status.error,/404/);
   fail=false;await audio.unlock();assert.equal(audio.status.ready,true);assert.equal(audio.status.error,'');
   assert.equal(audio.status.starts,0);assert.equal(audio.cue({kind:'turn',points:1500,status:'banked'}),true);
  }finally{audio.dispose();}
  const cancelled=createSurfPraiseAudio(['voice']);const loading=cancelled.unlock();cancelled.dispose();await loading;
  assert.equal(cancelled.status.starts,0);assert.equal(Context.all.at(-1)!.state,'closed');
 },(async()=>{await loaded;return {ok:!fail,status:404,arrayBuffer:async()=>new ArrayBuffer(1)};}) as unknown as typeof fetch);
});

test('stale queued praise expires instead of playing long after the move',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio();
 try{
  await audio.unlock();const ctx=Context.all[0];audio.update(true,false);audio.cue({kind:'air',points:1500,status:'banked'});audio.cue({kind:'turn',points:1500,status:'banked'});
  ctx.currentTime=15;ctx.sources[0].onended?.();audio.update(true,false);
  assert.equal(ctx.sources.length,1);assert.equal(audio.status.queued,'');
 }finally{audio.dispose();}
}));

test('real barrel scoring waits for a banked 1500-point exit before speaking',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio(),scoring=createSurfScoring(),time=26.125,dt=1/120;
 const m=startDynamicRide(time,defaults);m.x=peelPosition(waveLifecycle(time,defaults).peelTime,defaults)-5;m.u=.189;m.heading=m.course=0;
 try{
  await audio.unlock();const ctx=Context.all[0];
  for(let i=0;i<1320;i++){
   if(i===1200)m.x=peelPosition(waveLifecycle(time,defaults).peelTime,defaults)+2;
   m.age+=dt;ctx.currentTime=10+m.age;stepBarrel(m.barrel,m,dt,time,defaults);
   audio.update(!m.reason,false);for(const score of scoring.step(m,dt))audio.cue(score);
   if(i<1200)assert.equal(audio.status.starts,0,'a building barrel is not yet banked');
  }
  assert.equal(audio.status.starts,1);assert.equal(audio.status.lastEvent,'barrel');assert.equal(audio.status.error,'');
  audio.update(false,false);assert.equal(ctx.sources[0].stopped,true);assert.equal(audio.status.playing,false);
 }finally{audio.dispose();}
}));


test('commentary requires each banked trick to score at least 1500, inclusive',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio();
 try{
  await audio.unlock();
  for(const kind of ['air','turn','barrel'] as const){
   audio.reset();audio.update(true,false);const starts=audio.status.starts;
   for(const points of [0,1000,1499,NaN,Infinity])assert.equal(audio.cue({kind,points,status:'banked'}),false);
   for(const status of ['building','bailed'] as const)assert.equal(audio.cue({kind,points:5000,status}),false);
   assert.equal(audio.status.starts,starts);assert.equal(audio.status.queued,'');
   assert.equal(audio.cue({kind,points:1500,status:'banked'}),true);
   assert.equal(audio.status.starts,starts+1);assert.equal(audio.status.lastEvent,kind);
   assert.equal(audio.cue({kind,points:2000,status:'banked'}),true);
   assert.equal(audio.cue({kind:'air',points:1499,status:'banked'}),false);
   assert.equal(audio.status.queued,kind,'a low score must not replace qualifying queued commentary');
  }
 }finally{audio.dispose();}
}));


test('wave-end commentary and banner stay held until the next wave is revealed',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio(),cut=createWaveCloseout(),score=createPreviousWaveScore();
 try{
  await audio.unlock();const ctx=Context.all[0];
  audio.update(true,false);audio.cue({kind:'air',points:2000,status:'banked'});
  audio.cue({kind:'barrel',points:2500,status:'banked'});
  const original=ctx.sources[0];
  cut.start();score.start(7.63);audio.update(true,true);
  const frame=(dt:number)=>{cut.step(dt);audio.update(true,cut.active);score.step(dt,cut.carrying,cut.opacity>0,false);};
  for(let i=0;i<600;i++)frame((CLOSEOUT_SECONDS+FADE_OUT_SECONDS+.01)/600);
  assert.equal(cut.phase,'black');assert.equal(audio.status.playing,false);
  assert.equal(audio.status.starts,1);assert.equal(audio.status.queued,'barrel');assert.equal(score.sample().phase,'hidden');
  assert(handoffWaveCloseout(cut,()=>{assert.equal(audio.status.playing,false);assert.equal(score.sample().phase,'hidden');}));
  frame(FADE_IN_SECONDS/2);assert.equal(audio.status.playing,false);assert.equal(score.sample().phase,'hidden');
  frame(FADE_IN_SECONDS/2);await Promise.resolve();
  assert.equal(audio.status.playing,true);assert.equal(audio.status.starts,1,'resume the same line without repeating it');
  assert.equal(original.stopped,false);assert.equal(score.sample().phase,'pending');
  ctx.currentTime+=1.5;original.onended?.();assert.equal(audio.status.starts,2);assert.equal(audio.status.lastEvent,'barrel');
  for(let i=0;i<120;i++)frame(1/60);assert.equal(audio.status.starts,2,'no per-frame voice replay');
 }finally{audio.dispose();}
}));

test('a held wave-end voice is discarded by manual restart or post-heat exit',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio();
 try{
  await audio.unlock();const ctx=Context.all[0];
  for(const exit of ['restart','post-heat']){
   audio.update(true,false);await Promise.resolve();audio.cue({kind:'turn',points:2000,status:'banked'});
   audio.update(true,true);const starts=audio.status.starts;
   if(exit==='restart')audio.reset();else audio.update(false,true);
   audio.update(true,false);await Promise.resolve();
   assert.equal(audio.status.starts,starts);assert.equal(audio.status.playing,false);assert.equal(audio.status.queued,'');
   assert(ctx.sources.at(-1)!.stopped);
  }
 }finally{audio.dispose();}
}));

// Each praise line plays its built-in alternate takes too (user, Oct 2026: variations for all tutorial pass sfx).
test('every praise line and the High Score jingle have their alternate takes on disk',()=>{
 for(const url of SURF_PRAISE_URLS){const takes=praiseTakes(url);assert.equal(takes.length,4,url);for(const take of takes)assert.ok(readFileSync(new URL(`../public${take}`,import.meta.url)).length>1000,take);}
 assert.equal(NEW_HIGH_SCORE_TAKES.length,4);for(const take of NEW_HIGH_SCORE_TAKES)assert.ok(readFileSync(new URL(`../public${take}`,import.meta.url)).length>1000,take);
});
test('a praise line rotates through its takes, never the same take twice running',async()=>withAudio(async()=>{
 const audio=createSurfPraiseAudio([SURF_PRAISE_URLS[4]]);
 try{
  await audio.unlock();const ctx=Context.all[0];audio.update(true,false);const heard:unknown[]=[];
  for(let i=0;i<12;i++){
   ctx.currentTime+=5;assert.equal(audio.cue({kind:'air',points:2000,status:'banked'}),true);
   const voice=ctx.sources.at(-1)!;heard.push(voice.buffer);voice.onended?.();
  }
  assert.equal(new Set(heard).size,4,'all four takes heard');assert(heard.every((b,i)=>!i||b!==heard[i-1]),'never twice running');
 }finally{audio.dispose();}
}));
