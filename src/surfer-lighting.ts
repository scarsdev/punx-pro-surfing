import * as T from 'three';
type Original={roughness:number;compile:T.Material['onBeforeCompile'];key:T.Material['customProgramCacheKey']};
const originals=new WeakMap<T.MeshStandardMaterial,Original>();
const shadowOriginals=new WeakMap<T.Mesh,{cast:boolean;receive:boolean}>();
/** Reversible, load/toggle-only material comparison. Reuses textures, preserves rig. */
export function applySurferLighting(root:T.Object3D,enabled:boolean){
 root.traverse(object=>{
  if(!(object instanceof T.Mesh))return;
  const materials=Array.isArray(object.material)?object.material:[object.material];
  if(!materials.some(m=>m instanceof T.MeshStandardMaterial))return;
  if(!shadowOriginals.has(object))shadowOriginals.set(object,{cast:object.castShadow,receive:object.receiveShadow});
  const shadow=shadowOriginals.get(object)!;
  object.castShadow=enabled||shadow.cast;object.receiveShadow=enabled||shadow.receive;
  const wetShirt=object.name==='Surfer_Wind_Tshirt';
  const skin=object.name==='SuperHero_Male',cloth=object.name==='Surfer_Black_Boardshorts'||object.name==='Surfer_Wind_Tshirt';
  if(!skin&&!cloth)return;
  for(const material of materials){
   if(!(material instanceof T.MeshStandardMaterial))continue;
   if(!originals.has(material))originals.set(material,{roughness:material.roughness,compile:material.onBeforeCompile,key:material.customProgramCacheKey});
   const original=originals.get(material)!;
   if(!enabled){material.roughness=original.roughness;material.onBeforeCompile=original.compile;material.customProgramCacheKey=original.key;material.needsUpdate=true;continue;}
   material.roughness=skin?.56:wetShirt?.42:.91;
   material.onBeforeCompile=function(shader,renderer){
    original.compile.call(this,shader,renderer);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSurferSurface;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSurferSurface=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSurferSurface;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     float surfaceVariation=sin(vSurferSurface.x*31.0)*sin(vSurferSurface.y*23.0+vSurferSurface.z*19.0);
     ${skin?`float dryHead=smoothstep(1.48,1.65,vSurferSurface.y);
     roughnessFactor=clamp(roughnessFactor+surfaceVariation*.07+dryHead*.14,.40,.80);`:wetShirt?`roughnessFactor=clamp(roughnessFactor+surfaceVariation*.035,.36,.50);`:`roughnessFactor=clamp(roughnessFactor+surfaceVariation*.035,.86,.98);`}
    `);
   };
   material.customProgramCacheKey=()=>`${original.key.call(material)}-r186-${skin?'wet-skin':wetShirt?'wet-shirt':'cloth'}-1`;
   material.needsUpdate=true;
  }
 });
}
