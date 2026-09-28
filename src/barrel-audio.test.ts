import test from 'node:test';
import assert from 'node:assert/strict';
import {createBarrelAudio} from './barrel-audio';

test('barrel cue plays once per entry, pauses, mutes, stops, and recovers after a paused exit',async()=>{
 const originalContext=globalThis.AudioContext,originalFetch=globalThis.fetch;
 const sources:FakeSource[]=[];
 class FakeSource {
  buffer:unknown;loop=false;onended:(()=>void)|null=null;stopped=false;
  connect(){}disconnect(){}start(){}stop(){this.stopped=true;}
 }
 class FakeContext {
  state='suspended';destination={};
  createGain(){return {gain:{value:1},connect(){},disconnect(){}};}
  createBufferSource(){const s=new FakeSource();sources.push(s);return s;}
  async decodeAudioData(){return {duration:20.304};}
  async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
 }
 globalThis.AudioContext=FakeContext as unknown as typeof AudioContext;
 globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createBarrelAudio('/audio/barrel-entry.mp3');
 try {
  audio.update(true,false);assert.equal(audio.status.starts,0,'no playback before gesture unlock');
  await audio.unlock();assert.equal(audio.status.starts,1);assert.equal(audio.status.playing,true);
  for(let i=0;i<120;i++)audio.update(true,false);
  assert.equal(audio.status.starts,1,'frame updates cannot stack the cue');
  audio.update(true,true);assert.equal(audio.status.playing,false);
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.playing,true);assert.equal(audio.status.starts,1);
  audio.setMuted(true);assert.equal(audio.status.playing,false);
  audio.setMuted(false);assert.equal(audio.status.playing,true);assert.equal(audio.status.starts,1);
  sources[0].onended?.();audio.update(true,false);
  assert.equal(audio.status.starts,1,'natural completion must not loop');assert.equal(audio.status.playing,false);
  audio.update(false,false);audio.update(true,false);await Promise.resolve();
  assert.equal(audio.status.starts,2);
  audio.update(true,true);audio.update(false,true);assert.equal(sources[1].stopped,true);
  audio.update(false,false);audio.update(true,false);await Promise.resolve();
  assert.equal(audio.status.starts,3,'new attempt resumes an already-unlocked suspended context');
  audio.update(false,false);assert.equal(sources[2].stopped,true);assert.equal(audio.status.playing,false);
 }finally{audio.dispose();globalThis.AudioContext=originalContext;globalThis.fetch=originalFetch;}
});
