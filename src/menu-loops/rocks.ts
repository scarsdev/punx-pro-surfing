import * as T from 'three';
import {rng} from './waves';

/**
 * Boulders and cliff masses: noise-displaced, finely subdivided shapes with a
 * triplanar rock texture (no UV seams) and optional strata for layered cliffs.
 */
function hash3(x:number,y:number,z:number){const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s);}
function vnoise(x:number,y:number,z:number){
 const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi;
 const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf);
 const L=(a:number,b:number,t:number)=>a+(b-a)*t;
 return L(L(L(hash3(xi,yi,zi),hash3(xi+1,yi,zi),u),L(hash3(xi,yi+1,zi),hash3(xi+1,yi+1,zi),u),v),L(L(hash3(xi,yi,zi+1),hash3(xi+1,yi,zi+1),u),L(hash3(xi,yi+1,zi+1),hash3(xi+1,yi+1,zi+1),u),v),w);
}
export function fbm3(x:number,y:number,z:number,oct=5){let a=.5,s=0,f=1;for(let i=0;i<oct;i++){s+=a*vnoise(x*f,y*f,z*f);f*=2.03;a*=.5;}return s;}

export type RockOptions={seed:number;size:T.Vector3;detail?:number;roughness?:number;
 /** Horizontal strata depth (m) and spacing (m) for layered cliffs. */
 strata?:{depth:number;spacing:number};
 /** Flatten the bottom (sits on ground/sea floor). */
 flatBottom?:boolean;
 /** Noise frequency (per metre). */
 frequency?:number;
};

export function rockGeometry(o:RockOptions){
 const r=rng(o.seed),off=new T.Vector3(r()*100,r()*100,r()*100);
 const g=new T.IcosahedronGeometry(1,o.detail??48);
 const p=g.attributes.position,v=new T.Vector3();
 const f=o.frequency??1.2,amp=o.roughness??.35;
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).normalize();
  const w=v.clone().multiply(o.size);
  let d=fbm3(w.x*f+off.x,w.y*f+off.y,w.z*f+off.z)-.5;
  d+=(fbm3(w.x*f*4+off.y,w.y*f*4+off.z,w.z*f*4+off.x,3)-.5)*.35;
  let s=1+d*amp*2;
  const q=w.multiplyScalar(s);
  if(o.strata){
   const layer=Math.sin(q.y/o.strata.spacing*Math.PI*2+fbm3(q.x*.3,0,q.z*.3)*3);
   const k=1-o.strata.depth*Math.max(0,layer)/Math.max(o.size.x,o.size.z);
   q.x*=k;q.z*=k;
  }
  if(o.flatBottom&&q.y<-o.size.y*.55)q.y=-o.size.y*.55+(q.y+o.size.y*.55)*.08;
  p.setXYZ(i,q.x,q.y,q.z);
 }
 g.computeVertexNormals();
 return g;
}

/** Triplanar-mapped rock material (world space). */
export function rockMaterial(map:T.Texture,o:{scale?:number;color?:T.Color;roughness?:number;normalStrength?:number;mossColor?:T.Color;moss?:number}={}){
 const m=new T.MeshStandardMaterial({color:o.color??new T.Color(1,1,1),roughness:o.roughness??.92,map});
 const scale=o.scale??.35;
 m.onBeforeCompile=shader=>{
  shader.uniforms.uTriScale={value:scale};shader.uniforms.uTriMap={value:map};shader.uniforms.uMoss={value:o.moss??0};shader.uniforms.uMossColor={value:o.mossColor??new T.Color(.06,.16,.04)};shader.uniforms.uBumpK={value:o.normalStrength??1};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTriPos;varying vec3 vTriNrm;')
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n{vec4 tw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ntw=instanceMatrix*tw;\n#endif\nvTriPos=(modelMatrix*tw).xyz;vTriNrm=normalize(mat3(modelMatrix)*objectNormal);}');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTriPos;varying vec3 vTriNrm;uniform float uTriScale,uMoss,uBumpK;uniform sampler2D uTriMap;uniform vec3 uMossColor;\nvec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(uTriMap,p.zy*uTriScale)*w.x+texture2D(uTriMap,p.xz*uTriScale)*w.y+texture2D(uTriMap,p.xy*uTriScale)*w.z;}')
   .replace('#include <map_fragment>',`
    vec4 triC=tri(vTriPos,normalize(vTriNrm));
    diffuseColor*=triC;
    float mossK=uMoss*smoothstep(.45,.85,normalize(vTriNrm).y);
    diffuseColor.rgb=mix(diffuseColor.rgb,uMossColor*(.7+.6*triC.g),mossK);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {float e=.02;vec3 nW=normalize(vTriNrm);
     float h0=dot(tri(vTriPos,nW).rgb,vec3(.333));
     vec3 dpx=dFdx(vTriPos),dpy=dFdy(vTriPos);float hx=dFdx(h0),hy=dFdy(h0);
     vec3 r1=cross(dpy,nW),r2=cross(nW,dpx);float det=dot(dpx,r1);
     vec3 grad=sign(det)*(hx*r1+hy*r2);
     vec3 nB=normalize(abs(det)*nW-grad*uBumpK*.6);
     normal=normalize((viewMatrix*vec4(nB,0.)).xyz);}`);
 };
 m.customProgramCacheKey=()=>'ml-rock';
 return m;
}
