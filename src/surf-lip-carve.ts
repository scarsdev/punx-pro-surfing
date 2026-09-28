import {BOARD} from './surf-board';
import {FACE_MAX} from './surf-contact';

const clamp=(value:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,value));

/**
 * Physical continuation state for a committed turn that reaches the lip.
 *
 * `exposure` is a fraction of the real board length that has travelled past
 * the face edge. It is deliberately independent of `u`: the face solver keeps
 * `u` on its front-face domain while this state carries the short, partial
 * support patch required by the board footprint.
 */
export type LipContactMode='face'|'partial'|'none';
export interface LipCarveState {
 active:boolean;
 exposure:number;
 support:number;
 /** Fraction of local face height supplied by the invisible continuation. */
 ghostHeight:number;
 edgeU:number;
 reentryU:number;
 contact:LipContactMode;
 overrun:boolean;
}

export const LIP_EDGE_U=.28;
export const LIP_MAX_EXPOSURE=.75;
export const LIP_MIN_SUPPORT=.22;
export const LIP_PLANING_SPEED=6;

export function createLipCarveState():LipCarveState{
 return {active:false,exposure:0,support:1,ghostHeight:0,edgeU:FACE_MAX,reentryU:FACE_MAX,contact:'face',overrun:false};
}

export interface LipCarveInput {
 attemptedU:number;
 velocityAcross:number;
 speed:number;
 bank:number;
 power:number;
 grab:number;
 /** Explicit bullet-time eligibility from the shared game clock. */
 lipExtension:boolean;
 grounded:boolean;
 /** Local rise and tangent define the physical 15% height boundary. */
 faceHeight?:number;
 acrossY?:number;
}

/**
 * Advance the lip state using actual signed cross-face travel. The denominator
 * is the real board length, so `exposure=.75` means 75% of the board length
 * has crossed the edge. Inward travel reduces the same state continuously.
 */
export function stepLipCarve(state:LipCarveState,input:LipCarveInput,dt:number){
 if(!(dt>0)||!Number.isFinite(dt))return state;
 const planing=input.grounded&&input.lipExtension&&input.speed>=LIP_PLANING_SPEED&&(input.power>.35||input.grab>.35)&&Math.abs(input.bank)>.08;
 if(!state.active){
  state.overrun=false;
  if(planing&&input.attemptedU>=LIP_EDGE_U&&input.velocityAcross>.25){
   state.active=true;state.exposure=0;state.edgeU=FACE_MAX;state.reentryU=FACE_MAX;state.contact='partial';
  }else {state.contact='face';state.support=1;state.ghostHeight=0;state.edgeU=FACE_MAX;state.reentryU=FACE_MAX;return state;}
 }
 if(state.active){
  const height=Math.max(.4,input.faceHeight??10);
  const maxExposure=Math.min(LIP_MAX_EXPOSURE,.15*height/(BOARD.length*Math.max(.2,input.acrossY??1)));
  const signedTravel=(Number.isFinite(input.velocityAcross)?input.velocityAcross:0)*dt;
  const nextExposure=state.exposure+signedTravel/BOARD.length;
  state.exposure=clamp(nextExposure,0,maxExposure);
  state.support=clamp(1-state.exposure/maxExposure*.78,LIP_MIN_SUPPORT,1);
  // Height tracks the signed travel along the invisible continuation.
  // The visible wave is unchanged; this is bounded arcade support.
  state.ghostHeight=clamp(state.exposure*BOARD.length*Math.max(.2,input.acrossY??1)/height,0,.15);
  state.edgeU=FACE_MAX;
  state.reentryU=clamp(FACE_MAX-state.exposure*.028,FACE_MAX-.028,FACE_MAX);
  // Re-entry is driven by the actual inward velocity. There is no heading
  // servo here; releasing/redirecting the board lets the normal face solver
  // take ownership again on the following frame.
  if(!input.grounded){
   state.active=false;state.contact='face';state.support=1;state.ghostHeight=0;state.overrun=false;return state;
  }
  // The geometric boundary is a soft support limit, not a wipeout trigger.
  // The force solver eases outward momentum; the held rail still draws the arc.
  state.overrun=nextExposure>maxExposure+1e-6;
  if(state.exposure<=1e-4&&input.velocityAcross<-.05){
   state.active=false;state.contact='face';state.support=1;state.ghostHeight=0;state.overrun=false;return state;
  }
  state.contact='partial';
 }
 return state;
}

/** Reset an old continuation when a ride or aerial starts a new contact. */
export function resetLipCarve(state:LipCarveState){
 state.active=false;state.exposure=0;state.support=1;state.ghostHeight=0;state.edgeU=FACE_MAX;state.reentryU=FACE_MAX;state.contact='face';state.overrun=false;return state;
}
