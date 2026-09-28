import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup, POPUP_DURATION, popupTargets, limbFrame} from './humanoid-popup';
import {createHumanoidRide, type HumanoidRideInput} from './humanoid-ride';
import {createBodyMotion, stepBodyMotion} from './surf-body-motion';
import {BOARD, boardWidth, boardRocker} from './surf-board';

// Actual hierarchy/weights fixture copied from humanoid-ride.test.ts. Only GPU
// textures are omitted; these assertions do not establish mesh collision safety.
async function fixture() {
  const path = new URL('../public/assets/surfer-prototype/', import.meta.url);
  const json = JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf', path), 'utf8'));
  json.buffers.forEach((buffer: {uri: string}) => {
    buffer.uri = `data:application/octet-stream;base64,${readFileSync(new URL(buffer.uri, path)).toString('base64')}`;
  });
  json.materials = json.materials.map(() => ({pbrMetallicRoughness: {baseColorFactor: [.7, .5, .3, 1]}}));
  delete json.images;
  delete json.textures;
  if (typeof ProgressEvent === 'undefined') {
    Object.assign(globalThis, {ProgressEvent: class {constructor(public type: string) {}}});
  }
  return createHumanoidPopup((await new GLTFLoader().parseAsync(JSON.stringify(json), '')).scene);
}

type Rig = Awaited<ReturnType<typeof fixture>>;
const STEP = 1 / 120;
const feet = popupTargets(POPUP_DURATION).feet;
const ease = (t: number) => {t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t);};
const damp = (value: number, target: number, tau: number) => value + (target - value) * -Math.expm1(-STEP / tau);
function point(rig: Rig, name: string) {
  return rig.root.worldToLocal(rig.rests.get(name)!.bone.getWorldPosition(new T.Vector3()));
}
function snapshot(rig: Rig) {
  return [...rig.rests.values()].map(({bone}) => ({
    name: bone.name, p: bone.position.clone(), q: bone.quaternion.clone(), world: point(rig, bone.name),
  }));
}
function localValues(rig: Rig) {
  return [...rig.rests.values()].map(({bone}) => [...bone.position.toArray(), ...bone.quaternion.toArray()]);
}
type Maximum = {value: number; at: string};
function record(max: Maximum, value: number, at: string) {
  if (!Number.isFinite(value) || value > max.value) {max.value = value; max.at = at;}
}
const maximum = (): Maximum => ({value: 0, at: ''});
function below(max: Maximum, bound: number, description: string) {
  assert.ok(Number.isFinite(max.value) && max.value < bound,
    `${description}: ${max.value} (limit ${bound}); ${max.at}`);
}

for (const rail of [-1, 1]) for (const balanceRoll of [-.6, .6]) for (const grabbing of [false, true]) {
  test(`actual rig 120Hz load/hold/release/recover rail=${rail} balance=${balanceRoll} grab=${grabbing}`, async t => {
    const rig = await fixture();
    try {
      assert.ok(rig.stats.bones > 50, 'requires the imported skeleton');
      const board = new T.Group();
      board.position.set(.3, .18, -.4);
      board.rotation.set(.7, -.3, .2);
      board.add(rig.root);
      const ride = createHumanoidRide(rig), action = createBodyMotion();
      const trim = {lean: 0, compression: .25, rearLoad: .5, grab: 0, yawRate: 0, balanceRoll};
      ride.update(trim);
      const baseline = snapshot(rig), exactBaseline = localValues(rig);
      let previous = baseline, lean = 0, compression = .25, rearLoad = .5;
      const phases = new Set<string>();
      const footError = maximum(), jointStep = maximum(), pointStep = maximum(), flexion = maximum();
      const palmError = maximum(), sideViolation = maximum(), rotationNorm = maximum(), restOffset = maximum();
      const settledPosition = maximum(), settledRotation = maximum();
      const heldJointStep = maximum();
      const railPoint = new T.Vector3(-.45, boardRocker(-.45) + .012,
        rail * boardWidth((-.45 - BOARD.tail) / BOARD.length));
      let invalid = '', heldSamples = 0, previousGrab = 0;
      for (let frame = 0; frame < 120 * 11; frame++) {
        const time = frame * STEP;
        const pressure = ease((time - .4) / .4) * (1 - ease((time - 3.6) / .4));
        // During the latched grab, body lean crosses zero while rail intent and
        // grabRail remain fixed. Smooth physical inputs avoid manufactured pops.
        const crossing = grabbing ? -1 + 2 * ease((time - 2) / 1) : 1;
        lean = damp(lean, rail * .65 * crossing * pressure, .1);
        compression = damp(compression, .25 + .4 * pressure, .16);
        rearLoad = damp(rearLoad, .5 + .2 * pressure, .18);
        const grab = grabbing ? ease((time - .9) / .45) * (1 - ease((time - 3.6) / .5)) : 0;
        stepBodyMotion(action, {rail: rail * .8 * pressure, lean, compression,
          u: .15, heading: 0, yawRate: 0, speed: 8.5}, STEP);
        phases.add(action.phase);
        const result = ride.update({lean, compression, rearLoad, balanceRoll, grab,
          grabRail: grabbing ? rail : undefined, action});
        const at = `t=${time.toFixed(4)} phase=${action.phase} grab=${grab.toFixed(4)} lean=${lean.toFixed(4)}`;
        record(footError, result.maxFootError, `${at} reported`);
        for (const [i, name] of ['foot_l', 'foot_r'].entries()) {
          record(footError, point(rig, name).distanceTo(feet[i]), `${at} ${name}`);
        }
        const current = snapshot(rig);
        for (let i = 0; i < current.length; i++) {
          const pose = current[i], bone = rig.rests.get(pose.name)!.bone;
          const where = `${at} ${pose.name}`;
          if (![...pose.p.toArray(), ...pose.q.toArray(), ...bone.matrixWorld.elements,
            ...bone.rotation.toArray().slice(0, 3)].every(value => typeof value === 'number' && Number.isFinite(value))) invalid ||= where;
          record(rotationNorm, Math.abs(pose.q.length() - 1), where);
          record(jointStep, pose.q.clone().normalize().angleTo(previous[i].q.clone().normalize()), where);
          // Leaf markers are not articulated joints and may be far outside the
          // weighted skin. Measure real body/hand joints rather than leaf tips.
          if (/^(pelvis|Head|hand_[lr]|lowerarm_[lr]|calf_[lr]|foot_[lr])$/.test(pose.name)) {
            record(pointStep, pose.world.distanceTo(previous[i].world), where);
          }
          if (grab === 1 && previousGrab === 1) {
            record(heldJointStep, pose.q.clone().normalize().angleTo(previous[i].q.clone().normalize()), where);
          }
          if (pose.name !== 'pelvis') record(restOffset, pose.p.distanceTo(rig.rests.get(pose.name)!.localP), where);
        }
        for (const side of ['l', 'r']) for (const chain of [['thigh', 'calf', 'foot'], ['upperarm', 'lowerarm', 'hand']]) {
          const a = point(rig, `${chain[0]}_${side}`), b = point(rig, `${chain[1]}_${side}`), c = point(rig, `${chain[2]}_${side}`);
          record(flexion, b.clone().sub(a).angleTo(c.sub(b)), `${at} ${chain[1]}_${side}`);
        }
        if (grabbing && grab === 1) {
          const palm = point(rig, 'hand_r').lerp(point(rig, 'middle_01_r'), .55);
          record(palmError, palm.distanceTo(railPoint), at);
          record(sideViolation, Math.max(0, -rail * palm.z), at);
          heldSamples++;
        }
        previous = current;
        previousGrab = grab;
      }
      for (const [i, pose] of snapshot(rig).entries()) {
        record(settledPosition, pose.world.distanceTo(baseline[i].world), pose.name);
        record(settledRotation, pose.q.clone().normalize().angleTo(baseline[i].q.clone().normalize()), pose.name);
      }
      t.diagnostic(JSON.stringify({footError, jointStep, pointStep, heldJointStep, flexion, palmError, sideViolation, settledPosition, settledRotation}));
      await t.test('all intended phases occur, both feet stay within 8mm', () => {
        assert.deepEqual(phases, new Set(['trim', 'load', 'hold', 'drive', 'recover']));
        below(footError, .008, 'ankle drift (m)');
      });
      await t.test('bone transforms remain finite, normalized, with bounded hinge flexion', () => {
        assert.equal(invalid, '');
        below(rotationNorm, 1e-6, 'quaternion norm error');
        below(restOffset, 1e-9, 'non-pelvis bone displacement');
        // Authored solver limit is 150 degrees; .01 degree allows GLTF scale roundoff.
        below(flexion, T.MathUtils.degToRad(150.01), 'knee/elbow flexion (rad)');
      });
      await t.test('continuous input has no large one-step joint or hand pops', () => {
        // Deliberately generous discontinuity alarms, not anatomical speed claims:
        // 15 degrees or 5cm in a single 8.33ms step should require investigation.
        below(jointStep, T.MathUtils.degToRad(15), 'largest joint step (rad)');
        below(pointStep, .05, 'largest bone point step (m)');
      });
      if (grabbing) await t.test('held palm stays on its latched rail through both lean signs', () => {
        assert.ok(heldSamples > 240, 'more than two seconds of fully held contact');
        below(palmError, .025, 'held palm/rail distance (m)');
        below(heldJointStep, T.MathUtils.degToRad(15), 'held-grab joint step (rad)');
        assert.equal(sideViolation.value, 0, `hand crossed the deck: ${sideViolation.at}`);
      });
      await t.test('action decay settles at trim and zero grab/action restores the exact baseline', () => {
        assert.equal(action.phase, 'trim');
        below(settledPosition, 1e-9, 'settled board-local displacement');
        below(settledRotation, 1e-6, 'settled rotation');
        ride.update({...trim, grabRail: rail, action: {load: 0, drive: 0, follow: 0, look: 0, side: 0}});
        assert.deepEqual(localValues(rig), exactBaseline, 'latched rail must be inert once fully released');
      });
    } finally {rig.dispose();}
  });
}

test('grab wrist interpolation stays continuous even with very small weight increments', async t => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig), max = maximum();
    const input = {lean: .65, compression: .65, rearLoad: .7, balanceRoll: -.6, grabRail: -1,
      action: {load: 1, drive: 0, follow: 0, look: -.72, side: -1}};
    let previous: T.Quaternion | undefined;
    for (let i = 0; i <= 1200; i++) {
      ride.update({...input, grab: i / 1200});
      const q = rig.rests.get('hand_r')!.bone.quaternion.clone().normalize();
      if (previous) record(max, q.angleTo(previous), `grab=${i / 1200}`);
      previous = q;
    }
    t.diagnostic(JSON.stringify({denseGrabWristStep: max}));
    below(max, T.MathUtils.degToRad(15), 'wrist jump for a 1/1200 grab-weight increment');
  } finally {rig.dispose();}
});

test('retained action side selects distinct follow-through after physical lean and gaze have decayed', async () => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig);
    const input = {lean: 0, compression: .25, rearLoad: .5,
      action: {load: 0, drive: .3, follow: .8, look: 0, side: -1}};
    ride.update(input);
    const before = [point(rig, 'hand_l'), point(rig, 'hand_r')];
    ride.update({...input, action: {...input.action, side: 1}});
    const difference = Math.max(point(rig, 'hand_l').distanceTo(before[0]), point(rig, 'hand_r').distanceTo(before[1]));
    assert.ok(difference > .01, `retained maneuver side has no effect on arm follow-through: ${difference}m`);
  } finally {rig.dispose();}
});

// Reproduce the two adjacent public input samples around each observed pop.
// Subdividing their interpolation distinguishes a true orientation discontinuity
// from a continuous movement that was simply fast at the 120 Hz sample rate.
function inputPair(rail: number, balanceRoll: number, grabbing: boolean, lastFrame: number) {
  const action = createBodyMotion(), pair: HumanoidRideInput[] = [];
  let lean = 0, compression = .25, rearLoad = .5;
  for (let frame = 0; frame <= lastFrame; frame++) {
    const time = frame * STEP;
    const pressure = ease((time - .4) / .4) * (1 - ease((time - 3.6) / .4));
    const crossing = grabbing ? -1 + 2 * ease(time - 2) : 1;
    lean = damp(lean, rail * .65 * crossing * pressure, .1);
    compression = damp(compression, .25 + .4 * pressure, .16);
    rearLoad = damp(rearLoad, .5 + .2 * pressure, .18);
    const grab = grabbing ? ease((time - .9) / .45) * (1 - ease((time - 3.6) / .5)) : 0;
    stepBodyMotion(action, {rail: rail * .8 * pressure, lean, compression, u: .15, heading: 0, yawRate: 0, speed: 8.5}, STEP);
    if (frame >= lastFrame - 1) pair.push({lean, compression, rearLoad, grab, balanceRoll,
      grabRail: grabbing ? rail : undefined,
      action: {load: action.load, drive: action.drive, follow: action.follow, look: action.look, side: action.side}});
  }
  return pair;
}

function interpolate(a: HumanoidRideInput, b: HumanoidRideInput, amount: number): HumanoidRideInput {
  const lerp = (x: number, y: number) => x + (y - x) * amount;
  return {...a, lean: lerp(a.lean, b.lean), compression: lerp(a.compression, b.compression),
    rearLoad: lerp(a.rearLoad, b.rearLoad), grab: lerp(a.grab ?? 0, b.grab ?? 0),
    action: {load: lerp(a.action!.load, b.action!.load), drive: lerp(a.action!.drive, b.action!.drive),
      follow: lerp(a.action!.follow, b.action!.follow), look: lerp(a.action!.look, b.action!.look),
      side: lerp(a.action!.side, b.action!.side)}};
}

// Geometric diagnostics only, not expectations copied from the implementation.
// Observe the live forearm and chest to locate an ambiguous palm roll frame.
function wristGeometry(rig: Rig, input: HumanoidRideInput, side: 'l'|'r') {
  const chest = rig.rests.get('spine_03')!.bone.getWorldQuaternion(new T.Quaternion()).normalize()
    .multiply(rig.rests.get('spine_03')!.q.clone().normalize().invert());
  const direction = point(rig, `hand_${side}`).sub(point(rig, `lowerarm_${side}`)).normalize();
  const shoulderAxis = new T.Vector3(1, 0, 0).applyQuaternion(chest);
  const normal = shoulderAxis.clone().cross(direction);
  const rest = rig.rests.get(`hand_${side}`)!;
  const restDirection = rig.rests.get(`middle_01_${side}`)!.p.clone().sub(rest.p);
  const correction = limbFrame(restDirection, new T.Vector3(0, 0, 1)).invert().multiply(rest.q);
  const free = limbFrame(direction, normal).multiply(correction);
  const grabbed = limbFrame(new T.Vector3(0, -.72, (input.grabRail ?? -1) * .69).normalize(),
    new T.Vector3(1, 0, 0)).multiply(correction);
  const armAxis = point(rig, `hand_${side}`).sub(point(rig, `upperarm_${side}`)).normalize();
  const elbowPole = new T.Vector3(.32, -1, -.12).applyQuaternion(chest).normalize();
  return {palmNormalLength: normal.length(), legacyShortestArcDot: free.dot(grabbed),
    legacyElbowPoleCross: elbowPole.cross(armAxis).length()};
}

for (const scenario of [
  {name: 'negative rail rear-hand grab entry', bone: 'hand_r', rail: -1, balance: .6, grabbing: true, frame: 127},
  {name: 'negative rail rear-hand grab release', bone: 'hand_r', rail: -1, balance: -.6, grabbing: true, frame: 479},
  {name: 'positive rail unloaded wrist', bone: 'hand_l', rail: 1, balance: -.6, grabbing: false, frame: 453},
  {name: 'negative rail release rear upper arm, negative balance', bone: 'upperarm_r', rail: -1, balance: -.6, grabbing: true, frame: 464},
  {name: 'negative rail release rear upper arm, positive balance', bone: 'upperarm_r', rail: -1, balance: .6, grabbing: true, frame: 463},
]) test(`subframe continuity: ${scenario.name}`, async t => {
  const rig = await fixture();
  try {
    const ride = createHumanoidRide(rig);
    const [a, b] = inputPair(scenario.rail, scenario.balance, scenario.grabbing, scenario.frame);
    const results: {subdivisions: number; maxDegrees: number; amount: number; before: unknown; after: unknown}[] = [];
    for (const subdivisions of [1, 16, 256]) {
      ride.update(a);
      let previous = rig.rests.get(scenario.bone)!.bone.quaternion.clone().normalize();
      let geometry = wristGeometry(rig, a, scenario.grabbing?'r':'l'), max = 0, at = 0, before: unknown, after: unknown;
      for (let step = 1; step <= subdivisions; step++) {
        const input = interpolate(a, b, step / subdivisions);
        ride.update(input);
        const current = rig.rests.get(scenario.bone)!.bone.quaternion.clone().normalize();
        const angle = current.angleTo(previous), currentGeometry = wristGeometry(rig, input, scenario.grabbing?'r':'l');
        if (angle > max) {max = angle; at = step / subdivisions; before = geometry; after = currentGeometry;}
        previous = current;
        geometry = currentGeometry;
      }
      results.push({subdivisions, maxDegrees: T.MathUtils.radToDeg(max), amount: at, before, after});
    }
    t.diagnostic(JSON.stringify({scenario: scenario.name, a, b, results}));
    assert.ok(results.at(-1)!.maxDegrees < 1, `subdividing a frame 256 times retains a ${results.at(-1)!.maxDegrees} degree ${scenario.bone} jump`);
  } finally {rig.dispose();}
});
