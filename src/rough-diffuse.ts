import * as THREE from 'three';

// EON rough diffuse (three r187, MeshPhysicalMaterial.diffuseRoughness): sand, rock and cloth stay bright toward a
// low sun and flatten off at the edges, where Lambert falls away like smooth plastic. HIGH graphics only
// (graphics-quality.ts roughDiffuse): a few dozen more instructions per light per pixel, and the coast fills the frame.

/** How rough each kind's diffuse is: 0 is Lambert, 1 the roughest EON. */
export const ROUGH_DIFFUSE={ground:1,rock:.8,cloth:.9};
export type RoughDiffuseKind=keyof typeof ROUGH_DIFFUSE;

const materials=new Set<THREE.MeshPhysicalMaterial>();
let on=false;
function apply(material:THREE.MeshPhysicalMaterial){
 const value=on?ROUGH_DIFFUSE[material.userData.roughDiffuse as RoughDiffuseKind]:0;
 // (On or off is another program, USE_DIFFUSE_ROUGHNESS: three only looks again after needsUpdate.)
 if((value>0)!==(material.diffuseRoughness>0))material.needsUpdate=true;
 material.diffuseRoughness=value;
}
/** Give `material` its kind's rough diffuse whenever the setting has it on; forgotten once the material is disposed. */
export function roughDiffuse<M extends THREE.MeshPhysicalMaterial>(material:M,kind:RoughDiffuseKind):M{
 material.userData.roughDiffuse=kind;materials.add(material);
 material.addEventListener('dispose',()=>materials.delete(material));
 apply(material);return material;
}
/** The Graphics setting's switch (on at HIGH). */
export function setRoughDiffuse(enabled:boolean){
 if(enabled===on)return;
 on=enabled;for(const material of materials)apply(material);
}
/** Materials that have it now (for the dev tools and tests). */
export function roughDiffuseCount(){let n=0;for(const m of materials)if(m.diffuseRoughness>0)n++;return n;}
