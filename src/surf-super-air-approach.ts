import {breakOpportunities} from './break-cues';
import {breakPosition,type BreakProfile} from './break-profile';
import type {DynamicRide} from './surf-dynamics';
import {SUPER_AIR} from './surf-super-air';
import {waveOpportunity,type WaveSettings} from './wave';

export const SUPER_AIR_WARNING_SECONDS=3;
type Approach=Pick<DynamicRide,'x'|'velocityAlong'|'reason'|'aerial'>;

/** Three seconds of down-line travel, not distance to the lip. Advisory only:
 * no charge/speed requirement, no reward, and no change to the wave or physics.
 * Observe once per simulation step; paused/contact inspection never calls it. */
export function createSuperAirApproachCue(){
 let profile:BreakProfile|undefined;
 const announced=new Set<number>();
 return {
  reset(){profile=undefined;announced.clear();},
  step(m:Approach,time:number,s:WaveSettings,enabled=true){
   if(!enabled||s.secret)return null;
   if(profile!==s.profile){profile=s.profile;announced.clear();}
   if(!profile||m.reason||m.aerial.phase!=='grounded'||m.aerial.transfer
    ||!Number.isFinite(m.x)||!Number.isFinite(m.velocityAlong)||!Number.isFinite(time)||m.velocityAlong<=.5)return null;
   for(const op of breakOpportunities(profile)){
    if(op.kind!=='air'||announced.has(op.progress))continue;
    const apex=breakPosition(profile,op.progress),distance=apex-m.x;
    if(distance<=0||distance/m.velocityAlong>SUPER_AIR_WARNING_SECONDS)continue;
    if(m.aerial.spentSuperWedges.includes(`${profile.id}:${profile.seed}:${op.progress}`))continue;
    // A fast rider may arrive before the patch forms or after it collapses.
    // Check the same physical cue at the estimated arrival, not an invisible
    // bonus section, while permitting the sound before draw-up is fully visible.
    const cue=waveOpportunity(apex,time+distance/m.velocityAlong,s);
    if(cue.kind!=='air'||cue.strength/op.strength<SUPER_AIR.minFormation)continue;
    announced.add(op.progress);return op;
   }
   return null;
  },
 };
}

/** Shared by the live hint and opt-in rail assistance. Never grants a reward. */
export function superAirOpportunity(m:DynamicRide,time:number,s:WaveSettings){
 if(!s.profile||s.secret||m.reason||m.aerial.phase!=='grounded'||m.aerial.transfer||m.takeoff&&m.takeoff.phase!=='riding'||m.barrel.inside||m.velocityAlong<=.5)return null;
 for(const op of breakOpportunities(s.profile)){
  if(op.kind!=='air'||m.aerial.spentSuperWedges.includes(`${s.profile.id}:${s.profile.seed}:${op.progress}`))continue;
  const distance=breakPosition(s.profile,op.progress)-m.x;
  if(distance < -op.radius*SUPER_AIR.apexRadiusFraction||distance>Math.max(16,m.velocityAlong*3))continue;
  const cue=waveOpportunity(breakPosition(s.profile,op.progress),time+Math.max(0,distance)/m.velocityAlong,s);
  if(cue.kind==='air'&&cue.strength/op.strength>=SUPER_AIR.minFormation)return {distance,radius:op.radius};
 }
 return null;
}
/** Holding launch requests help with the approach. Deliberate steering wins;
 * the existing hull/fin solver still turns the board and supplies all velocity. */
export function superAirApproachRail(m:DynamicRide,rail:number,held:boolean,time:number,s:WaveSettings){
 if(!m.aerial.superAirReady||!held||Math.abs(rail)>.2||m.speed<SUPER_AIR.minSpeed||m.u<.10||m.u>.255)return rail;
 const opportunity=superAirOpportunity(m,time,s);
 if(!opportunity||opportunity.distance>opportunity.radius+14)return rail;
 return Math.max(-.9,Math.min(.9,(1.05-m.heading)*2.5-m.yawRate*.65));
}
