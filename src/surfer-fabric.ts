import * as T from 'three';
/** Surf wear as woven cloth, not plastic. Fibres scatter light rather than mirror the sky: little specular (F0, and
 * the grazing F90 three takes from specularIntensity, or every fold of dark cloth wore a grey sky highlight: user,
 * Nov 2026, "it looks like bubble wrap not surf wear") and a light Charlie sheen in its place, the soft dusty rim
 * cloth shows edge-on (a full sheen, or a broad one, greyed black boardies lit from the front). A black dye still
 * leaves the fibres' own scatter: garment colours keep ~2-3% albedo, so folds show as shading and not as a void lit
 * only by reflections. */
export const FABRIC={specular:.3,sheen:.4,sheenRoughness:.5,sheenColor:0x80868c};
export function fabric<M extends T.MeshPhysicalMaterial>(material:M):M{
 material.roughness=1;material.metalness=0;material.clearcoat=0;material.specularIntensity=FABRIC.specular;
 material.sheen=FABRIC.sheen;material.sheenRoughness=FABRIC.sheenRoughness;material.sheenColor.set(FABRIC.sheenColor);
 return material;
}
