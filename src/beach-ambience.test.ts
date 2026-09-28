import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BEACH_AMBIENCE,beachAmbienceGap,createBeachAmbience} from './beach-ambience';

class Source {
 buffer:{duration:number}|null=null;loop=false;onended:(()=>void)|null=null;stopped=false;disconnected=false;
 connect(){}disconnect(){this.disconnected=true;}start(){}stop(){this.stopped=true;}
}
class Gain {
 gain={value:1,target:1,setTargetAtTime(value:number){this.target=value;}};
 connect(){}disconnect(){}
}
class Context {
 static latest:Context;state='suspended';destination={};currentTime=0;sources:Source[]=[];gains:Gain[]=[];resumes=0;failResume=false;
 constructor(){Context.latest=this;}
 createGain(){const gain=new Gain();this.gains.push(gain);return gain;}
 createBufferSource(){const source=new Source();this.sources.push(source);return source;}
 async decodeAudioData(){return {duration:8};}
 async resume(){this.resumes++;if(this.failResume)throw new Error('Gesture required');this.state='running';}
 async suspend(){this.state='suspended';}async close(){this.state='closed';}
 advance(seconds:number){if(this.state==='running')this.currentTime+=seconds;}
}
const quiet={suspended:false,commentary:false,wipeout:false};
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
async function withAudio(run:()=>Promise<void>,fetcher?:typeof fetch){
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=fetcher??(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 try{await run();}finally{globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
}

test('all six supplied clips exist and gaps include seconds, two minutes and three minutes',()=>{
 for(const clip of BEACH_AMBIENCE)assert.ok(readFileSync(new URL(`../public${clip.url}`,import.meta.url)).length>1000);
 const gap=(band:number,position:number)=>{const values=[band,position];return beachAmbienceGap(()=>values.shift()!);};
 assert.equal(gap(0,0),18);assert.equal(gap(.5,12/13),120);assert.equal(gap(.9,1),180);
 for(let i=0;i<1000;i++){const delay=beachAmbienceGap();assert.ok(delay>=18&&delay<=180);}
});

test('gesture loading stays silent until the first deadline; each gap begins after a clip ends',async()=>withAudio(async()=>{
 const audio=createBeachAmbience({seed:7,random:()=>0});
 await audio.unlock();const ctx=Context.latest;audio.update(quiet);
 assert.equal(audio.status.ready,true);assert.equal(ctx.sources.length,0);
 ctx.advance(7.9);audio.update(quiet);assert.equal(ctx.sources.length,0);
 ctx.advance(.1);audio.update(quiet);assert.equal(ctx.sources.length,1);assert.equal(ctx.sources[0].loop,false);
 ctx.advance(100);for(let i=0;i<100;i++)audio.update(quiet);assert.equal(ctx.sources.length,1,'never overlap or loop');
 ctx.sources[0].onended?.();assert.equal(audio.status.remaining,18);
 ctx.advance(17.9);audio.update(quiet);assert.equal(ctx.sources.length,1);
 ctx.advance(.1);audio.update(quiet);assert.equal(ctx.sources.length,2);
 audio.dispose();
}));

test('all six clips rotate without immediate repeats across shuffled bag boundaries',async()=>withAudio(async()=>{
 const audio=createBeachAmbience({seed:7,random:()=>0});await audio.unlock();const ctx=Context.latest;const names:string[]=[];
 for(let i=0;i<18;i++){
  ctx.advance(audio.status.remaining!+.01);audio.update(quiet);names.push(audio.status.lastClip);
  ctx.advance(8);ctx.sources.at(-1)!.onended?.();
 }
 for(let i=0;i<18;i+=6)assert.equal(new Set(names.slice(i,i+6)).size,6);
 for(let i=1;i<names.length;i++)assert.notEqual(names[i],names[i-1]);audio.dispose();
}));

test('pause, hidden-tab suspension and mute freeze the countdown with no catch-up burst',async()=>withAudio(async()=>{
 const audio=createBeachAmbience({seed:7,random:()=>0});await audio.unlock();const ctx=Context.latest;
 ctx.advance(3);audio.update({...quiet,suspended:true});await flush();ctx.advance(300);
 assert.equal(audio.status.remaining,5);assert.equal(audio.status.starts,0);
 audio.update(quiet);await flush();ctx.advance(4);audio.update(quiet);assert.equal(audio.status.starts,0);
 audio.setMuted(true);await flush();ctx.advance(300);assert.equal(audio.status.remaining,1);
 audio.setMuted(false);await flush();ctx.advance(1);audio.update(quiet);assert.equal(audio.status.starts,1);
 audio.update({...quiet,suspended:true});await flush();ctx.advance(600);assert.equal(audio.status.playing,false);
 audio.update(quiet);await flush();assert.equal(audio.status.playing,true);assert.equal(audio.status.starts,1);
 audio.dispose();
}));

test('commentary and wipeout duck without rescheduling; repeat unlocks do not restart the soundscape',async()=>withAudio(async()=>{
 const audio=createBeachAmbience({seed:7,random:()=>0});await audio.unlock();const ctx=Context.latest;
 ctx.advance(2);await audio.unlock();assert.equal(audio.status.remaining,6);
 audio.update({...quiet,commentary:true,wipeout:true});assert.equal(ctx.gains[0].gain.target,.22*.3);
 audio.update({...quiet,wipeout:true});assert.equal(ctx.gains[0].gain.target,.22*.45);
 audio.update(quiet);assert.equal(ctx.gains[0].gain.target,.22);assert.equal(audio.status.remaining,6);
 audio.setVolume(.4);assert.equal(ctx.gains[0].gain.target,.4);
 audio.setVolume(0);await flush();ctx.advance(100);assert.equal(audio.status.remaining,6);
 audio.setVolume(.4);await flush();ctx.advance(6);audio.update(quiet);assert.equal(audio.status.starts,1);audio.dispose();
}));

test('failed loads report an error and a gesture retries; repeated unlocks share one load',async()=>{
 let fail=true,fetches=0;
 await withAudio(async()=>{
  const audio=createBeachAmbience({seed:7,random:()=>0});
  await Promise.all([audio.unlock(),audio.unlock()]);assert.equal(fetches,6);assert.equal(audio.status.ready,false);assert.match(audio.status.error,/404/);
  fail=false;await audio.unlock();assert.equal(audio.status.ready,true);assert.equal(audio.status.error,'');audio.dispose();
 },(async()=>{fetches++;return {ok:!fail,status:404,arrayBuffer:async()=>new ArrayBuffer(1)};}) as unknown as typeof fetch);
});

test('blocked resume waits for a gesture rather than retrying every frame',async()=>withAudio(async()=>{
 const audio=createBeachAmbience({seed:7,random:()=>0});await audio.unlock();const ctx=Context.latest;
 audio.update({...quiet,suspended:true});await flush();ctx.failResume=true;
 audio.update(quiet);await flush();const attempts=ctx.resumes;
 for(let i=0;i<100;i++)audio.update(quiet);assert.equal(ctx.resumes,attempts);assert.match(audio.status.error,/Gesture/);
 ctx.failResume=false;await audio.unlock();assert.equal(audio.status.error,'');audio.dispose();
}));

test('disposal during playback or a pending load prevents lingering sources',async()=>{
 await withAudio(async()=>{
  const audio=createBeachAmbience({seed:7,random:()=>0});await audio.unlock();const ctx=Context.latest;
  ctx.advance(8);audio.update(quiet);audio.dispose();
  assert.equal(ctx.sources[0].stopped,true);assert.equal(ctx.sources[0].disconnected,true);assert.equal(ctx.sources[0].onended,null);
  await audio.unlock();audio.update(quiet);assert.equal(ctx.sources.length,1);assert.equal(ctx.state,'closed');
 });
 let finish!:()=>void;const gate=new Promise<void>(resolve=>{finish=resolve;});
 await withAudio(async()=>{
  const audio=createBeachAmbience({seed:7,random:()=>0}),pending=audio.unlock();await flush();audio.dispose();finish();await pending;
  assert.equal(audio.status.ready,false);assert.equal(Context.latest.sources.length,0);
 },(async()=>{await gate;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};}) as unknown as typeof fetch);
});
