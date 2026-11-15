import type * as THREE from 'three';
export interface GrownPlant {builder:{geometry():THREE.BufferGeometry;tris:number};height:number;radius:number;crownC:number[];crownR:number[];trans:number;gloss:number}
type Grower=(seed:number,o?:{lod?:number;height?:number;density?:number})=>GrownPlant;
export const GROWERS:{scaevola:Grower;grass:Grower;tree:Grower;palm:Grower;pandanus:Grower;oldPandanus:Grower;creeper:Grower;faceScrub:Grower};
export function leafAtlas():THREE.Texture;
export const ATLAS_GLSL:string;
export interface ImpostorBake {color:THREE.Texture;data:THREE.Texture;center:number[];radius:number;grid:number;frame:number;targets:THREE.WebGLRenderTarget[]}
export function bakeImpostor(renderer:THREE.WebGLRenderer,geometry:THREE.BufferGeometry,leafTex:THREE.Texture,o?:{grid?:number;frame?:number}):ImpostorBake;
export const HEMI_OCT_GLSL:string;
export function hemiOctDecode(u:number,v:number):[number,number,number];
export const IMPOSTOR:{grid:number;frame:number};
