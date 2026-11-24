import * as T from 'three';
import {resetRendererState} from './depth-distance';

/** Water model E's sky: web-ocean's (c) 2026 Maksymilian Dendura, MIT
 * (THIRD_PARTY_NOTICES/web-ocean.md). A physically based atmosphere after
 * Hillaire (2020): transmittance, multiple-scattering and sky-view lookup
 * tables with a marine aerosol haze; two flat cloud layers, a broken low
 * cumulus deck (1.5 km) and a fibrous altostratus (4.5 km), each lit with
 * self-shadowing toward the sun, bright rims and silver linings, their
 * silhouettes anti-aliased from the screen-space change of their edge
 * functions; the sun's limb-darkened disc. Drawn on the game's sky dome while E
 * runs by day, so the reflection probe and the scene's environment see it too.
 * The tables are raw WebGL2 passes (as web-ocean.ts), rebuilt only when the
 * sun moves. Its units are web-ocean's: the sun's illuminance is 14. */
export const WEB_OCEAN_SKY=Object.freeze({sun:14,haze:3,clouds:.4,veil:.36,cloudAltitude:1.5,cloudDensity:2.2,veilDensity:.9,
 /** The camera's altitude for the atmosphere (km): web-ocean's floor of 10 m. */
 altitude:.01});
/** The last five minutes of sun (user, Oct 2026: "the surfer needs to be getting hit by those last 5 mins of deep
 * golden strong sun rays - atm it looks like the sun has set already. Should be ultra glarey"): web-ocean's atmosphere
 * at sunset's 1.7 deg, through its marine haze and the cloud deck, let almost none through. Below `elevation` (deg)
 * the sun's light reaches the sea as strongly as from there and as clear as `clear` of the clouds (the last rays come
 * in under the deck), up to `glitter` times brighter on the water, and the sky round it glows up to `glow` times. */
export const EO_LOW_SUN=Object.freeze({elevation:5,clear:.9,glow:2.4,glitter:1.8});
const SKY_W=256,SKY_H=144,TRANS_W=256,TRANS_H=64,MS_SIZE=32;

// web-ocean ATMO_CORE_WGSL, NOISE_WGSL, SKY_RENDER_FUNCS and SKY_CLOUD_FUNCS, every name prefixed (they share three's
// shaders). eoSkySun: direction to the sun, its illuminance; eoAtmo: haze, camera altitude (km), cloud deck cover,
// its density; eoCloud: low cloud altitude (km), cover, density, seconds.
export const webOceanAtmosphereGLSL=`
const float EO_PI=3.14159265358979,EO_RG=6360.,EO_RT=6460.,EO_MIE_S=3.996e-3,EO_MIE_E=4.40e-3,EO_SUN_ANG_R=.004675;
const vec3 EO_RAY_S=vec3(5.802e-3,13.558e-3,33.1e-3),EO_OZO_A=vec3(.650e-3,1.881e-3,.085e-3);
const float EO_TRANS_W=${TRANS_W}.,EO_TRANS_H=${TRANS_H}.,EO_MS_SIZE=${MS_SIZE}.,EO_SKY_W=${SKY_W}.,EO_SKY_H=${SKY_H}.;
struct EoMedium{vec3 ext,rayS;float mieS;};
EoMedium eoMediumAt(float h,float haze){
 float hh=max(h,0.),dR=exp(-hh/8.),dM=exp(-hh/1.2),dO=max(0.,1.-abs(hh-25.)/15.); // aerosols: a dense marine boundary layer
 EoMedium m;m.rayS=EO_RAY_S*dR;m.mieS=EO_MIE_S*dM*haze;m.ext=m.rayS+vec3(EO_MIE_E*dM*haze)+EO_OZO_A*dO;return m;
}
vec2 eoRaySphere(vec3 ro,vec3 rd,float R){float l=length(ro),b=dot(ro,rd),c=(l-R)*(l+R),d=b*b-c;if(d<0.)return vec2(-1.);float s=sqrt(d);return vec2(-b-s,-b+s);}
float eoRho(float r){return sqrt(max(0.,(r-EO_RG)*(r+EO_RG)));}
vec2 eoTransUV(float r,float mu){
 float H=sqrt(EO_RT*EO_RT-EO_RG*EO_RG),rho=eoRho(r),disc=r*r*(mu*mu-1.)+EO_RT*EO_RT;
 float d=max(0.,-r*mu+sqrt(max(disc,0.))),dMin=EO_RT-r,dMax=rho+H;
 return vec2((d-dMin)/(dMax-dMin),rho/H);
}
float eoToSub(float u,float res){return (u+.5/res)*(res/(res+1.));}
float eoFromSub(float u,float res){return (u-.5/res)*(res/(res-1.));}
float eoPhaseRayleigh(float c){return 3./(16.*EO_PI)*(1.+c*c);}
float eoPhaseMie(float c,float g){float g2=g*g;return 3./(8.*EO_PI)*((1.-g2)*(1.+c*c))/((2.+g2)*pow(max(1.+g2-2.*g*c,1e-4),1.5));}
float eoPhaseHG(float c,float g){float g2=g*g;return (1.-g2)/(4.*EO_PI*pow(max(1.+g2-2.*g*c,1e-4),1.5));}
bool eoSunBelow(float r,float mu){return mu< -eoRho(r)/r;}
uint eoPcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
vec2 eoHashGrad(ivec2 i){uint h=eoPcg(uint(i.x)*1664525u+eoPcg(uint(i.y)+1013904223u));float a=float(h)*(6.28318530718/4294967296.);return vec2(cos(a),sin(a));}
float eoGnoise(vec2 p){
 ivec2 i=ivec2(floor(p));vec2 f=p-floor(p),u=f*f*f*(f*(f*6.-15.)+10.);
 float a=dot(eoHashGrad(i),f),b=dot(eoHashGrad(i+ivec2(1,0)),f-vec2(1.,0.)),c=dot(eoHashGrad(i+ivec2(0,1)),f-vec2(0.,1.)),d=dot(eoHashGrad(i+ivec2(1,1)),f-vec2(1.,1.));
 return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}`;
const skyRender=`
uniform sampler2D eoTransLUT,eoSkyLUT;uniform vec4 eoSkySun,eoAtmo,eoCloud;uniform float eoSunDisk;
float eoCamR(){return EO_RG+eoAtmo.y;}
vec3 eoTrans(float r,float mu){return textureLod(eoTransLUT,eoTransUV(r,mu),0.).rgb;}
vec2 eoSkyViewUV(vec3 dir){
 float r=eoCamR(),cosBeta=eoRho(r)/r,beta=acos(clamp(cosBeta,-1.,1.)),zha=EO_PI-beta,vzc=clamp(dir.y,-1.,1.);vec2 uv;
 if(vzc>=-cosBeta){float coord=1.-sqrt(max(1.-acos(vzc)/zha,0.));uv.y=coord*.5;}
 else{uv.y=sqrt(max((acos(vzc)-zha)/beta,0.))*.5+.5;}
 float dl=length(dir.xz),sl=length(eoSkySun.xz),lvc=1.;
 if(dl>1e-6&&sl>1e-6)lvc=clamp(dot(dir.xz,eoSkySun.xz)/(dl*sl),-1.,1.);
 uv.x=sqrt(max(-lvc*.5+.5,0.));
 return vec2(eoToSub(uv.x,EO_SKY_W),eoToSub(uv.y,EO_SKY_H));
}
vec3 eoSkyAtmo(vec3 dir){return textureLod(eoSkyLUT,eoSkyViewUV(dir),0.).rgb*eoSkySun.w;}
// ---- clouds ----
// fbm whose octaves fade once smaller than the pixel footprint fp (noise units); 'billow' turns the small octaves
// into bulgy |noise| for cauliflower-like edges
const mat2 EO_CLOUD_ROT=mat2(.8,.6,-.6,.8);
float eoCloudFbm(vec2 p,float fp,int oct,float billow){
 float s=0.,a=.5,f=1.;vec2 q=p;
 for(int i=0;i<7;i++){
  if(i>=oct)break;
  float w=1.-smoothstep(.08,.28,fp*f),n=eoGnoise(q);
  if(i>=2)n=mix(n,abs(n)*2.-.38,billow);
  s+=a*n*w;q=EO_CLOUD_ROT*q*2.03+vec2(13.1,7.7);f*=2.03;a*=.5;
 }
 return s;
}
// Signed edge functions (cloud where > 0) and their density ramps; the dome differentiates the edge (fwidth) to
// anti-alias the silhouettes.
float eoLowEdge(vec2 q,float fp,int oct){
 float t=eoCloud.w;vec2 p=q*.38+vec2(t*.004,t*.0012);
 vec2 w=vec2(eoGnoise(p*.3+vec2(1.7,9.2)),eoGnoise(p*.3+vec2(8.3,2.8)));p+=w*1.4;
 float base=eoCloudFbm(p*vec2(1.,1.7),fp*.65,oct,.35)*1.3+.5,large=eoGnoise(q*.05+vec2(3.1,1.3))*.7;
 return base+large-(1.-eoCloud.y);
}
float eoLowSoft(float fp){return .38+min(fp*.65,1.)*.3;}
float eoLowDensity(vec2 q,float fp,int oct){return clamp(eoLowEdge(q,fp,oct)/eoLowSoft(fp),0.,1.);}
float eoHighEdge(vec2 q,float fp,int oct){
 float t=eoCloud.w;vec2 p=EO_CLOUD_ROT*(q*vec2(.09,.20))+vec2(t*.0015,0.); // altostratus: smooth, slightly fibrous
 return eoCloudFbm(p,fp*.2,oct,0.)*1.25+.5+eoGnoise(q*.012+vec2(7.,3.))*.6-(1.-eoAtmo.z);
}
float eoHighSoft(float fp){return .85+min(fp*.2,1.)*.3;}
float eoHighDensity(vec2 q,float fp,int oct){return clamp(eoHighEdge(q,fp,oct)/eoHighSoft(fp),0.,1.);}
struct EoHit{float t;vec2 q;float mu;vec3 up;};
EoHit eoHitLayer(vec3 dir,float hc){
 EoHit h;vec3 ro=vec3(0.,eoCamR(),0.);h.t=eoRaySphere(ro,dir,EO_RG+hc).y;
 vec3 p=ro+dir*h.t;h.up=p/length(p);h.q=p.xz+cameraPosition.xz*.001;h.mu=max(dot(h.up,dir),.03);return h;
}
// d: density at the hit; s1..s3: densities 80 m / 250 m / 600 m toward the sun
vec4 eoShadeLayer(vec3 dir,EoHit h,float hc,float d,float s1,float s2,float s3,float sigma,float g){
 float tau=d*sigma/h.mu,alpha=1.-exp(-tau),Ts=exp(-(d*.5+s1*.6+s2+s3*.7)*sigma*.55);
 vec3 sunC=eoTrans(EO_RG+hc,dot(h.up,eoSkySun.xyz))*eoSkySun.w;
 float cosT=dot(dir,eoSkySun.xyz),ph=mix(eoPhaseHG(cosT,g),eoPhaseHG(cosT,-.2),.25),fwd=smoothstep(-.2,.7,cosT);
 // single scattering: reflected when front-lit, transmitted through thin parts when back-lit
 vec3 single=sunC*Ts*ph*mix(alpha*.55,tau*exp(-tau)*2.2,fwd)*3.;
 // edges where density falls off toward the sun catch direct light; a low sun lights tops and sun-facing flanks
 float rim=clamp((d-s1)*2.5,0.,1.),toward=smoothstep(-.3,.9,cosT);
 vec3 ms=sunC*(.025+.22*rim)*mix(1.,Ts,.5)*alpha*(.25+.75*toward);
 // bases lit by the sky from the sides and below, cooler than the tops
 vec3 amb=(eoSkyAtmo(normalize(vec3(dir.x,.03,dir.z)))*.26+eoSkyAtmo(vec3(0.,1.,0.))*.42)*alpha*(1.-.35*d);
 return vec4(single+ms+amb,alpha);
}
// (premultiplied radiance, share of the sky hidden); aa: each layer's edge change per pixel (< 0: from the footprint)
vec4 eoCloudLayers(vec3 dir,float pixAng,vec2 aa,out float sunT){
 sunT=1.;if(dir.y<=0.)return vec4(0.);
 vec2 sxz=eoSkySun.xz/max(length(eoSkySun.xz),1e-4);
 vec4 lo=vec4(0.);float loVis=1.;
 if(eoCloud.y>.001){
  float hc=eoCloud.x;EoHit h=eoHitLayer(dir,hc);
  float far=1.-smoothstep(18.,36.,h.t); // clear band near the horizon, where the low sun shines under the clouds
  if(far>0.){
   float fp=h.t*pixAng/h.mu,e=eoLowEdge(h.q,fp,7),d=clamp(e/eoLowSoft(fp),0.,1.)*far;
   if(d>.002){
    lo=eoShadeLayer(dir,h,hc,d,eoLowDensity(h.q+sxz*.08,fp,5)*far,eoLowDensity(h.q+sxz*.25,fp,4)*far,eoLowDensity(h.q+sxz*.6,fp,3)*far,eoCloud.z,.75);
    lo*=smoothstep(0.,(aa.x>=0.?aa.x:fp*.38*2.5)*1.5+1e-6,e); // the silhouette spread over ~1.5 px
    loVis=exp(-h.t*.02*(.6+.4*eoAtmo.x));
   }
  }
 }
 vec4 hi=vec4(0.);float hiVis=1.;
 if(eoAtmo.z>.001){
  float hc=4.5;EoHit h=eoHitLayer(dir,hc);float far=1.-smoothstep(30.,70.,h.t);
  if(far>0.){
   float fp=h.t*pixAng/h.mu,e=eoHighEdge(h.q,fp,6),d=clamp(e/eoHighSoft(fp),0.,1.)*far;
   if(d>.002){
    float s1=eoHighDensity(h.q+sxz*.15,fp,4)*far,s2=eoHighDensity(h.q+sxz*.5,fp,3)*far;
    hi=eoShadeLayer(dir,h,hc,d,s1,s2,s2,eoAtmo.w,.80);
    hi*=smoothstep(0.,(aa.y>=0.?aa.y:fp*.2*2.5)*1.5+1e-6,e);
    hiVis=exp(-h.t*.010*(.6+.4*eoAtmo.x));
   }
  }
 }
 sunT=(1.-lo.a)*(1.-hi.a);
 // low layer in front; aerial perspective fades each into the haze without making it transparent to the one behind
 return vec4(lo.rgb*loVis+hi.rgb*hiVis*(1.-lo.a),lo.a*loVis+hi.a*hiVis*(1.-lo.a));
}
vec3 eoSunDiskAt(vec3 dir,float pix){
 float ang=sqrt(max(2.*(1.-dot(dir,eoSkySun.xyz)),0.)),edge=1.-smoothstep(EO_SUN_ANG_R-pix,EO_SUN_ANG_R+pix,ang);
 if(edge<=0.)return vec3(0.);
 float x=min(ang/EO_SUN_ANG_R,1.),mu=sqrt(max(1.-x*x,0.));
 vec3 limb=vec3(1.)-vec3(.397,.503,.652)*(1.-mu);
 return eoSkySun.w/(EO_PI*EO_SUN_ANG_R*EO_SUN_ANG_R)*limb*edge*eoTrans(eoCamR(),max(dir.y,-.01));
}
/** The whole sky toward unit dir (web-ocean SKY_BG): pixel footprints from the screen-space change of dir, so
 * the same code serves the view, the reflection probe's cube faces and the environment bake. */
vec3 eoSkyDome(vec3 dir){
 float pixAng=max(max(length(dFdx(dir)),length(dFdy(dir))),1e-5);
 vec3 d2=dir;d2.y=max(d2.y,.0005);d2=normalize(d2);
 EoHit hl=eoHitLayer(d2,eoCloud.x),hh=eoHitLayer(d2,4.5);
 float el=eoLowEdge(hl.q,hl.t*pixAng/hl.mu,7),eh=eoHighEdge(hh.q,hh.t*pixAng/hh.mu,6);
 vec2 aa=vec2(fwidth(el),fwidth(eh));
 float sunT;vec4 cl=eoCloudLayers(d2,pixAng,aa,sunT);
 return eoSkyAtmo(d2)*(1.-cl.a)+cl.rgb+eoSunDiskAt(dir,pixAng*.75)*sunT*eoSunDisk;
}`;
/** Declarations and functions for a sky material (water.ts createSky): eoSkyDome(dir). */
export const webOceanSkyGLSL=webOceanAtmosphereGLSL+skyRender;

const VERTEX=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;
const HEAD=`#version 300 es
precision highp float;precision highp int;
uniform float uHaze;
out vec4 outColor;
`+webOceanAtmosphereGLSL;
const transLUT=HEAD+`
vec2 transRMu(vec2 uv){
 float H=sqrt(EO_RT*EO_RT-EO_RG*EO_RG),rho=H*uv.y,r=sqrt(rho*rho+EO_RG*EO_RG),dMin=EO_RT-r,dMax=rho+H,d=dMin+uv.x*(dMax-dMin),mu=1.;
 if(d>0.)mu=(H*H-rho*rho-d*d)/(2.*r*d);
 return vec2(r,clamp(mu,-1.,1.));
}
void main(){
 vec2 rm=transRMu(gl_FragCoord.xy/vec2(EO_TRANS_W,EO_TRANS_H));vec3 ro=vec3(0.,rm.x,0.),rd=vec3(sqrt(max(0.,1.-rm.y*rm.y)),rm.y,0.);
 float tMax=eoRaySphere(ro,rd,EO_RT).y,dt=tMax/64.;vec3 od=vec3(0.);
 for(int i=0;i<64;i++){vec3 p=ro+rd*((float(i)+.5)*dt);od+=eoMediumAt(length(p)-EO_RG,uHaze).ext*dt;}
 outColor=vec4(exp(-od),1.);
}`;
const lutSampling=`
uniform sampler2D uTrans;
vec3 sampleTrans(float r,float mu){return textureLod(uTrans,eoTransUV(r,mu),0.).rgb;}
`;
const msLUT=HEAD+lutSampling+`
void main(){
 vec2 uv=gl_FragCoord.xy/EO_MS_SIZE;uv=vec2(eoFromSub(uv.x,EO_MS_SIZE),eoFromSub(uv.y,EO_MS_SIZE));
 float cosSun=uv.x*2.-1.,r=EO_RG+max(uv.y*(EO_RT-EO_RG),.01);
 vec3 ro=vec3(0.,r,0.),sun=vec3(sqrt(max(0.,1.-cosSun*cosSun)),cosSun,0.),Lsum=vec3(0.),Fsum=vec3(0.);
 for(int a=0;a<8;a++)for(int b=0;b<8;b++){
  float th=acos(1.-2.*(float(b)+.5)/8.),ph=2.*EO_PI*(float(a)+.5)/8.;
  vec3 rd=vec3(sin(th)*cos(ph),cos(th),sin(th)*sin(ph));
  vec2 tTop=eoRaySphere(ro,rd,EO_RT),tGr=eoRaySphere(ro,rd,EO_RG);bool hitG=tGr.x>0.;float tMax=hitG?tGr.x:tTop.y,dt=tMax/20.;
  vec3 Tr=vec3(1.),L=vec3(0.),Fms=vec3(0.);
  for(int s=0;s<20;s++){
   vec3 p=ro+rd*((float(s)+.5)*dt);float pr=length(p);EoMedium m=eoMediumAt(pr-EO_RG,uHaze);
   vec3 scat=m.rayS+vec3(m.mieS),Ts=exp(-m.ext*dt),ext=max(m.ext,vec3(1e-9));float smu=dot(p,sun)/pr;
   vec3 sunT=eoSunBelow(pr,smu)?vec3(0.):sampleTrans(pr,smu),S=scat*sunT/(4.*EO_PI);
   L+=Tr*(S-S*Ts)/ext;Fms+=Tr*(scat-scat*Ts)/ext;Tr*=Ts;
  }
  if(hitG){vec3 ng=normalize(ro+rd*tMax);float smu=dot(ng,sun);L+=Tr*sampleTrans(EO_RG,smu)*max(smu,0.)*.06/EO_PI;}
  Lsum+=L;Fsum+=Fms;
 }
 outColor=vec4(Lsum/64./(1.-Fsum/64.),1.);
}`;
const skyViewLUT=HEAD+lutSampling+`
uniform sampler2D uMS;uniform float uSunY,uAltitude;
void main(){
 vec2 uv=gl_FragCoord.xy/vec2(EO_SKY_W,EO_SKY_H);uv=vec2(eoFromSub(uv.x,EO_SKY_W),eoFromSub(uv.y,EO_SKY_H));
 float r=EO_RG+uAltitude,cosBeta=eoRho(r)/r,beta=acos(clamp(cosBeta,-1.,1.)),zha=EO_PI-beta,vza;
 if(uv.y<.5){float coord=1.-2.*uv.y;coord=1.-coord*coord;vza=zha*coord;}else{float coord=uv.y*2.-1.;vza=zha+beta*coord*coord;}
 float lvc=-(uv.x*uv.x*2.-1.);vec3 rd=vec3(sin(vza)*lvc,cos(vza),sin(vza)*sqrt(max(0.,1.-lvc*lvc)));
 vec3 sun=vec3(sqrt(max(0.,1.-uSunY*uSunY)),uSunY,0.),ro=vec3(0.,r,0.);
 vec2 tTop=eoRaySphere(ro,rd,EO_RT),tGr=eoRaySphere(ro,rd,EO_RG);float tMax=tGr.x>0.?tGr.x:tTop.y;
 float cosT=dot(rd,sun),pR=eoPhaseRayleigh(cosT),pM=eoPhaseMie(cosT,.84),tPrev=0.;vec3 L=vec3(0.),Tr=vec3(1.);
 for(int i=0;i<48;i++){
  float fa=(float(i)+1.)/48.,tn=tMax*fa*fa,dt=tn-tPrev,t=tPrev+dt*.3;tPrev=tn;
  vec3 p=ro+rd*t;float pr=length(p),h=pr-EO_RG,pmu=dot(p,sun)/pr;EoMedium m=eoMediumAt(h,uHaze);
  vec3 sunT=eoSunBelow(pr,pmu)?vec3(0.):sampleTrans(pr,pmu);
  vec3 ms=textureLod(uMS,vec2(eoToSub(pmu*.5+.5,EO_MS_SIZE),eoToSub(clamp(h/(EO_RT-EO_RG),0.,1.),EO_MS_SIZE)),0.).rgb;
  vec3 S=sunT*(m.rayS*pR+vec3(m.mieS*pM))+ms*(m.rayS+vec3(m.mieS)),Ts=exp(-m.ext*dt),ext=max(m.ext,vec3(1e-9));
  L+=Tr*(S-S*Ts)/ext;Tr*=Ts;
 }
 outColor=vec4(L,1.);
}`;

export function createWebOceanSkyUniforms(){
 const blank=()=>{const t=new T.DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;return t as T.Texture;};
 const s=WEB_OCEAN_SKY;
 return {eoSkyOn:{value:0},eoTransLUT:{value:blank()},eoSkyLUT:{value:blank()},
  eoSkySun:{value:new T.Vector4(0,1,0,s.sun)},eoAtmo:{value:new T.Vector4(s.haze,s.altitude,s.veil,s.veilDensity)},
  eoCloud:{value:new T.Vector4(s.cloudAltitude,s.clouds,s.cloudDensity,0)},
  /** 0 while the reflection probe and the environment bake draw the sky: the water's glitter and the lights are
   * the sun there (web-ocean's environment cube leaves it out too). */
  eoSunDisk:{value:1}};
}
export type WebOceanSkyUniforms=ReturnType<typeof createWebOceanSkyUniforms>;

// ---- the same atmosphere on the CPU: the sunlight reaching the sea and how much of it the clouds let through ----
const RG=6360,RT=6460,RAY=[5.802e-3,13.558e-3,33.1e-3],OZO=[.650e-3,1.881e-3,.085e-3],MIE_E=4.40e-3;
/** Transmittance from a point `altitude` km up toward elevation sine `mu` (web-ocean TRANS_LUT, integrated directly). */
export function webOceanTransmittance(mu:number,haze:number=WEB_OCEAN_SKY.haze,altitude:number=WEB_OCEAN_SKY.altitude):[number,number,number]{
 const r=RG+altitude,c=Math.max(-1,Math.min(1,mu)),b=r*c,d=b*b-(r*r-RT*RT),t=-b+Math.sqrt(Math.max(d,0)),dt=t/64,od=[0,0,0];
 if(c< -Math.sqrt(Math.max(0,r*r-RG*RG))/r)return [0,0,0]; // below the horizon
 for(let i=0;i<64;i++){
  const s=(i+.5)*dt,x=Math.sqrt(Math.max(0,1-c*c))*s,y=r+c*s,h=Math.max(Math.hypot(x,y)-RG,0);
  const dR=Math.exp(-h/8),dM=Math.exp(-h/1.2),dO=Math.max(0,1-Math.abs(h-25)/15);
  for(let k=0;k<3;k++)od[k]+=(RAY[k]*dR+MIE_E*dM*haze+OZO[k]*dO)*dt;
 }
 return [Math.exp(-od[0]),Math.exp(-od[1]),Math.exp(-od[2])];
}
const imul=Math.imul;
const pcg=(v:number)=>{const s=(imul(v>>>0,747796405)+2891336453)>>>0;const w=imul(((s>>>((s>>>28)+4))^s)>>>0,277803737)>>>0;return ((w>>>22)^w)>>>0;};
function hashGrad(ix:number,iy:number):[number,number]{const h=pcg((imul(ix>>>0,1664525)+pcg((iy+1013904223)>>>0))>>>0),a=h*(6.28318530718/4294967296);return [Math.cos(a),Math.sin(a)];}
function gnoise(px:number,py:number){
 const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy,ux=fx*fx*fx*(fx*(fx*6-15)+10),uy=fy*fy*fy*(fy*(fy*6-15)+10);
 const g=(dx:number,dy:number)=>{const v=hashGrad(ix+dx,iy+dy);return v[0]*(fx-dx)+v[1]*(fy-dy);};
 const a=g(0,0),b=g(1,0),c=g(0,1),d=g(1,1);
 return a+(b-a)*ux+(c+(d-c)*ux-(a+(b-a)*ux))*uy;
}
function cloudFbm(x:number,y:number,oct:number,billow:number){
 let s=0,a=.5;
 for(let i=0;i<oct;i++){let n=gnoise(x,y);if(i>=2)n+=(Math.abs(n)*2-.38-n)*billow;s+=a*n;const nx=.8*x-.6*y,ny=.6*x+.8*y;x=nx*2.03+13.1;y=ny*2.03+7.7;a*=.5;}
 return s;
}
const clamp01=(v:number)=>Math.min(1,Math.max(0,v));
const smoothstep=(a:number,b:number,v:number)=>{const t=clamp01((v-a)/(b-a));return t*t*(3-2*t);};
/** Cloud transmittance toward the sun, averaged over 7 rays across its disc (web-ocean SUN_VIS): it dims the
 * sunlight on the water when the sun is behind a cloud. `camX`, `camZ` in metres, `time` in seconds. */
export function webOceanSunVisibility(sun:T.Vector3,cover:number,veil:number,time:number,camX=0,camZ=0){
 const tx=new T.Vector3().crossVectors(sun,new T.Vector3(0,1,0)).normalize(),ty=new T.Vector3().crossVectors(tx,sun),dir=new T.Vector3();
 const r0=RG+WEB_OCEAN_SKY.altitude;let sum=0;
 // Density of a layer at height hc (km) along dir, faded out beyond [near, far] km as web-ocean's.
 const layer=(hc:number,near:number,far:number,edge:(qx:number,qz:number)=>number,soft:number)=>{
  if(dir.y<=0)return 0;
  const b=r0*dir.y,d=b*b-(r0*r0-(RG+hc)**2),t=-b+Math.sqrt(Math.max(d,0)),fade=1-smoothstep(near,far,t);
  return fade>0?clamp01(edge(dir.x*t+camX*.001,dir.z*t+camZ*.001)/soft)*fade:0;
 };
 for(let k=0;k<7;k++){
  const a=k*.8975979,ox=k===0?0:Math.cos(a)*.65,oy=k===0?0:Math.sin(a)*.65;
  dir.copy(sun).addScaledVector(tx,ox*.004675).addScaledVector(ty,oy*.004675).normalize();
  let t=1;
  if(cover>.001){
   const d=layer(WEB_OCEAN_SKY.cloudAltitude,18,36,(qx,qz)=>{
    let px=qx*.38+time*.004,pz=qz*.38+time*.0012;const wx=gnoise(px*.3+1.7,pz*.3+9.2),wz=gnoise(px*.3+8.3,pz*.3+2.8);px+=wx*1.4;pz+=wz*1.4;
    return cloudFbm(px,pz*1.7,7,.35)*1.3+.5+gnoise(qx*.05+3.1,qz*.05+1.3)*.7-(1-cover);
   },.38);
   t*=Math.exp(-d*WEB_OCEAN_SKY.cloudDensity/Math.max(dir.y,.03));
  }
  if(veil>.001){
   const d=layer(4.5,30,70,(qx,qz)=>{const x=qx*.09,z=qz*.2,px=.8*x-.6*z+time*.0015,pz=.6*x+.8*z;return cloudFbm(px,pz,6,0)*1.25+.5+gnoise(qx*.012+7,qz*.012+3)*.6-(1-veil);},.85);
   t*=Math.exp(-d*WEB_OCEAN_SKY.veilDensity/Math.max(dir.y,.03));
  }
  sum+=t;
 }
 return sum/7;
}

/** E's sky tables and sun. Draws nothing until `setActive(true)`. */
export function createWebOceanSky(renderer:T.WebGLRenderer,u:WebOceanSkyUniforms){
 const placeholders=[u.eoTransLUT.value,u.eoSkyLUT.value];
 let active=false,gpu:ReturnType<typeof allocate>|undefined,error='',sunKey='',disposed=false;
 const sunIlluminance=new T.Vector3(),viewport=new T.Vector4();
 function allocate(gl:WebGL2RenderingContext){
  const owned:(()=>void)[]=[];
  try{
   if(!gl.getExtension('EXT_color_buffer_float'))throw Error('no float render targets');
   const vertex=gl.createShader(gl.VERTEX_SHADER)!;gl.shaderSource(vertex,VERTEX);gl.compileShader(vertex);owned.push(()=>gl.deleteShader(vertex));
   const compile=(source:string,name:string)=>{
    const f=gl.createShader(gl.FRAGMENT_SHADER)!,p=gl.createProgram()!;gl.shaderSource(f,source);gl.compileShader(f);gl.attachShader(p,vertex);gl.attachShader(p,f);gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(`E sky ${name} shader failed: ${gl.getShaderInfoLog(f)||gl.getProgramInfoLog(p)}`);
    gl.deleteShader(f);owned.push(()=>gl.deleteProgram(p));return p;
   };
   const trans=compile(transLUT,'transmittance'),ms=compile(msLUT,'multiple scattering'),view=compile(skyViewLUT,'sky view');
   const target=(w:number,h:number)=>{
    const t=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const fb=gl.createFramebuffer()!;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('E sky render target incomplete');
    owned.push(()=>{gl.deleteFramebuffer(fb);gl.deleteTexture(t);});return {t,fb,w,h};
   };
   const tTrans=target(TRANS_W,TRANS_H),tMS=target(MS_SIZE,MS_SIZE),tView=target(SKY_W,SKY_H);
   const vao=gl.createVertexArray()!;owned.push(()=>gl.deleteVertexArray(vao));
   const external=(t:WebGLTexture)=>{const e=new T.ExternalTexture(t);e.minFilter=e.magFilter=T.LinearFilter;return e;};
   const transTexture=external(tTrans.t),viewTexture=external(tView.t);
   const run=(p:WebGLProgram,to:{fb:WebGLFramebuffer;w:number;h:number},inputs:WebGLTexture[],set:()=>void)=>{
    gl.useProgram(p);inputs.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);});
    gl.uniform1f(gl.getUniformLocation(p,'uHaze'),WEB_OCEAN_SKY.haze);set();
    gl.bindFramebuffer(gl.FRAMEBUFFER,to.fb);gl.viewport(0,0,to.w,to.h);gl.drawArrays(gl.TRIANGLES,0,3);
   };
   let baseReady=false;
   return {transTexture,viewTexture,
    /** Rebuild the tables for a sun at elevation sine `sunY` (the transmittance and multiple scattering once). */
    build(sunY:number){
     for(const cap of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.RASTERIZER_DISCARD])gl.disable(cap);
     gl.colorMask(true,true,true,true);gl.bindVertexArray(vao);
     if(!baseReady){
      run(trans,tTrans,[],()=>{});
      run(ms,tMS,[tTrans.t],()=>gl.uniform1i(gl.getUniformLocation(ms,'uTrans'),0));baseReady=true;
     }
     run(view,tView,[tTrans.t,tMS.t],()=>{gl.uniform1i(gl.getUniformLocation(view,'uTrans'),0);gl.uniform1i(gl.getUniformLocation(view,'uMS'),1);gl.uniform1f(gl.getUniformLocation(view,'uSunY'),sunY);gl.uniform1f(gl.getUniformLocation(view,'uAltitude'),WEB_OCEAN_SKY.altitude);});
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    },
    dispose(){for(const f of owned.reverse())f();transTexture.dispose();viewTexture.dispose();},
   };
  }catch(reason){for(const f of owned.reverse())f();throw reason;}
 }
 function release(){u.eoSkyOn.value=0;[u.eoTransLUT.value,u.eoSkyLUT.value]=placeholders;gpu?.dispose();gpu=undefined;sunKey='';}
 const restored=()=>{gpu=undefined;release();error='';};
 renderer.domElement.addEventListener('webglcontextrestored',restored);
 return {
  get active(){return active&&u.eoSkyOn.value>.5;},
  get error(){return error;},
  /** The sunlight reaching the sea (web-ocean units: 14 overhead), through the air and, by `update`, the clouds. */
  sunIlluminance,
  setActive(value:boolean){if(disposed||active===value)return;active=value;error='';if(!active)release();},
  /** Per frame: the sun (unit, world), the weather's cloud cover (0-1) and darkness, game seconds, the camera. */
  update(sun:T.Vector3,cover:number,dark:number,time:number,camera:T.Camera){
   const gl=renderer.getContext() as WebGL2RenderingContext;
   if(disposed||!active||error||gl.isContextLost()){u.eoSkyOn.value=0;return;}
   // web-ocean's own sky (40% low cloud, a thin deck) on a clear day; the weather's cover beyond it.
   const clouds=Math.max(WEB_OCEAN_SKY.clouds,cover),veil=Math.max(WEB_OCEAN_SKY.veil,cover*.9);
   u.eoCloud.value.set(WEB_OCEAN_SKY.cloudAltitude,clouds,WEB_OCEAN_SKY.cloudDensity*(1+dark),time%100000);
   u.eoAtmo.value.z=veil;
   // The last minutes of sun (EO_LOW_SUN): below its height the sky round the sun glows as brightly as there.
   const lowY=Math.sin(EO_LOW_SUN.elevation*Math.PI/180),low=sun.y<lowY?1-Math.max(0,sun.y)/lowY:0;
   u.eoSkySun.value.set(sun.x,sun.y,sun.z,WEB_OCEAN_SKY.sun*(1-.6*dark)*(1+(EO_LOW_SUN.glow-1)*low));
   const key=sun.y.toFixed(4);
   if(key!==sunKey){
    const saved=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();renderer.getViewport(viewport);
    try{gpu??=allocate(gl);gpu.build(sun.y);u.eoTransLUT.value=gpu.transTexture;u.eoSkyLUT.value=gpu.viewTexture;sunKey=key;}
    catch(reason){release();error=String(reason instanceof Error?reason.message:reason);console.warn('E sky unavailable:',reason);return;}
    finally{resetRendererState(renderer);renderer.setRenderTarget(saved,face,mip);renderer.setViewport(viewport);}
   }
   const p=new T.Vector3();camera.getWorldPosition(p);
   // ... and its light still reaches the sea as strongly as from there, under the cloud deck, golden through the haze.
   const t=webOceanTransmittance(Math.max(sun.y,lowY)),seen=webOceanSunVisibility(sun,clouds,veil,time%100000,p.x,p.z);
   const vis=Math.max(seen,EO_LOW_SUN.clear*Math.min(1,low*3))*(1-.6*dark);
   sunIlluminance.set(t[0],t[1],t[2]).multiplyScalar(WEB_OCEAN_SKY.sun*vis*(1+(EO_LOW_SUN.glitter-1)*low));
   u.eoSkyOn.value=1;
  },
  dispose(){if(disposed)return;disposed=true;release();placeholders.forEach(t=>t.dispose());renderer.domElement.removeEventListener('webglcontextrestored',restored);},
 };
}
