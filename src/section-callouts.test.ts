import test from 'node:test';
import assert from 'node:assert/strict';
import {AUDIO_EVENTS,AUDIO_STORAGE_KEY,refreshAudioAssignments} from './audio-allocations';
import {PACING_EVENTS} from './break-pacing';
import {breakPosition,createBreakProfile,setBreakVariant,type BreakId} from './break-profile';
import {SECTION_CALLS,SECTION_CALL_CATEGORY,SUPER_WEDGE_CALL,SUPER_WEDGE_LANDED_CALL,sectionCallEvent,type SectionCall,WAIMEA_SHOREY_CALL} from './section-call-events';
import {SECTION_CALL,createSectionCaller,randomSections} from './section-callouts';
import {SURF_ACTION_SOUNDS,createSurfActionAudio} from './surf-action-audio';
import {ridingDefaults} from './wave';

test('one assignable commentator call per kind of section, every pool kind included',()=>{
 const calls=AUDIO_EVENTS.filter(e=>e.category===SECTION_CALL_CATEGORY&&e!==SUPER_WEDGE_CALL&&e!==SUPER_WEDGE_LANDED_CALL&&e!==WAIMEA_SHOREY_CALL);
 // (And Waimea's shorey, made it out of the shorebreak's barrel before it closed out: waimea-shorey.ts.)
 assert.ok(AUDIO_EVENTS.includes(WAIMEA_SHOREY_CALL)&&/Silent until assigned/.test(WAIMEA_SHOREY_CALL.note??''));
 assert.equal(calls.length,Object.keys(SECTION_CALLS).length);
 // (And Waimea's Super Wedge call, as its speed pad is ridden over: super-wedge.ts.)
 assert.ok(AUDIO_EVENTS.includes(SUPER_WEDGE_LANDED_CALL)&&/Silent until assigned/.test(SUPER_WEDGE_LANDED_CALL.note??''));
 assert.ok(AUDIO_EVENTS.includes(SUPER_WEDGE_CALL)&&/Super Wedge/.test(SUPER_WEDGE_CALL.note??'')&&/Silent until assigned/.test(SUPER_WEDGE_CALL.note??''));
 for(const kind of [...Object.keys(PACING_EVENTS),'crumble','reform','closeout','race','fat'] as SectionCall[])
  assert.ok(calls.some(e=>e.id===sectionCallEvent(kind)&&/ · call$/.test(e.name)&&/Silent until assigned/.test(e.note??'')),kind);
 assert.equal(sectionCallEvent('doubleUp'),'section-call:double-up');
});

test('each wave lists the sections that formed at random, in order down the line',()=>{
 const seen=new Set<SectionCall>();
 for(const id of ['snapper','jbay','sunset','macaronis','skeleton-bay','g-land'] as BreakId[])for(let variant=1;variant<=40;variant++){
  const p=createBreakProfile(id,1);setBreakVariant(p,variant);const list=randomSections(p);
  for(let i=1;i<list.length;i++)assert.ok(list[i].start>=list[i-1].start,`${id} wave ${variant}: in order`);
  for(const s of list){seen.add(s.kind);assert.ok(Number.isFinite(s.start)&&s.end>s.start,`${id}: ${s.kind} spans the wave`);}
  setBreakVariant(p,0);
 }
 for(const kind of ['wedge','doubleUp','mush','speed','crumble','reform','barrel','narrow','closeout','race','fat'] as SectionCall[])assert.ok(seen.has(kind),`${kind} comes up`);
});

/** Ride a whole wave down the line at a steady speed, calling as the game does each step. */
function ride(id:BreakId,variant:number,speed=10){
 // (The caller also lists the wave's sections down the line, off the seabed: given its settings.)
 const p=createBreakProfile(id,1);setBreakVariant(p,variant);const s={...ridingDefaults,profile:p},list=randomSections(p,s),caller=createSectionCaller();
 const calls:{kind:SectionCall;x:number;time:number}[]=[],dt=1/60;
 for(let time=0,x=breakPosition(p,0);x<breakPosition(p,1);time+=dt,x+=speed*dt){const kind=caller.step({x,velocityAlong:speed,reason:''},time,s);if(kind)calls.push({kind,x,time});}
 setBreakVariant(p,0);return {list,calls};
}

test('each section is called once, in order, about three seconds before the rider reaches it, and calls never cut each other off',()=>{
 let called=0,sections=0;
 for(const [id,variant] of [['macaronis',3],['macaronis',8],['sunset',5],['jbay',2],['g-land',4]] as [BreakId,number][]){
  const speed=10,{list,calls}=ride(id,variant,speed);let index=-1;
  for(const c of calls){
   // The next section down the line it can be, called lead..late seconds ahead.
   const at=list.findIndex((o,i)=>i>index&&o.kind===c.kind&&(o.start-c.x)/speed<=SECTION_CALL.lead+1e-9&&(o.start-c.x)/speed>=SECTION_CALL.late-1e-9);
   assert.ok(at>index,`${id} wave ${variant}: ${c.kind} called ahead of it, in order, once`);index=at;
  }
  for(let i=1;i<calls.length;i++)assert.ok(calls[i].time-calls[i-1].time>=SECTION_CALL.gap-1e-9,`${id}: a call never cuts off the last`);
  called+=calls.length;sections+=list.filter(o=>o.start>breakPosition(createBreakProfile(id,1),0)+SECTION_CALL.lead*speed).length;
 }
 assert.ok(called>=sections*.75,`most sections get their call (${called}/${sections})`);
});

test('no calls when disabled, on the secret wave, stalled, cutting back or wiped out; a new wave starts over',()=>{
 const p=createBreakProfile('macaronis',1);setBreakVariant(p,8);const s={...ridingDefaults,profile:p},first=randomSections(p)[0],caller=createSectionCaller();
 const x=first.start-2*10,rider={x,velocityAlong:10,reason:''};
 assert.equal(caller.step(rider,0,s,false),null,'disabled');
 assert.equal(caller.step(rider,0,{...s,secret:{origin:0} as never}),null,'secret wave');
 assert.equal(caller.step({...rider,velocityAlong:0},0,s),null,'stalled');
 assert.equal(caller.step({...rider,velocityAlong:-6},0,s),null,'cutting back');
 assert.equal(caller.step({...rider,reason:'wipeout'},0,s),null,'wiped out');
 assert.equal(caller.step(rider,0,s),first.kind,'riding toward it');
 assert.equal(caller.step(rider,5,s),null,'only once');
 setBreakVariant(p,9);const next=randomSections(p)[0];
 assert.equal(caller.step({...rider,x:next.start-2*10},9,s),next.kind,'the next wave is called afresh');
 caller.reset();assert.equal(caller.step({...rider,x:next.start-2*10},20,s),next.kind,'and a new ride re-arms it');
 setBreakVariant(p,0);
});

test('a call plays its recording on its own voice: tricks and calls never cut each other off; mute, hiding and silence hold',async()=>{
 const oldStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),oldAudio=Object.getOwnPropertyDescriptor(globalThis,'Audio');
 const played:{paused:boolean;url:string}[]=[];
 class Media{paused=true;volume=1;onended=null;constructor(public url:string){played.push(this);}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}}
 const assignments={[sectionCallEvent('wedge')]:{clip:SURF_ACTION_SOUNDS.landing.url,volume:1},[sectionCallEvent('speed')]:{clip:SURF_ACTION_SOUNDS.score.url,volume:1},'trick:backflip':{clip:SURF_ACTION_SOUNDS.hiddenPath.url,volume:1}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>key===AUDIO_STORAGE_KEY?JSON.stringify(assignments):null}});
 Object.defineProperty(globalThis,'Audio',{configurable:true,value:Media});refreshAudioAssignments();
 const audio=createSurfActionAudio();
 try{
  audio.sectionCall('wedge');assert.equal(played.length,1);assert.equal(played[0].url,SURF_ACTION_SOUNDS.landing.url);
  audio.scorePopup({points:500,status:'banked',kind:'air',rotation:0,name:'Backflip'} as never);
  audio.sectionCall('mush');assert.equal(played.length,1,'unassigned: silent');
  audio.sectionCall('speed');assert.equal(played.length,2);assert.ok(played[0].paused&&!played[1].paused,'a new call replaces the last');
  const before=played.length;audio.aerialStep({flightTime:0,rotationDegrees:0,specialId:null,grabId:null,phase:'flight',fire:false,landings:0,perfect:false,shoveit:false,rodeo:false,superman:false},{flightTime:.1,rotationDegrees:0,specialId:'backflip',grabId:null,phase:'flight',fire:false,landings:0,perfect:false,shoveit:false,rodeo:false,superman:false});
  assert.equal(played.length,before+1);assert.ok(!played[1].paused,'a trick sound leaves the call playing');
  audio.sectionCall('wedge');assert.ok(!played[before].paused,'and a call leaves the trick sound playing');
  audio.setMuted(true);assert.ok(played.every(p=>p.paused));const muted=played.length;audio.sectionCall('wedge');assert.equal(played.length,muted,'muted');
  audio.setMuted(false);audio.update(true);audio.sectionCall('wedge');assert.equal(played.length,muted,'hidden');
 }finally{
  audio.dispose();if(oldStorage)Object.defineProperty(globalThis,'localStorage',oldStorage);else Reflect.deleteProperty(globalThis,'localStorage');
  if(oldAudio)Object.defineProperty(globalThis,'Audio',oldAudio);else Reflect.deleteProperty(globalThis,'Audio');refreshAudioAssignments();
 }
});
