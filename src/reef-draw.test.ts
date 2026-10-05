import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,type BreakId} from './break-profile';
import {defaults,ridingDefaults,peelPosition,sampleTravellingWave,travellingForewaterDraw,travellingWaveColumn,waveLifecycle} from './wave';
import {REEF_DRAW,REEF_DRAW_FILM,REEF_DRAW_TAKEOFF_REACH,REEF_SURGE,reefDrawStrength,reefSeabedHeight,reefTakeoffX} from './reef-draw';

const settings=(id:BreakId,seed=2)=>({...ridingDefaults,profile:createBreakProfile(id,seed)});
/** A moment and crest position where the section is standing up in the pocket. */
function pocket(id:BreakId){
 const s=settings(id),time=(48-8)/(s.waveSpeed/3.6);
 return {s,time,x:peelPosition(waveLifecycle(time,s).peelTime,s)-10};
}

test('breaks that do not draw keep the constant-speed packet and an undrained profile',()=>{
 for(const s of [defaults,ridingDefaults,settings('jbay'),settings('lowers'),settings('duranbah')]){
  for(const t of [0,3,6,9,20]){
   const w=waveLifecycle(t,s);assert.equal(w.z,w.travel);
   assert.equal(travellingWaveColumn(0,t,s).column.drawDepth,0);
  }
 }
});

test('the heavy reef list follows the user order, with Pipeline and Cloudbreak just under Teahupoʻo',()=>{
 assert.equal(REEF_DRAW.teahupoo,1);
 assert.ok(REEF_DRAW.pipeline>=.9&&REEF_DRAW.cloudbreak>=.9);
 for(const id of ['nias','skeleton-bay','hts','temae'] as const)assert.ok(REEF_DRAW[id]>.5&&REEF_DRAW[id]<REEF_DRAW.cloudbreak,id);
 for(const id of ['snapper','macaronis','g-land'] as const)assert.ok(REEF_DRAW[id]>0&&REEF_DRAW[id]<.4,id);
 // Only the main takeoff draws: full at the peak drop-off, gone within 40 m down the line.
 for(const id of ['teahupoo','pipeline','snapper'] as const){
  const p=createBreakProfile(id,1),x=reefTakeoffX(p);
  assert.equal(reefDrawStrength(p,x),REEF_DRAW[id]);assert.equal(reefDrawStrength(p,x-30),REEF_DRAW[id]);
  assert.equal(reefDrawStrength(p,x+REEF_DRAW_TAKEOFF_REACH),0);assert.ok(REEF_DRAW_TAKEOFF_REACH<=40);
 }
});

test('the swell runs in fast, hesitates on the ledge, never backs up, and rejoins the clock before the lip lands',()=>{
 for(const id of ['teahupoo','pipeline','cloudbreak'] as const){
  const s=settings(id),v=s.waveSpeed/3.6,dt=1/60;let fastest=0,slowest=Infinity,previous=waveLifecycle(0,s).z;
  for(let t=dt;t<10;t+=dt){
   const w=waveLifecycle(t,s),speed=(w.z-previous)/dt/v;previous=w.z;
   assert.ok(speed>0,`${id}: the packet never moves offshore`);
   fastest=Math.max(fastest,speed);slowest=Math.min(slowest,speed);
   if(w.travel>=REEF_SURGE.end)assert.equal(w.z,w.travel,`${id}: break timing is unchanged once the lip has thrown`);
  }
  assert.ok(fastest>1.3,`${id}: deep-water approach ${fastest.toFixed(2)}x`);
  assert.ok(slowest<.6,`${id}: hesitation on the ledge ${slowest.toFixed(2)}x`);
 }
});

test('heavy reefs drain the trough below sea level while the outer forewater stays level',()=>{
 for(const id of ['teahupoo','pipeline','cloudbreak','skeleton-bay'] as const){
  const {s,time,x}=pocket(id),trough=sampleTravellingWave(x,1/7,time,s)[1],edge=sampleTravellingWave(x,0,time,s)[1];
  // Teahupoʻo's takeoff sits over a 1.2-1.4 m reef flat, which keeps its drain shallow.
  assert.ok(trough<(id==='teahupoo'?-.3:-.8),`${id}: trough ${trough.toFixed(2)} m`);
  assert.ok(Math.abs(edge)<.2,`${id}: sheet edge stays at sea level (${edge.toFixed(2)})`);
  // Continuous across the forewater/face join and down the drained slope.
  let previous=sampleTravellingWave(x,0,time,s);
  for(let j=1;j<=200;j++){
   const p=sampleTravellingWave(x,j/1400,time,s);
   assert.ok(Math.hypot(p[1]-previous[1],p[2]-previous[2])<.6,`${id}: forewater/face continuous at u=${(j/1400).toFixed(3)}`);
   previous=p;
  }
 }
 // A soft reef draws a little; Pipeline (deep reef under its takeoff) a lot.
 const soft=pocket('macaronis'),heavy=pocket('pipeline');
 assert.ok(sampleTravellingWave(soft.x,1/7,soft.time,soft.s)[1]>sampleTravellingWave(heavy.x,1/7,heavy.time,heavy.s)[1]+.5);
});

test('there is always water over the reef: the drained surface never comes within the film of the seabed',()=>{
 for(const id of ['teahupoo','snapper','pipeline','cloudbreak','hts'] as const){
  const s=settings(id),v=s.waveSpeed/3.6;
  for(let t=(48-36)/v;t<(48+5)/v;t+=.25)for(const dx of [-30,-10,0,10,25]){
   const x=reefTakeoffX(s.profile!)+dx,c=travellingWaveColumn(x,t,s);
   if(!(c.column.drawDepth>0))continue;
   for(let j=0;j<=40;j++){
    const p=sampleTravellingWave(x,j/40*1.4/7,t,s),bed=reefSeabedHeight(s.profile!,p[0],p[2]);
    if(p[1]<-.05)assert.ok(p[1]-bed>REEF_DRAW_FILM-.25,`${id} t=${t.toFixed(2)} x=${x}: ${(p[1]-bed).toFixed(2)} m of water`);
   }
  }
 }
});

test('the renderer helper reports exactly the forewater draw and nothing on the face',()=>{
 const {s,time,x}=pocket('pipeline'),c=travellingWaveColumn(x,time,s);
 assert.ok(travellingForewaterDraw(c,0)===0);
 assert.ok(travellingForewaterDraw(c,1/7-1e-6)<-.8);
 for(const u of [1/7,.2,.5,.9])assert.equal(travellingForewaterDraw(c,u),0);
});
