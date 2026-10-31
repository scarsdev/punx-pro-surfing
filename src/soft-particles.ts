import * as THREE from 'three';
import {nameRenderTarget} from './render-pass-stats';
import {DEPTH_TEXTURE_TYPE,depthDistance,depthDistanceGLSL} from './depth-distance';

// Perspective depth, in camera-space metres (either way round: depth-distance.ts). Keep CPU tests and GLSL equivalent.
export const linearDepth=depthDistance;
export function contactFade(gap:number,distance:number){const t=Math.max(0,Math.min(1,gap/distance));return t*t*(3-2*t);}
const declarations=`uniform sampler2D softDepth;
uniform vec2 softResolution;uniform float softNear,softFar,softDistance,softEnabled;
${depthDistanceGLSL('softLinear','softNear','softFar')}
float softContact(){
 if(softEnabled<.5)return 1.;
 float d=texture2D(softDepth,gl_FragCoord.xy/softResolution).x;
 return smoothstep(0.,softDistance,softLinear(d)-softLinear(gl_FragCoord.z));
}`;

const CLIP_LAYER=31;
export function createSoftParticles(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera,excluded:THREE.Object3D[]){
 excluded=[...excluded];
 const target=nameRenderTarget(new THREE.WebGLRenderTarget(1,1,{depthTexture:new THREE.DepthTexture(1,1,DEPTH_TEXTURE_TYPE),stencilBuffer:false}),'Soft-particle depth');
 const depthMaterial=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});
 depthMaterial.colorWrite=false;
 const uniforms={softDepth:{value:target.depthTexture},softResolution:{value:new THREE.Vector2()},softNear:{value:camera.near},softFar:{value:camera.far},softDistance:{value:.3},softEnabled:{value:1}};
 const visible=new Array<boolean>(excluded.length);
 // Surfaces whose own shaders clip them (A-frame halves) need a depth material
 // clipped the same way; they are drawn in a second pass with it.
 let clipped:THREE.Object3D[]=[],clippedMaterial:THREE.Material|undefined;const clippedVisible:boolean[]=[];
 // What reads the depth is never drawn into it: sampling the target's own depth is a WebGL feedback loop
 // (an error, the draw dropped). The surfer's spray keeps its own shader in the pass (allowOverride=false).
 const readers:THREE.Material[]=[],readerVisible:boolean[]=[];
 // Dry land under these roots, found afresh each pass (the coast is rebuilt per break); only visible objects.
 const landRoots:THREE.Object3D[]=[],land:THREE.Object3D[]=[];
 function findLand(o:THREE.Object3D){if(!o.visible)return;if(o.userData.dryLand){land.push(o);return;}for(const c of o.children)findLand(c);}
 return {
  enabled:true,
  /** Also hide these during the depth pass (e.g. mirrored copies of effects). */
  exclude(...objects:THREE.Object3D[]){excluded.push(...objects);},
  /** Leave out what under these roots is marked userData.dryLand (inland plants, houses, distant islands): no spray
   * or foam comes within softDistance of it, so its depth never changes a fade, and it was most of the pass. */
  leaveOutDryLand(...roots:THREE.Object3D[]){landRoots.push(...roots);},
  /** Draw these into the depth pass with `patch` applied to their depth material. */
  clip(objects:THREE.Object3D[],patch:(m:THREE.Material)=>void){
   clipped=objects;const m=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});m.colorWrite=false;patch(m);clippedMaterial=m;},
  attach(material:THREE.ShaderMaterial,distance=.3){
   Object.assign(material.uniforms,uniforms);material.uniforms.softDistance={value:distance};
   material.fragmentShader=declarations+'\n'+material.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.a *= softContact();\n#include <tonemapping_fragment>');
   material.needsUpdate=true;readers.push(material);
  },
  renderDepth(){
   uniforms.softEnabled.value=this.enabled?1:0;if(!this.enabled)return;
   land.length=0;for(const r of landRoots)findLand(r);
   renderer.getDrawingBufferSize(uniforms.softResolution.value);
   const {x,y}=uniforms.softResolution.value;
   if(target.width!==x||target.height!==y)target.setSize(x,y);
   uniforms.softNear.value=camera.near;uniforms.softFar.value=camera.far;
   const oldTarget=renderer.getRenderTarget(),oldOverride=scene.overrideMaterial;
   const shadowAutoUpdate=renderer.shadowMap.autoUpdate;
   for(let i=0;i<excluded.length;i++){visible[i]=excluded[i].visible;excluded[i].visible=false;}
   for(let i=0;i<clipped.length;i++){clippedVisible[i]=clipped[i].visible;clipped[i].visible=false;}
   for(let i=0;i<readers.length;i++){readerVisible[i]=readers[i].visible;readers[i].visible=false;}
   for(const o of land)o.visible=false;
   const autoClear=renderer.autoClear;
   try{renderer.shadowMap.autoUpdate=false;scene.overrideMaterial=depthMaterial;renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
    if(clipped.length&&clippedMaterial){
     // Only the clipped surfaces (on a private layer), into the same depth.
     for(let i=0;i<clipped.length;i++)clipped[i].visible=clippedVisible[i];
     scene.overrideMaterial=clippedMaterial;renderer.autoClear=false;
     const layers=camera.layers.mask;camera.layers.set(CLIP_LAYER);
     for(const o of clipped)o.traverse(c=>c.layers.enable(CLIP_LAYER));
     try{renderer.render(scene,camera);}
     finally{camera.layers.mask=layers;for(const o of clipped)o.traverse(c=>c.layers.disable(CLIP_LAYER));}
    }
   }
   finally{renderer.autoClear=autoClear;for(let i=0;i<clipped.length;i++)clipped[i].visible=clippedVisible[i];renderer.shadowMap.autoUpdate=shadowAutoUpdate;scene.overrideMaterial=oldOverride;renderer.setRenderTarget(oldTarget);for(let i=0;i<excluded.length;i++)excluded[i].visible=visible[i];for(let i=0;i<readers.length;i++)readers[i].visible=readerVisible[i];for(const o of land)o.visible=true;}
  },
  dispose(){target.dispose();depthMaterial.dispose();},
 };
}
