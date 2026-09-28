import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile, SECOND_REEF_HEIGHT} from './break-profile';
import {LINEUP, generateWaveSets, createLineup, canCommit, commandLineup, stepLineup, pauseLineup, lineupView,
  waveRelative, type LineupState, type LineupEvent, type PaddleIntent} from './surf-lineup';

const options = {profile: createBreakProfile('cloudbreak', 17), seed: 91, duration: 300, baseHeight: 3.6};
function fixture(two = false): LineupState {
  const s = createLineup(options, [{id: 'a', x: 20, z: -8}, ...(two ? [{id: 'b', x: 20, z: -8}] : [])]);
  // Controlled encounter isolates execution from condition generation.
  s.waves = s.waves.slice(0, 2).map((w, i) => ({...w, id: `w${i}`, arrival: 6 + i * 12,
    height: 3.6, heading: 0, peakX: 20, takeoffWidth: 8, travelSpeed: 4.5}));
  return s;
}
function run(state: LineupState, seconds: number, inputs: Record<string, PaddleIntent> = {}, hz = 60) {
  const events: LineupEvent[] = [];
  for (let i = 0; i < Math.round(seconds * hz); i++) {
    const result = stepLineup(state, 1 / hz, inputs); state = result.state; events.push(...result.events);
  }
  return {state, events};
}
const paddle = {a: {heading: 0, effort: 1}};
const committed = () => commandLineup(fixture(), {type: 'commit', riderId: 'a', waveId: 'w0'}).state;
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze); Object.freeze(value);
  }
  return value;
}

test('same seed produces an identical shared schedule, with seed-dependent variety', () => {
  assert.deepEqual(generateWaveSets(options), generateWaveSets(options));
  assert.notDeepEqual(generateWaveSets(options), generateWaveSets({...options, seed: 92}));
  const s = createLineup(options, [{id: 'a', x: 20, z: -10}, {id: 'b', x: 22, z: -10}]);
  const before = JSON.stringify(s.waves);
  run(s, 50, paddle);
  assert.equal(JSON.stringify(s.waves), before, 'Player actions cannot personalise the wave field');
});

test('sets have correlated periods and sizes, ordinary lulls, and occasional nonadjacent bigger pulses', () => {
  let big = 0, total = 0;
  const characters = new Set<string>();
  for (let seed = 0; seed < 24; seed++) {
    const waves = generateWaveSets({...options, seed, duration: 1200});
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i], previous = waves[i - 1]; characters.add(w.character);
      assert.ok(w.height >= .8 && w.height <= 6.5);
      assert.ok(w.arrival <= 1200 && Number.isFinite(w.peakX));
      if (w.ordinal === 0) {total++; if (w.biggerSet) big++;}
      if (!previous) continue;
      const gap = w.arrival - previous.arrival;
      if (w.set === previous.set) {
        assert.ok(gap >= 8.25 && gap <= 15.75, String(gap));
        assert.ok(Math.abs(w.heading - previous.heading) <= .06);
        assert.ok(w.height / previous.height > .8 && w.height / previous.height < 1.25);
      } else {
        assert.ok(gap >= 24 && gap <= 46, String(gap));
        assert.ok(!(previous.biggerSet && w.biggerSet));
        assert.ok(previous.ordinal >= 1 && previous.ordinal <= 3);
      }
    }
  }
  assert.ok(big / total > .08 && big / total < .3, `${big}/${total}`);
  assert.deepEqual([...characters].sort(), ['fast', 'hollow', 'open']);
});

test('wave profiles preserve break identity/length and Cloudbreak deeper eligibility follows each wave', () => {
  const profile = createBreakProfile('cloudbreak', 11, 360, -.4);
  const waves = generateWaveSets({...options, profile, duration: 1200});
  assert.ok(waves.some(w => w.height >= SECOND_REEF_HEIGHT));
  assert.ok(waves.some(w => w.height < SECOND_REEF_HEIGHT));
  for (const w of waves) {
    assert.equal(w.profile.id, profile.id); assert.equal(w.profile.length, profile.length);
    assert.equal(w.profile.start, w.height < SECOND_REEF_HEIGHT ? 0 : -.4);
  }
  const jbay = generateWaveSets({...options, profile: createBreakProfile('jbay', 1, 480, -.2)});
  assert.ok(jbay.every(w => w.profile.start === -.2 && w.profile.id === 'jbay'));
});

test('priority denies a lower competitor without moving anyone; a pass is wave-specific', () => {
  let s = fixture(true);
  const before = JSON.stringify(s);
  const denied = commandLineup(s, {type: 'commit', riderId: 'b', waveId: 'w0'});
  assert.equal(denied.events[0].reason, 'higher-priority');
  assert.equal(JSON.stringify(denied.state), before);
  s = commandLineup(s, {type: 'pass', riderId: 'a', waveId: 'w0'}).state;
  assert.deepEqual(s.priority, ['a', 'b']);
  assert.equal(canCommit(s, 'a', 'w0').reason, 'already-passed');
  assert.equal(canCommit(s, 'b', 'w0').allowed, true);
  // Move the second arrival nearer without changing ownership/order.
  s.waves = s.waves.map(w => w.id === 'w1' ? {...w, arrival: 8} : w);
  assert.equal(canCommit(s, 'b', 'w1').reason, 'higher-priority');
  const previous = s.riders.map(r => ({x: r.x, z: r.z, vx: r.vx, vz: r.vz}));
  s = commandLineup(s, {type: 'commit', riderId: 'b', waveId: 'w0'}).state;
  assert.deepEqual(s.riders.map(r => ({x: r.x, z: r.z, vx: r.vx, vz: r.vz})), previous);
  assert.deepEqual(s.priority, ['a']); assert.equal(s.claims.w0, 'b');
  assert.equal(canCommit(s, 'a', 'w0').reason, 'wave-claimed');
});

test('legal aligned sustained paddling catches once and hands off actual motion after settling', () => {
  const initial = committed(), result = run(initial, 12, paddle);
  assert.equal(result.state.riders[0].phase, 'riding');
  assert.deepEqual(result.events.map(e => e.type), ['caught', 'ride-ready']);
  assert.ok(result.events[1].time - result.events[0].time >= LINEUP.settleTime - 1e-8);
  assert.ok(result.events[1].motion!.vz > 1);
  assert.ok(result.events[1].motion!.z > initial.riders[0].z);
  assert.ok(result.events.every(e => !('score' in e)), 'Catch/ride handoff does not award a contest mark');
});

test('no effort, backwards paddling, and missing the peak fail for distinct reasons', () => {
  const idle = run(committed(), 12);
  assert.equal(idle.events.find(e => e.type === 'missed')?.reason, 'insufficient-effort');
  const backwards = committed(); backwards.riders[0].heading = Math.PI;
  assert.equal(run(backwards, 12, {a: {heading: Math.PI, effort: 1}}).events.find(e => e.type === 'missed')?.reason, 'wrong-direction');
  const wide = fixture(); wide.riders[0].x += 15;
  const attempt = commandLineup(wide, {type: 'commit', riderId: 'a', waveId: 'w0'}).state;
  assert.equal(run(attempt, 15, paddle).events.find(e => e.type === 'missed')?.reason, 'missed-peak');
  assert.ok([idle, run(backwards, 12, {a: {heading: Math.PI, effort: 1}})].every(result => !result.events.some(e => e.type === 'caught')));
});

test('speed and accumulated directional work are both necessary', () => {
  const drift = committed(); drift.riders[0].vz = 3; drift.waves = drift.waves.map(w => ({...w, arrival: 2.3}));
  assert.ok(!run(drift, 4).events.some(e => e.type === 'caught'));
  const weak = run(committed(), 12, {a: {heading: 0, effort: .2}});
  assert.equal(weak.events.find(e => e.type === 'missed')?.reason, 'insufficient-speed');
});

test('late and remote commits are rejected; abort spends priority and preserves the wave claim', () => {
  const late = run(fixture(), 10).state;
  assert.equal(canCommit(late, 'a', 'w0').reason, 'too-late');
  const remote = fixture(); remote.riders[0].x += 40;
  assert.equal(canCommit(remote, 'a', 'w0').reason, 'out-of-position');
  const aborted = commandLineup(committed(), {type: 'cancel', riderId: 'a'});
  assert.equal(aborted.state.riders[0].phase, 'missed');
  assert.deepEqual(aborted.state.priority, []); assert.equal(aborted.state.claims.w0, 'a');
  assert.equal(aborted.events[0].reason, 'aborted');
});

test('turning away during catch causes a deterministic wipeout and a recovery delay', () => {
  let s = committed();
  for (let i = 0; i < 900 && s.riders[0].phase !== 'caught'; i++) s = stepLineup(s, LINEUP.step, paddle).state;
  assert.equal(s.riders[0].phase, 'caught');
  const result = run(s, .6, {a: {heading: Math.PI, effort: 1}});
  assert.equal(result.state.riders[0].phase, 'wipeout');
  assert.equal(result.events[0].reason, 'lost-catch-direction');
  assert.equal(run(result.state, 2).state.riders[0].phase, 'wipeout');
  assert.equal(run(result.state, 3).state.riders[0].phase, 'returning');
});

test('ride outcome returns at the real end pose and requires a paddle back before priority rejoins', () => {
  let s = run(committed(), 12, paddle).state;
  s = commandLineup(s, {type: 'end-ride', riderId: 'a', outcome: 'completed',
    motion: {x: 20, z: 25, vx: 0, vz: 0, heading: Math.PI}}).state;
  assert.equal(s.riders[0].z, 25); assert.equal(s.riders[0].phase, 'returning');
  assert.deepEqual(run(s, 10).state.priority, []);
  const result = run(s, 14, {a: {heading: Math.PI, effort: 1}});
  assert.deepEqual(result.state.priority, ['a']);
  assert.equal(result.events.filter(e => e.type === 'returned').length, 1);
  assert.ok(result.events[0].motion!.z > -18 && result.events[0].motion!.z < -2);
  assert.equal(s.riders[0].z, 25, 'Transition must not mutate the supplied state');
});

test('returning after a miss joins at the tail, never automatically restores lost priority', () => {
  let s = fixture(true);
  s = commandLineup(s, {type: 'commit', riderId: 'a', waveId: 'w0'}).state;
  const result = run(s, 12);
  assert.deepEqual(result.state.priority, ['b', 'a']);
  assert.equal(result.events.filter(e => e.type === 'returned').length, 1);
});

test('fixed stepping reproduces state and events at 4, 30, 60 and 144 Hz', () => {
  const baseline = run(committed(), 12, paddle, 60);
  for (const hz of [4, 30, 144]) {
    const actual = run(committed(), 12, paddle, hz);
    assert.deepEqual({...actual.state, remainder: 0}, {...baseline.state, remainder: 0});
    assert.deepEqual(actual.events, baseline.events);
  }
});

test('pause edges, invalid dt, and stalls cannot replay missed time or commands', () => {
  let s = stepLineup(committed(), .01, paddle).state;
  s = pauseLineup(s, true); assert.equal(s.remainder, 0);
  assert.deepEqual(stepLineup(s, 120, paddle), {state: s, events: []});
  assert.equal(commandLineup(s, {type: 'cancel', riderId: 'a'}).events[0].reason, 'paused');
  s = pauseLineup(s, false);
  for (const dt of [0, -1, NaN, Infinity]) assert.equal(stepLineup(s, dt, paddle).state, s);
  assert.equal(stepLineup(s, 60, paddle).state.time, .25);
  assert.equal(stepLineup(stepLineup(s, 1 / 120).state, 1 / 120).state.tick, 1);
});

test('inputs stay finite, transitions do not mutate frozen state, and view data cannot change it', () => {
  const s = deepFreeze(committed());
  const result = stepLineup(s, .25, {a: {heading: NaN, effort: Infinity}});
  assert.ok(Object.values(result.state.riders[0]).filter(v => typeof v === 'number').every(Number.isFinite));
  commandLineup(s, {type: 'cancel', riderId: 'a'});
  const view = lineupView(s); view.priority.push('intruder'); view.riders[0].x = 99;
  assert.equal(s.riders[0].x, 20); assert.deepEqual(s.priority, []);
  assert.equal(view.cameraAvailable, true);
  assert.ok(view.waves.length > 0 && view.waves.every(w => w.secondsToPeak <= LINEUP.visibility));
});

test('schedule/roster are bounded, expired heat rejects new attempts and wave motion is spatial', () => {
  assert.ok(generateWaveSets({...options, duration: 1e12}).length < 150);
  assert.throws(() => createLineup(options, []));
  assert.throws(() => createLineup(options, [{id: 'a', x: NaN, z: 0}]));
  assert.throws(() => createLineup(options, [{id: 'a', x: 0, z: 0}, {id: 'a', x: 0, z: 0}]));
  const s = fixture(); s.duration = 1;
  assert.equal(canCommit(run(s, 1).state, 'a', 'w0').reason, 'heat-ended');
  const w = {...s.waves[0], heading: .1};
  assert.notEqual(waveRelative(w, 0, {x: 20, z: 0}).distance, waveRelative(w, 0, {x: 30, z: 0}).distance);
});

test('mirroring the approach preserves catch timing and reverses lateral motion', () => {
  function approach(sign: number) {
    const s = fixture(); s.waves = s.waves.map(w => ({...w, heading: sign * .12}));
    s.riders[0].heading = sign * .12;
    const attempt = commandLineup(s, {type: 'commit', riderId: 'a', waveId: 'w0'}).state;
    return run(attempt, 15, {a: {heading: sign * .12, effort: 1}});
  }
  const left = approach(-1), right = approach(1);
  assert.deepEqual(left.events.map(e => [e.type, e.time]), right.events.map(e => [e.type, e.time]));
  assert.equal(left.state.riders[0].phase, 'riding');
  assert.ok(Math.abs(left.state.riders[0].x + right.state.riders[0].x - 40) < 1e-9);
});

test('generated waves can actually be caught across seeds, without changing their conditions', () => {
  for (const seed of [1, 2, 7, 91, 300]) {
    let s = createLineup({...options, seed}, [{id: 'a', x: 20, z: -8}]);
    const w = s.waves[0];
    // Initial positioning is a scenario setup, before the live clock starts.
    s.riders[0].x = w.peakX; s.riders[0].heading = w.heading;
    while (w.arrival - s.time > 5) s = stepLineup(s, LINEUP.step).state;
    const attempt = commandLineup(s, {type: 'commit', riderId: 'a', waveId: w.id});
    assert.equal(attempt.events[0].type, 'committed');
    const result = run(attempt.state, 15, {a: {heading: w.heading, effort: 1}});
    assert.equal(result.state.riders[0].phase, 'riding', `seed ${seed}`);
    assert.equal(result.events.filter(e => e.type === 'caught').length, 1);
  }
});
