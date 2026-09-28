import test from 'node:test';
import assert from 'node:assert/strict';
import { createPumpRhythmState, stepPumpRhythm, type PumpRhythmInput, type PumpRhythmOutput, type PumpRhythmState } from './surf-pump-rhythm';

const controls = { cross: false, square: false, circle: false, leftDrag: false, rightDrag: false, boost: false };
const base: PumpRhythmInput = {
  dt: 1 / 120, active: true, grounded: true, pressure: 0, controls,
  forwardSpeed: 8, contact: .9, alignment: .95, faceU: .17,
  downlinePosition: 0, section: 'linking-face', targetSpeed: 12,
};
function rig(overrides: Partial<PumpRhythmInput> = {}, initial = createPumpRhythmState()) {
  let state = initial;
  let position = overrides.downlinePosition ?? 0;
  const outputs: PumpRhythmOutput[] = [];
  const sample = { ...base, ...overrides };
  const step = (patch: Partial<PumpRhythmInput> = {}) => {
    position += sample.forwardSpeed * sample.dt;
    const output = stepPumpRhythm(state, { ...sample, downlinePosition: position, ...patch });
    state = output.state;
    outputs.push(output);
    return output;
  };
  const hold = (seconds: number, patch: Partial<PumpRhythmInput> = {}) => {
    let output: PumpRhythmOutput | undefined;
    for (let n = 0; n < Math.round(seconds / sample.dt); n++) output = step(patch);
    return output!;
  };
  return { step, hold, outputs, get state() { return state; } };
}
function loaded(overrides: Partial<PumpRhythmInput> = {}) {
  const r = rig(overrides);
  r.hold(.2);
  r.hold(.35, { pressure: .8, faceU: .17 });
  return r;
}
function fullStroke(r: ReturnType<typeof rig>) {
  r.hold(.2);
  r.hold(.35, { pressure: .8, faceU: .17 });
  r.step({ pressure: .5, faceU: .189 });
  return r.step({ pressure: .1, faceU: .192 });
}

test('a loaded climb and full trigger release emits exactly one bounded quality event', () => {
  const r = rig();
  const accepted = fullStroke(r);
  assert.equal(accepted.event, 'accepted');
  assert.equal(accepted.feedback, 'carry');
  assert.ok(accepted.quality > .4 && accepted.quality <= 1);
  r.hold(2);
  assert.equal(r.outputs.filter(o => o.event === 'accepted').length, 1);
  assert.ok(r.outputs.every(o => o.event === 'accepted' || o.quality === 0));
});

test('same fixed-step samples replay identically and do not mutate inputs or state', () => {
  const a = rig(), b = rig();
  fullStroke(a); fullStroke(b);
  assert.deepEqual(a.outputs, b.outputs);
  const state = Object.freeze(createPumpRhythmState());
  const input = Object.freeze({ ...base, controls: Object.freeze({ ...controls }) });
  const before = JSON.stringify({ state, input });
  stepPumpRhythm(state, input);
  assert.equal(JSON.stringify({ state, input }), before);
});

test('representative 30/60/120 Hz sequences recognise the same gesture', () => {
  for (const hz of [30, 60, 120]) assert.equal(fullStroke(rig({ dt: 1 / hz })).event, 'accepted', `${hz} Hz`);
});

test('smooth analogue pressure and a continuous climbing path work across timestep samples', () => {
  const qualities: number[] = [];
  for (const hz of [30, 60, 120]) {
    const r = rig({ dt: 1 / hz });
    r.hold(.2);
    for (let n = 1; n <= Math.round(.3 * hz); n++) r.step({ pressure: .8 * n / Math.round(.3 * hz) });
    r.hold(.2, { pressure: .8 });
    for (let n = 1; n <= Math.round(.3 * hz); n++) {
      const t = n / Math.round(.3 * hz);
      r.step({ pressure: .8 - .7 * Math.max(0, (t - .2) / .8), faceU: .17 + .032 * t });
    }
    const accepted = r.outputs.filter(o => o.event === 'accepted');
    assert.equal(accepted.length, 1, `${hz} Hz continuous stroke`);
    qualities.push(accepted[0].quality);
    assert.ok(r.outputs.some(o => o.feedback === 'release-now'));
  }
  assert.ok(Math.max(...qualities) - Math.min(...qualities) < .1, 'sampling changes quality slightly, not the gesture result');
});

test('held trigger cannot start at spawn, accumulate repeated strokes or bank indefinitely', () => {
  const spawn = rig();
  spawn.hold(3, { pressure: .8 });
  assert.equal(spawn.state.phase, 'recovery');
  const r = loaded();
  r.hold(2, { pressure: .8 });
  assert.ok(r.outputs.some(o => o.feedback === 'late'));
  r.step({ pressure: 0, faceU: .19 });
  assert.equal(r.outputs.filter(o => o.event === 'accepted').length, 0);
});

test('rapid trigger taps, incomplete neutral release and threshold chatter cannot farm events', () => {
  const r = rig(); r.hold(.2);
  for (let n = 0; n < 1200; n++) r.step({ pressure: n % 12 < 6 ? .8 : 0, faceU: n % 12 < 6 ? .17 : .19 });
  assert.equal(r.outputs.filter(o => o.event === 'accepted').length, 0);
  const held = rig(); fullStroke(held);
  held.hold(1, { pressure: .3 });
  held.hold(.35, { pressure: .8 });
  held.step({ pressure: .1, faceU: .19 });
  assert.equal(held.outputs.filter(o => o.event === 'accepted').length, 1);
  const jitter = rig(); jitter.hold(.2);
  for (let n = 0; n < 120; n++) jitter.step({ pressure: n % 2 ? .54 : .56 });
  assert.equal(jitter.outputs.filter(o => o.event === 'accepted').length, 0);
});

test('too-short load is early; stationary face, descending release and too-high release fail', () => {
  const early = rig(); early.hold(.2); early.hold(.05, { pressure: .8 });
  assert.equal(early.step({ pressure: .1, faceU: .19 }).feedback, 'early');
  assert.equal(loaded().step({ pressure: .1, faceU: .17 }).feedback, 'no-line');
  const descending = loaded(); descending.step({ pressure: .8, faceU: .195 });
  assert.equal(descending.step({ pressure: .1, faceU: .19 }).feedback, 'no-line');
  assert.equal(loaded().step({ pressure: .1, faceU: .24 }).feedback, 'late');
});

test('partial release is only pending, and must finish promptly without repressing', () => {
  const r = loaded();
  assert.equal(r.step({ pressure: .5, faceU: .19 }).event, 'released');
  assert.equal(r.outputs.at(-1)!.quality, 0);
  r.hold(.5, { pressure: .5, faceU: .19 });
  assert.ok(r.outputs.some(o => o.feedback === 'late'));
  assert.equal(r.step({ pressure: .1, faceU: .192 }).quality, 0);
  const repress = loaded(); repress.step({ pressure: .5, faceU: .19 });
  assert.equal(repress.step({ pressure: .8, faceU: .191 }).event, 'rejected');
});

for (const name of Object.keys(controls) as (keyof typeof controls)[]) {
  test(`${name} retains ownership and cancels pending pump recognition`, () => {
    const r = loaded(); r.step({ pressure: .5, faceU: .19 });
    const output = r.step({ pressure: .1, faceU: .192, controls: { ...controls, [name]: true } });
    assert.equal(output.feedback, 'reserved-control');
    assert.equal(output.event, 'cancelled');
    assert.equal(output.quality, 0);
    r.hold(.4, { pressure: .8 });
    assert.equal(r.step({ pressure: .1, faceU: .19 }).quality, 0, 'no carried charge after the conflict clears');
  });
}

test('air, contact loss, slip, low/backward speed and blocked sections cannot recognise a stroke', () => {
  for (const patch of [
    { grounded: false }, { contact: .1 }, { alignment: .3 }, { forwardSpeed: 0 },
    { forwardSpeed: -8 }, { faceU: .08 }, { section: 'flat' }, { section: 'closeout' },
    { section: 'pocket' },
  ] satisfies Partial<PumpRhythmInput>[]) {
    const r = loaded();
    assert.equal(r.step({ pressure: .1, faceU: .19, ...patch }).quality, 0);
    assert.equal(r.state.phase, 'recovery');
  }
});

test('minimum loading responds to section/speed and remains fixed through a stroke', () => {
  const slow = loaded({ forwardSpeed: 5, section: 'open-face' });
  const fast = loaded({ forwardSpeed: 11, section: 'linking-face', targetSpeed: 15 });
  assert.ok(slow.state.minimumLoadSeconds > fast.state.minimumLoadSeconds);
  const duration = fast.state.minimumLoadSeconds;
  fast.step({ pressure: .8, forwardSpeed: 5, section: 'open-face' });
  assert.equal(fast.state.minimumLoadSeconds, duration);
});

test('speed headroom grades carry down and a reached ceiling cancels pending release', () => {
  const full = fullStroke(rig());
  const near = fullStroke(rig({ forwardSpeed: 11.5 }));
  assert.equal(near.event, 'accepted'); assert.ok(near.quality < full.quality);
  const r = loaded(); r.step({ pressure: .5, faceU: .19 });
  assert.equal(r.step({ pressure: .1, faceU: .192, forwardSpeed: 12 }).feedback, 'trim');
});

test('new net down-line travel is required; stationary and backtracking loops cannot farm carry', () => {
  const stopped = rig({ forwardSpeed: 8 }); stopped.hold(.2, { downlinePosition: 5 });
  stopped.hold(.35, { pressure: .8, downlinePosition: 5 });
  assert.equal(stopped.step({ pressure: .1, faceU: .19, downlinePosition: 5 }).feedback, 'no-line');
  const r = rig(); const first = fullStroke(r);
  const credited = first.state.lastCreditedPosition!;
  r.hold(.25, { downlinePosition: credited - 5 });
  assert.equal(r.step({ pressure: .8, downlinePosition: credited - 4 }).event, 'rejected');
  r.hold(.25, { downlinePosition: credited + 3.1 });
  r.hold(.35, { pressure: .8, downlinePosition: credited + 3.1 });
  const second = r.step({ pressure: .1, faceU: .19, downlinePosition: credited + 4.1 });
  assert.equal(second.event, 'accepted');
  assert.ok(second.state.lastCreditedPosition! > credited);
});

test('zero dt freezes; focus loss and oversized frames clear attempts without catch-up', () => {
  const r = loaded(); const before = r.state;
  assert.deepEqual(r.step({ dt: 0 }).state, before);
  assert.equal(r.step({ active: false, dt: 0 }).event, 'cancelled');
  r.hold(.4, { pressure: .8 });
  assert.equal(r.step({ pressure: .1, faceU: .19 }).quality, 0);
  const gap = loaded();
  assert.equal(gap.step({ dt: .25 }).feedback, 'invalid-input');
  assert.equal(gap.state.phase, 'recovery');
});

test('non-finite and out-of-domain samples fail closed with finite serializable outputs', () => {
  const state = loaded().state;
  for (const key of ['dt', 'pressure', 'forwardSpeed', 'contact', 'alignment', 'faceU', 'downlinePosition', 'targetSpeed'] as const) {
    for (const value of [NaN, Infinity, -Infinity]) {
      const output = stepPumpRhythm(state, { ...base, [key]: value });
      assert.equal(output.feedback, 'invalid-input');
      assert.equal(output.quality, 0);
      for (const value of Object.values(output.state)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
      assert.deepEqual(JSON.parse(JSON.stringify(output.state)), output.state);
    }
  }
  for (const patch of [{ dt: -.1 }, { pressure: 1.1 }, { targetSpeed: 0 }, { alignment: -1 }]) {
    assert.equal(stepPumpRhythm(state, { ...base, ...patch }).feedback, 'invalid-input');
  }
});

test('serialized mid-stroke state resumes deterministically', () => {
  const state = loaded().state;
  const restored: PumpRhythmState = JSON.parse(JSON.stringify(state));
  const sample = { ...base, pressure: .1, faceU: .19, downlinePosition: state.startPosition + 2 };
  assert.deepEqual(stepPumpRhythm(state, sample), stepPumpRhythm(restored, sample));
});
