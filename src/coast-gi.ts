import * as THREE from 'three';
import {leanMemory} from './lean-memory';

/**
 * Sky occlusion and bounce light for the real coasts, without ray tracing (Nov 2026, prototype at
 * Angourie). The idea is a native engine's "hybrid GI over voxels", cut down for WebGL2 and weak GPUs:
 *  - the coast is drawn twice from straight above (its lit colour and its depth): once whole, once
 *    without its foliage. Together they make a column voxel stand-in of the scene: solid below the
 *    second (ground, rock, houses), leafy in the upper part of the gap between them (crowns, which let
 *    some light through; open air between the trunks under them);
 *  - a grid of probes over the ground (every few metres, at three heights above it) marches rays up
 *    and out over that stand-in: what share of the sky each sees (as a cosine lobe, SH L1), and the
 *    mean colour of whatever hides the rest (sunlit sand, a cliff, the crowns overhead);
 *  - every coast material (coast-light.ts) reads its probe: its sky light and sky reflection scaled by
 *    how much of the sky it sees against an open sky (so open ground looks just as before), and the
 *    occluders' light added in from where the sky is hidden (the bounce).
 * Baked once when the coast is in, and again with the sun shadows when the sun moves. Runtime cost:
 * five fetches of one texture per coast pixel.
 */
export interface CoastGiRegion {
 /** The probes' rectangle in the coast's own frame (m): x down the line, z shoreward. */
 x:[number,number];z:[number,number];
 /** Probe spacing (m); the overhead views are drawn at half of it. */
 cell:number}
export const COAST_GI_REGIONS:Partial<Record<string,CoastGiRegion>>={
 // The point (peak at x 40, z 25), the boulder field and Point Beach down the line, the back of the point.
 angourie:{x:[-400,900],z:[-300,800],cell:4},
};
/** The probe layers' heights above the ground (or a roof, a boulder) under them (m). */
export const COAST_GI_LAYERS=[.5,4,12] as const;
export const COAST_GI_LOOK={
 /** Rays per probe (upper hemisphere) and march steps per ray. */
 rays:32,steps:24,
 /** Light lost per metre through a crown (1/m), and how fast a crown darkens below its top (1/m). */
 canopy:.28,canopyShade:.12,
 /** Where the crowns start, as a share of the plants' height above the ground: below it, open air between trunks. */
 crownBase:.4,
 /** Share of the probe occlusion a plant's own leaves take (their crown model already shades them). */
 foliage:.5,
 /** How much of the sky the probes take away (0-1), and the occluders' light added back (1 as measured; the
  * crowns scatter more down through their leaves than their tops seen from above show). */
 strength:.8,bounce:1.4,
};
const giQuery=new URLSearchParams(typeof location!=='undefined'?location.search:'');
/** No probes at all: `?gi=0` for a visit, and lean mode (a machine short of memory, or any start on LOW: lean-memory.ts). */
export const COAST_GI_OFF=giQuery.get('gi')==='0'||leanMemory.on;
/** (Dev) `?giScratch=1` keeps the bake's overhead views and traces after it (the tools that read them); otherwise they
 * are let go once the probes are packed (~16 MB at Angourie) and made again for the next bake. */
const KEEP_SCRATCH=giQuery.get('giScratch')==='1';
let giSetting=true;
/** The Graphics setting's say (graphics-quality.ts coastGi, off on LOW): off, the probes neither shade nor bake; on again,
 * they shade as baked and catch up on any bake they missed. */
export function setCoastGi(on:boolean){giSetting=on;}

export function coastGiUniforms(){
 return {
  coastGi:{value:null as THREE.Texture|null},
  /** World to the coast's own frame (the coast root's world matrix, inverted; kept current each frame). */
  coastGiM:{value:new THREE.Matrix4()},
  /** The probes' rectangle: x0, z0, 1/width, 1/depth. */
  coastGiRect:{value:new THREE.Vector4(0,0,1,1)},
  /** Probes across, probes deep, layers. */
  coastGiSize:{value:new THREE.Vector4(1,1,COAST_GI_LAYERS.length,0)},
  coastGiH:{value:new THREE.Vector4(...COAST_GI_LAYERS,0)},
  /** Occlusion strength, bounce gain, debug view (1 sky seen, 2 bounce, 3 layer), baked (1). */
  coastGiInfo:{value:new THREE.Vector4(COAST_GI_LOOK.strength,COAST_GI_LOOK.bounce,0,0)},
 };
}
export type CoastGiUniforms=ReturnType<typeof coastGiUniforms>;

/** Fragment declarations (coast-light.ts FRAG_PARS). */
export const COAST_GI_PARS=`
uniform sampler2D coastGi;uniform mat4 coastGiM;uniform vec4 coastGiRect,coastGiSize,coastGiH,coastGiInfo;
// The atlas: two tiles side by side (sky seen, SH L1 | the occluders' mean light + the ground under the probe),
// the layers stacked; clamped half a texel inside a tile and layer so neither bleeds into the next.
vec4 coastGiTap(vec2 g,float tile,float layer){
 g=clamp(g,.5/coastGiSize.xy,1.-.5/coastGiSize.xy);
 return texture2D(coastGi,vec2((g.x+tile)*.5,(g.y+layer)/coastGiSize.z));
}`;
/** After lights_fragment_end (and the foliage's own shade). */
export const COAST_GI_APPLY=`
 if(coastGiInfo.w>.5){
  vec3 giN=normalize(mat3(coastGiM)*inverseTransformDirection(geometryNormal,viewMatrix));
  vec3 giP=(coastGiM*vec4(vCoastW,1.)).xyz+giN*.75;
  vec2 giG=(giP.xz-coastGiRect.xy)*coastGiRect.zw;
  float giEdge=smoothstep(0.,.04,min(min(giG.x,giG.y),min(1.-giG.x,1.-giG.y)));
  if(giEdge>0.){
   float giBase=coastGiTap(giG,1.,0.).a,giHt=giP.y-giBase;
   float giL=giHt<coastGiH.y?clamp((giHt-coastGiH.x)/(coastGiH.y-coastGiH.x),0.,1.):1.+clamp((giHt-coastGiH.y)/(coastGiH.z-coastGiH.y),0.,1.);
   float giL0=min(floor(giL),coastGiSize.z-2.),giLf=giL-giL0;
   vec4 giVis=mix(coastGiTap(giG,0.,giL0),coastGiTap(giG,0.,giL0+1.),giLf);
   vec3 giOccL=mix(coastGiTap(giG,1.,giL0).rgb,coastGiTap(giG,1.,giL0+1.).rgb,giLf);
   // Irradiance / pi from the sky seen, and from an open sky (the upper hemisphere), for this normal.
   float giSeen=giVis.x+2.*dot(giVis.yzw,giN),giOpen=.5+.5*giN.y;
   float giOcc=clamp((giSeen+.08)/(giOpen+.08),0.,1.);
   #ifdef COAST_FOLIAGE
   if(folLook.y>0.)giOcc=mix(1.,giOcc,${COAST_GI_LOOK.foliage.toFixed(2)}); // (leaves; bark, which lets no light through, takes it all)
   #endif
   giOcc=mix(1.,giOcc,coastGiInfo.x*giEdge);
   vec3 giBounce=giOccL*max(giOpen-giSeen,0.)*coastGiInfo.y*giEdge;
   reflectedLight.indirectDiffuse*=giOcc;reflectedLight.indirectSpecular*=giOcc;
   reflectedLight.indirectDiffuse+=giBounce*material.diffuseColor;
   if(coastGiInfo.z>.5){reflectedLight.directDiffuse=vec3(0.);reflectedLight.directSpecular=vec3(0.);reflectedLight.indirectSpecular=vec3(0.);
    reflectedLight.indirectDiffuse=coastGiInfo.z<1.5?vec3(giOcc):coastGiInfo.z<2.5?giBounce*3.:vec3(giLf,giL0*.5,0.);}
  }
 }`;

const QUAD_VERT=`in vec3 position;out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
/** The overhead depths to heights in the coast's frame: solid top (no foliage), whole top; the sea and nothing are 0. */
const HEIGHT_FRAG=`precision highp float;
uniform sampler2D tFullD,tOpqD;uniform mat4 invCapVP;uniform float reversed;
in vec2 vUv;out vec4 o;
float top(float d){
 bool none=reversed>.5?d<=1e-7:d>=1.-1e-7;if(none)return 0.;
 vec4 p=invCapVP*vec4(vUv*2.-1.,reversed>.5?d:d*2.-1.,1.);return max(p.y/p.w,0.);
}
void main(){float s=top(texture(tOpqD,vUv).r),f=top(texture(tFullD,vUv).r);o=vec4(s,max(f,s),0.,1.);}`;
const TRACE_FRAG=`precision highp float;
uniform sampler2D tHeight,tFull,tOpq;uniform mat4 capVP;
uniform vec4 rect,size,layerH,look;
in vec2 vUv;layout(location=0) out vec4 oVis;layout(location=1) out vec4 oOcc;
vec2 capUV(vec3 p){vec4 c=capVP*vec4(p,1.);return c.xy/c.w*.5+.5;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
 vec2 pix=floor(gl_FragCoord.xy);float layer=floor(pix.y/size.y);vec2 cell=vec2(pix.x,pix.y-layer*size.y)+.5;
 vec2 xz=rect.xy+cell/size.xy*rect.zw;
 float base=texture(tHeight,capUV(vec3(xz.x,0.,xz.y))).r;
 vec3 p0=vec3(xz.x,base+(layer<.5?layerH.x:layer<1.5?layerH.y:layerH.z),xz.y);
 float jit=hash(cell+layer*17.)*6.2831853;
 float visSum=0.,occW=0.;vec3 visVec=vec3(0.),occL=vec3(0.);
 for(int i=0;i<RAYS;i++){
  float y=1.-(float(i)+.5)/float(RAYS),r=sqrt(max(1.-y*y,0.)),ph=float(i)*2.3999632+jit;
  vec3 d=vec3(r*cos(ph),y,r*sin(ph));
  float T=1.,t=.4;vec3 L=vec3(0.);
  for(int s=0;s<STEPS;s++){
   float nt=t*1.22+.4,dt=nt-t;t=nt;
   vec3 p=p0+d*t;if(p.y>size.w)break;
   vec2 uv=capUV(p);if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)break;
   vec2 hh=texture(tHeight,uv).rg;
   if(p.y<hh.r){L+=T*texture(tOpq,uv).rgb;T=0.;break;}
   if(p.y<hh.g&&p.y>mix(hh.r,hh.g,look.z)){float tau=exp(-look.x*dt);L+=T*(1.-tau)*texture(tFull,uv).rgb*exp(-look.y*(hh.g-p.y));T*=tau;if(T<.03){T=0.;break;}}
  }
  visSum+=T;visVec+=T*d;occW+=1.-T;occL+=L;
 }
 float n=float(RAYS);
 // (Sphere averages of the cosine lobe's SH L1: half the upper hemisphere's.)
 oVis=vec4(.5*visSum/n,.5*visVec/n);
 oOcc=vec4(occW>1e-3?occL/occW:vec3(0.),base);
}`;
const PACK_FRAG=`precision highp float;
uniform sampler2D tVis,tOcc;in vec2 vUv;out vec4 o;
void main(){vec2 uv=vec2(fract(vUv.x*2.),vUv.y);o=vUv.x<.5?texture(tVis,uv):texture(tOcc,uv);}`;

const isFoliage=(m:THREE.Material|THREE.Material[])=>(Array.isArray(m)?m:[m]).some(x=>!!x.userData.foliage);

export function createCoastGi(region:CoastGiRegion){
 const w=region.x[1]-region.x[0],d=region.z[1]-region.z[0];
 const W=Math.round(w/region.cell),H=Math.round(d/region.cell),L=COAST_GI_LAYERS.length;
 const CW=W*2,CH=H*2,MAX_TOP=220;
 const capture=()=>new THREE.WebGLRenderTarget(CW,CH,{type:THREE.HalfFloatType,depthBuffer:true,depthTexture:new THREE.DepthTexture(CW,CH,THREE.FloatType)});
 const linear={type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false} as const;
 // Only the atlas is read between bakes. The bake's own targets (the overhead views with their depths, the heights,
 // the traces: ~4x the atlas) live from a bake's start to its pack (scratchTargets, freeScratch).
 const atlas=new THREE.WebGLRenderTarget(W*2,H*L,linear);
 type Scratch={full:THREE.WebGLRenderTarget;opq:THREE.WebGLRenderTarget;heights:THREE.WebGLRenderTarget;trace:THREE.WebGLRenderTarget};
 let scratch:Scratch|undefined;
 const cam=new THREE.OrthographicCamera(-w/2,w/2,d/2,-d/2,1,MAX_TOP+400);
 // (A bare camera for the passes: three updates the projection of any camera it draws with under reversed depth.)
 const passCam=Object.assign(new THREE.Camera(),{updateProjectionMatrix(){}});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;
 const passScene=new THREE.Scene();passScene.add(quad);
 const raw=(fragmentShader:string,uniforms:Record<string,THREE.IUniform>,defines?:Record<string,number>)=>new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:QUAD_VERT,fragmentShader,uniforms,...(defines?{defines}:{}),depthTest:false,depthWrite:false});
 const capVP=new THREE.Matrix4(),invCapVP=new THREE.Matrix4();
 const heightMat=raw(HEIGHT_FRAG,{tFullD:{value:null},tOpqD:{value:null},invCapVP:{value:invCapVP},reversed:{value:0}});
 const traceMat=raw(TRACE_FRAG,{tHeight:{value:null},tFull:{value:null},tOpq:{value:null},capVP:{value:capVP},
  rect:{value:new THREE.Vector4(region.x[0],region.z[0],w,d)},size:{value:new THREE.Vector4(W,H,L,MAX_TOP)},
  layerH:{value:new THREE.Vector4(...COAST_GI_LAYERS,0)},look:{value:new THREE.Vector4(COAST_GI_LOOK.canopy,COAST_GI_LOOK.canopyShade,COAST_GI_LOOK.crownBase,0)}},
  {RAYS:COAST_GI_LOOK.rays,STEPS:COAST_GI_LOOK.steps});
 const packMat=raw(PACK_FRAG,{tVis:{value:null},tOcc:{value:null}});
 function scratchTargets():Scratch{
  if(scratch)return scratch;
  const s:Scratch={full:capture(),opq:capture(),heights:new THREE.WebGLRenderTarget(CW,CH,linear),
   trace:new THREE.WebGLRenderTarget(W,H*L,{...linear,count:2,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter})};
  const hu=heightMat.uniforms,tu=traceMat.uniforms,pu=packMat.uniforms;
  hu.tFullD.value=s.full.depthTexture;hu.tOpqD.value=s.opq.depthTexture;
  tu.tHeight.value=s.heights.texture;tu.tFull.value=s.full.texture;tu.tOpq.value=s.opq.texture;
  pu.tVis.value=s.trace.textures[0];pu.tOcc.value=s.trace.textures[1];
  return scratch=s;
 }
 /** (Their depth textures go with them: three destroys a depth texture with the target that owns it.) */
 function freeScratch(force=false){
  if(!scratch||(KEEP_SCRATCH&&!force))return;
  for(const t of Object.values(scratch))t.dispose();scratch=undefined;
  for(const m of [heightMat,traceMat,packMat])for(const k in m.uniforms)if((m.uniforms[k].value as THREE.Texture|null)?.isTexture)m.uniforms[k].value=null;
 }
 const pass=(renderer:THREE.WebGLRenderer,m:THREE.Material,t:THREE.WebGLRenderTarget)=>{quad.material=m;renderer.setRenderTarget(t);renderer.render(passScene,passCam);};
 const inv=new THREE.Matrix4(),tmp=new THREE.Vector3();
 let baked=0,lastMs=0,lastRenderer:THREE.WebGLRenderer|undefined,dirty=false,disposed=false,scheduled=false,shown=true;
 let stage:'idle'|'captured'='idle',compiled:'no'|'pending'|'yes'='no',layer=0;
 /** The overhead camera, straight down over the rectangle's middle in the coast's frame. */
 function place(root:THREE.Object3D){
  root.updateMatrixWorld(true);
  const cx=(region.x[0]+region.x[1])/2,cz=(region.z[0]+region.z[1])/2;
  cam.position.set(cx,MAX_TOP+100,cz).applyMatrix4(root.matrixWorld);
  cam.up.set(0,0,-1).transformDirection(root.matrixWorld);
  cam.lookAt(tmp.set(cx,0,cz).applyMatrix4(root.matrixWorld));cam.updateMatrixWorld();cam.updateProjectionMatrix();
 }
 /** (Dev) per-step times of the last bake (ms); with sync on, each step waits for its target (a 1-pixel read). */
 const timing={sync:false,steps:{} as Record<string,number>};
 const px=new Uint16Array(4);
 const step=(renderer:THREE.WebGLRenderer,name:string,t:THREE.WebGLRenderTarget,run:()=>void)=>{const a=performance.now();run();if(timing.sync)renderer.readRenderTargetPixels(t,0,0,1,1,px);timing.steps[name]=+(performance.now()-a).toFixed(1);};

 /** Draws the coast from overhead with only it (and the lights) shown. */
 function overhead(renderer:THREE.WebGLRenderer,scene:THREE.Object3D,root:THREE.Object3D,target:THREE.WebGLRenderTarget,solidOnly:boolean){
  const toggled:[THREE.Object3D,boolean][]=[];
  const set=(o:THREE.Object3D,v:boolean)=>{if(o.visible!==v){toggled.push([o,o.visible]);o.visible=v;}};
  // (Lights and the groups holding them stay: everything else outside the coast is hidden.)
  const keep=new Set<THREE.Object3D>();scene.traverse(o=>{if((o as THREE.Light).isLight)for(let a:THREE.Object3D|null=o;a&&!keep.has(a);a=a.parent)keep.add(a);});
  const hideBranch=(o:THREE.Object3D)=>{if((o as THREE.Light).isLight)return;if(!keep.has(o)){set(o,false);return;}for(const c of o.children)hideBranch(c);};
  for(let n:THREE.Object3D=root;n.parent;n=n.parent)for(const s of n.parent.children)if(s!==n)hideBranch(s);
  // As the shadow bake: the plants' full 3D sets in, their camera-near copies and cards and the water out.
  root.traverse(o=>{const m=o as THREE.Mesh;if(!m.isMesh)return;
   if(m.userData.shadowOnly)set(m,true);
   if(!m.visible)return;
   if(m.userData.noCoastShadow||(solidOnly&&isFoliage(m.material)))set(m,false);});
  renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.clear(true,true,false);
  renderer.render(scene,cam);
  for(let i=toggled.length-1;i>=0;i--)toggled[i][0].visible=toggled[i][1];
 }

 return {
  get baked(){return baked;},get ms(){return lastMs;},size:{W,H,L,CW,CH},timing,
  /** Keep the probes on the coast as it is placed (each frame), and shown or not as the Graphics setting says. (Only
   * a change of the setting writes the switch: the dev tools' own on/off stays as they left it.) */
  follow(root:THREE.Object3D,u:CoastGiUniforms){u.coastGiM.value.copy(inv.copy(root.matrixWorld).invert());
   if(shown!==giSetting){shown=giSetting;u.coastGiInfo.value.w=shown&&baked?1:0;}},
  /** Ask for a new bake (the sun shadows were baked again). */
  request(){dirty=true;},
  get busy(){return dirty||stage!=='idle';},
  /**
   * From the coast's frame hook (inside a render): the bake's next step, at the start of the next frame, outside
   * any render. (Inside one it could land in a pass that hides the scenery or swaps its materials: the soft
   * particles' depth pass.)
   */
  schedule(renderer:THREE.WebGLRenderer,root:THREE.Object3D,u:CoastGiUniforms,haze:{hazeDensity:{value:number}}){
   if(!giSetting||scheduled||disposed||(stage==='idle'&&!dirty))return;
   scheduled=true;
   requestAnimationFrame(()=>{scheduled=false;if(disposed)return;let s:THREE.Object3D=root;while(s.parent)s=s.parent;if((s as THREE.Scene).isScene)this.tick(renderer,s as THREE.Scene,root,u,haze);});
  },
  /**
   * One step of the bake per call, between frames: first three compiles the coast's materials for drawing into a
   * target (another program variant: no tone mapping, linear) in the background, so the overhead views don't
   * stall a frame on 30-odd shader compiles; then one frame draws the overhead views, and each of the next three traces a layer of probes.
   */
  tick(renderer:THREE.WebGLRenderer,scene:THREE.Scene,root:THREE.Object3D,u:CoastGiUniforms,haze:{hazeDensity:{value:number}}){
   lastRenderer=renderer;
   if(!giSetting||(stage==='idle'&&!dirty))return false;
   if(compiled!=='yes'){
    if(compiled==='no'){compiled='pending';
     const t=renderer.getRenderTarget(),fog=scene.fog;place(root);
     renderer.setRenderTarget(scratchTargets().full);scene.fog=null;
     try{renderer.compileAsync(root,cam,scene).then(()=>{compiled='yes';},()=>{compiled='yes';});}
     finally{renderer.setRenderTarget(t);scene.fog=fog;}}
    return false;
   }
   const t0=performance.now();
   const prev={target:renderer.getRenderTarget(),clear:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate,
    background:scene.background,fog:scene.fog,haze:haze.hazeDensity.value,gi:u.coastGiInfo.value.w};
   const {full,opq,heights,trace}=scratchTargets();
   try{
    if(stage==='idle'){
     dirty=false;place(root);timing.steps={};
     renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;scene.background=null;scene.fog=null;haze.hazeDensity.value=0;u.coastGiInfo.value.w=0;
     const progs0=renderer.info.programs?.length??0;
     step(renderer,'overhead',full,()=>overhead(renderer,scene,root,full,false));
     step(renderer,'overheadSolid',opq,()=>overhead(renderer,scene,root,opq,true));
     timing.steps.newPrograms=(renderer.info.programs?.length??0)-progs0;
     capVP.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(root.matrixWorld);invCapVP.copy(capVP).invert();
     heightMat.uniforms.reversed.value=cam.reversedDepth?1:0;
     step(renderer,'heights',heights,()=>pass(renderer,heightMat,heights));
     stage='captured';timing.steps.captureMs=+(performance.now()-t0).toFixed(1);
     return false;
    }
    renderer.autoClear=false;
    // One layer of probes a frame (its rows of the target), then the atlas.
    trace.viewport.set(0,layer*H,W,H);trace.scissor.copy(trace.viewport);trace.scissorTest=true;
    step(renderer,'trace'+layer,trace,()=>pass(renderer,traceMat,trace));
    trace.scissorTest=false;trace.viewport.set(0,0,W,H*L);
    timing.steps['trace'+layer+'Ms']=+(performance.now()-t0).toFixed(1);
    if(++layer<L)return false;
    layer=0;step(renderer,'pack',atlas,()=>pass(renderer,packMat,atlas));
    stage='idle';freeScratch();
   }finally{
    renderer.setRenderTarget(prev.target);renderer.setClearColor(prev.clear,prev.alpha);renderer.autoClear=prev.auto;renderer.shadowMap.autoUpdate=prev.shadow;
    scene.background=prev.background;scene.fog=prev.fog;haze.hazeDensity.value=prev.haze;u.coastGiInfo.value.w=prev.gi;
   }
   u.coastGi.value=atlas.texture;u.coastGiRect.value.set(region.x[0],region.z[0],1/w,1/d);u.coastGiSize.value.set(W,H,L,0);
   u.coastGiInfo.value.w=1;baked++;lastMs=Object.entries(timing.steps).filter(([k])=>k.endsWith('Ms')).reduce((a,[,v])=>a+v,0);
   this.follow(root,u);
   return true;
  },
  /** (Dev) the overhead views and probes as textures, for a look (the bake's own only with `?giScratch=1`, or mid-bake). */
  get debugTargets(){return {...scratch,atlas} as Partial<Scratch>&{atlas:THREE.WebGLRenderTarget};},capVP,get renderer(){return lastRenderer;},
  /** (Dev) whether the bake's own targets are held now. */
  get scratchHeld(){return !!scratch;},
  dispose(){disposed=true;freeScratch(true);atlas.dispose();heightMat.dispose();traceMat.dispose();packMat.dispose();quad.geometry.dispose();},
 };
}
export type CoastGi=ReturnType<typeof createCoastGi>;
