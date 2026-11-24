import {seabedGLSL} from './seabed-glsl';
import {RAIN_SURFACE_GLSL} from './rain-surface';
import {IMPACT_RINGS_GLSL} from './impact-rings';
/** Clearwater-derived optical detail. Copyright (c) 2026 Lumaris, MIT.
 * Adapted for Breakwater's folded wave and location-specific seabed.
 * See THIRD_PARTY_NOTICES/Clearwater.md. */
/** ?waterSkips=0 compiles the water as it was before Nov 10 2026, every ripple, seabed and foam pattern read at every
 * pixel (CW_NO_SKIPS; water.ts reads it too), to compare pictures and frame times by page loads. */
const CW_QUERY=typeof location!=='undefined'?new URLSearchParams(location.search):undefined;
/** ?bedFade= sets it (0: every bed drawn in full). */
const CW_BED_FADE=Number(CW_QUERY?.get('bedFade')??.004);
const CW_COMPARE=`#define CW_BED_FADE ${CW_BED_FADE.toFixed(5)}\n`+(CW_QUERY?.get('waterSkips')==='0'?'#define CW_NO_SKIPS\n':'')+(CW_QUERY?.get('waterNoise')==='sin'?'#define WATER_SIN_HASH\n':'');
export const clearwaterSamplingGLSL=CW_COMPARE+`
// Reads a blend takes none of aren't made (Nov 10 2026: at Temae the seabed's were 40% of the GPU's frame). Where a
// blend's weight is exactly 0 or 1 it returns the other side's bits whatever the skipped side holds, so only the side
// CW_NEED asks for is read: the same picture. Every skippable read takes its footprint (dx, dy) from the caller, worked
// out for every pixel: a derivative taken inside a branch only some pixels enter is undefined along the branch's edge.
#ifdef CW_NO_SKIPS
#define CW_NEED(c) true
#else
#define CW_NEED(c) (c)
#endif
uniform sampler2D cwSurface;
uniform float cwGain;
const float CW_PATCH=4.6;
vec4 cwFilteredGrad(vec2 uv,vec2 dx,vec2 dy){
 vec2 ts=vec2(textureSize(cwSurface,0)),p=uv*ts-.5,f=fract(p);p=floor(p);
 vec2 f2=f*f,f3=f2*f;
 vec2 w0=(-f3+3.*f2-3.*f+1.)/6.,w1=(3.*f3-6.*f2+4.)/6.;
 vec2 w2=(-3.*f3+3.*f2+3.*f+1.)/6.,w3=f3/6.;
 vec2 g0=w0+w1,g1=w2+w3,h0=(w1/g0-.5+p)/ts,h1=(w3/g1+1.5+p)/ts;
 return (textureGrad(cwSurface,vec2(h0.x,h0.y),dx,dy)*g0.x+textureGrad(cwSurface,vec2(h1.x,h0.y),dx,dy)*g1.x)*g0.y
      +(textureGrad(cwSurface,vec2(h0.x,h1.y),dx,dy)*g0.x+textureGrad(cwSurface,vec2(h1.x,h1.y),dx,dy)*g1.x)*g1.y;
}
vec4 cwFiltered(vec2 uv){
 // Preserve the original footprint through the cubic lookup so distant
 // mip levels retain slope energy instead of turning into sparkling pixels.
 return cwFilteredGrad(uv,dFdx(uv),dFdy(uv));
}
// (Hash value noise: no sampler, as the water shaders sit at the 16 texture units.)
#ifdef WATER_SIN_HASH
float cwHash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
#else
float cwHash(vec2 q){vec3 p3=fract(vec3(q.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
#endif
float cwNoise(vec2 q){vec2 i=floor(q),f=fract(q);f*=f*(3.-2.*f);
 return mix(mix(cwHash(i),cwHash(i+vec2(1.,0.)),f.x),mix(cwHash(i+vec2(0.,1.)),cwHash(i+1.),f.x),f.y);}
/** The ripple patch without its repeat (the user, Oct 24, of Angourie's 600 mm Carpark view: "make this view look less
 * like the oceans one big repeated tile pattern"; through that lens the 4.6 m patch repeated ~10 times across the
 * frame). A slow warp drifts it (m: period, share of the patch), and each stretch of sea a patch or so across reads it
 * at its own offset: a slow noise steps from one offset to the next, blended across each step (Quilez's texture
 * repetition, technique 3), its slopes mixed so as to keep their spread. x: noise period (m), y: steps across it,
 * z: half the blended share of a step; w: warp period (m). */
const vec4 CW_UNTILE=vec4(38.,6.,.2,27.);
const float CW_UNTILE_WARP=.45;
/** Where far ripples settle into a sheen (cwDetail): from x m to y m from the eye, down to z of their slope. */
const vec3 CW_FAR=vec3(150.,420.,.45);
vec4 cwUntiled(vec2 p){
 vec2 warp=vec2(cwNoise(p/CW_UNTILE.w),cwNoise(p/CW_UNTILE.w+5.3))-.5,uv=p/CW_PATCH+warp*CW_UNTILE_WARP;
 float k=cwNoise(p/CW_UNTILE.x+11.7)*CW_UNTILE.y,i=floor(k),t=smoothstep(.5-CW_UNTILE.z,.5+CW_UNTILE.z,fract(k));
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 vec4 a=vec4(0.),b=vec4(0.);
 if(CW_NEED(t<1.))a=cwFilteredGrad(uv+sin(vec2(3.,7.)*i),dx,dy);
 if(CW_NEED(t>0.))b=cwFilteredGrad(uv+sin(vec2(3.,7.)*(i+1.)),dx,dy);
 float wa=1.-t,wb=t,n=inversesqrt(wa*wa+wb*wb);
 return vec4((a.xyz*wa+b.xyz*wb)*n,a.w*wa+b.w*wb);
}
/** Far off the sea varies as a real one does (the user, Oct 24: untiled, it "still looks mathematically repeating":
 * every stretch of it had the same ripples, the same way, as busy). A second, longer field of ripples (x times the patch)
 * crosses the first at y radians, the two sharing its spread, and the wind's gusts and slicks (z m across, w times as
 * long along x) roughen and calm it in patches. Eased in from CW_VARIED_NEAR.x to .y m from the eye: the water round
 * the rider reads as before. */
const vec4 CW_VARIED=vec4(1.618,.44,70.,2.2);
const vec2 CW_VARIED_NEAR=vec2(40.,160.);
vec3 cwDetail(vec2 p,float distanceToEye){
 const mat2 M=mat2(.8,-.6,.6,.8);
 vec4 a=cwUntiled(p),b=cwFiltered(M*p/(CW_PATCH*.41)+.37);
 vec2 main=a.yz;float mainVar=max(a.w-dot(a.yz,a.yz),0.),gust=1.;
 // (Its footprint taken here, outside the branch: derivatives inside one that differs across a pixel quad are undefined.)
 const mat2 R=mat2(.9048,.4259,-.4259,.9048);
 vec2 warp=vec2(cwNoise(p/31.+2.7),cwNoise(p/31.+8.9))-.5,uv2=R*p/(CW_PATCH*CW_VARIED.x)+.29+warp*.35,dx2=dFdx(uv2),dy2=dFdy(uv2);
 float varied=smoothstep(CW_VARIED_NEAR.x,CW_VARIED_NEAR.y,distanceToEye);
 if(varied>0.){
  vec4 a2=cwFilteredGrad(uv2,dx2,dy2);
  // (.78 and .62: their squares sum to about 1, so the two together are as rough as the one.)
  main=mix(main,.78*a.yz+.62*transpose(R)*a2.yz,varied);
  mainVar=mix(mainVar,.61*mainVar+.38*max(a2.w-dot(a2.yz,a2.yz),0.),varied);
  vec2 q=p/CW_VARIED.z;q.x/=CW_VARIED.w;
  float n=.65*cwNoise(q+3.3)+.35*cwNoise(p/23.+9.1);
  gust=mix(1.,.4+1.1*smoothstep(.2,.8,n),varied);
 }
 const mat2 M2=mat2(.28,.96,-.96,.28);
 vec4 c=cwFiltered(M2*p/(CW_PATCH*.13)+.71);
 float fine=.13*exp(-distanceToEye*.18);
 vec2 slope=(main+.10*transpose(M)*b.yz+fine*transpose(M2)*c.yz)*cwGain*gust;
 float variance=mainVar+.01*max(b.w-dot(b.yz,b.yz),0.);
 variance+=fine*fine*max(c.w-dot(c.yz,c.yz),0.);
 variance*=cwGain*cwGain*gust*gust;
 // Far off (a long lens's sea, Angourie's Carpark view a few hundred metres down) the ripples settle into the sheen
 // they average to: each mirrored a strip of the pale sky, and the sea read as white streaks over the blue. Their
 // spread goes into the roughness, so the sea keeps its brightness without the pattern.
 float keep=mix(1.,CW_FAR.z,smoothstep(CW_FAR.x,CW_FAR.y,distanceToEye));
 variance+=(1.-keep*keep)*dot(slope,slope);
 return vec3(slope*keep,variance);
}
`;
export const clearwaterOpticsGLSL=clearwaterSamplingGLSL+`
uniform float cwEnabled;
${IMPACT_RINGS_GLSL}
/** 0-1: lines down the wave's face (wave.ts faceLines: a big wall's, Waimea's; Beran's wind-blasted reef). */
uniform float cwFaceLines;
/** V6 · Reef's face lines (reef-look.ts reefFaceUniform): their spacing scale, how far ahead of the curl they leave its
 * ceiling and lip (m), how much of them stays on the low face in the tube, and on (w 1; 0: drawn as before). */
uniform vec4 cwReefFace;
/** 0-1: how far the fine ripple detail calms on the wave's face, roof and lip (wave.ts FACE_GLASS). */
uniform float cwFaceCalm;
/** 0-1+: trade-wind chop on the face and the sea (trade-winds.ts surfZoneChop: Beran's ever-present trades). */
uniform float cwChop;
/** 0-1: rain falling on the water (the weather's rain: rain-surface.ts); cwRainSpeck its impact stipple here. */
uniform float cwRain;
float cwRainSpeck=0.,cwRainRough=0.;
${RAIN_SURFACE_GLSL}
uniform sampler2D cwCaustics,cwFarCaustics;
// The scene's own reflection (water-probe.ts), in the material's own environment map: its sky and clouds, the
// coast and the distant islands. (No sampler of its own: the water shaders sit at the 16 texture units.)
uniform float cwProbeOn;
// The surfer mirrored about the water's plane at the board (surfer-mirror.ts).
uniform sampler2D cwMirror;uniform float cwMirrorOn;uniform mat4 cwMirrorMatrix;uniform vec3 cwMirrorCenter;
uniform vec3 cwSunDirection;
uniform vec3 cwRegion;
float cwFresnel(float ci){
 ci=clamp(ci,0.,1.);float n=1.3335,ct=sqrt(max(0.,1.-(1.-ci*ci)/(n*n)));
 float rs=(ci-n*ct)/(ci+n*ct),rp=(n*ci-ct)/(n*ci+ct);
 return .5*(rs*rs+rp*rp);
}
/** A rough sea's mean reflectance over its visible facets (Bruneton, Neyret and Holzschuch 2010): the
 * facets that would mirror the pale sky at a low angle are the ones hidden behind the chop, so a wind sea
 * reads deep blue, not silver. sigma: the slopes' spread. */
float cwMeanFresnel(float ci,float sigma){
 return pow(1.-clamp(ci,0.,1.),5.*exp(-2.69*sigma))/(1.+22.7*pow(sigma,1.5));
}
/** 0-1: how far the open sea here is a rough wind sea (water model D's trade sea sets it). */
float cwSeaRough=0.;
vec3 cwNormal(vec3 N,vec3 P,vec2 uv,vec2 slope){
 vec3 sx=dFdx(P),sy=dFdy(P),r1=cross(sy,N),r2=cross(N,sx);
 float det=dot(sx,r1);if(abs(det)<1e-20)return N;
 // A unit tangent frame keeps ripple slope in metres on a vertical face,
 // rather than amplifying/compressing it with the folded mesh UV scale.
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 // Remove the pixel footprint before testing the frame. Otherwise close-up
 // water drops all ripple detail at a hard screen-resolution-dependent edge.
 vec3 U=(dx.x*r1+dy.x*r2)/det,W=(dx.y*r1+dy.y*r2)/det;
 if(dot(U,U)<1e-12||dot(W,W)<1e-12)return N;
 U=normalize(U);W-=U*dot(U,W);
 if(dot(W,W)<1e-12)return N;
 return normalize(N-U*slope.x-normalize(W)*slope.y);
}
float cwHighlight(vec3 N,vec3 V,vec3 L,float variance){
 float nv=max(.02,dot(N,V)),nl=max(0.,dot(N,L));
 vec3 H=normalize(V+L);float nh=max(0.,dot(N,H)),c2=max(nh*nh,1e-4);
 float a2=.00012+1.2*variance;
 float D=exp(-(1.-c2)/(c2*a2))/(3.14159265*a2*c2*c2);
 float vis=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5);
 float spec=D*vis*cwFresnel(max(dot(H,V),0.))*nl;
 return min(spec,320.);
}
vec3 cwReefLight(vec2 worldXZ,float depth){
 vec2 uv=(worldXZ-cwRegion.xy)/cwRegion.z+.5;
 float edge=1.-smoothstep(.30,.47,max(abs(uv.x-.5),abs(uv.y-.5)));
 vec3 energy=texture2D(cwCaustics,clamp(uv,.001,.999)).rgb;
 vec3 sunRay=refract(-cwSunDirection,vec3(0.,1.,0.),1./1.3335);
 vec2 shift=sunRay.xz*depth/max(.1,-sunRay.y);
 vec3 farEnergy=texture2D(cwFarCaustics,(worldXZ-shift)/CW_PATCH,1.).rgb;
 vec3 projected=mix(farEnergy,energy,edge);
 return mix(vec3(1.),clamp(projected,vec3(.04),vec3(24.)),1.-smoothstep(14.,24.,depth));
}
`;
/** Insert after the shared reef and sky declarations. All distances are metres;
 * only the B branch calls this, leaving A's palette and foam expressions intact. */
export const clearwaterWaterGLSL=seabedGLSL+`
uniform sampler2D cwBedMap,cwSandMap,cwRockMap;
vec4 cwBedAt(vec2 p){
 vec2 uv=reefUV(vec2(p.x*reefShape.z,p.y));
 vec4 bed=texture2D(reefMap,clamp(uv,0.,1.));
 float inside=reefInside(uv)*reefShape.x;
 bed.a=mix(-40.,bed.a*56.-40.,inside);
 bed.rgb=mix(vec3(.14,.16,.12),bed.rgb,inside);
 if(reefBottom.y>.5)bed.a=-wavePoolDepth((reefPoolInverse*vec4(p.x,0.,p.y,1.)).xz);
 return bed;
}
vec3 cwPebbles(vec2 p,float scale,out float height){
 vec2 uv=p/(.78*scale),dx=dFdx(uv),dy=dFdy(uv);
 float l=noise(p*.85)*8.,ia=floor(l),f=fract(l);
 vec3 a=textureGrad(cwBedMap,uv+sin(vec2(3.,7.)*ia),dx,dy).rgb;
 vec3 b=textureGrad(cwBedMap,uv+sin(vec2(3.,7.)*(ia+1.)),dx,dy).rgb;
 vec3 stone=mix(a,b,smoothstep(.2,.8,f-.1*dot(a-b,vec3(1.))));
 height=dot(stone,vec3(.3,.55,.15));
 return stone;
}
/** Coral reefs: cwBedMap is the living-reef bed (about 4.5 m of reef per
 * tile). Two scales, each re-offset over a few metres by noise, so colonies,
 * rubble and sand pockets never line up into a visible grid. */
// (dx, dy: q's change to the next pixel across and down; likewise every bed below.)
vec3 cwCoralLayer(vec2 q,float scale,vec2 dx,vec2 dy){
 vec2 uv=q/scale;dx/=scale;dy/=scale;
 float l=noise(q*1.3/scale)*6.,ia=floor(l),f=fract(l),t=smoothstep(.25,.75,f);
 vec3 a=vec3(0.),b=vec3(0.);
 if(CW_NEED(t<1.))a=textureGrad(cwBedMap,uv+sin(vec2(3.,7.)*ia),dx,dy).rgb;
 if(CW_NEED(t>0.))b=textureGrad(cwBedMap,uv+sin(vec2(3.,7.)*(ia+1.)),dx,dy).rgb;
 return mix(a,b,t);
}
vec3 cwCoralBed(vec2 p,vec2 dx,vec2 dy,out float height){
 float w=smoothstep(.40,.66,fbm(p*.06+21.));
 vec3 near=vec3(0.),far=vec3(0.);
 if(CW_NEED(w<1.))near=cwCoralLayer(p,4.6,dx,dy);
 if(CW_NEED(w>0.))far=cwCoralLayer(p.yx*vec2(-1.,1.)+17.,11.3,dx.yx*vec2(-1.,1.),dy.yx*vec2(-1.,1.));
 vec3 c=mix(near,far,w);
 height=dot(c,vec3(.3,.55,.15))*2.4;
 return c;
}
/** Sand: cwSandMap is the user's beach-sand photo as a neutral detail map
 * (linear mean .5), about 1.3 m per tile, coloured by the location's sand
 * (reefSandColor). Two scales re-offset by noise so the photo never repeats
 * visibly, under wave-formed ripples: crests roughly parallel to the beach,
 * wandering and breaking into patches, as an underwater sand bottom looks. */
vec3 cwSandLayer(vec2 q,float scale,vec2 dx,vec2 dy){
 vec2 uv=q/scale;dx/=scale;dy/=scale;
 float l=noise(q*1.1/scale)*6.,ia=floor(l),f=fract(l),t=smoothstep(.25,.75,f);
 vec3 a=vec3(0.),b=vec3(0.);
 if(CW_NEED(t<1.))a=textureGrad(cwSandMap,uv+sin(vec2(3.,7.)*ia),dx,dy).rgb;
 if(CW_NEED(t>0.))b=textureGrad(cwSandMap,uv+sin(vec2(3.,7.)*(ia+1.)),dx,dy).rgb;
 return mix(a,b,t);
}
vec3 cwSandBed(vec2 p,vec2 dx,vec2 dy,out float height){
 float coarse=smoothstep(.38,.68,fbm(p*.08+5.));
 vec3 fineSand=vec3(0.),coarseSand=vec3(0.);
 if(CW_NEED(coarse<1.))fineSand=cwSandLayer(p,1.3,dx,dy);
 if(CW_NEED(coarse>0.))coarseSand=cwSandLayer(p.yx*vec2(-1.,1.)+11.,3.4,dx.yx*vec2(-1.,1.),dy.yx*vec2(-1.,1.));
 vec3 tex=mix(fineSand,coarseSand,coarse)*2.;
 vec2 w=p+vec2(fbm(p*.06),fbm(p*.06+9.))*5.;
 float crest=.5+.5*sin(dot(w,vec2(.22,.975))*7.6+2.4*noise(w*.3));
 float field=smoothstep(.3,.62,fbm(w*.09+3.));
 float ripple=crest*crest*(3.-2.*crest)*field;
 // Lighter sand on the crests, heavier grains and the odd shell grit settle in the troughs.
 float patchy=.86+.28*fbm(p*.025+1.);
 height=.26+.42*ripple+.25*(dot(tex,vec3(.3,.55,.15))-1.);
 return reefSandColor*tex*(.9+.16*ripple)*patchy;
}
/** Cobble bottoms (Lowers): cwBedMap is river cobbles (cobble-bed.jpg, the stones on its beach), about 4.6 m
 * per tile as on the beach, with a coarser layer of bigger stones and boulders (about 8.5 m per tile) across broad
 * patches. Each layer is re-offset over a few metres by noise, the taller stone winning where two offsets meet,
 * so the stones never ghost or line up into a grid; wetted dark under a brown-olive film of algae. */
vec3 cwCobbleLayer(vec2 q,float scale,vec2 dx,vec2 dy){
 vec2 uv=q/scale;dx/=scale;dy/=scale;
 float l=noise(q*1.2/scale)*6.,ia=floor(l),f=fract(l);
 vec3 a=textureGrad(cwBedMap,uv+sin(vec2(3.,7.)*ia),dx,dy).rgb;
 vec3 b=textureGrad(cwBedMap,uv+sin(vec2(3.,7.)*(ia+1.)),dx,dy).rgb;
 return mix(a,b,smoothstep(.35,.65,f+dot(b-a,vec3(.3,.55,.15))*1.5));
}
vec3 cwCobbleBed(vec2 p,vec2 dx,vec2 dy,out float height){
 float bigShare=smoothstep(.5,.62,fbm(p*.05+31.));
 vec3 small=vec3(0.),big=vec3(0.);
 if(CW_NEED(bigShare<1.))small=cwCobbleLayer(p,4.6,dx,dy);
 if(CW_NEED(bigShare>0.))big=cwCobbleLayer(p.yx*vec2(-1.,1.)+23.,8.5,dx.yx*vec2(-1.,1.),dy.yx*vec2(-1.,1.));
 vec3 tex=mix(small,big,bigShare);
 height=.04+.5*smoothstep(.05,.3,dot(tex,vec3(.3,.55,.15)));
 return tex*mix(vec3(.46,.46,.41),vec3(.38,.41,.31),fbm(p*.13+8.));
}
/** Rock reef (J-Bay's patches): cwRockMap is the user's porous reef-rock photo
 * as a neutral detail map, about 2.4 m per tile at two scales, darkened to wet
 * rock with a little weed-brown variation across the patches. */
vec3 cwRockBed(vec2 p,vec2 dx,vec2 dy,out float height){
 vec2 q=p*vec2(.93,1.07);dx*=vec2(.93,1.07);dy*=vec2(.93,1.07);
 vec2 uv=q/2.4;
 float l=noise(q*.46)*6.,ia=floor(l),f=fract(l),t=smoothstep(.25,.75,f),farShare=smoothstep(.35,.7,fbm(p*.07+13.));
 vec3 a=vec3(0.),b=vec3(0.),far=vec3(0.);
 if(CW_NEED(farShare<1.&&t<1.))a=textureGrad(cwRockMap,uv+sin(vec2(3.,7.)*ia),dx/2.4,dy/2.4).rgb;
 if(CW_NEED(farShare<1.&&t>0.))b=textureGrad(cwRockMap,uv+sin(vec2(3.,7.)*(ia+1.)),dx/2.4,dy/2.4).rgb;
 vec3 near=mix(a,b,t);
 vec2 uv2=q.yx*vec2(-1.,1.)/5.6+.37;
 if(CW_NEED(farShare>0.))far=textureGrad(cwRockMap,uv2,dx.yx*vec2(-1.,1.)/5.6,dy.yx*vec2(-1.,1.)/5.6).rgb;
 vec3 tex=mix(near,far,farShare)*2.;
 height=.3+.55*clamp(dot(tex,vec3(.3,.55,.15))-.55,0.,1.);
 vec3 rock=mix(vec3(.13,.12,.1),vec3(.15,.13,.08),fbm(p*.11+4.));
 return rock*tex;
}
vec3 cwWater(vec3 P,vec3 N,vec3 V,float variance){
 const float CW_PI=3.14159265;
 // Filter unresolved slopes into the specular lobe, not isolated fireflies.
 vec3 ndx=dFdx(N),ndy=dFdy(N);
 variance+=.25*(dot(ndx,ndx)+dot(ndy,ndy));
 float nv=dot(N,V);if(nv<.02)N=normalize(N+V*(.02-nv));
 vec3 ray=refract(-V,N,1./1.3335);
 float travel=max(.1,P.y-cwBedAt(P.xz).a)/max(.12,-ray.y);
 vec3 hit=P+ray*travel;
 for(int i=0;i<3;i++){
  travel=clamp((P.y-cwBedAt(hit.xz).a)/max(.12,-ray.y),.1,160.);
  hit=P+ray*travel;
 }
 vec4 bed=cwBedAt(hit.xz);
 float depth=max(.1,P.y-bed.a),h,h2;
 vec3 sunT=refract(-skySun,vec3(0.,1.,0.),1./1.3335);
 float sunCos=max(.12,-sunT.y),Ts=1.-cwFresnel(max(.0,skySun.y));
 // (Under a cloud's shadow the sun is gone from all of it: cloud-shadow.ts.)
 float cloudSunP=cloudShadowWater(P);
 vec3 sunPower=skyCloud*6.*weatherSun*cloudSunP*smoothstep(.0,.12,skySun.y);
 vec3 skyIrr=skyAmbient(.35)*2.5;
 // Absorption and scattering are separate: clear reef shallows transmit the
 // bottom, deep water builds its own colour over the actual refracted path.
 vec3 absorption=mix(vec3(.30,.070,.050),vec3(.40,.074,.088),step(1.5,reefBottom.x));
 vec3 scatter=mix(vec3(.025,.047,.055),vec3(.028,.052,.068),step(1.5,reefBottom.x));
 // The wave pool: a tropical lagoon's turquoise over its pale floor, though it is barely a metre deep
 // (red taken out strongly, a little green), so it reads as island water rather than a white tank.
 if(reefBottom.y>.5){absorption=vec3(1.,.15,.085);scatter*=.45;}
 // Water model C (photographic): open-ocean water's own optics (Kelingking's per-metre absorption
 // and backscatter, close to pure sea water: very clear, so the bed shows through the shallows and
 // the deep fills in navy), with sand stirred up in the shallows by the surf: milky turquoise.
 float cwChurn=0.;
 if(realSea>.5&&reefBottom.y<.5){
  // (Only the shallows churn: no pattern worked out over deeper water.)
  cwChurn=smoothstep(3.2,.5,depth);
  if(CW_NEED(cwChurn>0.))cwChurn=cwChurn*(.45+.55*fbm(hit.xz*.035+vec2(weatherTime*.01,0.)))*.4;
  // Fine sand held in the water (reefSilt, Snapper's): it scatters blue-green light back and dims the bed.
  absorption=vec3(.30,.064,.045)+cwChurn*vec3(.02,.04,.08)+reefSilt*vec3(.15,.14,.115);
  scatter=vec3(.004,.0045,.0085)+cwChurn*.1+reefSilt*vec3(.01,.036,.082);
  // A Pacific reef's white coral sand held in its shallow water (reefTurquoise, Temae's): green-blue light
  // scattered back where the bed is near, the shallows and the faces standing over the reef turquoise.
  float cwTurq=reefTurquoise*smoothstep(24.,4.,depth);
  absorption.r+=cwTurq*.04;scatter+=cwTurq*vec3(.004,.04,.046);
  // Clear, deep blue ocean water (reefOcean, Beran's): more blue light scattered back, the faces and the sea a
  // vivid royal blue rather than navy, cyan-turquoise where it is thin.
  scatter+=reefOcean*vec3(.0004,.0065,.024);absorption.g-=reefOcean*.012;
  // Green coastal water (reefCoastal, Lowers'): plankton and fine silt. Plankton takes out the blue and the red, so
  // light through a thin lip comes out sea green; the silt scatters back near-grey, so the faces read dark slate
  // teal and the sea steel blue under a hazy sky (the user's Lowers photos), and the bed goes in a couple of metres.
  absorption+=reefCoastal*vec3(.2,.236,.37);scatter+=reefCoastal*vec3(.03,.031,.027);
 }
 vec3 extinction=absorption+scatter;
 // A bed too deep or too mirrored-over to show isn't drawn in detail (Nov 10 2026; Snapper's sand was most of its
 // frame under a face and a sheen that showed none of it). bedShows: the most any of the bed's colour can add to the
 // pixel (its light down and back up the water's path, under the surface's reflection; the caustics at their
 // brightest). Under CW_BED_FADE the bed takes its mean colour: the picture moves by less than that times how far the
 // bed's pattern strays from its mean, under a shade of the screen's 255. (0: every bed in full, as before.)
 vec3 TvBed=exp(-extinction*travel);
 float causMost=mix(1.,24.,1.-smoothstep(14.,24.,depth)),FBed=cwSeaRough>0.?0.:cwFresnel(max(0.,dot(N,V)));
 vec3 bedLit=(sunPower*Ts*exp(-extinction*depth/sunCos)*causMost*sunCos+skyIrr*exp(-(absorption+.4*scatter)*depth*1.25)
  +skyCloud*seabedLift.x*weatherSun*cloudSunP*exp(-extinction*depth*.8)*(.55+.45*causMost))*TvBed/CW_PI*(1.-FBed*seabedLift.y);
 bool bedShows=max(bedLit.r,max(bedLit.g,bedLit.b))>=CW_BED_FADE;
 float broad=.5;
 vec3 albedo;
 // (A second bed that a mix takes none of isn't worked out either, CW_NEED: most of the coral shows no sand.)
 vec2 hitDx=dFdx(hit.xz),hitDy=dFdy(hit.xz);
 if(reefBottom.y>.5){
  // (Only the pool's floor reads the pebbles' relief: every other bed sets its own.)
  broad=fbm(hit.xz*.21+40.);
  cwPebbles(hit.xz,1.,h);cwPebbles(hit.zx*vec2(-1.,1.)+5.3,1.7,h2);
  h=mix(h,h2,smoothstep(.45,.62,broad));
  // The wave pool's floor: smooth troweled concrete poured in large panels (as real wave pools are), not
  // tiles: pale sandy concrete (the water above turns it lagoon turquoise) with soft mottling and trowel
  // grain, thin joints every 12 m by 9 m that fade out with distance before they can shimmer.
  vec2 pool=(reefPoolInverse*vec4(hit,1.)).xz;
  float mottle=fbm(pool*.11+7.)*.6+fbm(pool*.9-3.)*.4,trowel=noise(vec2(pool.x*2.2+pool.y*.7,pool.y*9.));
  vec2 toJoint=vec2(6.,4.5)-abs(fract(pool/vec2(12.,9.))-.5)*vec2(12.,9.);
  float d=min(toJoint.x,toJoint.y),w=fwidth(d),joint=(1.-smoothstep(.015,.015+1.5*w,d))*(1.-smoothstep(.05,.3,w));
  albedo=vec3(.58,.58,.52)*(.9+.14*mottle+.05*trowel)*(1.-.28*joint);
 }else if(reefBottom.x>1.5){
  // Living coral reef (cwCoralBed) with pale sand pockets between the colonies;
  // keep the location's broad bottom variation from the reef map. Each break has
  // its own reef (reefCoral, seabed-coral.ts): its own pattern, how much sand,
  // basalt lava rock under Oahu's coral, bleached dead coral on Nias's platform.
  vec2 rq=hit.xz+reefCoral.x*vec2(37.,-23.);
  float relief;vec3 reef;
  // (Out of sight: the reef photo's mean colour, its top mip, and none of the lava or sand between.)
  if(bedShows){broad=fbm(hit.xz*.21+40.);reef=cwCoralBed(rq,hitDx,hitDy,relief);}
  else{reef=textureLod(cwBedMap,vec2(.5),16.).rgb;relief=dot(reef,vec3(.3,.55,.15))*2.4;}
  h=relief;
  if(bedShows&&reefCoral.z>0.){
   // Lava ledges with coral between them: about 70% lava at Pipeline, half at Sunset.
   float lavaShare=smoothstep(.52,.68,fbm(rq*.06+2.)+(reefCoral.z-.5)*.5);
   float lavaRelief=0.;vec3 lava=vec3(0.);
   if(CW_NEED(lavaShare>0.))lava=cwRockBed(rq,hitDx,hitDy,lavaRelief)*vec3(.82,.88,.92);
   reef=mix(reef,lava,lavaShare);h=mix(h,lavaRelief,lavaShare);
  }
  if(reefCoral.w>0.)reef=mix(reef,vec3(dot(reef,vec3(.3,.55,.15)))*vec3(1.1,1.,.84)*1.2,reefCoral.w*.7);
  // A shoaling reef's pale flat (the reef map brighter than living coral there: reef-topography.ts reefShoal):
  // bleached coral heads with white coral sand between them, the light aqua of a Pacific reef gone shallow.
  float paleFlat=smoothstep(.2,.36,dot(bed.rgb,vec3(.3,.55,.15)));
  // (Only a little bleached: dark heads on white sand give the shallows their contrast.)
  reef=mix(reef,vec3(dot(reef,vec3(.3,.55,.15)))*vec3(1.08,1.,.86)*1.35,paleFlat*.22);
  float pocketLo=.70+.12*(1.-reefCoral.y)-.24*paleFlat;
  // (No pocket on a tall colony, whatever the pocket pattern says there: it isn't worked out.)
  float pocket=bedShows?1.-smoothstep(.45+.15*paleFlat,.6+.15*paleFlat,relief):0.;
  if(CW_NEED(pocket>0.))pocket*=smoothstep(pocketLo,pocketLo+.12,fbm(rq*.11+3.));
  float sandRelief=0.;vec3 pocketSand=vec3(0.);
  if(CW_NEED(pocket>0.))pocketSand=cwSandBed(rq,hitDx,hitDy,sandRelief);
  albedo=mix(reef*(.88+.24*broad),pocketSand,pocket*.75);h=mix(h,sandRelief,pocket*.75);
  albedo*=mix(vec3(.85),clamp(bed.rgb*3.,vec3(.55),vec3(1.15)),.30);
 }else if(reefBottom.x>.5&&reefBottom.x<.85){
  // Cobbles and boulders (Lowers), the location's sand settled in hollows between the cobble fields.
  float sandRelief=0.,cobbleRelief;vec3 bedSand=vec3(0.),cobbles=cwCobbleBed(hit.xz,hitDx,hitDy,cobbleRelief);
  float open=smoothstep(.57,.69,fbm(hit.xz*.07+5.))*.85;
  if(CW_NEED(open>0.))bedSand=cwSandBed(hit.xz,hitDx,hitDy,sandRelief);
  albedo=mix(cobbles,bedSand,open);h=mix(cobbleRelief,sandRelief,open);
 }else if(reefBottom.x>1.15&&reefBottom.x<1.5){
  // J-Bay: rock with sand pockets across about a third of the bed.
  // J-Bay: golden sand with rock-reef patches.
  // (With no sand pocket here, seabedPocket 0, the bed is the rock alone and its relief the rock's; all sand, the
  // rock still gives the loose stones' relief.)
  float sandRelief=0.,rockRelief,mixedField=fbm(hit.xz*.09+7.);vec3 bedSand=vec3(0.),bedRock=cwRockBed(hit.xz,hitDx,hitDy,rockRelief);
  if(CW_NEED(seabedPocket(mixedField)>0.))bedSand=cwSandBed(hit.xz,hitDx,hitDy,sandRelief);
  float relief;albedo=seabedRockAndSand(hit.xz,bedRock,bedSand,mixedField,relief);h=mix(sandRelief,rockRelief,smoothstep(.2,.6,relief));
 }else if(reefBottom.x>.5){
  float sandRelief=0.,rockRelief;vec3 bedSand=vec3(0.),bedRock=cwRockBed(hit.xz,hitDx,hitDy,rockRelief);float open=smoothstep(.45,.7,fbm(hit.xz*.18))*.65;
  if(CW_NEED(open>0.))bedSand=cwSandBed(hit.xz,hitDx,hitDy,sandRelief);
  albedo=mix(bedRock,bedSand,open);h=mix(rockRelief,sandRelief,open);
 }else{
  // Sand breaks: real sand all the way, no pebbles (their photo also drove the shading).
  // (Out of sight: the sand's mean, its photo's .5 doubled under mean ripples and patches.)
  if(bedShows)albedo=cwSandBed(hit.xz,hitDx,hitDy,h);else{albedo=reefSandColor*.94;h=.365;}
 }
 albedo*=bedShows?.80+.35*noise(hit.xz*.45):.975;
 float ao=mix(.62,1.,smoothstep(.01,.22,h));
 vec3 caus=cwReefLight(hit.xz+sunT.xz/sunCos*(h-.35)*.05,depth);
 vec3 Esun=sunPower*Ts*exp(-extinction*depth/sunCos)*caus*sunCos*ao;
 vec3 Esky=skyIrr*exp(-(absorption+.4*scatter)*depth*1.25)*ao;
 vec3 floorLight=albedo/CW_PI*(Esun+Esky);
 // Low sun (sunset): a warm fill so the reef still reads through the water.
 floorLight+=albedo/CW_PI*skyCloud*seabedLift.x*weatherSun*cloudSunP*exp(-extinction*depth*.8)*(.55+.45*caus)*ao;
 vec3 Tv=TvBed;
 float cosScatter=dot(-ray,sunT),g=.8;
 float phase=(1.-g*g)/(4.*CW_PI*pow(max(.01,1.+g*g-2.*g*cosScatter),1.5));
 vec3 mid=sunPower*Ts*exp(-extinction*depth*.5/sunCos)*(phase+.02)+skyIrr*exp(-absorption*depth*.6)/(4.*CW_PI);
 vec3 scatterLight=scatter/extinction*mid*(1.-Tv)*3.2;
 // The analytical single-scatter approximation needs a deep-ocean ambient
 // term once neither the sun nor the camera can see the bottom.
 scatterLight+=vec3(.003,.030,.055)*(1.-exp(-extinction*travel))*(1.-exp(-depth*.12));
 vec3 under=floorLight*Tv+scatterLight;
 if(realSea>.5&&reefBottom.y<.5){
  // The water column's own light (Gordon: reflectance F bb/(a+bb)) fills in as the bed fades
  // (Kelingking underLight), in place of the trial's brighter single-scatter estimate.
  vec3 E=sunPower*Ts*sunCos+skyIrr*.45;
  vec3 column=.3*scatter/extinction*E/CW_PI;
  under=floorLight*Tv+column*(1.-Tv*exp(-extinction*depth/sunCos));
 }
 float F=cwFresnel(max(0.,dot(N,V)));
 // A trade-wind sea: the slopes the pixel averages over, plus a 24-knot wind sea's own spread (Cox and
 // Munk: .003 + .00512 U).
 if(cwSeaRough>0.)F=mix(F,cwMeanFresnel(max(0.,dot(N,V)),sqrt(variance+.066)),cwSeaRough);
 vec3 reflectedRay=reflect(-V,N);reflectedRay.y=abs(reflectedRay.y);
 // The weather's clouds mirror only on gently sloping water. A steep face, the lip and its curtain would show them
 // sharp, as grey-white patches along the lip (user, Oct 2026, Duranbah: "can we remove those white patches on the
 // lip"; the sky's own cloud noise went for the same reason, clearwater-sky.ts). Judged on the wave's own surface, not
 // its ripples, so a rippled flat sea still mirrors the clouds.
 float cwClouds=1.;
 #ifndef FLAT_SHADED
 vec3 cwMacro=transformNormalByInverseViewMatrix(normalize(vNormal),viewMatrix);
 cwClouds=smoothstep(.6,.9,abs(cwMacro.y));
 #endif
 // (With the probe's capture in, cwProbeOn 1, the probe below replaces this sky whole, the rain's impacts on it too:
 // it isn't worked out, ~15% of the frame at Temae. Nov 10 2026.)
 #ifdef ENVMAP_TYPE_PMREM
 bool cwSkyShows=CW_NEED(cwProbeOn<1.);
 #else
 const bool cwSkyShows=true;
 #endif
 vec3 reflection=vec3(0.);
 if(cwSkyShows){
  reflection=cwSkyRadianceClouds(reflectedRay,cwClouds)*1.25;
  // Rain's impacts (rain-surface.ts): a crown is a thin sheet lit by the sky, a crater mirrors the water below it.
  if(cwRainSpeck>0.)reflection=mix(reflection,skyIrr*.4/CW_PI,cwRainSpeck);
  else if(cwRainSpeck<0.)reflection=mix(reflection,under,-cwRainSpeck);
 }
 #ifdef ENVMAP_TYPE_PMREM
 if(cwProbeOn>0.){
  // The scene mirrored (its clouds, hills, beach and islands), blurred by the slopes the pixel averages over.
  // (Its sun disc held down: the glitter below is the sun's reflection.)
  // (On steep water blurred to a sheen, like the sky's clouds above: sharp, its clouds and horizon made the patches
  // and a dark seam along the lip.)
  // (Softer again far off, as the ripples' sheen (CW_FAR): through a long lens its 256 px faces stood in blocks.)
  float probeFar=.12*smoothstep(CW_FAR.x,CW_FAR.y,length(cameraPosition-P));
  vec3 probe=min(textureLod(envMap,envMapRotation*reflectedRay,roughnessToMip(mix(.8,clamp(.05+.45*sqrt(variance)+probeFar,0.,1.),cwClouds))).rgb,vec3(5.));
  reflection=mix(reflection,probe*1.25,cwProbeOn);
 }
 #endif
 if(cwMirrorOn>0.){
  // The surfer in the water: their mirror image, rippled by the surface, only near them (the plane is the face at the board).
  vec4 mc=cwMirrorMatrix*vec4(P,1.);
  vec4 mirror=texture2D(cwMirror,mc.xy/mc.w+N.xz*.035);
  reflection=mix(reflection,mirror.rgb,clamp(mirror.a,0.,1.)*(1.-smoothstep(5.,14.,distance(P,cwMirrorCenter)))*cwMirrorOn);
 }
 // A drawn sun/moon disc widens the glitter to its angular size (softer, not a mirrored disc).
 // (Not the rain's roughness: it spread the glints into white patches. Rain-stirred water shows no mirror flashes.)
 float glint=max(variance-cwRainRough,0.)+1.6*skyDisc.x*skyDisc.x;
 #ifdef CW_SOFT_GLINT
 // (The lineup's far waves spread their glints into a sheen: lineup-waves.ts.)
 glint+=CW_SOFT_GLINT;
 #endif
 vec3 spec=sunPower*(skyDisc.z>.5?.7:1.)*cwHighlight(N,V,skySun,glint)*(1.-.5*cwRain); // moonlight glitter stays gold, not white
 return mix(under,reflection,F*seabedLift.y)+spec;
}
`;
