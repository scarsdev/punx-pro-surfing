import test from 'node:test';
import assert from 'node:assert/strict';
import {createMapFlightAudio,MAP_FLIGHT_AUDIO_VARIANTS} from './map-flight-audio';

function setup(deferred=false){
 let time=0,release:()=>void=()=>{};
 const loading=deferred?new Promise<void>(resolve=>{release=resolve;}):Promise.resolve();
 const sources:Array<{playbackRate:{value:number};startArgs:number[];stopTimes:number[];disconnected:boolean;onended?:()=>void}>=[];
 const ctx={state:'running',currentTime:10,destination:{},closed:false,
  resume:async()=>{},close:async()=>{ctx.closed=true;},
  createBufferSource(){
   const source={buffer:null,playbackRate:{value:1},startArgs:[] as number[],stopTimes:[] as number[],disconnected:false,
    start(...args:number[]){this.startArgs=args;},stop(at=ctx.currentTime){this.stopTimes.push(at);},
    connect(){},disconnect(){this.disconnected=true;},onended:undefined as undefined|(()=>void)};
   sources.push(source);return source;
  },
  createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}),
 };
 const audio=createMapFlightAudio(MAP_FLIGHT_AUDIO_VARIANTS,{
  now:()=>time,createContext:()=>ctx as unknown as AudioContext,
  loadBuffer:async(_ctx,url)=>{await loading;return {duration:MAP_FLIGHT_AUDIO_VARIANTS.find(v=>v.url===url)!.duration} as AudioBuffer;},
 });
 return {audio,ctx,sources,release,setTime:(ms:number)=>{time=ms;}};
}

test('short, medium and long flights end at the icon deadline with minimal pitch correction',async()=>{
 for(const ms of [1440,1740,2300,3000]){
  const h=setup();await h.audio.play(ms);
  assert.equal(h.sources.length,1);
  assert.ok(Math.abs(h.sources[0].stopTimes[0]-(10+ms/1000))<.00001);
  assert.ok(h.audio.status.rate>.93&&h.audio.status.rate<1.07);
  h.audio.dispose();
 }
});
test('redirect stops the old engine before starting the new flight',async()=>{
 const h=setup();await h.audio.play(3000);await h.audio.play(1440);
 assert.equal(h.sources.length,2);assert.equal(h.sources[0].disconnected,true);
 assert.equal(h.sources[0].stopTimes.at(-1),10);
 h.sources[0].onended?.();assert.equal(h.audio.status.playing,true);
 h.sources[1].onended?.();assert.equal(h.audio.status.playing,false);
});
test('an async load follows only the latest flight and skips elapsed audio',async()=>{
 const h=setup(true),old=h.audio.play(3000),latest=h.audio.play(1440);
 h.setTime(200);h.release();await Promise.all([old,latest]);
 assert.equal(h.sources.length,1);assert.equal(h.audio.status.durationMs,1440);
 assert.ok(Math.abs(h.sources[0].startArgs[1]-.2)<.00001);
 assert.ok(Math.abs(h.sources[0].stopTimes[0]-11.24)<.00001);
});
test('late loading never plays an engine after arrival',async()=>{
 const h=setup(true),pending=h.audio.play(1440);h.setTime(4000);h.release();await pending;
 assert.equal(h.sources.length,0);assert.equal(h.audio.status.pending,false);
});
test('mute, leaving the map and disposal cancel both active and pending playback',async()=>{
 for(const action of ['mute','stop','dispose'] as const){
  const h=setup(true),pending=h.audio.play(3000);
  if(action==='mute')h.audio.setMuted(true);else h.audio[action]();
  h.release();await pending;assert.equal(h.sources.length,0);
 }
 const h=setup();await h.audio.play(3000);h.audio.setMuted(true);
 assert.equal(h.sources[0].disconnected,true);await h.audio.play(1440);assert.equal(h.sources.length,1);
 h.audio.setMuted(false);assert.equal(h.audio.status.playing,false);
 await h.audio.play(1440);assert.equal(h.sources.length,2);h.audio.dispose();assert.equal(h.ctx.closed,true);
});
