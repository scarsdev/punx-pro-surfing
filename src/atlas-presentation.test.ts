import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAtlasPresentation} from './atlas-presentation';

test('Atlas kit shares canopy resources, restores borrowed meshes and disposes owned resources once',()=>{
 const root=new THREE.Group(),geometry=new THREE.IcosahedronGeometry(1,1),material=new THREE.MeshStandardMaterial();
 const a=new THREE.InstancedMesh(geometry,material,3),b=new THREE.InstancedMesh(geometry,material,2);
 a.name=b.name='Coastal shrubs and broken forest canopy';root.add(a,b);
 let borrowedDisposals=0;geometry.addEventListener('dispose',()=>borrowedDisposals++);material.addEventListener('dispose',()=>borrowedDisposals++);
 const kit=createAtlasPresentation(root);
 assert.notEqual(a.geometry,geometry);assert.equal(a.geometry,b.geometry);assert.equal(a.material,b.material);assert.notEqual(a.material,material);
 const canopy=a.geometry,finish=a.material;
 assert.ok(canopy.attributes.position.count<500,'shared crown stays inexpensive');
 const pos=canopy.attributes.position;
 for(let i=0;i<pos.count;i++)assert.ok([pos.getX(i),pos.getY(i),pos.getZ(i)].every(Number.isFinite));
 let ownedDisposals=0;canopy.addEventListener('dispose',()=>ownedDisposals++);finish.addEventListener('dispose',()=>ownedDisposals++);
 kit.setRelief(true);kit.dispose();kit.dispose();
 assert.equal(a.geometry,geometry);assert.equal(a.material,material);assert.equal(b.material,material);
 assert.equal(a.castShadow,false);assert.equal(a.receiveShadow,false);
 assert.equal(ownedDisposals,2);assert.equal(borrowedDisposals,0);
 geometry.dispose();material.dispose();
});

test('ground keeps its exact geometry and transforms while receiving the Atlas material',()=>{
 const root=new THREE.Group(),g=new THREE.PlaneGeometry(10,10),m=new THREE.MeshStandardMaterial({vertexColors:true});
 g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.3),3));
 const mesh=new THREE.Mesh(g,m);mesh.name='snapper: seabed and shoreline';mesh.position.set(4,8,12);root.add(mesh);
 const positions=Array.from(g.attributes.position.array),kit=createAtlasPresentation(root);
 assert.equal(mesh.geometry,g);assert.deepEqual(Array.from(g.attributes.position.array),positions);assert.deepEqual(mesh.position.toArray(),[4,8,12]);
 assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,true);
 kit.dispose();assert.equal(mesh.material,m);g.dispose();m.dispose();
});


test('inland extension belongs to the Atlas and is removed on location changes',()=>{
 const root=new THREE.Group(),kit=createAtlasPresentation(root,{id:'jbay',length:480});
 assert.equal(root.children.length,1);
 const mesh=root.children[0] as THREE.Mesh;
 assert.equal(mesh.name,'Atlas continuous inland terrain');
 assert.ok(mesh.geometry.attributes.position.count<5000);
 kit.dispose();assert.equal(root.children.length,0);
 const island=createAtlasPresentation(root,{id:'cloudbreak',length:360});
 assert.equal(root.children.length,0,'oceanic Cloudbreak never gets a mainland extension');island.dispose();
});
