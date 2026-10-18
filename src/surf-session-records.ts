import type {TrickScore} from './surf-scoring';
export const SESSION_RECORDS_KEY='breakwater:scoring-records:v1';
export interface SessionRecords {biggestAir:number;longestTube:number;highestWave:number}
type StoragePort=Pick<Storage,'getItem'|'setItem'>;
const empty=():SessionRecords=>({biggestAir:0,longestTube:0,highestWave:0});
/** The moment a ride's points first pass the best ride before it (user, Oct 2026: a "New high score" sound): once a ride,
 * and never against an empty record (a first ride would beat nothing). `reset` takes the best as the ride starts. */
export function createHighScoreWatch(){
 let best=0,fired=false;
 return {reset(previousBest:number){best=Number.isFinite(previousBest)?previousBest:0;fired=false;},
  /** True once, the step the ride's points pass the best. */
  check(points:number,eligible:boolean){if(fired||!eligible||best<=0||!(points>best))return false;fired=true;return true;}};
}
export function createSessionRecords(storage?:StoragePort){
 let best=empty();
 try{const saved=JSON.parse(storage?.getItem(SESSION_RECORDS_KEY)??'null');if(saved?.version===1)for(const key of Object.keys(best) as (keyof SessionRecords)[])if(Number.isFinite(saved[key])&&saved[key]>=0)best[key]=saved[key];}catch{/* Unavailable or old saves start clean. */}
 return {get best(){return {...best};},
  record(moves:readonly TrickScore[],wavePoints:number,eligible:boolean){
   if(!eligible)return [] as (keyof SessionRecords)[];
   const next={...best,highestWave:Math.max(best.highestWave,Number.isFinite(wavePoints)?wavePoints:0)};
   for(const m of moves)if(m.status==='banked'){
    if(m.kind==='air'&&Number.isFinite(m.airHeight))next.biggestAir=Math.max(next.biggestAir,m.airHeight!);
    if(m.kind==='barrel'&&Number.isFinite(m.duration))next.longestTube=Math.max(next.longestTube,m.duration);
   }
   const changed=(Object.keys(best) as (keyof SessionRecords)[]).filter(key=>next[key]>best[key]);
   if(changed.length){best=next;try{storage?.setItem(SESSION_RECORDS_KEY,JSON.stringify({version:1,...best}));}catch{/* Keep records for this visit when storage is full. */}}
   return changed;
  }
 };
}
