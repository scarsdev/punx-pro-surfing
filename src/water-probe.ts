import * as THREE from 'three';
import {nameRenderTarget} from './render-pass-stats';

/** Reflections of the scene on the water (the user's reference, Oct 2026: a three.js
 * ocean mirroring its sunset clouds): a cube map of the sky and the coast (its hills,
 * beach, houses and the distant islands) seen from near the camera, a little above
 * the sea, refreshed every few seconds or when the camera has moved on. Clearwater
 * reflects it (clearwater-optics.ts cwWater), blurred by the slopes each pixel
 * averages over. The water, the surfer, foam and spray are left out of it (`isolate`
 * hides them for the capture), so nothing reflects itself. */
export const WATER_PROBE={
 /** Cube face size (px), and how high above the sea it looks from (m). */
 size:256,height:2,
 /** Refreshed after this many seconds, or once the camera is this far (m) from the last capture. */
 every:4,moved:90,
 /** Its view range (m): the distant islands are tens of kilometres out. */
 near:1,far:90000,
};
/** Rendered one face a frame (a whole capture took ~8 ms at once): six frames to refresh it. Then prefiltered
 * (PMREM) into the water materials' own environment map: the water shaders sit at the GPU's 16 texture units,
 * and a sampler of its own pushed them over (the wave stopped drawing). */
export function createWaterProbe(renderer:THREE.WebGLRenderer,scene:THREE.Scene){
 const target=nameRenderTarget(new THREE.WebGLCubeRenderTarget(WATER_PROBE.size,{type:THREE.HalfFloatType}),'Water probe');
 const pmrem=new THREE.PMREMGenerator(renderer);let prefiltered:THREE.WebGLCubeRenderTarget|null=null,version=0;
 const camera=new THREE.CubeCamera(WATER_PROBE.near,WATER_PROBE.far,target);
 const at=new THREE.Vector3(1e9,0,0);let last=-Infinity,ready=false,cost=0,face=-1,stale=false;
 return {
  /** The prefiltered capture (three's PMREM cube environment), once one is made; `version` counts them. */
  get environment(){return prefiltered?.texture??null;},
  get version(){return version;},
  /** A whole capture has been made. */
  get ready(){return ready;},
  /** What it holds is out of date (`refresh`) until the new capture's six faces are done: keep updating it whatever the
   * graphics setting. */
  get stale(){return stale||face>=0;},
  /** ms the last face took. */
  get cost(){return cost;},
  /** Make a new capture now: the light or the weather changed. (LOW keeps one capture for good, so without this the
   * sea went on mirroring the last time of day: the user at Pipeline, Oct 2026, switched to midday from a warm sky and
   * the sea stayed amber-brown under the blue one.) */
  refresh(){stale=true;},
  /** Each frame: start a capture when due (`time` in seconds, `from` the camera's position), and draw its
   * next face. `isolate` hides what mustn't be in it and returns how to put it back. */
  update(time:number,from:THREE.Vector3,isolate:()=>()=>void){
   if(face<0){
    if(ready&&!stale&&time-last<WATER_PROBE.every&&Math.hypot(from.x-at.x,from.z-at.z)<WATER_PROBE.moved)return false;
    stale=false; // (a refresh during this capture starts another after it)
    const cube=camera as unknown as {coordinateSystem:number;updateCoordinateSystem():void};
    if(cube.coordinateSystem!==renderer.coordinateSystem){cube.coordinateSystem=renderer.coordinateSystem;cube.updateCoordinateSystem();}
    camera.position.set(from.x,WATER_PROBE.height,from.z);camera.updateMatrixWorld(true);at.copy(from);face=0;
   }
   if(shadowsPending(renderer,scene))return false;
   const t0=performance.now(),restore=isolate(),shadow=renderer.shadowMap.autoUpdate,previous=renderer.getRenderTarget();
   try{
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(target,face);renderer.render(scene,camera.children[face] as THREE.Camera);
   }finally{renderer.setRenderTarget(previous);restore();renderer.shadowMap.autoUpdate=shadow;}
   if(face===5){prefiltered=pmrem.fromCubemap(target.texture,prefiltered);renderer.setRenderTarget(previous);version++;}
   cost=performance.now()-t0;
   if(++face>5){face=-1;last=time;ready=true;}
   return true;
  },
  dispose(){target.dispose();prefiltered?.dispose();pmrem.dispose();},
 };
}
let pending=false;
const findPending=(o:THREE.Object3D)=>{const l=o as THREE.Light&{shadow?:THREE.LightShadow};if(l.isLight&&l.castShadow&&l.shadow&&!l.shadow.map)pending=true;};
/** A light casts shadows but three hasn't made its map yet (the first frame, or shadows just switched on). The main
 * render's shadow pass makes it, after the capture and the surfer's mirror in a frame (they leave the maps alone: their
 * cascades are fit to the game's camera). Drawn before then, every shadow sampler gets a stand-in that isn't a depth
 * comparison texture and WebGL drops the draw (the coast, Tahiti, the sea, the board). So they wait for the map. */
export function shadowsPending(renderer:THREE.WebGLRenderer,scene:THREE.Object3D){
 if(!renderer.shadowMap.enabled)return false;
 pending=false;scene.traverseVisible(findPending);return pending;
}
