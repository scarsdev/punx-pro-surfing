import * as T from 'three';
import {WAVE_GLSL,spectrumUniforms,type Spectrum} from './waves';

/**
 * Real caustics from the ripple field: a dense grid of sun rays is refracted
 * through the surface and splatted onto a floor plane; each triangle's
 * brightness is (area on the surface) / (area on the floor), so light gathers
 * into the bright wandering net seen on every pool floor. The texture tiles
 * across `spectrum.tile` metres and is indexed by where light entered the
 * water; `causticFloorUv` shifts it for the sun angle and depth.
 */
export type Caustics={
 texture:T.Texture;
 /** World size (m) the texture spans, and its world-space corner (0,0 when tiled). */
 tile:number;origin:T.Vector2;depth:number;
 /** Window mode: the texture covers only `tile` metres from `origin` (no wrap). */
 windowed:boolean;
 /** Refracted sun direction under the water (pointing down). */
 sunRefracted:T.Vector3;
 render(renderer:T.WebGLRenderer):void;
 /** Window mode: move the window's corner (e.g. to ride with a gliding camera). */
 moveWindow(x:number,z:number):void;
};

export function createCaustics(spectrum:Spectrum,time:{value:number},opts:{depth:number;sunDir:T.Vector3;size?:number;grid?:number;ior?:number;dispersion?:number;maxGain?:number;
 /** Instead of tiling the ripple tile, cover only this world window (corner x,z and size, m):
  * for continuous (unsnapped) spectra, and for finer filaments over just what the camera sees. */
 window?:{x:number;z:number;size:number;margin?:number}}):Caustics{
 const size=opts.size??1024,grid=opts.grid??400,ior=opts.ior??1.333,disp=opts.dispersion??.012,win=opts.window;
 const wrap=win?T.ClampToEdgeWrapping:T.RepeatWrapping;
 const outOrigin=new T.Vector2(win?.x??0,win?.z??0),outSize=win?.size??spectrum.tile,margin=win?(win.margin??.6):0;
 const rt=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType,depthBuffer:false,wrapS:wrap,wrapT:wrap,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true});
 const geometry=new T.PlaneGeometry(1,1,grid,grid).translate(.5,.5,0);
 const sunIn=opts.sunDir.clone().normalize().negate();
 const sunRefracted=refract(sunIn,new T.Vector3(0,1,0),1/ior);
 const material=new T.ShaderMaterial({
  uniforms:{...spectrumUniforms(spectrum,time),uMeshOrigin:{value:outOrigin.clone().subScalar(margin)},uMeshSpan:{value:outSize+2*margin},uOutOrigin:{value:outOrigin},uOutSize:{value:outSize},uDepth:{value:opts.depth},uIor:{value:ior},uSunIn:{value:sunIn},uOffset:{value:new T.Vector2()},uChannel:{value:new T.Vector3(1,1,1)},uMaxGain:{value:opts.maxGain??24}},
  vertexShader:/* glsl */`
   ${WAVE_GLSL}
   uniform float uMeshSpan,uOutSize,uDepth,uIor;uniform vec3 uSunIn;uniform vec2 uOffset,uMeshOrigin,uOutOrigin;
   varying vec2 vOld;varying vec2 vNew;
   void main(){
    vec2 p=uMeshOrigin+position.xy*uMeshSpan;
    vec3 hg=waveHG(p,1e-5);
    vec3 n=normalize(vec3(-hg.y,1.,-hg.z));
    vec3 r=refract(uSunIn,n,1./uIor);
    vec3 r0=refract(uSunIn,vec3(0.,1.,0.),1./uIor);
    vec2 hit=p+r.xz*((uDepth+hg.x)/max(-r.y,.05))-r0.xz*(uDepth/max(-r0.y,.05));
    vOld=p;vNew=hit;
    gl_Position=vec4(((hit-uOutOrigin)/uOutSize+uOffset)*2.-1.,0.,1.);
   }`,
  fragmentShader:/* glsl */`
   uniform vec3 uChannel;uniform float uMaxGain;
   varying vec2 vOld;varying vec2 vNew;
   void main(){
    vec2 ox=dFdx(vOld),oy=dFdy(vOld),nx=dFdx(vNew),ny=dFdy(vNew);
    float gain=abs(ox.x*oy.y-ox.y*oy.x)/max(abs(nx.x*ny.y-nx.y*ny.x),1e-12);
    gl_FragColor=vec4(uChannel*min(gain,uMaxGain),1.);
   }`,
  blending:T.AdditiveBlending,depthTest:false,depthWrite:false,transparent:true,side:T.DoubleSide,
 });
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;
 const scene=new T.Scene();scene.add(mesh);const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const channels:[T.Vector3,number][]=disp>0?[[new T.Vector3(1,0,0),ior-disp],[new T.Vector3(0,1,0),ior],[new T.Vector3(0,0,1),ior+disp]]:[[new T.Vector3(1,1,1),ior]];
 const offsets=win?[[0,0]]:[-1,0,1].flatMap(x=>[-1,0,1].map(y=>[x,y]));
 return {texture:rt.texture,tile:outSize,origin:outOrigin,depth:opts.depth,windowed:!!win,sunRefracted,
  moveWindow(x,z){outOrigin.set(x,z);material.uniforms.uMeshOrigin.value.set(x-margin,z-margin);},
  render(renderer){
   const prevAuto=renderer.autoClear,prevTarget=renderer.getRenderTarget();
   renderer.setRenderTarget(rt);renderer.setClearColor(0x000000,0);renderer.clear();renderer.autoClear=false;
   for(const [channel,eta] of channels){
    material.uniforms.uChannel.value.copy(channel);material.uniforms.uIor.value=eta;
    for(const [x,y] of offsets){material.uniforms.uOffset.value.set(x,y);renderer.render(scene,camera);}
   }
   renderer.autoClear=prevAuto;renderer.setRenderTarget(prevTarget);
  }};
}

function refract(i:T.Vector3,n:T.Vector3,eta:number){
 const c=-n.dot(i),k=1-eta*eta*(1-c*c);
 return i.clone().multiplyScalar(eta).add(n.clone().multiplyScalar(eta*c-Math.sqrt(Math.max(0,k)))).normalize();
}

/** Uniforms + GLSL so a lit material shows the caustic net below the water
 * line, and (optionally) the shimmer of light bounced off the water onto
 * surfaces just above it. */
export function causticUniforms(c:Caustics,waterY:number,o:{absorb?:T.Vector3;reflect?:number;blur?:number}={}){
 return {uCaustics:{value:c.texture},uCausticTile:{value:c.tile},uCausticOrigin:{value:c.origin},uCausticWindowed:{value:c.windowed?1:0},uCausticDepth:{value:c.depth},uSunRefr:{value:c.sunRefracted},uWaterY:{value:waterY},
  uWaterAbsorb:{value:o.absorb??new T.Vector3(.45,.09,.06)},uCausticReflect:{value:o.reflect??0},uCausticBlur:{value:o.blur??1.4}};
}
export const CAUSTIC_PARS=/* glsl */`
uniform sampler2D uCaustics;uniform float uCausticTile,uCausticDepth,uWaterY,uCausticReflect,uCausticBlur;uniform vec3 uSunRefr,uWaterAbsorb;uniform vec2 uCausticOrigin;uniform float uCausticWindowed;
varying vec3 vMLWorld;
vec3 causticAt(vec3 wp){
 float below=uWaterY-wp.y;
 vec2 uv=(wp.xz-uSunRefr.xz*(below/max(-uSunRefr.y,.2))-uCausticOrigin)/uCausticTile;
 float lod=log2(1.+abs(below-uCausticDepth)*uCausticBlur*6.);
 vec3 c=textureLod(uCaustics,uv,lod).rgb;
 // A window fades to plain light outside what it covers (instead of smearing its edge).
 if(uCausticWindowed>.5){vec2 e=smoothstep(vec2(0.),vec2(.04),uv)*smoothstep(vec2(1.),vec2(.96),uv);c=mix(vec3(1.),c,e.x*e.y);}
 return c;
}
`;
/** Multiplies the sun's direct light: caustic net + attenuation below the
 * surface, bounced shimmer above it. */
export const CAUSTIC_APPLY=/* glsl */`
{
 float below=uWaterY-vMLWorld.y;
 if(below>0.){
  vec3 cz=causticAt(vMLWorld);
  float wet=smoothstep(0.,.06,below);
  reflectedLight.directDiffuse*=mix(vec3(1.),cz,wet)*exp(-uWaterAbsorb*below/max(-uSunRefr.y,.25));
  reflectedLight.indirectDiffuse*=mix(vec3(1.),exp(-uWaterAbsorb*below*.6),wet);
 }else if(uCausticReflect>0.){
  float up=-below;
  vec2 q=vec2(vMLWorld.x+vMLWorld.z,up*1.7)/uCausticTile;
  vec3 cz=textureLod(uCaustics,q+vec2(.37,.11),1.5).rgb;
  reflectedLight.directDiffuse+=diffuseColor.rgb*cz*cz*uCausticReflect*exp(-up*1.3)*.25;
 }
}
`;

/** Wraps a MeshStandardMaterial so it receives caustics. */
export function withCaustics<M extends T.MeshStandardMaterial>(material:M,uniforms:ReturnType<typeof causticUniforms>):M{
 const prior=material.onBeforeCompile;
 material.onBeforeCompile=(shader,renderer)=>{
  prior?.call(material,shader,renderer);
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMLWorld;')
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n{vec4 mlw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmlw=instanceMatrix*mlw;\n#endif\nvMLWorld=(modelMatrix*mlw).xyz;}');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+CAUSTIC_PARS)
   .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+CAUSTIC_APPLY);
 };
 const key='ml-caustic|'+(prior?prior.toString():'');
 material.customProgramCacheKey=()=>key;
 return material;
}
