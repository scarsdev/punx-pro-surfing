import * as T from 'three';
import {WAVE_GLSL,spectrumUniforms,type Spectrum} from './waves';

/**
 * Clear pool / lagoon water for the menu loops: planar mirror reflection,
 * refraction of the floor (depth-aware tint), Fresnel, and an HDR sun glint
 * that the post chain turns into star sparkles.
 */
export type WaterLook={
 /** Per-metre absorption (r,g,b): high red absorption gives turquoise. */
 absorb:T.Vector3;
 /** Colour the water scatters toward with depth. */
 scatter:T.Color;
 refraction?:number;mirrorDistort?:number;
 glint?:number;glintPower?:number;sheen?:number;sheenPower?:number;
 /** Glints spread with distance (rougher sea far away). */
 glintSpread?:number;
 /** Extra slope multiplier for shading only. */
 slopeScale?:number;
 /** Tints the mirrored image (e.g. warm a sunset path). */
 reflectTint?:T.Color;
 /** Adds a little Fresnel even when looking straight down. */
 fresnelFloor?:number;
 /** Reflect this cube map (e.g. skyCube()) along the true reflected ray instead of the
  * distorted planar mirror: right for open water with nothing above it, where steep
  * facets must catch the bright horizon. envMix blends mirror (0) → cube (1). */
 env?:T.Texture;envMix?:number;
 /** Scales Fresnel above F0 (stylised clarity: <1 lets the floor show at grazing angles). */
 reflectivity?:number;
 /** Sparse twinkles: tiny facets tilted at random, so a few catch the sun
  * anywhere on the surface. size = facet size (m), tilt = max facet tilt,
  * amount = share of facets that can flash. */
 glitter?:{size:number;tilt:number;amount:number;intensity:number;power?:number};
 /** Wrap glitter cells to the ripple tile so a camera gliding whole tiles loops cleanly. */
 glitterWrap?:boolean;
};

export class PlanarMirror{
 readonly target:T.WebGLRenderTarget;
 readonly matrix=new T.Matrix4();
 readonly camera=new T.PerspectiveCamera();
 constructor(width:number,height:number,public y:number){
  this.target=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,samples:4});
 }
 render(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
  const normal=new T.Vector3(0,1,0),plane=new T.Vector3(0,this.y,0);
  const camPos=new T.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const rot=new T.Matrix4().extractRotation(camera.matrixWorld);
  const view=plane.clone().sub(camPos);
  view.reflect(normal).negate().add(plane);
  const look=new T.Vector3(0,0,-1).applyMatrix4(rot).add(camPos);
  const target=plane.clone().sub(look).reflect(normal).negate().add(plane);
  const v=this.camera;
  v.position.copy(view);v.up.set(0,1,0).applyMatrix4(rot).reflect(normal);v.lookAt(target);
  v.near=camera.near;v.far=camera.far;v.updateMatrixWorld();v.projectionMatrix.copy(camera.projectionMatrix);v.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  this.matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
  // Oblique near plane = the water plane, so nothing below the surface reflects.
  const p=new T.Plane().setFromNormalAndCoplanarPoint(normal,plane).applyMatrix4(v.matrixWorldInverse);
  const clip=new T.Vector4(p.normal.x,p.normal.y,p.normal.z,p.constant),e=v.projectionMatrix.elements;
  const q=new T.Vector4((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
  clip.multiplyScalar(2/clip.dot(q));
  e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1-.003;e[14]=clip.w;
  renderer.setRenderTarget(this.target);renderer.clear();renderer.render(scene,v);
 }
}

export function waterMaterial(spectrum:Spectrum,time:{value:number},look:WaterLook,sun:{dir:T.Vector3;color:T.Color}){
 return new T.ShaderMaterial({
  uniforms:{...spectrumUniforms(spectrum,time),
   uMirror:{value:null as T.Texture|null},uMirrorMatrix:{value:new T.Matrix4()},
   uRefr:{value:null as T.Texture|null},uRefrDepth:{value:null as T.Texture|null},uProjInv:{value:new T.Matrix4()},
   uSunDir:{value:sun.dir},uSunColor:{value:sun.color},
   uAbsorb:{value:look.absorb},uScatter:{value:look.scatter},
   uRefrStrength:{value:look.refraction??.05},uMirrorDistort:{value:look.mirrorDistort??.03},
   uGlint:{value:look.glint??400},uGlintPow:{value:look.glintPower??3000},uSheen:{value:look.sheen??2},uSheenPow:{value:look.sheenPower??120},
   uGlintSpread:{value:look.glintSpread??40},uSlopeScale:{value:look.slopeScale??1},uReflectTint:{value:look.reflectTint??new T.Color(1,1,1)},uFresnelFloor:{value:look.fresnelFloor??0},uReflectivity:{value:look.reflectivity??1},uEnv:{value:look.env??null},uEnvMix:{value:look.env?(look.envMix??1):0},
   uGlitter:{value:new T.Vector4(look.glitter?.size??.02,look.glitter?.tilt??.3,look.glitter?.amount??0,look.glitter?.intensity??0)},uGlitterPow:{value:look.glitter?.power??6000},
   uGlitterWrap:{value:look.glitterWrap&&look.glitter?Math.max(1,Math.round(spectrum.tile/look.glitter.size)):0}},
  vertexShader:/* glsl */`
   varying vec3 vWorld;varying vec4 vClip;
   void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vClip=projectionMatrix*viewMatrix*w;gl_Position=vClip;}`,
  fragmentShader:/* glsl */`
   ${WAVE_GLSL}
   #define TILE_SIZE ${spectrum.tile.toFixed(4)}
   uniform sampler2D uMirror,uRefr,uRefrDepth;uniform samplerCube uEnv;uniform float uEnvMix;uniform mat4 uMirrorMatrix,uProjInv;
   uniform vec3 uSunDir,uSunColor,uAbsorb,uScatter,uReflectTint;
   uniform float uRefrStrength,uMirrorDistort,uGlint,uGlintPow,uSheen,uSheenPow,uGlintSpread,uSlopeScale,uFresnelFloor,uGlitterPow,uReflectivity;uniform vec4 uGlitter;uniform float uGlitterWrap;
   vec3 hash3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
   varying vec3 vWorld;varying vec4 vClip;
   vec3 viewAt(vec2 uv){float d=texture2D(uRefrDepth,uv).r;vec4 p=uProjInv*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
   void main(){
    float fp=length(fwidth(vWorld.xz));
    vec3 hg=waveHG(vWorld.xz,fp)*vec3(1.,uSlopeScale,uSlopeScale);
    vec3 n=normalize(vec3(-hg.y,1.,-hg.z));
    vec3 v=normalize(cameraPosition-vWorld);
    float ct=clamp(dot(n,v),0.,1.);
    float F=clamp(.02+.98*pow(1.-ct,5.)*uReflectivity+uFresnelFloor,0.,1.);
    vec4 mc=uMirrorMatrix*vec4(vWorld,1.);
    vec3 refl=texture2D(uMirror,mc.xy/mc.w+n.xz*uMirrorDistort).rgb;
    if(uEnvMix>0.){vec3 rr=reflect(-v,n);rr.y=abs(rr.y);refl=mix(refl,textureCube(uEnv,rr).rgb,uEnvMix);}
    refl*=uReflectTint;
    vec2 suv=vClip.xy/vClip.w*.5+.5;
    vec3 wv=(viewMatrix*vec4(vWorld,1.)).xyz;
    float d0=length(viewAt(suv)-wv);
    vec2 ruv=suv+n.xz*uRefrStrength*min(d0,2.5);
    vec3 fv=viewAt(ruv);
    if(fv.z>wv.z+.01){ruv=suv;fv=viewAt(suv);}
    float dist=length(fv-wv);
    vec3 tr=exp(-uAbsorb*dist);
    vec3 refr=texture2D(uRefr,ruv).rgb*tr+uScatter*(1.-tr);
    vec3 h=normalize(uSunDir+v);
    float nh=max(dot(n,h),0.);
    float gp=uGlintPow/(1.+fp*uGlintSpread*uGlintPow*.002);
    vec3 spec=uSunColor*(uGlint*pow(nh,gp)*(gp/uGlintPow)+uSheen*pow(nh,uSheenPow));
    if(uGlitter.z>0.){
     float gs=uGlitterWrap>0.?TILE_SIZE/uGlitterWrap:uGlitter.x;
     vec2 cell=floor(vWorld.xz/gs);if(uGlitterWrap>0.)cell=mod(cell,uGlitterWrap);
     vec3 r3=hash3(cell);
     float on=step(1.-uGlitter.z,r3.z);
     vec3 ng=normalize(n+vec3((r3.x-.5)*2.*uGlitter.y,0.,(r3.y-.5)*2.*uGlitter.y));
     vec2 f=fract(vWorld.xz/gs)-.5;
     float dotMask=smoothstep(.5,.15,length(f));
     float fade=clamp(gs/(fp*2.)-.5,0.,1.);
     spec+=uSunColor*uGlitter.w*pow(max(dot(ng,h),0.),uGlitterPow)*on*dotMask*fade;
    }
    vec3 col=mix(refr,refl,F)+spec*mix(.35,1.,F);
    gl_FragColor=vec4(min(col,vec3(400.)),1.);
   }`,
 });
}
