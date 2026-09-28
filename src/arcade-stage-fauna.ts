import * as T from 'three';

/**
 * Authored, stage-specific fauna for the arcade stage-life plates.
 *
 * This module intentionally owns only the requested local wildlife and
 * characters.  The stage-life coordinator remains responsible for the plate,
 * crowd, palms, generic birds/crabs/monkey, controls, and the renderer clock.
 * `createArcadeStageFauna` is therefore safe to add as one child of the
 * existing life root without taking ownership of its siblings.
 */
export type ArcadeStageFaunaScene = 'cloudbreak' | 'jbay' | 'snapper' | 'hts' | 'teahupoo';
export type FaunaAnchor = (u: number, v: number, depth?: number) => T.Vector3;

export type ArcadeStageFaunaOptions = {
  scene: ArcadeStageFaunaScene;
  parent: T.Object3D;
  anchor: FaunaAnchor;
};

export type FaunaKind =
  | 'reef-shark'
  | 'kangaroo'
  | 'spinner-dolphin'
  | 'sumatran-tiger'
  | 'warung-smoke'
  | 'tropical-bird'
  | 'local-fisherman-cast';

export type FaunaActor = {
  root: T.Group;
  kind: FaunaKind;
  update: (time: number) => void;
};

export type ArcadeStageFauna = {
  root: T.Group;
  actors: readonly FaunaActor[];
  update: (time: number, playing?: boolean) => void;
  diagnostics: () => {
    scene: ArcadeStageFaunaScene;
    kinds: FaunaKind[];
    actorCount: number;
    animated: boolean;
  };
  dispose: () => void;
};

/** The requested fauna inventory, kept separate from generic stage life. */
export const STAGE_FAUNA: Record<ArcadeStageFaunaScene, readonly FaunaKind[]> = {
  cloudbreak: ['reef-shark', 'local-fisherman-cast'],
  jbay: ['reef-shark'],
  snapper: ['kangaroo'],
  hts: ['warung-smoke', 'sumatran-tiger', 'tropical-bird', 'tropical-bird', 'tropical-bird'],
  teahupoo: ['spinner-dolphin', 'spinner-dolphin'],
};

export function stageFauna(scene: ArcadeStageFaunaScene): FaunaKind[] {
  return [...STAGE_FAUNA[scene]];
}

type MaterialOptions = {
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  toneMapped?: boolean;
};

type Owner = {
  geometries: T.BufferGeometry[];
  materials: T.Material[];
};

type Vec3 = [number, number, number];

const clamp = (value: number, min = 0.02, max = 0.98) => Math.max(min, Math.min(max, value));
const TWO_PI = Math.PI * 2;

function material(owner: Owner, color: number, options: MaterialOptions = {}): T.MeshStandardMaterial {
  const result = new T.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.78,
    metalness: options.metalness ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    depthWrite: options.depthWrite ?? true,
    toneMapped: options.toneMapped ?? true,
  });
  owner.materials.push(result);
  return result;
}

function basicMaterial(owner: Owner, color: number, options: MaterialOptions = {}): T.MeshBasicMaterial {
  const result = new T.MeshBasicMaterial({
    color,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    depthWrite: options.depthWrite ?? true,
    toneMapped: options.toneMapped ?? false,
  });
  owner.materials.push(result);
  return result;
}

function sphere(owner: Owner, parent: T.Object3D, materialValue: T.Material, scale: Vec3, position: Vec3 = [0, 0, 0]): T.Mesh {
  const geometry = new T.SphereGeometry(1, 14, 10);
  owner.geometries.push(geometry);
  const mesh = new T.Mesh(geometry, materialValue);
  mesh.scale.set(...scale);
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(owner: Owner, parent: T.Object3D, materialValue: T.Material, scale: Vec3, position: Vec3 = [0, 0, 0]): T.Mesh {
  const geometry = new T.BoxGeometry(1, 1, 1);
  owner.geometries.push(geometry);
  const mesh = new T.Mesh(geometry, materialValue);
  mesh.scale.set(...scale);
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(
  owner: Owner,
  parent: T.Object3D,
  materialValue: T.Material,
  radiusTop: number,
  radiusBottom: number,
  length: number,
  position: Vec3 = [0, 0, 0],
  radialSegments = 8,
): T.Mesh {
  const geometry = new T.CylinderGeometry(radiusTop, radiusBottom, length, radialSegments);
  owner.geometries.push(geometry);
  const mesh = new T.Mesh(geometry, materialValue);
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function cone(owner: Owner, parent: T.Object3D, materialValue: T.Material, radius: number, length: number, position: Vec3 = [0, 0, 0], radialSegments = 8): T.Mesh {
  const geometry = new T.ConeGeometry(radius, length, radialSegments);
  owner.geometries.push(geometry);
  const mesh = new T.Mesh(geometry, materialValue);
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A small solid triangular prism used for fins, ears, beaks, and feathers. */
function triangle(owner: Owner, parent: T.Object3D, materialValue: T.Material, width: number, height: number, thickness: number, position: Vec3 = [0, 0, 0]): T.Mesh {
  const w = width / 2;
  const h = height / 2;
  const d = thickness / 2;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([
    -w, -h, -d, w, -h, -d, 0, h, -d,
    -w, -h, d, w, -h, d, 0, h, d,
  ], 3));
  geometry.setIndex([
    0, 1, 2, 3, 5, 4,
    0, 3, 4, 0, 4, 1,
    1, 4, 5, 1, 5, 2,
    2, 5, 3, 2, 3, 0,
  ]);
  geometry.computeVertexNormals();
  owner.geometries.push(geometry);
  const mesh = new T.Mesh(geometry, materialValue);
  mesh.position.set(...position);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function torus(owner: Owner, parent: T.Object3D, materialValue: T.Material, radius: number, tube: number, position: Vec3 = [0, 0, 0]): T.Mesh {
  const geometry = new T.TorusGeometry(radius, tube, 7, 18);
  owner.geometries.push(geometry);
  const mesh = new T.Mesh(geometry, materialValue);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function eye(owner: Owner, parent: T.Object3D, position: Vec3): T.Mesh {
  return sphere(owner, parent, material(owner, 0x151118, {roughness: 0.45}), [0.022, 0.022, 0.022], position);
}

function makeShark(owner: Owner, parent: T.Object3D, anchor: FaunaAnchor, u: number, v: number, phase: number, scale: number, range: [number, number]): FaunaActor {
  const root = new T.Group();
  root.name = 'Authored reef shark (submerged body)';
  root.scale.setScalar(scale);
  parent.add(root);

  root.name='Single shark dorsal fin and surface wake';
  const finMat=material(owner,0x344f5b,{roughness:.86});
  const shape=new T.Shape();shape.moveTo(-.20,0);shape.quadraticCurveTo(-.06,.09,.01,.33);shape.quadraticCurveTo(.06,.13,.22,0);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:false,curveSegments:12});owner.geometries.push(geo);root.add(new T.Mesh(geo,finMat));
  const wake=new T.Group();root.add(wake);
  const wakeMat=basicMaterial(owner,0xc0e4df,{transparent:true,opacity:.44,depthWrite:false});
  for(let i=0;i<3;i++){
    const points=[new T.Vector3(.19,-.015,.03),new T.Vector3(-.05-i*.10,-.023,.03),new T.Vector3(-.38-i*.10,-.045-i*.016,.03)];
    const g=new T.BufferGeometry().setFromPoints(points);owner.geometries.push(g);const mat=new T.LineBasicMaterial({color:0xc5e6df,transparent:true,opacity:.45-i*.09});owner.materials.push(mat);wake.add(new T.Line(g,mat));
  }
  return{root,kind:'reef-shark',update(time){const progress=.5+.5*Math.sin(time*.045+phase);root.position.copy(anchor(range[0]+(range[1]-range[0])*progress,v+Math.sin(time*.45)*.001,.74));root.rotation.y=Math.cos(time*.045+phase)>=0?0:Math.PI;wake.scale.y=1+Math.sin(time*1.3)*.10;}};
}

function makeLimbSegment(owner: Owner, parent: T.Object3D, fur: T.Material, length: number, radius: number, position: Vec3): T.Mesh {
  return cylinder(owner, parent, fur, radius * 0.88, radius, length, position, 8);
}

function makeKangaroo(owner: Owner, parent: T.Object3D, anchor: FaunaAnchor, u: number, v: number, phase: number): FaunaActor {
  const root = new T.Group();
  root.name = 'Authored Snapper Rocks kangaroo';
  root.scale.setScalar(0.72);
  parent.add(root);
  const fur = material(owner, 0x9a6748, {roughness: 0.91});
  const belly = material(owner, 0xd6a778, {roughness: 0.88});
  const dark = material(owner, 0x3b2824, {roughness: 0.84});
  const noseMat = material(owner, 0x2b2023, {roughness: 0.56});

  // A roo silhouette is carried by the large rear haunches and a narrow,
  // upright chest.  Keeping these as separate masses avoids the round bear
  // shape the first pass produced when viewed at the small stage scale.
  sphere(owner, root, fur, [0.27, 0.23, 0.16], [-0.14, 0.40, 0]);
  sphere(owner, root, fur, [0.19, 0.34, 0.13], [-0.01, 0.63, 0]);
  sphere(owner, root, belly, [0.135, 0.25, 0.022], [0.085, 0.53, 0.125]);
  const neck = new T.Group();
  neck.position.set(0.10, 0.86, 0);
  root.add(neck);

  const head = new T.Group();
  head.position.set(0.08, 0.18, 0);
  neck.add(head);
  sphere(owner, head, fur, [0.17, 0.17, 0.13], [0.04, 0.04, 0]);
  // The long muzzle projects forward in profile and ends in a dark nose.
  sphere(owner, head, belly, [0.17, 0.065, 0.082], [0.19, -0.005, 0.035]);
  sphere(owner, head, noseMat, [0.047, 0.038, 0.042], [0.355, -0.005, 0.04]);
  for (const side of [-1, 1] as const) {
    const ear = cone(owner, head, fur, 0.060, 0.34, [-0.015, 0.29, side * 0.072], 7);
    ear.rotation.z = side * 0.11;
    eye(owner, head, [0.135, 0.105, side * 0.122]);
  }
  // Small forearms held in front of the chest, with independent shoulder pivots.
  const arms: T.Group[] = [];
  for (const side of [-1, 1] as const) {
    const arm = new T.Group();
    arm.position.set(0.10, 0.72, side * 0.105);
    root.add(arm);
    makeLimbSegment(owner, arm, fur, 0.18, 0.040, [0.045, -0.08, 0]);
    const forearm = new T.Group();
    forearm.position.set(0.072, -0.15, 0);
    arm.add(forearm);
    makeLimbSegment(owner, forearm, fur, 0.15, 0.033, [0.045, -0.07, 0]);
    sphere(owner, forearm, dark, [0.045, 0.030, 0.035], [0.090, -0.15, 0]);
    arms.push(arm);
  }
  // Powerful articulated hind legs: a heavy thigh, long shin, and long foot
  // are kept visibly separate so the hop reads at normal viewport scale.
  const legs: T.Group[] = [];
  for (const side of [-1, 1] as const) {
    const leg = new T.Group();
    leg.position.set(-0.15, 0.35, side * 0.105);
    root.add(leg);
    sphere(owner, leg, fur, [0.17, 0.23, 0.14], [0.01, -0.06, 0]);
    const shin = new T.Group();
    shin.position.set(0.02, -0.23, 0);
    leg.add(shin);
    makeLimbSegment(owner, shin, fur, 0.36, 0.052, [0.10, -0.17, 0]);
    box(owner, shin, dark, [0.30, 0.055, 0.085], [0.23, -0.36, 0]);
    legs.push(leg);
  }

  // A heavy, tapering tail braces the haunches and gives the side view a
  // strong counterline.  Each segment is a separate pivot for idle sway.
  const tail = new T.Group();
  tail.position.set(-0.34, 0.43, 0);
  root.add(tail);
  let tailParent: T.Object3D = tail;
  for (let i = 0; i < 5; i += 1) {
    const segment = new T.Group();
    segment.position.set(i === 0 ? 0 : -0.22, i === 0 ? 0 : -0.13, 0);
    tailParent.add(segment);
    const tailPart = makeLimbSegment(owner, segment, fur, 0.39 - i * 0.062, 0.095 - i * 0.016, [0, -0.18, 0]);
    tailPart.rotation.z = -0.34 - i * 0.055;
    tailParent = segment;
  }
  return {
    root,
    kind: 'kangaroo',
    update(time) {
      const cycle = Math.sin(time * 2.65 + phase);
      const hop = Math.max(0, cycle);
      root.position.copy(anchor(u + Math.sin(time * 0.42 + phase) * 0.008, v, 0.86));
      // Lift the whole actor above the fixed lower-right navigation strip;
      // the long feet otherwise extend below the depth anchor at this scale.
      root.position.y += 0.18 + hop * 0.16;
      root.rotation.z = cycle * 0.06;
      neck.rotation.z = -cycle * 0.07;
      head.rotation.z = -cycle * 0.05;
      arms.forEach((arm, index) => {
        arm.rotation.z = (index === 0 ? -1 : 1) * (0.14 + hop * 0.26);
        arm.rotation.x = Math.sin(time * 2.1 + phase + index) * 0.08;
      });
      legs.forEach((leg, index) => {
        leg.rotation.z = (index === 0 ? -1 : 1) * (0.17 + hop * 0.30);
        leg.rotation.x = Math.sin(time * 2.65 + phase + index * Math.PI) * 0.08;
      });
      tail.rotation.z = -0.08 + cycle * 0.07;
      tail.rotation.y = Math.sin(time * 1.5 + phase) * 0.08;
    },
  };
}

type DolphinParts = { model: T.Group; splash: T.Group; tail: T.Group; pectorals: T.Mesh[] };

function makeDolphin(owner: Owner, parent: T.Object3D, anchor: FaunaAnchor, u: number, v: number, phase: number, scale: number): FaunaActor {
  const root = new T.Group();
  root.name = 'Authored Teahupoo spinner dolphin';
  root.scale.setScalar(scale);
  parent.add(root);
  const model = new T.Group();
  root.add(model);
  const bodyMat = material(owner, 0x5f8f9f, {roughness: 0.61});
  const bellyMat = material(owner, 0xb5d0cb, {roughness: 0.72});
  const finMat = material(owner, 0x3b6f80, {roughness: 0.68});
  const darkMat = material(owner, 0x18323c, {roughness: 0.55});
  sphere(owner, model, bodyMat, [0.42, 0.14, 0.115], [0, 0.10, 0]);
  sphere(owner, model, bellyMat, [0.30, 0.07, 0.095], [0.02, 0.055, 0.055]);
  sphere(owner, model, bodyMat, [0.16, 0.17, 0.14], [0.30, 0.14, 0]);
  const beak = cone(owner, model, bodyMat, 0.058, 0.31, [0.52, 0.11, 0], 8);
  beak.rotation.z = -Math.PI / 2;
  const melon = sphere(owner, model, bodyMat, [0.13, 0.11, 0.12], [0.29, 0.25, 0]);
  melon.rotation.z = -0.16;
  triangle(owner, model, finMat, 0.16, 0.23, 0.04, [-0.02, 0.28, 0]);
  const pectorals: T.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const pectoral = triangle(owner, model, finMat, 0.26, 0.075, 0.035, [0.10, 0.05, side * 0.14]);
    pectoral.rotation.x = side * 0.72;
    pectorals.push(pectoral);
    eye(owner, model, [0.38, 0.20, side * 0.105]);
  }
  const tail = new T.Group();
  tail.position.set(-0.39, 0.10, 0);
  model.add(tail);
  cylinder(owner, tail, bodyMat, 0.055, 0.075, 0.22, [-0.10, 0, 0], 8).rotation.z = Math.PI / 2;
  triangle(owner, tail, finMat, 0.24, 0.11, 0.035, [-0.22, 0.055, 0]);
  const lowerFluke = triangle(owner, tail, finMat, 0.24, 0.11, 0.035, [-0.22, -0.055, 0]);
  lowerFluke.rotation.z = Math.PI;
  const splash = new T.Group();
  splash.name = 'Dolphin splash ring';
  root.add(splash);
  const splashMat = basicMaterial(owner, 0xe5f4e7, {transparent: true, opacity: 0.60, depthWrite: false});
  const ring = torus(owner, splash, splashMat, 0.18, 0.012, [0, 0, 0]);
  ring.rotation.x = Math.PI / 2;
  const droplets: T.Mesh[] = [];
  for (let i = 0; i < 7; i += 1) {
    const angle = i / 7 * TWO_PI;
    const droplet = sphere(owner, splash, splashMat, [0.018, 0.045, 0.018], [Math.cos(angle) * 0.20, 0.02 + (i % 2) * 0.035, Math.sin(angle) * 0.11]);
    droplets.push(droplet);
  }
  const parts: DolphinParts = {model, splash, tail, pectorals};
  return {
    root,
    kind: 'spinner-dolphin',
    update(time) {
      const cycle=((time*.13+phase*.18)%1+1)%1,air=cycle/.38;
      const leap=air<1?Math.sin(air*Math.PI):0;
      parts.model.visible=air<1;parts.model.position.y=leap*1.25;
      root.position.copy(anchor(u + Math.sin(time * 0.18 + phase) * 0.026, v, 0.80));
      
      parts.model.rotation.z = .9-air*1.8;parts.model.rotation.x=air*Math.PI*4;
      parts.model.rotation.y = Math.sin(time * 0.42 + phase) * 0.14;
      parts.tail.rotation.y = Math.sin(time * 5.2 + phase) * 0.34;
      parts.pectorals.forEach((pectoral, index) => {
        pectoral.rotation.z = (index === 0 ? -1 : 1) * (0.12 + leap * 0.22);
      });
      const splashAmount = air<1?1-Math.min(1,leap*2):Math.max(0,1-(cycle-.38)*12);parts.splash.visible=splashAmount>.02;
      parts.splash.scale.setScalar(0.72 + splashAmount * 0.75);
      parts.splash.position.y = 0;
      parts.splash.visible = splashAmount > 0.03;
      droplets.forEach((droplet, index) => {
        droplet.position.y = 0.02 + splashAmount * (0.035 + (index % 3) * 0.018);
      });
    },
  };
}

type TigerLeg = {root: T.Group; shin: T.Group};

function makeTiger(owner: Owner, parent: T.Object3D, anchor: FaunaAnchor, u: number, v: number, phase: number): FaunaActor {
  const root = new T.Group();
  root.name = 'Authored HTs Sumatran tiger';
  root.scale.setScalar(0.70);
  parent.add(root);
  const orange = material(owner, 0xc67a3b, {roughness: 0.91});
  const belly = material(owner, 0xe2b27b, {roughness: 0.89});
  const stripe = material(owner, 0x241a1a, {roughness: 0.90});
  const white = material(owner, 0xf2dfc2, {roughness: 0.86});
  const nose = material(owner, 0x3c2525, {roughness: 0.62});
  sphere(owner, root, orange, [0.46, 0.20, 0.18], [0, 0.43, 0]);
  sphere(owner, root, belly, [0.34, 0.095, 0.145], [0.05, 0.37, 0.10]);
  const head = new T.Group();
  head.position.set(0.38, 0.50, 0);
  root.add(head);
  sphere(owner, head, orange, [0.20, 0.19, 0.17]);
  sphere(owner, head, white, [0.12, 0.095, 0.11], [0.13, -0.01, 0.095]);
  sphere(owner, head, nose, [0.045, 0.035, 0.035], [0.22, 0.00, 0.12]);
  for (const side of [-1, 1] as const) {
    const ear = cone(owner, head, orange, 0.075, 0.14, [-0.06, 0.17, side * 0.11], 6);
    ear.rotation.z = side * 0.18;
    sphere(owner, head, nose, [0.035, 0.035, 0.012], [-0.06, 0.17, side * 0.112]);
    eye(owner, head, [0.12, 0.07, side * 0.145]);
  }
  // Seven visible side stripes and small forehead stripes establish tiger identity.
  for (let i = 0; i < 7; i += 1) {
    const stripeMesh = box(owner, root, stripe, [0.045, 0.23 - (i % 2) * 0.025, 0.025], [-0.30 + i * 0.095, 0.47 + (i % 2) * 0.012, 0.175]);
    stripeMesh.rotation.z = (i % 2 === 0 ? -1 : 1) * 0.24;
    const otherSide = stripeMesh.clone();
    otherSide.material = stripe;
    otherSide.position.z = -0.175;
    root.add(otherSide);
  }
  for (let i = 0; i < 3; i += 1) {
    const brow = box(owner, head, stripe, [0.035, 0.11, 0.025], [-0.02 + i * 0.05, 0.12, 0.15]);
    brow.rotation.z = 0.2;
  }
  const legs: TigerLeg[] = [];
  for (const x of [-0.25, 0.23] as const) {
    for (const side of [-1, 1] as const) {
      const leg = new T.Group();
      leg.position.set(x, 0.34, side * 0.105);
      root.add(leg);
      makeLimbSegment(owner, leg, orange, 0.24, 0.055, [0, -0.12, 0]);
      const shin = new T.Group();
      shin.position.set(0, -0.23, 0);
      leg.add(shin);
      makeLimbSegment(owner, shin, orange, 0.22, 0.043, [0.015, -0.11, 0]);
      box(owner, shin, nose, [0.105, 0.045, 0.075], [0.045, -0.225, 0]);
      legs.push({root: leg, shin});
    }
  }
  const tail = new T.Group();
  tail.position.set(-0.43, 0.45, 0);
  root.add(tail);
  const tailSegments: T.Group[] = [];
  for (let i = 0; i < 4; i += 1) {
    const segment = new T.Group();
    segment.position.set(i === 0 ? 0 : -0.16, i === 0 ? 0 : -0.04, 0);
    tail.add(segment);
    const part = makeLimbSegment(owner, segment, orange, 0.24 - i * 0.035, 0.055 - i * 0.009, [0, -0.11, 0]);
    part.rotation.z = -0.65 + i * 0.08;
    tailSegments.push(segment);
  }
  return {
    root,
    kind: 'sumatran-tiger',
    update(time) {
      const walk = Math.sin(time * 2.15 + phase);
      root.position.copy(anchor(u + Math.sin(time * 0.16 + phase) * 0.018, v, 0.88));
      root.rotation.y = Math.sin(time * 0.58 + phase) * 0.08;
      head.rotation.z = Math.sin(time * 2.15 + phase) * 0.025;
      legs.forEach((leg, index) => {
        const stride = Math.sin(time * 2.15 + phase + (index % 2) * Math.PI);
        leg.root.rotation.z = stride * 0.17;
        leg.shin.rotation.z = -stride * 0.22;
      });
      tail.rotation.z = walk * 0.16;
      tailSegments.forEach((segment, index) => { segment.rotation.y = walk * (0.08 + index * 0.025); });
    },
  };
}

type SmokePuff = {mesh: T.Mesh; phase: number; baseX: number; baseY: number; size: number};

function makeSmoke(owner: Owner, parent: T.Object3D, anchor: FaunaAnchor, u: number, v: number): FaunaActor {
  const root = new T.Group();
  root.name = 'Authored HTs warung smoke';
  parent.add(root);
  const smoke = basicMaterial(owner, 0xffe4c2, {transparent: true, opacity: 0.19, depthWrite: false});
  const puffs: SmokePuff[] = [];
  for (let i = 0; i < 6; i += 1) {
    const mesh = sphere(owner, root, smoke, [0.12, 0.10, 0.075], [0, 0, 0]);
    puffs.push({mesh, phase: i * 0.83, baseX: Math.sin(i * 2.7) * 0.07, baseY: i * 0.14, size: 0.13 - i * 0.012});
  }
  return {
    root,
    kind: 'warung-smoke',
    update(time) {
      root.position.copy(anchor(u, v, 0.60));
      puffs.forEach((puff) => {
        const age = (time * 0.12 + puff.phase / TWO_PI) % 1;
        puff.mesh.position.set(puff.baseX + Math.sin(time * 0.72 + puff.phase) * 0.055 + age * 0.10, puff.baseY + age * 0.52, 0);
        const size = puff.size * (0.68 + age * 0.72);
        puff.mesh.scale.set(size * 1.1, size, size * 0.72);
      });
      root.rotation.z = Math.sin(time * 0.50) * 0.08;
    },
  };
}

type Bird = {root: T.Group; wingL: T.Group; wingR: T.Group; u: number; v: number; dir: number; phase: number};

function sweptWing(owner: Owner, parent: T.Object3D, side: number, wingMaterial: T.Material): T.Group {
  const wing = new T.Group();
  wing.position.set(side * 0.075, 0.035, 0.015);
  parent.add(wing);
  // A continuous swept membrane gives the wing a feathered leading edge and
  // long tapered trailing edge at the small broadcast scale of the plates.
  const vertices: number[] = [];
  const sections = 14;
  const point = (section: number, edge: number) => {
    const t = section / sections;
    return new T.Vector3(
      side * t * 0.82,
      Math.sin(t * Math.PI) * 0.055,
      0.10 - t * t * 0.50 - edge * (0.24 * Math.sin((t * 0.88 + 0.08) * Math.PI)),
    );
  };
  for (let section = 0; section < sections; section += 1) {
    const a = point(section, 0);
    const b = point(section, 1);
    const c = point(section + 1, 1);
    const d = point(section + 1, 0);
    vertices.push(...a.toArray(), ...b.toArray(), ...d.toArray(), ...d.toArray(), ...b.toArray(), ...c.toArray());
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  owner.geometries.push(geometry);
  const mesh = new T.Mesh(geometry, wingMaterial);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  wing.add(mesh);
  // Short feather tips keep the swept wing from reading as a toy aircraft.
  const featherMaterial = material(owner, 0x385d55, {roughness: 0.82});
  for (let feather = 0; feather < 5; feather += 1) {
    const tip = triangle(owner, wing, featherMaterial, 0.105 - feather * 0.011, 0.055, 0.022, [side * (0.52 + feather * 0.065), 0.012, -0.24 - feather * 0.045]);
    tip.rotation.z = side * (0.17 + feather * 0.025);
    tip.rotation.y = side * 0.20;
  }
  return wing;
}

function makeBird(owner: Owner, parent: T.Object3D, anchor: FaunaAnchor, u: number, v: number, dir: number, phase: number, palette: [number, number]): FaunaActor {
  const root = new T.Group();
  root.name = 'Authored flying tropical bird';root.scale.setScalar(.62);
  parent.add(root);
  const bodyMat = material(owner, palette[0], {roughness: 0.74});
  const wingMat = material(owner, palette[1], {roughness: 0.78});wingMat.side=T.DoubleSide;
  const beakMat = material(owner, 0xd89a43, {roughness: 0.69});
  const tailMat = material(owner, 0x2e5d55, {roughness: 0.78});
  sphere(owner, root, bodyMat, [0.12, 0.075, 0.20], [0, 0, 0]);
  sphere(owner, root, bodyMat, [0.075, 0.070, 0.075], [0.02, 0.06, 0.18]);
  const beak = cone(owner, root, beakMat, 0.038, 0.12, [0.02, 0.055, 0.265], 6);
  beak.rotation.x = Math.PI / 2;
  for (const side of [-1, 1] as const) eye(owner, root, [side * 0.055, 0.084, 0.205]);
  const wingL = sweptWing(owner, root, -1, wingMat);
  const wingR = sweptWing(owner, root, 1, wingMat);
  // Forked tail feathers are separate so the silhouette remains legible while
  // the two wing pivots provide the only animated joints.
  const tailL = triangle(owner, root, tailMat, 0.12, 0.16, 0.035, [-0.055, -0.02, -0.22]);
  const tailR = triangle(owner, root, tailMat, 0.12, 0.16, 0.035, [0.055, -0.02, -0.22]);
  tailL.rotation.z = -0.20;
  tailR.rotation.z = 0.20;
  const bird: Bird = {root, wingL, wingR, u, v, dir, phase};
  return {
    root,
    kind: 'tropical-bird',
    update(time) {
      const progress = (bird.u + bird.dir * time * 0.065) % 1;
      const wrapped = progress < 0 ? progress + 1 : progress;
      root.position.copy(anchor(wrapped, bird.v + Math.sin(time * 0.88 + bird.phase) * 0.018, 0.18));
      root.rotation.y = bird.dir > 0 ? Math.PI/2 : -Math.PI/2;
      root.rotation.z = Math.sin(time * 0.62 + bird.phase) * 0.08;
      const flap = 0.22 + 0.34 * (0.5 + 0.5 * Math.sin(time * 7.2 + bird.phase));
      bird.wingL.rotation.z = -flap;
      bird.wingR.rotation.z = flap;
    },
  };
}

function makeFisherman(owner:Owner,parent:T.Object3D,anchor:FaunaAnchor,u:number,v:number):FaunaActor{
 const root=new T.Group();root.name='Fishing rod attached to licensed fisherman hand';parent.add(root);
 const rodMat=material(owner,0x49392b,{roughness:.8});
 const rod=cylinder(owner,root,rodMat,.012,.021,1.3,[-.28,.58,0],8);rod.rotation.z=.45;
 const points=[new T.Vector3(-.56,1.16,0),new T.Vector3(-1.1,.82,.02),new T.Vector3(-1.7,.15,.03)];
 const geo=new T.BufferGeometry().setFromPoints(points);owner.geometries.push(geo);const mat=new T.LineBasicMaterial({color:0xebdfbd,transparent:true,opacity:.72});owner.materials.push(mat);root.add(new T.Line(geo,mat));
 return{root,kind:'local-fisherman-cast',update(time){root.position.copy(anchor(u,v,.88));root.rotation.z=Math.sin(time*.9)*.045;}};
}

function createActorList(owner: Owner, root: T.Group, scene: ArcadeStageFaunaScene, anchor: FaunaAnchor): FaunaActor[] {
  switch (scene) {
    case 'cloudbreak':
      return [
        makeShark(owner, root, anchor, 0.43, 0.43, 0.0, 0.48, [0.10, 0.52]),
        makeFisherman(owner, root, anchor, 0.76, 0.79),
      ];
    case 'jbay':
      return [makeShark(owner, root, anchor, 0.55, 0.51, 1.2, 0.48, [0.12, 0.40])];
    case 'snapper':
      // Keep the roo in the open foreground pocket between the bike and the
      // reclining surfer; its feet stay above the fixed lower-right controls.
      return [makeKangaroo(owner, root, anchor, 0.67, 0.915, 1.3)];
    case 'hts':
      return [
        makeSmoke(owner, root, anchor, 0.80, 0.33),
        makeTiger(owner, root, anchor, 0.90, 0.94, 0.6),
        makeBird(owner, root, anchor, 0.12, 0.15, 1, 0.0, [0xd46d4e, 0xf0c15a]),
        makeBird(owner, root, anchor, 0.42, 0.11, 1, 1.91, [0x3d8b83, 0xe3c052]),
        makeBird(owner, root, anchor, 0.73, 0.18, -1, 3.82, [0x8450a2, 0xde7658]),
      ];
    case 'teahupoo':
      return [
        makeDolphin(owner, root, anchor, 0.72, 0.55, 0.8, 0.76),
        makeDolphin(owner, root, anchor, 0.84, 0.58, 3.2, 0.62),
      ];
  }
}

/**
 * Mount the requested fauna under `options.parent` and drive it from the
 * caller's existing animation clock.  Passing `playing=false` freezes every
 * actor, including smoke, splashes, and wing/flipper cycles.
 */
export function createArcadeStageFauna(options: ArcadeStageFaunaOptions): ArcadeStageFauna {
  const {scene, parent, anchor} = options;
  const owner: Owner = {geometries: [], materials: []};
  const root = new T.Group();
  root.name = `${scene} requested authored fauna`;
  root.renderOrder = 4;
  parent.add(root);
  const actors = createActorList(owner, root, scene, anchor);
  if(scene!=='hts')for(let i=0;i<3;i++)actors.push(makeBird(owner,root,anchor,.18+i*.29,.12+i*.045,i===2?-1:1,i*1.91,[0xd4d8cd,0x495855]));
  actors.forEach(actor=>actor.update(0));
  let disposed = false;
  let lastTime = 0;
  return {
    root,
    actors,
    update(time, playing = true) {
      if (disposed || !playing) return;
      lastTime = time;
      actors.forEach((actor) => actor.update(time));
    },
    diagnostics() {
      return {scene, kinds: actors.map((actor) => actor.kind), actorCount: actors.length, animated: lastTime !== 0};
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      owner.geometries.forEach((geometry) => geometry.dispose());
      owner.materials.forEach((materialValue) => materialValue.dispose());
    },
  };
}
