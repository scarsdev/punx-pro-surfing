import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BREAK_ORIGIN,createBreakProfile,type BreakId} from './break-profile';
import {defaults,ridingDefaults,oceanSwell,peelPosition,sampleTravellingWave,travellingForewaterDraw,travellingWaveColumn,waveLifecycle} from './wave';
import {REEF_DRAW,REEF_DRAW_FILM,REEF_SURGE,reefSeabedHeight} from './reef-draw';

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
});

test('the draw is a moment at the takeoff: off in deep water, full as the set reaches the lineup, gone a few seconds later',()=>{
 for(const id of ['teahupoo','pipeline','cloudbreak'] as const){
  const s=settings(id),share=(t:number)=>travellingWaveColumn(BREAK_ORIGIN+40,t,s).column.drawShare;
  const on=[...Array(100)].map((_,i)=>share(i*.15)).filter(v=>v>.05).length*.15;
  assert.equal(share(0),0,`${id}: deep water never draws`);
  assert.ok(Math.max(...[...Array(100)].map((_,i)=>share(i*.15)))>.9*REEF_DRAW[id],`${id}: reaches full draw`);
  assert.ok(on>4&&on<12,`${id}: draws for ${on.toFixed(1)} s`);
  assert.equal(share(14),0,`${id}: over a few seconds after the takeoff`);
 }
});

test('the drained trough is one even drop along the unbroken wave, not lumps',()=>{
 for(const id of ['teahupoo','pipeline','cloudbreak'] as const){
  const s=settings(id),v=s.waveSpeed/3.6;
  for(const t of [(48-14)/v,(48-6)/v]){
   const peel=peelPosition(waveLifecycle(t,s).peelTime,s);
   // Ahead of the peel and its throwing pocket: the unbroken wave down the line.
   const trough=[...Array(12)].map((_,i)=>sampleTravellingWave(peel+20+i*10,1/7,t,s)[1]);
   assert.ok(trough.slice(0,6).every(y=>y<-.5),`${id}: drained along the line (${trough.map(y=>y.toFixed(2)).join(' ')})`);
   for(let i=1;i<trough.length;i++)assert.ok(Math.abs(trough[i]-trough[i-1])<.3,`${id} t=${t.toFixed(1)}: ${trough[i-1].toFixed(2)} → ${trough[i].toFixed(2)} over 10 m`);
  }
 }
});

test('the drained forewater only ever falls toward the face: no ridge before the drop',()=>{
 for(const id of ['teahupoo','pipeline'] as const){
  const {s,time,x}=pocket(id);let previous=Infinity;
  // The open-sea slope down to the basin (the authored trough keeps its small dip).
  for(let j=0;j<=150;j++){
   // Measured without the open sea's own small swell (oceanSwell), which rides over everything.
   const p=sampleTravellingWave(x,j/1400,time,s),y=p[1]-oceanSwell(x,p[2],time)*.5;
   assert.ok(y<=previous+.04,`${id}: rises ${(y-previous).toFixed(3)} m at u=${(j/1400).toFixed(3)}`);previous=Math.min(previous,y);
  }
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
   const x=BREAK_ORIGIN+dx,c=travellingWaveColumn(x,t,s);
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

test('heavy reef waves carry the lip height over the back instead of a peaked crest',()=>{
 // Just behind the peel, where the back is full, after the takeoff (no draw-down in play).
 const at=(id:BreakId)=>{const s=settings(id),t=(48+10)/(s.waveSpeed/3.6);return {s,t,x:peelPosition(waveLifecycle(t,s).peelTime,s)-5};};
 const height=(id:BreakId,u:number)=>{const {s,t,x}=at(id),p=sampleTravellingWave(x,u,t,s);return {y:p[1]-oceanSwell(x,p[2],t)*.5,z:p[2]};};
 const share=(id:BreakId,behind:number)=>{
  const crest=height(id,5/7);let best=crest;
  for(let j=0;j<=200;j++){const p=height(id,5/7+j/200*2/7);if(Math.abs(crest.z-p.z-behind)<Math.abs(crest.z-best.z-behind))best=p;}
  return best.y/crest.y;
 };
 // 20 m behind the crest: Teahupoʻo still carries most of its height; an ordinary wave is back at sea level.
 assert.ok(share('teahupoo',20)>.6,`teahupoo keeps ${share('teahupoo',20).toFixed(2)} of the crest`);
 assert.ok(share('jbay',20)<.1,`an ordinary wave drops to the sea behind its crest (${share('jbay',20).toFixed(2)})`);
 for(const id of ['teahupoo','skeleton-bay','nias','temae'] as const)assert.ok(share(id,20)>share('cloudbreak',20),`${id} is fuller behind than Cloudbreak`);
 // The back only ever falls away from the crown: no second peak behind the lip.
 let previous=Infinity;
 for(let j=0;j<=200;j++){const {y}=height('teahupoo',5/7+j/200*2/7);assert.ok(y<=previous+.05,`back rises at ${j}`);previous=Math.min(previous,y);}
});

test('Skeleton Bay and Nias stay drawn down the whole ride; the other reefs release after the takeoff',()=>{
 for(const id of ['skeleton-bay','nias','teahupoo','pipeline'] as const){
  const s=settings(id),t=(48+60)/(s.waveSpeed/3.6),x=peelPosition(waveLifecycle(t,s).peelTime,s)+40;
  const share=travellingWaveColumn(x,t,s).column.drawShare;
  if(id==='skeleton-bay'||id==='nias')assert.ok(share>.9*REEF_DRAW[id],`${id} still drained mid-ride (${share.toFixed(2)})`);
  else assert.equal(share,0,`${id} released`);
 }
});

test('a full back tapers off into the sea: no level apron or step behind it',()=>{
 const s=settings('teahupoo'),t=(48+10)/(s.waveSpeed/3.6),x=peelPosition(waveLifecycle(t,s).peelTime,s)-5;
 const y=(u:number)=>{const p=sampleTravellingWave(x,u,t,s);return p[1]-oceanSwell(x,p[2],t)*.5;};
 const crest=y(5/7),edge=sampleTravellingWave(x,1,t,s)[2],crown=sampleTravellingWave(x,5/7,t,s)[2];
 assert.ok(crown-edge<75,`the back meets the sea within ~65 m (${(crown-edge).toFixed(0)} m)`);
 // Still falling over its last stretch (no long flat at the end), and level with the sea at the edge.
 assert.ok(y(.9)>y(.97)+.02&&Math.abs(y(1))<.1,`tail ${y(.9).toFixed(2)} → ${y(.97).toFixed(2)} → ${y(1).toFixed(2)}`);
 assert.ok(y(5/7+.02)>.9*crest,'holds near the lip height just behind the crest');
});

test('the thick back tapers off toward the unbroken shoulder over ~50 m',()=>{
 const s=settings('skeleton-bay'),t=(48+10)/(s.waveSpeed/3.6),peel=peelPosition(waveLifecycle(t,s).peelTime,s);
 const full=(ahead:number)=>travellingWaveColumn(peel+ahead,t,s).column.backFull;
 assert.ok(full(0)>.95&&full(-10)>.95,'full at and behind the pocket');
 assert.ok(full(20)>full(40)&&full(40)>0,'easing off down the shoulder');
 assert.equal(full(55),0,'an ordinary back 50 m ahead of the peel');
});

test('a thick lip tapers off toward the shoulder over ~50 m at Skeleton Bay',()=>{
 const th=(id:BreakId,ahead:number)=>{const s={...settings(id),thickness:.7},t=(48+10)/(s.waveSpeed/3.6),peel=peelPosition(waveLifecycle(t,s).peelTime,s);return travellingWaveColumn(peel+ahead,t,s).column.th;};
 for(const id of ['skeleton-bay'] as const){
  const steps=[2,10,20,30,40].map(a=>th(id,a));
  for(let i=1;i<steps.length;i++)assert.ok(steps[i]<steps[i-1]+1e-9,`${id}: thins steadily down the shoulder (${steps.map(v=>v.toFixed(2)).join(' ')})`);
  assert.ok(th(id,30)>.15*th(id,2),`${id}: still carries thickness 30 m ahead`);
  assert.equal(th(id,55),0,`${id}: an unbroken crest 55 m ahead`);
 }
 assert.equal(th('jbay',20),0,'an ordinary wave builds its lip over the last 16 m');
});

test('Teahupoʻo\'s lip pitches only near the curl, thick from the start; its face still stands steep down the shoulder (user: "It shouldnt throw from so far on the shoulder")',()=>{
 const s=settings('teahupoo'),c=s.waveSpeed/3.6;
 for(const at of [120,200]){const t=at/c,peel=peelPosition(waveLifecycle(t,s).peelTime,s),col=(a:number)=>travellingWaveColumn(peel+a,t,s).column;
  assert.ok(col(0).crest.th>1.2,`a heavy lip at the curl (${col(0).crest.th.toFixed(2)} m)`);
  assert.ok(col(5).crest.th>.95*col(0).crest.th,'as thick as it throws');
  assert.equal(col(18).reach,0,'no lip thrown 18 m down the shoulder');assert.equal(col(30).crest.th,0,'nor its thickness');
  assert.ok(col(30).faceBlend>.2,'the face ahead still standing up');
 }
});
