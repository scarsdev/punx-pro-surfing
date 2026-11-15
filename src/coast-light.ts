import * as THREE from 'three';
import {LEAN,leanMemory} from './lean-memory';
import {CLOUD_SHADOW_UNIFORMS,cloudShadowGLSL} from './cloud-shadow';
import {COAST_GI_APPLY,COAST_GI_PARS,coastGiUniforms} from './coast-gi';

/**
 * Light for the real coasts, after Kelingking (MIT, Samnang Aing: src/veg/foliage-glsl.js and
 * plant-material.js, vendored in src/vendor/kelingking-veg):
 *  - baked sun shadows: the coast's houses, trees and ground drawn from the sun into two depth
 *    cascades (the beach in front of the break, and the whole bay), baked again when the sun moves;
 *  - a light balance for every coast material: the sky panorama and the hemisphere light together
 *    outshone the sun, so nothing had shade; less of that flat fill, and a warm ground bounce in
 *    place of the hemisphere's teal one (which tinted every leaf's underside);
 *  - foliage: light through the crown (the sun's path out of the crown's ellipsoid), light through
 *    the leaf from behind (yellower), less sky inside the crown, and the soft sheen of many waxy
 *    leaves that greys a canopy seen from afar.
 * Every coast material picks this up through addHaze (real-coast.ts).
 */
/** Crown and density in the plant's own (unit-height) space: light through the crown is the same at any size. */
export interface FoliageLook {crownC:THREE.Vector3;crownR:THREE.Vector3;density:number;trans:number;gloss:number;
 /** The geometry carries Kelingking's aLeaf attribute: its y is how deep in the crown (1 outside). */
 shadeAttr?:boolean;
 /** Drawn as impostor cards: the impostor shader works out self-shadow and shade per pixel. */
 impostor?:boolean}

export function coastLightUniforms(){
 return {
  coastShadow0:{value:null as THREE.Texture|null},coastShadow1:{value:null as THREE.Texture|null},
  coastShadowM0:{value:new THREE.Matrix4()},coastShadowM1:{value:new THREE.Matrix4()},
  /** metres per texel (near, far), depth range of the bake (m), baked (1) */
  coastShadowInfo:{value:new THREE.Vector4(1,1,1,0)},
  coastShadowTexel:{value:new THREE.Vector2(1,1)},
  coastSunDir:{value:new THREE.Vector3(0,1,0)},
  coastGround:{value:new THREE.Color(.33,.29,.2)},
  coastAmbient:{value:.62},
  coastSkyIrr:{value:new THREE.Color(.55,.68,.85)},
  /** (dev) 1 turns off: x the crown's shade, y the sky occlusion, z the cast shadows, w the light balance */
  coastDebug:{value:new THREE.Vector4()},
  /** The clouds' shadows (cloud-shadow.ts): shared objects, one bake for every coast. */
  ...CLOUD_SHADOW_UNIFORMS,
  /** Sky occlusion and bounce from the probes (coast-gi.ts), where a coast has them. */
  ...coastGiUniforms(),
 };
}
export type CoastLightUniforms=ReturnType<typeof coastLightUniforms>;

const VERT_PARS=`
uniform mat4 coastShadowM0,coastShadowM1;uniform vec4 coastShadowInfo;uniform vec3 coastSunDir;
varying vec3 vCoastS0,vCoastS1,vCoastW;
#ifdef COAST_FOLIAGE
uniform vec3 folCrownC,folCrownR;uniform vec4 folLook;
varying float vFolSelf,vFolAO;
#endif
`;
const VERT=`
 {
  vec4 cw=vec4(transformed,1.);
  vec3 cn=objectNormal;
  #ifdef USE_INSTANCING
  cw=instanceMatrix*cw;cn=mat3(instanceMatrix)*cn;
  #endif
  cw=modelMatrix*cw;cn=normalize(mat3(modelMatrix)*cn);
  vCoastW=cw.xyz;
  #ifdef COAST_FOLIAGE
  float coff=0.; // two-sided leaves: no normal offset (the bias does it)
  #else
  float coff=1.5;
  #endif
  vec4 s0=coastShadowM0*vec4(cw.xyz+cn*coastShadowInfo.x*coff,1.),s1=coastShadowM1*vec4(cw.xyz+cn*coastShadowInfo.y*coff,1.);
  vCoastS0=s0.xyz/s0.w;vCoastS1=s1.xyz/s1.w;
 }
 #if defined(COAST_FOLIAGE)&&!defined(COAST_IMPOSTOR)
 {
  // Light through the crown: how far the sun's ray from this point travels inside the crown's
  // ellipsoid (Kelingking plant-material.js), in the plant's own units (its leaf density scales
  // with it, so a big tree is no darker inside than a small one).
  mat3 im=mat3(1.);
  #ifdef USE_INSTANCING
  im=mat3(instanceMatrix);
  #endif
  vec3 sc=max(vec3(length(im[0]),length(im[1]),length(im[2])),vec3(1e-4));
  mat3 R=mat3(im[0]/sc.x,im[1]/sc.y,im[2]/sc.z);
  vec3 Lm=normalize(transpose(mat3(modelMatrix))*coastSunDir);
  vec3 dl=normalize((transpose(R)*Lm)/sc);
  vec3 q=(transformed-folCrownC)/folCrownR,dd=dl/folCrownR;
  float a=dot(dd,dd),b=dot(q,dd),c=dot(q,q)-1.,disc=b*b-a*c;
  float t=disc>0.?max((-b+sqrt(disc))/a,0.):0.;
  vFolSelf=exp(-folLook.x*t);
  #ifdef FOL_SHADE_ATTR
  vFolAO=mix(.25,1.,aLeaf.y);
  #else
  // Sky seen from the leaf: the outer leaves see most, the lower inside of a crown least.
  vFolAO=mix(.3,1.,smoothstep(.15,1.,length(q)))*mix(.7,1.,clamp(q.y*.5+.5,0.,1.));
  #endif
 }
 #endif
`;
const FRAG_PARS=`${cloudShadowGLSL}${COAST_GI_PARS}
uniform sampler2D coastShadow0,coastShadow1;uniform vec4 coastShadowInfo;uniform vec2 coastShadowTexel;
uniform vec3 coastGround,coastSkyIrr;uniform float coastAmbient;uniform vec4 coastDebug;
varying vec3 vCoastS0,vCoastS1,vCoastW;
#ifdef COAST_FOLIAGE
uniform vec4 folLook; // crown density, light through the leaf, gloss
#ifndef COAST_IMPOSTOR
varying float vFolSelf,vFolAO;
#define FOL_SELF vFolSelf
#define FOL_AO vFolAO
#endif
#endif
float coastSunExtra=1.; // a material's own shading of the sun (a house's eaves)
// A 3x3 box of depth tests evaluated at the sub-texel position (bilinear weights on 4x4 taps):
// soft, dappled edges instead of the texel squares a plain kernel shows at grazing angles.
float coastShadowTap(sampler2D m,vec3 c,float t,float bias){
#ifdef USE_REVERSED_DEPTH_BUFFER
 // (Reversed depth, depth-distance.ts: nearer the sun is larger, and past the bake's far plane is 0.)
 if(c.x<=0.||c.y<=0.||c.x>=1.||c.y>=1.||c.z<=0.)return -1.;
#else
 if(c.x<=0.||c.y<=0.||c.x>=1.||c.y>=1.||c.z>=1.)return -1.;
#endif
 vec2 uv=c.xy/t-.5,f=fract(uv),base=(floor(uv)+.5)*t;
 float s=0.;
 for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){
  float wx=i==-1?1.-f.x:i==2?f.x:1.,wy=j==-1?1.-f.y:j==2?f.y:1.;
#ifdef USE_REVERSED_DEPTH_BUFFER
  s+=step(texture2D(m,base+vec2(i,j)*t).r,c.z+bias)*wx*wy;
#else
  s+=step(c.z-bias,texture2D(m,base+vec2(i,j)*t).r)*wx*wy;
#endif
 }
 return s/9.;
}
float coastSun(){
 if(coastShadowInfo.w<.5)return 1.;
 #ifdef COAST_FOLIAGE
 // A crown's depth: the crown model does a plant's own shade (Kelingking), the map only other things'.
 vec2 b=vec2(7.,9.);
 #else
 vec2 b=vec2(.12,1.2);
 #endif
 float s=coastShadowTap(coastShadow0,vCoastS0,coastShadowTexel.x,b.x/coastShadowInfo.z);
 if(s<0.)s=coastShadowTap(coastShadow1,vCoastS1,coastShadowTexel.y,b.y/coastShadowInfo.z);
 return mix(s<0.?1.:s,1.,coastDebug.z);
}
`;
const DIRECT=`
  directLight.color*=coastSunVis;
  #ifdef COAST_FOLIAGE
  { // light through the leaf from behind, yellower (chlorophyll passes green and some red)
   float back=max(-dot(geometryNormal,directLight.direction),0.)+pow(max(dot(-geometryViewDir,directLight.direction),0.),5.)*.6;
   reflectedLight.directDiffuse+=directLight.color*back*folLook.y*vec3(1.,1.08,.5)*BRDF_Lambert(material.diffuseColor);
  }
  #endif
`;
const HEMI=`{ HemisphereLight hl=hemisphereLights[ i ];
   // The ground under the coast is sand, scrub and trees: a warm bounce, never the sea's teal.
   hl.groundColor=coastGround*dot(hl.skyColor,vec3(.2126,.7152,.0722));
   irradiance+=mix(coastAmbient,1.,coastDebug.w)*getHemisphereLightIrradiance( hl, geometryNormal ); }`;
const LIGHTS_BEGIN=()=>{
 const src=THREE.ShaderChunk.lights_fragment_begin;
 const out=src.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );'+DIRECT)
  .replace('getSunLightInfo( sunLight, directLight );','getSunLightInfo( sunLight, directLight );'+DIRECT)
  .replace('irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );',HEMI);
 // The clouds' shadow here; the key light already carries the one at the rider (cloud-shadow.ts), so that is undone.
 return `float coastSunVis=coastSun()*coastSunExtra*cloudShadowAt(vCoastW)/max(cloudShadowKey,.05);
 #ifdef COAST_FOLIAGE
 coastSunVis*=mix(FOL_SELF,1.,coastDebug.x);
 #endif
 `+out;
};
const LIGHTS_END=`#include <lights_fragment_end>
 #ifdef COAST_FOLIAGE
 float folAO=mix(FOL_AO,1.,coastDebug.y);
 reflectedLight.indirectDiffuse*=folAO;reflectedLight.indirectSpecular*=folAO*folAO;
 { // many waxy leaves to a pixel: their mirrors add up to a soft sheen of the whole sky (Kelingking foliage-glsl.js)
  float spread=smoothstep(.03,.25,length(fwidth(vCoastW)));
  reflectedLight.indirectSpecular+=.09*mix(.5,1.,folLook.z)*coastSkyIrr*RECIPROCAL_PI*FOL_AO*spread;
 }
 #endif
 ${COAST_GI_APPLY}`;

/** Patch a standard material's shader for the coast's light (called from addHaze's onBeforeCompile). */
export function applyCoastLight(shader:THREE.WebGLProgramParametersWithUniforms,u:CoastLightUniforms,foliage?:FoliageLook){
 Object.assign(shader.uniforms,u);
 let defs='';
 if(foliage){
  defs='#define COAST_FOLIAGE\n'+(foliage.shadeAttr?'#define FOL_SHADE_ATTR\n':'')+(foliage.impostor?'#define COAST_IMPOSTOR\n':'');
  Object.assign(shader.uniforms,{folCrownC:{value:foliage.crownC},folCrownR:{value:foliage.crownR},folLook:{value:new THREE.Vector4(foliage.density,foliage.trans,foliage.gloss,0)}});
 }
 shader.vertexShader=defs+VERT_PARS+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+VERT);
 shader.fragmentShader=defs+FRAG_PARS+shader.fragmentShader.replace('#include <lights_fragment_begin>',LIGHTS_BEGIN()).replace('#include <lights_fragment_end>',LIGHTS_END);
}

/** A foliage description from a geometry's bounds (cards, ez-tree, palms), in its own units. */
export function foliageFromBounds(g:THREE.BufferGeometry,{density=2.5,trans=.3,gloss=.5,crownBottom=.35}={}):FoliageLook{
 g.computeBoundingBox();const b=g.boundingBox!,lo=Math.max(b.min.y,b.min.y+(b.max.y-b.min.y)*crownBottom);
 const c=new THREE.Vector3((b.min.x+b.max.x)/2,(lo+b.max.y)/2,(b.min.z+b.max.z)/2),r=new THREE.Vector3(Math.max(.05,(b.max.x-b.min.x)/2),Math.max(.05,(b.max.y-lo)/2),Math.max(.05,(b.max.z-b.min.z)/2));
 return {crownC:c,crownR:r,density,trans,gloss};
}

/**
 * Bakes the coast's sun shadows: every mesh under the root (except those marked
 * userData.noCoastShadow: the water layers) drawn from the sun into two depth textures.
 * Alpha-cut leaves keep their cut-outs (their map and alphaTest, or a material's own
 * userData.coastDepth for leaves cut by their own rules).
 */
export function createCoastShadowBaker(cascades=[{size:3072,extent:700},{size:2048,extent:4600}].map(c=>({...c,size:Math.round(c.size*(leanMemory.on?LEAN.shadowScale:1))}))){ // (smaller when lean, lean-memory.ts)
 const targets:(THREE.WebGLRenderTarget|undefined)[]=[];
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,1,8000);
 const plain=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});
 const cache=new Map<THREE.Material,THREE.Material>();
 const depthFor=(m:THREE.Material):THREE.Material=>{
  const own=m.userData.coastDepth as THREE.Material|undefined;if(own)return own;
  const s=m as THREE.MeshStandardMaterial;
  if(s.alphaTest>0&&s.map){let d=cache.get(m);if(!d){d=new THREE.MeshDepthMaterial({side:THREE.DoubleSide,map:s.map,alphaTest:s.alphaTest});cache.set(m,d);}return d;}
  return plain;
 };
 const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 // (Reversed depth is 0..1 already, EXT_clip_control: only x and y move to texture space.)
 const reversedBias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1);
 return {
  bake(renderer:THREE.WebGLRenderer,root:THREE.Object3D,u:CoastLightUniforms,sun:THREE.Vector3,center:THREE.Vector3){
   const swaps:[THREE.Mesh,THREE.Material|THREE.Material[]][]=[],hidden:THREE.Object3D[]=[];
   // (shadowOnly: drawn only here, the full 3D form of plants drawn as a level of detail.)
   const shown:THREE.Object3D[]=[];
   root.traverse(o=>{const m=o as THREE.Mesh;if(!m.isMesh)return;
    if(m.userData.shadowOnly&&!m.visible){m.visible=true;shown.push(m);}
    if(!m.visible)return;
    if(m.userData.noCoastShadow){m.visible=false;hidden.push(m);return;}
    swaps.push([m,m.material]);m.material=Array.isArray(m.material)?m.material.map(depthFor):depthFor(m.material);});
   const prev={target:renderer.getRenderTarget(),clear:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate};
   u.coastShadowInfo.value.w=0;u.coastShadow0.value=null;u.coastShadow1.value=null;
   renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;
   cascades.forEach((c,k)=>{
    let t=targets[k];
    if(!t){t=new THREE.WebGLRenderTarget(c.size,c.size,{depthBuffer:true,depthTexture:new THREE.DepthTexture(c.size,c.size,THREE.FloatType)});targets[k]=t;}
    const h=c.extent/2;cam.left=-h;cam.right=h;cam.top=h;cam.bottom=-h;cam.near=1;cam.far=8000;
    cam.position.copy(center).addScaledVector(sun,4000);cam.up.set(0,1,0);if(Math.abs(sun.y)>.995)cam.up.set(0,0,1);
    cam.lookAt(center);cam.updateMatrixWorld();cam.updateProjectionMatrix();
    renderer.setRenderTarget(t);renderer.setClearColor(0xffffff,1);renderer.clear(true,true,false);
    renderer.render(root,cam);
    (k?u.coastShadowM1:u.coastShadowM0).value.copy(cam.reversedDepth?reversedBias:bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
   });
   for(const [m,mat] of swaps)m.material=mat;for(const o of hidden)o.visible=true;for(const o of shown)o.visible=false;
   renderer.setRenderTarget(prev.target);renderer.setClearColor(prev.clear,prev.alpha);renderer.autoClear=prev.auto;renderer.shadowMap.autoUpdate=prev.shadow;
   u.coastShadow0.value=targets[0]!.depthTexture;u.coastShadow1.value=targets[1]!.depthTexture;
   u.coastShadowTexel.value.set(1/cascades[0].size,1/cascades[1].size);
   u.coastShadowInfo.value.set(cascades[0].extent/cascades[0].size,cascades[1].extent/cascades[1].size,cam.far-cam.near,1);
  },
  dispose(){targets.forEach(t=>t?.dispose());plain.dispose();cache.forEach(m=>m.dispose());},
 };
}

/** The sun the scene is lit by: the brightest visible directional (or sun) light, as a world direction toward it. */
export function findSun(scene:THREE.Object3D){
 let best:THREE.Light|undefined,hemi:THREE.HemisphereLight|undefined;
 scene.traverse(o=>{const l=o as THREE.Light&{isDirectionalLight?:boolean;isSunLight?:boolean;target?:THREE.Object3D};
  if((l.isDirectionalLight||l.isSunLight)&&l.visible&&l.intensity>0&&(!best||l.intensity>best.intensity))best=l;
  if((o as THREE.HemisphereLight).isHemisphereLight&&o.visible)hemi=o as THREE.HemisphereLight;});
 return {light:best,hemi};
}
