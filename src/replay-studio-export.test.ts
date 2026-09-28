import test from 'node:test';
import assert from 'node:assert/strict';
import {exportReplayFilm,replayExportSupport} from './replay-studio-export';
function environment(){
 const names=['MediaRecorder','HTMLCanvasElement','requestAnimationFrame','cancelAnimationFrame','Audio','AudioContext'] as const;
 const original=new Map(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
 let stopped=0,closed=0,audioPlayed=0,audioPaused=0,lastAudio:any;
 const tracks=[{stop(){stopped++;}}];
 const stream={getTracks:()=>tracks,addTrack(track:any){tracks.push(track);}};
 const canvas={captureStream:()=>stream};
 class Recorder {
  static isTypeSupported(type:string){return type.includes('vp8');}
  state='inactive';ondataavailable?:Function;onstop?:Function;onerror?:Function;
  start(){this.state='recording';}
  stop(){this.state='inactive';queueMicrotask(()=>{this.ondataavailable?.({data:new Blob(['encoded frame'])});this.onstop?.();});}
 }
 class AudioMock {preload='';loop=false;duration=8;currentTime=0;onloadedmetadata?:Function;onerror?:Function;constructor(){lastAudio=this;}set src(_:string){setTimeout(()=>this.onloadedmetadata?.(),0);}play(){audioPlayed++;return Promise.resolve();}pause(){audioPaused++;}removeAttribute(){}load(){}}
 class AudioContextMock {async resume(){}async close(){closed++;}createMediaElementSource(){return {connect(){}};}createGain(){return {gain:{value:0},connect(){}};}createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[{stop(){stopped++;}}]}};}}
 Object.assign(globalThis,{MediaRecorder:Recorder,HTMLCanvasElement:class{captureStream(){}},requestAnimationFrame:(fn:FrameRequestCallback)=>setTimeout(()=>fn(performance.now()),4),cancelAnimationFrame:(id:number)=>clearTimeout(id),Audio:AudioMock,AudioContext:AudioContextMock});
 return {canvas:canvas as unknown as HTMLCanvasElement,stats:()=>({stopped,closed,audioPlayed,audioPaused,lastAudio}),restore(){for(const name of names){const descriptor=original.get(name);if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete (globalThis as any)[name];}}};
}
test('WebM support picks a genuinely supported mime rather than pretending to export MP4',()=>{const env=environment();try{assert.equal(replayExportSupport(),'video/webm;codecs=vp8,opus');}finally{env.restore();}});
test('real-time export renders an ordered timeline and stops its video track on success',async()=>{
 const env=environment();try{const frames:number[]=[];const blob=await exportReplayFilm({canvas:env.canvas,duration:.025,render:t=>frames.push(t),signal:new AbortController().signal});assert.ok(blob.size>0);assert.equal(blob.type,'video/webm;codecs=vp8,opus');assert.equal(frames[0],0);assert.equal(frames.at(-1),.025);assert.ok(frames.every((v,i)=>i===0||v>=frames[i-1]));assert.equal(env.stats().stopped,1);}finally{env.restore();}
});
test('cancel discards the partial recording and releases every stream track',async()=>{
 const env=environment();try{const abort=new AbortController();await assert.rejects(exportReplayFilm({canvas:env.canvas,duration:2,render(){},signal:abort.signal,progress(){abort.abort();}}),{name:'AbortError'});assert.equal(env.stats().stopped,1);}finally{env.restore();}
});
test('uploaded music starts at the saved offset, is mixed into export and is cleaned up',async()=>{
 const env=environment();try{await exportReplayFilm({canvas:env.canvas,duration:.02,render(){},signal:new AbortController().signal,music:new Blob(['music']),musicOffset:10,musicVolume:.5});const stats=env.stats();assert.equal(stats.lastAudio.currentTime,2);assert.equal(stats.audioPlayed,1);assert.ok(stats.audioPaused>=1);assert.equal(stats.closed,1);assert.equal(stats.stopped,2);}finally{env.restore();}
});
test('render failure aborts export and leaves no recorder or track alive',async()=>{
 const env=environment();try{let renders=0;await assert.rejects(exportReplayFilm({canvas:env.canvas,duration:2,render(){if(renders++)throw new Error('Saved rig is unavailable');},signal:new AbortController().signal}),/Saved rig is unavailable/);assert.equal(env.stats().stopped,1);}finally{env.restore();}
});
