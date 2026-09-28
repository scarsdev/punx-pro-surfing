import type {TrickScore} from './surf-scoring';

export const SCORE_DIFFICULTY={turn:120,powerCarve:230,grabRail:200,arcDegree:2.5,turnSecond:65,air:200,halfRotation:250,airMetre:35,grabSecond:220,tailFlair:280} as const;
export const SECTION_WEIGHT={wall:1,air:1.25,barrel:1.65} as const;
export type ScoreSection=keyof typeof SECTION_WEIGHT;
export interface ScoreBasis {difficulty:number;input:number;risk:number;fullness:number;section:ScoreSection}
export interface ScoreFactors {
 commitment:number;difficulty:number;variety:number;combination:number;speedPowerFlow:number;section:number;
 sectionName:ScoreSection;repeat:number;tracked:boolean;
}
export const unit=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
export const commitmentFactor=(input:number,risk:number,fullness:number)=>.5+.3*unit(input)+.35*unit(risk)+.35*unit(fullness);
export function formulaPoints(f:ScoreFactors){return Math.max(0,f.commitment*f.difficulty*f.variety*f.combination*f.speedPowerFlow*f.section);}
/** Rotation counts and Super Air names cannot disguise repeating the same grab.
 * Multi-grab sequences share repetition history with each constituent move. */
export function maneuverKeys(move:TrickScore):string[]{
 if(move.kind==='barrel')return ['barrel'];
 if(move.kind==='air')return move.moves?.length?[...new Set(move.moves.map(m=>`air:${m.kind}:${m.id}`))]:['air:straight'];
 return [`turn:${move.name.toLowerCase().replace(/^super air · /,'')}`];
}
export function createScoreDiscipline(){
 const repetitions=new Map<string,number>();
 function factors(move:TrickScore,flow=1,input?:number,risk?:number):ScoreFactors{
  const basis=move.basis??{difficulty:(move.rawPoints??move.points)/Math.max(.01,move.multiplier??1),input:move.quality,risk:0,fullness:move.quality,section:move.kind==='air'?'air':move.kind==='barrel'?'barrel':'wall'};
  const keys=maneuverKeys(move),repeat=Math.max(...keys.map(k=>repetitions.get(k)??0));
  const novelty=keys.every(k=>!repetitions.has(k))?1+.06*Math.min(4,repetitions.size):1;
  return {commitment:commitmentFactor(input??basis.input,risk??basis.risk,basis.fullness),difficulty:Math.max(0,basis.difficulty),variety:novelty*Math.pow(.62,repeat),combination:1,speedPowerFlow:Math.max(.8,Math.min(1.3,Number.isFinite(flow)?flow:1)),section:SECTION_WEIGHT[basis.section],sectionName:basis.section,repeat,tracked:true};
 }
 return {reset(){repetitions.clear();},factors,
  bank(move:TrickScore,flow=1,input?:number,risk?:number){const result=factors(move,flow,input,risk);if(move.status==='banked'&&move.points>0)for(const k of maneuverKeys(move))repetitions.set(k,(repetitions.get(k)??0)+1);return result;}
 };
}

export interface RideSample {speed:number;bank:number;slip:number;input:number;risk:number;grounded:boolean;eligible:boolean}
/** Time weighted water-contact telemetry. Air time, paddling, paused/replayed
 * frames and wipeouts cannot generate flow; no points are minted by sampling. */
export function createRideScoreTelemetry(){
 let seconds=0,flowSum=0;
 const window:{dt:number;input:number;risk:number}[]=[];let windowTime=0,inputSum=0,riskSum=0;
 return {reset(){seconds=flowSum=windowTime=inputSum=riskSum=0;window.length=0;},
  sample(s:RideSample,dt:number){
   if(!s.eligible||!Number.isFinite(dt)||dt<=0)return;
   if(s.grounded){
    const speed=unit((s.speed-3)/13),rail=unit(Math.abs(s.bank)/.65)*unit(s.speed/10),control=1-unit(Math.abs(s.slip)/.7);
    const flow=.8+.5*(speed*.45+rail*.3+control*unit(s.speed/7)*.25);
    seconds+=dt;flowSum+=flow*dt;
   }
   const input=unit(s.input),risk=unit(s.risk);window.push({dt,input,risk});windowTime+=dt;inputSum+=input*dt;riskSum+=risk*dt;
   // A moving two-second window captures late commitment without allowing one
   // dangerous entry to inflate every later maneuver on a long wave.
   while(windowTime>2&&window.length){const first=window[0],remove=Math.min(first.dt,windowTime-2);first.dt-=remove;windowTime-=remove;inputSum-=first.input*remove;riskSum-=first.risk*remove;if(first.dt<1e-9)window.shift();}
  },
  get seconds(){return seconds;},get flow(){return seconds?flowSum/seconds:1;},
  get input(){return windowTime?unit(inputSum/windowTime):undefined;},get risk(){return windowTime?unit(riskSum/windowTime):undefined;}
 };
}
