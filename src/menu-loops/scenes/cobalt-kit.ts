import * as T from 'three';

/**
 * Shared pieces for the cobalt paradise loops (cobalt-cove, sparkle-shore):
 * a starburst sun (long diffraction rays, lens glow) drawn as a sky billboard,
 * a mask that keeps the kit's cumulus down near the horizon, and a polygon
 * signed distance for shaping sand banks.
 */

export type StarburstOptions={
 dir:T.Vector3;
 /** Half-size of the billboard (radians, roughly): how far the longest rays reach. */
 size:number;
 color:T.Color;glow:T.Color;
 intensity:number;
 /** Rotation of the main 4-point cross (radians). */
 angle?:number;
 /** Number of thin secondary spokes. */
 spokes?:number;
 /** Lengths (share of the billboard) of the main cross and the diagonal cross. */
 mainLength?:number;diagLength?:number;
 /** Ray brightness, main and diagonal. */
 mainRays?:number;diagRays?:number;
 /** Brightness of the wide glow and the tight halo. */
 halo?:number;
 spokeBrightness?:number;
 /** Scales the burst in the mirror pass (0 hides it in reflections). */
 mirror?:number;
};

/** Starburst sun: a camera-facing billboard in the sun direction (beyond the
 * scene, inside the sky dome), additive and drawn over everything like a lens
 * effect. It shimmers on the loop clock. Hidden in the refraction pass (it
 * would show through the water twice) and scaled in the mirror pass. */
export function starburst(o:StarburstOptions,time:{value:number},loop:number,main:T.Camera){
 const uniforms={uDir:{value:o.dir},uDist:{value:1500},uSize:{value:1500*Math.tan(o.size)},uColor:{value:o.color},uGlow:{value:o.glow},uIntensity:{value:o.intensity},uPass:{value:1},
  uTime:time,uLoop:{value:loop},uAngle:{value:o.angle??.32},uSpokes:{value:o.spokes??28},uMain:{value:new T.Vector2(o.mainLength??.55,o.mainRays??3)},uDiag:{value:new T.Vector2(o.diagLength??.3,o.diagRays??1.4)},uHalo:{value:o.halo??1},uSpokeK:{value:o.spokeBrightness??.9}};
 const material=new T.ShaderMaterial({uniforms,
  vertexShader:/* glsl */`
   uniform vec3 uDir;uniform float uDist,uSize;varying vec2 vP;
   void main(){
    vP=position.xy;
    vec4 mv=viewMatrix*vec4(cameraPosition+normalize(uDir)*uDist,1.);
    mv.xy+=position.xy*uSize;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:/* glsl */`
   uniform vec3 uColor,uGlow;uniform float uIntensity,uPass,uTime,uLoop,uAngle,uSpokes,uHalo,uSpokeK;uniform vec2 uMain,uDiag;
   varying vec2 vP;
   float h1(float n){return fract(sin(n*127.1)*43758.5453);}
   float ray(vec2 p,float a,float len,float w){
    vec2 d=vec2(cos(a),sin(a));
    float along=abs(dot(p,d)),across=abs(p.x*d.y-p.y*d.x);
    float wd=w*(1.+along*2.5);
    return exp(-across*across/(wd*wd))*exp(-along/len)*(1.-smoothstep(.75,1.,along));
   }
   void main(){
    vec2 p=vP;float r=length(p);
    float ph=6.2831853*uTime/uLoop;
    float shimmer=1.+.06*sin(ph*2.)+.04*sin(ph*3.+1.3);
    float core=exp(-r*r/.00012)*40.+exp(-r*r/.0012)*5.;
    float glow=(exp(-r/.035)*3.5+exp(-r/.12)*.7+exp(-r/.4)*.18)*uHalo;
    float rays=0.;
    float a0=uAngle+.015*sin(ph);
    rays+=(ray(p,a0,uMain.x*shimmer,.006)+ray(p,a0+1.5707963,uMain.x/shimmer,.006))*uMain.y;
    rays+=(ray(p,a0+.7853982,uDiag.x,.0045)+ray(p,a0+2.3561945,uDiag.x,.0045))*uDiag.y;
    // Fine spokes of varying length that twinkle on their own beats.
    float a=atan(p.y,p.x);
    float k=floor((a/6.2831853+.5)*uSpokes);
    float ac=(k+.5)/uSpokes*6.2831853-3.1415927;
    float dA=abs(mod(a-ac+3.1415927,6.2831853)-3.1415927)*r;
    float len=.08+.22*h1(k+3.);
    float tw=.55+.45*sin(ph*(1.+floor(h1(k)*3.))+h1(k+9.)*6.28);
    float spokes=exp(-dA*dA/(.0022*.0022*(1.+r*30.)))*exp(-r/len)*tw*uSpokeK;
    vec3 col=uColor*(core+rays+spokes)+uGlow*glow;
    col*=1.-smoothstep(.85,1.,r);
    gl_FragColor=vec4(col*uIntensity*uPass,1.);
   }`,
  blending:T.AdditiveBlending,transparent:true,depthTest:false,depthWrite:false,fog:false,
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);
 mesh.frustumCulled=false;mesh.renderOrder=1000;
 const mirror=o.mirror??.35;
 mesh.onBeforeRender=(renderer,_s,cam)=>{
  const rt=renderer.getRenderTarget();
  uniforms.uPass.value=cam!==main?mirror:rt&&rt.depthTexture?0:1;
 };
 return mesh;
}

/** Damps a lit material's specular (direct and environment): backlit leaves
 * seen edge-on otherwise catch a grey sheen and lose their dark silhouette. */
export function matte<M extends T.Material>(material:M,spec=.12):M{
 const prior=material.onBeforeCompile,priorKey=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=(shader,r)=>{
  prior?.call(material,shader,r);
  shader.uniforms.uSpecK={value:spec};
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uSpecK;')
   .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.directSpecular*=uSpecK;reflectedLight.indirectSpecular*=uSpecK;');
 };
 material.customProgramCacheKey=()=>'ml-matte|'+priorKey();
 return material;
}

/** Keeps the kit sky's raymarched cumulus out of the near sky: clouds start
 * `near` metres out (horizontal) and are full by `far`, so the zenith stays a
 * clear deep cobalt and the clouds bank up along the horizon. `fadeOut`
 * thins them again before the march's distance cutoff (1.25 x the cloud
 * fade), which otherwise shows as a hard flat streak at the horizon. */
export function horizonClouds(material:T.ShaderMaterial,near:number,far:number,fadeOut?:[number,number]){
 const fs=material.fragmentShader;
 const patched=fs.replace('varying vec3 vDir;','varying vec3 vDir;uniform float uCloudNear,uCloudFar;uniform vec2 uCloudOut;')
  .replace('float den=density(p);','float den=density(p)*smoothstep(uCloudNear,uCloudFar,length(p.xz))*(1.-smoothstep(uCloudOut.x,uCloudOut.y,length(p.xz)));');
 if(patched===fs)return;
 material.fragmentShader=patched;
 material.uniforms.uCloudNear={value:near};material.uniforms.uCloudFar={value:far};material.uniforms.uCloudOut={value:new T.Vector2(...(fadeOut??[1e9,2e9]))};
 material.needsUpdate=true;
}

/** Reshapes the kit sky's gradient: the zenith colour holds down to about
 * elevation asin(top^(1/pow)) and eases into the mid colour below it, and
 * the horizon colour blends in under asin(horizon). A high `pow` with a low
 * `top` keeps the upper frame a deep cobalt that brightens steadily toward a
 * thin pale horizon band (the kit default is top .75, pow .7, horizon .32).
 * Call it before skyEnvironment() so the ambient light sees the new sky. */
export function skyShape(material:T.ShaderMaterial,o:{top:number;pow:number;horizon:number}){
 const fs=material.fragmentShader;
 const patched=fs.replace('varying vec3 vDir;','varying vec3 vDir;uniform vec3 uSkyShape;')
  .replace('smoothstep(.0,.75,pow(e,.7))','smoothstep(.0,uSkyShape.x,pow(e,uSkyShape.y))')
  .replace('smoothstep(0.,.32,e)','smoothstep(0.,uSkyShape.z,e)');
 if(patched===fs)return;
 material.fragmentShader=patched;
 material.uniforms.uSkyShape={value:new T.Vector3(o.top,o.pow,o.horizon)};
 material.needsUpdate=true;
}

/** Signed distance to a closed polygon in the ground plane (positive inside). */
export function polygonSdf(poly:[number,number][]){
 return (x:number,z:number)=>{
  let d=Infinity,s=1;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [ax,az]=poly[i],[bx,bz]=poly[j];
   const ex=bx-ax,ez=bz-az,wx=x-ax,wz=z-az;
   const t=Math.max(0,Math.min(1,(wx*ex+wz*ez)/(ex*ex+ez*ez)));
   const dx=wx-ex*t,dz=wz-ez*t;d=Math.min(d,dx*dx+dz*dz);
   const c1=z>=az,c2=z<bz,c3=ex*wz>ez*wx;
   if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s;
  }
  return -s*Math.sqrt(d);
 };
}

/** Smooth closed curve through control points (Catmull-Rom), as a dense polygon. */
export function smoothPolygon(pts:[number,number][],perSegment=8):[number,number][]{
 const v=pts.map(([x,z])=>new T.Vector3(x,0,z));
 const c=new T.CatmullRomCurve3(v,true,'centripetal');
 return c.getPoints(pts.length*perSegment).slice(0,-1).map(p=>[p.x,p.z]);
}

/** Object3D.clone() that keeps each mesh's customDepthMaterial (so cloned
 * palms' shadows sway with their fronds). */
export function cloneWithDepth<O extends T.Object3D>(o:O):O{
 const c=o.clone();const src:T.Object3D[]=[],dst:T.Object3D[]=[];
 o.traverse(x=>src.push(x));c.traverse(x=>dst.push(x));
 src.forEach((x,i)=>{if(x.customDepthMaterial)dst[i].customDepthMaterial=x.customDepthMaterial;});
 return c;
}

export function smoothstep(a:number,b:number,x:number){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);}
