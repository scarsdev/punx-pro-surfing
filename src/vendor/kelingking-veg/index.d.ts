import type * as THREE from 'three';
export interface GrownPlant {builder:{geometry():THREE.BufferGeometry;tris:number};height:number;radius:number;crownC:number[];crownR:number[];trans:number;gloss:number}
type Grower=(seed:number,o?:{lod?:number;height?:number;density?:number})=>GrownPlant;
export const GROWERS:{scaevola:Grower;grass:Grower;tree:Grower;palm:Grower;pandanus:Grower;creeper:Grower;faceScrub:Grower};
export function leafAtlas():THREE.Texture;
export const ATLAS_GLSL:string;
