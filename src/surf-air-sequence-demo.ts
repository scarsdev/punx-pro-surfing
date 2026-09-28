import {isExtensionAir} from './surf-air-tricks';
import type {AerialState} from './surf-aerial';
import {airTrickDemoInput,type AirTrickId,type AirTrickDemoTiming} from './surf-air-tricks';
import type {AerialGrabId} from './surf-aerial-grabs';

export interface AirSequencePlan {specials:{id:AirTrickId;turns:1|2|3}[];grab?:AerialGrabId;fumbleFirst?:boolean}
/** Laboratory only: emits exactly the same press/hold/release intents as a
 * player. It never sets launch reward, height, catch, collision or points. */
export function airSequenceDemoInput(plan:AirSequencePlan,a:AerialState,timing:AirTrickDemoTiming='clean'){
 const next=plan.specials[a.trick.completed?.length??0];
 if(!next)return {trick:{held:false,id:null},grab:plan.grab??null};
 if(a.trick.catchMode==='auto')return {trick:a.trick.phase==='caught'?{id:next.id,held:!a.trick.wasHeld,strength:1}:airTrickDemoInput(next.id,a.trick,a.flightTime,a.height),grab:null};
 if(plan.fumbleFirst&&!a.trick.retryUsed&&!(a.trick.completed?.length)&&a.trick.phase==='executing'){
  return {trick:{held:isExtensionAir(next.id)?a.trick.heldTime<.30:a.trick.rotation<310*Math.PI/180,id:next.id,strength:1},grab:null};
 }
 if(plan.fumbleFirst&&a.trick.phase==='retry'){
  const reset=a.trick.retryReset!;
  return {trick:{held:reset.elapsed/reset.duration*360>=356,id:next.id,strength:1},grab:null};
 }
 if(a.trick.phase==='caught')return {trick:{held:true,id:next.id,strength:1},grab:null};
 return {trick:airTrickDemoInput(next.id,a.trick,a.flightTime,a.height,timing,next.turns),grab:null};
}
