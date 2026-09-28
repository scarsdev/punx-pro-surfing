/** Standalone recognition experiment. No input remapping, forces, scoring or UI.
 * All timings/face bands are design hypotheses, not measured surfing data.
 * Call at a fixed simulation timestep with current physical telemetry. */
export type PumpSection = 'open-face' | 'linking-face' | 'pocket' | 'flat' | 'closeout';
export type PumpPhase = 'recovery' | 'ready' | 'loading' | 'releasing';
export type PumpFeedback = 'settle-trigger' | 'load-low' | 'compress' | 'release-now'
  | 'finish-release' | 'carry' | 'early' | 'late' | 'no-line' | 'no-contact'
  | 'reserved-control' | 'trim' | 'need-speed' | 'inactive' | 'invalid-input';
export interface PumpReservedControls {
  cross: boolean; square: boolean; circle: boolean;
  leftDrag: boolean; rightDrag: boolean; boost: boolean;
}
export interface PumpRhythmInput {
  /** Seconds, 0 freezes, (0, .1] advances. Larger gaps cancel; never catch up here. */
  dt: number;
  active: boolean;
  grounded: boolean;
  /** R2-only calibrated pressure [0,1], NOT the Cross/R2 merged crouch signal. */
  pressure: number;
  controls: Readonly<PumpReservedControls>;
  /** Forward board speed in m/s; negative means travelling backwards. */
  forwardSpeed: number;
  /** Physical purchase/alignment from the solver, each [0,1]. */
  contact: number;
  alignment: number;
  /** Current solver face coordinate: larger u climbs the face. */
  faceU: number;
  /** Wave-local signed down-line metres. Not cumulative distance or world handed X. */
  downlinePosition: number;
  section: PumpSection;
  /** Authored useful arrival-speed ceiling, m/s; NOT an automatic speed target. */
  targetSpeed: number;
}
export interface PumpRhythmState {
  phase: PumpPhase;
  neutralSeconds: number;
  cooldownSeconds: number;
  loadSeconds: number;
  releaseSeconds: number;
  minimumLoadSeconds: number;
  peakPressure: number;
  previousPressure: number;
  previousFaceU: number | null;
  troughU: number;
  startPosition: number;
  /** High-water mark survives rejection/cancellation; resets only for a new ride. */
  lastCreditedPosition: number | null;
  pendingQuality: number;
}
export interface PumpRhythmOutput {
  state: PumpRhythmState;
  event: 'none' | 'loaded' | 'released' | 'accepted' | 'rejected' | 'cancelled';
  feedback: PumpFeedback;
  /** [0,1], nonzero ONLY on an accepted full release. Not joules or acceleration. */
  quality: number;
  /** Progress toward the minimum load duration, for optional teaching feedback. */
  loadProgress: number;
}

export const PUMP_RHYTHM = Object.freeze({
  press: .55, neutral: .2, releaseDrop: .18, rePressRise: .12,
  neutralSeconds: .12, cooldownSeconds: .18, maxReleaseSeconds: .4,
  loadMinU: .145, loadMaxU: .205, releaseMaxU: .235,
  minRiseU: .008, maxRiseU: .045,
  minimumTravel: .75, betweenPumpsTravel: 3,
});
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const EPS = 1e-9;
export function createPumpRhythmState(): PumpRhythmState {
  return {
    phase: 'recovery', neutralSeconds: 0, cooldownSeconds: 0,
    loadSeconds: 0, releaseSeconds: 0, minimumLoadSeconds: .24,
    peakPressure: 0, previousPressure: 0, previousFaceU: null,
    troughU: 0, startPosition: 0, lastCreditedPosition: null, pendingQuality: 0,
  };
}

/** Pure, serializable transition. Input/state objects are never mutated.
 * Valid state comes from createPumpRhythmState or a previous output. */
export function stepPumpRhythm(previous: Readonly<PumpRhythmState>, input: Readonly<PumpRhythmInput>): PumpRhythmOutput {
  let state = { ...previous };
  const result = (feedback: PumpFeedback, event: PumpRhythmOutput['event'] = 'none', quality = 0): PumpRhythmOutput => ({
    state, event, feedback, quality,
    loadProgress: clamp(state.loadSeconds / state.minimumLoadSeconds),
  });
  const attempting = previous.phase === 'loading' || previous.phase === 'releasing';
  const reset = (feedback: PumpFeedback, event: PumpRhythmOutput['event'] = attempting ? 'cancelled' : 'none') => {
    state = { ...createPumpRhythmState(), lastCreditedPosition: previous.lastCreditedPosition, cooldownSeconds: PUMP_RHYTHM.cooldownSeconds };
    return result(feedback, event);
  };
  const numerics = [input.dt, input.pressure, input.forwardSpeed, input.contact,
    input.alignment, input.faceU, input.downlinePosition, input.targetSpeed];
  if (!numerics.every(Number.isFinite) || input.dt < 0 || input.dt > .1
    || input.pressure < 0 || input.pressure > 1 || input.contact < 0 || input.contact > 1
    || input.alignment < 0 || input.alignment > 1 || input.targetSpeed <= 0
    || input.targetSpeed > 100 || Math.abs(input.forwardSpeed) > 100
    || Math.abs(input.downlinePosition) > 1e9 || input.faceU < -1 || input.faceU > 2) return reset('invalid-input');
  if (!input.active) return reset('inactive');
  if (input.dt === 0) return result('inactive');
  if (Object.values(input.controls).some(Boolean)) return reset('reserved-control');
  if (!input.grounded || input.contact < .35 || input.alignment < .65
    || input.faceU < .13 || input.faceU > .26) return reset('no-contact');
  if (input.section === 'pocket' || input.forwardSpeed >= input.targetSpeed) return reset('trim');
  if (input.section !== 'open-face' && input.section !== 'linking-face') return reset('no-contact');
  if (input.forwardSpeed < 4) return reset('need-speed');

  const p = input.pressure;
  const rising = previous.previousFaceU !== null && input.faceU > previous.previousFaceU + EPS;
  state.previousFaceU = input.faceU;
  state.previousPressure = p;
  if (state.phase === 'recovery') {
    state.cooldownSeconds = Math.max(0, state.cooldownSeconds - input.dt);
    state.neutralSeconds = p <= PUMP_RHYTHM.neutral ? Math.min(PUMP_RHYTHM.neutralSeconds, state.neutralSeconds + input.dt) : 0;
    if (state.neutralSeconds + EPS >= PUMP_RHYTHM.neutralSeconds && state.cooldownSeconds <= EPS) state.phase = 'ready';
    return result(state.phase === 'ready' ? 'load-low' : 'settle-trigger');
  }
  if (state.phase === 'ready') {
    if (p < PUMP_RHYTHM.press) return result('load-low');
    if (input.faceU < PUMP_RHYTHM.loadMinU || input.faceU > PUMP_RHYTHM.loadMaxU) return reset('load-low', 'rejected');
    if (state.lastCreditedPosition !== null && input.downlinePosition < state.lastCreditedPosition + PUMP_RHYTHM.betweenPumpsTravel) return reset('no-line', 'rejected');
    state.phase = 'loading';
    state.troughU = input.faceU;
    state.startPosition = input.downlinePosition;
    state.peakPressure = p;
    state.loadSeconds = input.dt;
    // Faster travel and a linking wall favour a shorter stroke. Freeze the
    // duration at onset, so noisy speed does not move a learned window mid-load.
    state.minimumLoadSeconds = clamp(.30 - (input.forwardSpeed - 5) * .012
      - (input.section === 'linking-face' ? .03 : 0), .18, .32);
    return result('compress', 'loaded');
  }

  state.troughU = Math.min(state.troughU, input.faceU);
  const rise = input.faceU - state.troughU;
  const inWindow = rise + EPS >= PUMP_RHYTHM.minRiseU
    && rise <= PUMP_RHYTHM.maxRiseU + EPS && input.faceU <= PUMP_RHYTHM.releaseMaxU;
  let event: PumpRhythmOutput['event'] = 'none';
  if (state.phase === 'loading') {
    state.loadSeconds += input.dt;
    state.peakPressure = Math.max(state.peakPressure, p);
    if (state.loadSeconds > state.minimumLoadSeconds * 3 + .2 + EPS) return reset('late', 'rejected');
    if (state.peakPressure - p + EPS < PUMP_RHYTHM.releaseDrop) {
      return result(inWindow && rising && state.loadSeconds + EPS >= state.minimumLoadSeconds ? 'release-now' : 'compress');
    }
    if (state.loadSeconds + EPS < state.minimumLoadSeconds) return reset('early', 'rejected');
    if (!inWindow || !rising) return reset(rise > PUMP_RHYTHM.maxRiseU || input.faceU > PUMP_RHYTHM.releaseMaxU ? 'late' : 'no-line', 'rejected');
    state.phase = 'releasing';
    state.releaseSeconds = 0;
    const timing = clamp(1 - Math.abs(rise - .022) / .03, .25, 1);
    const headroom = clamp((input.targetSpeed - input.forwardSpeed) / 3);
    state.pendingQuality = timing * state.peakPressure * input.contact * input.alignment * headroom;
    event = 'released';
  }
  if (state.phase === 'releasing') {
    state.releaseSeconds += input.dt;
    if (p > previous.previousPressure + PUMP_RHYTHM.rePressRise) return reset('settle-trigger', 'rejected');
    if (state.releaseSeconds > PUMP_RHYTHM.maxReleaseSeconds + EPS) return reset('late', 'rejected');
    if (!inWindow || input.faceU + EPS < (previous.previousFaceU ?? input.faceU)) return reset('no-line', 'rejected');
    if (p > PUMP_RHYTHM.neutral) return result('finish-release', event);
    if (input.downlinePosition - state.startPosition + EPS < PUMP_RHYTHM.minimumTravel
      || (state.lastCreditedPosition !== null && input.downlinePosition + EPS < state.lastCreditedPosition + PUMP_RHYTHM.betweenPumpsTravel)) return reset('no-line', 'rejected');
    // Recheck headroom/contact at completion; nothing can be banked through a
    // contact loss, speed ceiling, pause/focus loss, or a conflicting action.
    const quality = Math.min(state.pendingQuality, input.contact * input.alignment
      * clamp((input.targetSpeed - input.forwardSpeed) / 3));
    state = { ...createPumpRhythmState(), lastCreditedPosition: input.downlinePosition, cooldownSeconds: PUMP_RHYTHM.cooldownSeconds };
    return result('carry', 'accepted', quality);
  }
  return result('compress');
}
