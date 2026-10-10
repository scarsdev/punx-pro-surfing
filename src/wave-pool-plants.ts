import * as THREE from 'three';
import {growPlant, grownPlantMaterial, grownSeed, plantTint, type GrownModel} from './kelingking-plants';
import {createImpostors, type ImpostorPlant} from './coast-impostors';
import {addHaze, type HazeUniforms} from './real-coast';
import {findSun} from './coast-light';

/**
 * The surf ranch's palms and trees, grown as the realistic coasts' are (Kelingking growers,
 * kelingking-plants.ts): palms leaflet by leaflet, broadleaf trees leaf by leaf on the painted atlas, lit by
 * the coast's light and fading into the same haze. Palms near the camera are their 3D models and the rest
 * their baked impostors (coast-impostors.ts: the same plant from 64 baked views); trees and orchards are
 * impostors throughout (they are all well off the pool). Positions are in `parent`'s space.
 */
export interface PoolPalm {x: number; y: number; z: number; h: number; rot: number; tint: number}
const PALM_VARIANTS = 3, TREE_VARIANTS = 2;
/** Palms within this many metres of the camera are 3D (about ten palm heights, as the coasts'), up to MAX_NEAR. */
const PALM_REACH = 95, MAX_NEAR = 48;

export function createWavePoolPlants(scene: THREE.Scene, parent: THREE.Object3D, haze: HazeUniforms, palms: readonly PoolPalm[], trees: readonly ImpostorPlant[]) {
  const group = new THREE.Group(); group.name = 'Surf ranch plants (grown)'; parent.add(group);
  const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [];
  // (Grown plants need a canvas for their leaf atlas: the browser only.)
  if (typeof document === 'undefined') return {group, frame() {}, dispose() { group.removeFromParent(); }};
  const impostors = createImpostors(haze);
  // Trees and orchards: cards, in two variants of the grown broadleaf tree.
  for (let v = 0; v < TREE_VARIANTS; v++) {
    const list = trees.filter((_, i) => i % TREE_VARIANTS === v);
    if (list.length) group.add(impostors.mesh(impostors.kind('tree', v), list, `Ranch trees (impostor ${v})`));
  }
  // Palms: 3D near the camera, cards beyond.
  const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), col = new THREE.Color();
  const sets = Array.from({length: PALM_VARIANTS}, (_, v) => {
    const list = palms.filter((_, i) => i % PALM_VARIANTS === v);
    const model: GrownModel = growPlant('palm', grownSeed('palm', v), 1); geometries.push(model.geometry);
    const material = grownPlantMaterial(model.foliage); addHaze(material, haze, 'ranch-palm'); materials.push(material);
    const near = new THREE.InstancedMesh(model.geometry, material, Math.max(1, list.length)); near.name = `Ranch palms (grown ${v})`;
    near.count = 0; near.frustumCulled = false; near.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    near.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, list.length) * 3), 3).setUsage(THREE.DynamicDrawUsage);
    group.add(near);
    const cards = list.map(p => ({x: p.x, y: p.y, z: p.z, h: p.h, rot: p.rot, tint: p.tint, w: 1}));
    const bounds = new THREE.Box3().setFromPoints(list.map(p => new THREE.Vector3(p.x, p.y + p.h / 2, p.z))).getBoundingSphere(new THREE.Sphere()); bounds.radius += 16;
    const far = impostors.dynamic(impostors.kind('palm', v, 160), Math.max(1, list.length), `Ranch palms (impostor ${v})`, bounds);
    group.add(far.mesh);
    return {list, cards, near, far, inside: new Uint8Array(list.length), fresh: true};
  });
  const camera = new THREE.Vector3(), inverse = new THREE.Matrix4();
  let lights: ReturnType<typeof findSun> | undefined, lightsAge = 0;
  const sunWorld = new THREE.Vector3(), target = new THREE.Vector3();
  return {
    group,
    /** Each frame: bake waiting impostors, follow the sun, and move palms between 3D and cards by distance. */
    frame(view: THREE.Camera, renderer?: THREE.WebGLRenderer) {
      if (renderer && impostors.pending) impostors.bakePending(renderer);
      const light = haze.coastLight;
      if (light) {
        if (!lights?.light || ++lightsAge > 240) { lights = findSun(scene); lightsAge = 0; }
        const l = lights.light as (THREE.Light & {target?: THREE.Object3D}) | undefined;
        if (l) { l.updateMatrixWorld(); sunWorld.setFromMatrixPosition(l.matrixWorld); if (l.target) { l.target.updateMatrixWorld(); sunWorld.sub(target.setFromMatrixPosition(l.target.matrixWorld)); } light.coastSunDir.value.copy(sunWorld.normalize()); }
        const hemi = lights.hemi; if (hemi) light.coastSkyIrr.value.copy(hemi.color).multiplyScalar(hemi.intensity);
      }
      parent.updateMatrixWorld(); inverse.copy(parent.matrixWorld).invert();
      view.getWorldPosition(camera).applyMatrix4(inverse);
      for (const set of sets) {
        // The nearest within reach (coming in a little closer than going out), at most MAX_NEAR of each variant.
        const d2 = set.list.map(p => (p.x - camera.x) ** 2 + (p.z - camera.z) ** 2);
        const order = d2.map((_, i) => i).filter(i => d2[i] < (set.inside[i] ? PALM_REACH : PALM_REACH * .85) ** 2).sort((a, b) => d2[a] - d2[b]).slice(0, MAX_NEAR / PALM_VARIANTS | 0);
        const next = new Uint8Array(set.list.length); for (const i of order) next[i] = 1;
        if (!set.fresh && next.every((v, i) => v === set.inside[i])) continue;
        set.inside = next; set.fresh = false;
        let n = 0; const far: ImpostorPlant[] = [];
        set.list.forEach((p, i) => {
          if (!next[i]) { far.push(set.cards[i]); return; }
          q.setFromAxisAngle(Y, p.rot); m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.h, p.h, p.h)); set.near.setMatrixAt(n, m);
          plantTint(p.tint * 2 - 1, col); col.setRGB(col.r * .82, col.g * .88, col.b * .74); set.near.setColorAt(n, col); n++;
        });
        set.near.count = n; set.near.instanceMatrix.needsUpdate = true; if (set.near.instanceColor) set.near.instanceColor.needsUpdate = true;
        set.far.set(far);
      }
    },
    dispose() { impostors.dispose(); geometries.forEach(g => g.dispose()); materials.forEach(x => x.dispose()); group.removeFromParent(); },
  };
}
