/** Timing rules for a grounded Square power carve.
 *
 * The meter follows the scorer's accumulated course arc. It deliberately does
 * not use board bank or input duration: those values describe the rider's
 * posture/load, while course is the distance the board actually travelled
 * through the turn.
 */
export type SquareArcTiming='perfect'|'good'|'sloppy';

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
 /** Another move's gauge drawn on the same dial (the cutback's hold, surf-cutback.ts): its own titles and readout. */
 kind?:'cutback';readout?:string;
}

const clamp=(n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(n)?n:lo));
const toDegrees=(arc:number)=>Math.abs(arc)*180/Math.PI;

/** Returns the release grade at the physical course arc. */
export function squareArcTiming(degrees:number):SquareArcTiming|null {
 const arc=Math.abs(Number.isFinite(degrees)?degrees:0);
 if(arc<SQUARE_ARC_MIN_DEG)return null;
 if(arc>=SQUARE_ARC_PERFECT_WINDOW[0]&&arc<=SQUARE_ARC_PERFECT_WINDOW[1])return 'perfect';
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
  eligible:degrees>=SQUARE_ARC_MIN_DEG,timing:active?squareArcTiming(degrees):null};
}

export const squareArcMultiplier=(timing:SquareArcTiming|'spun'|null|undefined)=>timing==='perfect'?1.35:timing==='good'?1.15:timing==='sloppy'?.85:timing==='spun'?.6:1;
