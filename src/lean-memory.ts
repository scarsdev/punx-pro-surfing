import * as THREE from 'three';
import {GRAPHICS_STORAGE,readGraphicsQuality,type GraphicsQuality} from './graphics-quality';

/**
 * Lean mode, for machines short of memory (Oct 2026: the game took ~4.5 GB on an 8 GB M2 MacBook, which swapped 12 GB
 * and stuttered to unplayable). Measured at Snapper on HIGH: ~1.2 GB of WebGL allocations (image textures ~520 MB, the
 * screen-size targets ~220 MB, three's multisampled transmission target ~150 MB, the coast's 3072² shadow bake ~75 MB),
 * the canvas's own multisampled buffers ~190 MB, and decoded copies of the textures in the page.
 *
 * A machine gets it when it starts on LOW: base Apple chips (M1-M5 without Pro/Max/Ultra, sold with 8-16 GB), Intel
 * integrated graphics and browsers reporting 4 GB or less start there unless the player chose otherwise. Pro, Max and
 * Ultra machines keep HIGH and are untouched. Then:
 * - no multisampling on the canvas, so none on three's transmission target either (FXAA smooths the picture, fxaa.ts);
 * - image textures at most LEAN.textureMax across (a 2048² texture is ~30 MB on the GPU with its mipmaps, 1024² ~7.5 MB);
 * - the coast's baked shadows and the cloud panorama at a lower resolution.
 * `?lean=1` / `?lean=0` force it on or off for a visit. Choosing another setting in the pause menu applies on the next
 * start (the canvas and loaded textures stay as they began).
 */
export const LEAN={textureMax:1024,shadowScale:2/3,clouds:{width:2048,height:384}} as const;

/** Whether a machine is short of memory, from the WebGL renderer string and navigator.deviceMemory (Chrome caps that at 8,
 * so it can only rule out the smallest machines; the chip name says the rest). */
export function lowMemoryDevice(renderer:string|undefined,deviceMemory:number|undefined){
 if(deviceMemory!==undefined&&deviceMemory<=4)return true;
 if(!renderer)return false;
 const apple=renderer.match(/Apple M\d+(?:\s+(Pro|Max|Ultra))?/i);
 if(apple)return !apple[1];
 return /Intel/i.test(renderer)&&!/\bArc\b/i.test(renderer);
}

function rendererName(){
 try{
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2')??canvas.getContext('webgl');if(!gl)return undefined;
  const info=gl.getExtension('WEBGL_debug_renderer_info'),name=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
 }catch{return undefined;}
}

/** Lean mode starts with LOW, or as `?lean=` says. */
export function leanFor(quality:GraphicsQuality,query:URLSearchParams){
 const forced=query.get('lean');
 return forced==='1'?true:forced==='0'?false:quality==='low';
}

function shrunk(width:number,height:number){
 const s=LEAN.textureMax/Math.max(width,height);
 return s>=1?undefined:{width:Math.max(1,Math.round(width*s)),height:Math.max(1,Math.round(height*s))};
}

/** Cap every image texture the loaders bring in (GLTF's ImageBitmapLoader, TextureLoader) at LEAN.textureMax. */
function capTextures(){
 const bitmapLoad=THREE.ImageBitmapLoader.prototype.load;
 THREE.ImageBitmapLoader.prototype.load=function(this:THREE.ImageBitmapLoader,url,onLoad,onProgress,onError){
  return bitmapLoad.call(this,url,onLoad&&(bitmap=>{
   const size=shrunk(bitmap.width,bitmap.height);if(!size){onLoad(bitmap);return;}
   createImageBitmap(bitmap,{resizeWidth:size.width,resizeHeight:size.height,resizeQuality:'high',premultiplyAlpha:'none',colorSpaceConversion:'none'})
    .then(small=>{bitmap.close();onLoad(small);},()=>onLoad(bitmap));
  }),onProgress,onError);
 } as typeof bitmapLoad;
 const textureLoad=THREE.TextureLoader.prototype.load;
 THREE.TextureLoader.prototype.load=function(this:THREE.TextureLoader,url,onLoad,onProgress,onError){
  return textureLoad.call(this,url,texture=>{
   const image=texture.image as HTMLImageElement|undefined,size=image&&shrunk(image.naturalWidth||image.width,image.naturalHeight||image.height);
   if(size){
    const canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
    const g=canvas.getContext('2d');
    if(g){g.imageSmoothingQuality='high';g.drawImage(image,0,0,size.width,size.height);(texture as THREE.Texture).image=canvas;texture.needsUpdate=true;}
   }
   onLoad?.(texture);
  },onProgress,onError);
 } as typeof textureLoad;
}

/** Decided once, before the renderer exists (main.ts imports this first). */
export const leanMemory=(()=>{
 const browser=typeof document!=='undefined';
 const lowMemory=browser&&lowMemoryDevice(rendererName(),(navigator as Navigator&{deviceMemory?:number}).deviceMemory);
 const query=new URLSearchParams(browser?location.search:'');
 const storage=(()=>{try{return browser?localStorage:undefined;}catch{return undefined;}})();
 const quality=readGraphicsQuality(storage,query,lowMemory?'low':undefined);
 const on=browser&&leanFor(quality,query);
 if(on)capTextures();
 return {on,lowMemory,quality,storageKey:GRAPHICS_STORAGE};
})();
