import * as THREE from 'three';
import {peelPosition, waveLifecycle, sampleTravellingWave, type WaveSettings} from './wave';
import {WAVE_POOL_DEEP, WAVE_POOL_HALF_WIDTH, wavePoolDepth} from './wave-pool-floor';
import {createWavePoolGround, fieldAt, fieldCell, FIELD_SIZE, ORCHARD_SPACING, PLATE_METRES_PER_PIXEL, PLATE_PIXELS, PLATE_POOL_CENTRE, platePoint} from './wave-pool-ground';
import {PLATE_PALMS, PLATE_TREES} from './wave-pool-plate-trees';
import {createWavePoolPlants, type PoolPalm} from './wave-pool-plants';
import {createRanchBuildings} from './wave-pool-buildings';
import {addHaze, type HazeUniforms} from './real-coast';
import {coastLightUniforms} from './coast-light';
import type {ImpostorPlant} from './coast-impostors';
import {WAVE_POOL_LEAD} from './wave-pool-sections';

/**
 * The wave pool, built to match its satellite plate on the map (a California surf ranch among farmland):
 * pool-local metres, X along the pool (the direction the wave runs), Z across it.
 */
export const WAVE_POOL_DIMENSIONS = Object.freeze({
  // The plate's pool, 1066 x 207 px at .7 m a pixel.
  length: 746,
  width: WAVE_POOL_HALF_WIDTH * 2,
  corner: 9,
  deckHeight: 1.1,
});
/** Seconds before the peel starts (the lab's entryTime) at which the wave comes off the top end wall: the
 * surfer paddles out at entryTime - 11 s, a little ahead of it, so the wave forms at the wall behind them. (In
 * wave-pool-sections.ts, which places the pool's sections down the pool by it.) */
export {WAVE_POOL_LEAD};
/** The ride is over this many metres short of the far end wall (the wave runs into it), or of a side wall
 * (the face ends there: a surfer racing the shoulder runs out of wave). */
export const WAVE_POOL_END_MARGIN = 24, WAVE_POOL_SIDE_MARGIN = 5;

export interface WavePoolStage {
  readonly root: THREE.Group;
  readonly bounds: Readonly<{minX: number; maxX: number; minZ: number; maxZ: number}>;
  /** Each frame: lays the pool on the wave's track; with the camera and renderer, the plants' detail. */
  update(settings: WaveSettings, handedness?: number, camera?: THREE.Camera, renderer?: THREE.WebGLRenderer, time?: number): void;
  /** The haze colour the farmland fades into at the horizon. */
  setHaze(color: THREE.Color): void;
  /** Whether a surfer at this world point has run out of wave: at the far end, or at a side wall. */
  rideOver(world: THREE.Vector3): boolean;
  dispose(): void;
}

type StageItem = {position: THREE.Vector3; scale: THREE.Vector3; rotation?: THREE.Euler; color?: THREE.Color};
const vector = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** Plate pixel on the 1000 px working copy of the plate (as measured) to the plate frame. */
const at1000 = (x: number, y: number) => platePoint(x * PLATE_PIXELS / 1000, y * PLATE_PIXELS / 1000);

/**
 * The surf ranch: the pool (white concrete walls, its floor shaped so the bottom makes the wave peel), the
 * wave machine's rail building along its deep side, two grandstands under white sails behind it, the
 * clubhouse, cabanas and outbuildings among the palm lawns on the other side, the plate's palms and trees
 * stood up in 3D, all on the plate draped at true scale, and orchards and fields out to the hazy horizon.
 * The surface, surfer and wave stay the wave laboratory's; this module owns the place.
 */
export function createWavePoolStage(scene: THREE.Scene): WavePoolStage {
  const {length, width, corner, deckHeight} = WAVE_POOL_DIMENSIONS;
  const halfLength = length / 2, halfWidth = width / 2;
  const plateHalf = PLATE_PIXELS * PLATE_METRES_PER_PIXEL / 2;
  const bounds = Object.freeze({minX: -halfLength, maxX: halfLength, minZ: -halfWidth, maxZ: halfWidth});

  const root = new THREE.Group();
  root.name = 'Wave Pool surf ranch';
  root.userData.venue = 'wave-pool';
  root.userData.coordinateSystem = 'pool-local: X along the pool (the wave runs +X from the top end), Z across it';
  root.userData.dimensions = WAVE_POOL_DIMENSIONS;
  root.userData.bounds = bounds;
  root.userData.setting = 'California surf ranch among farmland (the map plate)';
  scene.add(root);
  // Everything laid out from the plate lives in `dressing`, turned end for end when needed so the rail is
  // always on the deep side (update: the pool's handedness); turned, not mirrored, so it stays the plate.
  const dressing = new THREE.Group(); dressing.name = 'Surf ranch dressing (plate frame)'; root.add(dressing);

  // Aerial haze and the coast's light, shared by everything here (real-coast.ts addHaze: a summer valley haze).
  const haze: HazeUniforms = {hazeColor: {value: new THREE.Color(.74, .79, .83)}, hazeDensity: {value: 1 / 6500}, coastLight: coastLightUniforms()};
  const geometrySet = new Set<THREE.BufferGeometry>();
  const materialSet = new Set<THREE.Material>();
  const geometry = <T extends THREE.BufferGeometry>(value: T) => { geometrySet.add(value); return value; };
  const material = (color: THREE.ColorRepresentation, options: THREE.MeshStandardMaterialParameters = {}) => {
    const value = new THREE.MeshStandardMaterial({color, roughness: .85, ...options}); materialSet.add(value); addHaze(value, haze, 'ranch'); return value;
  };
  const concrete = material(0xd9d4ca, {roughness: .9});
  const coping = material(0xf1ede4, {roughness: .7});
  const poolWall = material(0xbcc3c0, {roughness: .88});
  const timber = material(0x8a6a4d, {roughness: .85});
  const umbrella = material(0xf4f1e8, {roughness: .7, side: THREE.DoubleSide});

  function mesh<T extends THREE.BufferGeometry>(value: T, surface: THREE.Material, parent: THREE.Object3D, name: string, shadows = true) {
    const result = new THREE.Mesh(value, surface); result.name = name; result.castShadow = shadows; result.receiveShadow = true; parent.add(result); return result;
  }
  function instances(name: string, value: THREE.BufferGeometry, surface: THREE.Material, items: readonly StageItem[], parent: THREE.Object3D, shadows = true) {
    if (!items.length) return undefined;
    const result = new THREE.InstancedMesh(value, surface, items.length); result.name = name; result.castShadow = shadows; result.receiveShadow = true;
    const dummy = new THREE.Object3D();
    items.forEach((item, i) => { dummy.position.copy(item.position); dummy.scale.copy(item.scale); dummy.rotation.copy(item.rotation ?? new THREE.Euler()); dummy.updateMatrix(); result.setMatrixAt(i, dummy.matrix); if (item.color) result.setColorAt(i, item.color); });
    result.instanceMatrix.needsUpdate = true; if (result.instanceColor) result.instanceColor.needsUpdate = true;
    result.computeBoundingBox(); result.computeBoundingSphere(); parent.add(result); return result;
  }

  // --- The ground: the plate at true scale, farmland beyond (wave-pool-ground.ts). ---
  const ground = createWavePoolGround({length, width, corner, deckHeight, radius: 16000}, haze);
  dressing.add(ground.mesh);

  // --- The pool: its floor (shaped, wave-pool-floor.ts), walls and coping. ---
  const floorGeometry = geometry(new THREE.PlaneGeometry(length, width, 160, 72)); floorGeometry.rotateX(-Math.PI / 2);
  const floorVertices = floorGeometry.attributes.position;
  const shapeFloor = (hand: number) => {
    for (let i = 0; i < floorVertices.count; i++) { const x = floorVertices.getX(i), z = floorVertices.getZ(i); floorVertices.setY(i, -wavePoolDepth(z, hand) + .025 * Math.sin(z * 3.7 + Math.sin(x * .26) * 1.8)); }
    floorVertices.needsUpdate = true; floorGeometry.computeVertexNormals(); floorGeometry.computeBoundingSphere();
  };
  shapeFloor(-1);
  mesh(floorGeometry, concrete, root, 'Pool floor', false);
  mesh(geometry(new THREE.BoxGeometry(length + 4, 1.4, width + 4)), poolWall, root, 'Pool basin structural shell', false).position.set(0, -WAVE_POOL_DEEP - .9, 0);
  // Walls: the pool's rounded rectangle, straight down from the deck to below the deep end, and its coping.
  const outline = new THREE.Shape(), hl = halfLength, hw = halfWidth, r = corner;
  outline.moveTo(-hl + r, -hw); outline.lineTo(hl - r, -hw); outline.quadraticCurveTo(hl, -hw, hl, -hw + r); outline.lineTo(hl, hw - r);
  outline.quadraticCurveTo(hl, hw, hl - r, hw); outline.lineTo(-hl + r, hw); outline.quadraticCurveTo(-hl, hw, -hl, hw - r); outline.lineTo(-hl, -hw + r); outline.quadraticCurveTo(-hl, -hw, -hl + r, -hw);
  const rim = outline.getSpacedPoints(400).map(p => vector(p.x, 0, p.y));
  const wallPositions: number[] = [], wallIndices: number[] = [], wallBottom = -WAVE_POOL_DEEP - .3;
  rim.forEach((p, i) => { wallPositions.push(p.x, deckHeight, p.z, p.x, wallBottom, p.z); if (i) { const a = (i - 1) * 2; wallIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const wallGeometry = geometry(new THREE.BufferGeometry()); wallGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wallPositions, 3)); wallGeometry.setIndex(wallIndices); wallGeometry.computeVertexNormals();
  const wallMaterial = material(0xc4cac6, {roughness: .9, side: THREE.DoubleSide});
  mesh(wallGeometry, wallMaterial, root, 'Pool walls', false);
  const copingCurve = new THREE.CatmullRomCurve3(rim.map(p => p.clone().setY(deckHeight)), true);
  mesh(geometry(new THREE.TubeGeometry(copingCurve, 600, .32, 6, true)), coping, root, 'Pool coping', false);

  // --- The buildings: the wave machine's rail building, grandstands, clubhouse and outbuildings (wave-pool-buildings.ts). ---
  const buildings = createRanchBuildings(dressing, haze, at1000, {deckHeight, halfWidth});

  // Cabana umbrellas on the lawn terrace by the clubhouse.
  const umbrellaItems: StageItem[] = [], umbrellaPoles: StageItem[] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const [x, z] = at1000(420 + i * 11, 620 + j * 12);
    umbrellaItems.push({position: vector(x, deckHeight + 2.7, z), scale: vector(2.6, .9, 2.6)}); umbrellaPoles.push({position: vector(x, deckHeight + 1.35, z), scale: vector(.08, 2.7, .08)});
  }
  instances('Cabana umbrellas', geometry(new THREE.ConeGeometry(1, 1, 10, 1, true)), umbrella, umbrellaItems, dressing);
  instances('Cabana umbrella poles', geometry(new THREE.CylinderGeometry(1, 1, 1, 5)), timber, umbrellaPoles, dressing, false);

  // --- The plate's palms and trees, grown (wave-pool-plants.ts) and stood where the plate shows them, and the
  // ground's orchards beyond the plate. ---
  const palms: PoolPalm[] = [];
  for (let i = 0; i < PLATE_PALMS.length; i += 3) {
    const [x, z] = platePoint(PLATE_PALMS[i], PLATE_PALMS[i + 1]);
    palms.push({x, y: deckHeight, z, h: 8.5 + hash(i) * 4.5 + PLATE_PALMS[i + 2] * .15, rot: hash(i + 2) * 6.28, tint: hash(i + 4)});
  }
  root.userData.palmCount = palms.length;
  const trees: ImpostorPlant[] = [];
  for (let i = 0; i < PLATE_TREES.length; i += 3) {
    const [x, z] = platePoint(PLATE_TREES[i], PLATE_TREES[i + 1]), radius = Math.max(1.6, PLATE_TREES[i + 2] * PLATE_METRES_PER_PIXEL * 1.3);
    trees.push({x, y: deckHeight, z, h: THREE.MathUtils.clamp(radius / .55, 3.4, 10), rot: hash(i + 8) * 6.28, tint: hash(i + 5)});
  }
  root.userData.plateTreeCount = trees.length;
  let orchardTrees = 0;
  const reach = 1150, [ci0, cj0] = fieldCell(-reach, -reach), [ci1, cj1] = fieldCell(reach, reach);
  for (let ci = ci0; ci <= ci1; ci++) for (let cj = cj0; cj <= cj1; cj++) {
    if (fieldAt(ci, cj).kind !== 'orchard') continue;
    const fx0 = ci * FIELD_SIZE[0], fz0 = cj * FIELD_SIZE[1];
    // The ground's orchard grid (shared spacing): a tree on each planted spot outside the plate and within reach.
    for (let gx = Math.ceil((fx0 + 6) / ORCHARD_SPACING - .5) * ORCHARD_SPACING + ORCHARD_SPACING / 2; gx < fx0 + FIELD_SIZE[0] - 6; gx += ORCHARD_SPACING)
      for (let gz = Math.ceil((fz0 + 6) / ORCHARD_SPACING - .5) * ORCHARD_SPACING + ORCHARD_SPACING / 2; gz < fz0 + FIELD_SIZE[1] - 6; gz += ORCHARD_SPACING) {
        if (Math.max(Math.abs(gx), Math.abs(gz)) < plateHalf - 10 || Math.hypot(gx, gz) > reach) continue;
        const n = hash(gx * .13 + gz * .71);
        trees.push({x: gx, y: deckHeight, z: gz, h: 4.2 + n * 1.4, rot: n * 6.28, tint: hash(gz * .31 - gx * .17)}); orchardTrees++;
      }
  }
  root.userData.orchardTreeCount = orchardTrees;
  const plants = createWavePoolPlants(scene, dressing, haze, palms, trees);

  // --- Where the wave runs: the pool laid along the pocket's track, its top end just behind the takeoff. ---
  let lastKey = '', lastHand = 0;
  const local = new THREE.Vector3();
  const update = (settings: WaveSettings, handedness = -1, camera?: THREE.Camera, renderer?: THREE.WebGLRenderer, time?: number) => {
    if (disposed) return;
    const hand = handedness < 0 ? -1 : 1;
    const key = `${settings.speed}/${settings.waveSpeed}/${hand}`;
    if (key !== lastKey) {
      // The peel starts at entryTime (the lab's lineup), the surfer paddling out 11 s before, a little ahead
      // of the incoming wave. The pocket runs along the pool's X: lay the pool on that track, then slide it so
      // the top end wall is where the wave is LEAD seconds before the peel starts.
      const entryTime = Math.min(45, 40 / (settings.waveSpeed / 3.6) + 29 / settings.speed);
      const pocket = peelPosition(waveLifecycle(entryTime, settings).peelTime, settings);
      const centre = sampleTravellingWave(pocket + 12, .2, entryTime, settings);
      root.position.set(hand * centre[0], 0, centre[2]);
      root.rotation.y = -Math.atan2(settings.waveSpeed / 3.6, hand * settings.speed);
      root.updateMatrixWorld(true);
      const p = sampleTravellingWave(pocket, .2, entryTime - WAVE_POOL_LEAD, settings);
      root.worldToLocal(local.set(hand * p[0], 0, p[2]));
      const slide = local.x - (-halfLength + 4);
      root.position.add(new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion).multiplyScalar(slide));
      root.updateMatrixWorld(true);
      if (hand !== lastHand) { shapeFloor(hand); dressing.rotation.y = hand < 0 ? Math.PI : 0; }
      lastKey = key; lastHand = hand;
    }
    root.userData.waveHeight = settings.height; root.userData.waveSpeed = settings.waveSpeed;
    if (camera) plants.frame(camera, renderer);
    if (time !== undefined) {
      // The wave machine runs the rail a little ahead of the pocket (the dressing may be turned end for end).
      const p = sampleTravellingWave(peelPosition(waveLifecycle(time, settings).peelTime, settings), .2, time, settings);
      root.worldToLocal(local.set(lastHand * p[0], 0, p[2]));
      buildings.setMachine((local.x + 14) * (lastHand < 0 ? -1 : 1));
    }
  };

  let disposed = false;
  const farEnd = new THREE.Vector3();
  return {
    root, bounds, update,
    setHaze(color) { haze.hazeColor.value.copy(color); },
    rideOver(world) { root.worldToLocal(farEnd.copy(world)); return farEnd.x > halfLength - WAVE_POOL_END_MARGIN || farEnd.x < -halfLength + 2 || Math.abs(farEnd.z) > halfWidth - WAVE_POOL_SIDE_MARGIN; },
    dispose() {
      if (disposed) return; disposed = true;
      buildings.dispose(); plants.dispose(); ground.dispose(); geometrySet.forEach(g => g.dispose()); materialSet.forEach(m => m.dispose());
      root.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
      root.removeFromParent(); root.clear();
    },
  };
}
