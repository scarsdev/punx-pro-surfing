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

test('a wipeout sound with recorded variations plays a different take on the next wipeout',async()=>{
 const {AUDIO_STORAGE_KEY,refreshAudioAssignments,AUDIO_EVENTS}=await import('./audio-allocations');
 for(const clip of ['/audio/wipeout.mp3','/audio/wipeout-splash.mp3','/audio/wipeoutsong.mp3'])assert.equal(AUDIO_EVENTS.find(e=>e.id==='sound:'+clip)?.variations,4,clip);
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch,previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const takes=['/audio/wipeout.mp3','/audio/wipeout-splash.mp3','/audio/wipeout-birds.mp3'],played:number[]=[];
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify({'sound:/audio/wipeout.mp3':{clip:takes[0],clips:takes,shuffle:true,volume:1}}):null,setItem(){}}});
 refreshAudioAssignments();
 class Context {state='suspended';destination={};currentTime=10;
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  createBufferSource(){return {buffer:null as {duration:number}|null,onended:null,connect(){},disconnect(){},start(){played.push(this.buffer!.duration);},stop(){}};}
  async decodeAudioData(data:ArrayBuffer){return {duration:data.byteLength};}
  async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
 }
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async(url:string)=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(takes.indexOf(url)+1)})) as unknown as typeof fetch;
 const audio=createWipeoutAudio(['/audio/wipeout.mp3']);
 try{
  await audio.unlock();assert.deepEqual(audio.status.takes,[3]);
  for(let i=0;i<6;i++){audio.update(true,false);audio.reset();}
  assert.equal(played.length,6);assert.deepEqual(new Set(played.slice(0,3)),new Set([1,2,3]),'every take before a repeat');
  for(let i=1;i<played.length;i++)assert.notEqual(played[i],played[i-1],'never the same twice running');
 }finally{audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;if(previous)Object.defineProperty(globalThis,'localStorage',previous);else Reflect.deleteProperty(globalThis,'localStorage');refreshAudioAssignments();}
});
