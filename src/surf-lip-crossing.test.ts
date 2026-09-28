import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {ridingDefaults,peelPosition,waveLifecycle,sampleTravellingWave,type WaveSettings} from './wave';
import {sweptLipSurfaceContact,sweptBoardLipCrossing,sweptBarrelLipContact} from './surf-water-contact';
import {startDynamicRide} from './surf-dynamics';
import {stepAerial,tryAerialLaunch} from './surf-aerial';

const DT=1/120,TIME=20,rotation=new Quaternion();
const openCrest:WaveSettings={...ridingDefaults,hollow:.1};
function sampledSweep(s:WaveSettings,u:number,above=1,below=-1){
 const x=peelPosition(waveLifecycle(TIME,s).peelTime,s)+6;
 const old=new Vector3(...sampleTravellingWave(x,u,TIME,s));old.y+=above;
 const next=new Vector3(...sampleTravellingWave(x,u,TIME+DT,s));next.y+=below;
 return {old,next};
}
function boardSweep(s:WaveSettings,u:number,above=1,below=-1){
 const {old,next}=sampledSweep(s,u,above,below);
 return sweptBoardLipCrossing(old,next,rotation,rotation,TIME,DT,s);
}

test('a swept point catches the actual thin lip between clear endpoints',()=>{
 const s=structuredClone(openCrest),before=structuredClone(s),{old,next}=sampledSweep(s,.65);
 const hit=sweptLipSurfaceContact(old,next,TIME,DT,s,3/7,5/7);
 assert.ok(hit);assert.ok(hit.fraction>.1&&hit.fraction<.9);
 assert.ok(hit.u>3/7&&hit.u<5/7);assert.ok(hit.normal.y>.5);
 assert.ok(hit.position.distanceTo(old.clone().lerp(next,hit.fraction))<1e-10);
 const sampled=new Vector3(...sampleTravellingWave(hit.position.x,hit.u,TIME+DT*hit.fraction,s));
 assert.ok(hit.position.distanceTo(sampled)<.015,'contact lies on the same sampled water, within strip tessellation error');
 assert.ok(sweptBoardLipCrossing(old,next,rotation,rotation,TIME,DT,s),'the board footprint also intersects the sheet');
 assert.deepEqual(s,before,'classification never reshapes the wave');
});

test('ordinary face crossing, nearby water and a co-moving graze are not lip entries',()=>{
 assert.equal(boardSweep(openCrest,.22),undefined,'normal face lies outside the outer-sheet band');
 assert.equal(boardSweep(openCrest,.65,.3,.15),undefined,'near the lip is not an intersection');
 assert.equal(boardSweep(openCrest,.65,.08,.08),undefined,'a board carried alongside the sheet never penetrates it');
});

test('emerging through the sheet has a geometric crossing but never earns a re-entry',()=>{
 const {old,next}=sampledSweep(openCrest,.65,-1,1);
 assert.ok(sweptLipSurfaceContact(old,next,TIME,DT,openCrest,3/7,5/7),'the same mesh can be crossed in either direction');
 assert.equal(sweptBoardLipCrossing(old,next,rotation,rotation,TIME,DT,openCrest),undefined);
 assert.equal(sweptBoardLipCrossing(old,next,rotation,rotation,TIME,0,openCrest),undefined,'a paused frame creates no contact');
});

test('only the attached crest cap may brush a rail; the lower barrel sheet remains fatal',()=>{
 const lower=sampledSweep(ridingDefaults,.58,.25,-.25);
 assert.ok(sweptBarrelLipContact(lower.old,lower.next,TIME,DT,ridingDefaults));
 assert.equal(sweptBoardLipCrossing(lower.old,lower.next,rotation,rotation,TIME,DT,ridingDefaults),undefined);
 const cap=boardSweep(ridingDefaults,.70,.25,-.25);
 assert.ok(cap,'a rail can cut the thin attached cap on a mature wave');
 const crown=new Vector3(...sampleTravellingWave(cap.position.x,5/7,TIME+DT*cap.fraction,ridingDefaults));
 assert.ok(cap.normal.y>.35);assert.ok(cap.position.distanceTo(crown)<=.35);
});

function launch(s:WaveSettings,along:number,gap:number){
 const x=30,time=40/(s.waveSpeed/3.6)+29/s.speed+(x-gap-4)/s.speed;
 const m=startDynamicRide(time,s);
 Object.assign(m,{x,u:.24,heading:Math.atan2(12,along),course:Math.atan2(12,along),speed:Math.hypot(12,along),velocityAlong:along,velocityAcross:12});
 m.aerial.charge=.4;m.aerial.wasHeld=true;m.aerial.carry.enabled=false;
 assert.ok(tryAerialLaunch(m,false,DT,time,s));
 return {m,time,s};
}
function fly(f:ReturnType<typeof launch>){
 const {m,time,s}=f;
 for(let i=0;i<600&&(m.aerial.phase==='launch'||m.aerial.phase==='flight');i++){
  stepAerial(m,0,DT,time+m.age,s);
  if(m.aerial.phase==='launch'||m.aerial.phase==='flight'){
   assert.equal(m.aerial.pierceContact,false,'the landing effect cannot fire before a successful catch');
   if(m.aerial.velocity[1]>0)assert.equal(m.aerial.lipCrossing,undefined,'rising past the crest is not a descending re-entry');
  }
 }
}

test('a real launch can cut the attached crest and bank exactly one successful lip re-entry',()=>{
 const f=launch({...ridingDefaults,height:2},8,1);fly(f);
 const a=f.m.aerial;
 assert.equal(a.phase,'landing');assert.equal(a.landings,1);assert.equal(f.m.reason,'');
 assert.ok(a.lipCrossing,'the board must actually intersect the sampled lip');
 assert.ok(a.flightTime-a.lipCrossing.flightTime<.4,'the crossing belongs to this touchdown');
 assert.equal(a.pierceContact,true);assert.equal(a.pierceLip,true);assert.equal(a.pierceTime,0);
 assert.ok(a.lipCrossing.u>3/7&&a.lipCrossing.u<5/7);
 assert.ok(a.lipCrossing.touchdownTime!>f.time&&a.lipCrossing.touchdownTime!<=f.time+f.m.age,'deformation has a world-time anchor for paused inspection and replay');
 stepAerial(f.m,0,.5,f.time+f.m.age,f.s);
 assert.equal(a.phase,'landing','a real lip entry receives its longer recovery');assert.equal(a.landings,1);
 stepAerial(f.m,0,.5,f.time+f.m.age,f.s);
 assert.equal(a.phase,'grounded');assert.equal(a.pierceContact,false);assert.equal(a.pierceLip,false);assert.equal(a.landings,1);
});

test('a real ordinary face catch never invents a lip crossing or extended recovery',()=>{
 const f=launch(ridingDefaults,12,24);fly(f);
 const a=f.m.aerial;
 assert.equal(a.phase,'landing');assert.equal(a.landings,1);assert.equal(a.lipCrossing,undefined);
 assert.equal(a.pierceContact,false);assert.equal(a.pierceLip,false);
 stepAerial(f.m,0,.3,f.time+f.m.age,f.s);
 assert.equal(a.phase,'grounded');
});

test('descending into the formed barrel roof wipes out before any cosmetic entry can be banked',()=>{
 const s=ridingDefaults,dt=.12,{old}=sampledSweep(s,.58,.25,-.25);
 const nextSurface=new Vector3(...sampleTravellingWave(old.x,.58,TIME+dt,s));
 const m=startDynamicRide(TIME,s),a=m.aerial;
 a.phase='flight';a.flightTime=.5;a.position=old.toArray() as [number,number,number];
 a.velocity=[0,-4,(nextSurface.z-old.z)/dt];
 stepAerial(m,0,dt,TIME,s);
 assert.equal(a.phase,'wipeout');assert.match(m.reason,/barrel lip/);
 assert.equal(a.landings,0);assert.equal(a.pierceContact,false);assert.equal(a.lipCrossing,undefined);
});
