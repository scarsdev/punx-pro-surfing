import * as THREE from 'three';
import {buildHouses, type HouseSpec, type HouseStyle} from './coast-buildings';
import {addHaze, type HazeUniforms} from './real-coast';

/**
 * The surf ranch's buildings, on their footprints in the map plate, built as the realistic coasts' are:
 * the houses kit (coast-buildings.ts: photographed plaster or corrugated metal in the building's paint,
 * windows with depth and the sky in the glass, doors, deep eaves, standing-seam metal roofs), and for the
 * pieces only a surf ranch has, textured parts of their own: the wave machine's long rail building with
 * its corrugated roof and the machine itself running along it, the grandstands' concrete rakes with rows
 * of seats under tensioned shade sails, a water tank.
 * `at` maps a point on the 1000 px working copy of the plate to the plate frame (metres).
 */
type Plate = (x: number, y: number) => [number, number];
const TEXTURES = '/assets/terrain/textures/';
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A box whose UVs are in metres on every face (so a photographed texture keeps its scale), base at y 0. */
function metreBox(w: number, h: number, d: number, scale: number) {
  const g = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), uv = g.attributes.uv;
  // Faces: +x, -x (z by y), +y, -y (x by z), +z, -z (x by y), four vertices each.
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * size[f][0] / scale, uv.getY(i) * size[f][1] / scale); }
  return g;
}

export function createRanchBuildings(parent: THREE.Object3D, haze: HazeUniforms, at: Plate, o: {deckHeight: number; halfWidth: number}) {
  const group = new THREE.Group(); group.name = 'Surf ranch buildings'; parent.add(group);
  const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [], textures: THREE.Texture[] = [];
  const deck = o.deckHeight;
  const tex = (name: string) => {
    // (Tests run without a document: an empty texture stands in.)
    const t = typeof document === 'undefined' ? new THREE.Texture() : new THREE.TextureLoader().load(TEXTURES + name + '.webp');
    if (name.endsWith('_diff')) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; textures.push(t); return t;
  };
  const hazed = <M extends THREE.MeshStandardMaterial>(m: M, key: string) => { addHaze(m, haze, key); materials.push(m); return m; };
  /** A photographed surface (diffuse, normal, roughness) in a paint: as the coasts' houses, the scan gives the
   * detail and the paint the colour (the scan's own colour, often dark, is divided out by its average). */
  const photo = (name: string, color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) => {
    // (No normal map: on these long boxes the scans' normals tipped whole walls away from the light.)
    const m = new THREE.MeshStandardMaterial({map: tex(name + '_diff'), roughnessMap: tex(name + '_rough'), color, roughness: 1, ...extra});
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
       #ifdef USE_MAP
       { vec3 avg=textureLod(map,vMapUv,12.).rgb;diffuseColor.rgb=diffuseColor.rgb/max(sampledDiffuseColor.rgb,1e-3)*mix(sampledDiffuseColor.rgb,sampledDiffuseColor.rgb/max(avg,.05)*.8,.85); }
       #endif`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
       totalEmissiveRadiance+=diffuseColor.rgb*.12; // light bounced off the sunlit deck and desert into the shade`);
    };
    m.customProgramCacheKey = () => 'ranch-photo-v1';
    return hazed(m, 'ranch-' + name);
  };
  const plain = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) => hazed(new THREE.MeshStandardMaterial({color, roughness: .8, ...extra}), 'ranch-plain');
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string, x: number, y: number, z: number, shadows = true) => {
    geometries.push(g); const mesh = new THREE.Mesh(g, m); mesh.name = name; mesh.position.set(x, y, z); mesh.castShadow = shadows; mesh.receiveShadow = true; group.add(mesh); return mesh;
  };
  /** A box from plate corner to plate corner (metres in y), its surfaces textured at `scale` metres. */
  const slab = (name: string, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, m: THREE.Material, scale = 3) =>
    add(metreBox(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), scale), m, name, (x0 + x1) / 2, y0, (z0 + z1) / 2);

  // --- Buildings from the coasts' houses kit, on the plate's footprints. ---
  const modern: HouseStyle = {wall: 'painted_plaster_wall', wallScale: 3, roof: 'grey_roof_01', roofScale: 3, pitch: 0, door: 'wooden_panels'};
  const barn: HouseStyle = {wall: 'corrugated_iron_02', wallScale: 1.6, roof: 'corrugated_iron_02', roofScale: 2.2, pitch: .18, door: 'wooden_panels'};
  const foot = (x0: number, y0: number, x1: number, y1: number, h: number, wall: number, roof: number, facing: 'pool-south' | 'pool-north', lanai = false): HouseSpec => {
    const [ax, az] = at(x0, y0), [bx, bz] = at(x1, y1);
    return {x: (ax + bx) / 2, z: (az + bz) / 2, base: deck, w: Math.abs(bx - ax), d: Math.abs(bz - az), h, angle: facing === 'pool-south' ? 0 : Math.PI, wall, roof, lanai};
  };
  const white = 0xe8e5de, warmGrey = 0xcfcac1, charcoal = 0x5a5b5b, metal = 0xb8bbbb, galvanised = 0xc9cccb;
  const modernHouses = [
    foot(488, 635, 576, 668, 6.4, white, metal, 'pool-south', true),     // clubhouse: its terrace and sliding glass face the pool
    foot(517, 668, 546, 712, 4.2, warmGrey, metal, 'pool-south'),        // clubhouse wing
    foot(800, 615, 836, 660, 4.2, white, metal, 'pool-south'),           // surf shop
    foot(758, 698, 830, 730, 4, warmGrey, metal, 'pool-south'),          // service building
    foot(218, 330, 266, 347, 3.6, charcoal, metal, 'pool-north'),        // crew building
    foot(773, 305, 810, 338, 4.4, white, metal, 'pool-north'),           // equipment store
  ];
  const barns = [
    foot(878, 626, 932, 690, 5.4, galvanised, galvanised, 'pool-south'), // board barn
    foot(163, 308, 198, 345, 4.8, galvanised, galvanised, 'pool-north'), // workshop
    foot(775, 275, 818, 297, 4.2, galvanised, galvanised, 'pool-north'), // sheds
    foot(140, 362, 168, 407, 7.5, galvanised, galvanised, 'pool-north'), // west wave machine house
    foot(872, 370, 920, 410, 7.5, galvanised, galvanised, 'pool-north'), // east wave machine house
  ];
  for (const [list, style, key] of [[modernHouses, modern, 'modern'], [barns, barn, 'barn']] as const) {
    const houses = buildHouses([...list], tex, style, geometries, materials);
    houses.traverse(m => { if (m instanceof THREE.Mesh) addHaze(m.material as THREE.MeshStandardMaterial, haze, `ranch-house-${key}-${m.name}`); });
    houses.name = `Surf ranch ${key} buildings`; group.add(houses);
  }

  const steelBlack = plain(0x2c2e30, {roughness: .5, metalness: .15});

  // --- The wave machine's rail building: a long concrete wall to the water, the track bed and its rail, a
  // corrugated roof on slim columns, and the machine itself running the rail with the wave. ---
  const concrete = photo('painted_plaster_wall', 0xbdbab3), concreteDark = photo('painted_plaster_wall', 0xa8a59e);
  // (Metals at low metalness: with no reflections to show, real metalness renders them black.)
  const corrugated = photo('corrugated_iron_02', 0xd2d4d2, {metalness: .12, side: THREE.DoubleSide});
  const trackBed = plain(0x4a4f50, {roughness: .8}), railSteel = plain(0xa9aeb0, {roughness: .35, metalness: .2});
  const [railX0] = at(150, 0), [railX1] = at(872, 0), wall = -o.halfWidth - .6, railFar = at(0, 368)[1];
  slab('Wave machine wall to the water', railX0, wall - 1.4, railX1, wall, deck - .4, deck + .9, concrete, 3);
  slab('Wave machine track bed', railX0, wall - 9.5, railX1, wall - 1.4, deck - .3, deck + .15, trackBed);
  for (const dz of [-3.6, -7.2]) slab('Wave machine rail', railX0, wall + dz - .18, railX1, wall + dz + .18, deck + .15, deck + .55, railSteel);
  slab('Wave machine service building', railX0, railFar, railX1, wall - 11, deck, deck + 3.4, concreteDark, 3);
  slab('Wave machine roof', railX0 - 1, railFar - 1, railX1 + 1, wall - 1, deck + 3.4, deck + 3.6, corrugated, 2.2);
  { const n = Math.floor((railX1 - railX0) / 9), cols = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, 3.4, .3).translate(0, 1.7, 0), steelBlack, n); geometries.push(cols.geometry);
    const m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) cols.setMatrixAt(i, m4.makeTranslation(railX0 + 4 + i * 9, deck, wall - 1.6));
    cols.name = 'Wave machine roof columns'; cols.castShadow = true; group.add(cols); }
  // The machine: a long grey carriage on the rails, its cab and the foil's housing reaching down to the water.
  const machine = new THREE.Group(); machine.name = 'Wave machine carriage'; group.add(machine);
  const machineBody = photo('corrugated_iron_02', 0xdfe0de, {metalness: .1});
  const parts: [THREE.BufferGeometry, THREE.Material, number, number, number][] = [
    [metreBox(16, 3.2, 6.4, 2), machineBody, 0, .55, wall - 5.4], // the carriage on the rails
    [metreBox(4, 1.6, 4.6, 2), steelBlack, -5, 3.75, wall - 5.4],  // its cab
    [metreBox(9, 2.4, 1.2, 2), steelBlack, 1.5, -.9, wall + .3],   // the foil's housing at the wall
  ];
  for (const [g, m, x, y, z] of parts) { geometries.push(g); const p = new THREE.Mesh(g, m); p.position.set(x, deck + y, z); p.castShadow = true; p.receiveShadow = true; machine.add(p); }

  // --- Two grandstands behind the rail: stepped concrete rakes, rows of seats with aisles, a rail at the
  // front, under tensioned white shade sails on leaning masts. ---
  const seatPlastic = plain(0x34495a, {roughness: .55});
  const sail = hazed(new THREE.MeshStandardMaterial({color: 0xf4f2ec, roughness: .7, side: THREE.DoubleSide, emissive: 0x8d8b84, emissiveIntensity: .5}), 'ranch-sail');
  const [, standFront] = at(0, 350), [, standBack] = at(0, 294);
  const tiers = 10, tierDepth = (standFront - standBack) / tiers, rise = .62;
  const seat = (() => { // a moulded seat: pan and back, 0.45 m wide
    const a = new THREE.BoxGeometry(.44, .07, .4).translate(0, .45, .02), b = new THREE.BoxGeometry(.44, .42, .06).translate(0, .68, .2).rotateX(-.12);
    const g = new THREE.BufferGeometry(), pa = a.toNonIndexed(), pb = b.toNonIndexed();
    const pos = new Float32Array([...pa.attributes.position.array, ...pb.attributes.position.array]);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); [a, b, pa, pb].forEach(x => x.dispose()); return g;
  })(); geometries.push(seat);
  const seatMatrices: THREE.Matrix4[] = [], turn = new THREE.Matrix4().makeRotationY(Math.PI);
  for (const [x0p, x1p] of [[320, 465], [487, 672]] as const) {
    const [x0] = at(x0p, 0), [x1] = at(x1p, 0), span = x1 - x0;
    for (let t = 0; t < tiers; t++) {
      const zFront = standFront - t * tierDepth, top = deck + (t + 1) * rise;
      slab('Grandstand rake', x0, zFront - tierDepth, x1, zFront, deck - .2, top, concrete, 3);
      // Seats face the pool (+z here, toward the water), with an aisle every 14 m.
      for (let x = x0 + .6; x < x1 - .5; x += .52) {
        if (((x - x0) % 14) < 1.3) continue;
        seatMatrices.push(new THREE.Matrix4().makeTranslation(x, top, zFront - tierDepth * .55).multiply(turn));
      }
    }
    slab('Grandstand back wall', x0, standBack - .4, x1, standBack, deck, deck + tiers * rise + 1.1, concreteDark, 3);
    slab('Grandstand front rail', x0, standFront + .1, x1, standFront + .16, deck + .9, deck + 1, railSteel);
    // Sails: one per bay, a twisted saddle (two corners high, two low), on masts leaning back.
    const bays = Math.max(3, Math.round(span / 34)), bay = span / bays, depth = standFront - standBack;
    for (let b = 0; b < bays; b++) {
      const cx = x0 + bay * (b + .5), g = new THREE.PlaneGeometry(bay - 1.2, depth * .94, 10, 8); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, hw = (bay - 1.2) / 2, hd = depth * .47;
      const corner = [b % 2 ? 4.2 : 1.4, b % 2 ? 1.4 : 4.2, 3.4, .6]; // back-left, back-right, front-left, front-right (rise in m)
      for (let i = 0; i < p.count; i++) {
        const u = (p.getX(i) + hw) / (2 * hw), v = (p.getZ(i) + hd) / (2 * hd); // v: 0 back, 1 front
        const h = (1 - u) * (1 - v) * corner[0] + u * (1 - v) * corner[1] + (1 - u) * v * corner[2] + u * v * corner[3];
        p.setY(i, h - .9 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)); // the fabric sags between its corners
      }
      g.computeVertexNormals();
      add(g, sail, 'Grandstand shade sail', cx, deck + tiers * rise + 4.2, standBack + depth * .5);
      for (const dx of [-.5, .5]) {
        const mast = new THREE.CylinderGeometry(.16, .22, tiers * rise + 9, 8).translate(0, (tiers * rise + 9) / 2, 0);
        add(mast, railSteel, 'Grandstand sail mast', cx + dx * (bay - 1.2), deck, standBack - 1.2).rotation.x = -.12;
      }
    }
  }
  const seats = new THREE.InstancedMesh(seat, seatPlastic, seatMatrices.length);
  const tint = new THREE.Color();
  seatMatrices.forEach((m, i) => { seats.setMatrixAt(i, m); seats.setColorAt(i, tint.setHSL(.57, .18 + hash(i) * .05, .26 + hash(i + 3) * .04)); });
  seats.name = 'Grandstand seats'; seats.castShadow = true; group.add(seats);

  // --- A water tank by the north lot: corrugated steel, painted pale blue, a low cone roof. ---
  { const [tx, tz] = at(878, 331), tank = photo('corrugated_iron_02', 0x9cc0d4, {metalness: .1});
    const body = new THREE.CylinderGeometry(7, 7, 6, 32, 1, true).translate(0, 3, 0), uv = body.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 44 / 1.6, uv.getY(i) * 6 / 1.6);
    add(body, tank, 'Water tank', tx, deck, tz);
    add(new THREE.ConeGeometry(7.2, 1.4, 32).translate(0, .7, 0), plain(0x9cc0d4, {roughness: .5, metalness: .1}), 'Water tank roof', tx, deck + 6, tz); }

  return {
    group,
    /** The machine rides the rail with the wave: its pool-local x (the pocket's, a little ahead). */
    setMachine(x: number) { machine.position.x = THREE.MathUtils.clamp(x, railX0 + 9, railX1 - 9); },
    dispose() { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose()); group.removeFromParent(); },
  };
}
