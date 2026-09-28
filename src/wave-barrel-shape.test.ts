import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile,breakPosition,breakPeelTime} from './break-profile';
import {defaults,barrelDimensions,localWaveSettings,sampleWave,sampleTravellingWave,resolveSessionWaveSettings,waveBarrelRoundness,waveWallVariance,type WaveSettings} from './wave';
import {faceContact} from './surf-contact';
import {normalizeSessionConditions} from './surf-session-conditions';

test('shape presets preserve existing waves and give Skeleton Bay a round barrel',()=>{
 assert.equal(waveBarrelRoundness(defaults),0);
 assert.equal(waveBarrelRoundness({...defaults,profile:createBreakProfile('skeleton-bay')}),1);
 assert.equal(waveBarrelRoundness({...defaults,profile:createBreakProfile('teahupoo')},.5),0);
 assert.equal(waveBarrelRoundness({...defaults,profile:createBreakProfile('teahupoo')},.9),1);
 assert.equal(waveBarrelRoundness({...defaults,profile:createBreakProfile('teahupoo'),barrelRoundness:0}),0);
 assert.equal(waveWallVariance(defaults),.25);
 for(const value of [-10,0,.37,1,10,NaN,Infinity]){
  const s={...defaults,barrelRoundness:value,wallVariance:value};
  assert.ok(waveBarrelRoundness(s)>=0&&waveBarrelRoundness(s)<=1);
  assert.ok(waveWallVariance(s)>=0&&waveWallVariance(s)<=1);
 }
});

test('round endpoint forms one oval through the face and roof, independent of wall steepness',()=>{
 for(const steepness of [.25,.75,1]){
  const s={...defaults,steepness,barrelRoundness:1,wallVariance:0};
  const rz=Math.min(barrelDimensions(s).projection*.7+s.height*.1,s.height*.72),ry=s.height*.5;
  for(const u of [1/7,1.25/7,1.5/7,1.75/7,2/7,2.2/7,2.5/7,3/7]){
   const [,y,z]=sampleWave(4,u,0,s);
   assert.ok(Math.abs((z/rz)**2+((y-ry)/ry)**2-1)<1e-10,`not an oval: ${steepness}/${u}`);
  }
 }
 const almond={...defaults,barrelRoundness:0,wallVariance:0},round={...almond,barrelRoundness:1};
 assert.ok(Math.abs(sampleWave(4,1.5/7,0,almond)[2]-sampleWave(4,1.5/7,0,round)[2])>1,'wall must reshape');
 assert.ok(Math.abs(sampleWave(4,2.5/7,0,almond)[2]-sampleWave(4,2.5/7,0,round)[2])>.1,'roof must reshape');
 assert.deepEqual(sampleWave(40,.2,0,almond),sampleWave(40,.2,0,round),'incoming shoulder stays unchanged');
});

test('both controls remain continuous at every surface join and keep a stable crest',()=>{
 const profile=createBreakProfile('skeleton-bay',1),x0=breakPosition(profile,.5),time=breakPeelTime(profile,x0,defaults.speed);
 for(const barrelRoundness of [0,.25,.5,.75,1])for(const wallVariance of [0,.25,1])for(const height of [2,6]){
  const s={...defaults,profile,barrelRoundness,wallVariance,height};
  for(const distance of [-40,-16,-8,-2,0,4,18,40]){
   const x=x0-distance;
   for(let join=1;join<7;join++){
    const a=sampleWave(x,join/7-1e-7,time,s),b=sampleWave(x,join/7+1e-7,time,s);
    assert.ok(Math.hypot(...a.map((v,i)=>v-b[i]))<.001,`gap: ${barrelRoundness}/${wallVariance}/${distance}/${join}`);
   }
   if(distance<=4&&wallVariance===0)for(const u of [2/7,5/7])assert.ok(Math.abs(sampleWave(x,u,time,s)[2])<1e-10,'shape must not shift the crest sideways');
  }
 }
});

test('uniform walls remove surface wobble and high variance visibly deforms the face',()=>{
 const uniform={...defaults,barrelRoundness:1,wallVariance:0};
 const samples=Array.from({length:31},(_,i)=>sampleWave(i/10,1.5/7,0,uniform).slice(1));
 for(const p of samples)assert.deepEqual(p,samples[0]);
 let largest=0;
 for(let x=-20;x<100;x+=2){
  const t=(x-4)/defaults.speed;
  for(const u of [.17,.21,.26,.32]){
   const a=sampleWave(x,u,t,uniform),b=sampleWave(x,u,t,{...uniform,wallVariance:1});
   largest=Math.max(largest,Math.hypot(a[1]-b[1],a[2]-b[2]));
  }
 }
 assert.ok(largest>.35,'high variance must do more than alter a texture');
});

test('slider edits invalidate local caches and survive conditions and replay snapshots',()=>{
 const s:WaveSettings={...defaults,profile:createBreakProfile('skeleton-bay'),barrelRoundness:0,wallVariance:0};
 assert.equal(localWaveSettings(s,60).barrelRoundness,0);
 s.barrelRoundness=.8;s.wallVariance=.9;
 assert.equal(localWaveSettings(s,60).barrelRoundness,.8);
 assert.equal(localWaveSettings(s,60).wallVariance,.9);
 s.conditions=normalizeSessionConditions({swellSize:1.2,tide:-.3,wind:'onshore',windStrength:.4});
 const resolved=resolveSessionWaveSettings(s),copy=JSON.parse(JSON.stringify(resolved));
 assert.equal(resolved.conditionRecipe?.barrelRoundness,.8);
 assert.equal(resolved.conditionRecipe?.wallVariance,.9);
 assert.equal(localWaveSettings(resolved,60).wallVariance,.9);
 assert.deepEqual(sampleTravellingWave(60,.21,18,resolved),sampleTravellingWave(60,.21,18,copy));
 for(const barrelRoundness of [0,.5,1])for(const wallVariance of [0,.5,1]){
  const wave={...s,barrelRoundness,wallVariance};
  const contact=faceContact(60,.21,18,wave);
  assert.deepEqual(contact.position.toArray(),sampleTravellingWave(60,.21,18,wave));
  assert.ok(contact.valid&&Number.isFinite(contact.normal.length()));
 }
});
