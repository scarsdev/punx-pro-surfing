import * as T from 'three';

/**
 * Seamless ripple spectra for the menu loops. Every wave has an integer number
 * of crests across the tile (so caustics tile in space) and an integer number
 * of periods across the loop (so frame N equals frame 0 and the video loops
 * without a seam).
 */
export type SpectrumOptions={
 seed:number;
 /** Tile size in metres; waves repeat exactly across it. */
 tile:number;
 /** Loop length in seconds. */
 loop:number;
 count?:number;
 /** Crest counts across the tile, smallest and largest. */
 minCycles:number;maxCycles:number;
 /** RMS surface slope: 0.05 glassy, 0.15 rippled pool, 0.3 choppy. */
 slope:number;
 /** Travel direction in radians (undefined = every direction). */
 direction?:number;spread?:number;
 /** Multiplies the capillary-gravity speed: <1 calm, dreamy water. */
 speed?:number;
 /** Amplitude ~ k^-falloff before slope normalisation. */
 falloff?:number;
 /** Per-axis spatial periods (m). Default: both = tile. null leaves that axis
  * continuous, so directions don't snap to the lattice (no boxy interference
  * from big waves on a small tile); only an axis the camera travels along, or
  * a tiled caustic texture, needs a period. Crest counts then mean crests per
  * `tile` metres. */
 period?:{x:number|null;z:number|null};
};
export type Spectrum={waves:T.Vector4[];amps:number[];tile:number};

export function rng(seed:number){let s=seed>>>0||1;return()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}

export const WAVE_COUNT=40;

export function waveSpectrum(o:SpectrumOptions):Spectrum{
 const r=rng(o.seed),count=Math.min(o.count??WAVE_COUNT,WAVE_COUNT),waves:T.Vector4[]=[],amps:number[]=[],used=new Set<string>();
 const speed=o.speed??.6,falloff=o.falloff??1.1;let guard=0;
 while(waves.length<count&&guard++<20000){
  const mag=Math.exp(Math.log(o.minCycles)+(Math.log(o.maxCycles)-Math.log(o.minCycles))*(waves.length+r())/count);
  const g=Math.sqrt(-2*Math.log(Math.max(1e-6,r())))*Math.cos(2*Math.PI*r());
  const ang=o.direction===undefined?r()*Math.PI*2:o.direction+g*(o.spread??.6);
  const px=o.period?o.period.x:o.tile,pz=o.period?o.period.z:o.tile;
  const k0=2*Math.PI*mag/o.tile;
  const snap=(c:number,per:number|null)=>per===null?c:2*Math.PI*Math.round(c*per/(2*Math.PI))/per;
  const kx=snap(k0*Math.cos(ang),px),kz=snap(k0*Math.sin(ang),pz),k=Math.hypot(kx,kz);
  if(k<1e-6)continue;
  const key=`${kx.toFixed(4)},${kz.toFixed(4)}`;if(used.has(key))continue;used.add(key);
  const omega0=Math.sqrt(9.81*k+7.4e-5*k*k*k)*speed,cycles=Math.max(1,Math.round(omega0*o.loop/(2*Math.PI)));
  waves.push(new T.Vector4(kx,kz,2*Math.PI*cycles/o.loop,r()*Math.PI*2));amps.push(Math.pow(k,-falloff)*(.6+.8*r()));
 }
 // Normalise to the requested RMS slope: slope_rms^2 = sum (a k)^2 / 2.
 const s2=waves.reduce((s,w,i)=>s+(amps[i]*Math.hypot(w.x,w.y))**2/2,0),scale=o.slope/Math.sqrt(s2||1);
 for(let i=0;i<amps.length;i++)amps[i]*=scale;
 while(waves.length<WAVE_COUNT){waves.push(new T.Vector4(1,0,0,0));amps.push(0);}
 return {waves,amps,tile:o.tile};
}

export function spectrumUniforms(s:Spectrum,time:{value:number}){
 return {uWaves:{value:s.waves},uAmps:{value:s.amps},uTime:time};
}

/** Height and gradient of the ripple field: returns (h, dh/dx, dh/dz).
 * `fp` is the pixel footprint in metres; waves shorter than a few pixels fade
 * out so distant water doesn't alias into noise. */
export const WAVE_GLSL=/* glsl */`
#define WAVE_COUNT ${WAVE_COUNT}
uniform vec4 uWaves[WAVE_COUNT];
uniform float uAmps[WAVE_COUNT];
uniform float uTime;
vec3 waveHG(vec2 p,float fp){
 vec3 r=vec3(0.);
 for(int i=0;i<WAVE_COUNT;i++){
  vec4 w=uWaves[i];
  float lam=6.2831853/length(w.xy);
  float a=uAmps[i]*clamp(lam/(fp*3.)-1.,0.,1.);
  float th=dot(w.xy,p)-w.z*uTime+w.w;
  float s=sin(th);
  r+=vec3(a*cos(th),-a*w.x*s,-a*w.y*s);
 }
 return r;
}
`;
