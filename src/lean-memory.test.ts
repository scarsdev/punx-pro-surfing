import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LEAN,leanFor,leanMemory,lowMemoryDevice} from './lean-memory';
import {GRAPHICS_DEFAULT,readGraphicsQuality} from './graphics-quality';
import {sharedTexture} from './shared-texture';

test('machines short of memory are told apart by their chip: base Apple chips, Intel graphics, small browsers (Oct 2026)',()=>{
 for(const r of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)','Apple M1','ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)'])assert.equal(lowMemoryDevice(r,8),true,r);
 for(const r of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Max, Unspecified Version)','Apple M3 Pro','Apple M2 Ultra','ANGLE (NVIDIA, NVIDIA GeForce RTX 4070)','Apple GPU'])assert.equal(lowMemoryDevice(r,8),false,r);
 assert.equal(lowMemoryDevice('ANGLE (Intel, Intel(R) Iris(TM) Plus Graphics 655)',8),true,'Intel integrated');
 assert.equal(lowMemoryDevice('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics)',8),false,'a discrete Arc card');
 assert.equal(lowMemoryDevice('ANGLE (NVIDIA, NVIDIA GeForce GTX 1050)',4),true,'4 GB or less reported');
 assert.equal(lowMemoryDevice(undefined,undefined),false,'unknown: as before');
});

test('such a machine starts on LOW unless the player chose; LOW starts lean; ?lean= forces it',()=>{
 const store=(v:string|null)=>({getItem:()=>v,setItem:()=>{}});
 const none=new URLSearchParams();
 assert.equal(readGraphicsQuality(store(null),none,'low'),'low','short of memory, no choice yet');
 assert.equal(readGraphicsQuality(store(null),none),GRAPHICS_DEFAULT,'otherwise as before (HIGH)');
 assert.equal(readGraphicsQuality(store('high'),none,'low'),'high','the player\'s own choice wins');
 assert.equal(readGraphicsQuality(store(null),new URLSearchParams('quality=medium'),'low'),'medium');
 assert.equal(leanFor('low',none),true);
 for(const q of ['auto','medium','high'] as const)assert.equal(leanFor(q,none),false,q);
 assert.equal(leanFor('high',new URLSearchParams('lean=1')),true);assert.equal(leanFor('low',new URLSearchParams('lean=0')),false);
 assert.equal(leanMemory.on,false,'never outside a browser');assert.ok(LEAN.textureMax===1024&&LEAN.shadowScale<1);
});

test('a sprite sheet several effects use is loaded once and disposed with its last user',()=>{
 const load=THREE.TextureLoader.prototype.load;let loads=0,finish:(t:THREE.Texture)=>void=()=>{};
 THREE.TextureLoader.prototype.load=function(_url:string,onLoad?:(t:THREE.Texture)=>void){loads++;finish=t=>onLoad?.(t);return new THREE.Texture();} as typeof load;
 try{
  const got:THREE.Texture[]=[];let setups=0;const setup=()=>{setups++;};
  const a=sharedTexture('/textures/sheet.png',setup,t=>got.push(t)),b=sharedTexture('/textures/sheet.png',setup,t=>got.push(t));
  const sheet=new THREE.Texture();let disposed=0;sheet.addEventListener('dispose',()=>disposed++);finish(sheet);
  assert.equal(loads,1,'one load');assert.equal(setups,1);assert.deepEqual(got,[sheet,sheet],'both get the same texture');
  const c=sharedTexture('/textures/sheet.png',setup,t=>got.push(t));assert.equal(got.length,3,'a later user gets it at once');
  a.release();b.release();a.release();assert.equal(disposed,0,'still in use');
  c.release();assert.equal(disposed,1,'gone with the last');
  const d=sharedTexture('/textures/sheet.png',setup,()=>{});assert.equal(loads,2,'loaded afresh after');d.release();
 }finally{THREE.TextureLoader.prototype.load=load;}
});
