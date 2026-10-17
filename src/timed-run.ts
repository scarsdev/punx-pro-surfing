import {contestPlan} from './contest-plan';
import {isBreakId,type BreakId} from './break-profile';

/**
 * The 2-minute run (user's v1 scope, Oct 16 2026): THPS's two-minute session at a break. Surf as many waves as the
 * clock allows; the run's score is every wave's arcade points (combos, hold gauges, super airs and the flow meter's
 * multiplier all count), against four targets named for the career's tiers: GROM, LOCAL RIPPER, QS and CT. The
 * C-O-M-B-O letters (combo-letters.ts) are out on every wave until they're collected.
 * The clock runs while you're in the water (the heat's rule: not through the judges' finish). At the horn you finish
 * the wave you're on; out the back, the run ends there.
 * Targets are never fixed numbers: each is a count of the break's own tour-pro waves (contest-plan.ts: the CPU pros'
 * rides, scored by the game's own formula), so they move with any change to the scoring.
 */
export const TIMED_RUN={
 seconds:120,
 tiers:[
  {id:'grom',label:'GROM',waves:3},
  {id:'ripper',label:'LOCAL RIPPER',waves:8},
  {id:'qs',label:'QS',waves:16},
  {id:'ct',label:'CT',waves:30},
 ],
 /** C-O-M-B-O complete: this many tour-pro waves of points, and this much flow (surf-flowmeter.ts). */
 comboWaves:2,comboFlow:.2,
 /** A tour pro's wave here: the median wave of this many draws of the break's CPU plan. */referenceSeeds:8,
 /** The wave pool has no CPU plan: Lowers stands in for it (a performance wall too). */poolStandIn:'lowers',
} as const;
export type RunTierId=typeof TIMED_RUN.tiers[number]['id'];
export interface RunTarget {readonly id:RunTierId;readonly label:string;readonly score:number}
export interface RunSummary {breakId:string;score:number;scoringWaves:number;bestWave:number;combo:boolean;tiers:RunTierId[];targets:readonly RunTarget[];seconds:number}

const references=new Map<string,number>();
/** Points of a tour pro's wave at this break (median of its CPU plan's rides), cached. */
export function runReference(breakId:string){
 const id:BreakId=isBreakId(breakId)?breakId:TIMED_RUN.poolStandIn;
 const hit=references.get(id);if(hit!==undefined)return hit;
 const waves:number[]=[];
 for(let seed=1;seed<=TIMED_RUN.referenceSeeds;seed++)for(const ride of contestPlan(id,seed,3,'tour').rides)
  waves.push(ride.moves.filter(m=>m.landed&&ride.start+m.start+m.duration<=ride.end).reduce((sum,m)=>sum+Math.max(0,m.score.points||0),0));
 waves.sort((a,b)=>a-b);
 const median=waves.length?waves[Math.floor((waves.length-1)/2)]:0,value=median>0?median:1000;
 references.set(id,value);return value;
}
/** Rounded so a target reads like one: to 500 below 10,000, to 1,000 above. */
const round=(n:number)=>n>=10000?Math.round(n/1000)*1000:Math.max(500,Math.round(n/500)*500);
export function runTargets(breakId:string):RunTarget[]{
 const ref=runReference(breakId);
 return TIMED_RUN.tiers.map(t=>({id:t.id,label:t.label,score:round(ref*t.waves)}));
}
export const comboBonusPoints=(breakId:string)=>round(runReference(breakId)*TIMED_RUN.comboWaves);

const NONE:readonly RunTarget[]=Object.freeze([]);
export function createTimedRun(breakId:string,seconds:number=TIMED_RUN.seconds,targets:readonly RunTarget[]=runTargets(breakId)){
 let elapsed=0,banked=0,scoringWaves=0,bestWave=0,combo=false,finished=false,announced=0;
 const score=(live=0)=>banked+Math.max(0,Math.round(Number.isFinite(live)?live:0));
 function bankWave(total:number){
  if(finished||!Number.isFinite(total))return;
  const points=Math.max(0,Math.round(total));banked+=points;if(points>0)scoringWaves++;bestWave=Math.max(bestWave,points);
 }
 return {
  breakId,targets,seconds,
  get elapsed(){return elapsed;},get remaining(){return Math.max(0,seconds-elapsed);},
  /** The horn has gone. */get over(){return elapsed>=seconds;},get finished(){return finished;},
  get combo(){return combo;},get scoringWaves(){return scoringWaves;},
  /** In the water (not paused, not the judges): the clock runs. */
  step(dt:number){if(!finished&&dt>0&&Number.isFinite(dt))elapsed=Math.min(seconds,elapsed+dt);},
  /** A wave is over: its arcade points join the run. */bankWave,
  /** The run's points with the wave being ridden (`live`, not banked yet). */score,
  /** The targets the score reaches for the first time now (each once). */
  reached(live=0):readonly RunTarget[]{
   const s=score(live);let out:RunTarget[]|undefined;
   while(announced<targets.length&&s>=targets[announced].score)(out??=[]).push(targets[announced++]);
   return out??NONE;
  },
  /** The next target to beat, and the one before it (for the HUD's bar). */
  next(live=0){const s=score(live),i=targets.findIndex(t=>s<t.score);return i<0?undefined:{target:targets[i],from:i?targets[i-1].score:0};},
  /** C-O-M-B-O done: true the first time only. */
  completeCombo(){if(combo||finished)return false;combo=true;return true;},
  /** The horn's wave is over (or you were out the back): the run's final count. */
  finish(live=0):RunSummary{
   if(!finished){bankWave(live);finished=true;}
   const total=banked;
   return {breakId,score:total,scoringWaves,bestWave,combo,tiers:targets.filter(t=>total>=t.score).map(t=>t.id),targets,seconds};
  },
 };
}
export type TimedRun=ReturnType<typeof createTimedRun>;

/** Each break's best run, kept in the browser. */
export interface RunRecord {best:number;tier?:RunTierId;combo:boolean;runs:number}
export const RUN_RECORDS_KEY='breakwater-timed-runs';
const tierRank=(id?:string)=>TIMED_RUN.tiers.findIndex(t=>t.id===id);
export function readRunRecords(storage?:Pick<Storage,'getItem'>):Record<string,RunRecord>{
 try{
  const raw=JSON.parse(storage?.getItem(RUN_RECORDS_KEY)??'{}') as unknown;
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
  const out:Record<string,RunRecord>={};
  for(const [id,r] of Object.entries(raw as Record<string,Partial<RunRecord>>)){
   if(!r||typeof r!=='object'||!Number.isFinite(r.best)||(r.best as number)<0||['__proto__','constructor','prototype'].includes(id))continue;
   out[id]={best:Math.round(r.best as number),...(tierRank(r.tier)>=0?{tier:r.tier}:{}),combo:r.combo===true,runs:Number.isInteger(r.runs)&&(r.runs as number)>0?r.runs as number:1};
  }
  return out;
 }catch{return {};}
}
/** This run into the break's record: its best score, highest tier and whether C-O-M-B-O was ever done. */
export function saveRunRecord(storage:Pick<Storage,'getItem'|'setItem'>|undefined,summary:RunSummary){
 const all=readRunRecords(storage),old=all[summary.breakId];
 const top=summary.tiers.length?summary.tiers[summary.tiers.length-1]:undefined;
 const tier=tierRank(top)>tierRank(old?.tier)?top:old?.tier;
 const record:RunRecord={best:Math.max(old?.best??0,summary.score),...(tier?{tier}:{}),combo:!!old?.combo||summary.combo,runs:(old?.runs??0)+1};
 all[summary.breakId]=record;
 try{storage?.setItem(RUN_RECORDS_KEY,JSON.stringify(all));}catch{}
 return {record,newBest:summary.score>(old?.best??0)&&summary.score>0};
}
