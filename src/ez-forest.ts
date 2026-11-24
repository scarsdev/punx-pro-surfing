import * as THREE from 'three';
import type {Tree as EzTree} from '@dgreenheck/ez-tree';
import oakMedium from './ez-presets/oak_medium.json';
import pineMedium from './ez-presets/pine_medium.json';
import ashMedium from './ez-presets/ash_medium.json';
import bush1 from './ez-presets/bush_1.json';
import bush2 from './ez-presets/bush_2.json';

/**
 * Realistic near-field trees grown with ez-tree (MIT, Daniel Greenheck): real
 * branching, textured bark and leaf billboards. Each species is a tuned
 * preset, grown once, normalised to unit height and shared by instancing.
 */
export type EzSpecies='monkeypod'|'ironwood'|'sycamore'|'scrub'|'naupaka'|'norfolk'|'sheoak';
type Preset=typeof oakMedium;
const clone=<T>(o:T):T=>JSON.parse(JSON.stringify(o));

type Any=Record<string,any>; // eslint-disable-line @typescript-eslint/no-explicit-any
function preset(s:EzSpecies,seed:number):Preset{
 // Budget: fewer bark rings/sides and fewer, larger leaves (~6-9k triangles a tree).
 const tune=(base:object,f:(p:Any)=>void)=>{const p=clone(base) as Any;p.seed=seed;f(p);
  for(const k of Object.keys(p.branch.sections))p.branch.sections[k]=Math.max(1,Math.round(p.branch.sections[k]*.6));
  for(const k of Object.keys(p.branch.segments))p.branch.segments[k]=Math.max(3,Math.round(p.branch.segments[k]*.6));
  p.leaves.count=Math.max(4,Math.round(p.leaves.count*.5));p.leaves.size*=1.4;return p as unknown as Preset;};
 if(s==='monkeypod')return tune(oakMedium,p=>{
  // Stout short trunk, limbs spreading out then up into a wide dense dome.
  Object.assign(p.branch,{length:{0:14,1:22,2:12,3:6},angle:{1:62,2:38,3:40},start:{1:.55,2:.2,3:.1},children:{0:8,1:4,2:4},radius:{0:1.7,1:.75,2:.7,3:.8}});
  p.branch.force.strength=.012;p.branch.gnarliness={0:.02,1:-.05,2:-.1,3:.08};
  Object.assign(p.leaves,{count:22,size:4.2,sizeVariance:.5,tint:0xc8e0a8,angle:50});p.bark.tint=0xb0a088;});
 if(s==='ironwood')return tune(pineMedium,p=>{
  // Casuarina: tall, nearly straight, dense drooping needle sprays.
  p.branch.gnarliness={0:0,1:.05,2:.05,3:0};p.branch.force.strength=-.008;p.branch.twist={0:0,1:0,2:0,3:0};
  Object.assign(p.leaves,{count:42,size:2.3,tint:0xd4dcc4});p.bark.tint=0x9a8a78;});
 if(s==='sheoak')return tune(ashMedium,p=>{
  // Beach she-oak on a windy headland (Angourie, the user's photos): a short crooked trunk splitting low into a few
  // leaning limbs, an open flat crown swept to one side (its +x) by the wind, wispy needle sprays at the ends.
  Object.assign(p.branch,{length:{0:16,1:24,2:10,3:5},angle:{1:44,2:48,3:40},start:{1:.3,2:.35,3:.2},children:{0:6,1:3,2:3},
   radius:{0:1.4,1:.6,2:.6,3:.7},gnarliness:{0:.14,1:.28,2:.25,3:.1}});
  p.branch.force={direction:{x:1,y:.1,z:0},strength:.06};p.bark.type='oak';p.bark.tint=0x8a7c6c;
  // (Fine grey-green needle tufts toward the ends of the limbs, light showing through: not leafy blobs.)
  Object.assign(p.leaves,{type:'pine',count:30,start:.45,size:1.5,sizeVariance:.4,angle:20,tint:0xc4ccb0});});
 if(s==='norfolk')return tune(pineMedium,p=>{
  // Norfolk Island pine: a dead-straight trunk, near-horizontal tiers of branches, needle tufts at their tips.
  p.branch.gnarliness={0:0,1:.02,2:0,3:0};p.branch.twist={0:0,1:0,2:0,3:0};p.branch.force.strength=-.004;
  Object.assign(p.branch,{angle:{1:97,2:30,3:60},children:{0:66,1:4,2:5},length:{0:52,1:13,2:5,3:1},start:{1:.18,2:.25,3:.3}});
  Object.assign(p.leaves,{count:24,size:1.7,angle:28,tint:0xc4d0b4});p.bark.tint=0x9a8a7a;});
 if(s==='sycamore')return tune(ashMedium,p=>{p.branch.force.strength=-.02;Object.assign(p.leaves,{count:24,size:3.6,tint:0xd0e8b0});p.bark.tint=0xd8d0c0;});
 if(s==='naupaka')return tune(bush1,p=>{
  // Beach naupaka: low, wide, a dense mound of large leaves.
  Object.assign(p.branch,{angle:{1:52,2:50,3:60}});p.leaves.type='aspen';Object.assign(p.leaves,{count:30,size:5.2,sizeVariance:.4,tint:0xb8dca0});});
 return tune(bush1,p=>{Object.assign(p.leaves,{count:28,size:4.6,sizeVariance:.5,tint:0xc4c8a4});}); // coastal sage scrub
}

export interface EzTreeModel {branches:THREE.BufferGeometry;leaves:THREE.BufferGeometry;bark:THREE.MeshStandardMaterial;leaf:THREE.MeshStandardMaterial;triangles:number;width:number}

// ez-tree starts loading its textures at import time; load it only when trees
// are actually grown (in the browser), never at module load (tests, workers).
let TreeClass:typeof EzTree|undefined;
export async function loadEzTree(){TreeClass??=(await import('@dgreenheck/ez-tree')).Tree;}
/** Grow a species and bake it to unit-height geometry with standard (PBR, hazeable) materials. Call loadEzTree() first. */
export function growEzTree(s:EzSpecies,seed=1):EzTreeModel{
 if(!TreeClass)throw new Error('loadEzTree() first');
 const t=new TreeClass();t.loadFromJson(preset(s,seed) as never);t.generate();
 const bg=t.branchesMesh.geometry.clone(),lg=t.leavesMesh.geometry.clone();
 const box=new THREE.Box3().setFromBufferAttribute(bg.attributes.position as THREE.BufferAttribute).union(new THREE.Box3().setFromBufferAttribute(lg.attributes.position as THREE.BufferAttribute));
 const h=Math.max(.001,box.max.y-box.min.y),k=1/h;
 for(const g of [bg,lg]){{const n=g.attributes.normal;if(n)for(let i=0;i<n.count;i++)if(!(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.5))n.setXYZ(i,0,1,0);}
g.translate(0,-box.min.y,0);g.scale(k,k,k);for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);g.computeBoundingSphere();}
 const bm=t.branchesMesh.material as THREE.MeshPhongMaterial,lm=t.leavesMesh.material as THREE.MeshPhongMaterial;
 const bark=new THREE.MeshStandardMaterial({map:bm.map,normalMap:bm.normalMap,color:bm.color,roughness:.95});
 const leaf=new THREE.MeshStandardMaterial({map:lm.map,color:lm.color,alphaTest:.5,side:THREE.DoubleSide,roughness:.75});
 // Light through the leaves; leaves facing away from the sun still glow green.
 leaf.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*.18;');};
 leaf.customProgramCacheKey=()=>'ez-leaf';
 const triangles=((bg.index?.count??0)+(lg.index?.count??0))/3;
 const width=Math.max(box.max.x-box.min.x,box.max.z-box.min.z)*k;
 t.branchesMesh.geometry.dispose();t.leavesMesh.geometry.dispose();
 return {branches:bg,leaves:lg,bark,leaf,triangles,width};
}
