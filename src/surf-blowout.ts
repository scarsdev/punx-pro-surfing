/**
 * Barrel blowouts (Teahupoo reference: three rides where the tube compresses
 * and a huge plume of spray blasts out of the barrel). During a long barrel the
 * trapped air can blow out at random: the blast shoves the rider up the face
 * toward the lip and spits them forward, while spray fills the tube. Bounded
 * accelerations only; the rail still answers, so a rider can fight it down.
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
 /** Peak acceleration up the face toward the lip, and forward out of the tube (m/s^2). */
 across:9.5,along:8,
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
