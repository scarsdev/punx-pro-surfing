import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {nameRenderTarget} from './render-pass-stats';
import {DEPTH_TEXTURE_TYPE,depthDistanceGLSL} from './depth-distance';
import type {AirTrickId,AirTrickState} from './surf-air-tricks';

/** Motion blur on the rider and board through tricks: a fast flip reads as a
 * camera sees it, a blurred sweep, rather than a few crisp poses a frame apart.
 * The flips have it fully, where the animation most needs the help; the other
 * airs (spins, grabs, signature poses, straight airs) and the lip moves have a
 * touch of it (the player's split, Oct 2026). Only the rider and board blur;
 * the wave, sky and spray stay as they are.
 *
 * A velocity buffer of the rider alone (each vertex where it is now against
 * where it was last frame: the board's and body's world transforms, the
 * skeleton's previous bones, the camera's previous view), then the
 * reconstruction filter of McGuire et al. 2012, "A Reconstruction Filter for
 * Plausible Motion Blur": tile and neighbour maximum velocities, and a depth-
 * aware gather that smears the rider over the background and lets the
 * background show through his own blur. */
export const TRICK_BLUR={
 /** Share of each frame's motion the blur spans (1: all of it, so the gaps
  * between frames close up): the full strength, which the player tried first. */shutter:1,
 /** The player's strengths, as shares of that: the flips 35% lighter, the
  * other airs and the lip moves a quarter of it. */flips:.65,others:.25,
 /** Longest blur radius as a share of the screen's height (also the tile size). */maxRadius:1/30,
 /** Gather taps per pixel: about one per this many pixels of blur, within these (odd: the middle one is the pixel itself). */samplesPerPixel:1.5,samples:[9,31] as readonly [number,number],
 /** Depth (m) over which "in front of" fades to "behind" in the gather. */softDepth:.12,
 /** How far (m) behind the scene's own depth the rider can be and still count as seen (not behind the lip). */occlusion:.15,
 /** Fade (s): in at the start of a trick, out after it. */fadeIn:.06,fadeOut:.3,
 /** A camera move this big in one frame (m, rad) is a cut: no blur from it. */cutDistance:3,cutAngle:.45,
};
export const TRICK_BLUR_STORAGE='breakwater.trickBlur';
type Store=Pick<Storage,'getItem'|'setItem'>|undefined;
/** On unless switched off; `?trickBlur=0` / `?trickBlur=1` overrides the remembered choice for one visit. */
export function readTrickBlur(storage:Store,query:URLSearchParams){
 const requested=query.get('trickBlur');
 if(requested==='1'||requested==='on')return true;
 if(requested==='0'||requested==='off')return false;
 try{return storage?.getItem(TRICK_BLUR_STORAGE)!=='off';}catch{return true;}
}
export function saveTrickBlur(storage:Store,enabled:boolean){
 try{storage?.setItem(TRICK_BLUR_STORAGE,enabled?'on':'off');}catch{/* Storage is optional. */}
}
/** The flips: the inverting ones (backflip, rodeo, McTwist, Miller flip) and
 * the board's (kickflip Indy, varial sexchange). Spins, grabs and signature
 * poses are not blurred. */
export const TRICK_BLUR_FLIPS:ReadonlySet<AirTrickId>=new Set<AirTrickId>(['backflip','rodeo','mctwist','miller-flip','kickflip-indy','varial-sexchange']);
/** Blur strength (share of the full shutter): TRICK_BLUR.flips while a flip turns
 * over in the air; TRICK_BLUR.others through any other air or a lip move; else none. */
export function trickBlurTarget(state:{trick?:Pick<AirTrickState,'id'|'phase'>;airborne:boolean;lipMove:boolean}){
 const t=state.trick;
 if(state.airborne&&t?.id&&TRICK_BLUR_FLIPS.has(t.id)&&(t.phase==='executing'||t.phase==='recovering'||t.phase==='retry'))return TRICK_BLUR.flips;
 return state.airborne||state.lipMove?TRICK_BLUR.others:0;
}
/** Time-based fade toward the target: quick in, gentler out; frozen while paused (dt 0). */
export function advanceTrickBlur(current:number,target:number,dt:number){
 if(!(dt>0))return current;
 return target>current?Math.min(target,current+dt/TRICK_BLUR.fadeIn):Math.max(target,current-dt/TRICK_BLUR.fadeOut);
}
/** Longest blur radius (px) on a screen this many pixels high: also the reconstruction's tile size. */
export function trickBlurTile(height:number){return T.MathUtils.clamp(Math.round(height*TRICK_BLUR.maxRadius),8,64);}
/** Did the camera cut (jump) between these frames rather than move? */
export function trickBlurCut(from:T.Vector3,to:T.Vector3,fromForward:T.Vector3,toForward:T.Vector3){
 return from.distanceTo(to)>TRICK_BLUR.cutDistance||fromForward.angleTo(toForward)>TRICK_BLUR.cutAngle;
}

const quadVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const depthGLSL='uniform float near,far;'+depthDistanceGLSL('viewZ');
/** Where each rider pixel is now against where it was last frame, as a blur radius (px). */
const velocityVertex=`
 #include <common>
 #include <skinning_pars_vertex>
 uniform mat4 prevModelMatrix,prevViewProjection;
 #ifdef USE_SKINNING
 uniform highp sampler2D prevBoneTexture;
 mat4 getPrevBoneMatrix(const in float i){
  int size=textureSize(prevBoneTexture,0).x,j=int(i)*4,x=j%size,y=j/size;
  return mat4(texelFetch(prevBoneTexture,ivec2(x,y),0),texelFetch(prevBoneTexture,ivec2(x+1,y),0),texelFetch(prevBoneTexture,ivec2(x+2,y),0),texelFetch(prevBoneTexture,ivec2(x+3,y),0));
 }
 #endif
 varying vec4 vNow,vBefore;
 void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  vec3 before=transformed;
  #ifdef USE_SKINNING
   vec4 bound=bindMatrix*vec4(before,1.);
   vec4 posed=getPrevBoneMatrix(skinIndex.x)*bound*skinWeight.x+getPrevBoneMatrix(skinIndex.y)*bound*skinWeight.y
    +getPrevBoneMatrix(skinIndex.z)*bound*skinWeight.z+getPrevBoneMatrix(skinIndex.w)*bound*skinWeight.w;
   before=(bindMatrixInverse*posed).xyz;
  #endif
  #include <skinning_vertex>
  gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
  vNow=gl_Position;vBefore=prevViewProjection*prevModelMatrix*vec4(before,1.);
 }`;
const velocityFragment=`
 uniform sampler2D tDepth;uniform vec2 resolution;uniform float scale,maxRadius,occlusion;${depthGLSL}
 varying vec4 vNow,vBefore;
 void main(){
  // Hidden behind the scene's own surface (the lip, the face): no blur from it.
  if(viewZ(gl_FragCoord.z)>viewZ(texelFetch(tDepth,ivec2(gl_FragCoord.xy),0).r)+occlusion)discard;
  // NDC to pixels (x.5), and the reconstruction's radius is half the exposure's motion (x.5).
  vec2 v=vBefore.w>near*.5?(vNow.xy/vNow.w-vBefore.xy/vBefore.w)*.25*resolution*scale:vec2(0.);
  float l=length(v);if(l>maxRadius)v*=maxRadius/l;
  gl_FragColor=vec4(v,0.,1.);
 }`;
/** The largest velocity along a row of `tile` pixels, then down a column of them. */
const tileFragment=(axis:'x'|'y')=>`
 uniform sampler2D tSource;uniform vec2 sourceSize;uniform float tile;
 void main(){
  ivec2 o=ivec2(gl_FragCoord.xy),limit=ivec2(sourceSize)-1;int k=int(tile);
  vec2 best=vec2(0.);float most=0.;
  for(int i=0;i<64;i++){
   if(i>=k)break;
   ivec2 p=${axis==='x'?'ivec2(o.x*k+i,o.y)':'ivec2(o.x,o.y*k+i)'};
   vec2 v=texelFetch(tSource,min(p,limit),0).rg;float l=dot(v,v);
   if(l>most){most=l;best=v;}
  }
  gl_FragColor=vec4(best,0.,1.);
 }`;
const neighbourFragment=`
 uniform sampler2D tSource;uniform vec2 sourceSize;
 void main(){
  ivec2 o=ivec2(gl_FragCoord.xy),limit=ivec2(sourceSize)-1;
  vec2 best=vec2(0.);float most=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 v=texelFetch(tSource,clamp(o+ivec2(x,y),ivec2(0),limit),0).rg;float l=dot(v,v);
   if(l>most){most=l;best=v;}
  }
  gl_FragColor=vec4(best,0.,1.);
 }`;
const gatherFragment=`
 uniform sampler2D tColor,tDepth,tVelocity,tNeighbour;uniform vec2 resolution;uniform float tile;${depthGLSL}
 #define MAX_SAMPLES ${TRICK_BLUR.samples[1]}
 float cone(float d,float v){return clamp(1.-d/v,0.,1.);}
 float cylinder(float d,float v){return 1.-smoothstep(.95*v,1.05*v,d);}
 // 1 when a is nearer than b, fading to 0 over the soft depth.
 float nearer(float a,float b){return clamp(1.-(a-b)/${TRICK_BLUR.softDepth},0.,1.);}
 void main(){
  ivec2 X=ivec2(gl_FragCoord.xy),limit=ivec2(resolution)-1;
  vec3 colour=texelFetch(tColor,X,0).rgb;
  vec2 vn=texelFetch(tNeighbour,X/int(tile),0).rg;
  if(dot(vn,vn)>=.25){
   vec2 vx=texelFetch(tVelocity,X,0).rg;float lx=max(length(vx),.5);
   float zx=viewZ(texelFetch(tDepth,X,0).r);
   float weight=1./lx;vec3 sum=colour*weight;
   // Interleaved gradient noise: a fixed per-pixel offset, so no stepped copies and no flicker.
   float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
   // More taps the longer the blur (odd, so the middle one is X itself).
   int n=int(clamp(length(vn)*2./${TRICK_BLUR.samplesPerPixel},${TRICK_BLUR.samples[0]}.,${TRICK_BLUR.samples[1]}.));n+=1-n%2;
   for(int i=0;i<MAX_SAMPLES;i++){
    if(i>=n)break;
    if(i==(n-1)/2)continue;
    float t=mix(-1.,1.,(float(i)+j+1.)/float(n+1));
    vec2 offset=vn*t,at=gl_FragCoord.xy+offset;float d=length(offset);
    ivec2 Y=clamp(ivec2(at),ivec2(0),limit);
    float ly=max(length(texelFetch(tVelocity,Y,0).rg),.5),zy=viewZ(texelFetch(tDepth,Y,0).r);
    // In front and blurred over X; behind and shown through X's own blur; both moving.
    float a=nearer(zy,zx)*cone(d,ly)+nearer(zx,zy)*cone(d,lx)+cylinder(d,ly)*cylinder(d,lx)*2.;
    // The colour filtered between pixels, so long streaks are smooth rather than stepped.
    weight+=a;sum+=a*texture2D(tColor,at/resolution).rgb;
   }
   colour=sum/weight;
  }
  gl_FragColor=vec4(colour,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;

interface MeshTrack {world:T.Matrix4;frame:number;material?:T.ShaderMaterial}
interface SkeletonTrack {bones:Float32Array;texture:T.DataTexture;frame:number;fresh:boolean}

export function createTrickMotionBlur(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,subjects:readonly T.Object3D[]){
 const size=new T.Vector2(),clear=new T.Color();
 const halfFloat={type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false};
 let targets:{scene:T.WebGLRenderTarget;velocity:T.WebGLRenderTarget;rows:T.WebGLRenderTarget;tiles:T.WebGLRenderTarget;neighbours:T.WebGLRenderTarget}|undefined;
 const shared={tDepth:{value:null as T.Texture|null},resolution:{value:new T.Vector2(1,1)},near:{value:camera.near},far:{value:camera.far},
  scale:{value:0},maxRadius:{value:16},occlusion:{value:TRICK_BLUR.occlusion},prevViewProjection:{value:new T.Matrix4()}};
 const rowsMaterial=new T.ShaderMaterial({uniforms:{tSource:{value:null},sourceSize:{value:new T.Vector2()},tile:{value:16}},vertexShader:quadVertex,fragmentShader:tileFragment('x'),depthTest:false,depthWrite:false,toneMapped:false});
 const tilesMaterial=new T.ShaderMaterial({uniforms:{tSource:{value:null},sourceSize:{value:new T.Vector2()},tile:rowsMaterial.uniforms.tile},vertexShader:quadVertex,fragmentShader:tileFragment('y'),depthTest:false,depthWrite:false,toneMapped:false});
 const neighbourMaterial=new T.ShaderMaterial({uniforms:{tSource:{value:null},sourceSize:{value:new T.Vector2()}},vertexShader:quadVertex,fragmentShader:neighbourFragment,depthTest:false,depthWrite:false,toneMapped:false});
 const gather=new T.ShaderMaterial({uniforms:{tColor:{value:null},tDepth:shared.tDepth,tVelocity:{value:null},tNeighbour:{value:null},resolution:shared.resolution,tile:rowsMaterial.uniforms.tile,near:shared.near,far:shared.far},
  vertexShader:quadVertex,fragmentShader:gatherFragment,depthTest:false,depthWrite:false});
 const quad=new FullScreenQuad(gather);
 // Last frame's transforms, recorded every frame so a trick's first frame has them too.
 const meshes=new WeakMap<T.Object3D,MeshTrack>(),skeletons=new WeakMap<T.Skeleton,SkeletonTrack>();
 const seen:T.Mesh[]=[],hidden:T.Object3D[]=[],swapped:T.Mesh[]=[],originals:(T.Material|T.Material[])[]=[];
 const camPosition=new T.Vector3(),camForward=new T.Vector3(),lastPosition=new T.Vector3(),lastForward=new T.Vector3(),viewProjection=new T.Matrix4();
 let frame=0,cameraFrame=-1,enabled=true,disposed=false,active=false,shown=-1;
 /** The blur's strength on the canvas (data-trick-blur), for diagnostics; written only when it changes. */
 const show=(value:number)=>{const v=Math.round(value*100);if(v!==shown){shown=v;renderer.domElement.dataset.trickBlur=String(v/100);}};
 const collect=(object:T.Object3D)=>{
  const o=object as T.Mesh&T.Points&T.Line&T.Sprite;
  if(o.isMesh)seen.push(o);else if(o.isPoints||o.isLine||o.isSprite)hidden.push(o);
 };
 function gatherSubjects(){
  seen.length=0;hidden.length=0;
  for(const root of subjects)root.traverseVisible(collect);
 }
 const shows=(m:T.Material)=>m.visible&&m.colorWrite,doubled=(m:T.Material)=>m.side!==T.FrontSide;
 const drawn=(material:T.Material|T.Material[])=>Array.isArray(material)?material.some(shows):shows(material);
 const sideOf=(material:T.Material|T.Material[])=>Array.isArray(material)?material.some(doubled)?T.DoubleSide:T.FrontSide:material.side;
 const created:{dispose():void}[]=[];
 function track(mesh:T.Mesh){
  let t=meshes.get(mesh);
  if(!t){t={world:mesh.matrixWorld.clone(),frame:-1};meshes.set(mesh,t);}
  return t;
 }
 function skeletonTrack(skeleton:T.Skeleton){
  const now=skeleton.boneMatrices;if(!now)return undefined;
  let t=skeletons.get(skeleton);
  if(!t||t.bones.length!==now.length){
   t?.texture.dispose();
   const side=Math.max(4,Math.round(Math.sqrt(now.length/4)));
   if(side*side*4!==now.length)return undefined; // Bones not in their square texture yet: no skin motion this frame.
   const bones=new Float32Array(now);
   t={bones,texture:new T.DataTexture(bones,side,side,T.RGBAFormat,T.FloatType),frame:-1,fresh:true};skeletons.set(skeleton,t);created.push(t.texture);
  }
  return t;
 }
 function velocityMaterial(t:MeshTrack){
  if(!t.material){t.material=new T.ShaderMaterial({uniforms:{...shared,prevModelMatrix:{value:t.world},prevBoneTexture:{value:null}},vertexShader:velocityVertex,fragmentShader:velocityFragment});created.push(t.material);}
  return t.material;
 }
 /** This frame becomes the next frame's "before". */
 function record(){
  for(const mesh of seen){
   const t=track(mesh);t.world.copy(mesh.matrixWorld);t.frame=frame;
   const skinned=mesh as T.SkinnedMesh;
   if(skinned.isSkinnedMesh&&skinned.skeleton){const s=skeletonTrack(skinned.skeleton);if(s&&s.frame!==frame){s.bones.set(skinned.skeleton.boneMatrices!);s.frame=frame;s.fresh=true;}}
  }
  viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  shared.prevViewProjection.value.copy(viewProjection);cameraFrame=frame;
  camera.getWorldPosition(lastPosition);camera.getWorldDirection(lastForward);
 }
 function ensureTargets(){
  renderer.getDrawingBufferSize(size);
  const k=trickBlurTile(size.y),tw=Math.ceil(size.x/k),th=Math.ceil(size.y/k);
  if(!targets){
   targets={scene:new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(size.x,size.y,DEPTH_TEXTURE_TYPE)}),
    velocity:new T.WebGLRenderTarget(size.x,size.y,{...halfFloat,depthBuffer:true}),rows:new T.WebGLRenderTarget(tw,size.y,halfFloat),
    tiles:new T.WebGLRenderTarget(tw,th,halfFloat),neighbours:new T.WebGLRenderTarget(tw,th,halfFloat)};
   nameRenderTarget(targets.scene,'Main scene');for(const t of [targets.velocity,targets.rows,targets.tiles,targets.neighbours])nameRenderTarget(t,'Trick blur');
  }else if(targets.scene.width!==size.x||targets.scene.height!==size.y||targets.tiles.width!==tw||targets.tiles.height!==th){
   targets.scene.setSize(size.x,size.y);targets.velocity.setSize(size.x,size.y);targets.rows.setSize(tw,size.y);targets.tiles.setSize(tw,th);targets.neighbours.setSize(tw,th);
  }
  rowsMaterial.uniforms.tile.value=k;shared.maxRadius.value=k;shared.resolution.value.copy(size);
  return targets;
 }
 function restoreSubjects(){
  for(let i=0;i<swapped.length;i++)swapped[i].material=originals[i];
  for(const object of hidden)object.visible=true;
  swapped.length=0;originals.length=0;hidden.length=0;
 }
 function release(){
  if(!targets)return;
  targets.scene.depthTexture?.dispose();for(const t of Object.values(targets))t.dispose();targets=undefined;
 }
 const restore=()=>release();renderer.domElement.addEventListener('webglcontextrestored',restore);
 return {
  get enabled(){return enabled;},
  set enabled(value:boolean){enabled=value;if(!value)release();},
  /** True while the last frame was blurred. */
  get active(){return active;},
  /** The scene's depth while this pass holds it (its own output writes none). */
  get depthTexture(){return active?targets?.scene.depthTexture??undefined:undefined;},
  /** Draw the frame (`draw` renders into the current target); blur the rider by `strength` (0-1). */
  render(draw:()=>void,strength:number,depthOverride?:()=>T.DepthTexture|undefined){
   frame++;
   if(disposed||!enabled){active=false;show(0);draw();return;}
   gatherSubjects();
   if(!(strength>0)){active=false;show(0);draw();record();return;}
   show(Math.min(1,strength));
   const t=ensureTargets(),outer=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
   const autoClear=renderer.autoClear,alpha=renderer.getClearAlpha();renderer.getClearColor(clear);
   try{
    renderer.setRenderTarget(t.scene);draw();active=true;
    shared.tDepth.value=depthOverride?.()??t.scene.depthTexture;
    shared.near.value=camera.near;shared.far.value=camera.far;shared.scale.value=TRICK_BLUR.shutter*Math.min(1,strength);
    // A cut is a new view, not motion: blur nothing from it.
    camera.getWorldPosition(camPosition);camera.getWorldDirection(camForward);
    if(cameraFrame!==frame-1||trickBlurCut(lastPosition,camPosition,lastForward,camForward))shared.prevViewProjection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    // The rider alone, each mesh in its velocity material; anything else under him is hidden.
    swapped.length=0;originals.length=0;
    for(const mesh of seen){
     if(!drawn(mesh.material)){hidden.push(mesh);continue;}
     const track_=track(mesh),material=velocityMaterial(track_);
     if(track_.frame!==frame-1)track_.world.copy(mesh.matrixWorld);
     const skinned=mesh as T.SkinnedMesh;
     if(skinned.isSkinnedMesh&&skinned.skeleton){
      const s=skeletonTrack(skinned.skeleton);
      if(s&&s.frame!==frame-1&&skinned.skeleton.boneMatrices){s.bones.set(skinned.skeleton.boneMatrices);s.frame=frame-1;s.fresh=true;}
      if(s?.fresh){s.texture.needsUpdate=true;s.fresh=false;}
      material.uniforms.prevBoneTexture.value=s?.texture??skinned.skeleton.boneTexture;
     }
     material.side=sideOf(mesh.material);swapped.push(mesh);originals.push(mesh.material);mesh.material=material;
    }
    for(const object of hidden)object.visible=false;
    renderer.setRenderTarget(t.velocity);renderer.setClearColor(0x000000,0);renderer.clear();renderer.autoClear=false;
    for(const root of subjects)renderer.render(root,camera);
    restoreSubjects();
    renderer.autoClear=true;
    // Largest velocity per tile, then per 3x3 neighbourhood of tiles.
    rowsMaterial.uniforms.tSource.value=t.velocity.texture;rowsMaterial.uniforms.sourceSize.value.set(t.velocity.width,t.velocity.height);
    renderer.setRenderTarget(t.rows);quad.material=rowsMaterial;quad.render(renderer);
    tilesMaterial.uniforms.tSource.value=t.rows.texture;tilesMaterial.uniforms.sourceSize.value.set(t.rows.width,t.rows.height);
    renderer.setRenderTarget(t.tiles);quad.material=tilesMaterial;quad.render(renderer);
    neighbourMaterial.uniforms.tSource.value=t.tiles.texture;neighbourMaterial.uniforms.sourceSize.value.set(t.tiles.width,t.tiles.height);
    renderer.setRenderTarget(t.neighbours);quad.material=neighbourMaterial;quad.render(renderer);
    gather.uniforms.tColor.value=t.scene.texture;gather.uniforms.tVelocity.value=t.velocity.texture;gather.uniforms.tNeighbour.value=t.neighbours.texture;
    renderer.setRenderTarget(outer,face,mip);quad.material=gather;quad.render(renderer);
   }finally{
    restoreSubjects();
    renderer.autoClear=autoClear;renderer.setClearColor(clear,alpha);renderer.setRenderTarget(outer,face,mip);
   }
   record();
  },
  dispose(){
   if(disposed)return;disposed=true;release();
   rowsMaterial.dispose();tilesMaterial.dispose();neighbourMaterial.dispose();gather.dispose();quad.dispose();
   for(const resource of created)resource.dispose();created.length=0;
   renderer.domElement.removeEventListener('webglcontextrestored',restore);
  }
 };
}
