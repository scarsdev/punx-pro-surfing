import {contestPlan} from './contest-plan';
import {isBreakId,type BreakId} from './break-profile';

/**
 * The 2-minute run (user's v1 scope, Oct 16 2026): THPS's two-minute session at a break. Surf as many waves as the
 * clock allows; the run's score is its best two waves added together, as in a heat (the user, Nov 12 2026: six waves all
 * counting "makes it too easy"). A wave's own score is its arcade points (combos, hold gauges, super airs and the flow
 * meter's multiplier all count). The score goes against four targets named for the career's tiers: GROM, LOCAL RIPPER,
 * QS and CT. The C-O-M-B-O letters (combo-letters.ts) are out on every wave until they're collected.
 * The clock runs while you're in the water (the heat's rule: not through the judges' finish). At the horn you finish
 * the wave you're on; out the back, the run ends there.
 * Targets are never fixed numbers: each is a count of the break's own tour-pro waves (contest-plan.ts: the CPU pros'
 * rides, scored by the game's own formula), so they move with any change to the scoring. Two waves count, so CT's 30 is
 * two waves of 15 pros' points each.
 */
export const TIMED_RUN={
 seconds:120,
 /** The run's score: its best this many waves added together (a heat's best two). */counting:2,
 /** The score rule its records are kept under (RunRecord.rule): a record made under another rule never stands as a best. */
 rule:'best-two',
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
export type RunRule=typeof TIMED_RUN.rule;
/** A wave of the run: its number (1 = the first that scored), its points, and whether it is the one being ridden. */
export interface RunWave {readonly wave:number;readonly points:number;readonly live?:boolean}
export interface RunSummary {breakId:string;
 /** The best two waves added together. */score:number;
 /** Every wave that scored, in the order ridden, and which of them count (indexes into `waves`, best first). */
 waves:number[];counted:number[];
 scoringWaves:number;bestWave:number;combo:boolean;tiers:RunTierId[];targets:readonly RunTarget[];seconds:number;rule:RunRule}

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
 const COUNT=TIMED_RUN.counting;
 let elapsed=0,bestWave=0,combo=false,finished=false,announced=0;
 /** Every wave that scored, in order; `top`: the ones that count (indexes into `waves`, best first, a tie to the earlier). */
 const waves:number[]=[],top:number[]=[];
 const clean=(n:number)=>Math.max(0,Math.round(Number.isFinite(n)?n:0));
 /** The banked waves that count, added up. */
 const banked=()=>{let sum=0;for(const i of top)sum+=waves[i];return sum;};
 /** Best two with the wave being ridden (`live`, not banked yet) in the running: once two have banked, it counts only
  * beating the lower of them. */
 function score(live=0){
  const l=clean(live),sum=banked();
  if(top.length<COUNT)return sum+l;
  const low=waves[top[top.length-1]];return l>low?sum-low+l:sum;
 }
 function bankWave(total:number){
  if(finished||!Number.isFinite(total))return;
  const points=clean(total);if(points<=0)return;
  waves.push(points);bestWave=Math.max(bestWave,points);
  const i=waves.length-1,at=top.findIndex(j=>waves[j]<points);
  if(at<0){if(top.length<COUNT)top.push(i);}else{top.splice(at,0,i);top.length=Math.min(top.length,COUNT);}
 }
 return {
  breakId,targets,seconds,
  get elapsed(){return elapsed;},get remaining(){return Math.max(0,seconds-elapsed);},
  /** The horn has gone. */get over(){return elapsed>=seconds;},get finished(){return finished;},
  get combo(){return combo;},get scoringWaves(){return waves.length;},
  /** Every wave that scored so far, in order. */get waves():readonly number[]{return waves;},
  /** In the water (not paused, not the judges): the clock runs. */
  step(dt:number){if(!finished&&dt>0&&Number.isFinite(dt))elapsed=Math.min(seconds,elapsed+dt);},
  /** A wave is over: its arcade points join the run's waves (a wave that scored nothing isn't one). */bankWave,
  /** The run's score with the wave being ridden (`live`, not banked yet): its best two waves. */score,
  /** The waves that count now, best first: the wave being ridden among them when it makes the best two. */
  counting(live=0):RunWave[]{
   const l=clean(live),out:RunWave[]=top.map(i=>({wave:i+1,points:waves[i]}));
   if(l>0){const at=out.findIndex(w=>w.points<l);if(at>=0)out.splice(at,0,{wave:waves.length+1,points:l,live:true});else out.push({wave:waves.length+1,points:l,live:true});}
   return out.slice(0,COUNT);
  },
  /** What the wave being ridden (or the next one) needs, on its own, for the next target the run hasn't reached: the
   * heat's NEEDS. The best banked waves but one stay; it takes the lowest counting one's place. */
  needs(live=0){
   const s=score(live),i=targets.findIndex(t=>s<t.score);if(i<0)return undefined;
   let stays=0;for(let k=0;k<Math.min(top.length,COUNT-1);k++)stays+=waves[top[k]];
   return {target:targets[i],points:Math.max(0,targets[i].score-stays)};
  },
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
   const total=score();
   return {breakId,score:total,waves:[...waves],counted:[...top],scoringWaves:waves.length,bestWave,combo,tiers:targets.filter(t=>total>=t.score).map(t=>t.id),targets,seconds,rule:TIMED_RUN.rule};
  },
 };
}
export type TimedRun=ReturnType<typeof createTimedRun>;

/** Each break's best run, kept in the browser, tagged with the score rule it was made under. */
export interface RunRecord {best:number;tier?:RunTierId;combo:boolean;runs:number;rule:RunRule}
/** The best-two rule's records (from Nov 12 2026). */
export const RUN_RECORDS_KEY=`breakwater-timed-runs.${TIMED_RUN.rule}`;
/** The records made while every wave added up (Oct 16 - Nov 12 2026): far higher than a best-two run can score, so they
 * are kept as they were under their own key, never read as a best, never written to. */
export const EVERY_WAVE_RUN_RECORDS_KEY='breakwater-timed-runs';
const tierRank=(id?:string)=>TIMED_RUN.tiers.findIndex(t=>t.id===id);
export function readRunRecords(storage?:Pick<Storage,'getItem'>):Record<string,RunRecord>{
 try{
  const raw=JSON.parse(storage?.getItem(RUN_RECORDS_KEY)??'{}') as unknown;
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
  const out:Record<string,RunRecord>={};
  for(const [id,r] of Object.entries(raw as Record<string,Partial<RunRecord>>)){
   if(!r||typeof r!=='object'||!Number.isFinite(r.best)||(r.best as number)<0||['__proto__','constructor','prototype'].includes(id))continue;
   // Made under another score rule: not a best this run's rule can be measured against.
   if(r.rule!==TIMED_RUN.rule)continue;
   out[id]={best:Math.round(r.best as number),...(tierRank(r.tier)>=0?{tier:r.tier}:{}),combo:r.combo===true,runs:Number.isInteger(r.runs)&&(r.runs as number)>0?r.runs as number:1,rule:TIMED_RUN.rule};
  }
  return out;
 }catch{return {};}
}
/** This run into the break's record: its best score, highest tier and whether C-O-M-B-O was ever done. */
export function saveRunRecord(storage:Pick<Storage,'getItem'|'setItem'>|undefined,summary:RunSummary){
 const all=readRunRecords(storage),old=all[summary.breakId];
 const top=summary.tiers.length?summary.tiers[summary.tiers.length-1]:undefined;
 const tier=tierRank(top)>tierRank(old?.tier)?top:old?.tier;
 const record:RunRecord={best:Math.max(old?.best??0,summary.score),...(tier?{tier}:{}),combo:!!old?.combo||summary.combo,runs:(old?.runs??0)+1,rule:TIMED_RUN.rule};
 all[summary.breakId]=record;
 try{storage?.setItem(RUN_RECORDS_KEY,JSON.stringify(all));}catch{}
 return {record,newBest:summary.score>(old?.best??0)&&summary.score>0};
}
