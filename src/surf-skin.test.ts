import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {createSkinnedSurfer} from './surf-skin';
import {surferPose} from './surf-pose';
test('surfer is a single connected indexed surface with normalized skin weights',()=>{
 const rider=createSkinnedSurfer(),g=rider.mesh.geometry,weights=g.getAttribute('skinWeight'),index=g.index!;
 const parent=Array.from({length:weights.count},(_,i)=>i);
 const find=(n:number):number=>parent[n]===n?n:parent[n]=find(parent[n]);
 for(let i=0;i<index.count;i+=3){const a=find(index.getX(i));for(let j=1;j<3;j++)parent[find(index.getX(i+j))]=a;}
 assert.equal(new Set(parent.map((_,i)=>find(i))).size,1);
 for(let i=0;i<weights.count;i++)assert.ok(Math.abs(weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)-1)<1e-6);
 for(const lean of [-.8,0,.8]){
  rider.update(surferPose(new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1),lean*.7,.7,lean,.7),new Quaternion());
  rider.mesh.skeleton.update();
  for(let i=0;i<weights.count;i+=13){const v=rider.mesh.getVertexPosition(i,new Vector3());assert.ok(v.toArray().every(Number.isFinite));assert.ok(v.length()<3);}
 }
 rider.dispose();
});
