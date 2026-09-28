import {sampleTravellingWave,type WaveSettings} from './wave';

export interface WaveFootprint {offshore:number;shoreward:number}
export interface ContestWaveFootprint extends WaveFootprint {id:string;arrival:number}
export const CONTEST_WATER_GAP=10;

/** World-space footprint of the player's wave around the visible set sheets.
 * Include the entire cross-section, not only the crest or the rider's contact.
 * Four metres of padding covers interpolation between the along-wave samples. */
export function playerWaveFootprint(time:number,s:WaveSettings,focus:number):WaveFootprint {
 let offshore=Infinity,shoreward=-Infinity;
 for(let i=0;i<=64;i++)for(let j=0;j<=70;j++){
  const z=sampleTravellingWave(focus-256+i*8,j/70,time,s)[2];
  offshore=Math.min(offshore,z);shoreward=Math.max(shoreward,z);
 }
 return {offshore:offshore-4,shoreward:shoreward+4};
}

/** Place complete sheets offshore, in arrival order. Bounds are relative to
 * each sheet's lifecycle origin; results are world-space lifecycle origins.
 * The heat clock controls approach. A player restart only rebases the group
 * with the player's wave, never turns an old arrival into a negative gap. */
export function spaceContestWaves(primary:WaveFootprint,primaryZ:number,elapsed:number,speed:number,waves:readonly ContestWaveFootprint[]):Map<string,number> {
 const positions=new Map<string,number>();
 let boundary=primary.offshore-CONTEST_WATER_GAP,previous:ContestWaveFootprint|undefined,previousZ=0;
 for(const w of [...waves].sort((a,b)=>a.arrival-b.arrival)){
  const approaching=primaryZ-38-(w.arrival-elapsed)*speed;
  const periodLimit=previous?previousZ-(w.arrival-previous.arrival)*speed:Infinity;
  const z=Math.min(approaching,periodLimit,boundary-w.shoreward);
  positions.set(w.id,z);boundary=z+w.offshore-CONTEST_WATER_GAP;previous=w;previousZ=z;
 }
 return positions;
}

export function contestGeometryNeedsRefresh(elapsed:number,lastTime:number,lastGeometry:number,selection:string,previousSelection:string){
 return selection!==previousSelection||elapsed<lastTime||Math.abs(elapsed-lastGeometry)>=1/24;
}
