// Loads the 65-bone driver rig and the authored V4 clips in Node (no textures).
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const ROOT=new URL('../../',import.meta.url).pathname;
export async function loadDriver(){
 if(typeof (globalThis as any).ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const loader=new GLTFLoader();
 const parse=(j:any)=>{delete j.images;delete j.textures;j.materials=(j.materials??[]).map(()=>({}));return loader.parseAsync(JSON.stringify(j),'');};
 const src=ROOT+'public/assets/surfer-prototype/';
 const gltf=JSON.parse(readFileSync(src+'Superhero_Male_FullBody.gltf','utf8'));
 gltf.buffers.forEach((b:any)=>b.uri='data:application/octet-stream;base64,'+readFileSync(src+b.uri).toString('base64'));
 const model=(await parse(gltf)).scene;
 const clips:T.AnimationClip[]=[];
 for(const name of ['surfer-study','surfer-aerials','surfer-power-carve-extended']){
  const bin=readFileSync(ROOT+`public/assets/surfer-v4/${name}.glb`),size=bin.readUInt32LE(12),j=JSON.parse(bin.subarray(20,20+size).toString());
  j.buffers[0].uri='data:application/octet-stream;base64,'+bin.subarray(28+size).toString('base64');clips.push(...(await parse(j)).animations);
 }
 return {model,clips};
}
