import * as THREE from 'three';

/**
 * Moonlight on the rider (the user, Oct 2026: "the surfer is pitch black ... render him to have some fullmoon reflection
 * showing some level of detail"): a sheen of moonlight round his outline, as wet skin, hair and boardshorts catch a full
 * moon from behind, brightest on the side toward the moon. Added as reflected light, so it shows on a black shirt as on
 * skin. Only the rider and his board: patched into their own lit materials (the glowing sea's fill and reflections light
 * the rest, water.ts glowFill), so no light is added to the scene and nothing else recompiles. Off by day (strength 0).
 */
export const RIDER_MOON_RIM={/** Sharpness of the outline (higher: a thinner rim). */power:3,/** How much more of it on the moon's side. */moonSide:.6};

export function createRiderMoonRim(){
 const uniforms={riderRim:{value:new THREE.Color(0,0,0)},riderMoon:{value:new THREE.Vector3(0,1,0)}};
 const patched=new WeakSet<THREE.Material>(),rim=new THREE.Color();
 const defaultKey=THREE.Material.prototype.customProgramCacheKey;
 const {power,moonSide}=RIDER_MOON_RIM;
 const glsl=`#include <lights_fragment_end>
  {float nv=saturate(dot(normal,normalize(vViewPosition)));
   // (Peaking a little in from the outline, not on it: on the outline's own pixels it lit up every stair step; and none
   // on folds finer than a pixel, where it sparkled.)
   float rimF=pow(1.-nv,${power.toFixed(2)})*smoothstep(.03,.22,nv)*(1.-smoothstep(.3,.75,fwidth(nv)));
   reflectedLight.indirectSpecular+=riderRim*rimF*(${(1-moonSide).toFixed(2)}+${moonSide.toFixed(2)}*saturate(dot(normal,riderMoon)+.35));}`;
 function patch(material:THREE.Material){
  const m=material as THREE.MeshStandardMaterial;
  if(patched.has(m)||!m.isMeshStandardMaterial)return;
  patched.add(m);
  // (Its own program key, kept apart from the unpatched one's: the default key is its onBeforeCompile's source, the
  // same for every material once wrapped here, so read it now.)
  const before=m.onBeforeCompile,ownKey=m.customProgramCacheKey!==defaultKey?m.customProgramCacheKey:undefined,baseKey=ownKey?'':before.toString();
  m.onBeforeCompile=function(this:THREE.MeshStandardMaterial,shader,renderer){
   before.call(this,shader,renderer);
   Object.assign(shader.uniforms,uniforms);
   shader.fragmentShader='uniform vec3 riderRim,riderMoon;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',glsl);
  };
  m.customProgramCacheKey=()=>(ownKey?ownKey.call(m):baseKey)+'|rider-moon-rim-v1';
  m.needsUpdate=true;
 }
 return {uniforms,
  /** Patch the lit materials under these roots not yet patched (cheap: call now and then, as the rider may change). */
  attach(roots:readonly THREE.Object3D[]){
   for(const root of roots)root.traverse(o=>{const material=(o as THREE.Mesh).material;if(material)for(const m of Array.isArray(material)?material:[material])patch(m);});
  },
  /** Each frame: its colour and strength (linear; 0 by day), the moon's direction (world) and the camera. */
  update(color:readonly number[]|undefined,moon:THREE.Vector3,camera:THREE.Camera){
   if(!color){uniforms.riderRim.value.setRGB(0,0,0);return;}
   uniforms.riderRim.value.copy(rim.setRGB(color[0],color[1],color[2]));
   uniforms.riderMoon.value.copy(moon).transformDirection(camera.matrixWorldInverse);
  }};
}
