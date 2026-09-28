import test from 'node:test';
import assert from 'node:assert/strict';
import {createRideAudio} from './ride-audio';

test('start cue plays once while bed loops; pause preserves sources, restart replaces them, failure stops both',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 class Source {buffer:unknown;loop=false;onended:(()=>void)|null=null;at=-1;stopped=false;connect(){}disconnect(){}start(at:number){this.at=at;}stop(){this.stopped=true;}}
 const sources:Source[]=[];
 class Context {state='suspended';destination={};currentTime=10;
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  createBufferSource(){const s=new Source();sources.push(s);return s;}
  async decodeAudioData(data:ArrayBuffer){return {duration:data.byteLength===1?3.69:22.1};}
  async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
 }
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async(url:string)=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(url==='start'?1:2)})) as unknown as typeof fetch;
 const audio=createRideAudio('start','loop');
 try{
  await audio.unlock();assert.equal(sources.length,0);
  audio.update(true,false);assert.equal(sources.length,2);assert.equal(sources[0].at,sources[1].at);
  assert.equal(sources[0].loop,false);assert.equal(sources[1].loop,true);
  for(let i=0;i<120;i++)audio.update(true,false);assert.equal(audio.status.starts,1);
  sources[0].onended?.();audio.update(true,false);assert.equal(audio.status.looping,true);assert.equal(sources.length,2);
  audio.update(true,true);assert.equal(audio.status.playing,false);
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.playing,true);assert.equal(sources.length,2);
  audio.setMuted(true);assert.equal(audio.status.playing,false);audio.setMuted(false);assert.equal(sources.length,2);
  audio.reset();assert(sources[1].stopped);audio.update(true,false);assert.equal(audio.status.starts,2);
  assert.equal(sources.length,4);assert.equal(sources[2].loop,false);assert.equal(sources[3].loop,true);
  audio.update(false,false);assert(sources[2].stopped&&sources[3].stopped);assert.equal(audio.status.playing,false);assert.equal(audio.status.looping,false);
  audio.update(true,true);assert.equal(sources.length,4,'paused inspection stays silent');
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.starts,3);
 }finally{audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});

test('late loading after a cancelled ride cannot start stale audio',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;let resolve!:()=>void,starts=0;
 const pending=new Promise<void>(r=>{resolve=r;});
 class Context {state='running';destination={};currentTime=0;
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  createBufferSource(){return {connect(){},start(){starts++;}};}
  async decodeAudioData(){await pending;return {duration:1};}
  async resume(){}async close(){}
 }
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createRideAudio('start','loop');
 try{audio.update(true,false);const load=audio.unlock();await Promise.resolve();audio.reset();resolve();await load;assert.equal(starts,0);assert.equal(audio.status.ready,true);}
 finally{audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});
