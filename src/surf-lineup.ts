/** Isolated contest-lineup prototype. No renderer, input polling or ride solver.
 * Metres, seconds, canonical +X down-line and +Z shoreward; heading 0 = +Z.
 * Public transitions never mutate supplied state; randomness occurs at creation.
 */
import {breakPosition, createBreakProfile, SECOND_REEF_HEIGHT, type BreakProfile} from './break-profile';

export const LINEUP = Object.freeze({
  step: 1 / 60, maxDt: .25, visibility: 45, captureFront: 2.5, captureBack: -1.2,
  catchWork: .9, catchAlignment: .86, settleTime: .65, returnRadius: 8,
});
export interface SetWave {
  readonly id: string;
  readonly set: number;
  readonly ordinal: number;
  readonly arrival: number;
  readonly period: number;
  readonly height: number;
  readonly biggerSet: boolean;
  readonly heading: number;
  readonly travelSpeed: number;
  readonly peakX: number;
  readonly takeoffWidth: number;
  readonly character: 'open' | 'hollow' | 'fast';
  readonly profile: BreakProfile;
}
export interface WaveSetOptions {
  profile: BreakProfile;
  seed: number;
  /** Finite prototype heat window, clamped to 30–1200 seconds. */
  duration?: number;
  baseHeight?: number;
}
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const finite = (x: number | undefined, fallback: number) => Number.isFinite(x) ? x! : fallback;
const heading = (x: number) => Math.atan2(Math.sin(finite(x, 0)), Math.cos(finite(x, 0)));
function rng(seed: number) {
  let a = finite(seed, 1) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Authored condition ranges, not measured sea statistics. A 2–4 wave set
 * shares energy/direction/period; its middle wave is often, not always, larger.
 * Bigger pulses are occasional and cannot occur in adjacent sets.
 */
export function generateWaveSets(options: WaveSetOptions): readonly SetWave[] {
  const random = rng(options.seed);
  const duration = clamp(finite(options.duration, 300), 30, 1200);
  const base = clamp(finite(options.baseHeight, 3.6), 1, 5);
  const waves: SetWave[] = [];
  let arrival = 12 + random() * 6, set = 0, previousBig = false;
  while (arrival <= duration) {
    const big: boolean = !previousBig && random() < .22;
    const count = 2 + Math.floor(random() * 3);
    const energy = big ? 1.25 + random() * .15 : .78 + random() * .3;
    const period = (big ? 12 : 9) + random() * 3;
    const direction = (random() - .5) * .24;
    const peak = (random() - .5) * 8;
    for (let ordinal = 0; ordinal < count && arrival <= duration; ordinal++) {
      const envelope = .94 + .08 * Math.sin(Math.PI * (ordinal + 1) / (count + 1));
      const height = clamp(base * energy * envelope * (.93 + random() * .14), .8, 6.5);
      const start = options.profile.id === 'cloudbreak' && height < SECOND_REEF_HEIGHT ? 0 : options.profile.start;
      const profile = createBreakProfile(options.profile.id, Math.floor(random() * 4294967296), options.profile.length, start);
      const wavePeriod = period + (random() - .5) * 1.5;
      waves.push(Object.freeze({
        id: `set-${set}-wave-${ordinal}`, set, ordinal, arrival, period: wavePeriod, height,
        biggerSet: big, heading: direction + (random() - .5) * .06,
        travelSpeed: 3.5 + height * .3, peakX: breakPosition(profile, start) + peak,
        takeoffWidth: big ? 6 : 8,
        character: big ? (random() < .5 ? 'hollow' : 'fast') : (random() < .65 ? 'open' : 'hollow'),
        profile,
      }));
      if (ordinal < count - 1) arrival += wavePeriod;
    }
    // Last wave -> next first wave. No additive hidden inter-wave gap.
    arrival += 24 + random() * 22;
    previousBig = big;
    set++;
  }
  return Object.freeze(waves);
}

export type LineupPhase = 'waiting' | 'paddling' | 'committed' | 'caught' | 'riding' | 'missed' | 'wipeout' | 'returning';
export interface Entrant { id: string; x: number; z: number; heading?: number }
export interface LineupRider {
  id: string; x: number; z: number; vx: number; vz: number; heading: number;
  phase: LineupPhase; phaseTime: number; work: number; waveId?: string;
  reason?: string;
}
export interface LineupState {
  waves: readonly SetWave[];
  riders: LineupRider[];
  /** Front = first right to commit. Initial order is the caller's draw. */
  priority: string[];
  claims: Record<string, string>;
  passes: Record<string, string[]>;
  time: number;
  tick: number;
  remainder: number;
  paused: boolean;
  duration: number;
  returnX: number;
  returnZ: number;
}
export interface PaddleIntent { heading: number; effort: number }
export interface LineupEvent {
  type: 'passed' | 'committed' | 'denied' | 'caught' | 'ride-ready' | 'missed' | 'wipeout' | 'returned' | 'ride-ended';
  riderId: string;
  waveId?: string;
  time: number;
  reason?: string;
  /** Snapshot for handoff, never a teleport instruction. */
  motion?: {x: number; z: number; vx: number; vz: number; heading: number};
}
export interface LineupResult { state: LineupState; events: LineupEvent[] }

export function createLineup(options: WaveSetOptions, entrants: readonly Entrant[]): LineupState {
  if (!entrants.length || entrants.length > 8 || new Set(entrants.map(r => r.id)).size !== entrants.length ||
      entrants.some(r => !r.id || !Number.isFinite(r.x) || !Number.isFinite(r.z))) {
    throw new Error('Lineup requires 1–8 unique named entrants with finite positions');
  }
  return {
    waves: generateWaveSets(options),
    riders: entrants.map(r => ({...r, heading: heading(r.heading ?? 0), vx: 0, vz: 0, phase: 'waiting', phaseTime: 0, work: 0})),
    priority: entrants.map(r => r.id), claims: {}, passes: {}, time: 0, tick: 0,
    remainder: 0, paused: false, duration: clamp(finite(options.duration, 300), 30, 1200),
    returnX: breakPosition(options.profile, options.profile.start), returnZ: -10,
  };
}
function copy(state: LineupState): LineupState {
  return {...state, riders: state.riders.map(r => ({...r})), priority: [...state.priority],
    claims: {...state.claims}, passes: Object.fromEntries(Object.entries(state.passes).map(([id, riders]) => [id, [...riders]]))};
}
const motion = (r: LineupRider) => ({x: r.x, z: r.z, vx: r.vx, vz: r.vz, heading: r.heading});
function emit(events: LineupEvent[], s: LineupState, r: LineupRider, type: LineupEvent['type'], reason?: string) {
  events.push({type, riderId: r.id, waveId: r.waveId, time: s.time, reason, motion: motion(r)});
}

/** Positive distance means surfer is shoreward/ahead of the approaching crest. */
export function waveRelative(wave: SetWave, time: number, rider: Pick<LineupRider, 'x' | 'z'>) {
  const nx = Math.sin(wave.heading), nz = Math.cos(wave.heading);
  return {
    distance: (rider.x - wave.peakX) * nx + rider.z * nz - wave.travelSpeed * (time - wave.arrival),
    lateral: Math.abs((rider.x - wave.peakX) * nz - rider.z * nx), nx, nz,
  };
}
export function canCommit(s: LineupState, riderId: string, waveId: string): {allowed: boolean; reason?: string} {
  const r = s.riders.find(r => r.id === riderId), w = s.waves.find(w => w.id === waveId);
  let reason: string | undefined;
  if (s.paused) reason = 'paused';
  else if (s.time >= s.duration) reason = 'heat-ended';
  else if (!r || !w) reason = 'unknown-rider-or-wave';
  else if (!['waiting', 'paddling'].includes(r.phase) || !s.priority.includes(riderId)) reason = 'not-in-lineup';
  else if (s.claims[waveId]) reason = 'wave-claimed';
  else if (s.passes[waveId]?.includes(riderId)) reason = 'already-passed';
  else if (w.arrival - s.time > LINEUP.visibility) reason = 'not-visible';
  else {
    const relative = waveRelative(w, s.time, r);
    if (relative.distance < -.75) reason = 'too-late';
    else if (relative.distance > 70 || relative.lateral > 20) reason = 'out-of-position';
    else if (s.priority.slice(0, s.priority.indexOf(riderId)).some(id => !s.passes[waveId]?.includes(id))) reason = 'higher-priority';
  }
  return reason ? {allowed: false, reason} : {allowed: true};
}
export type LineupCommand =
  | {type: 'commit' | 'pass'; riderId: string; waveId: string}
  | {type: 'cancel'; riderId: string}
  | {type: 'end-ride'; riderId: string; outcome: 'completed' | 'kicked-out' | 'wipeout'; motion: {x: number; z: number; vx: number; vz: number; heading: number}};

/** Apply commands at recorded simulation boundaries. For simultaneous requests,
 * the host batches passes first, then commits in priority order. Ineligible
 * lower-priority commands are denied without changing position or priority.
 */
export function commandLineup(state: LineupState, command: LineupCommand): LineupResult {
  const s = copy(state), events: LineupEvent[] = [], r = s.riders.find(r => r.id === command.riderId);
  const deny = (reason: string): LineupResult => ({state, events: [{type: 'denied', riderId: command.riderId,
    waveId: 'waveId' in command ? command.waveId : r?.waveId, time: state.time, reason}]});
  if (s.paused) return deny('paused');
  if (!r) return deny('unknown-rider');
  if (command.type === 'commit') {
    const right = canCommit(s, r.id, command.waveId);
    if (!right.allowed) return deny(right.reason!);
    r.waveId = command.waveId; r.phase = 'committed'; r.phaseTime = 0; r.work = 0;
    s.claims[command.waveId] = r.id;
    s.priority = s.priority.filter(id => id !== r.id);
    emit(events, s, r, 'committed');
  } else if (command.type === 'pass') {
    const w = s.waves.find(w => w.id === command.waveId);
    if (s.time >= s.duration || !w || !s.priority.includes(r.id) || s.claims[command.waveId] ||
        w.arrival - s.time > LINEUP.visibility || w.arrival + 6 < s.time) return deny('cannot-pass');
    const passed = s.passes[w.id] ?? [];
    if (passed.includes(r.id)) return deny('already-passed');
    s.passes[w.id] = [...passed, r.id];
    events.push({type: 'passed', riderId: r.id, waveId: w.id, time: s.time});
  } else if (command.type === 'cancel') {
    if (r.phase !== 'committed') return deny('no-committed-attempt');
    r.phase = 'missed'; r.phaseTime = 0; r.reason = 'aborted';
    emit(events, s, r, 'missed', r.reason);
  } else if (command.type === 'end-ride') {
    if (r.phase !== 'riding' || !Object.values(command.motion).every(Number.isFinite)) return deny('invalid-ride-result');
    // External solver owns the travelled end pose. Never fabricate a return.
    Object.assign(r, command.motion, {heading: heading(command.motion.heading)});
    r.phase = command.outcome === 'wipeout' ? 'wipeout' : 'returning';
    r.phaseTime = 0; r.reason = command.outcome;
    emit(events, s, r, 'ride-ended', command.outcome);
  }
  return {state: s, events};
}

/** Call on each explicit pause/visibility edge, even between rendered frames.
 * The host resets its wall clock on resume; no paused elapsed time is replayed.
 */
export function pauseLineup(state: LineupState, paused: boolean): LineupState {
  return {...state, paused, remainder: 0};
}

function fail(s: LineupState, r: LineupRider, events: LineupEvent[], type: 'missed' | 'wipeout', reason: string) {
  r.phase = type; r.phaseTime = 0; r.reason = reason; emit(events, s, r, type, reason);
}
function tick(s: LineupState, inputs: Readonly<Record<string, PaddleIntent>>, events: LineupEvent[]) {
  s.tick++; s.time = s.tick * LINEUP.step;
  for (const r of s.riders) {
    if (r.phase === 'riding') continue; // Ride solver owns motion until end-ride.
    r.phaseTime += LINEUP.step;
    const recovering = r.phase === 'missed' || r.phase === 'wipeout';
    const input = inputs[r.id];
    const effort = recovering ? 0 : clamp(finite(input?.effort, 0), 0, 1);
    const target = heading(finite(input?.heading, r.heading));
    if (!recovering) r.heading = heading(r.heading + clamp(heading(target - r.heading), -1.8 * LINEUP.step, 1.8 * LINEUP.step));
    // Bounded flat-water acceleration and drag; no positional snapping.
    r.vx += (Math.sin(r.heading) * effort * 2.8 - r.vx * .9) * LINEUP.step;
    r.vz += (Math.cos(r.heading) * effort * 2.8 - r.vz * .9) * LINEUP.step;
    r.x += r.vx * LINEUP.step; r.z += r.vz * LINEUP.step;
    if (r.phase === 'waiting' || r.phase === 'paddling') {
      r.phase = effort > 0 ? 'paddling' : 'waiting';
    } else if (r.phase === 'committed' || r.phase === 'caught') {
      const w = s.waves.find(w => w.id === r.waveId)!;
      const relative = waveRelative(w, s.time, r);
      const aligned = Math.cos(heading(r.heading - w.heading));
      const speed = r.vx * relative.nx + r.vz * relative.nz;
      if (r.phase === 'caught') {
        if (aligned < .65) fail(s, r, events, 'wipeout', 'lost-catch-direction');
        else if (r.phaseTime + 1e-9 >= LINEUP.settleTime) {
          r.phase = 'riding'; r.phaseTime = 0; emit(events, s, r, 'ride-ready');
        }
      } else {
        // Effort counts only towards this attempt and in the useful direction.
        if (aligned >= LINEUP.catchAlignment) r.work += effort * LINEUP.step;
        const inPocket = relative.lateral <= w.takeoffWidth;
        if (relative.distance <= LINEUP.captureFront && relative.distance >= LINEUP.captureBack &&
            inPocket && aligned >= LINEUP.catchAlignment && speed >= 1.4 + w.height * .1 && r.work >= LINEUP.catchWork) {
          r.phase = 'caught'; r.phaseTime = 0; emit(events, s, r, 'caught');
        } else if (relative.distance < LINEUP.captureBack) {
          const reason = !inPocket ? 'missed-peak' : aligned < LINEUP.catchAlignment ? 'wrong-direction' :
            r.work < LINEUP.catchWork ? 'insufficient-effort' : 'insufficient-speed';
          fail(s, r, events, inPocket && speed > .8 && aligned < .4 ? 'wipeout' : 'missed', reason);
        }
      }
    } else if (recovering && r.phaseTime >= (r.phase === 'wipeout' ? 3 : 1)) {
      r.phase = 'returning'; r.phaseTime = 0;
    } else if (r.phase === 'returning' && Math.hypot(r.x - s.returnX, r.z - s.returnZ) <= LINEUP.returnRadius) {
      r.phase = 'waiting'; r.phaseTime = 0; r.work = 0;
      if (!s.priority.includes(r.id)) s.priority.push(r.id);
      emit(events, s, r, 'returned'); r.waveId = undefined;
    }
  }
}

/** Fixed 60 Hz simulation; dt is seconds. Invalid/nonpositive dt is a no-op.
 * At most 250 ms is accepted per call; excess stall time is discarded. Small
 * steps accumulate. Equal input timelines at fixed boundaries replay exactly.
 */
export function stepLineup(state: LineupState, dt: number, inputs: Readonly<Record<string, PaddleIntent>> = {}): LineupResult {
  if (state.paused || !Number.isFinite(dt) || dt <= 0) return {state, events: []};
  const s = copy(state), events: LineupEvent[] = [];
  s.remainder += Math.min(dt, LINEUP.maxDt);
  const count = Math.floor((s.remainder + 1e-10) / LINEUP.step);
  s.remainder = Math.max(0, s.remainder - count * LINEUP.step);
  for (let i = 0; i < count; i++) tick(s, inputs, events);
  return {state: s, events};
}

/** Default fair-information view model. Renderer/camera are deliberately absent.
 * It exposes approaching lines to every competitor, no gear/score prediction.
 */
export function lineupView(s: LineupState) {
  return {
    cameraAvailable: true as const, time: s.time, heatRemaining: Math.max(0, s.duration - s.time),
    priority: [...s.priority], returnZone: {x: s.returnX, z: s.returnZ, radius: LINEUP.returnRadius},
    riders: s.riders.map(r => ({id: r.id, x: r.x, z: r.z, heading: r.heading, phase: r.phase, reason: r.reason})),
    waves: s.waves.filter(w => w.arrival - s.time <= LINEUP.visibility && w.arrival + 6 >= s.time).map(w => ({
      id: w.id, set: w.set, secondsToPeak: w.arrival - s.time,
      size: w.height < 3 ? 'smaller' : w.height >= SECOND_REEF_HEIGHT ? 'bigger' : 'medium',
      peakX: w.peakX, crestZ: w.travelSpeed * (s.time - w.arrival) / Math.cos(w.heading),
      heading: w.heading, character: w.character, claimedBy: s.claims[w.id],
      passedBy: [...(s.passes[w.id] ?? [])],
    })),
  };
}
