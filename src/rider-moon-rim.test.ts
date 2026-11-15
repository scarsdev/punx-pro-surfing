import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createRiderMoonRim} from './rider-moon-rim';

const shader=()=>({uniforms:{} as Record<string,{value:unknown}>,vertexShader:'',fragmentShader:'void main(){\n#include <lights_fragment_end>\n}'}) as unknown as THREE.WebGLProgramParametersWithUniforms;

test('the moon rims the rider by night: his lit materials only, their own patches and program keys kept apart (user, Oct 2026)',()=>{
 const rim=createRiderMoonRim(),rider=new THREE.Group();
 const skin=new THREE.MeshStandardMaterial(),shirt=new THREE.MeshPhysicalMaterial(),flat=new THREE.MeshBasicMaterial();
 let ownRan=0;skin.onBeforeCompile=s=>{ownRan++;s.fragmentShader+='// athletic skin';};skin.customProgramCacheKey=()=>'surfer-athletic-skin-v2';
 rider.add(new THREE.Mesh(new THREE.BufferGeometry(),skin),new THREE.Mesh(new THREE.BufferGeometry(),[shirt,flat]));
 const plainKey=new THREE.MeshPhysicalMaterial().customProgramCacheKey();
 rim.attach([rider]);rim.attach([rider]);
 assert.equal(skin.customProgramCacheKey(),'surfer-athletic-skin-v2|rider-moon-rim-v1','its own key, marked');
 assert.equal(shirt.customProgramCacheKey(),plainKey+'|rider-moon-rim-v1');
 const s=shader();skin.onBeforeCompile(s,undefined as never);
 assert.equal(ownRan,1,'its own patch still runs, once (attached twice)');
 assert.match(s.fragmentShader,/athletic skin/);assert.match(s.fragmentShader,/riderRim\*rimF/);assert.ok(s.uniforms.riderRim&&s.uniforms.riderMoon);
 assert.equal(flat.customProgramCacheKey(),new THREE.MeshBasicMaterial().customProgramCacheKey(),'unlit materials left alone');
});

test('it is off by day and follows the moon into the camera\'s view',()=>{
 const rim=createRiderMoonRim(),camera=new THREE.PerspectiveCamera();camera.position.set(0,2,10);camera.lookAt(0,0,0);camera.updateMatrixWorld();
 rim.update(undefined,new THREE.Vector3(0,1,0),camera);assert.equal(rim.uniforms.riderRim.value.getHex(),0,'by day');
 rim.update([.16,.24,.5],new THREE.Vector3(0,0,-1),camera);
 assert.ok(rim.uniforms.riderRim.value.b>rim.uniforms.riderRim.value.r,'moonlight blue');
 assert.ok(rim.uniforms.riderMoon.value.z<-.9,'a moon beyond the rider is away from the camera in view space');
});
