import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {applySurferLighting} from './surfer-lighting';

test('comparison restores materials and shadows without changing mesh or rig',()=>{
 const root=new T.Group(),geometry=new T.BoxGeometry(),material=new T.MeshStandardMaterial({roughness:.9});
 const body=new T.SkinnedMesh(geometry,material);body.name='SuperHero_Male';root.add(body);
 const skeleton=body.skeleton,compile=material.onBeforeCompile,key=material.customProgramCacheKey;
 applySurferLighting(root,true);
 assert.equal(material.roughness,.56);assert.ok(body.castShadow&&body.receiveShadow);
 const cacheKey=material.customProgramCacheKey();
 applySurferLighting(root,true);assert.equal(material.customProgramCacheKey(),cacheKey);
 assert.equal(body.geometry,geometry);assert.equal(body.skeleton,skeleton);
 applySurferLighting(root,false);
 assert.equal(material.roughness,.9);assert.equal(material.onBeforeCompile,compile);assert.equal(material.customProgramCacheKey,key);
 assert.ok(!body.castShadow&&!body.receiveShadow);
 geometry.dispose();material.dispose();
});

test('shader patch preserves the existing skin hook and inserts roughness detail once',()=>{
 const material=new T.MeshStandardMaterial(),mesh=new T.Mesh(new T.BoxGeometry(),material);mesh.name='SuperHero_Male';
 material.onBeforeCompile=shader=>{shader.fragmentShader+='\n// existing skin tint';};
 applySurferLighting(mesh,true);applySurferLighting(mesh,true);
 const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
 material.onBeforeCompile(shader as unknown as T.WebGLProgramParametersWithUniforms,{} as T.WebGLRenderer);
 assert.ok(shader.fragmentShader.includes('// existing skin tint'));
 assert.equal(shader.fragmentShader.split('float surfaceVariation=').length,2);
 assert.ok(shader.vertexShader.includes('vSurferSurface=position;'));
 mesh.geometry.dispose();material.dispose();
});
