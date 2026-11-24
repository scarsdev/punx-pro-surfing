import * as THREE from 'three';
import {GROWERS,leafAtlas,ATLAS_GLSL} from './vendor/kelingking-veg/index.js';
import type {FoliageLook} from './coast-light';

/**
 * Plants grown in code by the Kelingking growers (MIT, Samnang Aing): beach
 * naupaka with spoon-leaf rosettes, coconut palms with drooping leaflets,
 * broadleaf trees and pandanus, built leaf by leaf on a painted leaf atlas.
 * Drawn with a standard (hazeable) material: per-vertex linear albedo, leaves
 * textured from their atlas cell. The coast's light (coast-light.ts) adds what
 * Kelingking's plant material does: light through the crown, through the leaf,
 * the sky seen from inside the crown and the sheen of waxy leaves.
 */
export type GrownSpecies='scaevola'|'palm'|'tree'|'pandanus'|'oldPandanus'|'grass'|'faceScrub';
export interface GrownModel {geometry:THREE.BufferGeometry;height:number;radius:number;foliage:FoliageLook}

/** Grow one variant, normalised to unit height (instances scale it to metres). */
/** The seed of a species' variant: the near 3D plants and their impostors are the same plants. */
export const grownSeed=(species:GrownSpecies,variant:number)=>77+variant*131+species.length*7;
export function growPlant(species:GrownSpecies,seed:number,lod=1):GrownModel{
 const p=GROWERS[species](seed,{lod}) as ReturnType<typeof GROWERS['tree']>&{density?:number;trans?:number;gloss?:number};
 const g=p.builder.geometry(),s=1/p.height;g.scale(s,s,s);g.computeBoundingSphere();
 const foliage:FoliageLook={crownC:new THREE.Vector3(...p.crownC).multiplyScalar(s),crownR:new THREE.Vector3(...p.crownR).multiplyScalar(s),
  // (Their density is per metre of the plant at its grown height: per unit height here.)
  density:(p.density??.5)*p.height,trans:p.trans??.3,gloss:p.gloss??.5,shadeAttr:true};
 return {geometry:g,height:p.height,radius:p.radius*s,foliage};
}

let atlas:THREE.Texture|undefined;
export const grownLeafAtlas=()=>atlas??=leafAtlas();

/** A material for one grown species (the leaf atlas is shared and never disposed). */
export function grownPlantMaterial(foliage?:FoliageLook){
 const m=new THREE.MeshStandardMaterial({map:grownLeafAtlas(),side:THREE.DoubleSide,roughness:.6});
 m.userData.foliage=foliage;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 aColor;attribute vec4 aLeaf;varying vec4 kpColor;varying vec4 kpLeaf;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n kpColor=aColor;kpLeaf=aLeaf;');
  shader.fragmentShader='varying vec4 kpColor;varying vec4 kpLeaf;\n'+ATLAS_GLSL+shader.fragmentShader.replace('#include <map_fragment>',`
   // Albedo is stored as sqrt(linear) per vertex; atlas leaves multiply in their painting (x2,
   // as Kelingking's plant material) and cut their outline. Leaves built to their outline (3)
   // take the painting only.
   vec3 kpAlb=kpColor.rgb*kpColor.rgb;float kind=floor(kpLeaf.x*255.+.5),cell=floor(kpLeaf.z*255.+.5);
   if(kind==1.){vec4 t=texture2D(map,leafAtlasUv(vMapUv,cell));if(t.a<.45)discard;kpAlb*=t.rgb*2.;}
   else if(kind==3.)kpAlb*=texture2D(map,leafAtlasUv(vMapUv,cell)).rgb*2.;
   diffuseColor.rgb*=kpAlb;`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=floor(kpLeaf.x*255.+.5)==0.?.9:mix(.62,.3,kpLeaf.w); // glossy leaves (the naupaka) sharper');
 };
 m.customProgramCacheKey=()=>'kelingking-plant-v3';
 m.userData.coastDepth=grownPlantDepthMaterial();
 return m;
}

let depth:THREE.MeshDepthMaterial|undefined;
/** The shadow bake's version: the leaves keep their cut-out outlines. */
export function grownPlantDepthMaterial(){
 if(depth)return depth;
 const m=new THREE.MeshDepthMaterial({side:THREE.DoubleSide,map:grownLeafAtlas()});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 aLeaf;varying vec4 kpLeaf;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n kpLeaf=aLeaf;');
  shader.fragmentShader='varying vec4 kpLeaf;\n'+ATLAS_GLSL+shader.fragmentShader.replace('#include <map_fragment>',`
   if(floor(kpLeaf.x*255.+.5)==1.&&texture2D(map,leafAtlasUv(vMapUv,floor(kpLeaf.z*255.+.5))).a<.45)discard;`);
 };
 m.customProgramCacheKey=()=>'kelingking-plant-depth-v1';
 return depth=m;
}

/** Kelingking's colour shift per plant: some greener, some yellower (scatter.js, tint -1..1). */
export function plantTint(t:number,c=new THREE.Color()){
 const k=Math.max(-1,Math.min(1,t))*.5+.5;
 return c.setRGB(.82+(1.16-.82)*k,.96+(1.08-.96)*k,.8+(.86-.8)*k);
}
