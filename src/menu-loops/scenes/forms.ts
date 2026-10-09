import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {fbm3} from '../rocks';

/**
 * Hand-built architecture for the menu loops: soft-edged blocks (rounded box
 * + noise for hand-trowelled stucco), warped into arches; and a triplanar
 * plaster material with bump from the albedo. Shared by arch-steps and
 * colonnade.
 */

/** Grid coordinates from -h to h, dense near both ends (where edges round). */
function edgeDense(h:number,r:number,seg:number){
 const out:number[]=[];const nE=Math.max(3,Math.ceil(r/seg*2.2)),mid=Math.max(1,Math.ceil((2*h-2*r)/seg));
 for(let i=0;i<nE;i++)out.push(-h+r*(1-Math.cos(i/nE*Math.PI/2)));
 for(let i=0;i<=mid;i++)out.push(-h+r+(2*h-2*r)*i/mid);
 for(let i=nE-1;i>=0;i--)out.push(h-r*(1-Math.cos(i/nE*Math.PI/2)));
 return out;
}

/** Rounded box centred at the origin (full extents `size`), subdivided so it
 * can be displaced. Normals are smooth across the rounded edges. */
export function roundedBlock(size:T.Vector3,radius:number,seg=.12){
 const h=size.clone().multiplyScalar(.5),r=Math.min(radius,h.x*.99,h.y*.99,h.z*.99);
 const cx=edgeDense(h.x,r,seg),cy=edgeDense(h.y,r,seg),cz=edgeDense(h.z,r,seg);
 const pos:number[]=[],idx:number[]=[];
 const face=(us:number[],vs:number[],map:(u:number,v:number)=>[number,number,number],flip:boolean)=>{
  const n0=pos.length/3;
  for(const v of vs)for(const u of us)pos.push(...map(u,v));
  const W=us.length;
  for(let j=0;j<vs.length-1;j++)for(let i=0;i<W-1;i++){const a=n0+j*W+i,b=a+1,c=a+W,d=c+1;if(flip)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c);}
 };
 face(cz,cy,(u,v)=>[h.x,v,-u],false);face(cz,cy,(u,v)=>[-h.x,v,u],false);
 face(cx,cz,(u,v)=>[u,h.y,-v],false);face(cx,cz,(u,v)=>[u,-h.y,v],false);
 face(cx,cy,(u,v)=>[u,v,h.z],false);face(cx,cy,(u,v)=>[-u,v,-h.z],false);
 const p=new T.Vector3(),inner=new T.Vector3(),lo=h.clone().subScalar(r).negate(),hi=h.clone().subScalar(r);
 for(let i=0;i<pos.length;i+=3){
  p.set(pos[i],pos[i+1],pos[i+2]);inner.copy(p).clamp(lo,hi);
  const d=p.sub(inner);if(d.lengthSq()>1e-12)d.normalize().multiplyScalar(r);
  pos[i]=inner.x+d.x;pos[i+1]=inner.y+d.y;pos[i+2]=inner.z+d.z;
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
 g=mergeVertices(g,1e-4);g.computeVertexNormals();
 return g;
}

/** Moves every vertex (in place) then recomputes normals. */
export function warp(g:T.BufferGeometry,f:(p:T.Vector3)=>void){
 const a=g.attributes.position as T.BufferAttribute,p=new T.Vector3();
 for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i);f(p);a.setXYZ(i,p.x,p.y,p.z);}
 a.needsUpdate=true;g.computeVertexNormals();return g;
}

/** Hand-made lumpiness: pushes vertices along their normals by fbm noise
 * sampled at `transform`ed positions (pass the object's world matrix so
 * neighbouring blocks don't repeat the same lumps). */
export function lumpy(g:T.BufferGeometry,o:{amp:number;freq:number;fine?:number;seed?:number;transform?:T.Matrix4}){
 const a=g.attributes.position as T.BufferAttribute,n=g.attributes.normal as T.BufferAttribute,p=new T.Vector3(),q=new T.Vector3(),s=(o.seed??0)*17.3;
 for(let i=0;i<a.count;i++){
  p.fromBufferAttribute(a,i);q.copy(p);if(o.transform)q.applyMatrix4(o.transform);
  let d=(fbm3(q.x*o.freq+s,q.y*o.freq,q.z*o.freq,4)-.5)*o.amp*2;
  if(o.fine)d+=(fbm3(q.x*o.freq*5+s,q.y*o.freq*5+3,q.z*o.freq*5,3)-.5)*o.fine*2;
  a.setXYZ(i,p.x+n.getX(i)*d,p.y+n.getY(i)*d,p.z+n.getZ(i)*d);
 }
 a.needsUpdate=true;g.computeVertexNormals();return g;
}

/** Adds a constant uv attribute (some material paths expect one). */
export function withUv(g:T.BufferGeometry){
 if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
 return g;
}

/** Triplanar plaster/stucco: tinted albedo, bump from the albedo, optional
 * normal map strength, and optional periodic offset so a truck along x loops. */
export function plasterMaterial(map:T.Texture,o:{color:T.Color;scale?:number;bump?:number;roughness?:number;contrast?:number;mean?:number;key?:string;
 /** Warm bounce light (from sunlit water/sand) added to the albedo, stronger low down. */
 bounce?:T.Color;bounceFalloff?:number;
 /** The bounce fades out below this height (water level), where caustics take over. */
 bounceWaterY?:number;
 /** Bounce under the water instead (light scattered by the water itself). */
 bounceUnder?:T.Color;
 /** Large soft stains: colour multiplier, strength, noise frequency (per m). */
 stain?:{color:T.Color;amount:number;freq:number};
 /** Texture features per texture period: bump fades out once they shrink below a pixel (stops moire). 0 = off. */
 bumpFade?:number}){
 const m=new T.MeshStandardMaterial({color:o.color,roughness:o.roughness??.88,map});
 const uniforms={uTriScale:{value:o.scale??.4},uTriMap:{value:map},uBumpK:{value:o.bump??1},uTexContrast:{value:o.contrast??1},uTexMean:{value:o.mean??.3},uBounce:{value:o.bounce??new T.Color(0,0,0)},uBounceFall:{value:o.bounceFalloff??.2},uStain:{value:o.stain?.color??new T.Color(1,1,1)},uStainK:{value:new T.Vector2(o.stain?.amount??0,o.stain?.freq??1)},uBumpFade:{value:o.bumpFade??0},uBounceWaterY:{value:o.bounceWaterY??-1e4},uBounceUnder:{value:o.bounceUnder??new T.Color(0,0,0)}};
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTriPos;varying vec3 vTriNrm;')
   .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n{vec4 tw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ntw=instanceMatrix*tw;\n#endif\nvTriPos=(modelMatrix*tw).xyz;vTriNrm=normalize(mat3(modelMatrix)*objectNormal);}');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTriPos;varying vec3 vTriNrm;uniform float uTriScale,uBumpK,uTexContrast,uTexMean,uBounceFall,uBumpFade,uBounceWaterY;uniform vec3 uBounce,uStain,uBounceUnder;uniform vec2 uStainK;uniform sampler2D uTriMap;\nfloat stH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat stN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(stH(i),stH(i+vec3(1,0,0)),f.x),mix(stH(i+vec3(0,1,0)),stH(i+vec3(1,1,0)),f.x),f.y),mix(mix(stH(i+vec3(0,0,1)),stH(i+vec3(1,0,1)),f.x),mix(stH(i+vec3(0,1,1)),stH(i+vec3(1,1,1)),f.x),f.y),f.z);}\nvec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(uTriMap,p.zy*uTriScale)*w.x+texture2D(uTriMap,p.xz*uTriScale+.37)*w.y+texture2D(uTriMap,p.xy*uTriScale+.71)*w.z;}')
   .replace('#include <map_fragment>',`
    vec4 triC=tri(vTriPos,normalize(vTriNrm));
    triC.rgb=max(mix(vec3(uTexMean),triC.rgb,uTexContrast),0.)/uTexMean;
    diffuseColor*=triC;
    if(uStainK.x>0.){vec3 sp=vTriPos*uStainK.y;float st=stN(sp)*.55+stN(sp*2.3+7.1)*.3+stN(sp*5.7+3.3)*.15;diffuseColor.rgb*=mix(vec3(1.),uStain,uStainK.x*smoothstep(.38,.72,st));}`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {vec3 nW=normalize(vTriNrm);
     float h0=dot(tri(vTriPos,nW).rgb,vec3(.333));
     vec3 dpx=dFdx(vTriPos),dpy=dFdy(vTriPos);float hx=dFdx(h0),hy=dFdy(h0);
     vec3 r1=cross(dpy,nW),r2=cross(nW,dpx);float det=dot(dpx,r1);
     vec3 grad=sign(det)*(hx*r1+hy*r2);
     if(uBumpFade>0.){float tpp=uBumpFade*length(fwidth(vTriPos))*uTriScale;grad*=clamp(1.-(tpp-.06)/.14,0.,1.);}
     vec3 nB=normalize(abs(det)*nW-grad*uBumpK*.6);
     normal=normalize(normal+(viewMatrix*vec4(nB-nW,0.)).xyz);}`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*uBounce*exp(-max(vTriPos.y-uBounceWaterY,0.)*uBounceFall)*(.75-.25*normalize(vTriNrm).y)*smoothstep(-.12,.03,vTriPos.y-uBounceWaterY)+diffuseColor.rgb*uBounceUnder*smoothstep(.03,-.12,vTriPos.y-uBounceWaterY);');
 };
 const key='ml-plaster|'+(o.key??'');
 m.customProgramCacheKey=()=>key;
 return m;
}
