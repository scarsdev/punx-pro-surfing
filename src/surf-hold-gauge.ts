/**
 * The timing gauges of the button-held moves (user, Oct 2026: "give it some variance by holding SQUARE button too
 * short or too long and give it a sloppy to perfect back to sloppy gauge"; "if a user holds it past the last sloppy it
 * can become a new 'Lame' move which deducts points and ends combo run. Add Lame to all gauged moves"; "Make these
 * HUDs very easy to see and very easy to use for gamers"). Each gauged move runs one bar, start to end:
 * SLOPPY · GOOD · PERFECT · GOOD · SLOPPY · LAME, in its own units (the Square carve's arc in degrees, the cutback's
 * Circle hold in % of its carve, the frontside re-entry's Square hold in seconds).
 */
export type HoldGrade='sloppy'|'good'|'perfect'|'lame';
/** Boundaries in the move's own units: early sloppy ends at `good`, perfect is `perfect`, late good ends at `late`,
 * late sloppy ends at `lame` (Lame from there), and the bar runs to `max`. */
export interface GaugeZones {good:number;perfect:readonly [number,number];late:number;lame:number;max:number}
/** The bar's zones as shares (0-1) of its length, in order: where each ends (the last at 1). */
export type GaugeBar=readonly [sloppy:number,good:number,perfect:number,goodLate:number,sloppyLate:number,lame:number];

/** Lame: points taken off the ride (never below nothing) and the combo run ended. */
export const LAME={penalty:400} as const;

/** The three gauged moves. */
export const HOLD_GAUGES={
 /** Square power carve: the course arc (deg) when Square is let go (surf-arc-meter.ts). Past 200 deg, beyond even a
  * roundhouse's swing, it is over-cooked: Lame. */
 carve:{good:58,perfect:[78,105],late:125,lame:200,max:230},
 /** Cutback: Circle held, % of the carve's own arc time (surf-cutback.ts CUTBACK_HOLD); from 125 the tail spins out
  * (the late sloppy), from 145 still held it is Lame, and held on through the whole spin-out he wipes out. */
 cutback:{good:60,perfect:[88,110],late:125,lame:145,max:170},
 /** Frontside re-entry: Square held from the hit, seconds (surf-frontside-snap.ts): through the swing to the nose
  * down is perfect, into the drop sloppy, and on down the face Lame. */
 reentry:{good:.16,perfect:[.28,.42],late:.52,lame:.66,max:.8},
 /** Frontside snap: Triangle held from the hit, seconds (surf-frontside-snap.ts): a tap snaps it round to straight down,
  * held to perfect it pivots on to 4-5 o'clock with the tail driven into the lip, held on the tail is thrown further out
  * (the late sloppy), and on past that Lame; at `max` he lets it go himself. */
 snap:{good:.2,perfect:[.33,.48],late:.6,lame:.78,max:.95},
} as const satisfies Record<string,GaugeZones>;
export type GaugeKind=keyof typeof HOLD_GAUGES;

/** The PERFECT band's width now, as a share of its full width: the flow meter's zone tightens it as the rider heats
 * up (surf-flowmeter.ts FLOW_ZONES perfectWindow). The band keeps its centre; the GOOD on either side takes the rest. */
let perfectScale=1;
export function setPerfectWindowScale(scale:number){perfectScale=Number.isFinite(scale)?Math.max(.2,Math.min(1,scale)):1;}
export const perfectWindowScale=()=>perfectScale;
/** A gauge's PERFECT band now (setPerfectWindowScale). */
export function perfectBand(z:Pick<GaugeZones,'perfect'>):readonly [number,number]{
 const [a,b]=z.perfect;if(perfectScale===1)return z.perfect;
 const c=(a+b)/2,half=(b-a)*perfectScale/2;return [c-half,c+half];
}
/** The grade a release at `value` earns. */
export function gradeHold(z:GaugeZones,value:number):HoldGrade{
 const v=Number.isFinite(value)?value:0,[p0,p1]=perfectBand(z);
 if(v>=z.lame)return 'lame';
 if(v>=p0&&v<=p1)return 'perfect';
 if(v>=z.good&&v<z.late)return 'good';
 return 'sloppy';
}
/** The bar's zone ends as shares of its length. */
export function gaugeBar(z:GaugeZones):GaugeBar{
 const at=(v:number)=>Math.max(0,Math.min(1,v/z.max)),[p0,p1]=perfectBand(z);
 return [at(z.good),at(p0),at(p1),at(z.late),at(z.lame),1];
}
/** Dead centre (user, Oct 2026: "if the user times the perfect so it executes on the central bar of the gauge then make a
 * perfect celebratory animation across the gauge area and give me a sfx event for that also"): let go in the middle
 * `share` of the PERFECT zone, the gauge celebrates and HOLD_BULLSEYE_EVENT plays. */
export const BULLSEYE={share:1/3} as const;
/** The audio slot (audio-allocations.ts) for a dead-centre perfect. */
export const HOLD_BULLSEYE_EVENT='sfx:hold-perfect-centre';
/** Whether a release at `value` is dead centre. */
export function isBullseye(z:GaugeZones,value:number){
 const [a,b]=perfectBand(z),half=(b-a)*BULLSEYE.share/2;
 return Number.isFinite(value)&&Math.abs(value-(a+b)/2)<=half;
}
/** The dead-centre band along the bar (shares), from its zones. */
export function bullseyeBand(bar:GaugeBar):readonly [number,number]{
 const a=bar[1],b=bar[2],half=(b-a)*BULLSEYE.share/2,c=(a+b)/2;
 return [c-half,c+half];
}
/** Where `value` sits along the bar (0-1). */
export const gaugeProgress=(z:GaugeZones,value:number)=>Math.max(0,Math.min(1,(Number.isFinite(value)?value:0)/z.max));
/** The multiplier each grade puts on the move's points (Lame is scored apart: LAME). */
export const holdMultiplier=(grade:HoldGrade|'spun'|null|undefined)=>grade==='perfect'?1.35:grade==='good'?1.15:grade==='sloppy'?.85:grade==='spun'?.6:1;
