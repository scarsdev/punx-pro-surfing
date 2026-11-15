import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,peelPosition,waveLifecycle,sampleTravellingWave} from './wave';
import {featherSample,featherLife,featherHeightScale,leadingLipActivity,curtainAerosolScale} from './arcade-crest';
import {crestEmission,lipDropletEmission} from './crest-spray';
test('V5 leading wisps stay readable but translucent near the pocket',()=>{
 for(const i of [0,60,120,200]){
  const event=featherLife(i,26),time=event.birth+event.life*.4;
  const root=featherSample(i,0,time,defaults,undefined,true);
  const mid=featherSample(i,.5,time,defaults,undefined,true);
  assert.ok(mid.y-root.y>.3,'wisps lift above the edge with a shorter shoulder silhouette');
  assert.ok(mid.width>.03,'wisps remain readable at gameplay distance');
  const atBirth=featherSample(i,0,event.birth+1e-8,defaults,undefined,true);
  const born=peelPosition(waveLifecycle(event.birth,defaults).peelTime,defaults)-atBirth.x;
  const now=peelPosition(waveLifecycle(time,defaults).peelTime,defaults)-mid.x;
  const window=curtainAerosolScale(now,defaults,born);
  assert.ok(mid.alpha>.07*window&&mid.alpha<=.34,'shoulder stays readable; wisps entering the rider window thin locally');
 }
});
test('V5 wisp height decreases every metre but keeps a visible shoulder floor',()=>{
 assert.equal(featherHeightScale(-10),1,'breaking side retains its full lift');
 for(let metre=1;metre<=100;metre++){
  assert.ok(featherHeightScale(metre)<featherHeightScale(metre-.5));
  assert.ok(featherHeightScale(metre-.5)<featherHeightScale(metre-1),'continuous, not metre-sized steps');
 }
 assert.ok(featherHeightScale(30)>.4&&featherHeightScale(30)<.45);
 assert.ok(featherHeightScale(100)>.3&&featherHeightScale(100)<.31);
 const averageLift=(start:number)=>Array.from({length:16},(_,j)=>{
  const i=start+j,e=featherLife(i,26),time=e.birth+e.life*.4;
  return featherSample(i,1,time,defaults,undefined,true).y-featherSample(i,0,time,defaults,undefined,true).y;
 }).reduce((a,b)=>a+b,0)/16;
 assert.ok(averageLift(464)<averageLift(0)*.45,'taper also changes rendered geometry, not just alpha');
});
test('new feather roots spawn on the live lip edge when face height changes',()=>{
 for(const height of [2,4.2,6])for(const i of [0,12,48,130,220,300]){
  const s={...defaults,height},birth=featherLife(i,26).birth;
  const p=featherSample(i,0,birth+1e-8,s,undefined,true);
  const tip=sampleTravellingWave(p.x,4/7,birth,s);
  assert.ok(Math.hypot(p.y-tip[1],p.z-tip[2])<.001,'feather root must not originate on the roof');
 }
});
test('unbroken lead-in has feathered aerosol but no round particle emission',()=>{
 for(const height of [2,4.2,6])for(const time of [9,26,40]){
  const s={...defaults,height},p=peelPosition(waveLifecycle(time,s).peelTime,s);
  for(const ahead of [1,5,15,25,30])assert.equal(lipDropletEmission(p+ahead,time,s),0);
  assert.ok(lipDropletEmission(p-2,time,s)>0,'breaking lip retains droplets');
 }
});
test('V5 shoulder keeps 20–50% activity beyond 4m and 30m wherever the wall stays steep',()=>{
 const t=26,p=peelPosition(waveLifecycle(t,defaults).peelTime,defaults);
 for(const ahead of [4,10,20,30,40]){
  const a=leadingLipActivity(p+ahead,t,defaults);
  assert.ok(a>=.2&&a<=.5,`${ahead}m: ${a} activity`);
 }
 // Further down the line the shoulder fills out (wave.ts SHOULDER_FULL) and stops feathering as its wall rounds off.
 assert.ok(leadingLipActivity(p+120,t,defaults)<leadingLipActivity(p+30,t,defaults),'a full shoulder feathers less');
 assert.equal(leadingLipActivity(p,0,defaults),0);
 const gentle={...defaults,incomingSteepness:.25},steep={...defaults,incomingSteepness:1};
 assert.equal(leadingLipActivity(p+100,t,gentle),0,'rounded wall stops emission');
 // (Twice the old 30 m cutoff, still steep wall: past that the shoulder fills out and rounds off, SHOULDER_FULL.)
 assert.ok(leadingLipActivity(p+60,t,steep)>=.2,'no fixed distance cutoff on a steep long wall');
 for(const i of [200,250]){
  const e=featherLife(i,t),m=featherSample(i,.5,e.birth+e.life*.4,defaults,undefined,true);
  assert.ok(m.x-peelPosition(waveLifecycle(e.birth,defaults).peelTime,defaults)>30);
  assert.ok(m.alpha>.1,'rendered shoulder strands still exist past the former cutoff');
 }
});
test('lip spray extends thirty metres ahead with monotonically tapering intensity',()=>{
 const t=26,p=peelPosition(waveLifecycle(t,defaults).peelTime,defaults);
 const values=[0,10,20,29,30,35].map(a=>crestEmission(p+a,t,defaults));
 assert.ok(values[2]>0&&values[3]>0,'first 30m of shoulder has feathering');
 for(let i=1;i<values.length;i++)assert.ok(values[i]<=values[i-1]);
 assert.ok(values[4]<1e-12);assert.equal(values[5],0);
});
