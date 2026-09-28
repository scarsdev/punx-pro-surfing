import {DEFAULT_OCEAN_TUNING,type OceanTuning} from './open-ocean-settings';
/** Spectral ocean trial, adapted from the user-supplied AGNT Open Ocean
 * reference (https://agnt.gg/creation?id=GI0teSgy). See OPEN_OCEAN_TRIAL.md.
 * Seeded initial conditions never consume the gameplay RNG. */
export const OCEAN_SIZE=128;
const TAU=2*Math.PI,G=9.81;
export const OCEAN_BANDS=[
 {length:607,rotation:0,min:0,max:TAU/40},
 {length:97,rotation:.61,min:TAU/40,max:TAU/3},
 {length:17,rotation:-.94,min:TAU/3,max:TAU/.35},
] as const;
export type DistantOcean='current'|'spectral';
export const distantOceanFromQuery=(q:URLSearchParams):DistantOcean=>q.get('ocean')==='spectral'?'spectral':'current';
function jonswap(w:number,alpha:number,peak:number,gamma:number){
 const sigma=w<=peak?.07:.09,r=Math.exp(-((w-peak)**2)/(2*sigma*sigma*peak*peak));
 return alpha*G*G/w**5*Math.exp(-1.25*(peak/w)**4)*gamma**r;
}
/** Approximate normalized directional spreading without a gamma dependency. */
function spread(angle:number,power:number){
 // Approximate the integral of cos(theta/2)^(2s).
 // The asymptotic normalizer is accurate enough for this bounded visual trial.
 return Math.sqrt((power+.25)/Math.PI)*.5*Math.abs(Math.cos(angle*.5))**(2*power);
}
export function openOceanSpectrum(band:number,windX:number,windZ:number,size=OCEAN_SIZE,tuning:Readonly<OceanTuning>=DEFAULT_OCEAN_TUNING){
 if(size<4||(size&(size-1)))throw Error('Ocean size must be a power of two.');
 if(!OCEAN_BANDS[band]||!Number.isFinite(windX)||!Number.isFinite(windZ))throw Error('Invalid ocean spectrum parameters.');
 const b=OCEAN_BANDS[band],dk=TAU/b.length,speed=Math.min(25,Math.hypot(windX,windZ));
 // Residual swell survives calm weather; the local wind sea tends to zero.
 const U=Math.max(1,speed),windAngle=speed>.01?Math.atan2(windZ,windX):.6;
 const fetch=tuning.fetch*1000;
 const alpha=.076*(U*U/(fetch*G))**.22,peak=22*(G*G/(U*fetch))**(1/3);
 let seed=9001+band*7919;
 const random=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 const h=new Float32Array(size*size*2);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const r=Math.sqrt(-2*Math.log(Math.max(random(),1e-12))),phase=TAU*random();
  const kx=(x<size/2?x:x-size)*dk,kz=(z<size/2?z:z-size)*dk,k=Math.hypot(kx,kz);
  if(!k||k<b.min||k>=b.max||x===size/2||z===size/2)continue;
  const w=Math.sqrt(G*k),theta=Math.atan2(kz,kx)+b.rotation,ratio=w/peak;
  const power=Math.min(14,Math.max(.6,ratio<1?6.97*ratio**4.06:9.77*ratio**(-2.33-1.45*(U*peak/G-1.17))));
  const windEnergy=jonswap(w,alpha,peak,3.3)*spread(theta-windAngle,power)*Math.min(1,speed/2);
  // Stable offshore swell bearing, independent of the local breeze.
  const swellEnergy=jonswap(w,.0008*tuning.swell*tuning.swell,.8,5)*spread(theta-tuning.swellDirection*Math.PI/180,18);
  const energy=(windEnergy+swellEnergy)*G/(2*w*k)*dk*dk*Math.exp(-((k*.004)**2));
  const amp=Math.sqrt(energy/4)*.65,i=(z*size+x)*2;
  h[i]=r*Math.cos(phase)*amp;h[i+1]=r*Math.sin(phase)*amp;
 }
 const data=new Float32Array(size*size*4);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const i=z*size+x,j=((size-z)%size)*size+(size-x)%size;
  data.set([h[i*2],h[i*2+1],h[j*2],-h[j*2+1]],i*4);
 }
 return data;
}
