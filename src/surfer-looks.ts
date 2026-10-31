import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {SURFER_IDS,isSecretSurferId,type RiderId,type SecretSurferId,type SurferId} from './surf-roster';
import type {BoardshortPanel} from './select-boardshorts';

/** Each roster surfer's own look, the same at player select and on the wave (user, 9 Oct 2026: in play every
 * surfer looked like Jimmy Slade, the bald one, whoever was picked): hair colour (none: Jimmy's shaved head) and
 * crop, and the side panel printed down the outside of each leg of his boardshorts (10-15 cm wide). */
export interface SurferLook {hair?:number;/** Hair sat closer to the scalp (1 as modelled). */crop:number;panel:BoardshortPanel}
const PANELS:BoardshortPanel[]=[
 {style:'solid',width:.11,color:0xf2f2ee,color2:0x141518},
 {style:'chevron',width:.13,color:0xff6a2a,color2:0},
 {style:'twin',width:.12,color:0x1fb35a,color2:0xffd23a},
 {style:'diagonal',width:.14,color:0xffb21f,color2:0},
 {style:'pinstripes',width:.11,color:0x3d9bff,color2:0},
 {style:'check',width:.13,color:0xe8352b,color2:0xf2f2ee},
 {style:'dots',width:.12,color:0x22c7c2,color2:0},
 {style:'zigzag',width:.15,color:0xa86cff,color2:0xf2f2ee},
];
const HAIR=[0x231b13,0x33261b,0x171b17,0x201914,0x786042,0x59402b,0x1c1714,0x392b20];
export const SURFER_LOOKS:Readonly<Record<SurferId,SurferLook>>=Object.fromEntries(SURFER_IDS.map((id,i)=>[id,{
 // Jimmy Slade (slot 0) keeps his shaved head; slot 6 has the shortest crop.
 hair:i===0?undefined:HAIR[i],crop:i===6?.985:1,panel:PANELS[i],
}])) as Record<SurferId,SurferLook>;
/** Secret surfers' looks on the game's own body (until their own rigged model rides: surf-roster.ts). */
export const SECRET_LOOKS:Readonly<Record<SecretSurferId,SurferLook>>={'fantasy-queen':{hair:0xe6dfcf,crop:1,panel:{style:'zigzag',width:.15,color:0xd9c6ff,color2:0xf4efe2}},
 'jackal-princess':{hair:0x15110d,crop:1,panel:{style:'twin',width:.14,color:0xe9c46a,color2:0x1d3f8f}},
 'crimson-knight':{hair:0x161414,crop:1,panel:{style:'solid',width:.15,color:0xc8262c,color2:0}},
 'cyber-monk':{crop:1,panel:{style:'chevron',width:.13,color:0xff8a3d,color2:0}},
 'lizard-king':{crop:1,panel:{style:'diagonal',width:.14,color:0x8fb85a,color2:0}},
 'varkor-bloomdaw':{hair:0x3a2a1e,crop:.985,panel:{style:'check',width:.13,color:0x8e2a22,color2:0xd8c8b0}},
 'akane-shiro':{hair:0xb02a22,crop:1,panel:{style:'dots',width:.12,color:0xff7a8a,color2:0}}};
export const surferLook=(id:RiderId):SurferLook=>isSecretSurferId(id)?SECRET_LOOKS[id]:SURFER_LOOKS[id];
/** No print: boardshorts with the panel shader before a surfer is known. */
export const PLAIN_PANEL:BoardshortPanel={style:'solid',width:0,color:0,color2:0};

/** The roster's real hair: the CC0 Quaternius beach crowd's, fitted to the same base body as the roster and the
 * game's rider (the same Head bone rest: the crowd's own placement fits). */
export const LOOK_HAIR_URL='/assets/tavarua-cc/crowd-male.glb';
type HairSource={geometry:T.BufferGeometry;material:T.MeshStandardMaterial;position:T.Vector3;quaternion:T.Quaternion};
let hair:Promise<HairSource>|undefined;
/** The crowd's hair, loaded once; the rest of that model (bodies, faces, their textures) is let go. */
export function loadLookHair(){
 return hair??=new GLTFLoader().setPriority('high').loadAsync(LOOK_HAIR_URL).then(gltf=>{
  const mesh=gltf.scene.getObjectByName('BeachHair') as T.Mesh|undefined;
  if(!mesh)throw new Error('The beach crowd has no BeachHair');
  const kept={geometry:mesh.geometry,material:mesh.material as T.MeshStandardMaterial,position:mesh.position.clone(),quaternion:mesh.quaternion.clone()};
  gltf.scene.traverse(o=>{
   if(!(o instanceof T.Mesh)||o===mesh)return;
   o.geometry.dispose();
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    if(m===kept.material)continue;
    for(const value of Object.values(m))if(value instanceof T.Texture&&!Object.values(kept.material).includes(value))value.dispose();
    m.dispose();
   }
  });
  return kept;
 });
}
/** A head of the crowd's hair for a roster body's Head bone, in its own material (tinted per look). */
export function createLookHair(source:HairSource){
 const material=source.material.clone();material.roughness=.55;material.side=T.DoubleSide;
 // (Its own geometry: the select screen disposes a body's meshes when it lets the body go.)
 const mesh=new T.Mesh(source.geometry.clone(),material);mesh.name='Look hair';
 mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);
 return mesh;
}
/** Dress hair (and brows) to a look: the hair map is a light grey clump texture the colour tints. */
export function tintLookHair(mesh:T.Mesh,look:SurferLook,brows?:T.Mesh){
 if(look.hair===undefined){mesh.visible=false;return;}
 mesh.visible=true;(mesh.material as T.MeshStandardMaterial).color.set(look.hair).multiplyScalar(1.5);
 // Short back and sides for the shortest crop: the same hair, sat closer.
 mesh.scale.setScalar(look.crop);
 if(brows)for(const m of Array.isArray(brows.material)?brows.material:[brows.material])if(m instanceof T.MeshStandardMaterial)m.color.set(look.hair);
}
