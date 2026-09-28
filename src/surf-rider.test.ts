import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,Quaternion,Vector3} from 'three';
import {anatomyGeometry,createSurfRider} from './surf-rider';
import {surferPose} from './surf-pose';

test('anatomy loft has finite outward-facing normals',()=>{
 const g=anatomyGeometry([[-.5,.1,.08],[0,.13,.1],[.5,.1,.08]]);
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 for(let i=0;i<p.count;i++){
  assert.ok(Number.isFinite(n.getX(i)+n.getY(i)+n.getZ(i)));
  assert.ok(p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i)>0);
 }
 g.dispose();
});
test('rider updates finite transforms and disposes every owned geometry',()=>{
 const rider=createSurfRider();let meshes=0,disposed=0;
 rider.root.traverse(o=>{if(o instanceof Mesh){meshes++;o.geometry.addEventListener('dispose',()=>disposed++);}});
 for(const lean of [-.9,0,.9]){
  rider.update(surferPose(new Vector3(),new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1),lean*.6,.8,lean,.7),new Quaternion());
  rider.root.updateMatrixWorld(true);
  rider.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
 }
 rider.dispose();assert.equal(disposed,meshes);
});
