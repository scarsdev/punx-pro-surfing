/** Water model E's sea state: web-ocean (c) 2026 Maksymilian Dendura, MIT
 * (THIRD_PARTY_NOTICES/web-ocean.md). Its six 256-square Tessendorf cascades,
 * from a kilometre-long swell to the millimetre ripples that make the sun's
 * sparkle, and the JONSWAP wind sea plus long-crested swell they carry. The
 * spectrum itself is built on the GPU (web-ocean.ts INIT); this module holds
 * its constants and turns the game's wind into its settings. */
export const WEB_OCEAN_SIZE=256;
export const WEB_OCEAN_CASCADES=6;
/** Patch size (m) of each cascade, longest first (web-ocean CASC_L). */
export const WEB_OCEAN_PATCHES=[1103,211.3,39.7,7.43,1.393,.2617] as const;
/** The spectrum repeats exactly over this period (s): frequencies are quantised to it. */
export const WEB_OCEAN_LOOP=600;
/** Wavenumber band (rad/m) each cascade carries, so no wave is counted twice:
 * each starts where the longer one stops (web-ocean writeSimStatic). */
export function webOceanBands(patches:readonly number[]=WEB_OCEAN_PATCHES,size=WEB_OCEAN_SIZE){
 const upper=patches.map((L,c)=>c<patches.length-1?2*Math.PI*6/patches[c+1]:Math.PI*size/L*.98);
 return patches.map((L,c)=>({patch:L,lower:c===0?Math.PI/L:upper[c-1],upper:upper[c]}));
}
/** web-ocean's own defaults (its settings panel). */
export const WEB_OCEAN_DEFAULTS=Object.freeze({windSpeed:7,fetchKm:90,swellHs:1.8,swellLength:120,swellSpread:48,choppy:1.25,
 /** Headings off the shoreward direction: its wind sea 28 degrees, its swell 4 (windDir 118, swellDir 94, 90 toward the viewer). */
 windOffShore:28*Math.PI/180,swellOffShore:4*Math.PI/180,
 turbidity:1.6,foam:1});
export interface WebOceanSea {
 /** U10 (m/s) and the heading the wind sea travels (rad, world x-z: atan2(z, x)). */
 windSpeed:number;windDirection:number;
 /** Fetch (m), JONSWAP peak enhancement. */
 fetch:number;gamma:number;
 /** Swell: significant height (m), heading (rad), peak angular frequency (rad/s), cos^2s spreading exponent. */
 swellHs:number;swellDirection:number;swellOmega:number;swellSpread:number;
 /** Horizontal (choppy) displacement scale. */
 choppy:number;
}
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
/** E's sea for the game's open-sea wind (world m/s, x, z): web-ocean's own sea
 * (a 7 m/s wind sea over 90 km and a 1.8 m swell, both running toward the
 * shore, +z) on a light day; a stronger local wind or a break's trades
 * (trade-winds.ts) raise the wind sea and turn it to their heading.
 * `handedness` mirrors its own headings with the wave (-1 for a left), as the wind is. */
export function webOceanSeaForWind(windX:number,windZ:number,handedness=1):WebOceanSea{
 const d=WEB_OCEAN_DEFAULTS;
 const local=Number.isFinite(windX)&&Number.isFinite(windZ)?Math.hypot(windX,windZ):0;
 const own=smooth(d.windSpeed*.6,d.windSpeed*1.4,local);
 const shore=Math.PI/2,side=handedness<0?-1:1,off=shore+side*d.windOffShore;
 const dx=local>1e-3?windX/local:0,dz=local>1e-3?windZ/local:1;
 const windDirection=Math.atan2(dz*own+Math.sin(off)*(1-own),dx*own+Math.cos(off)*(1-own));
 const ks=2*Math.PI/d.swellLength;
 return {windSpeed:clamp(Math.max(local,d.windSpeed),2,25),windDirection,fetch:d.fetchKm*1000,gamma:3.3,
  swellHs:d.swellHs,swellDirection:shore+side*d.swellOffShore,swellOmega:Math.sqrt(9.81*ks),swellSpread:d.swellSpread,choppy:d.choppy};
}
/** One radix-2 Stockham pass of the inverse FFT, as the GPU runs it (web-ocean.ts FFT):
 * output j of the pass for butterfly span p reads inputs `even` and `even+size/2`. */
export function webOceanButterfly(j:number,p:number,size=WEB_OCEAN_SIZE){
 const k=j&(p-1);
 return {even:((j-(j&(2*p-1)))>>1)+k,odd:(j&p)!==0,angle:Math.PI*k/p,half:size/2};
}
