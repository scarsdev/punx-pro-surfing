import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBodyMotion, stepBodyMotion, type BodyMotion} from './surf-body-motion';

const STEP = 1 / 120;
type Input = Parameters<typeof stepBodyMotion>[1];
const trim: Input = {rail: 0, lean: 0, compression: .25, u: .15, heading: 0, yawRate: 0, speed: 8.5};
const loaded: Input = {...trim, rail: .8, lean: .65, compression: .65};
function advance(state: BodyMotion, input: Input, seconds: number) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) stepBodyMotion(state, input, STEP);
}
function bounded(state: BodyMotion) {
  assert.ok(['trim', 'load', 'hold', 'drive', 'carve', 'recover'].includes(state.phase));
  for (const key of ['phaseTime', 'load', 'drive', 'follow', 'look', 'side'] as const) {
    assert.ok(Number.isFinite(state[key]), `${key} must be finite`);
    assert.ok(state[key] >= (key === 'look' || key === 'side' ? -1 : 0) && state[key] <= 1,
      `${key} out of bounds: ${state[key]}`);
  }
}

test('lower-face pressure loads then holds beyond two seconds without an automatic attack', () => {
  for (const sign of [-1, 1]) {
    const state = createBodyMotion();
    const input = {...loaded, rail: loaded.rail * sign, lean: loaded.lean * sign};
    assert.equal(state.phase, 'trim');
    stepBodyMotion(state, input, STEP);
    assert.equal(state.phase, 'load');
    advance(state, input, .6);
    assert.equal(state.phase, 'hold');
    assert.ok(state.load > .7);
    for (let i = 0; i < 120 * 8; i++) {
      stepBodyMotion(state, input, STEP);
      assert.equal(state.phase, 'hold');
      assert.equal(state.drive, 0);
      bounded(state);
    }
    assert.equal(state.phaseTime, 1);
  }
});

test('meaningful loading releases into one timed rise and arm follow-through under unchanged released input', () => {
  const state = createBodyMotion();
  advance(state, loaded, 1);
  const phases: string[] = [];
  let driveFrames = 0, peakDrive = 0, peakFollow = 0, recoveryFollow = 0;
  for (let i = 0; i < 120 * 4; i++) {
    stepBodyMotion(state, trim, STEP);
    if (phases.at(-1) !== state.phase) phases.push(state.phase);
    if (state.phase === 'drive') driveFrames++;
    peakDrive = Math.max(peakDrive, state.drive);
    peakFollow = Math.max(peakFollow, state.follow);
    if (state.phase === 'recover') recoveryFollow = Math.max(recoveryFollow, state.follow);
    if (i === 18) {
      assert.ok(state.drive > .6, 'extension must become readable after release');
      assert.ok(state.load < .5, 'pelvis unloads as the body rises');
    }
    bounded(state);
  }
  assert.deepEqual(phases, ['drive', 'recover', 'trim']);
  assert.ok(driveFrames * STEP >= .4 && driveFrames * STEP <= .7);
  assert.ok(peakDrive > .75 && peakFollow > .45 && recoveryFollow > .4);
  assert.ok(state.load < .01 && state.drive < .01 && state.follow < .01);
});

test('opposite rail interrupts both a loaded hold and a released drive without firing the old direction', () => {
  for (const releaseFirst of [false, true]) {
    const state = createBodyMotion();
    advance(state, loaded, 1);
    if (releaseFirst) advance(state, trim, .15);
    const opposite = {...loaded, rail: -.8, lean: -.65};
    stepBodyMotion(state, opposite, STEP);
    assert.equal(state.phase, 'load');
    advance(state, opposite, .6);
    assert.equal(state.phase, 'hold');
    assert.ok(state.drive < .01);
    advance(state, opposite, 3);
    assert.equal(state.phase, 'hold');
  }
});

test('a deliberate light opposite rail also interrupts the old drive before body lean catches up', () => {
  const state = createBodyMotion();
  advance(state, loaded, 1);
  advance(state, trim, .15);
  stepBodyMotion(state, {...loaded, rail: -.2}, STEP);
  assert.equal(state.phase, 'load');
  assert.ok(state.side > 0, 'the phase changes before the body swaps sides');
});

test('easing pressure releases once, ignores small hold jitter, and requires renewed intent to reload', () => {
  const state = createBodyMotion();
  advance(state, loaded, 1);
  advance(state, {...loaded, rail: .74}, .5);
  assert.equal(state.phase, 'hold');
  const eased = {...loaded, rail: .4, lean: .3, compression: .42};
  stepBodyMotion(state, eased, STEP);
  assert.equal(state.phase, 'drive');
  let attacks = 1, previous = state.phase;
  for (let i = 0; i < 120 * 8; i++) {
    stepBodyMotion(state, eased, STEP);
    if (state.phase === 'drive' && previous !== 'drive') attacks++;
    previous = state.phase;
  }
  assert.equal(attacks, 1);
  assert.equal(state.phase, 'trim');
  stepBodyMotion(state, loaded, STEP);
  assert.equal(state.phase, 'load');
  advance(state, loaded, .6);
  assert.equal(state.phase, 'hold');
});

test('committed rail above u=.21 reads carve, survives boundary jitter, then recovers on release', () => {
  for (const sign of [-1, 1]) {
    const state = createBodyMotion();
    const input = {...loaded, rail: .8 * sign, lean: .65 * sign};
    advance(state, input, 1);
    stepBodyMotion(state, {...input, u: .211}, STEP);
    assert.equal(state.phase, 'carve');
    advance(state, {...input, u: .208}, .3);
    assert.equal(state.phase, 'carve');
    advance(state, {...input, u: .24}, 3);
    assert.equal(state.phase, 'carve');
    assert.ok(state.follow > .4);
    stepBodyMotion(state, {...trim, u: .24}, STEP);
    assert.equal(state.phase, 'recover');
    advance(state, {...trim, u: .24}, 2);
    assert.equal(state.phase, 'trim');
  }
  const fresh = createBodyMotion();
  stepBodyMotion(fresh, {...trim, rail: .8, u: .24}, STEP);
  assert.equal(fresh.phase, 'carve', 'raw rail intent can precede physical compression');
});

test('gaze leads lagging body lean, crosses reversal smoothly, and settles toward the next line', () => {
  const state = createBodyMotion();
  let lean = 0;
  for (let i = 0; i < 6; i++) {
    lean += (.76 - lean) * (1 - Math.exp(-STEP / .1));
    stepBodyMotion(state, {...loaded, lean}, STEP);
  }
  assert.ok(state.look > lean && state.look > state.side, 'raw intent leads the body');
  advance(state, loaded, 1);
  const oldLook = state.look, oldSide = state.side;
  stepBodyMotion(state, {...loaded, rail: -.8, lean: .65}, STEP);
  assert.ok(state.look > 0 && state.side > 0, 'no instant direction flip');
  assert.ok(Math.abs(state.look - oldLook) < .25 && Math.abs(state.side - oldSide) < .1);
  advance(state, {...loaded, rail: -.8, lean: -.65}, .6);
  assert.ok(state.look < -.5 && state.side < -.5);
  stepBodyMotion(state, trim, STEP);
  assert.ok(state.side < -.5, 'release retains maneuver side');
  advance(state, trim, .2);
  assert.ok(state.side < -.5 && Math.abs(state.look) < .1);
  advance(state, {...trim, heading: .6}, 2);
  assert.ok(state.look > .05 && state.look < .35, 'positive heading looks upface on the next line');
  advance(state, {...trim, heading: -.6}, 2);
  assert.ok(state.look < -.05 && state.look > -.35);
  advance(state, trim, 2);
  assert.ok(Math.abs(state.look) < .01 && Math.abs(state.side) < .01);
});

test('low-speed release is restrained and all outputs stay finite across the dynamic face envelope', () => {
  for (const speed of [0, .001, .5, 8.5, 1e6]) {
    const state = createBodyMotion();
    const input = Object.freeze({...loaded, speed, u: .08});
    advance(state, input, 1);
    let peak = 0;
    for (let i = 0; i < 180; i++) {
      stepBodyMotion(state, Object.freeze({...trim, speed, u: .28}), STEP);
      peak = Math.max(peak, state.drive);
      bounded(state);
    }
    if (speed === 0) assert.ok(peak < .35, 'stationary release must not look like a full-speed attack');
    if (speed === 8.5) assert.ok(peak > .75);
  }
  const state = createBodyMotion();
  for (const bad of [NaN, Infinity, -Infinity]) {
    stepBodyMotion(state, {rail: bad, lean: bad, compression: bad, u: bad, heading: bad, yawRate: bad, speed: bad}, STEP);
    bounded(state);
  }
  advance(state, loaded, 1);
  assert.equal(state.phase, 'hold', 'valid input resumes after an invalid sample');
});

test('a brief pressure tap recovers without earning a drive and trim never attacks by itself', () => {
  const state = createBodyMotion();
  advance(state, loaded, .1);
  stepBodyMotion(state, trim, STEP);
  assert.equal(state.phase, 'recover');
  for (let i = 0; i < 120 * 6; i++) {
    stepBodyMotion(state, trim, STEP);
    assert.equal(state.drive, 0);
    assert.ok(state.phase === 'recover' || state.phase === 'trim');
    bounded(state);
  }
  assert.equal(state.phase, 'trim');
});

function sample(state: BodyMotion) {
  const {phase, phaseTime, load, drive, follow, look, side} = state;
  return {phase, phaseTime, load, drive, follow, look, side};
}

test('zero or invalid simulation advancement pauses exactly and fresh state restarts repeatably', () => {
  const state = createBodyMotion(), reference = createBodyMotion();
  advance(state, loaded, .5);
  advance(reference, loaded, .5);
  const paused = sample(state);
  for (const dt of [0, -STEP, NaN, Infinity]) {
    stepBodyMotion(state, {...loaded, rail: -1}, dt);
    assert.deepEqual(sample(state), paused);
  }
  advance(state, loaded, .5);
  advance(reference, loaded, .5);
  assert.deepEqual(sample(state), sample(reference));
  const restarted = createBodyMotion();
  assert.deepEqual(sample(restarted), {phase: 'trim', phaseTime: 0, load: 0, drive: 0, follow: 0, look: 0, side: 0});
  advance(restarted, loaded, 1);
  assert.deepEqual(sample(restarted), sample(reference));
});

test('30, 60, and 144 Hz render sampling produces identical trajectories through fixed 120 Hz steps', () => {
  const run = (hz: number) => {
    const state = createBodyMotion(), samples: ReturnType<typeof sample>[] = [];
    let remainder = 0, tick = 0;
    for (let frame = 0; frame < hz * 6; frame++) {
      remainder += 1 / hz;
      while (remainder + 1e-10 >= STEP) {
        const input = tick < 120 ? loaded : tick < 288 ? trim
          : tick < 408 ? {...loaded, u: .24, rail: -.8, lean: -.65}
          : tick < 504 ? {...loaded, rail: -.8, lean: -.65} : trim;
        stepBodyMotion(state, input, STEP);
        bounded(state);
        tick++;
        if (tick % 12 === 0) samples.push(sample(state));
        remainder -= STEP;
      }
    }
    assert.equal(tick, 720);
    return samples;
  };
  const baseline = run(60);
  assert.deepEqual(run(30), baseline);
  assert.deepEqual(run(144), baseline);
  assert.deepEqual(new Set(baseline.map(state => state.phase)), new Set(['trim', 'load', 'hold', 'drive', 'carve', 'recover']));
});

test('animation never mutates caller inputs or dynamics fields', () => {
  const input = Object.freeze({...loaded, velocityAlong: 8, velocityAcross: 2});
  const before = {...input};
  const state = createBodyMotion();
  advance(state, input, 1);
  assert.deepEqual(input, before);
  assert.equal(state.phase, 'hold');
});
