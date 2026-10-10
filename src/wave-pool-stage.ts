import * as THREE from 'three';
import {palmGeometry} from './coastal-palms';
import {peelPosition, waveLifecycle, sampleTravellingWave, type WaveSettings} from './wave';
import {WAVE_POOL_DEEP, wavePoolDepth} from './wave-pool-floor';

/** Pool-local dimensions for the procedural competition pool. */
export const WAVE_POOL_DIMENSIONS = Object.freeze({
  // Arcade runway: three minutes at the lab's maximum travel + peel speeds,
  // with approach/run-out space. Keep props at their original human scale.
  length: 4000,
  width: 112,
  bankDepth: 21,
  deckWidth: 9,
  standRows: 5,
  standRowDepth: 4.2,
  gantryHeight: 12.4,
});

export interface WavePoolStage {
  readonly root: THREE.Group;
  readonly bounds: Readonly<{minX: number; maxX: number; minZ: number; maxZ: number}>;
  update(settings: WaveSettings, handedness?: number): void;
  dispose(): void;
}

type StageItem = {position: THREE.Vector3; scale: THREE.Vector3; rotation?: THREE.Euler; color?: THREE.Color};
type FlagMotion = {flag: THREE.Object3D; phase: number; baseRotation: number};
type BobMotion = {object: THREE.Object3D; baseY: number; phase: number; amount: number};
const vector = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const paint = (hex: number) => new THREE.Color(hex);

function roundedShape(width: number, depth: number, radius: number) {
  const shape = new THREE.Shape();
  const hw = width / 2, hd = depth / 2, r = Math.min(radius, hw - .02, hd - .02);
  shape.moveTo(-hw + r, -hd); shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r); shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd); shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r); shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return shape;
}

/** A beveled rounded footprint extruded upward from y=0. */
function roundedPrism(width: number, depth: number, height: number, radius: number) {
  const value = new THREE.ExtrudeGeometry(roundedShape(width, depth, radius), {
    depth: height, bevelEnabled: true, bevelThickness: Math.min(.14, height * .32),
    bevelSize: Math.min(.18, radius * .3), bevelSegments: 2, curveSegments: 8, steps: 1,
  });
  value.rotateX(-Math.PI / 2);
  return value;
}

const GLYPHS: Record<string, readonly string[]> = {
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
};

function wordmarkGeometry(text: string, cell: number, geometrySet: Set<THREE.BufferGeometry>) {
  const pixels: THREE.Vector3[] = [];
  const cursorStep = cell * 5 + cell * .72;
  const totalWidth = text.length ? (text.length - 1) * cursorStep + cell * 5 : 0;
  const startX = -totalWidth / 2 + cell * 2.5;
  for (let letter = 0; letter < text.length; letter++) {
    const rows = GLYPHS[text[letter]];
    if (!rows) continue;
    const offsetX = startX + letter * cursorStep;
    for (let row = 0; row < rows.length; row++) {
      for (let column = 0; column < rows[row].length; column++) {
        if (rows[row][column] === '1') pixels.push(vector(offsetX + column * cell, (3 - row) * cell, .72));
      }
    }
  }
  const cellGeometry = new THREE.BoxGeometry(cell * .86, cell * .86, .16);
  geometrySet.add(cellGeometry);
  return {cellGeometry, pixels};
}

/**
 * Authored arcade surf-park dressing. The wave surface, surfer, and gameplay
 * collision remain owned by the wave laboratory; this module owns scenery.
 */
export function createWavePoolStage(scene: THREE.Scene): WavePoolStage {
  const {length, width, bankDepth, deckWidth, standRows, standRowDepth, gantryHeight} = WAVE_POOL_DIMENSIONS;
  const halfLength = length / 2, halfWidth = width / 2;
  const outerEdge = halfWidth + bankDepth + deckWidth;
  const standStart = outerEdge + 8, standExtent = standRows * standRowDepth;
  const bounds = Object.freeze({minX: -halfLength - 26, maxX: halfLength + 26, minZ: -330, maxZ: 330});

  const root = new THREE.Group();
  root.name = 'Wave Pool arcade surf park';
  root.userData.venue = 'wave-pool';
  root.userData.coordinateSystem = 'pool-local: X follows the moving wave pocket, Z across the lane';
  root.userData.dimensions = WAVE_POOL_DIMENSIONS;
  root.userData.bounds = bounds;
  root.userData.heroSign = 'REBEL WAVE PARK';
  root.userData.setting = 'Palm Springs surf arcade';
  scene.add(root);

  const geometrySet = new Set<THREE.BufferGeometry>();
  const materialSet = new Set<THREE.Material>();
  const flagMotion: FlagMotion[] = [], bobMotion: BobMotion[] = [], rotorMotion: THREE.Object3D[] = [];
  const geometry = <T extends THREE.BufferGeometry>(value: T) => { geometrySet.add(value); return value; };
  const material = (color: THREE.ColorRepresentation, options: THREE.MeshStandardMaterialParameters = {}) => {
    const value = new THREE.MeshStandardMaterial({color, roughness: .72, ...options});
    materialSet.add(value); return value;
  };

  const navy = material(0x102c48, {roughness: .56, metalness: .18});
  const navySoft = material(0x1f4662, {roughness: .64});
  const poolBlue = material(0x0d6f89, {roughness: .64, metalness: .08});
  const poolBlueDark = material(0x07506d, {roughness: .73});
  const cream = material(0xffe9c3, {roughness: .82});
  const creamShadow = material(0xd8c9ae, {roughness: .9});
  const teal = material(0x1bc7b5, {roughness: .53, metalness: .06});
  const tealDark = material(0x078c91, {roughness: .62});
  const coral = material(0xf25d63, {roughness: .55});
  const coralDark = material(0xc8445d, {roughness: .64});
  const yellow = material(0xffce48, {roughness: .54});
  const yellowDark = material(0xe4a52e, {roughness: .62});
  const lilac = material(0x9079c5, {roughness: .66});
  const seat = material(0xf07f5a, {roughness: .58});
  const steel = material(0x31566a, {roughness: .42, metalness: .76});
  const steelLight = material(0x78bed0, {roughness: .32, metalness: .68});
  const glass = material(0x7be4e5, {roughness: .16, metalness: .18, emissive: 0x126c78, emissiveIntensity: .32});
  const palmLeaf = material(0x197f6b, {roughness: .84, side: THREE.DoubleSide});
  const palmBark = material(0x75533e, {roughness: .96});
  const palmFruit = material(0x263f48, {roughness: .9});
  const lightHousing = material(0x173348, {roughness: .4, metalness: .62});
  const signalGlow = material(0xf7ffd0, {roughness: .26, emissive: 0xffd95b, emissiveIntensity: 1.65});
  const signLetter = material(0xfff5d2, {roughness: .28, emissive: 0xffbd57, emissiveIntensity: .48});
  const sand = material(0xd38c5c, {roughness: 1, side: THREE.DoubleSide});
  const roseSand = material(0xb96267, {roughness: .98, side: THREE.DoubleSide});
  const ochre = material(0xe0a346, {roughness: .96, side: THREE.DoubleSide});

  function mesh<T extends THREE.BufferGeometry>(value: T, surface: THREE.Material, parent: THREE.Object3D = root, name?: string) {
    const result = new THREE.Mesh(value, surface);
    if (name) result.name = name;
    result.castShadow = true; result.receiveShadow = true; parent.add(result); return result;
  }
  function instances(name: string, value: THREE.BufferGeometry, surface: THREE.Material, items: readonly StageItem[], parent: THREE.Object3D) {
    if (!items.length) return undefined;
    const result = new THREE.InstancedMesh(value, surface, items.length);
    result.name = name; result.castShadow = true; result.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < items.length; i++) {
      const item = items[i]; dummy.position.copy(item.position); dummy.scale.copy(item.scale);
      dummy.rotation.copy(item.rotation ?? new THREE.Euler()); dummy.updateMatrix(); result.setMatrixAt(i, dummy.matrix);
      if (item.color) result.setColorAt(i, item.color);
    }
    result.instanceMatrix.needsUpdate = true;
    if (items.some(item => !!item.color) && result.instanceColor) result.instanceColor.needsUpdate = true;
    result.computeBoundingBox(); result.computeBoundingSphere(); parent.add(result); return result;
  }

  // Deep shell plus smooth coping: the wave corridor remains open and legible. (The shell sits under the
  // floor's deepest point, wave-pool-floor.ts.)
  mesh(geometry(new THREE.BoxGeometry(length, 1.8, width + bankDepth * 2)), poolBlueDark, root, 'Pool basin structural shell').position.set(0, -WAVE_POOL_DEEP - 1.05, 0);
  const whiteSand = material(0xf1ecd5, {roughness: 1});
  const sandFloor = geometry(new THREE.PlaneGeometry(length, width, 400, 32));
  sandFloor.rotateX(-Math.PI / 2);
  const sandVertices = sandFloor.attributes.position;
  // The floor shoals across the pool to the line the pocket runs along (wave-pool-floor.ts), mirrored with
  // the pool's handedness once it is known (update).
  const shapeFloor = (hand: number) => {
    for (let i=0;i<sandVertices.count;i++) {
      const x=sandVertices.getX(i),z=sandVertices.getZ(i);
      sandVertices.setY(i,-wavePoolDepth(z,hand)+.025*Math.sin(z*3.7+Math.sin(x*.26)*1.8));
    }
    sandVertices.needsUpdate = true; sandFloor.computeVertexNormals(); sandFloor.computeBoundingSphere();
  };
  shapeFloor(-1);
  mesh(sandFloor,whiteSand,root,'White sand pool bottom');
  const bankAngle = Math.atan2(3.3, bankDepth);
  for (const side of [-1, 1]) {
    const bank = mesh(geometry(new THREE.BoxGeometry(length, 3.5, bankDepth + .8)), tealDark, root, `${side < 0 ? 'South' : 'North'} shaped pool bank`);
    bank.position.set(0, -.05, side * (halfWidth + bankDepth / 2)); bank.rotation.x = -side * bankAngle;
    const coping = new THREE.CatmullRomCurve3([vector(-halfLength - 4, 1.57, side * (halfWidth + bankDepth + .1)), vector(-halfLength * .45, 1.64, side * (halfWidth + bankDepth + .1)), vector(halfLength * .45, 1.64, side * (halfWidth + bankDepth + .1)), vector(halfLength + 4, 1.57, side * (halfWidth + bankDepth + .1))]);
    mesh(geometry(new THREE.TubeGeometry(coping, 72, .76, 9, false)), cream, root, `${side < 0 ? 'South' : 'North'} rounded pool coping`);
    const inner = new THREE.CatmullRomCurve3([vector(-halfLength + 8, .14, side * (halfWidth - 2.6)), vector(0, .16, side * (halfWidth - 2.6)), vector(halfLength - 8, .14, side * (halfWidth - 2.6))]);
    mesh(geometry(new THREE.TubeGeometry(inner, 60, .16, 7, false)), signalGlow, root, `${side < 0 ? 'South' : 'North'} cyan waterline`);
  }
  mesh(geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([vector(-halfLength - .1, 1.58, -halfWidth - bankDepth), vector(-halfLength - .1, 1.66, 0), vector(-halfLength - .1, 1.58, halfWidth + bankDepth)]), 36, .72, 9, false)), cream, root, 'West rounded pool coping');
  mesh(geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([vector(halfLength + .1, 1.58, -halfWidth - bankDepth), vector(halfLength + .1, 1.66, 0), vector(halfLength + .1, 1.58, halfWidth + bankDepth)]), 36, .72, 9, false)), cream, root, 'East rounded pool coping');

  // Segmented promenades replace the previous uninterrupted concrete strips.
  const deckGeometry = geometry(roundedPrism(174, deckWidth, .34, 1.2));
  const deckItems: StageItem[] = [], deckPalette = [paint(0xffe7bf), paint(0x1bc7b5), paint(0xf25d63), paint(0xffce48)];
  for (const side of [-1, 1]) for (let i = 0, x = -halfLength + 120; x <= halfLength - 120; x += 200, i++) deckItems.push({position: vector(x, 1.72, side * (outerEdge - deckWidth / 2)), scale: vector(1, 1, 1), color: deckPalette[i % deckPalette.length]});
  instances('Segmented spectator promenades', deckGeometry, cream, deckItems, root);
  const endDeckGeometry = geometry(roundedPrism(deckWidth + 8, width + bankDepth * 2 + deckWidth * 2, .34, 1.4));
  for (const side of [-1, 1]) { const endDeck = mesh(endDeckGeometry, creamShadow, root, `${side < 0 ? 'West' : 'East'} operations promenade`); endDeck.position.set(side * (halfLength + deckWidth / 2), 1.72, 0); }

  const markerGeometry = geometry(new THREE.BoxGeometry(1, .08, .42));
  const ticks: StageItem[] = [], smallTicks: StageItem[] = [];
  for (let x = -halfLength + 24, index = 0; x <= halfLength - 24; x += 20, index++) {
    const major = index % 4 === 0;
    for (const side of [-1, 1]) {
      ticks.push({position: vector(x, 1.96, side * (halfWidth + bankDepth + 1.8)), scale: vector(major ? 5.4 : 2.1, 1, .36), color: major ? paint(0x102c48) : paint(0x2f8390)});
      if (major) smallTicks.push({position: vector(x, 1.99, side * (halfWidth + bankDepth + deckWidth - 1.1)), scale: vector(.18, 1, 1.2)});
    }
  }
  instances('Competition distance ticks', markerGeometry, navy, ticks, root); instances('Deck edge marker posts', geometry(new THREE.BoxGeometry(.18, .34, 1.2)), yellow, smallTicks, root);

  // Modular stepped spectator pods, bright seat blocks, and an instanced crowd.
  const podGeometry = geometry(roundedPrism(184, standRowDepth - .22, .82, .72));
  const seatGeometry = geometry(roundedPrism(12.8, 1.52, .24, .2));
  const backGeometry = geometry(roundedPrism(12.8, .16, 1.02, .1));
  const railPostGeometry = geometry(new THREE.CylinderGeometry(.12, .16, 1.3, 8));
  const podItems: StageItem[] = [], seats: StageItem[] = [], backs: StageItem[] = [], rails: StageItem[] = [];
  const podXs = Array.from({length: Math.floor((length - 160) / 240)}, (_, i) => -halfLength + 200 + i * 240), seatingPalette = [paint(0xf25d63), paint(0xffce48), paint(0x1bc7b5), paint(0x9079c5)];
  for (const side of [-1, 1]) for (let row = 0; row < standRows; row++) {
    const z = side * (standStart + row * standRowDepth + standRowDepth / 2), y = 2.18 + row * .84;
    for (let pod = 0; pod < podXs.length; pod++) {
      podItems.push({position: vector(podXs[pod], y, z), scale: vector(1, 1, 1), color: row % 2 ? paint(0xf5dfb9) : paint(0xe7cfb0)});
      for (const seatOffset of [-66, -22, 22, 66]) {
        const accent = seatingPalette[(pod + row + Math.round((seatOffset + 66) / 22)) % seatingPalette.length];
        seats.push({position: vector(podXs[pod] + seatOffset, y + .82, z + side * .08), scale: vector(1, 1, 1), color: accent});
        backs.push({position: vector(podXs[pod] + seatOffset, y + 1.04, z - side * .68), scale: vector(1, 1, 1), color: accent.clone().multiplyScalar(.72)});
      }
      if (pod % 2 === row % 2) rails.push({position: vector(podXs[pod] - 82, y + .82, z - side * .93), scale: vector(1, 1, 1)});
    }
  }
  instances('Segmented spectator pod risers', podGeometry, creamShadow, podItems, root); instances('Tiered spectator seat planks', seatGeometry, seat, seats, root); instances('Rounded spectator seat backs', backGeometry, navySoft, backs, root); instances('Spectator aisle rail posts', railPostGeometry, steel, rails, root);
  const crowdBodyGeometry = geometry(new THREE.CapsuleGeometry(.22, .76, 4, 8));
  const crowdHeadGeometry = geometry(new THREE.SphereGeometry(.24, 8, 6));
  const crowdBodies: StageItem[] = [], crowdHeads: StageItem[] = [], crowdPalette = [paint(0xf25d63), paint(0xffce48), paint(0x1bc7b5), paint(0x315a83), paint(0xf0c09d)];
  for (const side of [-1, 1]) for (let pod = 0; pod < podXs.length; pod++) for (const row of [0, 2, 4]) {
    const z = side * (standStart + row * standRowDepth + standRowDepth * .58), baseY = 2.18 + row * .84 + 1.02, x = podXs[pod] + (pod % 2 ? -48 : 48), c = crowdPalette[(pod + row + (side > 0 ? 1 : 0)) % crowdPalette.length];
    crowdBodies.push({position: vector(x, baseY, z), scale: vector(1, 1, 1), color: c}); crowdHeads.push({position: vector(x, baseY + 1.15, z), scale: vector(1, 1, 1), color: paint(0xf0c09d)});
  }
  instances('Instanced spectator crowd bodies', crowdBodyGeometry, tealDark, crowdBodies, root); instances('Instanced spectator crowd heads', crowdHeadGeometry, cream, crowdHeads, root);

  // Raised rounded shade canopies with a curved ridge and colored fabric.
  const canopyRoofGeometry = geometry(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI * .5));
  const canopyPostGeometry = geometry(new THREE.CylinderGeometry(.28, .42, 5.9, 10));
  const canopyRidgeGeometry = geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([vector(-74, 0, -4.8), vector(-30, .62, -2), vector(0, .9, 0), vector(30, .62, 2), vector(74, 0, 4.8)]), 24, .26, 8, false));
  const canopyPosts: StageItem[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < podXs.length; i++) {
    const canopy = new THREE.Group(); canopy.name = `${side < 0 ? 'South' : 'North'} shade canopy ${i + 1}`; canopy.position.set(podXs[i], 0, side * (standStart + standExtent * .5)); root.add(canopy);
    const roof = mesh(canopyRoofGeometry, [coral, teal, yellow, lilac][i % 4], canopy, 'Sculpted canopy sail'); roof.position.y = 8.85; roof.scale.set(82, 1.15, 6.3);
    const ridge = mesh(canopyRidgeGeometry, yellow, canopy, 'Curved canopy ridge'); ridge.position.set(0, 10.02, 0); if (side > 0) ridge.scale.z = -1;
    for (const xOffset of [-70, 70]) canopyPosts.push({position: vector(xOffset + podXs[i], 6.35, side * (standStart + standExtent * .5 + 4.7)), scale: vector(1, 1, 1)});
    canopy.userData.coverage = 'spectator seating';
  }
  instances('Raised canopy supports', canopyPostGeometry, steelLight, canopyPosts, root);

  // Near spectator flags are animated but never enter the active water lane.
  const flagPoleGeometry = geometry(new THREE.CylinderGeometry(.08, .12, 4.9, 8));
  const pennantShape = new THREE.Shape(); pennantShape.moveTo(0, 0); pennantShape.lineTo(2.3, -.12); pennantShape.lineTo(2.3, -1.2); pennantShape.quadraticCurveTo(1.15, -.8, 0, -1.5); pennantShape.closePath();
  const pennantGeometry = geometry(new THREE.ShapeGeometry(pennantShape));
  const flagPalette = [coral, yellow, teal, lilac];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const flag = new THREE.Group(); flag.name = `${side < 0 ? 'South' : 'North'} cheering flag ${i + 1}`; flag.position.set(-360 + i * 240, 4.1, side * (standStart + 4)); root.add(flag);
    mesh(flagPoleGeometry, steel, flag, 'Flag pole').position.y = 2.45;
    const pennant = mesh(pennantGeometry, flagPalette[i % flagPalette.length], flag, 'Animated pennant'); pennant.position.set(.08, 4.55, 0);
    flagMotion.push({flag: pennant, phase: i * 1.7 + (side > 0 ? .6 : 0), baseRotation: side < 0 ? 0 : Math.PI});
  }

  // Rounded operations kiosks and a chunky pixel-built REBEL WAVE PARK sign.
  const kioskGeometry = geometry(roundedPrism(68, 13, 4.5, 1.4));
  const kioskRoofGeometry = geometry(roundedPrism(72, 15, .42, 1.8));
  const kioskWindowGeometry = geometry(roundedPrism(8.2, .22, 1.38, .16));
  for (const side of [-1, 1]) {
    const kiosk = mesh(kioskGeometry, coralDark, root, `${side < 0 ? 'South' : 'North'} operations control block`); kiosk.position.set(-halfLength + 62, 1.78, side * (standStart + standExtent + 4));
    const roof = mesh(kioskRoofGeometry, yellow, root, `${side < 0 ? 'South' : 'North'} operations rounded roof`); roof.position.set(kiosk.position.x, 6.3, kiosk.position.z);
    const windows: StageItem[] = []; for (let i = -2; i <= 2; i++) windows.push({position: vector(kiosk.position.x + i * 11, 3.65, kiosk.position.z - side * 6.62), scale: vector(1, 1, 1)});
    instances(`${side < 0 ? 'South' : 'North'} kiosk windows`, kioskWindowGeometry, glass, windows, root);
  }
  const signPanelGeometry = geometry(new THREE.ExtrudeGeometry(roundedShape(38, 5.6, .7), {depth: .42, bevelEnabled: true, bevelThickness: .12, bevelSize: .12, bevelSegments: 2, curveSegments: 12, steps: 1}));
  const signBackGeometry = geometry(new THREE.ExtrudeGeometry(roundedShape(40, 6.25, .86), {depth: .22, bevelEnabled: true, bevelThickness: .09, bevelSize: .1, bevelSegments: 2, curveSegments: 12, steps: 1}));
  const wordmark = wordmarkGeometry('REBEL WAVE PARK', .30, geometrySet); const badgeGeometry = geometry(new THREE.TorusGeometry(2.15, .17, 8, 28));
  const createSign = (x: number, side: number, scale: number) => {
    const sign = new THREE.Group(); sign.name = `${side < 0 ? 'South' : 'North'} REBEL WAVE PARK hero sign`; sign.position.set(x, 10.4, side * (outerEdge + 10)); sign.rotation.y = side < 0 ? 0 : Math.PI; sign.scale.set(scale, scale, scale); root.add(sign);
    mesh(signBackGeometry, navy, sign, 'Hero sign navy backing'); const panel = mesh(signPanelGeometry, coral, sign, 'Hero sign coral face'); panel.position.z = .16;
    const letters = new THREE.InstancedMesh(wordmark.cellGeometry, signLetter, wordmark.pixels.length); letters.name = 'REBEL WAVE PARK dimensional letters'; letters.castShadow = true; letters.receiveShadow = true;
    const dummy = new THREE.Object3D(); for (let i = 0; i < wordmark.pixels.length; i++) { dummy.position.copy(wordmark.pixels[i]); dummy.updateMatrix(); letters.setMatrixAt(i, dummy.matrix); } letters.instanceMatrix.needsUpdate = true; sign.add(letters);
    const badge = mesh(badgeGeometry, yellow, sign, 'Hero sign badge ring'); badge.position.set(-16.1, 0, .35);
    const badgeCore = mesh(geometry(new THREE.CylinderGeometry(1.56, 1.56, .14, 20)), signalGlow, sign, 'Hero sign badge core'); badgeCore.rotation.x = Math.PI / 2; badgeCore.position.set(-16.1, 0, .36);
    sign.userData.text = 'REBEL WAVE PARK'; return sign;
  };
  createSign(0, -1, 1.35); createSign(250, -1, .82); createSign(-190, 1, .82);

  // Palm Springs-style warm ridges: closed low-poly heightfields with smooth
  // near bases and uneven peaks across both x and z. These read as mounds
  // from the riding camera instead of flat extruded backdrop cards.
  const makeRidge = (name: string, z: number, span: number, height: number, depth: number, surface: THREE.MeshStandardMaterial, phase: number) => {
    const baseColor = surface.color.clone(); surface.vertexColors = true; surface.color.set(0xffffff);
    const xSteps = 30, zSteps = 8, stride = xSteps + 1, topCount = stride * (zSteps + 1);
    const positions: number[] = [], colors: number[] = [];
    const lightColor = new THREE.Color(0xffe2ad); const darkColor = new THREE.Color(0x623f45);
    const peaks = [-310, -166, -42, 78, 236].map((value, index) => value + Math.sin(phase * 1.7 + index * 1.9) * 22);
    const widths = [116, 76, 54, 68, 108]; const amplitudes = [.42, .68, .86, .58, .36];
    const sample = (x: number, zLocal: number) => {
      const zn = zLocal / depth, nearSlope = THREE.MathUtils.smoothstep(zn, -.52, -.08), farSlope = 1 - THREE.MathUtils.smoothstep(zn, .18, .55);
      let profile = .045 + .035 * (.5 + .5 * Math.sin(x * .035 + zLocal * .05 + phase));
      for (let i = 0; i < peaks.length; i++) {
        const dx = (x - peaks[i]) / widths[i]; const zWave = .58 + .42 * Math.cos(zLocal * .075 + phase + i * .9);
        profile += amplitudes[i] * Math.exp(-dx * dx) * Math.max(.18, zWave);
      }
      const shoulder = Math.max(.04, nearSlope * farSlope);
      return Math.min(1.12, profile * shoulder);
    };
    const addColor = (x: number, zLocal: number, top: boolean) => {
      const shade = top ? .16 + .22 * (.5 + .5 * Math.sin(x * .025 - zLocal * .04 + phase)) : -.2;
      const facet = (shade > 0 ? baseColor.clone().lerp(lightColor, shade) : baseColor.clone().lerp(darkColor, -shade));
      colors.push(...facet.toArray());
    };
    for (let iz = 0; iz <= zSteps; iz++) {
      const zLocal = -depth / 2 + depth * iz / zSteps;
      for (let ix = 0; ix <= xSteps; ix++) {
        const x = -span / 2 + span * ix / xSteps, profile = sample(x, zLocal);
        positions.push(x, -1.85 + profile * height, zLocal); addColor(x, zLocal, true);
      }
    }
    for (let iz = 0; iz <= zSteps; iz++) for (let ix = 0; ix <= xSteps; ix++) {
      const x = -span / 2 + span * ix / xSteps, zLocal = -depth / 2 + depth * iz / zSteps;
      positions.push(x, -2.35, zLocal); addColor(x, zLocal, false);
    }
    const indices: number[] = [];
    for (let iz = 0; iz < zSteps; iz++) for (let ix = 0; ix < xSteps; ix++) {
      const a = iz * stride + ix, b = a + 1, c = a + stride, d = c + 1, offset = topCount;
      indices.push(a, c, b, b, c, d, offset + a, offset + b, offset + c, offset + b, offset + d, offset + c);
    }
    const connectEdge = (a: number, b: number) => indices.push(a, b, topCount + b, a, topCount + b, topCount + a);
    for (let ix = 0; ix < xSteps; ix++) { connectEdge(ix, ix + 1); connectEdge(zSteps * stride + ix, zSteps * stride + ix + 1); }
    for (let iz = 0; iz < zSteps; iz++) { connectEdge(iz * stride, (iz + 1) * stride); connectEdge(iz * stride + xSteps, (iz + 1) * stride + xSteps); }
    const ridgeGeometry = new THREE.BufferGeometry(); ridgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); ridgeGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); ridgeGeometry.setIndex(indices); ridgeGeometry.computeVertexNormals(); geometrySet.add(ridgeGeometry);
    const hill = mesh(ridgeGeometry, surface, root, name); hill.position.set(0, 0, z); hill.castShadow = false; hill.userData.form = 'closed low-poly rolling mound'; return hill;
  };
  makeRidge('Palm Springs rose ridge', -138, 540, 25, 52, roseSand, .7); makeRidge('Palm Springs golden ridge', -174, 650, 33, 64, sand, 2.6); makeRidge('Palm Springs ochre far ridge', -214, 760, 42, 78, ochre, 4.1);

  // A real curved skate half-pipe beside the promenade. Its long axis now
  // runs into the scene, leaving the open U-profile aimed at the riding
  // camera instead of presenting a blank red wall across the pool.
  const pipeWidth = 42, pipeLength = 54, pipeRise = 8, flatWidth = 14, crossSteps = 18, lengthSteps = 8, pipeCenterX = 28, pipeCenterZ = -(outerEdge + 31);
  const pipeVertices: number[] = [], pipeIndices: number[] = [], pipeStride = crossSteps + 1;
  const pipeHeightAt = (xLocal: number) => { const edge = Math.max(0, Math.abs(xLocal) - flatWidth / 2), span = pipeWidth / 2 - flatWidth / 2; return pipeRise * (1 - Math.cos(Math.min(1, edge / span) * Math.PI / 2)) + 1.76; };
  for (let iz = 0; iz <= lengthSteps; iz++) {
    const z = pipeCenterZ + pipeLength / 2 - pipeLength * iz / lengthSteps;
    for (let ix = 0; ix <= crossSteps; ix++) { const xLocal = -pipeWidth / 2 + pipeWidth * ix / crossSteps; pipeVertices.push(pipeCenterX + xLocal, pipeHeightAt(xLocal), z); }
  }
  for (let iz = 0; iz < lengthSteps; iz++) for (let ix = 0; ix < crossSteps; ix++) { const a = iz * pipeStride + ix, b = a + 1, c = a + pipeStride, d = c + 1; pipeIndices.push(a, c, b, b, c, d); }
  const pipeGeometry = new THREE.BufferGeometry(); pipeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pipeVertices, 3)); pipeGeometry.setIndex(pipeIndices); pipeGeometry.computeVertexNormals(); geometrySet.add(pipeGeometry);
  mesh(pipeGeometry, poolBlue, root, 'Curved skate half-pipe riding surface');
  const pipeWallGeometry = geometry(roundedPrism(2.8, pipeLength + 4, pipeRise + 1.1, .8));
  const pipeFrontZ = pipeCenterZ + pipeLength / 2, pipeBackZ = pipeCenterZ - pipeLength / 2;
  for (const side of [-1, 1]) {
    const wall = mesh(pipeWallGeometry, coralDark, root, `${side < 0 ? 'South' : 'North'} half-pipe volumetric sidewall`); wall.position.set(pipeCenterX + side * (pipeWidth / 2 + 1.4), 1.75, pipeCenterZ);
    const deck = mesh(geometry(roundedPrism(5.6, pipeLength + 9, .48, 1)), yellow, root, `${side < 0 ? 'South' : 'North'} half-pipe deck platform`); deck.position.set(pipeCenterX + side * (pipeWidth / 2 + 4.5), pipeRise + 1.2, pipeCenterZ);
    const copingCurve = new THREE.CatmullRomCurve3([vector(pipeCenterX + side * pipeWidth / 2, pipeRise + 1.76, pipeFrontZ), vector(pipeCenterX + side * pipeWidth / 2, pipeRise + 1.86, pipeCenterZ), vector(pipeCenterX + side * pipeWidth / 2, pipeRise + 1.76, pipeBackZ)]);
    mesh(geometry(new THREE.TubeGeometry(copingCurve, 32, .22, 8, false)), cream, root, `${side < 0 ? 'South' : 'North'} half-pipe coping`);
    for (const z of [pipeFrontZ - 8, pipeBackZ + 8]) { const railPost = mesh(geometry(new THREE.CylinderGeometry(.12, .16, 2.1, 8)), steel, root, 'Half-pipe deck rail support'); railPost.position.set(pipeCenterX + side * (pipeWidth / 2 + 6), pipeRise + 2.1, z); }
    const railCurve = new THREE.CatmullRomCurve3([vector(pipeCenterX + side * (pipeWidth / 2 + 6), pipeRise + 3.1, pipeFrontZ - 8), vector(pipeCenterX + side * (pipeWidth / 2 + 6), pipeRise + 3.25, pipeCenterZ), vector(pipeCenterX + side * (pipeWidth / 2 + 6), pipeRise + 3.1, pipeBackZ + 8)]);
    mesh(geometry(new THREE.TubeGeometry(railCurve, 24, .12, 6, false)), steelLight, root, 'Half-pipe deck safety rail');
  }
  const openingPoints = Array.from({length: 13}, (_, i) => { const xLocal = -pipeWidth / 2 + pipeWidth * i / 12; return vector(pipeCenterX + xLocal, pipeHeightAt(xLocal) + .12, pipeFrontZ); });
  mesh(geometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(openingPoints), 28, .2, 8, false)), cream, root, 'Half-pipe open front coping');
  root.userData.halfPipe = {width: pipeWidth, depth: pipeLength, height: pipeRise, orientation: 'open U profile toward +Z camera'};

  // Foreground props at the camera-facing promenade: umbrellas, boards,
  // floats, and a sculpted lifeguard pod.
  const poleGeometry = geometry(new THREE.CylinderGeometry(.1, .14, 4.6, 8));
  const canopyGeometry = geometry(new THREE.SphereGeometry(2.5, 16, 8, 0, Math.PI * 2, 0, Math.PI * .5));
  const umbrellaColors = [coral, yellow, teal];
  for (let i = 0; i < 3; i++) {
    const umbrella = new THREE.Group(); umbrella.name = `South arcade umbrella ${i + 1}`; umbrella.position.set(-330 + i * 285, 1.85, -(outerEdge + 4)); root.add(umbrella);
    mesh(poleGeometry, steel, umbrella, 'Umbrella pole').position.y = 2.3;
    const canopy = mesh(canopyGeometry, umbrellaColors[i], umbrella, 'Rounded umbrella canopy'); canopy.scale.set(1.18, .52, 1.18); canopy.position.y = 4.8;
    const cap = mesh(geometry(new THREE.SphereGeometry(.17, 8, 6)), yellow, umbrella, 'Umbrella cap'); cap.position.y = 6.02;
  }
  const boardGeometry = geometry(new THREE.CapsuleGeometry(.34, 2.5, 6, 10)); const boardItems: StageItem[] = [];
  for (const [index, x] of [-410, -382, 352, 380].entries()) boardItems.push({position: vector(x, 3.2, -(outerEdge + 4.5)), scale: vector(1, 1, 1), rotation: new THREE.Euler(0, 0, index % 2 ? -.16 : .16), color: [paint(0xffce48), paint(0xf25d63), paint(0x1bc7b5), paint(0x9079c5)][index]});
  instances('Foreground surfboard rack silhouettes', boardGeometry, cream, boardItems, root);
  const floatGeometry = geometry(new THREE.TorusGeometry(1.85, .34, 12, 28));
  for (const [index, x] of [-255, 110].entries()) { const float = mesh(floatGeometry, index ? yellow : coral, root, `Inflatable pool float ${index + 1}`); float.position.set(x, 2.35, -(outerEdge + 3.5)); float.rotation.x = Math.PI / 2; bobMotion.push({object: float, baseY: float.position.y, phase: index * 2.1, amount: .16}); }
  const tower = new THREE.Group(); tower.name = 'South dimensional lifeguard tower'; tower.position.set(-20, 1.8, -(outerEdge + 5)); root.add(tower);
  mesh(geometry(new THREE.CylinderGeometry(2.7, 3.1, 1.2, 12)), tealDark, tower, 'Lifeguard tower rounded base').position.y = .6;
  const towerBody = mesh(geometry(roundedPrism(5.3, 4.4, 3.25, .58)), coral, tower, 'Lifeguard tower cabin'); towerBody.position.y = 1.15;
  const towerRoof = mesh(geometry(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * .5)), yellow, tower, 'Lifeguard tower curved roof'); towerRoof.scale.set(3.35, .72, 2.75); towerRoof.position.y = 4.55;
  const towerWindow = mesh(geometry(roundedPrism(3.6, .18, 1.2, .12)), glass, tower, 'Lifeguard tower window'); towerWindow.position.set(0, 2.75, 2.2);
  const rescueRing = mesh(geometry(new THREE.TorusGeometry(1.18, .18, 10, 24)), yellow, tower, 'Lifeguard rescue ring'); rescueRing.position.set(0, 2.45, -2.36); rescueRing.rotation.x = Math.PI / 2;
  bobMotion.push({object: towerRoof, baseY: towerRoof.position.y, phase: 1.4, amount: .05});

  // Palm clusters repeat the source palm kit at a readable foreground scale.
  const palms: StageItem[] = [], palmCount = Math.floor(length / 48);
  for (let i = 0; i < palmCount; i++) { const x = -halfLength + 24 + i * 48; for (const side of [-1, 1]) palms.push({position: vector(x + Math.sin(i * 2.41 + side * .8) * 3, 1.86, side * (standStart + standExtent + 6 + (i % 2) * 1.6)), scale: vector(1.04 + (i % 3) * .12, 1.03 + (i % 4) * .1, 1.04 + (i % 2) * .09), rotation: new THREE.Euler(0, (i * 1.71 + side) % (Math.PI * 2), 0)}); }
  const palmsGeometry = palmGeometry(); geometrySet.add(palmsGeometry.trunk); geometrySet.add(palmsGeometry.fronds); geometrySet.add(palmsGeometry.coconuts);
  instances('Arcade palm trunks', palmsGeometry.trunk, palmBark, palms, root); instances('Arcade palm fronds', palmsGeometry.fronds, palmLeaf, palms, root); instances('Arcade palm fruit', palmsGeometry.coconuts, palmFruit, palms, root);
  const nearPalms: StageItem[] = [];
  for (const [index, x] of [-70, -30, 30, 70].entries()) for (const offset of [-3.2, 3.2]) nearPalms.push({position: vector(x + offset, 1.78, -(outerEdge + 6 + Math.abs(offset) * .4)), scale: vector(1.7 + (index % 2) * .18, 1.55 + (index % 3) * .12, 1.7 + (index % 2) * .18), rotation: new THREE.Euler(0, index * .9 + offset, 0)});
  instances('Readable foreground palm clusters', palmsGeometry.trunk, palmBark, nearPalms, root); instances('Foreground palm fronds', palmsGeometry.fronds, palmLeaf, nearPalms, root); instances('Foreground palm fruit', palmsGeometry.coconuts, palmFruit, nearPalms, root);

  // Sparse perimeter fences and slim lighting infrastructure.
  const fencePosts: StageItem[] = [], fenceRails: StageItem[] = [];
  for (const side of [-1, 1]) for (let x = -halfLength - 8; x <= halfLength + 8; x += 24) { const z = side * (standStart + standExtent + 15); fencePosts.push({position: vector(x, 4.2, z), scale: vector(1, 5.2, 1)}); fenceRails.push({position: vector(x + 12, 5.1, z), scale: vector(24, .36, .36)}); }
  instances('Perimeter mesh fence posts', geometry(new THREE.BoxGeometry(.28, 1, .28)), steel, fencePosts, root); instances('Perimeter upper rails', geometry(new THREE.BoxGeometry(1, 1, 1)), steelLight, fenceRails, root);
  const gantryPosts: StageItem[] = [], gantryBeams: StageItem[] = [], gantryBraces: StageItem[] = [], fixtures: StageItem[] = [], gantryXs = [-halfLength + 78, 0, halfLength - 78];
  for (const x of gantryXs) { for (const side of [-1, 1]) { const z = side * (halfWidth + bankDepth + 5.6); gantryPosts.push({position: vector(x, gantryHeight / 2, z), scale: vector(.82, gantryHeight, .82)}); gantryBraces.push({position: vector(x, 6.1, z - side * 5.1), scale: vector(.75, 8.8, .55), rotation: new THREE.Euler(0, 0, side * -.28)}); } gantryBeams.push({position: vector(x, gantryHeight - .55, 0), scale: vector(.82, 1, width + bankDepth * 2 + 14)}); for (const side of [-1, -.5, 0, .5, 1]) fixtures.push({position: vector(x, gantryHeight - 1.15, side * (halfWidth + 5)), scale: vector(1, 1, 1)}); }
  instances('Transverse gantry uprights', geometry(new THREE.BoxGeometry(1, 1, 1)), steel, gantryPosts, root); instances('Transverse gantry cross beams', geometry(new THREE.BoxGeometry(1, 1, 1)), steelLight, gantryBeams, root); instances('Gantry diagonal braces', geometry(new THREE.BoxGeometry(1, 1, 1)), steel, gantryBraces, root); instances('Gantry light housings', geometry(new THREE.BoxGeometry(.7, .45, 1.2)), lightHousing, fixtures, root);
  const fixtureLenses = instances('Gantry practical light lenses', geometry(new THREE.BoxGeometry(.22, .09, .55)), signalGlow, fixtures, root); if (fixtureLenses) rotorMotion.push(fixtureLenses);
  const utilityRailSegments: StageItem[] = [], serviceConduits: StageItem[] = [];
  for (const side of [-1, 1]) { const z = side * (halfWidth + bankDepth + 5.6); for (let x = -halfLength + 39; x < halfLength - 39; x += 26) { utilityRailSegments.push({position: vector(x + 13, 7.1, z), scale: vector(26, .18, .18)}); serviceConduits.push({position: vector(x + 13, 6.72, z + side * .42), scale: vector(26, .12, .12)}); } }
  instances('Longitudinal lighting utility rail', geometry(new THREE.BoxGeometry(1, 1, 1)), steelLight, utilityRailSegments, root); instances('Utility cable conduit', geometry(new THREE.BoxGeometry(1, 1, 1)), navy, serviceConduits, root);

  const waveBeacon = new THREE.Group(); waveBeacon.name = 'Wave-height status beacon'; waveBeacon.position.set(halfLength - 8, 2.05, outerEdge - 1.5); root.add(waveBeacon);
  mesh(geometry(new THREE.CylinderGeometry(.08, .11, 2.7, 8)), steel, waveBeacon, 'Status beacon pole').position.y = 1.35;
  const beaconCore = mesh(geometry(new THREE.CylinderGeometry(.18, .18, .28, 10)), signalGlow, waveBeacon, 'Status beacon core'); beaconCore.position.y = 2.7; rotorMotion.push(beaconCore);

  let lastHeight = Number.NaN, lastSpeed = Number.NaN, lastPeelSpeed = Number.NaN, lastHand = 0, motionTime = 0;
  let lastMotionStamp = typeof performance === 'undefined' ? 0 : performance.now(), disposed = false;
  function updateMotion() {
    if (disposed) return;
    const stamp = typeof performance === 'undefined' ? lastMotionStamp + 16.7 : performance.now();
    const dt = lastMotionStamp > 0 ? THREE.MathUtils.clamp((stamp - lastMotionStamp) / 1000, 0, .05) : 1 / 60;
    lastMotionStamp = stamp; motionTime += dt;
    for (const item of flagMotion) item.flag.rotation.z = item.baseRotation + Math.sin(motionTime * 2.8 + item.phase) * .11;
    for (const item of bobMotion) { item.object.position.y = item.baseY + Math.sin(motionTime * 1.8 + item.phase) * item.amount; item.object.rotation.y = Math.sin(motionTime * 1.1 + item.phase) * .12; }
    for (const rotor of rotorMotion) rotor.rotation.y = motionTime * .8;
    root.userData.motionTime = motionTime;
  }
  const update = (settings: WaveSettings, handedness = -1) => {
    if (disposed) return;
    // The wave advances shoreward as well as peeling along X. Align the
    // stationary arena with that combined trajectory; an X-only pool lets the
    // wave carry the board sideways into the stands in roughly twenty seconds.
    const hand = handedness < 0 ? -1 : 1;
    if (settings.speed !== lastPeelSpeed || settings.waveSpeed !== lastSpeed || hand !== lastHand) {
      const entryTime = Math.min(45, 40 / (settings.waveSpeed / 3.6) + 29 / settings.speed);
      const midpoint = entryTime + 90;
      const pocket = peelPosition(waveLifecycle(midpoint, settings).peelTime, settings);
      const centre = sampleTravellingWave(pocket + 12, .2, midpoint, settings);
      root.position.set(hand * centre[0], 0, centre[2]);
      root.rotation.y = -Math.atan2(settings.waveSpeed / 3.6, hand * settings.speed);
      root.updateMatrixWorld(true);
      if (hand !== lastHand) shapeFloor(hand);
      lastPeelSpeed = settings.speed; lastHand = hand;
    }
    const height = Number.isFinite(settings.height) ? THREE.MathUtils.clamp(settings.height, 0, 12) : 4.2;
    const speed = Number.isFinite(settings.waveSpeed) ? THREE.MathUtils.clamp(settings.waveSpeed, 0, 60) : 18;
    if (height !== lastHeight || speed !== lastSpeed) { lastHeight = height; lastSpeed = speed; const scale = .78 + height / 7.5; beaconCore.scale.set(1, scale, 1); beaconCore.position.y = 2.22 + scale * .18; signalGlow.emissiveIntensity = 1.35 + Math.min(1, speed / 45) * .55; root.userData.waveHeight = height; root.userData.waveSpeed = speed; }
    updateMotion();
  };
  const dispose = () => { if (disposed) return; disposed = true; root.removeFromParent(); for (const value of geometrySet) value.dispose(); for (const value of materialSet) value.dispose(); geometrySet.clear(); materialSet.clear(); root.clear(); };

  root.userData.gantryCount = gantryXs.length; root.userData.spectatorRows = standRows * 2; root.userData.palmCount = palms.length; root.userData.nearPalmCount = nearPalms.length; root.userData.fixtureCount = fixtures.length; root.userData.canopyCount = podXs.length * 2; root.userData.crowdCount = crowdBodies.length; root.userData.foregroundProps = 9; root.userData.desertRidgeCount = 3;
  root.userData.palette = 'navy / teal / coral / sun yellow / cream / Palm Springs sand';
  return {root, bounds, update, dispose};
}
