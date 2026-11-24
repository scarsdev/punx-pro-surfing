import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {rollEncounters,stepEncounters,type Encounter,type Species,type WildlifeRider} from './wildlife';
import {applyEncounterFrame,encounterFrame,encounterFromFrame,readWildlifeFrame,wildlifeFrameKey,type WildlifeFrame} from './wildlife-replay';
import {createSessionReplay,sampleSessionReplay,type SessionReplayFrame} from './session-replay';
import {makeStoredClip,prepareLibrary} from './clip-store';

// The view's mist puffs are drawn on a canvas: enough of one for node.
(globalThis as {document?:unknown}).document??={createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillStyle:''})})};
const {createWildlifeView}=await import('./wildlife-view');

/** A face that moves with the wave's clock (the view draws on whatever surface it's given). */
const surfaceAt=(t:number)=>(x:number,u:number)=>[x,4*u+.05*Math.sin(t+x*.1),-6*u+.4*t] as const;
/** A ride past one `species` at 12 m/s, 60 frames a second, recorded as the game does (main.ts: the tape's `world`);
 * `spray` throws a lip move's spray from 12 m short of it. The live view's top-level objects every frame, to compare. */
function ride(species:Species,seconds:number,spray=false){
 const list=rollEncounters('jbay',0,()=>.5,Infinity,species),live=createWildlifeView(new T.Group());
 const tape=createSessionReplay({seconds:60,fps:60}),drawn=new Map<number,{position:T.Vector3;quaternion:T.Quaternion;visible:boolean}[]>();
 const r:WildlifeRider={x:0,u:.2,grounded:true,riding:true,airHeight:0};
 for(let i=0;i<=seconds*60;i++){
  const t=i/60;r.x=12*t;r.lipMove=spray&&list[0].x-r.x<12;
  if(i)stepEncounters(list,r,1/60);live.update(list,1/60,surfaceAt(t));
  const frame:SessionReplayFrame={time:t,worldTime:t,pose:new Float32Array([t]),target:[r.x,0,0],heading:0,waterLevel:0,world:{wildlife:live.frame()}};
  assert.ok(tape.record(frame));
  drawn.set(i,live.group.children.map(c=>({position:c.position.clone(),quaternion:c.quaternion.clone(),visible:c.visible})));
 }
 // Saved as a clip and loaded back, as the studio does.
 const clip=prepareLibrary({clips:[makeStoredClip(tape.captureRecent('Kayakers',seconds)!.frames,'Kayakers','manual')],projects:[]}).clips[0];
 return {list,live,clip,drawn};
}
const close=(a:T.Vector3,b:T.Vector3,within:number)=>a.distanceTo(b)<=within;

test('a saved replay draws the kayakers where and as they were: paddling, sprayed, sinking, gone',()=>{
 const {list,clip,drawn}=ride('kayak',15,true);
 assert.equal(list[0].how,'spray','the ride sprays them');
 const replay=createWildlifeView(new T.Group());
 let checked=0,sinking=0;
 for(const [i,live] of drawn){
  if(i%7)continue;
  const s=sampleSessionReplay(clip.frames,i/60)!;
  replay.replay(readWildlifeFrame(s.a.world),readWildlifeFrame(s.b.world),s.mix,surfaceAt(s.worldTime));
  assert.equal(replay.group.visible,true);
  const shown=replay.group.children;assert.equal(shown.length,live.length,'the same boat, ring and spray');
  shown.forEach((c,k)=>{
   assert.equal(c.visible,live[k].visible,`frame ${i}: object ${k} shown as live`);
   if(!c.visible)return;
   assert.ok(close(c.position,live[k].position,.01),`frame ${i}: object ${k} at ${c.position.toArray()} live ${live[k].position.toArray()}`);
   assert.ok(c.quaternion.angleTo(live[k].quaternion)<.01,`frame ${i}: object ${k} turned as live`);
  });
  // (The whales' splash, whale-splash.ts, shares the group: the boat is the first of the rest.)
  const boat=shown.find(c=>!c.name.startsWith('Whale splash'))!;
  if(readWildlifeFrame(s.a.world)!.list[0].how==='spray'&&boat.visible)sinking++;
  checked++;
 }
 assert.ok(checked>100&&sinking>5,`checked ${checked} frames, ${sinking} sinking`);
 // Then gone under, as live.
 const end=sampleSessionReplay(clip.frames,15)!;replay.replay(readWildlifeFrame(end.a.world),undefined,0,surfaceAt(15));
 assert.equal(replay.group.children.find(c=>!c.name.startsWith('Whale splash'))!.visible,false);
});

test('between two recorded frames a moving hurdle is eased, its state taken from the first',()=>{
 const {clip}=ride('kook',4);
 const a=clip.frames[120],b=clip.frames[121],fa=readWildlifeFrame(a.world)!,fb=readWildlifeFrame(b.world)!;
 assert.ok(fb.list[0].x>fa.list[0].x,'the kook surfs on down the line');
 const e=encounterFromFrame(fa.list[0]);applyEncounterFrame(e,fa.list[0],fb.list[0],.5);
 assert.ok(Math.abs(e.x-(fa.list[0].x+fb.list[0].x)/2)<1e-9&&Math.abs(e.u-(fa.list[0].u+fb.list[0].u)/2)<1e-9);
 assert.equal(e.warned,!!fa.list[0].warned);
 // Across a cut (another wave's frame next) nothing is eased.
 applyEncounterFrame(e,fa.list[0],undefined,.5);assert.equal(e.x,fa.list[0].x);
});

test('frames are small, JSON-safe and carry every state the view draws',()=>{
 const list=rollEncounters('jbay',0,()=>.5,Infinity,'jellyfish'),[e]=list;
 e.warned=e.done=e.rewarded=e.hit=true;e.how='air';e.members[2].stung=true;e.breach=1.23456;
 const f=encounterFrame(e,3.21,4.5),back=JSON.parse(JSON.stringify(f));
 assert.deepEqual(back,f);
 const again:Encounter=encounterFromFrame(back);applyEncounterFrame(again,back,undefined,0);
 for(const k of ['id','species','speed','warned','done','rewarded','hit','how'] as const)assert.equal(again[k],e[k],k);
 assert.ok(Math.abs(again.x-e.x)<1e-3&&Math.abs(again.u-e.u)<1e-5&&Math.abs(again.breach-e.breach)<1e-3);
 assert.deepEqual(again.members.map(m=>!!m.stung),e.members.map(m=>!!m.stung));
 assert.deepEqual(again.members.map(m=>m.phase.toFixed(4)),e.members.map(m=>m.phase.toFixed(4)));
 assert.deepEqual([f.warnedAt,f.doneAt],[3.21,4.5]);
 // A fresh kayak: nothing yet happened to it, so nothing more than where it is.
 const [k]=rollEncounters('jbay',0,()=>.5,Infinity,'kayak'),frame:WildlifeFrame={wave:1,time:0,list:[encounterFrame(k,-1,-1)]};
 assert.ok(JSON.stringify(frame).length<160,JSON.stringify(frame));
 assert.notEqual(wildlifeFrameKey(frame),wildlifeFrameKey({...frame,wave:2}),'the next wave is built again');
 const [other]=rollEncounters('jbay',0,()=>.25,Infinity,'kayak');
 assert.notEqual(wildlifeFrameKey(frame),wildlifeFrameKey({...frame,list:[encounterFrame(other,-1,-1)]}),'so is another visit\'s wave of the same number');
});

test('clips saved before encounters were recorded play without them',()=>{
 assert.equal(readWildlifeFrame(undefined),undefined);
 assert.equal(readWildlifeFrame({settings:{height:3}}),undefined);
 assert.equal(readWildlifeFrame({wildlife:{wave:1,time:0,list:[]}}),undefined);
 const view=createWildlifeView(new T.Group());view.replay(undefined,undefined,0,surfaceAt(0));
 assert.equal(view.group.visible,false);
});
