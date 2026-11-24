import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

/**
 * Loading the user's Tripo models for the game (public/assets/wildlife, public/assets/props; slimmed in Blender first,
 * see their READMEs): each is baked into plain geometry with its nose turned down +x, scaled to a real length (metres,
 * along that nose), centred, its bottom and top kept so it can be floated at a waterline. Animals can bend along their
 * length to swim (a vertex-shader tail beat, no rig).
 */
export type Forward='+x'|'-x'|'+z'|'-z';
export interface PropSpec {
 /** Its length (m) along its nose once turned. */length:number;
 /** Which way its nose points in its own file (glTF's front, +z, unless said). */forward?:Forward;
 /** A further turn (degrees, toward +z) for a model built at an angle. */yaw?:number;
 /** Its height (m) instead of its length: people, whose longest side is not their nose (a learner on a short board). */height?:number;
 /** Swimming: a beat up and down (dolphins, whales), side to side (sharks), or none (boats, people). */bend?:'vertical'|'lateral'|'none';
}
export interface PropModel {parts:readonly {geometry:T.BufferGeometry;material:T.Material}[];
 /** Its size once scaled (m): x its length. */size:T.Vector3;
 /** Height of its bottom and top above its centre (m). */bottom:number;top:number}

/** The swimming beat's clock (seconds), shared by every bending model. */
export const swimClock={value:0};
function bendMaterial(source:T.Material,length:number,vertical:boolean){
 const m=source.clone();
 m.onBeforeCompile=shader=>{
  shader.uniforms.uSwimTime=swimClock;
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uSwimTime;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
   { float tail=clamp(.5-transformed.x/${length.toFixed(3)},0.,1.);
     float wave=sin(transformed.x*${(7.5/length).toFixed(4)}-uSwimTime*${vertical?'6.0':'3.4'})*${(length*.045).toFixed(4)}*tail*tail;
     transformed.${vertical?'y':'z'}+=wave; }`);
 };
 m.customProgramCacheKey=()=>`prop-bend-${length}-${vertical}`;
 return m;
}

// (Low priority, three r187: props keep their stand-ins until loaded, so the rider and the break load first.)
const loader=new GLTFLoader().setPriority('low'),cache=new Map<string,Promise<PropModel|undefined>>();
/** A model, loaded once per file and spec; undefined if it can't be (the caller keeps its stand-in). */
export function loadPropModel(url:string,spec:PropSpec):Promise<PropModel|undefined>{
 const key=`${url}|${spec.length}|${spec.height??''}|${spec.forward??'+z'}|${spec.yaw??0}|${spec.bend??'none'}`;
 let hit=cache.get(key);
 if(!hit){
  hit=loader.loadAsync(url).then(gltf=>{
   const root=gltf.scene;root.updateMatrixWorld(true);
   const forward=spec.forward??'+z';
   const turn=new T.Matrix4().makeRotationY((forward==='-x'?Math.PI:forward==='+z'?Math.PI/2:forward==='-z'?-Math.PI/2:0)+(spec.yaw??0)*Math.PI/180);
   const parts:{geometry:T.BufferGeometry;material:T.Material}[]=[];
   root.traverse(o=>{const mesh=o as T.Mesh;if(!mesh.isMesh)return;const g=mesh.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(turn,mesh.matrixWorld));parts.push({geometry:g,material:Array.isArray(mesh.material)?mesh.material[0]:mesh.material});});
   if(!parts.length)return undefined;
   const box=new T.Box3();parts.forEach(p=>{p.geometry.computeBoundingBox();box.union(p.geometry.boundingBox!);});
   const raw=box.getSize(new T.Vector3()),centre=box.getCenter(new T.Vector3()),scale=spec.height!==undefined?spec.height/Math.max(1e-6,raw.y):spec.length/Math.max(1e-6,raw.x);
   for(const p of parts){p.geometry.translate(-centre.x,-centre.y,-centre.z);p.geometry.scale(scale,scale,scale);p.geometry.computeBoundingSphere();}
   const size=raw.multiplyScalar(scale),bend=spec.bend??'none';
   return {parts:bend==='none'?parts:parts.map(p=>({geometry:p.geometry,material:bendMaterial(p.material,spec.length,bend==='vertical')})),size,bottom:-size.y/2,top:size.y/2};
  }).catch(()=>undefined);
  cache.set(key,hit);
 }
 return hit;
}
/** One copy of a loaded model (the meshes share its geometry and materials). */
export function propInstance(model:PropModel,name=''){
 const object=new T.Group();object.name=name;
 for(const p of model.parts){const mesh=new T.Mesh(p.geometry,p.material);object.add(mesh);}
 return object;
}
