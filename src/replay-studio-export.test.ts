import test from 'node:test';
import assert from 'node:assert/strict';
import {exportReplayFilm,replayExportBitrate,replayExportExtension,replayExportSupport} from './replay-studio-export';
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
test('MP4 (H.264 + AAC, which every editor opens) is chosen wherever the browser records it',()=>{
 const env=environment();try{(globalThis as any).MediaRecorder.isTypeSupported=(type:string)=>type.startsWith('video/mp4;codecs=avc1,');
  assert.equal(replayExportSupport(),'video/mp4;codecs=avc1,mp4a.40.2');assert.equal(replayExportExtension('video/mp4;codecs=avc1,mp4a.40.2'),'mp4');assert.equal(replayExportExtension('video/webm;codecs=vp8,opus'),'webm');}finally{env.restore();}
});
test('the bitrate follows the canvas: about 22 Mb/s at 1080p, never under 16 or over 80',()=>{
 assert.ok(Math.abs(replayExportBitrate(1920,1080)-22.4e6)<.1e6);assert.equal(replayExportBitrate(640,360),16e6);assert.equal(replayExportBitrate(7680,4320),80e6);assert.equal(replayExportBitrate(0,0),replayExportBitrate(1920,1080));
});
test('game sound is scheduled on the audio clock and the picture follows that clock into the film',async()=>{
 const env=environment();let options:any,started:number[][]=[],gains:number[]=[];
 const zero=performance.now()/1000;
 class Running {state='running';get currentTime(){return performance.now()/1000-zero;}async resume(){}async close(){}
  createGain(){const g={gain:{value:1,setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}};gains.push(0);return g;}
  createBufferSource(){return {playbackRate:{value:1},connect(){},disconnect(){},start:(...a:number[])=>started.push(a),stop(){}};}
  createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[{stop(){}}]}};}}
 const Recorder=(globalThis as any).MediaRecorder;
 class Capturing extends Recorder {constructor(_:unknown,o:unknown){super();options=o;}}
 Object.assign(globalThis,{AudioContext:Running,MediaRecorder:Capturing});
 try{
  const renders:number[]=[],buffer={} as AudioBuffer;
  await exportReplayFilm({canvas:Object.assign(env.canvas,{width:1920,height:1080}),duration:.15,render:t=>renders.push(t),signal:new AbortController().signal,
   sound:{volume:.8,segments:[{at:0,clipId:'a',offset:1,duration:.15,rate:1,buffer},{at:.1,clipId:'b',offset:0,duration:.1,rate:.5,buffer}]}});
  assert.equal(started.length,2);
  // Both shots land on one timeline: the second starts .1 s after the first, wherever the clock was.
  assert.ok(Math.abs(started[1][0]-started[0][0]-.1)<1e-9);
  assert.equal(options.audioBitsPerSecond,256000);assert.ok(Math.abs(options.videoBitsPerSecond-22.4e6)<.1e6);
  assert.equal(renders.at(-1),.15);assert.ok(renders.every((v,i)=>i===0||v>=renders[i-1]));
 }finally{env.restore();}
});
