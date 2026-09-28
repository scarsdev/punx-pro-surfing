import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BREAK_IDS,BREAK_CONFIG,createBreakProfile,breakPosition} from './break-profile';
import {ridingDefaults,sampleTravellingWave} from './wave';
import {sampleReef,reefBounds} from './reef-topography';
import {CLOSEOUT_SECONDS,sampleCloseoutRide} from './wave-closeout';
import {fitRideGeography,geographyReferenceZ,pocketArrivalTime} from './ride-geography';
import {createBreakEnvironment} from './break-environment';
import {createReefUniforms} from './reef-optics';

test('all six longer rides, seed variations and supported lengths stay over water through runout',()=>{
 for(const id of BREAK_IDS){
  const config=BREAK_CONFIG[id];
  for(const length of [config.minLength,config.length,config.maxLength])for(const seed of [1,2,17]){
   const profile=createBreakProfile(id,seed,length,config.start),s={...ridingDefaults,profile};
   const fit=fitRideGeography(s),bounds=reefBounds(id,length);
   for(let i=0;i<=70;i++){
    const x=breakPosition(profile,profile.start+(1-profile.start)*i/70);
    for(const lag of [0,16,32])for(const u of [.08,.18,.28]){
     const time=pocketArrivalTime(profile,x+lag,s),point=sampleTravellingWave(x,u,time,s);
     const floor=sampleReef(id,x,geographyReferenceZ(fit,x,point[2]),length).height;
     assert.ok(floor<-.25,`${id} length=${length} seed=${seed} q=${i/70} lag=${lag}: terrain ${floor}`);
    }
   }
   const end=breakPosition(profile,1),time=pocketArrivalTime(profile,end+32,s);
   for(let age=0;age<=CLOSEOUT_SECONDS;age+=.3){
    const point=sampleCloseoutRide(end,.28,12,age,time+age,s);
    for(const dx of [-4,0,4])for(const dz of [-4,0,4]){
     const x=point[0]+dx,z=geographyReferenceZ(fit,x,point[2]+dz);
     assert.ok(x>bounds.x0&&x<bounds.x1,`${id}: exit remains on the terrain tile`);
     assert.ok(sampleReef(id,x,z,length).height<-.25,`${id} length=${length} seed=${seed}: dry exit at ${age}s`);
    }
   }
  }
 }
});

test('actual coastal and rock meshes clear the extended riding line and whitewater exit',()=>{
 for(const id of BREAK_IDS){
  const profile=createBreakProfile(id),s={...ridingDefaults,profile},env=createBreakEnvironment();
  try{
   env.configure(id,profile.length,BREAK_CONFIG[id].hand,s);env.update(0);env.root.updateMatrixWorld(true);
   const targets:THREE.Object3D[]=[];
   const collect=(o:THREE.Object3D)=>{if(!o.visible)return;if(o instanceof THREE.Mesh)targets.push(o);for(const child of o.children)collect(child);};collect(env.root);
   const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,101);
   for(const progress of [0,.13,.31,.57,.79,.93,1]){
    const x=breakPosition(profile,progress),time=pocketArrivalTime(profile,x+16,s);
    for(const age of progress===1?[0,4.5,9]:[0]){
     const p=sampleCloseoutRide(x,.18,12,age,time+age,s);
     for(const dz of [-3,0,3]){
      ray.ray.origin.set(p[0],100,p[2]+dz);
      const hit=ray.intersectObjects(targets,false)[0];
      assert.ok(!hit||hit.point.y<-.1,`${id} ${progress} +${age}s: hits ${hit?.object.name||hit?.object.type} at ${hit?.point.y}`);
     }
    }
   }
  }finally{env.dispose();}
 }
});

test('scenery and optical reef share one static fit; Atlas and judging retain reference geography',()=>{
 const env=createBreakEnvironment(),atlas=createBreakEnvironment({atlas:true}),optics=createReefUniforms();env.bind(optics);
 try{
  const profile=createBreakProfile('jbay',2),s={...ridingDefaults,profile};env.configure('jbay',profile.length,-1,s);
  const children=env.root.children.slice(),texture=env.uniforms.reefMap.value,matrix=env.root.matrix.clone(),fit=env.geography;
  for(const x of [20,300,644])for(const z of [0,100,500]){
   const world=new THREE.Vector3(x,0,z).applyMatrix4(matrix);
   assert.ok(Math.abs(geographyReferenceZ(fit,x,world.z)-z)<1e-8);
   assert.ok(Math.abs(world.z-env.worldZ(x,z))<1e-8);
   const drift=optics.reefDrift.value;
   assert.ok(Math.abs((world.z-drift.y-(x-20)*drift.x)/drift.z-z)<1e-8,'shader samples the same bed');
  }
  env.update(500);env.configure('jbay',profile.length,1,{...s});
  assert.deepEqual(env.root.matrix,matrix);assert.deepEqual(env.root.children,children);assert.equal(env.uniforms.reefMap.value,texture);
  env.configure('jbay',profile.length,1,{...s,waveSpeed:30});assert.notDeepEqual(env.root.matrix,matrix);assert.equal(env.uniforms.reefMap.value,texture);
  atlas.configure('jbay',profile.length,1,s);assert.ok(atlas.root.matrix.equals(new THREE.Matrix4()));
  env.configure('jbay',profile.length,1);assert.ok(env.root.matrix.equals(new THREE.Matrix4()));assert.deepEqual(optics.reefDrift.value.toArray(),[0,0,1]);
 }finally{env.dispose();atlas.dispose();}
});
