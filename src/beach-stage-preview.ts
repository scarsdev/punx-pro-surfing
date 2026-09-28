import {isBreakId,type BreakId} from './break-profile';
import {newSurfHeat,restoreSurfHeat,simulateOpponentWave,type HeatState} from './surf-heat';
import type {SurferId} from './surf-roster';

export const BEACH_STAGE_PREVIEW_SOURCE='Sample heat';

/** Deterministic local fallback for an explicitly requested preview route. */
export function sampleBeachStageHeat(id:SurferId,breakId:BreakId):HeatState{
 const heat=newSurfHeat(breakId,1,23,id);heat.finished=true;heat.elapsed=180;
 heat.entrants.forEach((e,i)=>{e.waves=Array.from({length:4},(_,n)=>({...simulateOpponentWave(23,n+1,i),id:`preview-${i}-${n}`,number:n+1}));});
 return heat;
}

/** Resolve an iframe preview without consulting or mutating saved state. */
export function resolveBeachStagePreview(search:string,id:SurferId){
 const params=new URLSearchParams(search);if(params.get('preview')!=='heat')return undefined;
 const requested=params.get('previewBreak'),breakId=isBreakId(requested)?requested:undefined;
 const raw=params.get('previewHeat'),heat=raw?restoreSurfHeat(raw):null;
 if(heat&&heat.entrants[0]?.surferId===id&&(!breakId||heat.breakId===breakId))return {heat,source:BEACH_STAGE_PREVIEW_SOURCE};
 return {heat:sampleBeachStageHeat(id,breakId??'desert-point'),source:BEACH_STAGE_PREVIEW_SOURCE};
}
