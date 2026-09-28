import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {beachEdge} from './beach-stage-environment';
import {createBeachStageBreakers,placeBeachBreaker} from './beach-stage-breakers';

test('beach breakers follow the curved coast and throw towards shore',()=>{
 for(const along of [0,15,30,45,58]){
  const a=placeBeachBreaker(along,0,0,new T.Vector3());
  const b=placeBeachBreaker(along,2,0,new T.Vector3());
  const outer=placeBeachBreaker(along,0,1,new T.Vector3());
  assert.ok(Math.abs(a.x-beachEdge(a.z)-12)<1e-10);
  assert.ok(Math.abs(b.x-a.x+1.4)<1e-10);assert.equal(b.z,a.z);
  assert.ok(Math.abs(outer.x-a.x-9)<1e-10);
 }
});

test('a full beach-wave cycle stays offshore, finite and clear of foreground bathers',()=>{
 const material=new T.MeshBasicMaterial(),water=createBeachStageBreakers(material);
 let high=0,foamy=false;
 for(let time=0;time<13;time+=.5){
  water.update(time);
  for(const mesh of water.root.children as T.Mesh[]){
   const p=mesh.geometry.attributes.position,f=mesh.geometry.attributes.foamAmount;
   for(let i=0;i<p.count;i++){
    assert.ok(Number.isFinite(p.getY(i)));
    assert.ok(p.getX(i)-beachEdge(p.getZ(i))>2,'no crest/foam crosses the sand');
    assert.ok(p.getZ(i)<=-2,'bathers at Z=7.5 remain outside the breaker mesh');
    high=Math.max(high,p.getY(i));foamy ||= f.getX(i)>.5;
   }
  }
 }
 assert.ok(high>1 && high<1.4,'human-scale breaking crest');assert.ok(foamy);
 water.dispose();material.dispose();
});
