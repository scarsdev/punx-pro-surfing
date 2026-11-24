/** Timing rules for a grounded Square power carve.
 *
 * The meter follows the scorer's accumulated course arc. It deliberately does
 * not use board bank or input duration: those values describe the rider's
 * posture/load, while course is the distance the board actually travelled
 * through the turn.
 */
import {HOLD_GAUGES,gaugeBar,gaugeProgress,perfectBand,type GaugeBar} from './surf-hold-gauge';
/** 'lame': carved on past the last sloppy (HOLD_GAUGES.carve.lame): over-cooked, a Lame (surf-hold-gauge.ts). */
export type SquareArcTiming='perfect'|'good'|'sloppy'|'lame';

export const SQUARE_ARC_TARGET_DEG=90;
export const SQUARE_ARC_MIN_DEG=25;
export const SQUARE_ARC_METER_MAX_DEG=150;
export const SQUARE_ARC_PERFECT_WINDOW=[78,105] as const;
export const SQUARE_ARC_GOOD_WINDOW=[58,125] as const;

export interface SquareArcMeterState {
 active:boolean;
 arc:number;
 degrees:number;
 progress:number;
 targetProgress:number;
 eligible:boolean;
 timing:SquareArcTiming|'spun'|null;
 /** Another move's gauge on the same HUD (the cutback's hold, surf-cutback.ts; the re-entry's and the frontside snap's,
  * surf-frontside-snap.ts; the backside tailslide's, surf-backside-reo.ts): its own titles and readout. */
 kind?:'cutback'|'reentry'|'snap'|'tailslide';readout?:string;
 /** The timing bar (surf-hold-gauge.ts): its zones, and where the marker is along it (0-1). */
 bar?:GaugeBar;at?:number;
 /** Let go already, before the gauge was ever up (a tap on the way to the lip): not live, but its result is shown. */
 released?:boolean;
}

const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(n)?n:lo));
const toDegrees=(arc:number)=>Math.abs(arc)*180/Math.PI;

/** Returns the release grade at the physical course arc. */
export function squareArcTiming(degrees:number):SquareArcTiming|null {
 const arc=Math.abs(Number.isFinite(degrees)?degrees:0);
 if(arc<SQUARE_ARC_MIN_DEG)return null;
 if(arc>=HOLD_GAUGES.carve.lame)return 'lame';
 // The flow meter's zone narrows the band about its centre (surf-hold-gauge.ts perfectBand).
 const [p0,p1]=perfectBand({perfect:SQUARE_ARC_PERFECT_WINDOW});
 if(arc>=p0&&arc<=p1)return 'perfect';
 if(arc>=SQUARE_ARC_GOOD_WINDOW[0]&&arc<=SQUARE_ARC_GOOD_WINDOW[1])return 'good';
 return 'sloppy';
}

/** Build the state consumed by the HUD. Progress keeps overrun visible until
 * the bounded meter end instead of snapping to the sweet spot at 90 degrees.
 */
export function squareArcMeterState(arc:number,active:boolean):SquareArcMeterState {
 const safeArc=Number.isFinite(arc)?arc:0, degrees=toDegrees(safeArc);
 return {active,arc:safeArc,degrees,progress:clamp(degrees/SQUARE_ARC_METER_MAX_DEG),
  targetProgress:SQUARE_ARC_TARGET_DEG/SQUARE_ARC_METER_MAX_DEG,
  eligible:degrees>=SQUARE_ARC_MIN_DEG,timing:active?squareArcTiming(degrees):null,
  bar:gaugeBar(HOLD_GAUGES.carve),at:gaugeProgress(HOLD_GAUGES.carve,degrees)};
}

export const squareArcMultiplier=(timing:SquareArcTiming|'spun'|null|undefined)=>timing==='perfect'?1.35:timing==='good'?1.15:timing==='sloppy'?.85:timing==='spun'?.6:1;
