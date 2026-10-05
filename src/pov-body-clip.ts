import type * as T from 'three';

/** Surfer POV: the eyes sit inside the body, so in a deep crouch a shoulder, an
 * arm or a knee would fill the lens. Fragments of the surfer within `value`
 * metres of the camera are not drawn (a dithered edge, no hard cut). 0 = off.
 * Shadows use separate depth materials and are unaffected. Clothing is
 * double-sided, so a near-plane cut would show its inside; this does not. */
export const povClipRadius={value:0};
export const POV_CLIP_RADIUS=.5;

const patched=new WeakMap<T.Material,T.Material['onBeforeCompile']>();

/** Add the POV clip to a material, wrapping whatever shader hook it has. Safe
 * to call every frame: it re-wraps only if another hook replaced it. */
export function ensurePovClip(material:T.Material){
 if(patched.get(material)===material.onBeforeCompile)return;
 const inner=material.onBeforeCompile,innerKey=material.customProgramCacheKey;
 const hook:T.Material['onBeforeCompile']=function(this:T.Material,shader,renderer){
  inner.call(this,shader,renderer);
  // (Skip shaders without skinning, or ones already patched through a nested hook.)
  if(!shader.vertexShader.includes('#include <skinning_vertex>')||!shader.fragmentShader.includes('void main() {')||shader.vertexShader.includes('vPovWorld'))return;
  shader.uniforms.povClip=povClipRadius;
  shader.vertexShader='varying vec3 vPovWorld;\n'+shader.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\nvPovWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='uniform float povClip;varying vec3 vPovWorld;\n'+shader.fragmentShader.replace('void main() {',`void main() {
 if(povClip>0.){
  float povD=distance(vPovWorld,cameraPosition),povKeep=smoothstep(povClip-.06,povClip,povD);
  if(povKeep<fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453))discard;
 }`);
 };
 material.onBeforeCompile=hook;
 material.customProgramCacheKey=()=>`${innerKey.call(material)}-povclip1`;
 patched.set(material,hook);material.needsUpdate=true;
}
