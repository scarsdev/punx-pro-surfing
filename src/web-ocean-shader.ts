import type {IUniform} from 'three';
import {createNagiPrograms} from './nagi-ocean-shader';
import {EO_CALM_POINTS,WEB_OCEAN_DETAIL_LAYER,WEB_OCEAN_FOAM_LEVELS,type WebOceanUniforms} from './web-ocean';
import {WEB_OCEAN_PATCHES,WEB_OCEAN_SIZE} from './web-ocean-spectrum';
import {reefOpticsDeclarations} from './reef-optics';
import {seaFoamOnSheetGLSL} from './wave-body-foam';

/** Water model E on the game's water materials: web-ocean (c) 2026 Maksymilian
 * Dendura, MIT (THIRD_PARTY_NOTICES/web-ocean.md). As D does with NAGI's sea:
 * the flat sea mesh carries the cascades it can resolve (10 m apart) as
 * geometry offshore, in deep water; every flat water surface (the sea, and the
 * flat water either side of each wave sheet, so their seams match) takes the
 * six cascades' slopes and LEAN roughness, and their whitecaps. On the deep open
 * sea it also takes web-ocean's own light: its anisotropic sun glitter with
 * Smith masking, the sky reflection tilted toward the facets a low eye can
 * see, its turbid blue-green water body and the light through backlit crests,
 * and its foam. Wave faces, the surf zone's seabed optics and whitewater stay
 * C's. Its sky comes from the scene's reflection probe (water-probe.ts), which
 * sees the sky dome (web-ocean's own sky while E runs: web-ocean-sky.ts).
 * Texture budget: two array textures (cascades; foam clipmaps and detail),
 * where D takes one on a wave sheet and two on the sea. */
const C=WEB_OCEAN_PATCHES.length;
/** Round the surfer (m): the sea's swell and chop flat within the first, back to full by the second (a long, gentle
 * ramp into E's swell; the chop's ripples still shade the calm, only its height goes). */
export const EO_RIDER_CALM=[8,28] as const;
const declarations=`uniform highp sampler2DArray eoCascades,eoFoam;uniform float eoEnabled,eoBoundary,eoTrade,eoInside,eoTradeDeep,eoFoamReady,eoWindSpeed,eoTime,eoUnresolved;
uniform vec2 eoWind;uniform vec3 eoBody,eoSunE,eoCalm[${EO_CALM_POINTS}];uniform float eoSunOwn;uniform vec4 eoSss,eoFoamShade,eoFoamCenter;
varying vec2 eoRest;varying float eoSwell,eoHeight;
const float EO_N=${WEB_OCEAN_SIZE}.;
const float EO_L[${C}]=float[${C}](${WEB_OCEAN_PATCHES.map(L=>L.toFixed(4)).join(',')});
`;
// As D's noMask (nagi-ocean-shader.ts): x the deep open sea offshore of the surf sheet, y the share of the short
// chop (a little calmer over the shallows), z a trade-wind sea's own water.
const mask=`
vec3 eoMask(vec2 p){
 vec2 uv=reefUV(vec2(p.x*reefShape.z,p.y));
 float bed=mix(-40.,texture2D(reefMap,clamp(uv,0.,1.)).a*56.-40.,reefInside(uv)*reefShape.x);
 float open=eoEnabled*(1.-step(.5,reefBottom.y));
 float offReef=smoothstep(eoTradeDeep-2.,eoTradeDeep+2.,-bed);
 return open*vec3(smoothstep(6.,20.,-bed)*smoothstep(25.,125.,eoBoundary-p.y),mix(.45,1.,smoothstep(.5,4.,-bed))*mix(eoInside,1.,offReef),offReef);
}`;
const DETAIL=`${WEB_OCEAN_DETAIL_LAYER}.`;
// web-ocean OCEAN fs, the surface statistics: the six cascades' slopes, Jacobian terms and slope covariance (LEAN),
// short ripples stronger or calmer in wind gusts ("cat's paws"), unresolved capillary roughness growing with distance,
// and the slope variation across the pixel widening the lobe (specular anti-aliasing). `swell` keeps the two longest
// cascades (1.1 km, 211 m) to the open sea, where the mesh carries them.
const surface=`
vec2 eoSl=vec2(0.);vec3 eoCov=vec3(0.);float eoJ=1.,eoDeep=0.,eoFoamW=0.,eoAuditFoam=0.;
// The short cascades without their repeat (as C's ripple patch, clearwater-optics.ts cwUntiled; the user, Oct 24, of
// Angourie's Carpark view: "still looks mathematically repeating"): each stretch of sea a few of cascade c across reads
// it at its own offset, a slow noise stepping between offsets, blended across each step keeping its spread.
void eoUntiled(int c,vec2 xz,vec2 uv,out vec4 dv,out vec4 mv,out vec4 av){
 vec2 gx=dFdx(uv),gy=dFdy(uv);
 float k=cwNoise(xz/(EO_L[c]*7.)+float(c)*3.1)*5.,i=floor(k),t=smoothstep(.3,.7,fract(k)),n=inversesqrt((1.-t)*(1.-t)+t*t),L=float(c*3);
 vec2 oa=sin(vec2(3.,7.)*i),ob=sin(vec2(3.,7.)*(i+1.));
 dv=(textureGrad(eoCascades,vec3(uv+oa,L+1.),gx,gy)*(1.-t)+textureGrad(eoCascades,vec3(uv+ob,L+1.),gx,gy)*t)*n;
 mv=textureGrad(eoCascades,vec3(uv+oa,L+2.),gx,gy)*(1.-t)+textureGrad(eoCascades,vec3(uv+ob,L+2.),gx,gy)*t;
 av=(textureGrad(eoCascades,vec3(uv+oa,L),gx,gy)*(1.-t)+textureGrad(eoCascades,vec3(uv+ob,L),gx,gy)*t)*n;
}
void eoSurface(vec2 xz,float swell){
 float gustN=texture(eoFoam,vec3(xz*.011+eoWind*(eoTime*.0004),${DETAIL})).b;
 float gust=mix(.35,1.2,smoothstep(.3,.72,gustN));
 vec2 s=vec2(0.);float jxx=0.,jzz=0.,jxz=0.;vec3 cov=vec3(0.);
 for(int c=0;c<${C};c++){
  vec2 uv=xz/EO_L[c];
  float gk=mix(1.,gust,c>=3?(c>=4?1.:.5):0.)*(c<2?swell:1.);
  vec4 dv,mv,av;
  if(c>=3)eoUntiled(c,xz,uv,dv,mv,av);
  else{dv=texture(eoCascades,vec3(uv,float(c*3+1)));mv=texture(eoCascades,vec3(uv,float(c*3+2)));av=texture(eoCascades,vec3(uv,float(c*3)));}
  dv*=gk;mv*=gk*gk;av*=gk;
  // (Far off the short ones settle into their sheen, as C's ripples (clearwater-optics.ts CW_FAR): their slopes
  // shrink while their spread stays, so what they lose goes into the roughness.)
  if(c>=3)dv.xy*=mix(1.,CW_FAR.z,smoothstep(CW_FAR.x,CW_FAR.y,length(cameraPosition-waterWorld)));
  s+=dv.xy;jxx+=dv.z;jzz+=dv.w;jxz+=av.w;
  cov+=vec3(max(mv.x-dv.x*dv.x,0.),max(mv.y-dv.y*dv.y,0.),mv.z-dv.x*dv.y);
 }
 float unres=eoUnresolved+.0035*smoothstep(30.,500.,length(cameraPosition-waterWorld));
 cov.xy+=unres;
 vec2 sl=s/vec2(max(1.+jxx,.15),max(1.+jzz,.15));
 vec2 dsx=dFdx(sl),dsy=dFdy(sl);
 vec3 aa=vec3(dsx.x*dsx.x+dsy.x*dsy.x,dsx.y*dsx.y+dsy.y*dsy.y,dsx.x*dsx.y+dsy.x*dsy.y)*.5;
 cov+=aa*min(1.,.03/max(max(aa.x,aa.y),1e-8));
 eoSl=sl;eoCov=cov;eoJ=(1.+jxx)*(1.+jzz)-jxz*jxz;
}`;
// web-ocean's light on the deep sea. Its sky terms read the scene's reflection probe (the game's analytic sky
// without one); its sun is E's sky's (eoSunE), or by night the game's (cwWater's sunPower).
const shading=`
float eoFresnel(float c){float x=1.-clamp(c,0.,1.),x2=x*x;return .02+.98*x2*x2*x;} // Schlick, n = 1.333
float eoLambdaSmith(vec3 w,vec3 cov){
 float xz2=max(dot(w.xz,w.xz),1e-8),il=inversesqrt(xz2);vec2 az=w.xz*il;
 float sig2=az.x*az.x*cov.x+az.y*az.y*cov.y+2.*az.x*az.y*cov.z;
 float a=max(w.y*il,1e-3)/sqrt(2.*max(sig2,1e-7));
 if(a>=1.6)return 0.;
 return (1.-1.259*a+.396*a*a)/(3.535*a+2.181*a*a);
}
vec3 eoSky(vec3 d,float rough){
 vec3 c=cwSkyRadiance(d);
 #ifdef ENVMAP_TYPE_PMREM
 if(cwProbeOn>0.)c=mix(c,min(textureLod(envMap,envMapRotation*d,roughnessToMip(rough)).rgb,vec3(5.)),cwProbeOn);
 #endif
 return c;
}
vec3 eoDetailAt(vec2 uv){return texture(eoFoam,vec3(uv,${DETAIL})).rgb;}
`;

/** The water materials that can carry E: the same registry as D's, compiled in only while E is chosen. */
export const createWebOceanPrograms=createNagiPrograms;
/** `displace`: the flat sea mesh, which carries the cascades as geometry. Wave sheets take the surface only. */
export function addWebOcean(shader:{vertexShader:string;fragmentShader:string;uniforms:Record<string,IUniform>},u:WebOceanUniforms,displace:boolean){
 Object.assign(shader.uniforms,u);
 const reef=shader.vertexShader.includes('uniform sampler2D reefMap;')?'':reefOpticsDeclarations;
 shader.vertexShader=(declarations+reef+shader.vertexShader).replace('void main() {',mask+'\nvoid main() {');
 const project='#include <project_vertex>';
 if(!shader.vertexShader.includes(project))throw Error('Water projection hook changed; update the E adapter.');
 shader.vertexShader=shader.vertexShader.replace(project,`eoRest=waterWorld.xz;eoSwell=0.;eoHeight=0.;
  ${displace?`if(eoEnabled>.5){
   // 10 m mesh spacing: each cascade at the mip that spacing resolves (web-ocean's CDLOD vertex lookup), the
   // finest ones skipped; fading before the sparse horizon rows. (A trade-wind sea runs right in behind the surf.)
   vec3 eoMv=eoMask(waterWorld.xz);eoSwell=max(eoMv.x,eoTrade*eoMv.z)*(1.-smoothstep(650.,950.,max(abs(position.x),abs(position.z))));
   // Flat round the surfer: the trade sea runs right in to the surf, and its crests rose through the sheet over him
   // where he rode low (user, Oct 2026: "at snapper theres sections of water where the surfer sinks under").
   for(int k=0;k<${EO_CALM_POINTS};k++)if(eoCalm[k].z>.5)eoSwell*=smoothstep(${EO_RIDER_CALM[0].toFixed(1)},${EO_RIDER_CALM[1].toFixed(1)},distance(waterWorld.xz,eoCalm[k].xy));
   if(eoSwell>.001){
    vec3 d=vec3(0.);
    for(int c=0;c<${C};c++){float lod=log2(max(10./(EO_L[c]/EO_N),1.))+.5;if(lod<8.)d+=textureLod(eoCascades,vec3(waterWorld.xz/EO_L[c],float(c*3)),lod).xyz;}
    d*=eoSwell;transformed+=d;waterWorld+=d;eoHeight=d.y;
   }
  }`:''}
  ${project}`);
 shader.fragmentShader=shader.fragmentShader.replace('void main() {',declarations+mask+surface+shading+'\nvoid main() {');
 const normal='normal=normalize(mat3(viewMatrix)*cwNormal(N,waterWorld,cwCoord,cwMicro.xy));';
 if(!shader.fragmentShader.includes(normal))throw Error('E ocean requires the shared Clearwater normal adapter.');
 shader.fragmentShader=shader.fragmentShader.replace(normal,`
  if(eoEnabled>.5){
   // Flat water only: the folded wave face keeps C's unwrapped ripples. (As D: a trade-wind sea's rough
   // reflection on the open water and on the flat water either side of each sheet, and its chop up each
   // wave's back.)
   float eoFlat=1.-smoothstep(.05,.6,vFlow.z);
   vec3 eoM=eoMask(eoRest);
   float eoW=eoM.y*eoFlat;
   float eoSheet=smoothstep(.05,.3,vFlow.z),eoSheetFlat=clamp(1.-smoothstep(.06,.12,vFlow.y)+smoothstep(.72,.82,vFlow.y),0.,1.);
   float eoTradeHere=eoTrade*eoM.z,eoBack=eoTradeHere*smoothstep(.58,.72,vFlow.y)*eoSheet;
   cwSeaRough=eoTradeHere*mix(1.,max(eoSheetFlat,smoothstep(.58,.72,vFlow.y)),eoSheet);
   float eoWn=max(eoW,eoBack*eoM.y);
   eoDeep=max(eoM.x,eoTradeHere)*eoFlat;
   eoFoamW=eoW*mix(.25,1.,max(eoM.x,eoTradeHere))*eoFoamReady;
   if(eoWn>.001||eoDeep>.001){
    eoSurface(eoRest,eoSwell);
    cwMicro=mix(cwMicro,vec3(eoSl,eoCov.x+eoCov.y),eoWn);
   }
  }
  ${normal}`);
 // After the rest of the water's light (C's glitter path and lip glisten included): on the deep sea, web-ocean's.
 const late='float foamLight=.55+.20*max(dot(worldNormal,skySun),0.)+.25*cells;';
 if(!shader.fragmentShader.includes(late))throw Error('Water foam light hook changed; update the E adapter.');
 shader.fragmentShader=shader.fragmentShader.replace(late,`
   if(eoEnabled>.5&&(eoDeep>.001||eoFoamW>.001)){
    vec3 V=toEye,Ld=skySun,nrm=normalize(vec3(-eoSl.x,1.,-eoSl.y));vec2 xz=eoRest;vec3 cov=eoCov;
    float dist=length(cameraPosition-waterWorld);
    vec3 sunE=eoSunOwn>.5?eoSunE:skyCloud*6.*weatherSun*smoothstep(0.,.12,skySun.y);
    vec3 skyUp=eoSky(vec3(0.,1.,0.),1.);
    // average radiance of the whole upper hemisphere (incl. the bright horizon band)
    vec3 skyHemi=skyUp*.4+.15*(eoSky(vec3(.94,.34,0.),.85)+eoSky(vec3(-.94,.34,0.),.85)+eoSky(vec3(0.,.34,.94),.85)+eoSky(vec3(0.,.34,-.94),.85));
    vec3 skyN=eoSky(nrm,.85);
    // ---- sun glitter: anisotropic Gaussian slope distribution ----
    vec3 Hv=normalize(V+Ld);vec2 hs=-Hv.xz/max(Hv.y,1e-3),dsl=hs-eoSl;
    float det=max(cov.x*cov.y-cov.z*cov.z,1e-10);
    float e=(dsl.x*dsl.x*cov.y+dsl.y*dsl.y*cov.x-2.*dsl.x*dsl.y*cov.z)/det;
    float pdf=exp(-.5*e)/(2.*PI*sqrt(det)),hy2=Hv.y*Hv.y,Dm=pdf/max(hy2*hy2,1e-6);
    float G=1./(1.+eoLambdaSmith(V,cov)+eoLambdaSmith(Ld,cov));
    vec3 spec=min(sunE*(eoFresnel(dot(V,Hv))*Dm*G/(4.*max(V.y,.02)))*step(0.,Ld.y),vec3(400.));
    // ---- sky reflection ----
    // At grazing angles the visible facets lean toward the viewer (projected-area weighting + masking), so the
    // effective reflector tilts up and sees higher, greyer sky.
    float sig=sqrt(max(cov.x+cov.y,1e-6)*.5);
    vec3 vh=normalize(vec3(V.x,0.,V.z)+vec3(1e-5,0.,0.));
    float sigV=sqrt(max(vh.x*vh.x*cov.x+vh.z*vh.z*cov.y+2.*vh.x*vh.z*cov.z,1e-6));
    float aV=max(V.y,1e-3)/max(sqrt(1.-V.y*V.y),1e-3)/(1.4142*sigV);
    vec3 nV=normalize(nrm+vh*(.32*sigV*(1.-smoothstep(0.,2.5,aV))));
    vec3 R=reflect(-V,nV);R.y=abs(R.y)*.4+max(R.y,0.)*.6;R=normalize(R);
    // (The probe's prefiltered mips by GGX roughness: a reflected lobe about 2 sigma wide.)
    vec3 refl=eoSky(R,clamp(sqrt(sig),0.,1.));
    // Fresnel from a partly smoothed normal: the long-wave facet plus the grazing statistics of everything finer.
    float Fr=eoFresnel(max(dot(normalize(mix(nrm,vec3(0.,1.,0.),.45)),V),0.));
    // ---- water body: upwelling scatter + backlit subsurface glow ----
    vec3 ambient=skyUp*1.3+skyN*.5;
    vec3 body=eoBody*(skyHemi*1.6+sunE*max(Ld.y,0.)*.8);
    float crest=clamp((eoHeight-.05)/.9,0.,1.),toSun=max(dot(Ld,-V),0.),thin=pow(clamp(.5-.5*dot(Ld,nrm),0.,1.),3.);
    body+=eoSss.rgb*sunE*(eoSss.w*crest*crest*pow(toSun,4.)*thin*exp(-dist/600.));
    // ---- foam ----
    // persistent foam from the world-space clipmaps (near: fine, far: coarse), plus instantaneous crest foam
    // from the per-pixel Jacobian beyond them
    vec2 d0=abs(xz-eoFoamCenter.xy),d1=abs(xz-eoFoamCenter.zw);
    float w0=1.-smoothstep(.30*${WEB_OCEAN_FOAM_LEVELS[0]}.,.45*${WEB_OCEAN_FOAM_LEVELS[0]}.,max(d0.x,d0.y));
    float w1=1.-smoothstep(.30*${WEB_OCEAN_FOAM_LEVELS[1]}.,.45*${WEB_OCEAN_FOAM_LEVELS[1]}.,max(d1.x,d1.y));
    vec4 fwl=mix(texture(eoFoam,vec3(xz/${WEB_OCEAN_FOAM_LEVELS[1]}.,1.)),texture(eoFoam,vec3(xz/${WEB_OCEAN_FOAM_LEVELS[0]}.,0.)),w0)*w1*eoFoamReady;
    float fresh=clamp((eoFoamShade.x-eoJ)*eoFoamShade.y,0.,1.);
    float cover=clamp((max(fwl.r,fresh*(1.-w1*.7))+fwl.g*.6)*eoFoamShade.z,0.,1.5);
    // aged foam breaks into wind-aligned streaks; fresh crest foam stays dense
    vec2 ws=vec2(dot(xz,eoWind),dot(xz,vec2(-eoWind.y,eoWind.x)));
    float streak=texture(eoFoam,vec3(ws*vec2(.035,.11),${DETAIL})).a;
    cover*=mix(smoothstep(.25,.75,streak)*1.5,1.,clamp(fwl.g*2.+fresh,0.,1.));
    float pat=eoDetailAt(xz*.23+vec2(.013,0.)*eoTime).r*.78+eoDetailAt(xz*.71+vec2(.37,.71)).g*.22;
    float fw=fwidth(pat)+.03,soft=.04+.14*(1.-clamp(cover,0.,1.));
    // soft threshold: thin foam is a translucent film, dense foam is opaque white with crisp edges
    float foamMask=clamp(smoothstep(1.-cover-fw-soft,1.-cover+fw+soft,pat)*smoothstep(0.,.5,cover),0.,1.)*(.68+.32*smoothstep(.3,.9,cover));
    foamMask=max(foamMask,smoothstep(.35,.9,fwl.g)*smoothstep(.25,.6,pat+.25)*.95);
    // submerged bubbles brighten and tint the water just beneath foam
    body+=eoSss.rgb*(sunE*.05+ambient*.35)*clamp(cover,0.,1.)+vec3(.10,.32,.30)*skyUp*fwl.g*.35;
    vec3 foamAlb=vec3(.82,.87,.92)*(.78+.3*eoDetailAt(xz*1.9+vec2(.21,.53)).g);
    // foam scatters light from the whole hemisphere (a less saturated ambient); grazing sun is largely
    // self-shadowed by its lumpy micro-structure
    vec3 foamAmb=skyHemi+skyN*.3,foamAmbN=mix(foamAmb,vec3(dot(foamAmb,vec3(.2126,.7152,.0722))),.85);
    vec3 foamLit=foamAlb*(sunE*max(dot(nrm,Ld),0.)*.318*.5+foamAmbN*1.55);
    opticalWater=mix(opticalWater,body*(1.-Fr)+refl*Fr+spec,eoDeep);
    // (A sheet takes the sea's foam only where it has flattened into the sea, wave-body-foam.ts: anywhere a wave still
    // stands, its shoulder tapering down the line too, it lay in flat white blotches.)
    eoAuditFoam=foamMask*.95*max(eoDeep,eoFoamW)${displace?'':'*'+seaFoamOnSheetGLSL()};
    opticalWater=mix(opticalWater,foamLit,eoAuditFoam);
   }
   ${late}`);
}
