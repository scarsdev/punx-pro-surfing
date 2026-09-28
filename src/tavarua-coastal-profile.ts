import {tavaruaBeachHeight} from './tavarua-island';
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Authored, compressed bathymetry. The reef follows the Restaurants set angle,
 * not survey data. Preserve the existing dry beach and all crowd foot contacts. */
export function tavaruaCoastalBed(x:number,z:number){
 const beach=tavaruaBeachHeight(x,z);
 if(beach>=-.12)return beach;
 const shore=72-96*Math.sqrt(Math.max(0,.75-x*x/10000));
 const distance=Math.max(0,shore-z);
 const lagoon=1.3+distance*.045;
 const reefZ=z+180-x*.12;
 const reef=Math.exp(-Math.pow(reefZ/37,2));
 const channel=smooth(58,128,x)*Math.exp(-Math.pow((z+115)/120,2));
 const depth=lagoon*(1-reef*.80)+channel*7+smooth(40,250,-reefZ)*65;
 const edge=smooth(100,260,Math.abs(x));
 const water=-Math.max(.15,depth+edge*18);
 return beach+(water-beach)*smooth(.12,3.8,-beach);
}
