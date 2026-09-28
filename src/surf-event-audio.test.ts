import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR_LANDING_CROSSFADE_SECONDS,createRideAudio} from './ride-audio';
import {createBarrelAudio} from './barrel-audio';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {defaults,peelPosition,waveLifecycle} from './wave';
import {createBarrelState,stepBarrel} from './surf-barrel';

class Param {
 value=1;events:{kind:string;value?:number;at:number}[]=[];
 setValueAtTime(value:number,at:number){this.value=value;this.events.push({kind:'set',value,at});}
 linearRampToValueAtTime(value:number,at:number){this.events.push({kind:'ramp',value,at});}
 cancelAndHoldAtTime(at:number){this.events.push({kind:'hold',at});}
 cancelScheduledValues(at:number){this.events.push({kind:'cancel',at});}
}
class Gain {gain=new Param();disconnected=false;connect(){}disconnect(){this.disconnected=true;}}
class Source {
 buffer:{duration:number}|null=null;loop=false;onended:(()=>void)|null=null;
 at=-1;stops:number[]=[];disconnected=false;output?:Gain;
 connect(output:Gain){this.output=output;}disconnect(){this.disconnected=true;}
 start(at=0){this.at=at;}stop(at=0){this.stops.push(at);}
}
async function withAudio(run:(h:{audio:ReturnType<typeof createRideAudio>;context:Context;ready:()=>Promise<void>})=>Promise<void>){
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 class MockContext extends Context {}
 globalThis.AudioContext=MockContext as unknown as typeof AudioContext;
 globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createRideAudio('ride-start','ride-loop',{launchUrl:'launch',windUrl:'wind'});
 // Unlock without an active ride: loading alone must never make sound.
 const ready=audio.unlock();const context=Context.latest;
 try {await run({audio,context,ready:()=>ready});}
 finally {audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
}
class Context {
 static latest:Context;
 state='suspended';destination={};currentTime=10;sources:Source[]=[];gains:Gain[]=[];
 constructor(){Context.latest=this;}
 createGain(){const gain=new Gain();this.gains.push(gain);return gain;}
 createBufferSource(){const source=new Source();this.sources.push(source);return source;}
 async decodeAudioData(){return {duration:2};}
 async resume(){this.state='running';}async suspend(){this.state='suspended';}async close(){this.state='closed';}
}

test('launch starts two cues once; touchdown crossfades wind only against the ride bed on one clock',async()=>{
 await withAudio(async({audio,context,ready})=>{
  await ready();assert.equal(context.sources.length,0);audio.update(true,false);
  context.currentTime=12;audio.update(true,false,true);
  const [start,bed,launch,wind]=context.sources;
  assert.equal(launch.at,12);assert.equal(wind.at,launch.at);
  assert.equal(launch.loop,false);assert.equal(wind.loop,true);
  assert.equal(audio.status.airStarts,1);assert.equal(audio.status.windPlaying,true);
  assert.equal(bed.output?.gain.events.at(-1)?.value,.24);
  for(let i=0;i<120;i++)audio.update(true,false,true);
  assert.equal(context.sources.length,4,'frame updates must not stack cues');
  context.currentTime=13;audio.update(true,false,false);
  const fadeEnd=13+AIR_LANDING_CROSSFADE_SECONDS;
  assert.deepEqual(wind.output?.gain.events.at(-1),{kind:'ramp',value:0,at:fadeEnd});
  assert.deepEqual(bed.output?.gain.events.at(-1),{kind:'ramp',value:.6,at:fadeEnd});
  assert.deepEqual(wind.stops,[fadeEnd+.02]);assert.deepEqual(launch.stops,[]);
  assert.deepEqual(start.stops,[]);assert.deepEqual(bed.stops,[]);
  assert.equal(audio.status.windFading,true);
  for(let i=0;i<120;i++)audio.update(true,false,false);
  assert.equal(wind.stops.length,1,'fade must not restart every frame');
  context.currentTime=fadeEnd+.03;assert.equal(audio.status.windPlaying,false);
  wind.onended?.();launch.onended?.();audio.update(true,false,false);
  assert.equal(audio.status.launchPlaying,false);assert.equal(audio.status.windFading,false);
  assert.equal(audio.status.playing,true);
 });
});

test('pause, hidden-tab suspension, mute and reset preserve or stop aerial voices without replay',async()=>{
 await withAudio(async({audio,context,ready})=>{
  await ready();audio.update(true,false,true);
  const wind=context.sources[3];
  audio.update(true,true,true);assert.equal(audio.status.windPlaying,false);
  audio.update(true,false,true);await Promise.resolve();
  assert.equal(audio.status.windPlaying,true);assert.equal(context.sources.length,4);
  audio.setMuted(true);assert.equal(audio.status.windPlaying,false);assert.equal(audio.status.launchPlaying,false);
  audio.setMuted(false);assert.equal(audio.status.windPlaying,true);assert.equal(audio.status.airStarts,1);
  audio.update(true,false,false);audio.update(true,true,false);
  assert.equal(audio.status.windPlaying,false);assert.equal(audio.status.windFading,true);
  audio.reset();assert.equal(wind.stops.at(-1),0);assert.equal(audio.status.windFading,false);
  assert.equal(context.sources.every(s=>s.disconnected),true);
  assert.deepEqual(context.gains[1].gain.events.at(-1),{kind:'set',value:.6,at:context.currentTime});
  audio.update(true,true,true);assert.equal(context.sources.length,4,'paused restart stays silent');
  audio.update(true,false,true);await Promise.resolve();assert.equal(audio.status.airStarts,2);
 });
});

test('rapid relaunch replaces fading wind; wipeout stops all ride and air sounds immediately',async()=>{
 await withAudio(async({audio,context,ready})=>{
  await ready();audio.update(true,false,true);const oldWind=context.sources[3],oldLaunch=context.sources[2];
  context.currentTime=11;audio.update(true,false,false);
  context.currentTime=11.1;audio.update(true,false,true);
  assert.equal(oldWind.stops.at(-1),0);assert.equal(oldLaunch.stops.at(-1),0);
  assert.equal(audio.status.airStarts,2);assert.equal(context.sources.length,6);
  assert.equal(audio.status.windFading,false);
  audio.update(false,false,true);
  assert.equal(audio.status.windPlaying,false);assert.equal(audio.status.launchPlaying,false);
  assert.equal(audio.status.playing,false);assert(context.sources.every(s=>s.disconnected));
 });
});

test('a completed air during loading cannot fire stale takeoff cues when decoding finishes',async()=>{
 await withAudio(async({audio,context,ready})=>{
  audio.update(true,false,true);audio.update(true,false,false);await ready();
  assert.equal(context.sources.length,2);assert.equal(audio.status.airStarts,0);
  audio.update(true,false,true);assert.equal(context.sources.length,4);
  context.sources[2].onended?.();audio.update(true,false,true);
  assert.equal(audio.status.airStarts,1,'one-shot completion must not replay it mid-flight');
 });
});

test('disposing during load prevents late sources and closes the audio context',async()=>{
 await withAudio(async({audio,context,ready})=>{
  audio.update(true,false,true);audio.dispose();await ready();
  assert.equal(context.sources.length,0);assert.equal(context.state,'closed');
 });
});

test('heartbeat loops only in the barrel, shares mute semantics, and restarts cleanly on a new ride',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createBarrelAudio('heartbeat',{loop:true,volume:.28});
 try {
  await audio.unlock();const ctx=Context.latest;assert.equal(ctx.sources.length,0);
  audio.update(true,false);assert.equal(ctx.sources[0].loop,true);assert.equal(ctx.gains[0].gain.value,.28);
  for(let i=0;i<240;i++)audio.update(true,false);assert.equal(audio.status.starts,1);
  audio.update(true,true);assert.equal(audio.status.playing,false);
  audio.update(true,false);await Promise.resolve();assert.equal(audio.status.starts,1);
  audio.setMuted(true);assert.equal(ctx.gains[0].gain.value,0);
  audio.setMuted(false);assert.equal(ctx.gains[0].gain.value,.28);
  audio.update(false,false);assert(ctx.sources[0].disconnected);assert.equal(audio.status.playing,false);
  audio.update(true,false);assert.equal(audio.status.starts,2);
  audio.reset();assert(ctx.sources[1].disconnected);
  audio.update(true,false);assert.equal(audio.status.starts,3);
  audio.dispose();assert(ctx.sources[2].disconnected);
 }finally {audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});

test('failed aerial asset load reports an error and retries without partial or duplicate sources',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;let fail=true;
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async(url:string)=>({ok:!(url==='wind'&&fail),status:404,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createRideAudio('start','bed',{launchUrl:'launch',windUrl:'wind'});
 try {
  audio.update(true,false,true);await audio.unlock();
  assert.equal(audio.status.ready,false);assert.match(audio.status.error,/404/);
  assert.equal(Context.latest.sources.length,0);
  fail=false;await audio.unlock();
  assert.equal(audio.status.ready,true);assert.equal(audio.status.error,'');
  assert.equal(Context.latest.sources.length,4);assert.equal(audio.status.airStarts,1);
 }finally {audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});

test('real wave approach, release, flight and surface landing produce exactly one aerial sound event',async()=>{
 await withAudio(async({audio,context,ready})=>{
  await ready();const time=26.125,dt=1/120,m=startDynamicRide(time,defaults);
  m.u=.202;m.heading=m.course=1.05;m.speed=8.8;
  m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);
  const phases=new Set<string>();let landingFade=false;
  for(let i=0;i<650&&!m.reason;i++){
   stepDynamicRide(m,0,dt,time+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234});
   context.currentTime=10+m.age;const phase=m.aerial.phase;phases.add(phase);
   audio.update(!m.reason&&phase!=='wipeout',false,phase==='launch'||phase==='flight');
   if(phase==='landing'&&m.aerial.time<.1)landingFade ||= audio.status.windFading;
  }
  assert.equal(m.reason,'');assert.equal(m.aerial.landings,1);
  for(const p of ['launch','flight','landing','grounded'])assert(phases.has(p));
  assert.equal(audio.status.airStarts,1);assert.equal(landingFade,true);
  assert.equal(audio.status.windPlaying,false);assert.equal(audio.status.playing,true);
 });
});

test('actual barrel coverage starts heartbeat; a clean exit stops it without a false retrigger',async()=>{
 const oldContext=globalThis.AudioContext,oldFetch=globalThis.fetch;
 globalThis.AudioContext=Context as unknown as typeof AudioContext;
 globalThis.fetch=(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)})) as unknown as typeof fetch;
 const audio=createBarrelAudio('heartbeat',{loop:true,volume:.28});
 try {
  await audio.unlock();const time=26.125,dt=1/120,b=createBarrelState();
  const peel=peelPosition(waveLifecycle(time,defaults).peelTime,defaults),m={x:peel-5,u:.189,course:0,reason:''};
  for(let n=0;n<300;n++){stepBarrel(b,m,dt,time,defaults);audio.update(b.inside&&!m.reason,false);}
  assert.equal(b.inside,true);assert.equal(audio.status.starts,1);assert.equal(audio.status.playing,true);
  m.x=peel+2;
  for(let n=0;n<120;n++){stepBarrel(b,m,dt,time,defaults);audio.update(b.inside&&!m.reason,false);}
  assert.equal(b.completed,1);assert.equal(audio.status.playing,false);assert.equal(audio.status.starts,1);
 }finally {audio.dispose();globalThis.AudioContext=oldContext;globalThis.fetch=oldFetch;}
});
