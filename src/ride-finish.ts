import {Vector3} from 'three';
import {hasBreakFinale,BREAK_CONFIG,type BreakId} from './break-profile';
import type {TrickScore} from './surf-scoring';
import {reefLine,reefShoreOffset,sampleReef} from './reef-topography';
import {isNewFinish,newFinishDestination,finishVenueYaw} from './finish-venue-profile';
import {tavaruaBeachHeight} from './tavarua-island';
import {judgeSurfWave,type JudgeCards,type JudgedWave} from './surf-wave-judging';
import type {HeatSnapshot} from './surf-heat';

export const FINISH_CUT_SECONDS=.35;
export const FINISH_REVEAL_START=.45;
export const FINISH_CARD_INTERVAL=.6;
export const FINISH_RESULTS_SECONDS=FINISH_REVEAL_START+4*FINISH_CARD_INTERVAL;
export const FINISH_REVEAL_SECONDS=3;
export interface FinishSummary {total:number;count:number;cards:JudgeCards;judging:JudgedWave;best:string;preview:boolean;heat?:HeatSnapshot}
/** The judges see the ride's banked moves and its errors (surf-scoring `judged`), and its stacks' lift (stack-bonus.ts
 * StackBonus.lift). They never change the earned score. */
export function finishSummary(total:number,count:number,moves:readonly TrickScore[],preview=false,stackLift=0):FinishSummary{
 const judging=judgeSurfWave(moves,stackLift);
 // The best move by the judges' grade, not arcade points.
 const best=[...judging.moves??[]].sort((a,b)=>b.grade-a.grade)[0];
 return {total:Math.max(0,Math.round(total)),count,cards:judging.cards,judging,best:best?`${best.name} · ${best.grade.toFixed(1)} / 10`:'No scored maneuvers',preview};
}
/** Past the ride's end (`end`), out of the tube: in it he rides on till the wave backing off lets him out (break-profile.ts
 * WAVE_END), never carried out of a full tube stood up (the user, Oct 31 2026: "Lets make it end when the wave ends"). */
export function eligibleForFinish(x:number,end:number,failed:boolean,grounded:boolean,unsettled:boolean,hiddenPhase:string,tubed=false){
 return Number.isFinite(x)&&Number.isFinite(end)&&x>=end&&!failed&&grounded&&!unsettled&&!tubed&&!['transfer','riding','returning'].includes(hiddenPhase);
}
export function finishDestination(id:BreakId,start:Vector3,length?:number){
 if(isNewFinish(id))return newFinishDestination(id,start,length);
 const x=start.x+(id==='cloudbreak'?65:40),z=id==='jbay'?reefLine(id,x)+reefShoreOffset(x)+15:start.z+65;
 return new Vector3(x,id==='jbay'?sampleReef(id,x,z).height:tavaruaBeachHeight(0,0),z);
}
const smooth=(n:number)=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
/** Every venue starts directly in its judging shot; there is no travel phase. */
export function createRideFinish(){
 let active=false,age=0,id:BreakId='jbay',summary:FinishSummary|undefined,length=480;
 const target=new Vector3(),position=new Vector3();
 return {start(breakId:BreakId,from:Vector3,_heading:number,result:FinishSummary,rideLength?:number){
  if(active||!hasBreakFinale(breakId)||!result.preview&&result.heat&&!result.heat.complete)return false;
  active=true;age=0;id=breakId;length=rideLength??BREAK_CONFIG[id].length;target.copy(finishDestination(id,from,length));position.copy(target);summary=result;return true;
 },
 reset(){active=false;age=0;summary=undefined;},step(dt:number){if(active&&dt>0&&Number.isFinite(dt))age+=dt;},
 get active(){return active;},get age(){return age;},get id(){return id;},get target(){return target;},get length(){return length;},get summary(){return summary;},
 get phase(){return !active?'idle':age<FINISH_REVEAL_START?'cut':age<FINISH_REVEAL_START+FINISH_REVEAL_SECONDS?'judging':'celebration';},
 sample(){
  position.copy(target);
  return {position,heading:finishVenueYaw(id),standing:active?1:0,judging:active?smooth((age-FINISH_REVEAL_START)/1.8):0,onFoot:active,cutOpacity:active?1-smooth(age/FINISH_CUT_SECONDS):0};
 }
 };
}
export type RideFinish=ReturnType<typeof createRideFinish>;
