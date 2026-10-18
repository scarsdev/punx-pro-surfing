/** Adapted from Clearwater (c) 2026 Lumaris, MIT. See its third-party notice. */
export const CLEARWATER_SIZE=256;
export const CLEARWATER_PATCH=4.6;
/** Deterministic h0 and its conjugate partner; no game RNG or physics state. */
export function clearwaterSpectrum(size=CLEARWATER_SIZE){
 if(size<4||(size&(size-1)))throw new Error('Spectrum size must be a power of two.');
 let seed=7;
 const random=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 const gaussian=()=>Math.sqrt(-2*Math.log(Math.max(1e-9,random())))*Math.cos(2*Math.PI*random());
 const re=new Float32Array(size*size),im=new Float32Array(size*size),tau=2*Math.PI,kp=tau/.62,kcut=tau/.045;
 let energy=0;
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const kx=tau*(x<size/2?x:x-size)/CLEARWATER_PATCH,kz=tau*(z<size/2?z:z-size)/CLEARWATER_PATCH,k=Math.hypot(kx,kz),i=z*size+x;
  if(k===0||x===size/2||z===size/2)continue; // zero Nyquist slopes keep the real field Hermitian
  const bump=Math.exp(-.5*(Math.log(k/kp)/.36)**2),tail=.035*Math.exp(-((kp/k)**2))*Math.exp(-((k/kcut)**2));
  const swell=.35*Math.exp(-.5*(Math.log(k/(tau/1.6))/.3)**2),c=(kx*.8+kz*.6)/k;
  const a=Math.sqrt((bump+tail+swell)*(.3+.7*c*c)*(c<0?.35:1)/k**4/2);
  re[i]=gaussian()*a;im[i]=gaussian()*a;energy+=2*k*k*(re[i]*re[i]+im[i]*im[i]);
 }
 const gain=.078/Math.sqrt(energy),data=new Float32Array(size*size*4);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const i=z*size+x,j=((size-z)%size)*size+(size-x)%size;
  data.set([re[i]*gain,im[i]*gain,re[j]*gain,-im[j]*gain],i*4);
 }
 return data;
}
/** a: current water. b: Clearwater trial. c: photographic (Clearwater's optics with real whitewater).
 * d: C with NAGI's open ocean on the sea around the waves (nagi-ocean.ts).
 * e: C with web-ocean's open ocean, sky and picture (web-ocean.ts). */
export type WaterModel='a'|'b'|'c'|'d'|'e';
export const WATER_MODELS:readonly WaterModel[]=['a','b','c','d','e'];
export const isWaterModel=(m:unknown):m is WaterModel=>WATER_MODELS.includes(m as WaterModel);
export function waterModelFromQuery(query:URLSearchParams,fallback:WaterModel='a'):WaterModel{const m=query.get('waterModel');return isWaterModel(m)?m:fallback;}
/** Whether the URL names a water model (a choice the player made), rather than leaving the default. */
export function waterModelChosen(query:URLSearchParams){return isWaterModel(query.get('waterModel'));}
/** The default water: C (photographic) with the realistic coast, A with the other scenery. */
export const defaultWaterModel=(scenery:string):WaterModel=>scenery==='real'?'c':'a';
/** Models that run Clearwater's optics (its surface and caustics on the GPU). */
export const usesClearwater=(m:WaterModel)=>m!=='a';
/** Models with the photographic sea and whitewater (realSea). */
export const usesRealSea=(m:WaterModel)=>m==='c'||m==='d'||m==='e';
/** The model that runs NAGI's open ocean. */
export const usesNagiOcean=(m:WaterModel)=>m==='d';
/** The model that runs web-ocean's open ocean, sky and picture. */
export const usesWebOcean=(m:WaterModel)=>m==='e';
