import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWavePoolStage, WAVE_POOL_DIMENSIONS, WAVE_POOL_LEAD} from './wave-pool-stage';
import {defaults, ridingDefaults, peelPosition, waveLifecycle, sampleTravellingWave} from './wave';
import {PLATE_METRES_PER_PIXEL} from './wave-pool-ground';

test('the pool is the map plate\'s, at its true scale, with the ranch laid out around it', () => {
  const scene = new THREE.Scene();
  const stage = createWavePoolStage(scene);
  assert.equal(stage.root.parent, scene);
  assert.equal(stage.root.userData.venue, 'wave-pool');
  // The plate's pool is 1066 x 207 px.
  assert.ok(Math.abs(WAVE_POOL_DIMENSIONS.length - 1066 * PLATE_METRES_PER_PIXEL) < 1.5 && Math.abs(WAVE_POOL_DIMENSIONS.width - 207 * PLATE_METRES_PER_PIXEL) < 1.5);
  const floor = stage.root.getObjectByName('Pool floor') as THREE.Mesh, shell = stage.root.getObjectByName('Pool basin structural shell') as THREE.Mesh;
  const positions = floor.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) assert.ok(positions.getY(i) < -.7 && positions.getY(i) > shell.position.y + .6, 'the floor lies under the water, above the shell');
  for (const name of ['Pool walls', 'Pool coping', 'Wave machine service building', 'Wave machine carriage', 'Grandstand seats', 'Grandstand shade sail', 'Surf ranch modern buildings', 'Surf ranch barn buildings', 'Water tank', 'Wave pool ground: satellite plate and farmland']) assert.ok(stage.root.getObjectByName(name), name);
  assert.ok(stage.root.userData.palmCount > 300 && stage.root.userData.plateTreeCount > 800, 'the plate\'s palms and trees');
  assert.ok(stage.root.userData.orchardTreeCount > 1000, 'orchards beyond the plate');
  stage.update({...defaults, height: 5.4, waveSpeed: 27});
  assert.equal(stage.root.userData.waveHeight, 5.4);
  stage.dispose();
  assert.equal(stage.root.parent, null);
  assert.equal(stage.root.children.length, 0);
});

test('stage dressing does not mutate the shared procedural wave evaluator', () => {
  const settings = {...defaults};
  const before = sampleTravellingWave(12, .37, 1.2, settings);
  const stage = createWavePoolStage(new THREE.Scene());
  stage.update(settings);
  assert.deepEqual(sampleTravellingWave(12, .37, 1.2, settings), before);
  stage.dispose();
});

// The ride starts at the top end: the wave comes off the top end wall just before the surfer paddles out,
// and the pocket then runs the length of the pool, inside its walls, until the ride is over at the far end.
for (const settings of [defaults, ridingDefaults, {...ridingDefaults, speed: 9, waveSpeed: 36, height: 6}])
for (const hand of [-1, 1]) test(`the wave starts at the top end and runs the pool to the far end (hand ${hand}, peel ${settings.speed}, travel ${settings.waveSpeed})`, () => {
  const stage = createWavePoolStage(new THREE.Scene());
  stage.update(settings, hand); stage.root.updateMatrixWorld(true);
  const entry = Math.min(45, 40 / (settings.waveSpeed / 3.6) + 29 / settings.speed), half = WAVE_POOL_DIMENSIONS.length / 2, halfWidth = WAVE_POOL_DIMENSIONS.width / 2;
  const local = (x: number, u: number, time: number) => { const p = new THREE.Vector3(...sampleTravellingWave(x, u, time, settings)); p.x *= hand; return stage.root.worldToLocal(p); };
  const pocketAt = (time: number) => local(peelPosition(waveLifecycle(time, settings).peelTime, settings), .2, time);
  assert.ok(Math.abs(local(peelPosition(0, settings), .2, entry - WAVE_POOL_LEAD).x + half - 4) < 1, 'the wave comes off the top end wall');
  assert.ok(pocketAt(entry).x < -half + 120, 'the peel starts near the top end');
  let ended = false;
  for (let time = entry; time < entry + 400 && !ended; time += .5) {
    const pocket = pocketAt(time);
    ended = stage.rideOver(stage.root.localToWorld(pocket.clone()));
    if (ended) { assert.ok(pocket.x > half - 30, `the ride is over at the far end, not before (${pocket.x.toFixed(1)}, ${pocket.z.toFixed(1)})`); break; }
    assert.ok(Math.abs(pocket.z) < halfWidth - 20, `the pocket stays well inside the walls (${pocket.z.toFixed(1)})`);
  }
  assert.ok(ended, 'the ride ends');
  stage.dispose();
});
