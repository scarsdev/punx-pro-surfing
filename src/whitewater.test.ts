import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWhitewater,impactAnchor,splashLead,closureBlend,impactFanProfile} from './whitewater';
import {defaults,barrelDimensions,peelPosition,waveLifecycle,whitewaterEnergy,sampleTravellingWave} from './wave';
test('experimental mist expands and thins while retaining the dense foam pool',()=>{
 const effect=createWhitewater(),g=effect.mesh.geometry;
 effect.update(24,defaults,900);
 const originalSize=Array.from(g.attributes.foamSize.array),originalAlpha=Array.from(g.attributes.foamAlpha.array);
 effect.update(24,defaults,900,undefined,1);
 let mist=0,unchanged=0;
 for(let i=0;i<originalSize.length;i++){
  const size=g.attributes.foamSize.array[i],alpha=g.attributes.foamAlpha.array[i];
  if(g.attributes.foamKind.array[i]===0&&g.attributes.foamSeed.array[i]>=.76){
   assert.ok(size>originalSize[i]);assert.ok(alpha<=originalAlpha[i]*.276);mist++;
  }else{assert.equal(size,originalSize[i]);assert.equal(alpha,originalAlpha[i]);unchanged++;}
 }
 assert.ok(mist>1000&&unchanged>18000);
 const before=Array.from(g.attributes.position.array);
 effect.update(24,defaults,900,undefined,1);assert.deepEqual(Array.from(g.attributes.position.array),before);
 effect.update(0,defaults,900,undefined,1);assert.equal(effect.mesh.visible,false);
 g.dispose();effect.mesh.material.dispose();
});
test('closure aeration overlaps the hollow and filled roller without entering the mouth',()=>{
 for(const height of [2,4.2,6])for(const hollow of [0,.4,.75]){
  const s={...defaults,height,hollow},b=barrelDimensions(s);
  assert.equal(closureBlend(0,s),0);
  assert.ok(closureBlend(b.depth,s)>0);
  assert.equal(closureBlend(b.depth+b.closureLength,s),1);
  let previous=0;
  for(let d=0;d<60;d+=.1){const v=closureBlend(d,s);assert.ok(v>=previous&&v<=1);previous=v;}
 }
});
test('impact fan carries foam deeper into the tube while its vertical burst tapers',()=>{
 const depth=barrelDimensions({...defaults,height:3}).depth;
 const lip=impactFanProfile(depth*.1,depth),shoulder=impactFanProfile(depth,depth),middle=impactFanProfile(depth*2,depth),deep=impactFanProfile(depth*5.5,depth),end=impactFanProfile(depth*8.5,depth);
 assert.ok(lip.strength>.99&&lip.height>.9,'the lip keeps its full explosive hit');
 assert.ok(shoulder.strength>0&&shoulder.height<lip.height,'the explosion starts falling immediately after the lip');
 assert.equal(middle.strength,0,'the hard outward burst is limited to the lip');
 assert.ok(deep.height<middle.height&&deep.height<.03&&deep.trail>0,'the extended foam trail hugs the water deeper into the tube');
 assert.equal(end.trail,0,'the tapered foam trail dissipates into the long wake');
});
test('airborne initial sheet has no large billows before landing',()=>{
 const effect=createWhitewater();
 for(const waveSpeed of [9,18,45]){
  const s={...defaults,waveSpeed};
  effect.update(40/(waveSpeed/3.6),s,900);
  assert.equal(effect.mesh.visible,false);
  assert.ok(Array.from(effect.mesh.geometry.attributes.foamAlpha.array).every(a=>a===0));
 }
 effect.mesh.geometry.dispose();effect.mesh.material.dispose();
});
test('initial rebound extends beyond the old 80 metre particle cutoff',()=>{
 const effect=createWhitewater();effect.update(9,defaults,900);
 const g=effect.mesh.geometry,p=g.attributes.position.array,a=g.attributes.foamAlpha.array;
 const mouth=impactAnchor(0,9,defaults)[0];
 for(const [low,high] of [[90,150],[150,300],[300,550]]){
  let elevated=0;
  for(let i=0;i<a.length;i++){
   const behind=mouth-p[i*3];
   if(behind>low&&behind<high&&a[i]>.1&&p[i*3+1]>defaults.height*.9)elevated++;
  }
  assert.ok(elevated>40,`rebound missing in ${low}-${high}m section`);
 }
 g.dispose();effect.mesh.material.dispose();
});
test('settled wall keeps dense large billows rather than becoming sparse spray',()=>{
 const effect=createWhitewater();effect.update(12,defaults,900);
 const g=effect.mesh.geometry,kinds=g.attributes.foamKind.array,sizes=g.attributes.foamSize.array;
 let billows=0,large=0;
 const start=Math.ceil(kinds.length*.65);
 for(let i=start;i<kinds.length;i++)if(kinds[i]===0){billows++;if(sizes[i]>.4)large++;}
 assert.ok(billows/(kinds.length-start)>=.74);
 assert.ok(large>2000,'the rolling wall needs metre-scale overlapping billows');
 const before=Array.from(g.attributes.position.array);effect.update(12.2,defaults,900);
 assert.notDeepEqual(Array.from(g.attributes.position.array).slice(start*3),before.slice(start*3));
 g.dispose();effect.mesh.material.dispose();
});
test('splash starts on the rendered lip contact, not at the rear closure',()=>{
 for(const height of [2,4.2,6])for(const hollow of [0,.4,.75])for(const time of [26,32,48]){
  const s={...defaults,height,hollow};
  const anchor=impactAnchor(0,time,s);
  assert.deepEqual([...anchor],sampleTravellingWave(anchor[0],3/7,time,s));
  const effect=createWhitewater();effect.update(time,s,900);
  const p=effect.mesh.geometry.attributes.position.array;
  let near=0;
  for(let i=0;i<p.length;i+=3)if(anchor[0]-p[i]<.5)near++;
  assert.ok(near>500,'dense spray must start within half a metre of contact');
  effect.mesh.geometry.dispose();effect.mesh.material.dispose();
 }
});
test('explosive energy peaks at landing and declines over 20 metres with a persistent roller',()=>{
 assert.deepEqual(whitewaterEnergy(0),{spray:1.65,roller:1.3});
 assert.ok(Math.abs(whitewaterEnergy(20).spray-1)<1e-9);
 for(let d=1;d<=80;d++){
  assert.ok(whitewaterEnergy(d).spray<=whitewaterEnergy(d-1).spray);
  assert.ok(whitewaterEnergy(d).roller<=whitewaterEnergy(d-1).roller);
 }
 assert.ok(whitewaterEnergy(30).spray>.85);
 assert.ok(whitewaterEnergy(50).spray<whitewaterEnergy(30).spray);
 assert.ok(whitewaterEnergy(78).roller>=.65);
});
test('foam rolls over time and its texture clock freezes with simulation time',()=>{
 const effect=createWhitewater();
 effect.update(32,defaults,900);
 const before=Array.from(effect.mesh.geometry.attributes.position.array);
 effect.update(32.3,defaults,900);
 assert.notDeepEqual(Array.from(effect.mesh.geometry.attributes.position.array),before);
 assert.equal(effect.mesh.material.uniforms.foamTime.value,32.3);
 assert.equal(splashLead(defaults),2.1);
 assert.equal(splashLead({...defaults,height:2}),1);
 assert.equal(splashLead({...defaults,height:6}),3);
 effect.mesh.geometry.dispose();effect.mesh.material.dispose();
});
test('impact pool is finite, repeatable, and confined to the final-descent spray zone',()=>{
 const effect=createWhitewater();
 for(const height of [2,4.2,6])for(const hollow of [0,.4,.75]){
  const s={...defaults,height,hollow};effect.update(32,s,900);
  const p=effect.mesh.geometry.attributes.position.array;
  assert.ok(Array.from(p).every(Number.isFinite));
  const state=waveLifecycle(32,s),mouth=peelPosition(state.peelTime,s)-barrelDimensions(s).contact;
  let early=0;
  for(let i=0;i<p.length;i+=3){assert.ok(p[i]<mouth+splashLead(s));if(p[i]>mouth)early++;}
  assert.ok(early>500,'spray must begin before the nominal contact section');
  for(const name of ['foamSize','foamAlpha'])assert.ok(Array.from(effect.mesh.geometry.attributes[name].array).every(v=>Number.isFinite(v)&&v>=0));
  const before=Array.from(p);effect.update(32,s,900);assert.deepEqual(Array.from(p),before);
 }
 effect.update(0,defaults,900);assert.equal(effect.mesh.visible,false);
 effect.mesh.geometry.dispose();effect.mesh.material.dispose();
});
