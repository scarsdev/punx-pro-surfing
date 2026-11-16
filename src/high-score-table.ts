/**
 * The high-score table (user, Nov 15 2026, after an 858,363 2-minute run at Beran Island: "can we try to save high
 * scores somehow permanently"): every 2-minute run goes into a table of each break's best runs. Pure data only, no DOM:
 * the game (high-scores.ts) and the dev server's save file (scripts/high-scores-plugin.ts) share it, so both read,
 * check and merge a table the same way.
 */

export const HIGH_SCORES={
 version:1 as const,
 /** Runs kept per break. */
 kept:10,
 /** Only runs scored under this rule (timed-run.ts TIMED_RUN.rule, best two waves) go in: the Oct 16 - Nov 12 runs where
  * every wave added up scored far higher, so they would sit above every run made since. */
 rule:'best-two',
};

/** One 2-minute run in the table. */
export interface RunScore {
 breakId:string;
 /** The run's score: its best two waves added together. */
 score:number;
 /** The best wave of the run, and every wave that scored (in order). Both are 0 / empty for a best carried over from a
  * browser's old record, which kept only the score. */
 bestWave:number;waves:number[];
 /** The highest target made (timed-run.ts tier id) and whether C-O-M-B-O was done. */
 tier?:string;combo:boolean;
 /** When it was made (ISO time). */
 at:string;
 surferId?:string;board?:string;
 /** Wave height (m). */
 height?:number;
 rule:string;
}
export interface HighScoreTable {version:1;runs:Record<string,RunScore[]>}

export const emptyHighScores=():HighScoreTable=>({version:HIGH_SCORES.version,runs:{}});

const SLUG=/^[a-z0-9][a-z0-9-]{0,39}$/;
const slug=(v:unknown)=>typeof v==='string'&&SLUG.test(v)&&!['__proto__','constructor','prototype'].includes(v)?v:undefined;
const points=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<1e10?Math.round(v):undefined;

/** A run as it can be trusted (from storage, a file or a request), or undefined. */
export function cleanRunScore(raw:unknown):RunScore|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
 const r=raw as Record<string,unknown>,breakId=slug(r.breakId),score=points(r.score);
 // (A run that scored nothing is no high score.)
 if(!breakId||!score||r.rule!==HIGH_SCORES.rule)return;
 const time=typeof r.at==='string'?Date.parse(r.at):NaN;if(!Number.isFinite(time))return;
 const waves=Array.isArray(r.waves)?r.waves.slice(0,60).map(points).filter((w):w is number=>w!==undefined):[];
 const tier=slug(r.tier),surferId=slug(r.surferId),board=slug(r.board);
 const height=typeof r.height==='number'&&Number.isFinite(r.height)&&r.height>0&&r.height<40?Math.round(r.height*100)/100:undefined;
 return {breakId,score,bestWave:points(r.bestWave)??Math.max(0,...waves),waves,...(tier?{tier}:{}),combo:r.combo===true,at:new Date(time).toISOString(),
  ...(surferId?{surferId}:{}),...(board?{board}:{}),...(height!==undefined?{height}:{}),rule:HIGH_SCORES.rule};
}

/** The same run, wherever it was saved: its break, score and waves (the time it was saved differs by a moment between the
 * game's copy and the dev server's run log). */
export const runSignature=(r:RunScore)=>`${r.breakId}|${r.score}|${r.waves.join(',')}`;

/** Each break's best runs from any number of tables (each checked): the same run once, best first, ties to the earlier
 * run, HIGH_SCORES.kept a break. A carried-over best (no waves) is dropped once the run itself is in the table. */
export function mergeHighScores(...tables:unknown[]):HighScoreTable{
 const byBreak=new Map<string,Map<string,RunScore>>();
 for(const table of tables){
  const runs=table&&typeof table==='object'?(table as {runs?:unknown}).runs:undefined;
  if(!runs||typeof runs!=='object'||Array.isArray(runs))continue;
  for(const list of Object.values(runs as Record<string,unknown>)){
   if(!Array.isArray(list))continue;
   for(const raw of list.slice(0,200)){
    const run=cleanRunScore(raw);if(!run)continue;
    const runs=byBreak.get(run.breakId)??new Map<string,RunScore>(),key=runSignature(run),had=runs.get(key);
    // Seen twice: one run, its details from either copy, at the earlier time.
    runs.set(key,had?{...run,...had,at:Date.parse(run.at)<Date.parse(had.at)?run.at:had.at}:run);
    byBreak.set(run.breakId,runs);
   }
  }
 }
 const out=emptyHighScores();
 for(const [breakId,runs] of [...byBreak].sort(([a],[b])=>a.localeCompare(b))){
  const all=[...runs.values()],full=new Set(all.filter(r=>r.waves.length).map(r=>r.score));
  out.runs[breakId]=all.filter(r=>r.waves.length||!full.has(r.score))
   .sort((a,b)=>b.score-a.score||Date.parse(a.at)-Date.parse(b.at)).slice(0,HIGH_SCORES.kept);
 }
 return out;
}

/** A break's best runs, best first. */
export const breakHighScores=(table:HighScoreTable,breakId:string):readonly RunScore[]=>table.runs[breakId]??[];
/** Where a run sits in its break's table (0 = the best), or -1 when it didn't make it. */
export const highScoreRank=(table:HighScoreTable,run:RunScore)=>breakHighScores(table,run.breakId).findIndex(r=>runSignature(r)===runSignature(run));
