import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Mesh} from 'three';
import {finishVenueShot,finishVenueYaw,finishVenueWorldPoint,newFinishDestination} from './finish-venue-profile';
import {createFinishReefSurf} from './finish-reef-surf';
import {reefLine} from './reef-topography';

test('inland ceremony shots look toward the coast, while transformed bathymetry stays in map coordinates',()=>{
 for(const id of ['desert-point','teahupoo','hts'] as const){
  const target=newFinishDestination(id,new Vector3(500,0,reefLine(id,500)));
  const shot=finishVenueShot(id,target);assert(shot.focus.z>shot.position.z,'camera faces inland');
  const yaw=finishVenueYaw(id),original=new Vector3(21,0,-18),local=original.clone().applyAxisAngle(new Vector3(0,1,0),-yaw);
  const world=finishVenueWorldPoint(id,target,local.x,local.z);
  assert(Math.abs(world.x-target.x-original.x)<1e-7);assert(Math.abs(world.z-target.z-original.z)<1e-7);
 }
});
test('turning a ceremony never rotates or moves its reef sets',()=>{
 const target=new Vector3(575,.8,280),a=createFinishReefSurf('desert-point',target),b=createFinishReefSurf('desert-point',target),yaw=2.4;
 b.setVenueYaw(yaw);b.root.rotation.y=yaw;
 try{
  a.update(8);b.update(8);b.root.updateMatrixWorld(true);
  const pa=(a.root.children[0] as Mesh).geometry.attributes.position,pb=(b.root.children[0] as Mesh).geometry.attributes.position;
  for(let i=0;i<pa.count;i+=17){const expected=new Vector3().fromBufferAttribute(pa,i),actual=new Vector3().fromBufferAttribute(pb,i).applyMatrix4(b.root.matrixWorld);assert(actual.distanceTo(expected)<.0001);}
 }finally{a.dispose();b.dispose();}
});
