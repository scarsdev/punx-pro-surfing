import type {TrickScore} from './surf-scoring';

export const LANDING_ROTATIONS=[900,1080,1260,1440] as const;
export type LandingRotation=typeof LANDING_ROTATIONS[number];
export const LANDING_IMPACTS={
 900:{duration:1.35,power:1,shake:5,particles:74,rings:2},
 1080:{duration:1.5,power:1.18,shake:8,particles:96,rings:2},
 1260:{duration:1.7,power:1.48,shake:15,particles:128,rings:3},
 1440:{duration:1.95,power:1.9,shake:27,particles:176,rings:4},
} as const;

/** The landing stamp must match the banked spin shown in the score/combo.
 * Flips and specials have their own names/points, not extra horizontal spin. */
export function landingRotation(score:TrickScore):LandingRotation|null{
 if(score.kind!=='air'||score.status!=='banked'||score.points<=0)return null;
 const spin=Number.isFinite(score.rotation)?Math.abs(score.rotation):0;
 return LANDING_ROTATIONS.find(degrees=>spin===degrees)??null;
}

/** Scoring IDs increase within a ride. A ride-out bonus can replace a score
 * object without creating another landing; reset explicitly for a new ride. */
export function createLandingImpactTracker(){
 let handled=-1;
 return {reset(){handled=-1;},consume(score:TrickScore|null):LandingRotation|null{
  if(!score||score.status==='building'||!Number.isFinite(score.id)||score.id<=handled)return null;
  handled=score.id;
  return landingRotation(score);
 }};
}

export function landingImpactFrame(degrees:LandingRotation,elapsed:number,reduced=false){
 const config=LANDING_IMPACTS[degrees],t=Math.max(0,Number.isFinite(elapsed)?elapsed:config.duration);
 const fade=Math.max(0,Math.min(1,(config.duration-t)/.3));
 const envelope=Math.pow(Math.max(0,1-t/(degrees===1440?1.25:.65)),2);
 const shake=reduced?0:config.shake*envelope;
 return {active:t<config.duration,t,opacity:fade,
  x:shake?shake*(Math.sin(t*83)+.4*Math.sin(t*137)):0,y:shake?shake*(Math.cos(t*101)+.3*Math.sin(t*67)):0,
  scale:reduced?1:1+1.15*Math.exp(-t*21)-.1*Math.sin(t*24)*Math.exp(-t*8),
  worldScale:reduced?1:1+config.shake*.002*envelope};
}
