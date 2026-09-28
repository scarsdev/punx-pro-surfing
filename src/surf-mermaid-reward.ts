import type {SurfScoring,TrickScore} from './surf-scoring';
export const MERMAID_KISS_POINTS=1000;
export const MERMAID_SKILL_KEY='breakwater-mermaid-square-catch-v1';
export const qualifiesForMermaidKiss=(move:TrickScore)=>move.status==='banked'&&move.hiddenPath===true&&move.points>3000&&!move.mermaidBonus;
export interface MermaidCelebration {moveId:number;moveName:string;time:number;preview:boolean;newSkill:boolean}
/** Persistent skill, per-move reward. Preview controls never write an unlock. */
export function createMermaidRewards(storage?:Pick<Storage,'getItem'|'setItem'>){
 let unlocked=false,last:MermaidCelebration|null=null;
 try{unlocked=storage?.getItem(MERMAID_SKILL_KEY)==='unlocked';}catch{}
 return {
  get unlocked(){return unlocked;},get last(){return last;},reset(){last=null;},
  award(score:SurfScoring,moveId:number,time:number,preview=false){
   const move=score.awardMermaidKiss(moveId);if(!move)return null;
   const newSkill=!unlocked;
   if(!preview){unlocked=true;try{storage?.setItem(MERMAID_SKILL_KEY,'unlocked');}catch{}}
   return last={moveId,moveName:move.name,time,preview,newSkill};
  }
 };
}
export type MermaidRewards=ReturnType<typeof createMermaidRewards>;
