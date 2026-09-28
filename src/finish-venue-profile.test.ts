import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createRideFinish,finishSummary} from './ride-finish';
import {FINISH_VENUES,newFinishDestination} from './finish-venue-profile';
import {sampleReef,reefLine,coastalReserved} from './reef-topography';
import {createFinishReefSurf} from './finish-reef-surf';
test('all four new venues cut from the water to the exact deck or beach contact',()=>{
 for(const id of ['teahupoo','hts','desert-point','snapper'] as const){
  const start=new Vector3(500,0,reefLine(id,500));const f=createRideFinish();assert(f.start(id,start,0,finishSummary(0,0,[],true)));
  assert.equal(f.sample().onFoot,true);assert.equal(f.sample().cutOpacity,1);assert.equal(f.sample().standing,1);assert(f.sample().position.equals(newFinishDestination(id,start)));
  f.step(7);assert.equal(f.sample().cutOpacity,0);assert(f.sample().position.equals(f.target));
  if(id==='snapper'||id==='desert-point')assert.equal(f.target.y,sampleReef(id,f.target.x,f.target.z,f.length).height);else {assert.equal(f.target.y,FINISH_VENUES[id].deck);assert(sampleReef(id,f.target.x,f.target.z,f.length).height<0);}
  f.reset();assert.equal(f.active,false);
 }
});
test('background surf has finite changing geometry and releases its meshes',()=>{
 const surf=createFinishReefSurf('teahupoo',new Vector3(535,1.05,300));
 surf.update(0);const mesh=surf.root.children[0] as import('three').Mesh;const before=Array.from(mesh.geometry.attributes.position.array);
 surf.update(4);assert.notDeepEqual(Array.from(mesh.geometry.attributes.position.array),before);
 for(const child of surf.root.children)for(const n of (child as import('three').Mesh).geometry.attributes.position.array)assert.ok(Number.isFinite(n));
 surf.dispose();assert.equal(surf.root.parent,null);
});

test('Desert warung stays on its beach plot for every ride endpoint, clear of procedural planting',()=>{
 for(const length of [240,540,800]){
  const a=newFinishDestination('desert-point',new Vector3(-100,0,0),length);
  const b=newFinishDestination('desert-point',new Vector3(1800,0,0),length);
  assert(a.equals(b));assert(a.y>0.5);
  for(const dx of [-14,0,14])for(const dz of [-14,0,14]){
   const x=a.x+dx,z=a.z+dz;
   assert(coastalReserved('desert-point',x,z-reefLine('desert-point',x),length));
  }
 }
});
