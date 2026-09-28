import type {TrickScore} from './surf-scoring';
import {createScoreDiscipline,formulaPoints,type ScoreFactors} from './surf-score-formula';

export type JudgeCards=readonly [number,number,number,number,number];
export interface JudgeCriteria {commitment:number;difficulty:number;variety:number;combination:number;speedPowerFlow:number}
export interface JudgedWave {cards:JudgeCards;dropped:readonly [number,number];score:number;criteria?:JudgeCriteria}
const unit=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
/** Drop exactly one high and one low, including when several judges tie. */
export function averageJudgeCards(cards:JudgeCards):JudgedWave{
 if(cards.length!==5||cards.some(n=>!Number.isFinite(n)||n<0||n>10))throw new Error('Five judge scores from 0 to 10 are required');
 const order=cards.map((score,index)=>({score,index})).sort((a,b)=>a.score-b.score||a.index-b.index);
 const score=Math.round((order[1].score+order[2].score+order[3].score)/3*100)/100;
 return {cards:[...cards],dropped:[order[0].index,order[4].index],score};
}

/** The same six-factor points as free surf, mapped onto a bounded ten-point
 * scale. No second execution/quantity proxy and no arcade cosmetic bonuses.
 * The five cards agree: this is deterministic game judging, not fake variance. */
export const JUDGE_POINT_SCALE=3000;
export function judgeSurfWave(moves:readonly TrickScore[]):JudgedWave{
 const banked=moves.filter(m=>m.status==='banked');
 if(!banked.length)return averageJudgeCards([0,0,0,0,0]);
 const discipline=createScoreDiscipline();
 const factors=banked.map(m=>m.factors?.tracked?m.factors:discipline.bank(m));
 const points=factors.reduce((sum,f)=>sum+formulaPoints(f),0);
 const mark=Math.round(Math.min(10,10*(1-Math.exp(-points/JUDGE_POINT_SCALE)))*100)/100;
 // Weighted diagnostics describe the maneuvers that actually earned the score;
 // hundreds of near-zero repeated moves cannot drown out an excellent section.
 const weight=Math.max(1,points);
 const mean=(f:(v:ScoreFactors)=>number)=>unit(factors.reduce((sum,v)=>sum+unit(f(v))*formulaPoints(v),0)/weight);
 return {...averageJudgeCards([mark,mark,mark,mark,mark]),criteria:{commitment:mean(f=>f.commitment-.5),difficulty:mean(f=>f.difficulty/2500),variety:mean(f=>f.variety/1.24),combination:mean(f=>(f.combination-1)/4),speedPowerFlow:mean(f=>(f.speedPowerFlow-.8)/.5)}};
}

export function validJudgeCriteria(raw:unknown):raw is JudgeCriteria {const c=raw as JudgeCriteria;return !!c&&[c.commitment,c.difficulty,c.variety,c.combination,c.speedPowerFlow].every(n=>Number.isFinite(n)&&n>=0&&n<=1);}
