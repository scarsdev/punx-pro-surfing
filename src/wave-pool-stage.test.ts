import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWavePoolStage, WAVE_POOL_DIMENSIONS} from './wave-pool-stage';
import {defaults, ridingDefaults, peelPosition, waveLifecycle, sampleTravellingWave} from './wave';

test('wave pool stage encloses the laboratory crest and exposes authored arena inventory', () => {
  const scene = new THREE.Scene();
  const stage = createWavePoolStage(scene);

  assert.equal(stage.root.parent, scene);
  assert.equal(stage.root.userData.venue, 'wave-pool');
  const bottom=stage.root.getObjectByName('White sand pool bottom') as THREE.Mesh;
  assert.ok(bottom);
  const floorPositions=bottom.geometry.attributes.position;
  // The floor shoals across the pool (wave-pool-floor.ts): always under the riding surface, above the shell.
  const shell=stage.root.getObjectByName('Pool basin structural shell') as THREE.Mesh;
  for(let i=0;i<floorPositions.count;i++)assert.ok(floorPositions.getY(i)<-.7 && floorPositions.getY(i)>shell.position.y+.9, 'sand covers the basin without entering the riding surface');
  assert.equal(stage.root.userData.gantryCount, 3);
  assert.equal(stage.root.userData.spectatorRows, WAVE_POOL_DIMENSIONS.standRows * 2);
  assert.equal(stage.root.userData.palmCount, Math.floor(WAVE_POOL_DIMENSIONS.length / 48) * 2);
  assert.ok(stage.bounds.minX <= -600, 'west boundary should cover the crest sample range');
  assert.ok(stage.bounds.maxX >= 604, 'east boundary should cover the crest sample range');
  assert.ok(stage.root.getObjectByName('North operations control block'));
  assert.ok(stage.root.getObjectByName('Longitudinal lighting utility rail'));
  assert.ok(stage.root.getObjectByName('Tiered spectator seat planks'));
  assert.ok(stage.root.children.some(child => child instanceof THREE.InstancedMesh), 'repeated dressing should be instanced');

  stage.update({...defaults, height: 5.4, waveSpeed: 27});
  assert.equal(stage.root.userData.waveHeight, 5.4);
  assert.equal(stage.root.userData.waveSpeed, 27);

  stage.dispose();
  assert.equal(stage.root.parent, null);
  assert.equal(stage.root.children.length, 0);
});

test('stage dressing does not mutate the shared procedural wave evaluator', () => {
  const settings = {...defaults};
  const before = sampleTravellingWave(12, .37, 1.2, settings);
  const scene = new THREE.Scene();
  const stage = createWavePoolStage(scene);
  stage.update(settings);
  const after = sampleTravellingWave(12, .37, 1.2, settings);
  assert.deepEqual(after, before);
  stage.dispose();
});


// Reproduce the reported grandstand crossing using the same moving face the
// board samples, including turns across the face and either wave direction.
for (const settings of [ridingDefaults, {...ridingDefaults, speed: 14, waveSpeed: 45, height: 6, throw: 4}])
for (const hand of [-1, 1]) test(`pool keeps a full three-minute ride in clear water (hand ${hand}, peel ${settings.speed}, travel ${settings.waveSpeed})`, () => {
  const stage = createWavePoolStage(new THREE.Scene());
  stage.update(settings, hand);
  stage.root.updateMatrixWorld(true);
  const start = 40 / (settings.waveSpeed / 3.6) + 29 / settings.speed;
  let minimumClearance = Infinity;
  for (let elapsed = -5; elapsed <= 180; elapsed += .5) {
    const time = start + elapsed;
    const pocket = peelPosition(waveLifecycle(time, settings).peelTime, settings);
    for (const offset of [-15, 6, 30, 60]) for (const u of [.1, .18, .23, .30]) {
      const point = new THREE.Vector3(...sampleTravellingWave(pocket + offset, u, time, settings));
      point.x *= hand;
      stage.root.worldToLocal(point);
      const clearance = Math.min(WAVE_POOL_DIMENSIONS.width / 2 - Math.abs(point.z), WAVE_POOL_DIMENSIONS.length / 2 - Math.abs(point.x));
      minimumClearance = Math.min(minimumClearance, clearance);
      assert.ok(clearance > 4, `board reaches scenery at ${elapsed}s: local (${point.x.toFixed(1)}, ${point.z.toFixed(1)}), clearance ${clearance.toFixed(1)}m`);
    }
  }
  assert.ok(minimumClearance > 4, 'retain board and spray clearance around the ride');
  stage.dispose();
});
