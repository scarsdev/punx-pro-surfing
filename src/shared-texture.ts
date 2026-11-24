import * as THREE from 'three';

/**
 * One texture per image for the effects that load the same sprite sheet (Oct 2026, measuring the game for an 8 GB
 * MacBook: the barrel's exterior-impact and core sheets were each loaded twice, once per createExteriorImpact, and the
 * rebound variants twice, by the impact clouds and the rail curls: ~34 MB of graphics memory, plus their decoded
 * copies, for nothing). Loaded once with the first user's setup (every user sets it up the same way); each user gets it
 * when it's ready and releases it when done; the last release disposes it.
 */
const cache=new Map<string,{texture?:THREE.Texture;waiting:((t:THREE.Texture)=>void)[];users:number}>();

export function sharedTexture(url:string,setup:(texture:THREE.Texture)=>void,ready:(texture:THREE.Texture)=>void){
 let entry=cache.get(url);
 if(!entry){
  const created:{texture?:THREE.Texture;waiting:((t:THREE.Texture)=>void)[];users:number}={waiting:[],users:0};entry=created;cache.set(url,created);
  new THREE.TextureLoader().load(url,texture=>{
   if(cache.get(url)!==created){texture.dispose();return;} // (all released while it loaded)
   setup(texture);created.texture=texture;for(const f of created.waiting.splice(0))f(texture);
  });
 }
 const e=entry;e.users++;let released=false;
 const wait=(t:THREE.Texture)=>{if(!released)ready(t);};
 if(e.texture)wait(e.texture);else e.waiting.push(wait);
 return {release(){
  if(released)return;released=true;
  const i=e.waiting.indexOf(wait);if(i>=0)e.waiting.splice(i,1);
  if(--e.users>0)return;
  e.texture?.dispose();if(cache.get(url)===e)cache.delete(url);
 }};
}
