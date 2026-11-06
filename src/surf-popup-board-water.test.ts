import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,type Object3D} from 'three';
import {breakPeelTime,createBreakProfile,type BreakId} from './break-profile';
import {entryZone} from './surf-entry-zones';
import {ridingDefaults,type WaveSettings} from './wave';
import {breakTravel} from './break-pacing';
import {startV4Ride} from './surf-line-demo';
import {autoPopNow,popupPlaningShare,startPaddleEntry,stepPaddleEntry,ENTRY_PEEL_DELAY,ENTRY_PEEL_LEAD,TAKEOFF_SPOT_SHIFT} from './surf-takeoff';
import {FACE_MAX,faceContact} from './surf-contact';
import {nearestWater} from './surf-water-contact';
import {BOARD,boardBottom,boardWidth} from './surf-board';
import {createSurferLab} from './surfer-lab';

// The board drawn under him (surfer-lab's board group) against the face it rides, the drawn profile's nearest point (not
// the back of the wave over it): the lowest point of its hull (< 0 is in the water) and the station under his back foot
// on the stringer, where the riding contact holds it in.
function hull(board:Object3D,time:number,s:WaveSettings){
 const gap=(x:number,z:number)=>{const p=new Vector3(x,boardBottom(x,z),z).applyQuaternion(board.quaternion).add(board.position),w=nearestWater(p,time,s,0,FACE_MAX);return p.sub(w.position).dot(faceContact(p.x,w.u,time,s).normal);};
 let lowest=Infinity;
 for(let k=0;k<=8;k++){const x=BOARD.tail+.055+(BOARD.length-.11)*k/8,half=boardWidth((x-BOARD.tail)/BOARD.length)*.88;for(const z of [-half,0,half])lowest=Math.min(lowest,gap(x,z));}
 return {lowest,station:gap(-.28,0)};
}
// A drop as the game's (?autoPop=1) takes it at the break's own takeoff spot and entry timing.
function drop(id:BreakId){
 const settings:WaveSettings={...ridingDefaults,profile:createBreakProfile(id,1),waveSpeed:breakTravel(id)??ridingDefaults.waveSpeed};
 const picked=entryZone(settings.profile!,undefined),zone={...picked,x:picked.x+(TAKEOFF_SPOT_SHIFT[id]??0)};
 const origin=40/(settings.waveSpeed/3.6)+29/settings.speed;
 const clock=origin+breakPeelTime(settings.profile!,zone.x-(ENTRY_PEEL_LEAD[id]??16),settings.speed)+(ENTRY_PEEL_DELAY[id]??0);
 const motion=startV4Ride(clock,settings);let time=startPaddleEntry(motion,clock,settings,zone);
 const lab=createSurferLab();lab.visual='procedural';lab.enabled=true;const board=lab.root.children[0];
 const frames:{share:number;phase:string;lowest:number;station:number}[]=[];
 try{
  for(let i=0;i<20*60&&!motion.reason;i++){
   const e=motion.takeoff!;
   stepPaddleEntry(motion,1/60,time,settings,{effort:1,crossShore:.45,rail:0,pop:autoPopNow(motion,time,settings)});time+=1/60;
   lab.update(time,settings,6,.2,0,false,motion);
   if(e.phase==='popup'||e.phase==='riding')frames.push({share:popupPlaningShare(e),phase:e.phase,...hull(board,time,settings)});
   if(e.phase==='riding')break;
  }
 }finally{lab.dispose();}
 return {motion,frames};
}

test('up off the deck the board planes in the water through the drop, at every break, and rides on without dropping in',()=>{
 const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillStyle:''})}),createElementNS:()=>({addEventListener(){},removeEventListener(){}})}});
 try{
  for(const id of ['g-land','waimea','pipeline','teahupoo','snapper','lowers'] as const){
   const {motion,frames}=drop(id),popup=frames.filter(f=>f.phase==='popup'),ride=frames.find(f=>f.phase==='riding');
   assert.equal(motion.reason,'',`${id}: ${motion.reason}`);assert.ok(popup.length>100&&ride,`${id}: the drop rides on (${popup.length} pop-up frames)`);
   // Never lifted clear: some of the hull is in the water on every frame of the pop-up from its handover to the face
   // (it floated up to ~.2 m). (Through the handover this tree's pop-up still carries the board from where it paddled
   // up to the crest's u, off the face between them.)
   const dry=popup.filter(f=>f.share>=1&&f.lowest>0);
   assert.equal(dry.length,0,`${id}: hull clear of the water on ${dry.length} pop-up frames (up to ${Math.max(...dry.map(f=>f.lowest),0).toFixed(3)} m)`);
   // Up on his feet, as riding: the back-foot station at the waterline, not held up (it sat ~.05-.25 m up) or sunk.
   for(const f of popup.filter(f=>f.share>=1))assert.ok(f.station<.03&&f.lowest>-.2,`${id}: back-foot station ${f.station.toFixed(3)} m, lowest ${f.lowest.toFixed(3)} m`);
   // And no drop into the water at the hand-over to riding (it fell up to ~.25 m there).
   const last=popup.at(-1)!;
   assert.ok(Math.abs(ride!.station-last.station)<.03,`${id}: back-foot station ${last.station.toFixed(3)} -> ${ride!.station.toFixed(3)} m at the stand`);
  }
 }finally{if(oldDocument)Object.defineProperty(globalThis,'document',oldDocument);else Reflect.deleteProperty(globalThis,'document');}
});
