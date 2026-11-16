import {TIMED_RUN,RUN_RECORDS_KEY,readRunRecords,type RunRecord,type RunSummary,type RunTierId} from './timed-run';
import {cleanRunScore,emptyHighScores,highScoreRank,mergeHighScores,type HighScoreTable,type RunScore} from './high-score-table';

/**
 * The game's copy of the high-score table (high-score-table.ts). The browser keeps it in localStorage, which is kept per
 * address (5173 and 5198 each have their own) and is lost when site data is cleared. So on the dev server the table is
 * also kept in a file on this Mac (scripts/high-scores-plugin.ts, /__high-scores), shared by every port and worktree.
 * The two are merged both ways whenever the game or the menu loads, so a best saved anywhere comes back everywhere.
 * On the friends' site (no dev server) the browser copy is all there is; the browser is asked to keep it
 * (navigator.storage.persist).
 */
export const HIGH_SCORES_KEY='breakwater-high-scores-v1';
export const HIGH_SCORES_URL='/__high-scores';
type Store=Pick<Storage,'getItem'|'setItem'>;
/** `server`: also save to the dev server's file (import.meta.env.DEV); `fetch` stands in for tests. */
export interface HighScoreSync {server?:boolean;fetch?:typeof fetch}

export function readHighScores(storage?:Pick<Storage,'getItem'>):HighScoreTable{
 try{return mergeHighScores(JSON.parse(storage?.getItem(HIGH_SCORES_KEY)??'null'));}catch{return emptyHighScores();}
}
function writeHighScores(storage:Store|undefined,table:HighScoreTable){try{storage?.setItem(HIGH_SCORES_KEY,JSON.stringify(table));}catch{/* Full: the file still has it. */}}

/** A finished run (timed-run.ts) as a row of the table. */
export function runScoreFrom(summary:RunSummary,more:{surferId?:string;board?:string;height?:number;at?:Date}={}):RunScore|undefined{
 return cleanRunScore({breakId:summary.breakId,score:summary.score,bestWave:summary.bestWave,waves:summary.waves,tier:summary.tiers.at(-1),combo:summary.combo,
  at:(more.at??new Date()).toISOString(),surferId:more.surferId,board:more.board,height:more.height,rule:summary.rule});
}

/** Each break's best from the browser's older run record (timed-run.ts keeps only the best's score) as a row, so a best
 * made before the table existed is never lost. It gives way to the run itself once that is in the table. */
function recordRows(storage:Pick<Storage,'getItem'>|undefined,at=new Date()):HighScoreTable{
 const runs:Record<string,unknown[]>={};
 for(const [breakId,r] of Object.entries(readRunRecords(storage)))if(r.best>0)runs[breakId]=[{breakId,score:r.best,bestWave:0,waves:[],combo:false,at:at.toISOString(),rule:TIMED_RUN.rule}];
 return mergeHighScores({runs});
}

const tierRank=(id?:string)=>TIMED_RUN.tiers.findIndex(t=>t.id===id);
/** The browser's run records (the results' BEST and NEW BEST RUN) raised to the table's best at each break, so a best
 * saved on another port or before site data was cleared still counts here. */
function liftRunRecords(storage:Store|undefined,table:HighScoreTable){
 const records=readRunRecords(storage);let changed=false;
 for(const [breakId,runs] of Object.entries(table.runs)){
  const top=runs[0];if(!top)continue;
  const old=records[breakId],tier=runs.reduce<string|undefined>((t,r)=>tierRank(r.tier)>tierRank(t)?r.tier:t,old?.tier);
  const next:RunRecord={best:Math.max(old?.best??0,top.score),...(tier?{tier:tier as RunTierId}:{}),combo:!!old?.combo||runs.some(r=>r.combo),runs:Math.max(old?.runs??0,runs.length),rule:TIMED_RUN.rule};
  if(!old||next.best!==old.best||next.tier!==old.tier||next.combo!==old.combo||next.runs!==old.runs){records[breakId]=next;changed=true;}
 }
 if(changed)try{storage?.setItem(RUN_RECORDS_KEY,JSON.stringify(records));}catch{/* Kept in the table. */}
}

/** This browser's table to the save file; the file's whole table back (or undefined: no dev server, or it failed). */
async function sendToFile(table:HighScoreTable,fetchImpl:typeof fetch=fetch):Promise<HighScoreTable|undefined>{
 try{
  const res=await fetchImpl(HIGH_SCORES_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(table)});
  return res.ok?mergeHighScores(await res.json()):undefined;
 }catch{return undefined;}
}

let persistAsked=false;
/** Asks the browser not to clear this site's storage when space runs low (it may say no; nothing changes then). */
function askToPersist(){
 if(persistAsked)return;persistAsked=true;
 try{void (globalThis.navigator as Navigator|undefined)?.storage?.persist?.().catch(()=>{});}catch{/* Not offered. */}
}

/** On load: this browser's table, its older run records and the save file, merged and kept in both places. */
export async function syncHighScores(storage:Store|undefined,options:HighScoreSync={}):Promise<HighScoreTable>{
 askToPersist();
 const local=mergeHighScores(readHighScores(storage),recordRows(storage));
 const saved=options.server?await sendToFile(local,options.fetch):undefined;
 const table=saved?mergeHighScores(local,saved):local;
 writeHighScores(storage,table);liftRunRecords(storage,table);
 return table;
}

/** A finished run into the table: kept in this browser at once and sent on to the save file. Returns the table and the
 * run's place in its break's (0 = the new best, -1 = not in the top HIGH_SCORES.kept). */
export function recordRunScore(storage:Store|undefined,run:RunScore,options:HighScoreSync={}){
 const table=mergeHighScores(readHighScores(storage),{runs:{[run.breakId]:[run]}});
 writeHighScores(storage,table);liftRunRecords(storage,table);
 const sent=options.server?sendToFile(table,options.fetch).then(saved=>{if(saved)writeHighScores(storage,mergeHighScores(readHighScores(storage),saved));return saved;}):Promise.resolve(undefined);
 return {table,rank:highScoreRank(table,run),sent};
}
