import {BREAK_ORIGIN,breakPeelTime,breakPosition,crestRefraction,type BreakProfile} from './break-profile';
import {reefLine,reefSlope,sampleReef} from './reef-topography';
import {sampleTravellingWave,type WaveSettings} from './wave';
import {CLOSEOUT_SECONDS,FADE_OUT_SECONDS} from './wave-closeout';

/** Static scenery fit for one ride, in canonical (unmirrored) wave coordinates.
 * Extends the coast along the travelling pocket. Atlas/reference coordinates
 * remain unchanged; the same inverse transform also locates the optical reef.
 */
export interface RideGeography {shear:number;offset:number;across:number}
export const REFERENCE_GEOGRAPHY:Readonly<RideGeography>={shear:0,offset:0,across:1};
export const geographyShift=(fit:RideGeography,x:number)=>fit.offset+fit.shear*(x-BREAK_ORIGIN);
export const geographyReferenceZ=(fit:RideGeography,x:number,z:number)=>(z-geographyShift(fit,x))/fit.across;
export const RIDE_GEOGRAPHY_DEPTH=.75;
export const RIDE_GEOGRAPHY_LAG=32;
const BOARD_MARGIN=8;

export function pocketArrivalTime(profile:BreakProfile,x:number,s:WaveSettings){
 return 40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(profile,x,s.speed);
}

/** Where the pocket is (parent z) as the curl reaches x: the packet's travel by then, on the crest bent by its
 * refraction round a point (break-profile.ts crestRefraction). */
export function pocketZ(profile:BreakProfile,x:number,s:WaveSettings){
 return -48+s.waveSpeed/3.6*pocketArrivalTime(profile,x,s)+crestRefraction(profile,x);
}

export function fitRideGeography(s:WaveSettings):RideGeography{
 const p=s.profile;
 if(!p||!Number.isFinite(s.speed)||s.speed<=0||!Number.isFinite(s.waveSpeed)||s.waveSpeed<=0)return {...REFERENCE_GEOGRAPHY};
 // Secret transfers remain offshore of this main-wave coast; they must not
 // rebuild or drag scenery as their temporary origin/epoch changes.
 const main={...s,secret:undefined},travel=s.waveSpeed/3.6;
 const start=breakPosition(p,p.start),end=breakPosition(p,1)+32;
 const pocketAt=(x:number)=>pocketZ(p,x,main);
 const slope=(pocketAt(end)-pocketAt(start))/(end-start);
 // Extend the cross-reef space as well as its down-line alignment, so the
 // longer shoreward journey stays over a reef rather than moving offshore.
 const across=Math.max(1,slope/reefSlope(p.id));
 const shear=slope-across*reefSlope(p.id);
 const fit={shear,across,offset:pocketAt(start)-across*reefLine(p.id,start)-shear*(start-BREAK_ORIGIN)};
 const steps=Math.ceil((end-start)/4);
 // Fit the shoreward envelope of the irregular, seeded peel, rather than
 // assuming that the old straight reference line is still the ride path.
 let curvature=0;
 for(let i=0;i<=steps;i++){
  const x=start+(end-start)*i/steps;
  curvature=Math.max(curvature,pocketAt(x)-fit.across*reefLine(p.id,x)-geographyShift(fit,x));
 }
 fit.offset+=curvature;
 let clearance=0;
 for(let i=0;i<=steps;i++){
  const x=start+(end-start)*i/steps;
  const time=pocketArrivalTime(p,x+RIDE_GEOGRAPHY_LAG,main);
  let shoreward=-Infinity;
  for(const u of [.04,.08,.15,.2,.28,3/7,4/7,.66])shoreward=Math.max(shoreward,sampleTravellingWave(x,u,time,main)[2]);
  // Reserve the whole whitewater carry and fade, plus space for the board,
  // turns and the settling along-crest motion at the end of a ride.
  shoreward+=travel*(CLOSEOUT_SECONDS+FADE_OUT_SECONDS)+BOARD_MARGIN;
  for(const dx of [-BOARD_MARGIN,0,BOARD_MARGIN]){
   const xx=x+dx,z=geographyReferenceZ(fit,xx,shoreward);
   let needed=clearance;
   const bed=(zz:number)=>{const s=sampleReef(p.id,xx,zz,p.length);return s.floor??s.height;}; // (the flat, not coral heads)
   while(bed(z-needed)>-RIDE_GEOGRAPHY_DEPTH)needed+=2;
   clearance=Math.max(clearance,needed);
  }
 }
 fit.offset+=clearance*fit.across;
 return fit;
}
