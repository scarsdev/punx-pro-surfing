import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,ShaderLib,UniformsUtils,type WebGLRenderer} from 'three';
import {ensurePovClip,povClipRadius} from './pov-body-clip';

function compile(material:MeshStandardMaterial){
 const shader={uniforms:UniformsUtils.clone(ShaderLib.standard.uniforms),vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
 material.onBeforeCompile(shader as never,{} as WebGLRenderer);return shader;
}

test('the POV body clip wraps existing shader hooks once and keeps them',()=>{
 const material=new MeshStandardMaterial();let lighting=0;
 material.onBeforeCompile=()=>{lighting++;};material.customProgramCacheKey=()=>'lit';
 ensurePovClip(material);ensurePovClip(material);
 const shader=compile(material);
 assert.equal(lighting,1,'the existing hook still runs');
 assert.equal(shader.vertexShader.split('vPovWorld=').length-1,1);
 assert.ok(shader.fragmentShader.includes('discard'));
 assert.equal((shader.uniforms as Record<string,unknown>).povClip,povClipRadius,'one shared radius drives every material');
 assert.match(material.customProgramCacheKey(),/^lit-povclip/);
});

test('if another hook replaces it, the clip is re-applied without doubling up',()=>{
 const material=new MeshStandardMaterial();ensurePovClip(material);
 const mine=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){mine.call(this,shader,renderer);}; // e.g. the lighting toggle wrapping it
 ensurePovClip(material);
 const shader=compile(material);
 assert.equal(shader.vertexShader.split('varying vec3 vPovWorld').length-1,1);
});
