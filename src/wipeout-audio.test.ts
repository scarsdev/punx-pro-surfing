import test from 'node:test';
import assert from 'node:assert/strict';
import {createWipeoutAudio} from './wipeout-audio';
test('impact schedules all three clips simultaneously once; pause, mute and restart are clean',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 class Source {buffer:unknown;onended:(()=>void)|null=null;at=-1;stopped=false;connect(){}disconnect(){}start(at:number){this.at=at;}stop(){this.stopped=true;}}
 const sources:Source[]=[];
 const volume={value:1};
 class Context {state='suspended';destination={};currentTime=10;
  createGain(){return {gain:volume,connect(){},disconnect(){}};}
  createBufferSource(){const s=new Source();sources.push(s);return s;}
  async decodeAudioData(data:ArrayBuffer){return {duration:[.938,5.877,3.161][data.byteLength-1]};}
  async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
 }
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async(url:string)=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(['hit','song','splash'].indexOf(url)+1)})) as unknown as typeof fetch;
 const audio=createWipeoutAudio(['hit','song','splash']);
 try{
  await audio.unlock();assert.equal(sources.length,0,'gesture alone does not play');
  assert.equal(volume.value,.55,'The simultaneous cue keeps mix headroom');
  assert.deepEqual(audio.status.durations,[.938,5.877,3.161]);
  audio.update(true,false);assert.equal(sources.length,3);assert.deepEqual(sources.map(s=>s.at),[10,10,10]);
  for(let i=0;i<100;i++)audio.update(true,false);
  assert.equal(audio.status.starts,1);audio.update(true,true);assert.equal(audio.status.playing,false);
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.playing,true);assert.equal(sources.length,3);
  audio.setMuted(true);assert.equal(audio.status.playing,false);assert.equal(volume.value,0);
  audio.setMuted(false);assert.equal(volume.value,.55);
  audio.reset();assert(sources.every(s=>s.stopped));assert.equal(audio.status.playing,false);
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.starts,2);
  assert.equal(sources.length,6);assert.deepEqual(sources.slice(3).map(s=>s.at),[10,10,10]);
  sources[3].onended?.();sources[4].onended?.();sources[5].onended?.();audio.update(true,false);assert.equal(audio.status.starts,2);assert.equal(audio.status.playing,false);
 }finally{audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});

test('a slow splash load holds the entire impact cue so no clip starts late',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 const starts:number[]=[];let releaseSplash!:()=>void;
 const splashReady=new Promise<void>(resolve=>{releaseSplash=resolve;});
 class Context {state='suspended';destination={};currentTime=20;
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  createBufferSource(){return {buffer:null,onended:null,connect(){},disconnect(){},start(at:number){starts.push(at);},stop(){}};}
  async decodeAudioData(){return {duration:1};}
  async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
 }
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async(url:string)=>{if(url==='splash')await splashReady;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};}) as unknown as typeof fetch;
 const audio=createWipeoutAudio(['hit','song','splash']);
 try{
  const loading=audio.unlock();audio.update(true,false);
  await new Promise<void>(resolve=>setImmediate(resolve));
  assert.equal(audio.status.ready,false);assert.deepEqual(starts,[]);
  releaseSplash();await loading;
  assert.equal(audio.status.ready,true);assert.deepEqual(starts,[20,20,20]);
  audio.update(true,false);assert.equal(audio.status.starts,1);
 }finally{releaseSplash();audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});
