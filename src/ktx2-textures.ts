import type * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {KTX2_ASSETS} from './ktx2-assets';

// GPU-compressed textures for the models a break loads (after Solstice's block-compressed scenes). Each model listed in
// ktx2-assets.ts has a copy beside it whose images are KTX2 (tools/ktx2/convert.mjs), which three's KTX2Loader
// transcodes in workers to what the GPU takes (ASTC on Apple and phones, BC7 on PCs, else ETC or plain RGBA): about a
// quarter of the GPU memory of the PNG/JPEG it replaces, mipmaps included. Every GLTFLoader swaps the copy in by itself
// (GLTFLoader.prototype.load, below), so no loading code changes; until the renderer is known, or if the copy fails to
// load or transcode, the original model is loaded instead.

export const KTX2_TEXTURES={
 /** Off (?ktx2=0) loads the original models, to compare. */
 enabled:typeof location==='undefined'||new URLSearchParams(location.search).get('ktx2')!=='0',
 /** Where three's Basis transcoder is served (public/basis: a copy of three's examples/jsm/libs/basis). */
 transcoderPath:'/basis/',
};

let ktx2:KTX2Loader|undefined;
let swapped=0,fellBack=0;
const failures:string[]=[];

/** The compressed copy's URL for a model that has one ('x.glb' → 'x.ktx2.glb'); the URL itself otherwise. */
export function ktx2CopyUrl(url:string,listed:ReadonlySet<string>=KTX2_ASSETS){
 let path=url;try{path=new URL(url,typeof location==='undefined'?'http://local/':location.href).pathname;}catch{/* (kept as given) */}
 if(!listed.has(decodeURI(path)))return url;
 return url.replace(/\.(glb|gltf)(?=$|[?#])/i,'.ktx2.$1');
}

/** Once the renderer exists: the transcoder, set up for its GPU. */
export function enableKTX2Textures(renderer:THREE.WebGLRenderer){
 if(!KTX2_TEXTURES.enabled||ktx2)return;
 try{ktx2=new KTX2Loader().setTranscoderPath(KTX2_TEXTURES.transcoderPath).detectSupport(renderer);}
 catch(error){console.warn('KTX2 textures unavailable: the original models load',error);ktx2=undefined;}
}

/** Diagnostics: models loaded from their compressed copy, and copies that failed (the original loaded instead). */
export function ktx2Stats(){return {enabled:KTX2_TEXTURES.enabled,ready:!!ktx2,swapped,fellBack,listed:KTX2_ASSETS.size,failures:failures.slice(-8)};}

const load=GLTFLoader.prototype.load;
GLTFLoader.prototype.load=function(this:GLTFLoader,url,onLoad,onProgress,onError){
 const shared=ktx2,copy=shared&&KTX2_TEXTURES.enabled?ktx2CopyUrl(url):url;
 if(copy===url||!shared)return load.call(this,url,onLoad,onProgress,onError);
 // A texture that fails to transcode, GLTFLoader leaves out and carries on: any such failure sends the whole model back
 // to its original, so nothing ever draws without its maps.
 let failed:unknown;
 // (GLTFLoader reads a .glb's images with parse and a .gltf's with load; both run on the one shared loader.)
 const own=Object.create(shared) as KTX2Loader;
 own.load=(u,done,progress,fail)=>shared.load(u,done,progress,e=>{failed??=e;fail?.(e);});
 own.parse=(buffer,done,fail)=>shared.parse(buffer,done,e=>{failed??=e;fail?.(e);});
 this.setKTX2Loader(own);
 const original=(error:unknown)=>{
  fellBack++;failures.push(`${url}: ${String((error as Error)?.message??error)}`);console.warn(`KTX2 copy of ${url} failed: loading the original`,error);
  this.setKTX2Loader(shared);load.call(this,url,onLoad,onProgress,onError);
 };
 return load.call(this,copy,gltf=>{if(failed!==undefined){original(failed);return;}swapped++;onLoad(gltf);},onProgress,original);
};
