import {breakOpportunities} from './break-cues';
import {breakPosition} from './break-profile';
import {waveOpportunity,type WaveSettings} from './wave';

/** Arcade tuning, not measured surf mechanics. One Super Air per full Flowmeter. */
export const SUPER_AIR={multiplier:2,liftScale:1.22,minSpeed:7.5,minAcross:2.5,minCharge:.20,
 maxReleaseAge:.18,apexRadiusFraction:.85,minFormation:.30,rideOut:.75,recoveryLimit:2.5} as const;
/** A qualified ramp supplies enough baseline projection for a linked sequence.
 * Approach speed and compression can add a bounded amount at launch. Never called from trick input; flight remains ballistic. */
export function superAirLaunchLift(base:number,speed:number,charge:number){
 const loading=Math.max(0,Math.min(1,(charge-SUPER_AIR.minCharge)/.3));
 const extra=Math.max(0,speed-12)*(.65+.25*loading);
 return Math.min(21.5,Math.max(19.5,base*SUPER_AIR.liftScale+extra));
}
/** Super air heights by level (the user, Oct 21 2026: "lets reduce the heights of the superairs theyre just a tad too
 * extreme for learner gamers. Save what they are now for pro users later in the game and make superairs have 3 height
 * grades: grom and ripper 50% higher than normal air, QS 75% higher than normal air, CT 100% higher than normal air
 * heights. Then later on with stat points and extra skills added they can unlock the current super air heights"): its
 * apex this many times the same launch's ordinary air. 'pro' is the old rocket (superAirLaunchLift, ~4-5x an ordinary
 * air), kept for that unlock. The game sets each session's (setSuperAirGrade) with its air speed's level (air-speed.ts);
 * modules and tests fly a grom's. */
export const SUPER_AIR_GRADES={grom:1.5,ripper:1.5,qs:1.75,ct:2} as const;
export type SuperAirGrade=keyof typeof SUPER_AIR_GRADES|'pro';
let grade:SuperAirGrade='grom';
export function setSuperAirGrade(next:SuperAirGrade){grade=next;}
export const superAirGrade=()=>grade;
/** The super air's launch lift (m/s) off an ordinary air's `base` with the wave's own lift `carryY` under it: the apex
 * (which goes with the square of the whole launch speed) SUPER_AIR_GRADES times the ordinary air's; the pro grade's,
 * the old fixed rocket. */
export function superAirGradeLift(base:number,carryY:number,speed:number,charge:number,level:SuperAirGrade=grade){
 if(level==='pro')return superAirLaunchLift(base,speed,charge);
 return Math.max(base,Math.sqrt(SUPER_AIR_GRADES[level])*Math.max(0,carryY+base)-carryY);
}
export interface SuperAirReward {wedge:string;multiplier:number;liftScale:number;perfectLandingOnly?:boolean;waveOrdinal?:number}
/** Second and later earned launches on this wave share one capped bonus. */
export const superAirAirtimeScale=(reward:Pick<SuperAirReward,'waveOrdinal'>|null|undefined)=>(reward?.waveOrdinal??1)>=2?1.3:1;
export const superAirPointMultiplier=(waveOrdinal:number)=>waveOrdinal>=2?3:SUPER_AIR.multiplier;
export const superAirFlameIntensity=(reward:Pick<SuperAirReward,'waveOrdinal'>|null|undefined)=>(reward?.waveOrdinal??1)>=2?2:1;
/** A full Flowmeter upgrades any successful ordinary air. A marked ramp can
 * still supply approach assistance, but is not an activation requirement. */
export function flowSuperAirReward(s:WaveSettings):SuperAirReward{
 return {wedge:`flow:${s.profile?.id??'wave'}`,multiplier:SUPER_AIR.multiplier,liftScale:SUPER_AIR.liftScale,
  ...(s.profile?.id==='teahupoo'?{perfectLandingOnly:true}:{})};
}
export interface SuperAirApproach {x:number;u:number;speed:number;across:number;heading:number;course:number;charge:number;releaseAge:number}

/** Called only after the ordinary physical lip-launch gate succeeds. No input,
 * force, timer or score side effects: this evaluates that one charged launch event. */
export function superAirAtLaunch(p:SuperAirApproach,time:number,s:WaveSettings,spent:readonly string[]=[]):SuperAirReward|null{
 if(!s.profile||!Object.values(p).every(Number.isFinite)||!Number.isFinite(time))return null;
 const slip=Math.abs(Math.atan2(Math.sin(p.heading-p.course),Math.cos(p.heading-p.course)));
 if(p.u<.235||p.u>.255||p.speed<SUPER_AIR.minSpeed||p.across<SUPER_AIR.minAcross||p.charge<SUPER_AIR.minCharge
  ||p.releaseAge<0||p.releaseAge>SUPER_AIR.maxReleaseAge||slip>.45)return null;
 const opportunity=breakOpportunities(s.profile).find(e=>e.kind==='air'&&Math.abs(p.x-breakPosition(s.profile!,e.progress))<=e.radius*SUPER_AIR.apexRadiusFraction);
 if(!opportunity)return null;
 const wedge=`${s.profile.id}:${s.profile.seed}:${opportunity.progress}`;
 const cue=waveOpportunity(p.x,time,s);
 if(spent.includes(wedge)||cue.kind!=='air'||cue.strength/opportunity.strength<SUPER_AIR.minFormation)return null;
 return {wedge,multiplier:SUPER_AIR.multiplier,liftScale:SUPER_AIR.liftScale,...(s.profile.id==='teahupoo'?{perfectLandingOnly:true}:{})};
}

export function cleanSuperAirContact(landingAngle:number,impact:number){
 return Number.isFinite(landingAngle)&&Number.isFinite(impact)&&Math.abs(landingAngle)<=35*Math.PI/180&&impact<=11.5;
}
