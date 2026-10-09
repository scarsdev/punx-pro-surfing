import * as T from 'three';
import {rng} from './waves';

/**
 * Drifting, twinkling motes of light hanging in the air: each circles a home
 * point a whole number of times per loop and flares on its own beat, so the
 * post chain's star filter turns the flares into tiny sparkles. Periodic in
 * the loop; tile the box along a glide axis by cloning (as with props).
 */
export type MotesOptions={seed:number;count:number;
 /** Box the motes live in (centre and size, metres). */
 center:T.Vector3;size:T.Vector3;
 /** Point size (m), drift radius (m), peak HDR brightness. */
 pointSize?:number;drift?:number;brightness?:number;
 colors?:T.Color[];
 /** Share of motes that flare bright enough to star. */
 flareShare?:number;
 /** Motes fade out between these view distances (they take no fog). */
 fade?:[number,number];};

export function createMotes(o:MotesOptions,time:{value:number},loop:number,viewportHeight:number){
 const r=rng(o.seed),n=o.count;
 const base=new Float32Array(n*3),params=new Float32Array(n*4),color=new Float32Array(n*3);
 const cols=o.colors??[new T.Color(1,.92,.8),new T.Color(1,.75,.9),new T.Color(.75,.95,1)];
 for(let i=0;i<n;i++){
  base[i*3]=o.center.x+(r()-.5)*o.size.x;base[i*3+1]=o.center.y+(r()-.5)*o.size.y;base[i*3+2]=o.center.z+(r()-.5)*o.size.z;
  params[i*4]=(o.drift??.35)*(.4+.6*r());params[i*4+1]=r()*6.283;params[i*4+2]=1+Math.floor(r()*2);params[i*4+3]=r()<(o.flareShare??.25)?1:0;
  const c=cols[Math.floor(r()*cols.length)];color[i*3]=c.r;color[i*3+1]=c.g;color[i*3+2]=c.b;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(base,3));g.setAttribute('aParams',new T.BufferAttribute(params,4));g.setAttribute('aColor',new T.BufferAttribute(color,3));
 g.boundingSphere=new T.Sphere(o.center.clone(),o.size.length());
 const material=new T.ShaderMaterial({
  uniforms:{uTime:time,uLoop:{value:loop},uSize:{value:o.pointSize??.03},uBright:{value:o.brightness??14},uViewH:{value:viewportHeight},uFade:{value:new T.Vector2(...(o.fade??[25,55]))}},
  vertexShader:/* glsl */`
   attribute vec4 aParams;attribute vec3 aColor;uniform float uTime,uLoop,uSize,uBright,uViewH;uniform vec2 uFade;
   varying vec3 vColor;varying float vGlow;
   void main(){
    float ph=6.2831853*uTime/uLoop;
    float k=aParams.z;
    vec3 p=position+vec3(cos(ph*k+aParams.y),.6*sin(ph*k*2.+aParams.y*1.3),sin(ph*k+aParams.y))*aParams.x;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float beat=.5+.5*sin(ph*(k+2.)+aParams.y*3.);
    vGlow=mix(.25,1.,pow(beat,6.))*(aParams.w>.5?1.:.18)*smoothstep(uFade.y,uFade.x,-mv.z);
    vColor=aColor;
    gl_PointSize=max(1.5,uSize*projectionMatrix[1][1]*uViewH*.5/-mv.z);
   }`,
  fragmentShader:/* glsl */`
   uniform float uBright;varying vec3 vColor;varying float vGlow;
   void main(){vec2 d=gl_PointCoord-.5;float a=exp(-dot(d,d)*18.);gl_FragColor=vec4(vColor*a*vGlow*uBright,1.);}`,
  blending:T.AdditiveBlending,depthWrite:false,transparent:true,
 });
 const points=new T.Points(g,material);points.frustumCulled=false;
 return points;
}
