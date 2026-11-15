import test from 'node:test';
import assert from 'node:assert/strict';
import {INITIAL_BREAK_IDS,INITIAL_BREAKS} from './initial-breaks';
import {AUDIO_EVENTS,AUDIO_STORAGE_KEY,refreshAudioAssignments,validateAssignments,setLiveAudioLevel,clearLiveAudioLevels,type AudioAssignments} from './audio-allocations';
import {mapAnnouncementEvent} from './map-announcement-events';
import {createMapArrivalAudio} from './map-arrival-audio';

const clip='/audio/arcade/locations/jbay.wav';
async function withAssignments(assignments:AudioAssignments,run:()=>Promise<void>){
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 refreshAudioAssignments();
 try{await run();}finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else Reflect.deleteProperty(globalThis,'localStorage');refreshAudioAssignments();}
}
function harness(decode=async()=>({duration:3}) as AudioBuffer){
 const sources:Array<{buffer:AudioBuffer|null;stopped:boolean;starts:number[][];onended:(()=>void)|null}>=[],gains:Array<{value:number}>=[];
 const context={state:'running',currentTime:10,destination:{},resume:async()=>{},close:async()=>{},decodeAudioData:decode,
  createGain(){const gain={value:1};gains.push(gain);return {gain,connect(){},disconnect(){}};},
  createBufferSource(){const source={buffer:null,stopped:false,starts:[] as number[][],onended:null as (()=>void)|null,connect(){},disconnect(){},start(...args:number[]){this.starts.push(args);},stop(){this.stopped=true;}};sources.push(source);return source;},
 };
 let now=0;const audio=createMapArrivalAudio({createContext:()=>context as unknown as AudioContext,now:()=>now});
 return {audio,sources,gains,setTime:(value:number)=>{now=value;}};
}
async function withFetch(run:(requests:string[])=>Promise<void>){
 const original=globalThis.fetch,requests:string[]=[];
 globalThis.fetch=async url=>{requests.push(String(url));return new Response(new ArrayBuffer(1));};
 try{await run(requests);}finally{globalThis.fetch=original;}
}

test('each new location has one assignable Map & travel name announcement',()=>{
 for(const id of INITIAL_BREAK_IDS){
  const matches=AUDIO_EVENTS.filter(e=>e.id===mapAnnouncementEvent(id));assert.equal(matches.length,1);
  assert.equal(matches[0].category,'Map & travel');assert.ok(matches[0].name.includes(INITIAL_BREAKS[id].name));assert.equal(matches[0].defaultClip,undefined);
  const assignment={[matches[0].id]:{clip:'upload:spoken-'+id,volume:.65,offsetSeconds:-.2}};
  assert.deepEqual(validateAssignments(assignment),assignment);
 }
 assert.equal(new Set(AUDIO_EVENTS.map(e=>e.id)).size,AUDIO_EVENTS.length);
});

test('all ten assigned names play once on arrival with their own volume and cached decode',()=>withFetch(async requests=>{
 const assignments=Object.fromEntries(INITIAL_BREAK_IDS.map((id,i)=>[mapAnnouncementEvent(id),{clip,volume:.2+i*.05}]));
 await withAssignments(assignments,async()=>{
  for(const [i,id] of INITIAL_BREAK_IDS.entries()){
   const h=harness();await h.audio.prepare(id);assert.equal(h.sources.length,0);
   h.audio.arrive(id);h.audio.arrive(id);assert.equal(h.sources.length,1);assert.equal(h.audio.status.lastDestination,id);
   assert.equal(h.gains[0].value,.9);assert.equal(h.gains[1].value,.2+i*.05);
   await h.audio.prepare(id);h.audio.arrive(id);assert.equal(h.sources.length,2);assert.equal(h.sources[0].stopped,true);
   h.audio.dispose();
  }
 });assert.equal(requests.length,INITIAL_BREAK_IDS.length);assert.ok(requests.every(url=>url===clip));
}));

test('new names respect start offsets and live trim without changing the map envelope',()=>withFetch(async()=>{
 const event=mapAnnouncementEvent('temae');
 await withAssignments({[event]:{clip,volume:.4,offsetSeconds:.3}},async()=>{
  const h=harness();try{await h.audio.prepare('temae');h.audio.arrive('temae');assert.deepEqual(h.sources[0].starts,[[10.3,0]]);
   setLiveAudioLevel(event,0);assert.equal(h.gains[1].value,0);
   setLiveAudioLevel(event,.8);assert.equal(h.gains[1].value,.8);assert.equal(h.gains[0].value,.9);
  }finally{h.audio.dispose();clearLiveAudioLevels([event]);}
 });
}));

test('unassigned, explicitly silent and missing-upload names do not fetch or play a substitute',()=>withFetch(async requests=>{
 for(const assignment of [undefined,{clip:null,volume:1},{clip:'upload:missing-recording',volume:1}]){
  await withAssignments(assignment?{[mapAnnouncementEvent('temae')]:assignment}:{},async()=>{
   const h=harness();await h.audio.prepare('temae');h.audio.arrive('temae');assert.equal(h.sources.length,0);assert.equal(h.audio.status.pending,false);h.audio.dispose();
  });
 }assert.deepEqual(requests,[]);
}));

test('rapid redirects and stop, mute or dispose cancel pending assigned names',()=>withFetch(async()=>{
 await withAssignments({[mapAnnouncementEvent('temae')]:{clip,volume:1}},async()=>{
  for(const action of ['redirect','stop','mute','dispose'] as const){
   let release!:()=>void,started!:()=>void;const decoded=new Promise<void>(resolve=>{release=resolve;}),loading=new Promise<void>(resolve=>{started=resolve;});
   const h=harness(async()=>{started();await decoded;return {duration:3} as AudioBuffer;});
   const pending=h.audio.prepare('temae');h.audio.arrive('temae');await loading;
   if(action==='redirect'){await h.audio.prepare('nias');h.audio.arrive('nias');}else if(action==='mute')h.audio.setMuted(true);else h.audio[action]();
   release();await pending;assert.equal(h.sources.length,0,action);h.audio.dispose();
  }
 });
}));

test('late decoding never speaks a stale selected name',()=>withFetch(async()=>{
 await withAssignments({[mapAnnouncementEvent('pipeline')]:{clip,volume:1}},async()=>{
  let release!:()=>void,started!:()=>void;const decoded=new Promise<void>(r=>{release=r;}),loading=new Promise<void>(r=>{started=r;});
  const h=harness(async()=>{started();await decoded;return {duration:3} as AudioBuffer;});
  const pending=h.audio.prepare('pipeline');h.audio.arrive('pipeline');await loading;h.setTime(900);release();await pending;assert.equal(h.sources.length,0);h.audio.dispose();
 });
}));
