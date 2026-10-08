import * as THREE from 'three';
import {nameRenderTarget} from './render-pass-stats';

// The water's see-through, drawn from the frame itself. three's transmission (MeshPhysicalMaterial.transmission) draws
// every solid object a second time each frame into its own target, for the water to refract; at Temae that was most
// of the GPU's work. Here the scene is drawn once: the water sheets are drawn after every other solid object
// (WATER_RENDER_ORDER), and just before them an empty trigger mesh copies the frame drawn so far into a mipmapped
// texture (a blit, resolving multisampling, then mipmaps). The water's own transmission code samples that copy
// instead of three's target (water.ts, CW_SCREEN_TRANSMISSION): same refraction, same blur by roughness.
// Only the game camera's main pass copies (no override material, a 2D target); other passes draw nothing here.
// As three's pass does, the water's back faces go into what the front refracts: after the first copy the sheets'
// back faces are drawn (refracting that copy), then the frame is copied again. Seen through the lip, the rider and
// the barrel behind are refracted through both of the curtain's surfaces, as before.

/** Render order of the water sheets: after every other solid object (three sorts its opaque list by it). */
export const WATER_RENDER_ORDER=1e6;
/** The copy the water samples, shared by every water material's shader. */
export const sceneColor={cwSceneColor:{value:null as THREE.Texture|null},cwSceneColorSize:{value:new THREE.Vector2(1,1)}};

export function createScreenRefraction(renderer:THREE.WebGLRenderer,camera:THREE.Camera){
 const gl=renderer.getContext() as WebGL2RenderingContext;
 const target=nameRenderTarget(new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,stencilBuffer:false,
  generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter}),'See-through copy');
 sceneColor.cwSceneColor.value=target.texture;
 let active=false,copies=0,backFaces=true;
 const sheetRoots:THREE.Object3D[]=[],sheets:THREE.Mesh[]=[];
 const visibleTo=(o:THREE.Object3D,view:THREE.Camera)=>{if(!o.layers.test(view.layers))return false;for(let p:THREE.Object3D|null=o;p;p=p.parent)if(!p.visible)return false;return true;};
 const isSheet=(o:THREE.Object3D):o is THREE.Mesh=>(o as THREE.Mesh).isMesh&&!!((o as THREE.Mesh).material as THREE.Material)?.userData?.screenSeeThrough;
 const collect=(o:THREE.Object3D)=>{if(isSheet(o))sheets.push(o);};
 /** The water sheets' back faces, refracting the copy just made, drawn as three's transmission pass draws them. */
 function drawBackFaces(scene:THREE.Scene,view:THREE.Camera){
  sheets.length=0;for(const r of sheetRoots)r.traverse(collect);
  let drew=false;
  for(const mesh of sheets){
   const material=mesh.material as THREE.MeshPhysicalMaterial;
   if(material.side!==THREE.DoubleSide||!visibleTo(mesh,view))continue;
   mesh.modelViewMatrix.multiplyMatrices(view.matrixWorldInverse,mesh.matrixWorld);mesh.normalMatrix.getNormalMatrix(mesh.modelViewMatrix);
   material.side=THREE.BackSide;material.needsUpdate=true;
   material.onBeforeRender(renderer,scene,view,mesh.geometry,mesh,null as never);
   renderer.renderBufferDirect(view,scene,mesh.geometry,material,mesh,null as never);
   material.side=THREE.DoubleSide;material.needsUpdate=true;drew=true;
  }
  return drew;
 }
 // (No position attribute: three runs its onBeforeRender, then skips the draw.)
 const trigger=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false}));
 trigger.name='See-through copy';trigger.frustumCulled=false;trigger.renderOrder=WATER_RENDER_ORDER-1;
 trigger.onBeforeRender=(_renderer,scene,view)=>{
  if(!active||view!==camera||(scene as THREE.Scene).overrideMaterial)return;
  const source=renderer.getRenderTarget();
  if(!source||(source as {isWebGLCubeRenderTarget?:boolean}).isWebGLCubeRenderTarget||source.width!==target.width||source.height!==target.height)return;
  const state=renderer.state,from=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer|null;
  const to=(renderer.properties.get(target) as {__webglFramebuffer?:WebGLFramebuffer}).__webglFramebuffer;
  const texture=(renderer.properties.get(target.texture) as {__webglTexture?:WebGLTexture}).__webglTexture;
  if(!from||!to||!texture)return;
  const copy=()=>{
   const scissor=renderer.getScissorTest();if(scissor)renderer.setScissorTest(false);
   state.bindFramebuffer(gl.READ_FRAMEBUFFER,from);state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to);
   gl.blitFramebuffer(0,0,target.width,target.height,0,0,target.width,target.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,from);
   state.bindTexture(gl.TEXTURE_2D,texture);gl.generateMipmap(gl.TEXTURE_2D);state.unbindTexture();
   if(scissor)renderer.setScissorTest(true);
   copies++;
  };
  copy();
  if(backFaces&&drawBackFaces(scene as THREE.Scene,view))copy();
 };
 const size=new THREE.Vector2();
 return {
  /** Add to the scene once. */
  trigger,
  get active(){return active;},
  /** Where to find the water sheets whose back faces go into the copy (their materials in 'screen' mode). */
  addSheets(...roots:THREE.Object3D[]){sheetRoots.push(...roots);},
  /** Draw the sheets' back faces into the copy (as three's pass did): off saves a water layer's shading. */
  get backFaces(){return backFaces;},set backFaces(on:boolean){backFaces=on;},
  /** Copies made so far (diagnostics and tests). */
  get copies(){return copies;},
  /** Before the frame's renders: whether the water reads the copy this frame, and the copy sized to the frame. */
  prepare(on:boolean){
   active=on;if(!on)return;
   renderer.getDrawingBufferSize(size);
   if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);
   renderer.initRenderTarget(target); // (outside any render: setting it up binds framebuffers)
   sceneColor.cwSceneColorSize.value.set(size.x,size.y);
  },
  dispose(){target.dispose();trigger.geometry.dispose();(trigger.material as THREE.Material).dispose();trigger.removeFromParent();},
 };
}
