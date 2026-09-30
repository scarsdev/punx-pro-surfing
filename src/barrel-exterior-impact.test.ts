import test from 'node:test';
import assert from 'node:assert/strict';
import {EXTERIOR_BURSTS,EXTERIOR_LOBES,EXTERIOR_COUNT,exteriorImpactBirth,exteriorImpactClock,exteriorImpactParticle,createExteriorImpact} from './barrel-exterior-impact';
import {Color} from 'three';
import {BREAK_IDS,createBreakProfile} from './break-profile';
import {ridingDefaults,barrelDimensions,impactAge,peelPosition,waveLifecycle,sampleTravellingWave,type WaveSettings} from './wave';
const settings:WaveSettings={...ridingDefaults,height:12,throw:3.6,speed:16,secret:{origin:30,epoch:10,offset:-57.6,seed:1}};

test('the exterior has tall dense mass at 12m scale, with varied collapsing bursts',()=>{
 const variants=new Set<number>(),periods=new Set<number>();let tall=0,low=0,renewed=0;
 for(let i=0;i<EXTERIOR_COUNT;i++){
  const p=exteriorImpactParticle(i,30,settings),c=exteriorImpactClock(p.burst,30,1),next=exteriorImpactParticle(i,30+c.period,settings);
  variants.add(p.variant);periods.add(c.period);if(p.variant!==next.variant)renewed++;
  if(p.alpha>.25&&p.height>12)tall++;
  if(p.alpha>.2&&p.height<9)low++;
  assert.ok([p.x,p.y,p.z,p.width,p.height,p.alpha].every(Number.isFinite));
 }
 assert.equal(variants.size,5);assert.equal(periods.size,EXTERIOR_BURSTS);
 assert.ok(tall>=5,`${tall} tall dense bursts; a low foam strip is insufficient`);
 assert.ok(low>=10,'wide rolling water fills the bases of the tall strikes');
 assert.ok(renewed>EXTERIOR_COUNT*.25,'successive events change silhouette');
});
test('every visible splash including its silhouette stays after the landed lip',()=>{
 for(const speed of [8,16,24])for(const seed of [1,7]){
  const s={...settings,speed,secret:{...settings.secret!,seed}};
  for(let time=25;time<30;time+=.17)for(let i=0;i<EXTERIOR_COUNT;i++){
   const p=exteriorImpactParticle(i,time,s);if(p.alpha<.002)continue;
   const radius=Math.hypot(p.width,p.height)*.5;
   assert.ok(impactAge(p.x+radius,time,s)>0);
   assert.ok(p.x+radius<peelPosition(waveLifecycle(time,s).peelTime,s)-barrelDimensions(s).contact);
   const c=exteriorImpactClock(p.burst,time,seed),birth=exteriorImpactBirth(p.burst,c.launch,s);
   assert.ok(impactAge(birth.x,c.launch,s)>.04);
   assert.ok(p.z>birth.z+s.waveSpeed/3.6*p.age,'ejection travels shoreward from its real birth position');
  }
 }
});
test('exterior motion repeats for replay, pauses, and cached birth points',()=>{
 for(let burst=0;burst<EXTERIOR_BURSTS;burst++){
  const c=exteriorImpactClock(burst,30,1),birth=exteriorImpactBirth(burst,c.launch,settings);
  for(let lobe=0;lobe<EXTERIOR_LOBES;lobe++){
   const i=burst*EXTERIOR_LOBES+lobe,p=exteriorImpactParticle(i,30,settings,birth);
   assert.deepEqual(p,exteriorImpactParticle(i,30,settings));
   const next=exteriorImpactParticle(i,30.001,settings);
   if(next.age>p.age)assert.ok(Math.abs(next.x-p.x)<.1&&Math.abs(next.z-p.z)<.1);
   assert.ok(exteriorImpactParticle(i,c.launch+.00001,settings).alpha<.001);
   assert.ok(exteriorImpactParticle(i,c.launch+c.period-.00001,settings).alpha<.001);
  }
 }
});
test('exterior layers preserve water contact and do not start before impact',()=>{
 const surface=sampleTravellingWave(160,.2,30,settings);
 for(let i=0;i<EXTERIOR_COUNT;i++){
  for(const time of [0,2,4,6])assert.equal(exteriorImpactParticle(i,time,settings).alpha,0);
  assert.equal(exteriorImpactParticle(i,3,ridingDefaults).alpha,0);
 }
 assert.deepEqual(sampleTravellingWave(160,.2,30,settings),surface);
 const effect=createExteriorImpact({value:new Color(0xffffff)});
 effect.update(30,settings,[0,0]);assert.equal(effect.mesh.visible,true);
 const before=Array.from(effect.mesh.geometry.attributes.impactCentre.array);
 effect.update(30,settings,[0,0]);assert.deepEqual(Array.from(effect.mesh.geometry.attributes.impactCentre.array),before);
 effect.update(30,ridingDefaults,[0,0]);assert.equal(effect.mesh.visible,true);
 effect.update(0,settings,[0,0]);assert.equal(effect.mesh.visible,false);
 effect.dispose();
});


test('main-wave explosions are varied, height-scaled and follow every break landing line',()=>{
 for(const id of BREAK_IDS)for(const height of [2,5,7]){
  const s={...ridingDefaults,height,profile:createBreakProfile(id,3)};
  let visible=0;const variants=new Set<number>();
  for(const time of [15,25,40])for(let i=0;i<EXTERIOR_COUNT;i++){
   const p=exteriorImpactParticle(i,time,s),radius=Math.hypot(p.width,p.height)*.5;
   assert.ok([p.x,p.y,p.z,p.width,p.height,p.alpha].every(Number.isFinite));
   const clock=exteriorImpactClock(p.burst,time,s.profile.seed),birth=exteriorImpactBirth(p.burst,clock.launch,s);
   assert.deepEqual(p,exteriorImpactParticle(i,time,s,birth));
   assert.equal(exteriorImpactParticle(i,3,s).alpha,0);
   if(p.alpha>.01){
    visible++;variants.add(p.variant);
    assert.ok(impactAge(p.x+radius,time,s)>0,`${id}: no foam ahead of landed lip`);
   }
  }
  assert.ok(visible>30,`${id}: the main wave must visibly emit foam`);
  assert.equal(variants.size,5);
 }
 const small={...ridingDefaults,height:4},large={...ridingDefaults,height:12};
 for(let i=0;i<EXTERIOR_COUNT;i++){
  const p=exteriorImpactParticle(i,30,small),q=exteriorImpactParticle(i,30,large);
  assert.ok(Math.abs(q.width/p.width-3)<1e-10,'foam width scales with face height');
 }
});

test('main and secret waves retain separate impact positions during the secret ride',()=>{
 const main=createExteriorImpact({value:new Color(0xffffff)}),secret=createExteriorImpact({value:new Color(0xffffff)});
 const normal={...ridingDefaults,height:5,profile:createBreakProfile('hts',1)};
 main.update(30,normal,[0,0]);
 const positions=Array.from(main.mesh.geometry.attributes.impactCentre.array);
 secret.update(30,settings,[0,0]);
 assert.equal(main.mesh.visible,true);assert.equal(secret.mesh.visible,true);
 assert.deepEqual(Array.from(main.mesh.geometry.attributes.impactCentre.array),positions);
 assert.notDeepEqual(Array.from(secret.mesh.geometry.attributes.impactCentre.array),positions);
 secret.update(30.5,settings,[0,0]);
 assert.deepEqual(Array.from(main.mesh.geometry.attributes.impactCentre.array),positions);
 main.dispose();secret.dispose();
});

test('strikes along the crest are irregular: uneven gaps and sizes, not an evenly spaced row',()=>{
 const main:WaveSettings={...ridingDefaults,profile:createBreakProfile('lowers',1)};
 const cv=(v:number[])=>{const m=v.reduce((a,b)=>a+b,0)/v.length;return Math.sqrt(v.reduce((a,b)=>a+(b-m)**2,0)/v.length)/m;};
 for(const launch of [30,41.3,57.9]){
  const births=Array.from({length:EXTERIOR_BURSTS},(_,i)=>exteriorImpactBirth(i,launch,main));
  const xs=births.map(b=>b.x).sort((a,b)=>a-b),gaps=xs.slice(1).map((x,i)=>x-xs[i]);
  assert.ok(cv(gaps)>.6,`gap spread ${cv(gaps).toFixed(2)} reads as a regular row`);
  assert.ok(cv(births.map(b=>b.size*b.power))>.2,'strikes differ in size');
 }
});
