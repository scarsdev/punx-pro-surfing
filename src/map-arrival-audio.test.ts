import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INITIAL_BREAK_IDS} from './initial-breaks';
import {createMapArrivalAudio,MAP_ARRIVAL_AUDIO} from './map-arrival-audio';

function setup(deferred=false){
 let time=0,release=()=>{};
 const loading=deferred?new Promise<void>(resolve=>{release=resolve;}):Promise.resolve();
 const sources:Array<{stopped:boolean;onended:(()=>void)|null;buffer:unknown}>=[];
 const ctx={state:'running',destination:{},resume:async()=>{},close:async()=>{},
  createGain:()=>({gain:{value:1},connect(){},disconnect(){}}),
  createBufferSource(){const source={buffer:null,stopped:false,onended:null as (()=>void)|null,connect(){},disconnect(){},start(){},stop(){this.stopped=true;}};sources.push(source);return source;},
 };
 const audio=createMapArrivalAudio({now:()=>time,createContext:()=>ctx as unknown as AudioContext,loadBuffer:async(_ctx,url)=>{await loading;return {duration:1.5,url} as unknown as AudioBuffer;}});
 return {audio,sources,release,setTime:(value:number)=>{time=value;}};
}
test('all seven callouts exist as real WAV audio assets',()=>{
 assert.equal(Object.keys(MAP_ARRIVAL_AUDIO).length,7);
 for(const url of Object.values(MAP_ARRIVAL_AUDIO)){
  const bytes=readFileSync(new URL('../public'+url,import.meta.url));
  assert.equal(bytes.subarray(0,4).toString(),'RIFF');assert.ok(bytes.length>1000);
 }
});
test('each destination speaks only on arrival, once, at its original speed',async()=>{
 for(const id of Object.keys(MAP_ARRIVAL_AUDIO) as Array<keyof typeof MAP_ARRIVAL_AUDIO>){
  const h=setup();await h.audio.prepare(id);assert.equal(h.sources.length,0);
  h.audio.arrive(id);h.audio.arrive(id);assert.equal(h.sources.length,1);assert.equal(h.audio.status.lastDestination,id);
  h.sources[0].onended?.();h.audio.arrive(id);assert.equal(h.sources.length,1);
 }
});
test('redirect ignores old arrivals and interrupts an already-speaking name',async()=>{
 const h=setup();await h.audio.prepare('jbay');await h.audio.prepare('snapper');
 h.audio.arrive('jbay');assert.equal(h.sources.length,0);
 h.audio.arrive('snapper');assert.equal(h.sources.length,1);
 await h.audio.prepare('hts');assert.equal(h.sources[0].stopped,true);
 h.audio.arrive('hts');assert.equal(h.audio.status.lastDestination,'hts');
});
test('arrival during loading waits for its buffer; cancelled or overdue names never play',async()=>{
 const h=setup(true),prepared=h.audio.prepare('cloudbreak');h.audio.arrive('cloudbreak');h.release();await prepared;
 assert.equal(h.sources.length,1);
 const late=setup(true),pending=late.audio.prepare('teahupoo');late.audio.arrive('teahupoo');late.setTime(900);late.release();await pending;assert.equal(late.sources.length,0);
 for(const action of ['stop','mute','dispose'] as const){
  const cancelled=setup(true),pending=cancelled.audio.prepare('wave-pool');cancelled.audio.arrive('wave-pool');
  if(action==='mute')cancelled.audio.setMuted(true);else cancelled.audio[action]();
  cancelled.release();await pending;assert.equal(cancelled.sources.length,0);
 }
});

test('new destinations cancel the previous voice without announcing another break',async()=>{
 for(const id of INITIAL_BREAK_IDS){
  const h=setup();await h.audio.prepare('jbay');h.audio.arrive('jbay');
  assert.equal(h.sources.length,1);
  await h.audio.prepare(id);h.audio.arrive(id);
  assert.equal(h.sources[0].stopped,true);assert.equal(h.sources.length,1);
 }
});
