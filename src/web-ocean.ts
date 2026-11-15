import * as T from 'three';
import {resetRendererState} from './depth-distance';
import {WEB_OCEAN_CASCADES as C,WEB_OCEAN_DEFAULTS,WEB_OCEAN_LOOP,WEB_OCEAN_PATCHES,WEB_OCEAN_SIZE as N,webOceanBands,webOceanSeaForWind} from './web-ocean-spectrum';

/** Water model E's open ocean: web-ocean (c) 2026 Maksymilian Dendura, MIT
 * (THIRD_PARTY_NOTICES/web-ocean.md), ported from WebGPU compute to WebGL2
 * fragment passes. Every frame: its six 256-square cascades evolve and go
 * through a radix-2 inverse FFT (all six stacked in one 256 x 1536 field, so a
 * pass covers them all), then into one array texture: per cascade its
 * displacement and Jacobian, slopes and second moments of the slopes, all
 * mip-mapped (LEAN mapping: the water reads the right roughness at any
 * distance). Then its whitecaps: foam raised where the summed Jacobian folds,
 * decaying and drifting downwind, in two world-space clipmaps (128 m and 1 km)
 * that follow the camera, plus its procedural bubble and streak texture.
 *
 * The passes are raw WebGL2 on three's context (three would spend more on a
 * hundred quad renders than the GPU does), then renderer.resetState() hands
 * the context back. The water reads two array textures (two texture units):
 * the cascades, and the foam (clipmaps and detail). */
export const WEB_OCEAN_FOAM_RES=1024;
/** Width (m) of the two foam clipmaps. */
export const WEB_OCEAN_FOAM_LEVELS=[128,1024] as const;
/** Layer of the foam array that holds the bubble/streak detail texture. */
export const WEB_OCEAN_DETAIL_LAYER=2;
/** Layers of the cascade array: per cascade c, c*3 displacement, c*3+1 slopes, c*3+2 moments. */
export const WEB_OCEAN_LAYERS=C*3;
/** Whitecap injection (web-ocean writeFoamUniforms): Jacobian threshold, gain, growth (1/s) and decay (1/s). */
export const WEB_OCEAN_FOAM=Object.freeze({threshold:.52+.16*WEB_OCEAN_DEFAULTS.foam,gain:2,growth:1,decay:.22});

/** How many surfers E's sea lies calm round at once (eoCalm). */
export const EO_CALM_POINTS=6;
export function createWebOceanUniforms(){
 const blank=()=>{const t=new T.DataArrayTexture(new Uint8Array(4),1,1,1);t.needsUpdate=true;return t as T.Texture;};
 const d=WEB_OCEAN_DEFAULTS;
 return {eoEnabled:{value:0},eoCascades:{value:blank()},eoFoam:{value:blank()},eoFoamReady:{value:0},
  /** Centres (world x, z) of the two foam clipmaps. */
  eoFoamCenter:{value:new T.Vector4()},
  /** The wind sea's heading (unit, world x-z) and U10 (m/s); seconds for its gusts and foam drift. */
  eoWind:{value:new T.Vector2(0,1)},eoWindSpeed:{value:d.windSpeed as number},eoTime:{value:0},
  /** As D's (nagi-ocean.ts): a trade-wind sea's share, its inside share and the depth where it takes over, and the
   * surf sheet's seaward edge, so E's sea covers the same water D's does. */
  eoTrade:{value:0},eoInside:{value:1},eoTradeDeep:{value:7},eoBoundary:{value:-100},
  /** The surfers on the water (world x, z; on 1/off 0): the player whenever shown, riding or waiting and paddling between
   * waves, then heat rivals and paddlers in the lineup. The sea's swell and chop lie flat round each
   * (web-ocean-shader.ts EO_RIDER_CALM), so its crests can't rise over them. */
  eoCalm:{value:Array.from({length:EO_CALM_POINTS},()=>new T.Vector3())},
  /** web-ocean's water body: turbid coastal blue-green (turbidity 1.6), its light through the crests (rgb,
   * strength), its whitecap threshold and gain in the shading, and the unresolved slope variance. */
  eoBody:{value:new T.Vector3(.016,.08,.096).multiplyScalar(d.turbidity)},eoSss:{value:new T.Vector4(.035,.12,.085,2.6)},
  eoFoamShade:{value:new T.Vector4(.36+.12*d.foam,2.5,1,1)},eoUnresolved:{value:.0024},
  /** The sunlight on the sea in web-ocean's units (E's sky, web-ocean-sky.ts); with eoSunOwn 0 (no E sky: night)
   * the water takes the game's sun instead. */
  eoSunE:{value:new T.Vector3()},eoSunOwn:{value:0}};
}
export type WebOceanUniforms=ReturnType<typeof createWebOceanUniforms>;

const VERTEX=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;
const int N=${N};const float PI=3.14159265358979;
`;
const HASH=`
uint pcgHash(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
int imod(int a,int r){return a-r*int(floor(float(a)/float(r)));}
`;
const SIM=`
const float GRAV=9.81,SURF=7.4e-5; // surface tension / density
uniform float uL[${C}];
vec2 waveVec(int x,int y,float L){return vec2(float(x>=N/2?x-N:x),float(y>=N/2?y-N:y))*(2.*PI/L);}
float omegaOf(float k){return sqrt(GRAV*k+SURF*k*k*k);}
float dOmegaOf(float k){return (GRAV+3.*SURF*k*k)/(2.*omegaOf(k));}
vec2 cmul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec2 mulI(vec2 a){return vec2(-a.y,a.x);}
`;
// web-ocean SIM_INIT: a fetch-limited JONSWAP wind sea with Donelan-Banner spreading plus a narrow, long-crested swell.
const INIT=HEAD+HASH+SIM+`
uniform float uKMin[${C}],uKMax[${C}];
uniform vec4 uWind,uSwell,uMisc; // U10, heading, fetch, gamma | Hs, heading, peak omega, spread | -, short cut (m), -, seed
uniform float uGain;
out vec4 outH0;
float rand01(uint s){return (float(pcgHash(s)>>8u)+.5)/16777216.;}
vec2 gauss2(uint seed){float u1=rand01(seed*2u+17u),u2=rand01(seed*2u+18u+pcgHash(seed));float r=sqrt(-2.*log(u1)),a=2.*PI*u2;return r*vec2(cos(a),sin(a));}
float wrapAngle(float a){return a-2.*PI*floor((a+PI)/(2.*PI));}
float jonswap(float w,float wp,float alpha,float gamma){
 float sigma=w<=wp?.07:.09,d=(w-wp)/(sigma*wp),r=exp(-.5*d*d),q=wp/w,q2=q*q;
 return alpha*GRAV*GRAV/(w*w*w*w*w)*exp(-1.25*q2*q2)*pow(gamma,r);
}
float donelanBanner(float theta,float w,float wp){
 float ratio=w/wp,beta;
 if(ratio<.95)beta=2.61*pow(ratio,1.3);else if(ratio<1.6)beta=2.28*pow(ratio,-1.3);
 else beta=pow(10.,-.4+.8393*exp(-.567*log(ratio*ratio)));
 float sh=1./cosh(clamp(beta*theta,-20.,20.));
 return beta/(2.*tanh(beta*PI))*sh*sh;
}
float cosSpread(float theta,float s){return sqrt(s+.25)/(2.*sqrt(PI))*pow(abs(cos(theta*.5)),2.*s);}
float spectrum(vec2 k){
 float kl=length(k),w=omegaOf(kl),theta=atan(k.y,k.x),U=uWind.x,F=uWind.z,Sw=0.;
 if(U>.1){
  float alpha=.076*pow(U*U/(F*GRAV),.22),wp=22.*pow(GRAV*GRAV/(U*F),1./3.);
  Sw=jonswap(w,wp,alpha,uWind.w)*donelanBanner(wrapAngle(theta-uWind.y),w,wp);
 }
 if(uSwell.x>.001){
  float ws=uSwell.z,gs=6.,hs4=uSwell.x*.25;
  float alphaS=hs4*hs4*5.*ws*ws*ws*ws/(GRAV*GRAV)*(1.-.287*log(gs));
  Sw+=jonswap(w,ws,alphaS,gs)*cosSpread(wrapAngle(theta-uSwell.y),uSwell.w);
 }
 Sw*=exp(-kl*kl*uMisc.y*uMisc.y); // damp the very shortest waves
 return Sw*dOmegaOf(kl)/kl*uGain;
}
float amplitude(vec2 k,int c){
 float kl=length(k);
 if(kl<1e-5||kl<uKMin[c]||kl>=uKMax[c])return 0.;
 // (The finest cascades toned down: they otherwise read as crumpled foil.)
 float g=c>=4?(c==5?.6:.85):1.;
 return sqrt(max(spectrum(k),0.))*(2.*PI/uL[c])*.5*g;
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);int c=p.y/N,x=p.x,y=p.y-c*N;
 vec2 k=waveVec(x,y,uL[c]);int mx=(N-x)%N,my=(N-y)%N;
 uint seed=uint(uMisc.w)*7919u+uint(c)*1000003u;
 vec2 a=gauss2(seed+uint(y*N+x))*amplitude(k,c),b=gauss2(seed+uint(my*N+mx))*amplitude(-k,c);
 outH0=vec4(a,b.x,-b.y);
}`;
// web-ocean SIM_EVOLVE: h(k,t) and the transforms of its displacement, slopes and Jacobian terms.
const EVOLVE=HEAD+SIM+`
uniform sampler2D uH0;uniform float uTime,uChop;
layout(location=0) out vec4 outA;layout(location=1) out vec4 outB;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);int c=p.y/N;
 vec2 k=waveVec(p.x,p.y-c*N,uL[c]);float kl=length(k);
 if(kl<1e-5){outA=outB=vec4(0.);return;}
 float w0=2.*PI/${WEB_OCEAN_LOOP}.,w=floor(omegaOf(kl)/w0)*w0,ph=w*uTime;vec2 e=vec2(cos(ph),sin(ph));
 vec4 H0=texelFetch(uH0,p,0);
 // h0(k) travels along +k: h(k,t) = h0(k) e^{-iwt} + conj(h0(-k)) e^{iwt}
 vec2 h=cmul(H0.xy,vec2(e.x,-e.y))+cmul(H0.zw,e),ih=mulI(h);
 float lam=uChop,ik=1./kl;
 vec2 Dx=ih*(lam*k.x*ik),Dz=ih*(lam*k.y*ik),jxz=h*(-lam*k.x*k.y*ik),sx=ih*k.x,sz=ih*k.y,jxx=h*(-lam*k.x*k.x*ik),jzz=h*(-lam*k.y*k.y*ik);
 outA=vec4(Dx+mulI(Dz),h+mulI(jxz));outB=vec4(sx+mulI(sz),jxx+mulI(jzz));
}`;
// One radix-2 Stockham pass of the inverse FFT (natural order in and out), along rows or along each cascade's columns.
const FFT=HEAD+`
uniform sampler2D uA,uB;uniform int uP;uniform bool uHorizontal;
layout(location=0) out vec4 outA;layout(location=1) out vec4 outB;
vec2 cmul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec4 rot(vec4 v,vec2 w){return vec4(cmul(w,v.xy),cmul(w,v.zw));}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);int row=p.y-(p.y/N)*N,j=uHorizontal?p.x:row,base=p.y-row;
 int k=j&(uP-1),i=((j-(j&(2*uP-1)))>>1)+k;bool odd=(j&uP)!=0;
 ivec2 qe=uHorizontal?ivec2(i,p.y):ivec2(p.x,base+i),qo=uHorizontal?ivec2(i+N/2,p.y):ivec2(p.x,base+i+N/2);
 float ang=PI*float(k)/float(uP);vec2 w=vec2(cos(ang),sin(ang));
 vec4 va=rot(texelFetch(uA,qo,0),w),vb=rot(texelFetch(uB,qo,0),w),ea=texelFetch(uA,qe,0),eb=texelFetch(uB,qe,0);
 outA=odd?ea-va:ea+va;outB=odd?eb-vb:eb+vb;
}`;
// web-ocean FFT_COLS emit: a = (Dx, Dz, Dy, jxz), b = (sx, sz, jxx, jzz) into displacement, slopes and slope moments.
const ASSEMBLE=HEAD+`
uniform sampler2D uA,uB;uniform int uCascade;
layout(location=0) out vec4 outDisp;layout(location=1) out vec4 outDeriv;layout(location=2) out vec4 outMoments;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy)+ivec2(0,uCascade*N);vec4 a=texelFetch(uA,p,0),b=texelFetch(uB,p,0);
 outDisp=vec4(a.x,a.z,a.y,a.w);outDeriv=b;outMoments=vec4(b.x*b.x,b.y*b.y,b.x*b.y,0.);
}`;
// web-ocean FOAM_UPDATE: foam injected where the TOTAL surface Jacobian (all cascades) folds, then decaying,
// carried slowly downwind (semi-Lagrangian); toroidally addressed, so a moving window keeps what it still covers.
const FOAM=HEAD+HASH+`
uniform sampler2DArray uPrevious,uCascades;
uniform ivec4 uSnap; // this level's current camera texel (x, z), previous (x, z)
uniform float uL[${C}];uniform float uTexel,uDt,uDecay,uThreshold,uGain,uGrowth;uniform vec2 uDrift;uniform int uLevel;
out vec4 outFoam;
const int RES=${WEB_OCEAN_FOAM_RES};
int wrapIdx(int i,int lo){return lo+imod(i-lo,RES);}
void main(){
 ivec2 id=ivec2(gl_FragCoord.xy),lo=uSnap.xy-RES/2,plo=uSnap.zw-RES/2;
 ivec2 g=ivec2(wrapIdx(id.x,lo.x),wrapIdx(id.y,lo.y));
 bool inPrevious=all(greaterThanEqual(g,plo))&&all(lessThan(g,plo+RES));
 vec2 p=(vec2(g)+.5)*uTexel;
 float jxx=0.,jzz=0.,jxz=0.;
 for(int c=0;c<${C};c++){
  float lod=log2(max(uTexel/(uL[c]/float(N)),1.));
  if(lod<7.5){vec2 uv=p/uL[c];vec4 d=textureLod(uCascades,vec3(uv,float(c*3+1)),lod),a=textureLod(uCascades,vec3(uv,float(c*3)),lod);jxx+=d.z;jzz+=d.w;jxz+=a.w;}
 }
 float J=(1.+jxx)*(1.+jzz)-jxz*jxz;
 vec4 previous=vec4(0.);
 if(inPrevious){vec2 back=(vec2(id)+.5-uDrift*uDt/uTexel)/float(RES);previous=textureLod(uPrevious,vec3(back,float(uLevel)),0.);}
 float inject=clamp((uThreshold-J)*uGain,0.,1.);
 float f=max(previous.r*exp(-uDt*uDecay),inject);f=min(f+inject*uDt*uGrowth,1.6);
 // g: freshness (recently injected) for brighter, denser crest foam
 outFoam=vec4(f,max(previous.g*exp(-uDt*1.6),inject),J,1.);
}`;
// web-ocean FOAM_TEX: tileable foam micro-structure. R bubble lace (multi-scale Worley edges), G finer lace,
// B soft fbm density, A streak noise. (Drawn at the clipmaps' 1024 px rather than its 512, the same pattern.)
const DETAIL=HEAD+HASH+`
out vec4 outDetail;
const float SIZE=${WEB_OCEAN_FOAM_RES}.;
vec2 hashGrad(ivec2 i){uint h=pcgHash(uint(i.x)*1664525u+pcgHash(uint(i.y)+1013904223u));float a=float(h)*(6.28318530718/4294967296.);return vec2(cos(a),sin(a));}
float pnoise(vec2 p,int period){
 ivec2 i=ivec2(floor(p));vec2 f=p-floor(p),u=f*f*f*(f*(f*6.-15.)+10.);
 ivec2 i00=ivec2(imod(i.x,period),imod(i.y,period)),i11=ivec2(imod(i.x+1,period),imod(i.y+1,period));
 float a=dot(hashGrad(i00),f),b=dot(hashGrad(ivec2(i11.x,i00.y)),f-vec2(1.,0.));
 float c=dot(hashGrad(ivec2(i00.x,i11.y)),f-vec2(0.,1.)),d=dot(hashGrad(i11),f-vec2(1.,1.));
 return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}
float pfbm(vec2 p,int period,int oct){float s=0.,a=.5;vec2 q=p;int per=period;for(int o=0;o<8;o++){if(o>=oct)break;s+=a*pnoise(q,per);q*=2.;per*=2;a*=.5;}return s;}
vec2 h2(ivec2 i,uint salt){uint h=pcgHash((uint(i.x)*73856093u)^pcgHash(uint(i.y)*19349663u+salt)),h2v=pcgHash(h+0x9e3779b9u);return vec2(float(h>>8u),float(h2v>>8u))/16777216.;}
// "swiss cheese" foam: 1 in foam material, 0 inside bubbles; per-bubble radius
float bubbles(vec2 uv,int period,uint salt,float rmin,float rmax){
 vec2 w=vec2(pfbm(uv*float(period)*.5,period/2,3),pfbm(uv*float(period)*.5+17.,period/2,3));
 vec2 p=uv*float(period)+w*.9;ivec2 ip=ivec2(floor(p));vec2 fp=p-floor(p);float v=9.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  ivec2 o=ivec2(i,j),cell=ivec2(imod(ip.x+o.x,period),imod(ip.y+o.y,period));
  vec2 r=vec2(o)+h2(cell,salt)*.9+.05-fp;v=min(v,length(r)/mix(rmin,rmax,h2(cell,salt+7u).x));
 }
 return smoothstep(.8,1.25,v);
}
void main(){
 vec2 uv=gl_FragCoord.xy/SIZE;
 // irregular holes from warped fbm (big sheets with ragged openings) ...
 vec2 w1=vec2(pfbm(uv*5.,5,3),pfbm(uv*5.+vec2(3.7,9.1),5,3));
 float m1=smoothstep(-.14,.06,pfbm(uv*10.+w1*1.4,10,5));
 vec2 w2=vec2(pfbm(uv*12.+1.3,12,2),pfbm(uv*12.+7.9,12,2));
 float m2=smoothstep(-.16,.04,pfbm(uv*27.+w2*.9,27,4));
 // ... plus small round bubbles
 float b3=bubbles(uv,29,37u,.06,.45),b4=bubbles(uv,61,53u,.05,.42);
 float dens=pfbm(uv*4.,4,5)*.5+.5,fineD=pfbm(uv*16.,16,3)*.5+.5;
 float big=m1*(.55+.45*m2)*(.75+.25*b3),fine=.45+.55*b3*(.7+.3*b4),streak=pfbm(uv*vec2(4.,16.),4,5)*.5+.5;
 outDetail=vec4(clamp(big*.6+dens*.4,0.,1.),clamp(fine*.8+fineD*.2,0.,1.),dens,streak);
}`;

type Program={program:WebGLProgram;uniform(name:string):WebGLUniformLocation|null};
/** The open sea's simulation for water model E; draws nothing until `setActive(true)`. */
export function createWebOcean(renderer:T.WebGLRenderer,u:WebOceanUniforms){
 const placeholders=[u.eoCascades.value,u.eoFoam.value];
 let active=false,gpu:ReturnType<typeof allocate>|undefined,disposed=false,error='',lastTime=NaN,seaKey='',frames=0,passes=0,checked=false;
 const viewport=new T.Vector4(),scissor=new T.Vector4(),eye=new T.Vector3(),look=new T.Vector3();
 function release(){
  u.eoEnabled.value=0;u.eoFoamReady.value=0;[u.eoCascades.value,u.eoFoam.value]=placeholders;
  gpu?.dispose();gpu=undefined;lastTime=NaN;seaKey='';passes=0;
 }
 function allocate(gl:WebGL2RenderingContext){
  const owned:(()=>void)[]=[];
  try{
   if(!gl.getExtension('EXT_color_buffer_float'))throw Error('This device cannot render the E ocean (no float render targets); C water remains active.');
   const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
   const vertex=gl.createShader(gl.VERTEX_SHADER)!;gl.shaderSource(vertex,VERTEX);gl.compileShader(vertex);owned.push(()=>gl.deleteShader(vertex));
   const compile=(source:string,name:string):Program=>{
    const fragment=gl.createShader(gl.FRAGMENT_SHADER)!,program=gl.createProgram()!;
    gl.shaderSource(fragment,source);gl.compileShader(fragment);
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(`E ocean ${name} shader failed: ${gl.getShaderInfoLog(fragment)||gl.getProgramInfoLog(program)}`);
    gl.deleteShader(fragment);owned.push(()=>gl.deleteProgram(program));
    const cache=new Map<string,WebGLUniformLocation|null>();
    return {program,uniform(name){if(!cache.has(name))cache.set(name,gl.getUniformLocation(program,name));return cache.get(name)!;}};
   };
   const init=compile(INIT,'spectrum'),evolve=compile(EVOLVE,'evolve'),fft=compile(FFT,'FFT'),assemble=compile(ASSEMBLE,'assembly'),foam=compile(FOAM,'foam'),detail=compile(DETAIL,'foam detail');
   const texture=(target:number,setup:()=>void,filter:number,wrap:number,anisotropic=false)=>{
    const t=gl.createTexture()!;gl.bindTexture(target,t);setup();
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(target,gl.TEXTURE_WRAP_T,wrap);
    if(anisotropic&&aniso)gl.texParameterf(target,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    owned.push(()=>gl.deleteTexture(t));return t;
   };
   // The spectrum and the FFT's ping-pong pairs: all six cascades stacked, 256 x 1536, full float.
   const field=()=>texture(gl.TEXTURE_2D,()=>gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,N,N*C),gl.NEAREST,gl.CLAMP_TO_EDGE);
   const h0=field(),specA=[field(),field()],specB=[field(),field()];
   const levels=(size:number)=>Math.log2(size)+1;
   const array=(size:number,layers:number)=>texture(gl.TEXTURE_2D_ARRAY,()=>gl.texStorage3D(gl.TEXTURE_2D_ARRAY,levels(size),gl.RGBA16F,size,size,layers),gl.LINEAR_MIPMAP_LINEAR,gl.REPEAT,true);
   const cascades=array(N,C*3),foamArrays=[array(WEB_OCEAN_FOAM_RES,3),array(WEB_OCEAN_FOAM_RES,3)];
   const framebuffer=(attach:(fb:WebGLFramebuffer)=>number)=>{
    const fb=gl.createFramebuffer()!;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    const count=attach(fb);gl.drawBuffers(Array.from({length:count},(_,i)=>gl.COLOR_ATTACHMENT0+i));
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('E ocean render target incomplete; C water remains.');
    owned.push(()=>gl.deleteFramebuffer(fb));return fb;
   };
   const tex2D=(...ts:WebGLTexture[])=>()=>{ts.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0));return ts.length;};
   const layers=(t:WebGLTexture,...ls:number[])=>()=>{ls.forEach((l,i)=>gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,t,0,l));return ls.length;};
   const fbH0=framebuffer(tex2D(h0)),fbSpec=[0,1].map(i=>framebuffer(tex2D(specA[i],specB[i])));
   const fbCascade=Array.from({length:C},(_,c)=>framebuffer(layers(cascades,c*3,c*3+1,c*3+2)));
   const fbFoam=foamArrays.map(t=>[0,1,WEB_OCEAN_DETAIL_LAYER].map(l=>framebuffer(layers(t,l))));
   const vao=gl.createVertexArray()!;owned.push(()=>gl.deleteVertexArray(vao));
   // The water reads these through three (ExternalTexture: three binds them, never uploads or renders into them).
   const external=(t:WebGLTexture)=>{const e=new T.ExternalTexture(t);e.minFilter=T.LinearMipmapLinearFilter;e.magFilter=T.LinearFilter;return e;};
   const cascadeTexture=external(cascades),foamTextures=foamArrays.map(external);
   const bands=webOceanBands();
   const setPatches=(p:Program)=>gl.uniform1fv(p.uniform('uL[0]'),WEB_OCEAN_PATCHES as unknown as number[]);
   const bind=(unit:number,target:number,t:WebGLTexture)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(target,t);};
   const draw=(p:Program,fb:WebGLFramebuffer,w:number,h:number)=>{gl.useProgram(p.program);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);gl.drawArrays(gl.TRIANGLES,0,3);passes++;};
   const baseState=()=>{
    for(const cap of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.POLYGON_OFFSET_FILL,gl.SAMPLE_ALPHA_TO_COVERAGE,gl.RASTERIZER_DISCARD])gl.disable(cap);
    gl.colorMask(true,true,true,true);gl.depthMask(false);gl.bindVertexArray(vao);
   };
   let foamRead=0,foamPrimed=false,foamTime=NaN,detailReady=false;
   const snap=new Int32Array(4*2),centre=new Float64Array(4);
   return {
    cascadeTexture,get foamTexture(){return foamTextures[foamRead];},
    seed(sea:ReturnType<typeof webOceanSeaForWind>){
     baseState();gl.useProgram(init.program);setPatches(init);
     gl.uniform1fv(init.uniform('uKMin[0]'),bands.map(b=>b.lower));gl.uniform1fv(init.uniform('uKMax[0]'),bands.map(b=>b.upper));
     gl.uniform4f(init.uniform('uWind'),sea.windSpeed,sea.windDirection,sea.fetch,sea.gamma);
     gl.uniform4f(init.uniform('uSwell'),sea.swellHs,sea.swellDirection,sea.swellOmega,sea.swellSpread);
     gl.uniform4f(init.uniform('uMisc'),sea.choppy,.0012,WEB_OCEAN_LOOP,1);gl.uniform1f(init.uniform('uGain'),1);
     draw(init,fbH0,N,N*C);
     if(!detailReady){for(const fb of fbFoam)draw(detail,fb[2],WEB_OCEAN_FOAM_RES,WEB_OCEAN_FOAM_RES);detailReady=true;}
    },
    /** Evolve the cascades to `time` and transform them into the water's array. */
    simulate(time:number,choppy:number){
     baseState();
     gl.useProgram(evolve.program);setPatches(evolve);bind(0,gl.TEXTURE_2D,h0);gl.uniform1i(evolve.uniform('uH0'),0);
     gl.uniform1f(evolve.uniform('uTime'),((time%WEB_OCEAN_LOOP)+WEB_OCEAN_LOOP)%WEB_OCEAN_LOOP);gl.uniform1f(evolve.uniform('uChop'),choppy);
     draw(evolve,fbSpec[0],N,N*C);
     gl.useProgram(fft.program);gl.uniform1i(fft.uniform('uA'),0);gl.uniform1i(fft.uniform('uB'),1);
     let read=0;
     for(const horizontal of [true,false])for(let p=1;p<N;p*=2){
      bind(0,gl.TEXTURE_2D,specA[read]);bind(1,gl.TEXTURE_2D,specB[read]);
      gl.uniform1i(fft.uniform('uP'),p);gl.uniform1i(fft.uniform('uHorizontal'),horizontal?1:0);
      draw(fft,fbSpec[1-read],N,N*C);read=1-read;
     }
     gl.useProgram(assemble.program);bind(0,gl.TEXTURE_2D,specA[read]);bind(1,gl.TEXTURE_2D,specB[read]);
     gl.uniform1i(assemble.uniform('uA'),0);gl.uniform1i(assemble.uniform('uB'),1);
     for(let c=0;c<C;c++){gl.uniform1i(assemble.uniform('uCascade'),c);draw(assemble,fbCascade[c],N,N);}
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);bind(0,gl.TEXTURE_2D_ARRAY,cascades);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    },
    /** One step of the whitecap clipmaps, centred on `cx`, `cz` (level 0) and `fx`, `fz` (level 1). */
    foam(time:number,cx:number,cz:number,fx:number,fz:number,driftX:number,driftZ:number){
     const dt=time-foamTime,first=!foamPrimed||!(dt>=0)||dt>1;foamTime=time;
     const write=1-foamRead;
     baseState();gl.useProgram(foam.program);setPatches(foam);
     bind(0,gl.TEXTURE_2D_ARRAY,foamArrays[foamRead]);bind(1,gl.TEXTURE_2D_ARRAY,cascades);
     gl.uniform1i(foam.uniform('uPrevious'),0);gl.uniform1i(foam.uniform('uCascades'),1);
     gl.uniform1f(foam.uniform('uDt'),first?0:dt);gl.uniform1f(foam.uniform('uDecay'),WEB_OCEAN_FOAM.decay);
     gl.uniform1f(foam.uniform('uThreshold'),WEB_OCEAN_FOAM.threshold);gl.uniform1f(foam.uniform('uGain'),WEB_OCEAN_FOAM.gain);gl.uniform1f(foam.uniform('uGrowth'),WEB_OCEAN_FOAM.growth);
     gl.uniform2f(foam.uniform('uDrift'),driftX,driftZ);
     const centres=[cx,cz,fx,fz];
     for(let l=0;l<2;l++){
      const ts=WEB_OCEAN_FOAM_LEVELS[l]/WEB_OCEAN_FOAM_RES,x=Math.floor(centres[l*2]/ts),z=Math.floor(centres[l*2+1]/ts);
      // (After a cut or on the first step the previous window is far away, so nothing old carries over.)
      const px=first?x+100000:snap[l*4],pz=first?z+100000:snap[l*4+1];
      snap[l*4]=x;snap[l*4+1]=z;centre[l*2]=(x+.5)*ts;centre[l*2+1]=(z+.5)*ts;
      gl.uniform4i(foam.uniform('uSnap'),x,z,px,pz);gl.uniform1f(foam.uniform('uTexel'),ts);gl.uniform1i(foam.uniform('uLevel'),l);
      draw(foam,fbFoam[write][l],WEB_OCEAN_FOAM_RES,WEB_OCEAN_FOAM_RES);
     }
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);bind(0,gl.TEXTURE_2D_ARRAY,foamArrays[write]);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
     foamRead=write;foamPrimed=true;
     u.eoFoamCenter.value.set(centre[0],centre[1],centre[2],centre[3]);
    },
    /** Per cascade, read back: rms height (m), rms slope and its Jacobian's mean and minimum; foam cover (dev review). */
    stats(){
     const px=new Float32Array(N*N*4),out:{patch:number;hrms:number;srms:number;jMean:number;jMin:number}[]=[];
     for(let c=0;c<C;c++){
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbCascade[c]);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,px);const disp=px.slice();
      gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,px);
      let h2=0,s2=0,jSum=0,jMin=Infinity;
      for(let i=0;i<N*N;i++){const h=disp[i*4+1],jxz=disp[i*4+3],sx=px[i*4],sz=px[i*4+1],J=(1+px[i*4+2])*(1+px[i*4+3])-jxz*jxz;h2+=h*h;s2+=sx*sx+sz*sz;jSum+=J;jMin=Math.min(jMin,J);}
      out.push({patch:WEB_OCEAN_PATCHES[c],hrms:+Math.sqrt(h2/(N*N)).toFixed(3),srms:+Math.sqrt(s2/(N*N)).toFixed(3),jMean:+(jSum/(N*N)).toFixed(3),jMin:+jMin.toFixed(3)});
     }
     const foamPx=new Float32Array(WEB_OCEAN_FOAM_RES**2*4),cover=[0,0];
     for(let l=0;l<2;l++){gl.bindFramebuffer(gl.FRAMEBUFFER,fbFoam[foamRead][l]);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,WEB_OCEAN_FOAM_RES,WEB_OCEAN_FOAM_RES,gl.RGBA,gl.FLOAT,foamPx);let n=0;for(let i=0;i<foamPx.length;i+=4)if(foamPx[i]>.3)n++;cover[l]=+(n/(foamPx.length/4)).toFixed(4);}
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);
     return {cascades:out,hs:+(4*Math.sqrt(out.reduce((a,c)=>a+c.hrms*c.hrms,0))).toFixed(2),foamCover:cover};
    },
    dispose(){for(const f of owned.reverse())f();cascadeTexture.dispose();foamTextures.forEach(t=>t.dispose());},
   };
  }catch(reason){for(const f of owned.reverse())f();throw reason;}
 }
 const restored=()=>{gpu=undefined;release();error='';};
 renderer.domElement.addEventListener('webglcontextrestored',restored);
 return {
  get active(){return active;},
  setActive(value:boolean){if(disposed||active===value)return;active=value;error='';if(!active)release();},
  /** Advance the sea for this frame. `wind`: the open sea's wind (world m/s, x, z); `handedness` -1 for a left. */
  prepare(time:number,wind:T.Vector2,handedness:number,camera:T.Camera,visible=true){
   const gl=renderer.getContext() as WebGL2RenderingContext;
   if(disposed||!active||error||!visible||gl.isContextLost()){u.eoEnabled.value=0;return;}
   // Reseed only for a real change of wind (0.25 m/s steps).
   const qx=Math.round(wind.x*4)/4,qz=Math.round(wind.y*4)/4,key=`${qx},${qz},${handedness<0?-1:1}`,reseed=key!==seaKey;
   camera.getWorldPosition(eye);camera.getWorldDirection(look);
   // The clipmaps sit ahead of the camera, where it looks across the water (the open sea is out in front of the surf).
   const reach=look.y<-.01?-eye.y/look.y:1e4,flat=Math.hypot(look.x,look.z)||1;
   const near=Math.min(reach,40),far=Math.min(reach,300);
   const cx=eye.x+look.x/flat*near,cz=eye.z+look.z/flat*near,fx=eye.x+look.x/flat*far,fz=eye.z+look.z/flat*far;
   if(gpu&&time===lastTime&&!reseed){u.eoEnabled.value=1;return;}
   const saved=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
   renderer.getViewport(viewport);renderer.getScissor(scissor);const scissorTest=renderer.getScissorTest();
   try{
    passes=0;
    if(!gpu){while(gl.getError()!==gl.NO_ERROR&&!gl.isContextLost()){}gpu=allocate(gl);checked=false;}
    const sea=webOceanSeaForWind(qx,qz,handedness);
    if(reseed){gpu.seed(sea);seaKey=key;u.eoWind.value.set(Math.cos(sea.windDirection),Math.sin(sea.windDirection));u.eoWindSpeed.value=sea.windSpeed;}
    gpu.simulate(time,sea.choppy);
    const drift=.03*sea.windSpeed;gpu.foam(time,cx,cz,fx,fz,u.eoWind.value.x*drift,u.eoWind.value.y*drift);
    // (Checked once, after the first frame's passes: getError waits on the GPU process. Errors already pending
    // from other code are drained first so they aren't blamed on E.)
    if(!checked){checked=true;const glError=gl.getError();if(glError!==gl.NO_ERROR)throw Error(`E ocean GPU error ${glError}; C water remains active.`);}
    u.eoCascades.value=gpu.cascadeTexture;u.eoFoam.value=gpu.foamTexture;u.eoFoamReady.value=1;
    u.eoTime.value=time%3600;u.eoEnabled.value=1;lastTime=time;frames++;
   }catch(reason){release();error=String(reason instanceof Error?reason.message:reason);console.warn('E ocean unavailable:',reason);}
   finally{resetRendererState(renderer);renderer.setRenderTarget(saved,face,mip);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);}
  },
  /** Read-back statistics of the sea now (dev review; stalls the GPU). */
  stats(){if(!gpu)return null;try{return {sea:webOceanSeaForWind(Number(seaKey.split(',')[0]),Number(seaKey.split(',')[1]),Number(seaKey.split(',')[2])),...gpu.stats()};}finally{resetRendererState(renderer);}},
  get diagnostics(){return {active,state:error?'fallback':!active?'off':gpu?'ready':'pending',error,frames,passes:gpu?passes:0,
   /** GPU memory (MiB): the 32-bit spectrum and FFT fields, the cascade array and the two foam arrays, with mips. */
   textureMiB:gpu?Math.round((5*N*N*C*16+(N*N*C*3*8+2*WEB_OCEAN_FOAM_RES**2*3*8)*4/3)/1048576*10)/10:0};},
  dispose(){if(disposed)return;disposed=true;release();placeholders.forEach(t=>t.dispose());renderer.domElement.removeEventListener('webglcontextrestored',restored);}
 };
}
