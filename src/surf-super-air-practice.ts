import {breakOpportunities} from './break-cues';
import {breakPeelTime,breakPosition} from './break-profile';
import type {WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';

/** Practice positions the approach, never grants a charge, reward or landing.
 * The optional demonstration uses the same held/released input as the player. */
export function superAirPracticeSetup(s:WaveSettings,approachSpeed=12){
 if(!s.profile)return null;
 const op=breakOpportunities(s.profile).find(e=>e.kind==='air');if(!op)return null;
 const apex=breakPosition(s.profile,op.progress),heading=1.05,speed=Math.max(12,Math.min(24,Number.isFinite(approachSpeed)?approachSpeed:12));
 // (Cloudbreak's demo once came more up the face, 1.1, so its descent cleared the throwing lip; peeling 25% faster
 // (break-profile.ts PEEL_PACE) the curl caught that line in the air, and it takes the others' down-line run.)
 const runUp=Math.max(0,(speed-16)/8);
 return {time:40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,apex-8,s.speed),
  x:apex-3-runUp,u:.17-.04*runUp,speed,heading,course:heading,velocityAlong:speed*Math.cos(heading),velocityAcross:speed*Math.sin(heading)};
}
export const superAirDemoHeld=(m:DynamicRide)=>m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.242;
