import {createBreakProfile,type BreakId} from './break-profile';
import {generateWaveSets,type SetWave} from './surf-lineup';
import {scoreAir,scoreBarrel,scoreTurn,type TrickScore} from './surf-scoring';
import {averageJudgeCards,judgeSurfWave,type Execution,type JudgedWave} from './surf-wave-judging';
export interface ContestMove {kind:'turn'|'barrel'|'air';label:string;start:number;duration:number;height:number;spin:number;landed:boolean;score:TrickScore}
export type ContestDifficulty='tour'|'challenger'|'qs';
export interface ContestRide {id:string;index:number;number:number;wave:SetWave;start:number;end:number;moves:ContestMove[];difficulty?:ContestDifficulty}
export interface ContestPlan {waves:readonly SetWave[];rides:ContestRide[];difficulty:ContestDifficulty}
const cache=new Map<string,ContestPlan>();
/** Challenger opponents are deliberately readable learners. Scale their
 * single judged result once at the heat boundary; do not dampen a stored wave
 * again during frame advancement or restore. */
// (The user, Nov 26 2026: the contests' surfers "are too easy to beat ... can we make it harder": .55 → .8 here, the QS
// .8 → .95, and the tour's own field scored up a fifth.)
export const CHALLENGER_SCORE_SCALE=.8;
/** The World Tour career's Qualifying Series (career-ladder.ts): a field between the learners and the tour's. */
export const QS_SCORE_SCALE=.95;
/** The tour's own field (the CT, the Pro Tour): its authored rides, marked up. */
export const TOUR_SCORE_SCALE=1.2;
/** Only what a heat stores (cards and criteria, as recordHeatWave keeps the player's): the per-move breakdown stays out
 * of saves, so a restored heat reads the same. */
export function judgeCpuWave(wave:JudgedWave,difficulty:ContestDifficulty='tour'):JudgedWave{
 const scale=difficulty==='tour'?TOUR_SCORE_SCALE:difficulty==='qs'?QS_SCORE_SCALE:CHALLENGER_SCORE_SCALE;
 return {...averageJudgeCards(wave.cards.map(score=>Math.min(10,Math.round(score*scale*10)/10)) as [number,number,number,number,number]),...(wave.criteria?{criteria:{...wave.criteria}}:{})};
}
/** How cleanly a CPU rider (skill q, 0–1) did an authored move: the better the rider, the more often it is perfect;
 * the harder the move (`hard`, 0–1), the less often. */
export function cpuExecution(q:number,roll:number,hard=0):Execution{
 const perfect=Math.max(0,(q-.7-.12*hard)*1.3),clean=Math.min(1-perfect,.5-.1*hard);
 return roll<perfect?'perfect':roll<perfect+clean?'clean':'sloppy';
}
/** Shared seeded choreography: rendering and judging consume these exact moves.
 * Background opponents are authored AI rides, not the player's input solver. */
export function contestPlan(breakId:BreakId,seed:number,opponents=1,difficulty:ContestDifficulty='tour'):ContestPlan{
 const key=`${breakId}:${seed}:${opponents}:${difficulty}`;const cached=cache.get(key);if(cached)return cached;
 const waves=generateWaveSets({profile:createBreakProfile(breakId,seed),seed,duration:210,baseHeight:4.2})
  .map(w=>({...w,arrival:w.arrival-10})).filter(w=>w.arrival<170);
 const rides:ContestRide[]=[],counts=[0,0,0];
 for(const wave of waves){
  const index=wave.ordinal;if(index>=opponents)continue;
  const number=++counts[index];let state=(seed+number*104729+index*7919)>>>0;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const q=.55+random()*.35,duration=breakId==='teahupoo'?10:18;
  const kinds:ContestMove['kind'][]=breakId==='teahupoo'?['barrel']:['turn',number%2===1?'air':'barrel',breakId==='jbay'||breakId==='snapper'?'turn':'barrel'];
  let bailed=false;
  // The first air is the showcase 540; after it mostly 360s and 180s, the better the rider the likelier another 540
  // (a landed 540 is an excellent-range move to the judges).
  const spinRoll=random(),halfTurns=number===1||spinRoll<(q-.55)*.6?3:spinRoll<.7?2:1;
  const moves=kinds.map((kind,i):ContestMove=>{
   const height=2.6+q*1.7,spin=Math.PI*halfTurns,start=breakId==='teahupoo'?1:1+i*5;
   const span=kind==='air'?2.2:kind==='barrel'?(breakId==='teahupoo'?7:4):3;
   const landed=!bailed&&!(number>1&&kind==='air'&&random()<.18);if(!landed)bailed=true;
   const scored=kind==='air'?scoreAir({duration:span,height,spin,holds:{indy:1.5},landingAngle:(1-q)*.3,impact:5,landed})
    :kind==='turn'?scoreTurn({duration:span,arc:1+q*2,bank:.25+q*.45,slip:(1-q)*.2,entrySpeed:12,exitSpeed:11,power:1,grab:0,minU:.16,maxU:.25})
    :scoreBarrel({duration:span,danger:(1-q)*.3,slip:.02,exitSpeed:12,clean:landed});
   // Pros, not perfect: the judges see how cleanly each authored move was done, when it banked and on how big a wave.
   const execution=cpuExecution(q,random(),kind==='air'&&halfTurns>=3?1:0);
   return {kind,label:kind==='air'?`Indy ${Math.round(spin/Math.PI*180)}`:kind==='turn'?'Power carve':'Barrel ride',start,duration:span,height,spin,landed,score:{...scored,status:landed?'banked':'bailed',execution,at:start+span,waveHeight:wave.height,...(kind==='barrel'?{depth:.25+q*.45}:{})}};
  });
  rides.push({id:`cpu-${index}-${number}`,index,number,wave,start:wave.arrival,end:Math.min(180,wave.arrival+duration),moves,difficulty});
 }
 const result={waves,rides,difficulty};if(cache.size>64)cache.clear();cache.set(key,result);return result;
}
export const judgeContestRide=(ride:ContestRide,difficulty:ContestDifficulty=ride.difficulty??'tour')=>judgeCpuWave(judgeSurfWave(ride.moves.filter(m=>ride.start+m.start+m.duration<=ride.end).map(m=>m.score)),difficulty);
/** Seeking, pausing or a player's restart cannot reroll a maneuver. */
export function contestRideAt(plan:ContestPlan,index:number,time:number){return plan.rides.find(r=>r.index===index&&time>=r.start&&time<r.end);}
export function contestMoveAt(ride:ContestRide,time:number){const age=time-ride.start;return ride.moves.find(m=>age>=m.start&&age<m.start+m.duration);}
