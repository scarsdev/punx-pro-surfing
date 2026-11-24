import * as THREE from 'three';
import {nameRenderTarget} from './render-pass-stats';
import {DEPTH_TEXTURE_TYPE,depthDistanceGLSL} from './depth-distance';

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
// The copy's alpha holds each pixel's distance (m, along the view) when it was copied, so the water can tell a ray
// that came out on something standing in front of it (the rider before the face) from one that found what lies
// behind (water.ts; after Ultra-Water's depth-validated refraction, THIRD_PARTY_NOTICES/ultra-water.md). A pass writes
// the distance into the alpha alone, from the frame's depth texture; while the air lens draws multisampled, its depth
// is resolved by a blit into a copy of its own first. The water takes no sampler for it (its shaders sit at 16).

/** Render order of the water sheets: after every other solid object (three sorts its opaque list by it). */
export const WATER_RENDER_ORDER=1e6;
/** The copy the water samples, shared by every water material's shader. */
export const sceneColor={cwSceneColor:{value:null as THREE.Texture|null},cwSceneColorSize:{value:new THREE.Vector2(1,1)}};
/** The distance written where the frame's depth can't be read: far beyond anything, so the water's check passes. */
export const SEE_THROUGH_FAR=6e4;

export function createScreenRefraction(renderer:THREE.WebGLRenderer,camera:THREE.Camera){
 const gl=renderer.getContext() as WebGL2RenderingContext;
 const target=nameRenderTarget(new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,stencilBuffer:false,
  generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter}),'See-through copy');
 sceneColor.cwSceneColor.value=target.texture;
 let active=false,copies=0,backFaces=true,depthChecked=0,wantResolve=false,depthCheck=true,askFramebuffer=true,framebufferChecks=120;
 // Full-screen passes draw one triangle made from gl_VertexID, with no vertex buffers. (three uploads a geometry's
 // buffers only for meshes it finds in a scene it renders; drawn by renderBufferDirect alone, a quad's PlaneGeometry
 // never reached the GPU and the pass drew nothing: until Nov 8 the copy's alpha was never the distance.)
 const screenTriangle=new THREE.BufferGeometry();screenTriangle.setDrawRange(0,3);
 const SCREEN_VERTEX='varying vec2 vUv;void main(){vUv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(vUv*2.-1.,0.,1.);}';
 // The distances into the copy's alpha (colour masked to alpha only), from a depth texture read as it stands.
 const distanceUniforms={tDepth:{value:null as THREE.Texture|null},near:{value:.1},far:{value:2000},on:{value:0}};
 const distance=new THREE.ShaderMaterial({uniforms:distanceUniforms,depthTest:false,depthWrite:false,vertexShader:SCREEN_VERTEX,
  fragmentShader:`uniform sampler2D tDepth;uniform float near,far,on;varying vec2 vUv;${depthDistanceGLSL('distanceAt')}
void main(){gl_FragColor=vec4(0.,0.,0.,on>.5?distanceAt(texture2D(tDepth,vUv).r):${SEE_THROUGH_FAR.toFixed(1)});}`});
 const quad=new THREE.Mesh(screenTriangle,distance);quad.frustumCulled=false;
 /** Multisampled frames' depth, resolved (made once the air lens first needs it, sized with the copy). */
 let resolved:THREE.WebGLRenderTarget|undefined;
 // The back faces drawn smaller (backScale < 1, after Solstice's half-resolution clouds): only what the front refracts
 // and the odd patch seen from behind, so they needn't be shaded at every pixel. They're drawn into a target of their
 // own (the frame's depth blitted down into it, so whatever stands in front still hides them), then lifted into the
 // frame with their own depth, where the front faces cover them as before, and the frame is copied as before.
 let backScale=1,backDrawn=0;
 let back:THREE.WebGLRenderTarget|undefined;
 const liftUniforms={tColor:{value:null as THREE.Texture|null},tDepth:{value:null as THREE.Texture|null}};
 const lift=new THREE.ShaderMaterial({uniforms:liftUniforms,depthTest:true,depthWrite:true,vertexShader:SCREEN_VERTEX,
  // (Cleared to nothing, the sheets draw opaque: alpha is how much of a texel they cover, colour premultiplied by it.)
  fragmentShader:`uniform sampler2D tColor,tDepth;varying vec2 vUv;
void main(){vec4 c=texture2D(tColor,vUv);if(c.a<.5)discard;gl_FragColor=vec4(c.rgb/c.a,1.);gl_FragDepth=texture2D(tDepth,vUv).r;}`});
 const liftQuad=new THREE.Mesh(screenTriangle,lift);liftQuad.frustumCulled=false;
 const backSize=new THREE.Vector2(),frameSize=new THREE.Vector2();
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
  // The frame's own framebuffer, from three's records: asking WebGL (getParameter) waits on the GPU process, ~0.5 ms a
  // frame with the mask queries below. The first frames check the record against WebGL; a mismatch keeps asking.
  const state=renderer.state,sourceProps=renderer.properties.get(source) as {__webglFramebuffer?:unknown;__webglMultisampledFramebuffer?:unknown};
  const recorded=source.samples>0&&sourceProps.__webglMultisampledFramebuffer?sourceProps.__webglMultisampledFramebuffer:sourceProps.__webglFramebuffer;
  let from:WebGLFramebuffer|null;
  if(askFramebuffer||!(recorded instanceof WebGLFramebuffer)){
   from=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer|null;
   if(framebufferChecks>0){if(from!==recorded)framebufferChecks=-1;else if(--framebufferChecks===0)askFramebuffer=false;}
  }else from=recorded;
  // (three's colour mask set to all channels through three, so its record and WebGL agree without asking; three sets
  // each material's own mask again before it draws.)
  state.buffers.color.setMask(true);
  const to=(renderer.properties.get(target) as {__webglFramebuffer?:WebGLFramebuffer}).__webglFramebuffer;
  const texture=(renderer.properties.get(target.texture) as {__webglTexture?:WebGLTexture}).__webglTexture;
  if(!from||!to||!texture)return;
  // Which depth to read: the frame's own texture, or (multisampled) its blit into `resolved`; none for other formats.
  const multisampled=source.samples>0,readable=!!source.depthTexture&&source.depthTexture.type===DEPTH_TEXTURE_TYPE&&!source.stencilBuffer;
  if(readable&&multisampled&&!resolved)wantResolve=true;
  const resolvedFb=resolved&&(renderer.properties.get(resolved) as {__webglFramebuffer?:WebGLFramebuffer}).__webglFramebuffer;
  const depth=!readable?null:!multisampled?source.depthTexture:resolvedFb&&resolved!.width===target.width&&resolved!.height===target.height?resolved!.depthTexture:null;
  const copy=()=>{
   const scissor=renderer.getScissorTest();if(scissor)renderer.setScissorTest(false);
   state.bindFramebuffer(gl.READ_FRAMEBUFFER,from);state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to);
   gl.blitFramebuffer(0,0,target.width,target.height,0,0,target.width,target.height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   if(depth&&multisampled){state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,resolvedFb!);gl.blitFramebuffer(0,0,target.width,target.height,0,0,target.width,target.height,gl.DEPTH_BUFFER_BIT,gl.NEAREST);}
   // Distances into the copy's alpha: the depth texture is read while only the copy is bound (no feedback loop).
   state.bindFramebuffer(gl.READ_FRAMEBUFFER,to);state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to);
   distanceUniforms.tDepth.value=depth;distanceUniforms.on.value=depth?1:0;
   const cam=view as THREE.PerspectiveCamera;distanceUniforms.near.value=cam.near??.1;distanceUniforms.far.value=cam.far??2000;
   gl.colorMask(false,false,false,true);state.buffers.color.setLocked(true);
   if(depthCheck)renderer.renderBufferDirect(view,null as never,quad.geometry,distance,quad,null as never);
   state.buffers.color.setLocked(false);gl.colorMask(true,true,true,true);
   if(depth)depthChecked++;
   state.bindFramebuffer(gl.READ_FRAMEBUFFER,from);state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,from);
   state.bindTexture(gl.TEXTURE_2D,texture);gl.generateMipmap(gl.TEXTURE_2D);state.unbindTexture();
   if(scissor)renderer.setScissorTest(true);
   copies++;
  };
  copy();
  if(!backFaces)return;
  // Smaller back faces need the frame's own (single-sampled, float) depth to blit down; otherwise as before.
  const backFb=back&&backScale<1&&!multisampled&&readable&&back.width===backSize.x&&back.height===backSize.y?(renderer.properties.get(back) as {__webglFramebuffer?:WebGLFramebuffer}).__webglFramebuffer:undefined;
  if(!backFb){if(drawBackFaces(scene as THREE.Scene,view))copy();return;}
  const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),scissor=renderer.getScissorTest();
  if(scissor)renderer.setScissorTest(false);
  state.bindFramebuffer(gl.READ_FRAMEBUFFER,from);state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,backFb);
  gl.blitFramebuffer(0,0,target.width,target.height,0,0,back!.width,back!.height,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  // (Both back on the frame, so three's framebuffer cache is true again before it binds the target.)
  state.bindFramebuffer(gl.DRAW_FRAMEBUFFER,from);
  renderer.setRenderTarget(back!);
  gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);
  // (The water finds its place in the copy from gl_FragCoord over this size.)
  frameSize.copy(sceneColor.cwSceneColorSize.value);sceneColor.cwSceneColorSize.value.copy(backSize);
  let drew=false;
  try{drew=drawBackFaces(scene as THREE.Scene,view);}
  finally{sceneColor.cwSceneColorSize.value.copy(frameSize);renderer.setRenderTarget(source,face,mip);if(scissor)renderer.setScissorTest(true);}
  if(!drew)return;
  liftUniforms.tColor.value=back!.texture;liftUniforms.tDepth.value=back!.depthTexture;
  renderer.renderBufferDirect(view,null as never,liftQuad.geometry,lift,liftQuad,null as never);
  backDrawn++;
  copy();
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
  /** The back faces' resolution as a share of the frame's: 1 draws them into the frame itself (three's way); below 1
   * into a smaller target of their own, lifted into the frame (only where its depth is single-sampled float). */
  get backScale(){return backScale;},set backScale(s:number){backScale=Math.min(1,Math.max(.25,s));},
  /** Frames whose back faces went through the smaller target (diagnostics and tests). */
  get backDrawn(){return backDrawn;},
  /** The distances written into the copy's alpha (off: it keeps the frame's alpha, 1, as it did before Nov 8 when this
   * pass drew nothing; the water then takes every refracted ray for one that hit something in front). To compare. */
  get depthCheck(){return depthCheck;},set depthCheck(on:boolean){depthCheck=on;},
  /** Copies made so far (diagnostics and tests), and how many carried the frame's distances. */
  get copies(){return copies;},get depthChecked(){return depthChecked;},
  /** Before the frame's renders: whether the water reads the copy this frame, and the copy sized to the frame. */
  prepare(on:boolean){
   active=on;if(!on)return;
   renderer.getDrawingBufferSize(size);
   if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y);
   renderer.initRenderTarget(target); // (outside any render: setting it up binds framebuffers)
   if(wantResolve&&!resolved){resolved=nameRenderTarget(new THREE.WebGLRenderTarget(size.x,size.y,{depthTexture:new THREE.DepthTexture(size.x,size.y,DEPTH_TEXTURE_TYPE),stencilBuffer:false}),'See-through depth (air lens)');}
   if(resolved){if(resolved.width!==size.x||resolved.height!==size.y)resolved.setSize(size.x,size.y);renderer.initRenderTarget(resolved);}
   if(backScale<1){
    backSize.set(Math.max(1,Math.round(size.x*backScale)),Math.max(1,Math.round(size.y*backScale)));
    back??=nameRenderTarget(new THREE.WebGLRenderTarget(backSize.x,backSize.y,{type:THREE.HalfFloatType,stencilBuffer:false,
     depthTexture:new THREE.DepthTexture(backSize.x,backSize.y,DEPTH_TEXTURE_TYPE),minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false}),'See-through back faces');
    if(back.width!==backSize.x||back.height!==backSize.y)back.setSize(backSize.x,backSize.y);
    renderer.initRenderTarget(back);
   }
   sceneColor.cwSceneColorSize.value.set(size.x,size.y);
  },
  dispose(){back?.depthTexture?.dispose();back?.dispose();lift.dispose();resolved?.depthTexture?.dispose();resolved?.dispose();distance.dispose();quad.geometry.dispose();target.dispose();trigger.geometry.dispose();(trigger.material as THREE.Material).dispose();trigger.removeFromParent();},
 };
}
