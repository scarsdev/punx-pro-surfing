import type {AerialState} from './surf-aerial';
import {isExtensionAir,type AirTrickId} from './surf-air-tricks';

// Announce each earned half-turn milestone from 540 through four full rotations.
export const SUPER_AIR_ROTATION_MILESTONES=[540,720,900,1080,1260,1440] as const;
export const rotationVoiceEvent=(degrees:number)=>`air-rotation:${degrees}`;
const full=Math.PI*2;
export const degreesPerCycle=(id:AirTrickId)=>isExtensionAir(id)?0:id==='mctwist'?540:
 ['madonna','alley-oop','sean-penn'].includes(id)?180:360;
/** Continuous rotation, not the rounded landing card. Completed tricks move
 * into the sequence once; the current caught trick must not be counted twice.
 * Automatic catch yaw and held extension poses are not earned rotations. */
export function superAirRotationDegrees(a:AerialState){
 const completed=(a.trick.completed??[]).reduce((sum,move)=>sum+degreesPerCycle(move.id)*move.turns,0);
 const t=a.trick,current=t.id&&['executing','recovering'].includes(t.phase)&&!t.retryReset&&Number.isFinite(t.rotation)
  ?degreesPerCycle(t.id)*Math.max(0,t.rotation)/full:0;
 return Math.abs(Number.isFinite(a.scoringSpin)?a.scoringSpin:0)*180/Math.PI+completed+current;
}
export type RotationSoundSnapshot={phase:AerialState['phase'];fire:boolean;flightTime:number;rotationDegrees:number};
const flying=(a:RotationSoundSnapshot)=>a.phase==='launch'||a.phase==='flight';
/** One crossing per milestone per flight. Reversing/unwinding cannot re-arm a
 * call; missed cues while muted/hidden are consumed, not announced late. */
export function createAirRotationMilestones(){
 let peak:number|undefined;
 return {reset(){peak=undefined;},step(before:RotationSoundSnapshot,after:RotationSoundSnapshot){
  if(!flying(after)||!after.fire){peak=undefined;return [];}
  if(!Number.isFinite(after.rotationDegrees)||!Number.isFinite(after.flightTime))return [];
  const launch=!flying(before)||!before.fire||after.flightTime<before.flightTime;
  if(launch)peak=0;
  // A controller reset in mid-flight resumes from the observed rotation. It
  // cannot replay all earlier milestones on unmute or tab visibility changes.
  peak??=Number.isFinite(before.rotationDegrees)?Math.max(0,before.rotationDegrees):after.rotationDegrees;
  const reached=SUPER_AIR_ROTATION_MILESTONES.filter(n=>n>peak!+1e-7&&n<=after.rotationDegrees+1e-7);
  peak=Math.max(peak,after.rotationDegrees);return reached;
 }};
}
