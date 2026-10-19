import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSceneryClearance} from './scenery-clearance';

function coast(){
 const root=new THREE.Group(),land=new THREE.Group();land.userData.dryLand=true;root.add(land);
 // A 10 m house at (100, 0, 0), and a 20 m palm (unit geometry 0.8 wide) at (0, 0, 100).
 const house=new THREE.InstancedMesh(new THREE.BoxGeometry(10,10,10).translate(0,5,0),undefined,1);house.name='Houses: walls';
 house.setMatrixAt(0,new THREE.Matrix4().makeTranslation(100,0,0));
 const palm=new THREE.InstancedMesh(new THREE.BoxGeometry(.8,1,.8).translate(0,.5,0),undefined,1);palm.name='Plants (grown palm, shadow caster)';
 palm.setMatrixAt(0,new THREE.Matrix4().compose(new THREE.Vector3(0,0,100),new THREE.Quaternion(),new THREE.Vector3(20,20,20)));
 // An impostor card forest: one 20 m tree at (-100, 0, 0).
 const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.PlaneGeometry(2,2).attributes.position);
 g.setAttribute('iPosScale',new THREE.InstancedBufferAttribute(new Float32Array([-100,0,0,20]),4));g.setAttribute('iYawTint',new THREE.InstancedBufferAttribute(new Float32Array([0,0,1,0]),4));g.instanceCount=1;
 const cards=new THREE.Mesh(g);cards.name='Real coastline forest (impostors)';
 land.add(house,palm,cards);
 // Plants refilled around the view (level of detail) are left out: the full set is there as well.
 const lod=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),undefined,1);lod.name='Plants (grown palm)';lod.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 lod.setMatrixAt(0,new THREE.Matrix4().compose(new THREE.Vector3(0,0,-100),new THREE.Quaternion(),new THREE.Vector3(30,30,30)));land.add(lod);
 // Scenery that isn't dry land (the reef, the water) never blocks.
 const reef=new THREE.InstancedMesh(new THREE.BoxGeometry(50,50,50),undefined,1);root.add(reef);
 return root;
}

test('sightlines are blocked by houses, palm crowns and trunks, and impostor trees, not by open ground',()=>{
 const frame=new THREE.Group(),root=coast();frame.add(root);
 const c=createSceneryClearance(root,frame);
 assert.ok(!c.clear([100,5,-50],[100,5,50]),'through the house');
 assert.ok(c.clear([100,12,-50],[100,12,50]),'over the house');
 assert.ok(!c.clear([0,16,50],[0,16,150]),'through the palm crown');
 assert.ok(!c.clear([0,4,50],[0,4,150]),'into the trunk');
 assert.ok(c.clear([3,4,50],[3,4,150]),'beside the trunk, under the crown');
 assert.ok(!c.clear([-100,4,-50],[-100,4,50]),'into an impostor tree');
 assert.ok(!c.clear([100,5,0],[100,5,0]),'standing inside the house');
 assert.ok(c.clear([0,15,-150],[0,15,-50]),'(the level-of-detail copies are left out)');
 assert.ok(c.clear([-50,5,-50],[50,5,-50]),'open ground');
 assert.ok(c.clear([-50,5,-500],[1200,5,-480]),'a long sightline across the grid that misses them');
 assert.ok(!c.clear([-500,5,-3],[700,5,2]),'a long one through the house');
});

test('a coast that slides or mirrors as a whole takes its scenery with it, without building it again',()=>{
 // Duranbah: the coast slides with the ride (coast-parallax.ts), and an A-frame's other shoulder mirrors it about the peak.
 const frame=new THREE.Group(),root=coast();root.matrixAutoUpdate=false;frame.add(root);
 const c=createSceneryClearance(root,frame);
 assert.ok(!c.clear([100,5,-50],[100,5,50]),'the house where it was built');
 root.matrix.makeTranslation(40,0,25);
 assert.ok(c.clear([100,5,-50],[100,5,50]),'gone from there once the coast has slid');
 assert.ok(!c.clear([140,5,-50],[140,5,50]),'and in the way where it now stands');
 root.matrix.makeScale(-1,1,1).premultiply(new THREE.Matrix4().makeTranslation(40,0,0)); // mirrored about x = 20
 assert.ok(!c.clear([-60,5,-50],[-60,5,50]),'mirrored to the far side of the peak');
 assert.ok(c.clear([100,5,-50],[100,5,50]));
});
