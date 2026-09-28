import type {ReferenceTurnPose} from './reference-turn';
export type BodyPhase = 'trim' | 'load' | 'hold' | 'drive' | 'carve' | 'recover';

export interface BodyMotion {
  reference?:ReferenceTurnPose;
  phase: BodyPhase;
  /** Elapsed simulation seconds in this phase, saturating at one during holds. */
  phaseTime: number;
  /** Loaded pelvis, rising extension, and trailing arm weights, all in [0, 1]. */
  load: number;
  drive: number;
  follow: number;
  /** Signed gaze and retained maneuver side, both in [-1, 1]. */
  look: number;
  side: number;
  /** Internal loading duration and release amplitude, both bounded. */
  _charge?: number;
  _release?: number;
  _negative?: boolean;
  _pressure?: number;
  _armed?: boolean;
}

const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const finite = (value: number, fallback = 0) => Number.isFinite(value) ? value : fallback;
const damp = (value: number, target: number, dt: number, time: number) =>
  value + (target - value) * -Math.expm1(-dt / time);
const smooth = (value: number) => {const t = clamp(value); return t * t * (3 - 2 * t);};
const enter = (state: BodyMotion, phase: BodyPhase) => {
  state.phase = phase;
  state.phaseTime = 0;
};

export function createBodyMotion(): BodyMotion {
  return {phase: 'trim', phaseTime: 0, load: 0, drive: 0, follow: 0, look: 0, side: 0,
    _charge: 0, _release: 0, _negative: false, _pressure: 0, _armed: true};
}

/** Animation only; mutates state, never the input or board dynamics.
 * Call once per 1/120 s simulation step; dt <= 0 pauses and the creator restarts.
 * Lower-face entry needs |rail| >= .28 and compression >= .34. Loading takes
 * .30 s, then hold has NO timeout. Easing below 70% of peak pressure (or .14)
 * releases: >= .18 s of loading and load >= .35 earns .56 s of extension,
 * followed by .64 s recovery. Short taps only recover. Timing is authored from
 * KS_GAMEPLAY_MOVEMENT_STUDY.md's phase order, not a fixed one-second turn.
 * Upper-face committed rail enters carve at u > .21, leaving below .202.
 * Reversal interrupts immediately; renewed pressure can interrupt recovery.
 * Unchanged eased input cannot rearm an attack. All public weights are bounded;
 * phaseTime is elapsed seconds capped at one, NOT normalized phase progress.
 */
export function stepBodyMotion(state: BodyMotion, input: {
  rail: number; lean: number; compression: number; u: number;
  heading: number; yawRate: number; speed: number;
}, dt: number): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const rail = clamp(finite(input.rail), -1, 1);
  const lean = clamp(finite(input.lean), -1, 1);
  const compression = clamp(finite(input.compression, .25));
  const energy = clamp(finite(input.speed) / 4);
  const pressure = Math.abs(rail);
  const active = state.phase === 'load' || state.phase === 'hold' || state.phase === 'carve';
  const upperFace = finite(input.u, .15) > (state.phase === 'carve' ? .202 : .21);
  if (pressure < .14) state._armed = true;
  const committed = pressure >= .28 && (upperFace || compression >= .34);
  const carrying = state.phase === 'drive' || state.phase === 'recover';
  const reversed = pressure >= .14 && (active || carrying) && (rail < 0) !== (state._negative ?? false);
  const renewed = committed && !active && ((state._armed ?? true) || pressure > (state._pressure ?? 0) + .16);
  if (reversed || renewed) {
    enter(state, upperFace ? 'carve' : 'load');
    state._charge = 0;
    state._release = 0;
    state._negative = rail < 0;
    state._pressure = pressure;
    state._armed = false;
  } else if (active && (pressure < .14 || pressure < (state._pressure ?? pressure) * .7)) {
    state._release = state.load * (.25 + .75 * energy);
    state._pressure = pressure;
    const releaseDrive = state.phase !== 'carve' && (state._charge ?? 0) >= .18 && state.load >= .35;
    enter(state, releaseDrive ? 'drive' : 'recover');
  } else if (active && committed && upperFace && state.phase !== 'carve') {
    enter(state, 'carve');
  } else if (state.phase === 'carve' && !upperFace) {
    enter(state, 'load');
    state._charge = 0;
  } else if (state.phase === 'load' && state.phaseTime >= .3) {
    enter(state, 'hold');
  } else if (state.phase === 'drive' && state.phaseTime >= .56) {
    enter(state, 'recover');
  } else if (state.phase === 'recover' && state.phaseTime >= .64) {
    enter(state, 'trim');
  }
  state.phaseTime = clamp(state.phaseTime + dt);
  const loading = state.phase === 'load' || state.phase === 'hold';
  if (loading || state.phase === 'carve') {
    if (loading) state._charge = clamp((state._charge ?? 0) + dt);
    state._pressure = Math.max(state._pressure ?? pressure, pressure);
  } else {
    state._pressure = Math.min(state._pressure ?? pressure, pressure);
  }
  const depth = clamp((compression - .25) / .4);
  const load = loading ? depth * (.65 + .35 * clamp(pressure / .7)) : state.phase === 'carve' ? .55 * depth : 0;
  state.load = damp(state.load, load, dt, loading ? .16 : .12);
  const rise = state.phase === 'drive'
    ? (state._release ?? 0) * (1 - smooth((state.phaseTime - .3) / .26)) : 0;
  state.drive = damp(state.drive, rise, dt, .08);
  state.follow = damp(state.follow, state.phase === 'carve' ? .65 * (.35 + .65 * energy) : state.drive, dt, .2);
  // Raw rail leads the physical lean. Heading is positive upface; the smaller
  // line target takes over as pressure eases, without a signed-angle snap.
  const line = .18 * Math.sin(finite(input.heading)) + .1 * clamp(finite(input.yawRate), -1, 1);
  state.look = damp(state.look, clamp(.9 * rail + line, -1, 1), dt, .065);
  const followingThrough = state.phase === 'drive' || state.phase === 'recover';
  const side = pressure >= .14 ? clamp(rail + .25 * lean, -1, 1)
    : followingThrough ? (state._negative ? -1 : 1) * Math.abs(state.side) : lean;
  state.side = damp(state.side, side, dt, .2);
}
