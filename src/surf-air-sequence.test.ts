import {airTrickBinding,airTrickKeyboardKeys,keyboardAirTrick as mappedKeyboard} from './surf-air-tricks';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  airSequenceTiming, airTrickTimingGrade, airTrickTimingWindow, createAirTrick, stepAirTrick,
  type AirMove, type AirTrickId, type AirTrickInput, type AirTrickState, type AirTrickTiming,
} from './surf-air-tricks';
import { createAerialState } from './surf-aerial';
import { createBreakProfile, type BreakId } from './break-profile';
import { startDynamicRide as startUnchargedRide, stepDynamicRide } from './surf-dynamics';
import { createSurfScoring, scoreAir, type TrickScore } from './surf-scoring';
import { createSurfGamepad, type SurfPad } from './surf-gamepad';
import { superAirDemoHeld, superAirPracticeSetup } from './surf-super-air-practice';
import { defaults, ridingDefaults } from './wave';
import {setSuperAirGrade} from './surf-super-air';
// (Multi-flip and linked-special super airs: the pro grade's long flight, surf-super-air.ts SUPER_AIR_GRADES, kept for the
// unlock to come; a learner's flies 1.5x an ordinary air.)
setSuperAirGrade('pro');

const DT = 1 / 120;
const full = 2 * Math.PI;
const radians = (degrees: number) => degrees * Math.PI / 180;
const rotationalIds = ['backflip', 'rodeo', 'shoveit'] as const;
const released: AirTrickInput = { held: false, id: null };

function executing(id: AirTrickId, degrees: number, multi = true): AirTrickState {
  const state = createAirTrick(true,'manual');
  Object.assign(state, { id, phase: 'executing', multi, rotation: radians(degrees), weight: 1 });
  return state;
}

function tick(state: AirTrickState, input = released, dt = DT, height = 8, remainingTime = 8) {
  stepAirTrick(state, input, dt, 2, height, false, remainingTime);
}

function caught(id: AirTrickId = 'backflip', turns: 1 | 2 | 3 = 1, multi = true) {
  const state = executing(id, turns * 360, multi);
  tick(state);
  tick(state, released, .12);
  tick(state, released, .12);
  assert.equal(state.phase, 'caught');
  return state;
}

test('sequence: factories own empty histories and never grant multi permission', () => {
  const first = createAirTrick(false,'manual'), second = createAirTrick(true,'manual');
  assert.deepEqual(first.completed, []);
  assert.deepEqual(second.completed, []);
  assert.notEqual(first.completed, second.completed);
  assert.notEqual(first.multi, true);
  assert.notEqual(second.multi, true);
  assert.equal(second.wasHeld, true);
  assert.equal(first.catchTurns, undefined);
  const a = createAerialState(), b = createAerialState();
  assert.deepEqual(a.moves, []);
  assert.notEqual(a.moves, b.moves);
  assert.notEqual(a.trick.multi, true);
});

// These are literal contract boundaries, deliberately independent of the
// production window/cycle helpers and of the demo controller.
const doubleBoundaries: readonly (readonly [number, AirTrickTiming | null])[] = [
  [679.999, null], [680, 'sloppy'], [694.999, 'sloppy'], [695, 'clean'],
  [715.999, 'clean'], [716, 'perfect'], [720, 'perfect'], [724, 'perfect'],
  [724.001, 'clean'], [745, 'clean'], [745.001, 'sloppy'], [760, 'sloppy'], [760.001, null],
];
const tripleBoundaries: readonly (readonly [number, AirTrickTiming | null])[] = [
  [1039.999, null], [1040, 'sloppy'], [1054.999, 'sloppy'], [1055, 'clean'],
  [1075.999, 'clean'], [1076, 'perfect'], [1080, 'perfect'], [1084, 'perfect'],
  [1084.001, 'clean'], [1105, 'clean'], [1105.001, 'sloppy'], [1120, 'sloppy'], [1120.001, null],
];

for (const id of rotationalIds) {
  for (const [cycle, boundaries] of [[720, doubleBoundaries], [1080, tripleBoundaries]] as const) {
    test(`sequence: ${id} exact ${cycle} degree grading boundaries`, () => {
      for (const [degrees, expected] of boundaries) {
        assert.equal(airTrickTimingGrade(executing(id, degrees)), expected, `${id} ${degrees} degrees`);
      }
      assert.deepEqual(airTrickTimingWindow(id), {
        cleanMin: 335, cleanMax: 385, buffer: 15, perfectHalf: 4, max: 405,
      }, 'the public single-cycle window must remain unchanged');
    });
  }
  test(`sequence: ${id} cannot wrap an ordinary air or a fourth rotation into a catch`, () => {
    for (const degrees of [400.001, 450, 540, 679, 761, 900, 1039, 1120.001, 1400, 1440, 1800, NaN, Infinity, -360]) {
      assert.equal(airTrickTimingGrade(executing(id, degrees)), null, `multi ${degrees}`);
    }
    for (const multi of [false, undefined]) {
      for (const degrees of [400.001, 680, 720, 760, 1040, 1080, 1120]) {
        const state = executing(id, degrees);
        state.multi = multi;
        assert.equal(airTrickTimingGrade(state), null, `ordinary ${degrees}`);
        tick(state);
        assert.equal(state.phase, 'failed');
        assert.deepEqual(state.completed, []);
      }
    }
    for (const [degrees, grade] of [[320, 'sloppy'], [335, 'clean'], [356, 'perfect'], [360, 'perfect'], [364, 'perfect'], [385, 'clean'], [400, 'sloppy']] as const) {
      assert.equal(airTrickTimingGrade(executing(id, degrees)), grade, `first cycle ${degrees}`);
    }
  });
}

test('sequence: release freezes grade and turns; only the end of 0.24 s recovery appends a result', () => {
  for (const id of rotationalIds) for (const turns of [1, 2, 3] as const) {
    for (const [offset, timing] of [[-35, 'sloppy'], [-20, 'clean'], [0, 'perfect'], [32, 'sloppy']] as const) {
      const degrees = turns * 360 + offset;
      const state = executing(id, degrees);
      assert.deepEqual(state.completed, []);
      tick(state);
      assert.equal(state.phase, 'recovering');
      assert.equal(state.catchTurns, turns);
      assert.equal(state.timing, timing);
      assert.equal(state.releaseRotation, radians(degrees));
      assert.deepEqual(state.completed, [], 'release is not a completed special');
      tick(state, released, .12);
      assert.equal(state.phase, 'recovering');
      assert.deepEqual(state.completed, []);
      assert.ok(Math.abs(state.rotation - (radians(degrees) + turns * full) / 2) < 1e-10);
      tick(state, released, .12);
      assert.equal(state.phase, 'caught');
      assert.ok(Math.abs(state.rotation - turns * full) < 1e-10, 'recovery preserves the number of turns');
      assert.equal(state.timing, timing, 'settling to a full turn cannot upgrade timing');
      assert.equal(state.weight, 0);
      assert.deepEqual(state.completed, [{ id, turns, timing }]);
      for (let i = 0; i < 100; i++) tick(state);
      assert.deepEqual(state.completed, [{ id, turns, timing }], 'caught frames cannot duplicate history');
    }
  }
});

test('sequence: Christ extension keeps its original timing and records one extension', () => {
  for (const [heldTime, timing] of [[.3199, null], [.32, 'sloppy'], [.38, 'clean'], [.448, 'perfect'], [.46, 'perfect'], [.472, 'perfect'], [.54, 'clean'], [.6, 'sloppy'], [2, 'sloppy']] as const) {
    const state = executing('christ', 0);
    state.heldTime = heldTime;
    assert.equal(airTrickTimingGrade(state), timing);
    tick(state);
    if (timing === null) {
      assert.equal(state.phase, 'failed');
      assert.deepEqual(state.completed, []);
    } else {
      assert.equal(state.catchTurns, 1);
      tick(state, released, .24);
      assert.equal(state.rotation, 0);
      assert.deepEqual(state.completed, [{ id: 'christ', turns: 1, timing }]);
    }
  }
});

test('sequence: a fresh Square edge links specials, resets only the new attempt, and caps history at five', () => {
  const state = caught('backflip', 2);
  const history = structuredClone(state.completed);
  tick(state, { held: true, id: 'shoveit' });
  assert.equal(state.phase, 'executing');
  assert.equal(state.id, 'shoveit');
  assert.equal(state.timing, undefined);
  assert.equal(state.catchTurns, undefined);
  assert.equal(state.releaseRotation, 0);
  assert.equal(state.recovery, 0);
  assert.ok(state.heldTime > 0 && state.heldTime <= DT + 1e-12);
  assert.ok(state.rotation > 0 && state.rotation < radians(10));
  assert.deepEqual(state.completed, history);
  state.rotation = radians(720);
  tick(state); tick(state, released, .24);
  tick(state, { held: true, id: 'rodeo' });
  assert.equal(state.phase, 'executing');
  state.rotation = radians(1080);
  tick(state); tick(state, released, .24);
  const expected = [
    { id: 'backflip', turns: 2, timing: 'perfect' },
    { id: 'shoveit', turns: 2, timing: 'perfect' },
    { id: 'rodeo', turns: 3, timing: 'perfect' },
  ];
  assert.deepEqual(state.completed, expected);
  for (let i = 0; i < 2; i++) {
    tick(state, { held: true, id: 'christ' }, .46);
    tick(state); tick(state, released, .24);
    expected.push({ id: 'christ', turns: 1, timing: 'perfect' });
  }
  for (let i = 0; i < 20; i++) {
    tick(state, { held: true, id: 'christ' });
    tick(state);
  }
  assert.equal(state.phase, 'caught');
  assert.equal(state.id, 'christ');
  assert.deepEqual(state.completed, expected, 'the sixth attempt cannot erase or extend the chain');
});

test('sequence: restart clearance and remaining-time gates include exactly .65 m and .5 s', () => {
  for (const [height, remainingTime, allowed] of [[.649999, 2, false], [2, .499999, false], [.65, .5, true], [2, Infinity, true]] as const) {
    const state = caught();
    tick(state, { held: true, id: 'rodeo' }, DT, height, remainingTime);
    assert.equal(state.phase, allowed ? 'executing' : 'caught', `${height} m, ${remainingTime} s`);
    assert.equal(state.completed?.length, 1);
    if (!allowed) {
      tick(state, { held: true, id: 'rodeo' });
      assert.equal(state.phase, 'caught', 'a denied held edge cannot queue for later clearance');
      tick(state);
      tick(state, { held: true, id: 'rodeo' });
      assert.equal(state.phase, 'executing');
    }
  }
});

test('sequence: holding or pressing through recovery cannot queue a special after catch', () => {
  const state = executing('backflip', 360);
  tick(state);
  tick(state, { held: true, id: 'shoveit' }, .12);
  assert.equal(state.phase, 'recovering');
  assert.equal(state.id, 'backflip');
  tick(state, { held: true, id: 'shoveit' }, .12);
  assert.equal(state.phase, 'caught');
  for (let i = 0; i < 90; i++) tick(state, { held: true, id: 'shoveit' });
  assert.equal(state.phase, 'caught');
  assert.equal(state.id, 'backflip');
  assert.equal(state.completed?.length, 1);
  tick(state);
  tick(state, { held: true, id: 'shoveit' });
  assert.equal(state.phase, 'executing');
  assert.equal(state.id, 'shoveit');
});

test('sequence: a missed second special preserves history during recovery and ordinary caught airs cannot restart', () => {
  const state = caught();
  tick(state, { held: true, id: 'shoveit' });
  tick(state);
  assert.equal(state.phase, 'failed');
  for (let i = 0; i < 20; i++) tick(state);
  assert.equal(state.phase, 'retry', 'the re-catch offer runs without a new hold');
  assert.equal(state.id, 'shoveit');
  assert.deepEqual(state.completed, [{ id: 'backflip', turns: 1, timing: 'perfect' }]);
  const ordinary = caught('backflip', 1, false);
  tick(ordinary, { held: true, id: 'shoveit' });
  assert.equal(ordinary.phase, 'caught');
  assert.equal(ordinary.id, 'backflip');
  assert.equal(ordinary.completed?.length, 1);
});

test('sequence: a carried Square hold and invalid time steps cannot mutate or start a chain', () => {
  const state = createAirTrick(true,'manual');
  state.multi = true;
  tick(state, { held: true, id: 'backflip' });
  assert.equal(state.phase, 'idle');
  tick(state);
  tick(state, { held: true, id: 'backflip' });
  assert.equal(state.phase, 'executing');
  for (const dt of [0, -1, NaN, Infinity]) {
    const before = structuredClone(state);
    tick(state, released, dt);
    assert.deepEqual(state, before);
  }
});

test('sequence: timing keeps the weakest actual special, irrespective of move order or grabs', () => {
  assert.equal(airSequenceTiming([]), undefined);
  assert.equal(airSequenceTiming([{ kind: 'grab', id: 'indy' }]), undefined);
  for (const first of ['sloppy', 'clean', 'perfect'] as const) {
    for (const second of ['sloppy', 'clean', 'perfect'] as const) {
      const expected = first === 'sloppy' || second === 'sloppy' ? 'sloppy'
        : first === 'clean' || second === 'clean' ? 'clean' : 'perfect';
      const moves: AirMove[] = [
        { kind: 'special', id: 'backflip', turns: 3, timing: first },
        { kind: 'grab', id: 'indy' },
        { kind: 'special', id: 'shoveit', turns: 1, timing: second },
      ];
      const snapshot = structuredClone(moves);
      assert.equal(airSequenceTiming(moves), expected);
      assert.equal(airSequenceTiming([...moves].reverse()), expected);
      assert.equal(airSequenceTiming(moves, 'perfect'), expected);
      assert.equal(airSequenceTiming(moves, 'sloppy'), 'sloppy');
      assert.deepEqual(moves, snapshot, 'judging cannot reorder the move history');
    }
  }
});

const scoreFixture = {
  duration: 4, height: 8, spin: 0, holds: {}, landingAngle: 0, impact: 5,
  landed: true, superAir: true, rideOut: .75, trickCaught: true,
};

test('sequence: scoring names every actual component in chronological order, including repeats', () => {
  for (const [moves, expected] of [
    [[{ kind: 'special', id: 'shoveit', turns: 1, timing: 'clean' }, { kind: 'grab', id: 'indy' }], 'Super air · 360 shove-it + Indy'],
    [[{ kind: 'grab', id: 'indy' }, { kind: 'special', id: 'shoveit', turns: 1, timing: 'clean' }], 'Super air · Indy + 360 shove-it'],
    [[{ kind: 'special', id: 'backflip', turns: 1, timing: 'clean' }, { kind: 'special', id: 'shoveit', turns: 1, timing: 'perfect' }], 'Super air · Backflip + 360 shove-it'],
    [[{ kind: 'special', id: 'backflip', turns: 1, timing: 'clean' }, { kind: 'special', id: 'backflip', turns: 1, timing: 'clean' }], 'Super air · Backflip + Backflip'],
  ] satisfies [AirMove[], string][]) {
    assert.equal(scoreAir({ ...scoreFixture, holds: { indy: .6 }, moves }).name, expected);
  }
});

test('sequence: score distinguishes doubles/triples and refuses a landed chain without its final catch', () => {
  for (const id of rotationalIds) {
    const scores = ([1, 2, 3] as const).map(turns => scoreAir({
      ...scoreFixture, trick: id, moves: [{ kind: 'special', id, turns, timing: 'clean' }],
    }));
    assert.equal(new Set(scores.map(score => score.name)).size, 3);
    if (id === 'shoveit') {
      assert.match(scores[1].name, /720.*shove-it/i);
      assert.match(scores[2].name, /1080.*shove-it/i);
    } else {
      assert.match(scores[1].name, /double/i);
      assert.match(scores[2].name, /triple/i);
    }
    assert.ok(scores[1].points > scores[0].points);
    assert.ok(scores[2].points > scores[1].points);
  }
  const moves: AirMove[] = [{ kind: 'special', id: 'backflip', turns: 1, timing: 'perfect' }];
  assert.equal(scoreAir({ ...scoreFixture, trick: 'shoveit', trickCaught: false, moves }).points, 0);
  assert.equal(scoreAir({ ...scoreFixture, trickCaught: false, moves }).points, 0,
    'moves-only callers still need the final catch');
});

test('sequence: scoring waits for a controlled .75 s ride-out and rejects an unfinished final attempt', () => {
  for (const failFinalCatch of [false, true]) {
    const ride = startDynamicRide(26.125, defaults), scoring = createSurfScoring();
    const a = ride.aerial;
    a.phase = 'flight';
    a.height = 8;
    a.trick = caught('backflip');
    a.moves = [{ kind: 'special', id: 'backflip', turns: 1, timing: 'perfect' }];
    // A completed first special is still only a preview, even without a
    // super-air reward object. This isolates the sequence settlement gate.
    const step = (dt: number) => { ride.age += dt; return scoring.step(ride, dt); };
    assert.deepEqual(step(.1), []);
    assert.equal(scoring.total, 0);
    assert.equal(scoring.active?.status, 'building');
    tick(a.trick, { held: true, id: 'shoveit' });
    assert.deepEqual(step(.1), []);
    assert.equal(a.moves.length, 1, 'a pending name must never enter recorded history');
    assert.match(scoring.active!.name, /Backflip \+ 360 shove-it/);
    if (!failFinalCatch) {
      a.trick.rotation = radians(360);
      tick(a.trick); tick(a.trick, released, .24);
      a.moves.push({ kind: 'special', id: 'shoveit', turns: 1, timing: 'perfect' });
      assert.deepEqual(step(.1), []);
    }
    a.phase = 'landing'; a.landingAngle = 0; a.impact = 5;
    ride.u = .20; ride.speed = 10; ride.heading = ride.course = 0; ride.slipTime = 0;
    const first = step(.01);
    if (failFinalCatch) {
      assert.equal(first.length, 1);
      assert.equal(first[0].status, 'bailed');
      assert.equal(first[0].points, 0);
      assert.equal(scoring.total, 0);
    } else {
      assert.deepEqual(first, []);
      for (let i = 0; i < 72; i++) assert.deepEqual(step(.01), []);
      assert.equal(scoring.total, 0, 'landing plus .73 s does not bank');
      const finish: TrickScore[] = [];
      for (let i = 0; i < 3; i++) finish.push(...step(.01));
      assert.equal(finish.length, 1);
      assert.equal(finish[0].status, 'banked');
      assert.equal(finish[0].name, 'Backflip + 360 shove-it');
      assert.equal(scoring.total, finish[0].points);
      assert.deepEqual(step(.1), [], 'settlement cannot repeat');
    }
  }
});

interface SpecialPlan { id: AirTrickId; turns: 1 | 2 | 3; failure?: 'early' | 'held'; releaseOffset?: number }
interface FlightOptions {
  speed?: number; normal?: boolean; grabAfter?: boolean; grabBefore?: boolean;
  controllerGrab?: 'circle-alone' | 'circle-right' | 'circle-dpad-right';
}

/** Every flight starts on the face. Only the setup's real approach values and
 * player input are assigned: no seeded charge, reward, catch, lift or landing.
 * Release targets are fixed degrees/seconds, never the production judge/demo. */
function fly(breakId: BreakId, hz: number, plan: readonly SpecialPlan[], options: FlightOptions = {}) {
  const dt = 1 / hz;
  const settings = options.normal ? defaults : { ...ridingDefaults, profile: createBreakProfile(breakId) };
  const setup = options.normal ? {
    time: 26.125, x: startDynamicRide(26.125, settings).x, u: .202, speed: 8.8,
    heading: 1.05, course: 1.05, velocityAlong: 8.8 * Math.cos(1.05), velocityAcross: 8.8 * Math.sin(1.05),
  } : superAirPracticeSetup(settings, options.speed ?? 24);
  assert.ok(setup);
  const ride = startDynamicRide(setup.time, settings);
  Object.assign(ride, setup);ride.aerial.trick.catchMode='manual';
  // The file-level startDynamicRide wrapper (added with Flowmeter gating) fills the meter; an ordinary air must not.
  if (options.normal) ride.aerial.superAirReady = false;
  assert.equal(ride.aerial.phase, 'grounded');
  assert.equal(ride.aerial.charge, 0);
  assert.equal(ride.aerial.superAir, null);
  assert.notEqual(ride.aerial.trick.multi, true);
  const scoring = createSurfScoring(), events: TrickScore[] = [];
  const pad: SurfPad = { index: 0, id: 'DualSense sequence fixture', connected: true, mapping: 'standard',
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const reader = createSurfGamepad();
  const catches: { id: AirTrickId; turns: number; timing: AirTrickTiming }[] = [];
  const startTimes: number[] = [];
  let landedAt: number | null = null, bankedAt: number | null = null, maximumHeight = 0;
  let maxRotation = 0, launchSeen = false, postEventTicks = 0, launchSpeed: number | null = null;
  let priorMoves: AirMove[] = [];
  const describe = () => JSON.stringify({ breakId, hz, plan, options, age: ride.age,
    phase: ride.aerial.phase, failure: ride.aerial.failure, height: maximumHeight, launchSpeed,
    trick: ride.aerial.trick, moves: ride.aerial.moves, score: scoring.last });

  for (let frame = 0; frame < 10 * hz && !ride.reason; frame++) {
    const a = ride.aerial, t = a.trick;
    const next = plan[t.completed?.length ?? 0];
    const activeFlight = a.phase === 'launch' || a.phase === 'flight';
    let input: AirTrickInput = released;
    if (activeFlight && next) {
      const firstGrabDone = !options.grabBefore || a.grab.performed.includes('indy') && a.grab.weight === 0;
      if ((t.phase === 'idle' || t.phase === 'caught') && a.flightTime >= .20 && a.height >= .8 && firstGrabDone) {
        input = { held: true, id: next.id, strength: 1 };
      } else if (t.phase === 'executing') {
        const keepHolding = next.failure === 'held' || (next.failure === 'early'
          ? t.heldTime < .1
          : (next.id === 'christ' || next.id === 'superman') ? t.heldTime < .45 : t.rotation < radians(next.turns * 360 + (next.releaseOffset ?? -4)));
        input = { held: keepHolding, id: next.id, strength: 1 };
      }
    }
    const grab = options.grabBefore && !a.grab.performed.includes('indy')
      || options.grabAfter && (t.completed?.length ?? 0) >= plan.length ? 'indy' : null;
    const held = options.normal
      ? a.landings === 0 && a.phase === 'grounded' && ride.u < .234
      : superAirDemoHeld(ride);
    const priorPhase = t.phase, priorCount = t.completed?.length ?? 0;
    const approachSpeed = ride.speed, wasGrounded = a.phase === 'grounded';
    if (options.controllerGrab) {
      pad.buttons[0].pressed = held;
      pad.buttons[1].pressed = grab !== null;
      const binding=input.id?airTrickBinding(input.id):null;
      pad.buttons[2].pressed = input.held&&binding?.family==='square';
      pad.buttons[3].pressed = input.held&&binding?.family==='triangle';
      pad.buttons[15].pressed = grab !== null && options.controllerGrab === 'circle-dpad-right';
      pad.axes = input.held && binding ? [binding.x,binding.y,0,0]
        : [grab !== null && options.controllerGrab === 'circle-right' ? 1 : 0, 0, 0, 0];
      const mapped = reader.read([pad], true, activeFlight);
      if(input.id&&!binding)mapped.trick=mappedKeyboard(new Set(input.held?airTrickKeyboardKeys(input.id):[]));
      assert.equal(mapped.aerialGrab, grab);
      stepDynamicRide(ride, mapped.rail, dt, setup.time + ride.age, settings,
        mapped.crouch, mapped.foreAft, mapped.power, mapped.grab, Number(mapped.boost),
        { held: mapped.aerial, trick: mapped.trick, grab: mapped.aerialGrab }, { stall: mapped.stall, armDrag: mapped.armDrag });
    } else {
      stepDynamicRide(ride, 0, dt, setup.time + ride.age, settings, 0, 0, 0, 0, 0,
        { held, trick: input, grab }, { stall: 0, armDrag: 0 });
    }
    maximumHeight = Math.max(maximumHeight, a.height);
    maxRotation = Math.max(maxRotation, a.trick.rotation);
    if (a.phase === 'launch' || a.phase === 'flight') {
      if (wasGrounded) launchSpeed = approachSpeed;
      launchSeen = true;
      assert.equal(!!a.trick.multi, !!a.superAir, `only an earned super-air launch grants multi: ${describe()}`);
    }
    if (priorPhase !== 'executing' && a.trick.phase === 'executing') startTimes.push(a.flightTime);
    const completed = a.trick.completed ?? [];
    if (completed.length > priorCount) {
      assert.equal(completed.length, priorCount + 1, describe());
      assert.equal(a.trick.phase, 'caught', describe());
      catches.push({ ...completed[completed.length - 1] });
    }
    assert.ok(a.moves, 'physics must initialize AerialState.moves');
    assert.deepEqual(a.moves.slice(0, priorMoves.length), priorMoves, `history changes must append: ${describe()}`);
    assert.deepEqual(a.moves.filter(move => move.kind === 'special'), catches.map(result => ({ kind: 'special', ...result })), describe());
    for (const move of a.moves.filter(move => move.kind === 'grab')) {
      assert.ok(a.grab.performed.includes(move.id), `a grab needs qualified contact: ${describe()}`);
    }
    assert.equal(new Set(a.moves.filter(move => move.kind === 'grab').map(move => move.id)).size,
      a.moves.filter(move => move.kind === 'grab').length, 'holding the same grab cannot duplicate it');
    priorMoves = structuredClone(a.moves);
    if (a.phase === 'landing' && landedAt === null) landedAt = ride.age;
    const emitted = scoring.step(ride, dt);
    for (const event of emitted) if (event.kind === 'air' && event.status === 'banked') {
      bankedAt = ride.age;
      assert.notEqual(landedAt, null, `cannot bank before landing: ${describe()}`);
      assert.ok(bankedAt - landedAt! >= .75 - dt - 1e-8, `must ride out .75 s: ${describe()}`);
    }
    events.push(...emitted);
    if (landedAt === null || ride.age - landedAt < .75 - dt - 1e-8) {
      assert.equal(scoring.total, 0, `no points before catch, landing and ride-out: ${describe()}`);
      assert.equal(events.filter(event => event.status === 'banked').length, 0, describe());
    }
    if (events.some(event => event.kind === 'air') && ++postEventTicks >= Math.ceil(.25 / dt)) break;
  }
  assert.ok(launchSeen, `the real approach must launch: ${describe()}`);
  return { ride, scoring, events, catches, startTimes, landedAt, bankedAt, maximumHeight, maxRotation, launchSpeed, describe };
}

function assertBanked(flight: ReturnType<typeof fly>, expected: readonly { id: AirTrickId; turns: number }[]) {
  assert.equal(flight.ride.aerial.phase === 'landing' || flight.ride.aerial.phase === 'grounded', true, flight.describe());
  assert.equal(flight.ride.aerial.landings, 1, flight.describe());
  assert.equal(flight.ride.aerial.trick.phase, 'caught', flight.describe());
  assert.deepEqual(flight.catches.map(({ id, turns }) => ({ id, turns })), expected, flight.describe());
  const events = flight.events.filter(event => event.kind === 'air');
  assert.equal(events.length, 1, flight.describe());
  assert.equal(events[0].status, 'banked', flight.describe());
  assert.ok(events[0].points > 0, flight.describe());
  assert.equal(flight.scoring.byKind.air, events[0].points, 'one air awards once');
  assert.equal(flight.scoring.count, 1);
  assert.notEqual(flight.bankedAt, null);
}

function assertBailed(flight: ReturnType<typeof fly>) {
  assert.equal(flight.ride.aerial.phase, 'wipeout', flight.describe());
  assert.equal(flight.ride.aerial.landings, 0, flight.describe());
  assert.equal(flight.scoring.total, 0, flight.describe());
  const events = flight.events.filter(event => event.kind === 'air');
  assert.equal(events.length, 1, flight.describe());
  assert.equal(events[0].status, 'bailed', flight.describe());
  assert.equal(events[0].points, 0);
}

for (const breakId of ['cloudbreak', 'jbay'] as const) for (const hz of [60, 120]) {
  for (const id of rotationalIds) {
    test(`sequence flight: actual launch above 20 m/s ${breakId} ${hz} Hz triple ${id} catches and banks once`, () => {
      const flight = fly(breakId, hz, [{ id, turns: 3 }]);
      assert.ok(flight.launchSpeed !== null && flight.launchSpeed >= 20, flight.describe());
      assertBanked(flight, [{ id, turns: 3 }]);
      assert.equal(flight.ride.aerial.trick.multi, true);
      assert.ok(flight.maxRotation >= radians(1076), flight.describe());
      assert.match(flight.scoring.last!.name, id === 'shoveit' ? /1080.*shove-it/i : /triple/i);
    });
  }
  test(`sequence flight: ${breakId} ${hz} Hz shove-it then qualified Indy preserves both moves`, () => {
    const flight = fly(breakId, hz, [{ id: 'shoveit', turns: 1 }], { grabAfter: true });
    assertBanked(flight, [{ id: 'shoveit', turns: 1 }]);
    assert.deepEqual(flight.ride.aerial.moves.map(move => [move.kind, move.id]), [['special', 'shoveit'], ['grab', 'indy']]);
    assert.equal(flight.scoring.last!.name, 'Super air · 360 shove-it + Indy');
  });
  test(`sequence flight: ${breakId} ${hz} Hz backflip then shove-it banks one linked air`, () => {
    const plan = [{ id: 'backflip', turns: 1 }, { id: 'shoveit', turns: 1 }] as const;
    const flight = fly(breakId, hz, plan);
    assertBanked(flight, plan);
    assert.equal(flight.startTimes.length, 2);
    assert.equal(flight.scoring.last!.name, 'Super air · Backflip + 360 shove-it');
  });
  test(`sequence flight: ${breakId} ${hz} Hz the last perfect catch cannot hide an earlier sloppy catch`, () => {
    const plan = [{ id: 'backflip', turns: 1, releaseOffset: -35 }, { id: 'shoveit', turns: 1 }] as const;
    const flight = fly(breakId, hz, plan);
    assertBanked(flight, plan.map(({ id, turns }) => ({ id, turns })));
    assert.deepEqual(flight.catches.map(result => result.timing), ['sloppy', 'perfect']);
    assert.equal(flight.scoring.last!.timing, 'sloppy');
  });
  test(`sequence flight: ${breakId} ${hz} Hz a fourth press completes and banks four linked specials`, () => {
    const plan = [{ id: 'christ', turns: 1 }, { id: 'shoveit', turns: 1 },
      { id: 'shoveit', turns: 1 }, { id: 'backflip', turns: 1 }] as const;
    const flight = fly(breakId, hz, plan);
    assertBanked(flight, plan);
    assert.equal(flight.startTimes.length, 4);
    assert.equal(flight.scoring.last!.name, 'Super air · Christ Air + 360 shove-it + 360 shove-it + Backflip');
  });
  test(`sequence flight: ${breakId} ${hz} Hz accessible launch height supports a triple rodeo at normal approach speed`, () => {
    const flight = fly(breakId, hz, [{ id: 'rodeo', turns: 3 }], { speed: 12 });
    assertBanked(flight, [{ id: 'rodeo', turns: 3 }]);
    assert.equal(flight.catches.length, 1);
  });
  for (const failure of ['early', 'held'] as const) {
    test(`sequence flight: ${breakId} ${hz} Hz ${failure} second special loses the entire air`, () => {
      const flight = fly(breakId, hz, [{ id: 'backflip', turns: 1 }, { id: 'shoveit', turns: 1, failure }]);
      assert.equal(flight.startTimes.length, 2, flight.describe());
      assert.deepEqual(flight.catches.map(({ id, turns }) => ({ id, turns })), [{ id: 'backflip', turns: 1 }], flight.describe());
      assertBailed(flight);
    });
  }
}

for (const hz of [60, 120]) {
  test(`sequence flight: ordinary ${hz} Hz practice remains one attempt`, () => {
    const flight = fly('cloudbreak', hz, [{ id: 'shoveit', turns: 1 }, { id: 'backflip', turns: 1 }], { normal: true });
    assertBanked(flight, [{ id: 'shoveit', turns: 1 }]);
    assert.notEqual(flight.ride.aerial.trick.multi, true);
    assert.equal(flight.ride.aerial.superAir, null);
    assert.equal(flight.startTimes.length, 1);
    assert.equal(flight.scoring.last!.name, '360 shove-it');
  });
  test(`sequence flight: ordinary ${hz} Hz practice cannot catch a 720 shove-it`, () => {
    const flight = fly('cloudbreak', hz, [{ id: 'shoveit', turns: 2 }], { normal: true });
    assertBailed(flight);
    assert.deepEqual(flight.catches, []);
  });
}

test('sequence flight: a qualified grab before a special preserves contact chronology', () => {
  const flight = fly('cloudbreak', 120, [{ id: 'shoveit', turns: 1 }], { grabBefore: true });
  assertBanked(flight, [{ id: 'shoveit', turns: 1 }]);
  assert.deepEqual(flight.ride.aerial.moves.map(move => [move.kind, move.id]), [['grab', 'indy'], ['special', 'shoveit']]);
  assert.equal(flight.scoring.last!.name, 'Super air · Indy + 360 shove-it');
});

// Circle + stick intentionally retains manual steering. The clean sequence
// uses Circle alone or the D-pad, as the existing player guide specifies.
for (const hz of [60, 120]) for (const controllerGrab of ['circle-alone', 'circle-dpad-right'] as const) {
  test(`sequence controller: ${hz} Hz Square shove-it then ${controllerGrab} Indy adds no unwanted spin`, () => {
    const flight = fly('cloudbreak', hz, [{ id: 'shoveit', turns: 1 }], { grabAfter: true, controllerGrab });
    assertBanked(flight, [{ id: 'shoveit', turns: 1 }]);
    assert.deepEqual(flight.ride.aerial.moves.map(move => [move.kind, move.id]), [['special', 'shoveit'], ['grab', 'indy']]);
    assert.equal(flight.scoring.last!.rotation, 0, 'choosing a grab must not also award a yaw spin');
    assert.equal(flight.scoring.last!.name, 'Super air · 360 shove-it + Indy');
  });
}

test('sequence controller: Circle selection never steers; neutral Circle and D-pad right select a straight Indy', () => {
  const pad: SurfPad = { index: 0, id: 'DualSense direction fixture', connected: true, mapping: 'standard',
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const reader = createSurfGamepad();
  pad.buttons[1].pressed = true;
  for (const dpadRight of [false, true]) {
    pad.buttons[15].pressed = dpadRight;
    const neutralIndy = reader.read([pad], true, true);
    assert.equal(neutralIndy.aerialGrab, 'indy');
    assert.equal(neutralIndy.rail, 0);
    assert.equal(neutralIndy.trick.held, false);
  }
  pad.buttons[15].pressed = false;
  pad.axes = [1, 0, 0, 0];
  const rotatingIndy = reader.read([pad], true, true);
  assert.equal(rotatingIndy.aerialGrab, 'indy');
  assert.equal(rotatingIndy.rail, 0, 'Circle + stick selects without spinning');
  assert.equal(rotatingIndy.power, 0);
  pad.buttons[2].pressed = true;
  const special = reader.read([pad], true, true);
  assert.equal(special.trick.id, 'varial');
  assert.equal(special.rail, 0, 'Square still owns the directional special selection');
});

for (const hz of [60, 120]) {
  test(`sequence controller: ${hz} Hz Circle plus right stick preserves straight Indy without unwanted yaw`, () => {
    const flight = fly('cloudbreak', hz, [{ id: 'shoveit', turns: 1 }], {
      grabAfter: true, controllerGrab: 'circle-right',
    });
    assert.deepEqual(flight.catches.map(({ id, turns }) => ({ id, turns })), [{ id: 'shoveit', turns: 1 }]);
    assert.deepEqual(flight.ride.aerial.moves.map(move => [move.kind, move.id]), [['special', 'shoveit'], ['grab', 'indy']]);
    assert.ok(Math.abs(flight.ride.aerial.scoringSpin) < Math.PI, 'selection cannot add a scored half-turn to the launch carry');
    assert.equal(flight.scoring.last!.rotation, 0);assert.equal(flight.ride.aerial.landings,1);
    // Holding steering through touchdown may bail: this intentionally does not
    // require a landing, unlike the neutral-Circle/D-pad sequence above.
  });
}

test('sequence controller: grab contact rejects a fresh Square edge without erasing or queueing the sequence', () => {
  const settings = { ...ridingDefaults, profile: createBreakProfile('cloudbreak') };
  const setup = superAirPracticeSetup(settings, 24)!;
  const ride = startDynamicRide(setup.time, settings);
  Object.assign(ride, setup);ride.aerial.trick.catchMode='manual';
  const pad: SurfPad = { index: 0, id: 'DualSense grab blocking fixture', connected: true, mapping: 'standard',
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const reader = createSurfGamepad();
  const advance = (square: boolean, circle: boolean, direction: readonly [number, number] = [0, 0]) => {
    pad.buttons[0].pressed = superAirDemoHeld(ride);
    pad.buttons[1].pressed = circle;
    pad.buttons[2].pressed = square;
    pad.axes = [...direction, 0, 0];
    const a = ride.aerial;
    const input = reader.read([pad], true, a.phase === 'flight' || a.phase === 'launch');
    stepDynamicRide(ride, input.rail, DT, setup.time + ride.age, settings,
      input.crouch, input.foreAft, input.power, input.grab, Number(input.boost),
      { held: input.aerial, trick: input.trick, grab: input.aerialGrab }, { stall: input.stall, armDrag: input.armDrag });
  };
  for (let i = 0; i < 360 && ride.aerial.trick.phase !== 'caught'; i++) {
    const a = ride.aerial, t = a.trick;
    const held = t.phase === 'idle' ? a.flightTime >= .20 && a.height >= .8
      : t.phase === 'executing' && t.rotation < radians(356);
    advance(held, false, held ? [1, 0] : [0, 0]);
  }
  assert.equal(ride.aerial.trick.phase, 'caught');
  for (let i = 0; i < 45 && !ride.aerial.grab.performed.includes('indy'); i++) advance(false, true);
  assert.ok(ride.aerial.grab.weight > .9);
  assert.deepEqual(ride.aerial.moves.map(move => [move.kind, move.id]), [['special', 'varial'], ['grab', 'indy']]);
  const history = structuredClone(ride.aerial.trick.completed), moves = structuredClone(ride.aerial.moves);
  advance(true, true, [0, 1]);
  assert.equal(ride.aerial.trick.phase, 'caught');
  assert.deepEqual(ride.aerial.trick.completed, history);
  assert.deepEqual(ride.aerial.moves, moves);
  // Circle releases, but Square stays held throughout the hand release. This
  // denied edge cannot spontaneously become a backflip when contact ends.
  for (let i = 0; i < 30; i++) advance(true, false, [0, 1]);
  assert.equal(ride.aerial.grab.weight, 0);
  assert.equal(ride.aerial.trick.phase, 'caught');
  assert.deepEqual(ride.aerial.trick.completed, history);
  assert.deepEqual(ride.aerial.moves, moves);
  advance(false, false);
  advance(true, false, [0, 1]);
  assert.equal(ride.aerial.trick.phase, 'executing', 'an actual release/re-press starts the next special');
  assert.equal(ride.aerial.trick.id, 'backflip');
  assert.deepEqual(ride.aerial.trick.completed, history);
  assert.deepEqual(ride.aerial.moves, moves);
});


test('Alley Oop (a full backside 360) released-input catch lands forward, nose first, and banks after the ride-out on both breaks',()=>{
 for(const breakId of ['cloudbreak','jbay'] as const)for(const hz of [60,120]){
  const f=fly(breakId,hz,[{id:'alley-oop',turns:1}],{controllerGrab:'circle-alone'});
  assert.equal(f.ride.aerial.tailFirst,false,f.describe());
  assert.equal(f.ride.aerial.reverseLanding,false,'round the full 360, he rides out forward (the user\'s John John reference)');
  assert.equal(f.ride.aerial.landings,1);
  assert.equal(f.scoring.last?.status,'banked',f.describe());
  assert.ok(f.bankedAt!==null&&f.landedAt!==null&&f.bankedAt-f.landedAt>=.75-1/hz-1e-6);
  assert.ok(f.ride.speed>5,'aligned landing retains a useful ride-out');
  const missed=fly(breakId,hz,[{id:'alley-oop',turns:1,failure:'held'}]);
  assert.equal(missed.scoring.last?.status,'bailed','uncaught spins still wipe out');
 }
});

function startDynamicRide(...args:Parameters<typeof startUnchargedRide>){const m=startUnchargedRide(...args);m.aerial.superAirReady=true;return m;}
