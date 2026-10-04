import * as THREE from 'three';
import {GROWERS,leafAtlas,ATLAS_GLSL} from './vendor/kelingking-veg/index.js';

/**
 * Plants grown in code by the Kelingking growers (MIT, Samnang Aing): beach
 * naupaka with spoon-leaf rosettes, coconut palms with drooping leaflets,
 * broadleaf trees and pandanus, built leaf by leaf on a painted leaf atlas.
 * Drawn with a standard (hazeable) material: per-vertex linear albedo,
 * leaves textured from their atlas cell, light through the leaves.
 */
export type GrownSpecies='scaevola'|'palm'|'tree'|'pandanus'|'grass';
export interface GrownModel {geometry:THREE.BufferGeometry;height:number;radius:number}

/** Grow one variant, normalised to unit height (instances scale it to metres). */
export function growPlant(species:GrownSpecies,seed:number,lod=1):GrownModel{
 const p=GROWERS[species](seed,{lod});
 const g=p.builder.geometry(),s=1/p.height;g.scale(s,s,s);g.computeBoundingSphere();
 return {geometry:g,height:p.height,radius:p.radius*s};
}

let atlas:THREE.Texture|undefined;
/** A material for grown plants (the leaf atlas is shared and never disposed). lift: leaf brightness; through: light through the leaves. */
export function grownPlantMaterial({lift=1.7,through=1}:{lift?:number;through?:number}={}){
 const m=new THREE.MeshStandardMaterial({map:atlas??=leafAtlas(),side:THREE.DoubleSide,roughness:.72});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 aColor;attribute vec4 aLeaf;varying vec4 kpColor;varying vec4 kpLeaf;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n kpColor=aColor;kpLeaf=aLeaf;');
  shader.fragmentShader='varying vec4 kpColor;varying vec4 kpLeaf;\n'+ATLAS_GLSL+shader.fragmentShader.replace('#include <map_fragment>',`
   // Albedo is stored as sqrt(linear) per vertex; atlas leaves multiply it and cut their outline.
   vec3 kpAlb=kpColor.rgb*kpColor.rgb;float kind=floor(kpLeaf.x*255.+.5),cell=floor(kpLeaf.z*255.+.5);
   if(kind==1.){vec4 t=texture2D(map,leafAtlasUv(vMapUv,cell));if(t.a<.45)discard;kpAlb*=t.rgb;}
   // Real leaves are dark (~0.1 albedo); lifted for this renderer's light.
   diffuseColor.rgb*=kpAlb*(kind==0.?1.:${lift.toFixed(2)})*(.75+.5*kpLeaf.y);`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n if(floor(kpLeaf.x*255.+.5)>.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.22,.26,.12)*${through.toFixed(2)}*kpColor.a; // light through the leaf`);
 };
 m.customProgramCacheKey=()=>`kelingking-plant-v2-${lift}-${through}`;
 return m;
}
