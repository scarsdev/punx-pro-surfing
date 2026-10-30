/**
 * Barrel blowouts (Teahupoo reference: three rides where the tube compresses
 * and a huge plume of spray blasts out of the barrel). During a long barrel the
 * trapped air can blow out at random: the blast spits the rider forward out of
 * the tube, level on their line, while spray fills it. A rider staying deep for
 * the score has to hard stall against it (Down, WARM flow and up); without the
 * stall it carries them out onto the shoulder (user, Oct 30 2026: "doesnt always
 * push the surfer into the roof but actually tries to propel them out of the
 * barrel forward"). Bounded accelerations only; the rail still answers.
 */
export const BLOWOUT={
 /** Seconds of continuous cover before a blowout can happen. */
 minTube:2,
 /** Chance per second once eligible (heavy reefs). */
 rate:.42,
 /** Seconds of warning (the tube compresses, the alert SFX plays) before the blast. */
 warning:.7,
 /** Seconds the blast pushes (rise, hold, fade). */
 duration:2.7,
 /** Peak acceleration forward out of the tube (m/s^2), easing off as the board nears `exit` x the peel's speed. A
  * hard tail stall (which also digs in against `hardStall` of it) holds the rider's depth through the blast; a half
  * stall loses 3-8 m; none spits them out onto the shoulder (blowoutPush). */
 along:40,exit:1.65,
 /** Metres out onto the shoulder (ahead of the curl) by which the push has died away. */
 shoulder:3,
 /** Share of the push a hard tail stall digs in against (a half stall, a quarter). */
 hardStall:.5,
 /** Seconds before the same tube can blow out again. */
 cooldown:4,
} as const;

/** Heavy reef tubes that blow out (Skeleton Bay's long sand-bottom glide stays clean). */
export const BLOWOUT_BREAKS=new Set<string>(['teahupoo','desert-point','pipeline','cloudbreak','g-land','hts','macaronis','sunset','temae','beran',
 // Waimea's mega barrel: "user battles the blowout and speed of the huge barrel" (user, Oct 2026).
 'waimea']);
export interface Blowout {active:boolean;age:number;count:number;cooldown:number;strength:number;rng:number;id:number}
export const createBlowout=(seed=1):Blowout=>({active:false,age:0,count:0,cooldown:0,strength:0,rng:(seed*2654435761)>>>0||1,id:0});

function next(b:Blowout){let t=(b.rng=(b.rng+0x6D2B79F5)>>>0);t=Math.imul(t^t>>>15,1|t);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;}

/** 0..1 push envelope: a fast blast, a short hold, then a long fade. */
/** True during the wind-up before the blast. */
export const blowoutWarning=(b:Blowout)=>b.active&&b.age<0;
export function blowoutEnvelope(b:Blowout){
 if(!b.active||b.age<0)return 0;
 const a=b.age/BLOWOUT.duration,rise=Math.min(1,b.age/.14),fall=1-Math.max(0,Math.min(1,(a-.35)/.65));
 return b.strength*rise*fall*fall;
}

/** Forward push (m/s^2) of a blast `blast` (blowoutEnvelope) on a board going `along` m/s down a line peeling at
 * `peelSpeed` m/s, `depth` m behind the curl (surf-barrel.ts breakDistance), its tail stall at `stall`
 * (BarrelState.stall, .8 held hard): full until it nears the exit speed, none past it, gone once it has spat the
 * board `shoulder` m out onto the shoulder, and a hard stall's dug-in tail takes `hardStall` of it. */
export function blowoutPush(blast:number,along:number,peelSpeed:number,depth:number,stall=0){
 const exit=Math.max(12,peelSpeed*BLOWOUT.exit),clamp01=(v:number)=>Math.max(0,Math.min(1,v));
 return BLOWOUT.along*blast*clamp01((exit-along)/3)*clamp01(1+depth/BLOWOUT.shoulder)*(1-BLOWOUT.hardStall*clamp01(stall/.8));
}
/** Advance; returns true on the step a new blowout begins its warning. `heavy` scales the odds (heavy reefs). */
export function stepBlowout(b:Blowout,dt:number,inside:boolean,tubeTime:number,heavy=1){
 if(!(dt>0))return false;
 b.cooldown=Math.max(0,b.cooldown-dt);
 if(b.active){b.age+=dt;if(b.age>=BLOWOUT.duration){b.active=false;b.age=0;b.cooldown=BLOWOUT.cooldown;}return false;}
 if(!inside||tubeTime<BLOWOUT.minTube||b.cooldown>0||heavy<=0)return false;
 if(next(b)<1-Math.exp(-BLOWOUT.rate*heavy*dt)){
  b.active=true;b.age=-BLOWOUT.warning;b.count++;b.id++;b.strength=.8+.2*next(b);return true;
 }
 return false;
}
