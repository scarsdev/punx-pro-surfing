import test from 'node:test';
import assert from 'node:assert/strict';
import {featherLife,featherSample,lipMistSample,fineLipSpraySample,createArcadeCrest} from './arcade-crest';
import {defaults,sampleTravellingWave} from './wave';
import {DoubleSide} from 'three';

test('each wisp grows, fades out and respawns invisibly with a new seed',()=>{
 for(let i=0;i<720;i+=11){
  const e=featherLife(i,26),at=(p:number)=>featherSample(i,.5,e.birth+e.life*p,defaults,undefined,true);
  assert.ok(at(.001).alpha<.001);assert.ok(at(.999).alpha<.001);
  assert.ok(at(.4).alpha>=at(.001).alpha);
  assert.ok(featherLife(i,e.birth+e.life+.00001).seed!==e.seed);
  assert.ok(featherSample(i,.5,e.birth+e.life+.00001,defaults,undefined,true).alpha<.001);
 }
});
test('hundreds of staggered wisps renew each second without a synchronized pulse',()=>{
 let births=0,min=720;
 for(let k=0;k<60;k++){
  const t=26+k/60;let active=0;
  for(let i=0;i<720;i++){
   const e=featherLife(i,t),next=featherLife(i,t+1/60);
   if(e.seed!==next.seed)births++;
   if(e.fade>.1)active++;
  }
  min=Math.min(min,active);
 }
 assert.ok(births>400&&births<900,`${births} births/sec`);
 assert.ok(min>500,`${min} live slots`);
});
test('old wisps drift from their birth location, not tether to the travelling lip',()=>{
 const e=featherLife(100,26),a=featherSample(100,0,e.birth+.2,defaults,undefined,true);
 const b=featherSample(100,0,e.birth+.4,defaults,undefined,true);
 assert.equal(a.x,b.x,'slot does not slide along the peeling edge');
 assert.ok(b.y>a.y);
 const current=sampleTravellingWave(b.x,4/7,e.birth+.4,defaults);
 assert.ok(Math.hypot(current[1]-b.y,current[2]-b.z)>.1);
});
test('mist is born at the edge, expands and dissipates; wind drives its drift',()=>{
 for(let i=0;i<720;i+=13){
  const e=featherLife(i,26,true),born=lipMistSample(i,e.birth+1e-8,defaults);
  const tip=sampleTravellingWave(born.x,4/7,e.birth,defaults);
  assert.ok(Math.hypot(born.y-tip[1],born.z-tip[2])<1e-5);
  const a=lipMistSample(i,e.birth+e.life*.4,defaults),b=lipMistSample(i,e.birth+e.life*.8,defaults);
  assert.ok(b.width>a.width&&b.height>a.height);assert.ok(b.alpha<=a.alpha);
  if(i<200)assert.ok(b.alpha<a.alpha,'visible leading mist fades');
  const windy=lipMistSample(i,e.birth+e.life*.4,defaults,[0,-5]);
  assert.ok(windy.z<a.z);assert.equal(windy.y,a.y);
  assert.ok(lipMistSample(i,e.birth+e.life*.999,defaults).alpha<.001);
 }
});
test('fine lip spray is short-lived, elongated and released from the actual edge',()=>{
 for(let i=0;i<360;i+=17){
  const e=fineLipSpraySample(i,26,defaults),born=fineLipSpraySample(i,e.birth+1e-8,defaults);
  const tip=sampleTravellingWave(born.x,4/7,e.birth,defaults);
  assert.ok(Math.hypot(born.y-tip[1],born.z-tip[2])<1e-5);
  assert.ok(born.alpha<.001&&e.life<1.7,'invisible spawn and rapid turnover');
  const a=fineLipSpraySample(i,e.birth+e.life*.4,defaults);
  assert.ok(a.width>a.height*2.5&&a.height<.05,'fine streaks, not rounded foam bubbles');
  assert.ok(a.alpha<=.25);
  if(i<100)assert.ok(a.alpha>0,'light spray also lives on the unbroken leading lip');
  assert.ok(fineLipSpraySample(i,e.birth+e.life*.999,defaults).alpha<.001);
  assert.ok(fineLipSpraySample(i,e.birth+e.life*.4,defaults,[0,-5]).z<a.z);
 }
});
test('cached birth contacts follow changed wave settings and match standalone samples',()=>{
 const crest=createArcadeCrest(),s={...defaults};
 const mist=crest.mesh.children[0] as import('three').Mesh<import('three').BufferGeometry>;
 for(const time of [26,26.1,26.2,40,26]){
  s.height=time===26.1?6:4.2;s.incomingSteepness=time===26.2?.25:.75;
  crest.update(time,s,[0,-2],true);
  for(const i of [0,120,200,400]){
   const p=featherSample(i,.5,time,s,[0,-2],true),k=(i*7+3)*2;
   assert.ok(Math.abs(crest.mesh.geometry.attributes.position.getY(k)-p.y)<1e-5);
   assert.ok(Math.abs(crest.mesh.geometry.attributes.featherAlpha.getX(k)-p.alpha)<1e-6);
  }
  for(const i of [0,100,250,720,960]){
   const p=i<720?lipMistSample(i,time,s,[0,-2]):fineLipSpraySample(i-720,time,s,[0,-2]);
   assert.ok(Math.abs(mist.geometry.attributes.position.getY(i*4)-p.y)<1e-5);
   assert.ok(Math.abs(mist.geometry.attributes.mistData.getZ(i*4)-p.alpha)<1e-6);
  }
 }
 crest.dispose();
});
test('V5 mist and feather buffers replay exactly, stay finite and dispose together',()=>{
 const crest=createArcadeCrest(),mist=crest.mesh.children[0] as import('three').Mesh<import('three').BufferGeometry>;
 const buffers=[crest.mesh.geometry.attributes.position,mist.geometry.attributes.position,mist.geometry.attributes.mistData];
 assert.equal(crest.mistMaterial.side,DoubleSide,'view-space mist must survive negative-scale wave mirroring');
 assert.equal(mist.geometry.attributes.position.count,1080*4,'720 mist veils and 360 fine streaks share one draw');
 const snapshot=()=>buffers.map(b=>Array.from(b.array));
 crest.update(26,defaults,undefined,true);const first=snapshot();
 crest.update(29,defaults,[0,5],true);assert.notDeepEqual(snapshot(),first);
 crest.update(26,defaults,undefined,true);assert.deepEqual(snapshot(),first);
 assert.ok(first.flat().every(Number.isFinite));
 crest.update(0,defaults,undefined,true);
 assert.ok(Array.from(crest.mesh.geometry.attributes.featherAlpha.array).every(a=>a===0));
 assert.ok(Array.from(mist.geometry.attributes.mistData.array).filter((_,i)=>i%4===2).every(a=>a===0));
 crest.update(26,defaults,undefined,false);assert.equal(mist.visible,false);
 assert.equal(mist.geometry.attributes.position,buffers[1]);
 let disposed=0;mist.geometry.addEventListener('dispose',()=>disposed++);crest.mistMaterial.addEventListener('dispose',()=>disposed++);
 crest.dispose();assert.equal(disposed,2);
});
