/** Rain on the water, after Open Water (c) 2026 Leonxlnx, MIT (THIRD_PARTY_NOTICES/open-water.md; its
 * src/fx/ripples.js and the impact stipple of src/ocean/water.js), for the Clearwater shading (models B-E):
 *  - ring waves from each drop: capillary packets ~2 cm long spreading at ~0.24 m/s and gone within a second,
 *    on five jittered cell grids so no lattice shows;
 *  - the crater of every impact, ~1 cm across, relaxing within ~60 ms (two rotated grids);
 *  - drawn only while a pixel resolves them (within a few metres); beyond, where an impact is about a pixel,
 *    a Poisson count of impacts per pixel flickers it darker (craters mirror the dim sky overhead) or brighter
 *    (crowns, a thin lit sheet); further still their energy is only roughness.
 * In the shader's surface coordinate (metres: on the wave's sheet unwrapped up the face), so the rings stay
 * round on a steep face. No textures (the water shaders sit at the 16 texture units). */
export const RAIN_SURFACE_GLSL=`
vec3 cwRainHash(vec2 p){
 vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9)));
 return fract(sin(q)*43758.5453);
}
vec2 cwRainRings(vec2 xz,float t,float cell,float life,float rain,float seed){
 vec2 p=xz/cell+seed,base=floor(p)-1.,slope=vec2(0.);
 for(int j=0;j<=2;j++)for(int i=0;i<=2;i++){
  vec2 cid=base+vec2(float(i),float(j));
  vec3 h=cwRainHash(cid+seed*7.13);
  float period=life*(1.+h.z),tt=t/period+h.x*13.7,cycle=floor(tt),tl=fract(tt)*period; // seconds since its impact
  vec3 h2=cwRainHash(cid+cycle*.618+seed);
  if(h2.z>rain)continue; // no drop here this time round
  vec2 c=(cid+.2+.6*h2.xy-seed)*cell,d=xz-c;
  float r=length(d),R=.012+.24*tl,w=.012+.03*tl,x=(r-R)/w;
  if(abs(x)>3.)continue;
  float lambda=.016+.01*tl;
  float env=exp(-x*x)*exp(-tl*2.5)*mix(.3,1.,h2.x*h2.x);
  env*=(1.-smoothstep(.9*cell,1.2*cell,r))*(1.-smoothstep(.7*period,period,tl));
  slope+=env*cos(6.2831*(r-R)/lambda)*(.22+.16*h.y)*d/max(r,1e-4);
 }
 return slope;
}
// One jittered impact per cell and time round (its crater far smaller than the cell: no neighbours to search).
vec2 cwRainCrater(vec2 xz,float t,float cell,float life,float rain,float seed){
 vec2 p=xz/cell+seed,id=floor(p);
 vec3 h=cwRainHash(id+seed*3.1);
 float period=life*(1.+h.z),tt=t/period+h.x*11.3,tl=fract(tt)*period;
 vec3 h2=cwRainHash(id+floor(tt)*.731+seed);
 if(h2.z>rain)return vec2(0.);
 vec2 d=(p-id-(.15+.7*h2.xy))*cell;
 float sig=.004+.006*h.y*h.y;
 return 1.1*exp(-tl/.06)*2.*d/sig*exp(-dot(d,d)/(sig*sig));
}
/** Slope (xy) and extra slope variance (z) of the rain at uv (m); rain 0-1 (1: the heaviest, ~2600 impacts a
 * square metre a second); pix the pixel's footprint (m). */
vec3 cwRainSurface(vec2 uv,float t,float rain,float pix){
 vec2 s=vec2(0.);
 float near=1.-smoothstep(.005,.011,pix);
 if(near>0.){
  float density=clamp(rain*1.4,0.,1.);
  s+=cwRainRings(uv,t,.21,.55,density,0.);
  s+=cwRainRings(uv,t+.31,.17,.5,density*.9,3.7);
  s+=cwRainRings(uv,t+.73,.27,.65,density*.8,9.1);
  s+=cwRainRings(uv,t+.17,.1,.45,density*.85,13.3);
  s+=cwRainRings(uv,t+.49,.12,.5,density*.85,17.9);
  s*=near;
  float cr=1.-smoothstep(.003,.006,pix);
  if(cr>0.){
   // (Two grids, turned and sized differently: no lattice.)
   const mat2 R1=mat2(.934,.358,-.358,.934),R2=mat2(.799,-.602,.602,.799);
   s+=(R1*cwRainCrater(transpose(R1)*uv,t,.043,.25,density*.8,1.3)+R2*cwRainCrater(transpose(R2)*uv,t+.11,.061,.3,density*.8,5.9))*cr;
  }
 }
 return vec3(s,rain*.006*(1.-near*.6)); // the rings too fine to see: their roughness
}
/** The impact stipple where one impact (crater and crown, ~2 cm2) is about a pixel: signed, > 0 a crown's light,
 * < 0 a crater's shade, 0 none. foot: the pixel's area on the water (m2); cell: the pixel (re-rolled 16 times a
 * second, as long as an impact shows). */
float cwRainSpeckle(float t,float rain,float foot,vec2 cell){
 float pix=sqrt(foot),vis=smoothstep(.003,.006,pix)*(1.-smoothstep(.05,.15,pix));
 if(vis<=0.)return 0.;
 float lam=2600.*rain*foot*.15;
 float u=fract(sin(dot(vec3(cell,floor(t*16.)),vec3(12.9898,78.233,45.164)))*43758.5453);
 float pk=exp(-lam),cdf=pk,k=0.;
 for(int i=0;i<16;i++){if(u<=cdf)break;k+=1.;pk*=lam/k;cdf+=pk;}
 float e=(k-lam)*min(2e-4/foot,1.);
 return e>0.?clamp(e*.15,0.,.2)*vis:-clamp(-e*.35,0.,.5)*vis;
}
`;
