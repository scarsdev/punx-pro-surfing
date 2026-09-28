import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {featherSample,createArcadeCrest} from './arcade-crest';
test('feathering is deterministic, finite and absent before breaking',()=>{
 for(const time of [0,20,26,40,60])for(let i=0;i<360;i+=7)for(const t of [0,.5,1]){
  const p=featherSample(i,t,time,defaults);
  assert.deepEqual(p,featherSample(i,t,time,defaults));
  assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.alpha>=0&&p.alpha<=1);
  if(time===0)assert.equal(p.alpha,0);
 }
});
test('feather pool reuses buffers and releases GPU resources',()=>{
 const crest=createArcadeCrest(),position=crest.mesh.geometry.attributes.position;
 crest.update(26,defaults);crest.update(30,defaults);
 assert.equal(crest.mesh.geometry.attributes.position,position);assert.equal(position.count,10080);
 assert.equal(crest.mesh.geometry.drawRange.count,360*6*6);
 crest.update(30,defaults,undefined,true);assert.equal(crest.mesh.geometry.drawRange.count,720*6*6);
 assert.ok(Array.from(position.array).every(Number.isFinite));
 let releases=0;crest.mesh.geometry.addEventListener('dispose',()=>releases++);crest.mesh.material.addEventListener('dispose',()=>releases++);
 crest.dispose();assert.equal(releases,2);
});
