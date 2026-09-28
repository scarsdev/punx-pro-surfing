import type {TrickScore} from './surf-scoring';

export type FlowScore=Pick<TrickScore,'id'|'points'|'status'|'kind'|'rotation'|'moves'>;
/** A successfully landed sequence needs two air elements. A completed spin
 * counts once alongside grabs/specials; additional rotations alone are not a combo. */
export function qualifiesForFlow(score:FlowScore){
 const elements=(score.moves?.length??0)+(Number.isFinite(score.rotation)&&Math.abs(score.rotation)>=180?1:0);
 return score.status==='banked'&&score.kind==='air'&&Number.isFinite(score.points)&&score.points>0&&elements>=2;
}

/** One landed combo point = one unit of flow, once per completed air. */
export const FLOW_CAPACITIES={easy:15000,medium:35000,hard:50000} as const;
export type FlowDifficulty=keyof typeof FLOW_CAPACITIES;
export const isFlowDifficulty=(value:unknown):value is FlowDifficulty=>value==='easy'||value==='medium'||value==='hard';
export function readFlowDifficulty():FlowDifficulty{
 try{const query=new URLSearchParams(location.search).get('difficulty');if(isFlowDifficulty(query))return query;
 const saved=localStorage.getItem('wave-warriors-flow-difficulty');if(isFlowDifficulty(saved))return saved;}catch{}
 return 'easy';
}
export function saveFlowDifficulty(value:FlowDifficulty){try{localStorage.setItem('wave-warriors-flow-difficulty',value);}catch{}}
export function createFlowmeter(difficulty:FlowDifficulty='easy'){
 let capacity:number=FLOW_CAPACITIES[difficulty];
 let points=0,revision=0,superAirsUsed=0;
 let change:'reset'|'practice'|'spent'='reset';
 const credited=new Set<number>();
 return {
  get difficulty(){return difficulty;},get capacity(){return capacity;},
  setDifficulty(value:FlowDifficulty){difficulty=value;capacity=FLOW_CAPACITIES[value];points=Math.min(points,capacity);},
  get superAirsUsed(){return superAirsUsed;},
  get points(){return points;},get ratio(){return points/capacity;},
  get ready(){return points>=capacity;},get revision(){return revision;},get change(){return change;},
  award(score:FlowScore){
   if(!qualifiesForFlow(score)||credited.has(score.id))return 0;
   // Later ride-out/bonus updates still score, but cannot create another
   // collection effect or top up a spent meter from the same landed combo.
   credited.add(score.id);
   const added=Math.min(capacity-points,score.points);points+=added;return added;
  },
  fillForPractice(){points=capacity;change='practice';revision++;},
  consume(){if(points<capacity)return false;points=0;superAirsUsed++;change='spent';revision++;return true;},
  nextWave(){superAirsUsed=0;credited.clear();},
  reset(){points=0;superAirsUsed=0;change='reset';revision++;credited.clear();},
 };
}
export type Flowmeter=ReturnType<typeof createFlowmeter>;
