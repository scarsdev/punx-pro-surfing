import * as T from 'three';

/** Normalized bounds are deliberately narrow so the pass cannot wash over the plate. */
export const SNAPPER_LIP_ARC = {uMin: 0.55, uMax: 0.95, vMin: 0.40, vMax: 0.48} as const;
/** The broad right-hand tube mist is still bounded to the cleaned barrel. */
export const SNAPPER_TUBE_MIST = {uMin: 0.73, uMax: 0.98, vMin: 0.40, vMax: 0.57} as const;
export const SNAPPER_SAFE_WASH = {uMin: 0.01, uMax: 0.16, vMin: 0.77, vMax: 0.86} as const;

export type SnapperWaterEffectsOptions = {
  width: number;
  height: number;
  depthAt: (u: number, v: number) => number;
  waterMask: (u: number, v: number) => number;
  /** Excludes the baked crowd and rock silhouettes from transparent overlays. */
  staticMask: (u: number, v: number) => number;
  /** Bounded lower-left wash strip; the caller supplies its baked-people exclusions. */
  washMask: (u: number, v: number) => number;
};

export type SnapperWaterEffects = {
  root: T.Group;
  update: (time: number, playing?: boolean) => void;
  diagnostics: () => {
    lipDroplets: number;
    lipWisps: number;
    tubeClouds: number;
    tubeStreaks: number;
    tubeDroplets: number;
    washLines: number;
    washGlints: number;
    spitPhase: number;
    spitOpacity: number;
    paused: boolean;
    time: number;
  };
  dispose: () => void;
};

type Owner = {geometries: T.BufferGeometry[]; materials: T.Material[]; textures: T.Texture[]};
type Droplet = {mesh: T.Mesh; u: number; v: number; phase: number; size: number; speed: number};
type Wisp = {mesh: T.Mesh; u: number; v: number; phase: number; size: number};
type TubeCloud = {mesh: T.Mesh; u: number; v: number; phase: number; sizeX: number; sizeY: number; speed: number; drift: number; rise: number; opacity: number};
type TubeStreak = {mesh: T.Mesh; u: number; v: number; phase: number; sizeX: number; sizeY: number; speed: number; rise: number; opacity: number};
type TubeDroplet = {mesh: T.Mesh; u: number; v: number; phase: number; size: number; speed: number; lift: number};
type TubeMist = {clouds: TubeCloud[]; streaks: TubeStreak[]; droplets: TubeDroplet[]};
type TubeVeil = {mesh: T.Mesh; material: T.ShaderMaterial};
type WashLine = {mesh: T.Mesh; u0: number; u1: number; v: number; phase: number};
type WashGlint = {mesh: T.Mesh; u: number; v: number; phase: number; size: number};
type SpitBurst = {meshes: T.Mesh[]; sourceU: number; sourceV: number; targetU: number; targetV: number};

const TAU = Math.PI * 2;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const seeded = (index: number, salt: number): number => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

function softMask(owner: Owner): T.DataTexture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const dx = ((x + 0.5) / size) * 2 - 1;
      const dy = ((y + 0.5) / size) * 2 - 1;
      const alpha = Math.max(0, 1 - dx * dx - dy * dy);
      data[index] = data[index + 1] = data[index + 2] = 255;
      data[index + 3] = Math.round(alpha * alpha * 255);
    }
  }
  const texture = new T.DataTexture(data, size, size, T.RGBAFormat);
  texture.needsUpdate = true;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  owner.textures.push(texture);
  return texture;
}

function basic(owner: Owner, color: number, opacity: number, blending: T.Blending = T.NormalBlending): T.MeshBasicMaterial {
  const result = new T.MeshBasicMaterial({color, transparent: true, opacity, depthWrite: false, blending, toneMapped: false});
  result.alphaTest = 0.01;
  result.side = T.DoubleSide;
  owner.materials.push(result);
  return result;
}

function mesh(owner: Owner, parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, name: string): T.Mesh {
  owner.geometries.push(geometry);
  const result = new T.Mesh(geometry, material);
  result.name = name;
  result.frustumCulled = false;
  parent.add(result);
  return result;
}

function world(options: SnapperWaterEffectsOptions, u: number, v: number, depthBias: number): T.Vector3 {
  const x = clamp(u, 0.005, 0.995);
  const y = clamp(v, 0.005, 0.995);
  const z = options.depthAt(x, y) + depthBias;
  const distance = options.height / 2 / Math.tan(T.MathUtils.degToRad(20));
  const perspective = (distance - z) / distance;
  return new T.Vector3((x - 0.5) * options.width * perspective, (0.5 - y) * options.height * perspective, z);
}

function place(options: SnapperWaterEffectsOptions, object: T.Object3D, u: number, v: number, depthBias: number): void {
  object.position.copy(world(options, u, v, depthBias));
}

function lipPoint(index: number, count: number): {u: number; v: number} {
  const t = index / Math.max(1, count - 1);
  // This follows the cleaned barrel's visible crest: lower shoulder, crown,
  // then the high right lip.  It avoids the old straight diagonal plume.
  const points = [[0.55, 0.414], [0.69, 0.402], [0.82, 0.419], [0.95, 0.474]] as const;
  const scaled = t * (points.length - 1);
  const segment = Math.min(points.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  const a = points[segment];
  const b = points[segment + 1];
  return {u: a[0] + (b[0] - a[0]) * local, v: a[1] + (b[1] - a[1]) * local + Math.sin(t * Math.PI) * 0.004};
}

function tubePoint(index: number, count: number): {u: number; v: number} {
  // The tube starts at the crown and follows the visible flattened lip.  A
  // small deterministic offset keeps the layers from reading as a row.
  const t = 0.44 + (index / Math.max(1, count - 1)) * 0.56;
  const point = lipPoint(Math.round(t * 99), 100);
  return {
    u: clamp(point.u + seeded(index, 2.1) * 0.026, SNAPPER_TUBE_MIST.uMin, SNAPPER_TUBE_MIST.uMax),
    v: clamp(point.v + (seeded(index, 3.7) - 0.5) * 0.035, SNAPPER_TUBE_MIST.vMin, SNAPPER_TUBE_MIST.vMax),
  };
}

function overlayVisible(options: SnapperWaterEffectsOptions, u: number, v: number, radiusU = 0, radiusV = 0, threshold = 0.30): boolean {
  // Check the footprint as well as the centre.  Broad puffs otherwise paint
  // over a baked spectator even when their centre happens to be in water.
  const samples = [[0, 0], [-0.65, -0.45], [0.65, -0.45], [-0.65, 0.45], [0.65, 0.45]] as const;
  return samples.every(([du, dv]) => options.staticMask(
    clamp(u + du * radiusU, 0.005, 0.995),
    clamp(v + dv * radiusV, 0.005, 0.995),
  ) < threshold);
}

function createLipSpray(owner: Owner, root: T.Group, options: SnapperWaterEffectsOptions): {droplets: Droplet[]; wisps: Wisp[]} {
  const layer = new T.Group();
  layer.name = 'Snapper right-barrel lip mist';
  root.add(layer);
  const mask = softMask(owner);
  const dropletBase = basic(owner, 0xe4f8f3, 0.46, T.AdditiveBlending);
  dropletBase.map = mask;
  const dropletGeometry = new T.PlaneGeometry(1, 1);
  const droplets: Droplet[] = [];
  for (let index = 0; index < 68; index += 1) {
    const point = lipPoint(index % 34, 34);
    const lane = Math.floor(index / 34);
    const spread = ((index * 0.6180339887) % 1 - 0.5) * 0.018;
    const u = clamp(point.u + spread + lane * 0.006, SNAPPER_LIP_ARC.uMin - 0.02, SNAPPER_LIP_ARC.uMax + 0.03);
    const v = clamp(point.v + ((index * 0.173) % 1 - 0.5) * 0.028, SNAPPER_LIP_ARC.vMin, SNAPPER_LIP_ARC.vMax);
    const material = dropletBase.clone();
    owner.materials.push(material);
    const droplet = mesh(owner, layer, dropletGeometry, material, 'Snapper fading lip-spray droplet');
    droplets.push({mesh: droplet, u, v, phase: (index * 0.371) % 1, size: 0.014 + (index % 5) * 0.003, speed: 0.54 + (index % 7) * 0.036});
  }
  const wispBase = basic(owner, 0xd3f4ec, 0.26, T.AdditiveBlending);
  wispBase.map = mask;
  const wispGeometry = new T.PlaneGeometry(1, 1);
  const wisps: Wisp[] = [];
  for (let index = 0; index < 20; index += 1) {
    const point = lipPoint(index, 20);
    const material = wispBase.clone();
    owner.materials.push(material);
    const wisp = mesh(owner, layer, wispGeometry, material, 'Snapper swept lip-spray wisp');
    wisps.push({mesh: wisp, u: point.u, v: point.v, phase: index * 0.91, size: 0.24 + (index % 4) * 0.045});
  }
  return {droplets, wisps};
}

function createTubeVeil(owner: Owner, root: T.Group, options: SnapperWaterEffectsOptions): TubeVeil {
  const layer = new T.Group();
  layer.name = 'Snapper continuous barrel mist veil';
  root.add(layer);
  const uMin = 0.68;
  const uMax = 0.98;
  const vMin = 0.27;
  const vMax = 0.44;
  const centerU = (uMin + uMax) * 0.5;
  const centerV = (vMin + vMax) * 0.5;
  const depthBias = 0.072;
  const distance = options.height / 2 / Math.tan(T.MathUtils.degToRad(20));
  const perspective = (distance - (options.depthAt(centerU, centerV) + depthBias)) / distance;
  const geometry = new T.PlaneGeometry((uMax - uMin) * options.width * perspective, (vMax - vMin) * options.height * perspective);
  const material = new T.ShaderMaterial({
    uniforms: {time: {value: 0}},
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    toneMapped: false,
    vertexShader: `varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time;varying vec2 vUv;
float hash21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float value=0.;float amplitude=.56;for(int octave=0;octave<3;octave++){value+=noise2(p)*amplitude;p=p*2.03+vec2(17.1,-9.4);amplitude*=.5;}return value;}
void main(){
 vec2 uv=vUv;
 // Subtracting time makes the clustered features travel right and upward.
 vec2 flow=uv*vec2(3.2,2.15)-vec2(time*.20,time*.32);
 float broad=fbm(flow);
 float detail=fbm(flow*1.85+vec2(3.7,-1.8));
 float billow=smoothstep(.22,.58,broad)*(.66+.34*detail);
 vec2 centered=(uv-vec2(.54,.38))*vec2(1.10,1.15);
 float softEdge=1.-smoothstep(.54,.96,length(centered));
 float edgeFade=smoothstep(0.,.12,uv.x)*(1.-smoothstep(.88,1.,uv.x))*smoothstep(0.,.10,uv.y)*(1.-smoothstep(.88,1.,uv.y));
 float base=pow(clamp(1.-uv.y,0.,1.),1.18);
 float ripple=.84+.16*noise2(flow*2.6+vec2(0.,time*.11));
 float alpha=softEdge*edgeFade*billow*mix(.25,.85,base)*ripple;
 gl_FragColor=vec4(vec3(.965,.985,.982),clamp(alpha*.86,0.,.65));
}`,
  });
  owner.materials.push(material);
  const veil = mesh(owner, layer, geometry, material, 'Snapper animated mist veil over dark ocean');
  veil.renderOrder = 8;
 place(options, veil, centerU, centerV, depthBias);
 return {mesh: veil, material};
}

function createTubeMist(owner: Owner, root: T.Group): TubeMist {
  const layer = new T.Group();
  layer.name = 'Snapper broad barrel tube mist';
  root.add(layer);
  const mask = softMask(owner);
  const geometry = new T.PlaneGeometry(1, 1);

  // Large, slow puffs give the barrel a readable silhouette at normal view.
  // They are layered with Normal blending so the tube remains visible below.
  const cloudBase = basic(owner, 0xf1fbf9, 0.16, T.NormalBlending);
  cloudBase.map = mask;
  const clouds: TubeCloud[] = [];
  for (let index = 0; index < 36; index += 1) {
    const point = tubePoint(index, 36);
    const interior = index % 5 === 0;
    const material = cloudBase.clone();
    owner.materials.push(material);
    const cloud = mesh(owner, layer, geometry, material, 'Snapper billowing barrel mist cloud');
    clouds.push({
      mesh: cloud,
      u: interior ? 0.78 + seeded(index, 15.5) * 0.14 : point.u,
      v: interior ? 0.49 + seeded(index, 16.1) * 0.040 : clamp(point.v - 0.006, SNAPPER_TUBE_MIST.vMin, 0.545),
      phase: seeded(index, 4.9),
      sizeX: interior ? 0.30 + seeded(index, 5.2) * 0.34 : 0.86 + seeded(index, 5.2) * 0.64,
      sizeY: interior ? 0.075 + seeded(index, 5.8) * 0.10 : 0.38 + seeded(index, 5.8) * 0.22,
      speed: 0.075 + seeded(index, 6.4) * 0.10,
      drift: interior ? 0.018 + seeded(index, 7.1) * 0.018 : 0.030 + seeded(index, 7.1) * 0.045,
      rise: interior ? 0.018 + seeded(index, 16.8) * 0.022 : 0.10 + seeded(index, 17.4) * 0.060,
      opacity: interior ? 0.065 + seeded(index, 7.8) * 0.045 : 0.12 + seeded(index, 7.8) * 0.12,
    });
  }

  // Mid-sized horizontal streaks bridge the puffs into a continuous windblown
  // veil rather than a set of isolated circular sprites.
  const streakBase = basic(owner, 0xeaf9f6, 0.16, T.NormalBlending);
  streakBase.map = mask;
  const streaks: TubeStreak[] = [];
  for (let index = 0; index < 52; index += 1) {
    const point = tubePoint(index, 52);
    const interior = index % 6 === 0;
    const material = streakBase.clone();
    owner.materials.push(material);
    const streak = mesh(owner, layer, geometry, material, 'Snapper windblown barrel mist streak');
    streaks.push({
      mesh: streak,
      u: interior ? 0.78 + seeded(index, 17.9) * 0.14 : point.u,
      v: interior ? 0.49 + seeded(index, 18.5) * 0.040 : clamp(point.v + (seeded(index, 8.4) - 0.5) * 0.024, SNAPPER_TUBE_MIST.vMin, 0.555),
      phase: seeded(index, 9.0),
      sizeX: interior ? 0.30 + seeded(index, 9.7) * 0.34 : 0.45 + seeded(index, 9.7) * 0.46,
      sizeY: interior ? 0.025 + seeded(index, 10.3) * 0.040 : 0.060 + seeded(index, 10.3) * 0.075,
      speed: 0.14 + seeded(index, 10.9) * 0.19,
      rise: interior ? 0.018 + seeded(index, 19.1) * 0.022 : 0.10 + seeded(index, 19.7) * 0.060,
      opacity: interior ? 0.075 + seeded(index, 11.6) * 0.055 : 0.10 + seeded(index, 11.6) * 0.10,
    });
  }

  // Fine spray is deliberately numerous and dim.  The feathered alpha map
  // keeps it reading as mist at 1x while avoiding hard bright beads.
  const dropletBase = basic(owner, 0xdff8f2, 0.23, T.NormalBlending);
  dropletBase.map = mask;
  const droplets: TubeDroplet[] = [];
  for (let index = 0; index < 112; index += 1) {
    const point = tubePoint(index, 112);
    const material = dropletBase.clone();
    owner.materials.push(material);
    const droplet = mesh(owner, layer, geometry, material, 'Snapper fine barrel spray droplet');
    droplets.push({
      mesh: droplet,
      u: point.u,
      v: clamp(point.v + (seeded(index, 12.2) - 0.5) * 0.032, SNAPPER_TUBE_MIST.vMin, SNAPPER_TUBE_MIST.vMax),
      phase: seeded(index, 12.9),
      size: 0.011 + seeded(index, 13.5) * 0.018,
      speed: 0.32 + seeded(index, 14.1) * 0.48,
      lift: 0.028 + seeded(index, 14.8) * 0.052,
    });
  }
  return {clouds, streaks, droplets};
}

function createWash(owner: Owner, root: T.Group, options: SnapperWaterEffectsOptions): {lines: WashLine[]; glints: WashGlint[]} {
  const layer = new T.Group();
  layer.name = 'Snapper safe rock-channel wash';
  root.add(layer);
  const mask = softMask(owner);
  const foamMaterial = basic(owner, 0xd9f2eb, 0.38, T.AdditiveBlending);
  foamMaterial.map = mask;
  const lines: WashLine[] = [];
  const rows = [0.775, 0.798, 0.821, 0.844];
  const columns = 24;
  for (let row = 0; row < rows.length; row += 1) {
    const v = rows[row];
    let start = -1;
    for (let column = 0; column <= columns; column += 1) {
      const u = SNAPPER_SAFE_WASH.uMin + (column / columns) * (SNAPPER_SAFE_WASH.uMax - SNAPPER_SAFE_WASH.uMin);
      const valid = column < columns && options.washMask(u, v) > 0.42;
      if (valid && start < 0) start = column;
      if ((!valid || column === columns) && start >= 0) {
        const end = column;
        if (end - start >= 1) {
          const u0 = SNAPPER_SAFE_WASH.uMin + (start / columns) * (SNAPPER_SAFE_WASH.uMax - SNAPPER_SAFE_WASH.uMin);
          const u1 = SNAPPER_SAFE_WASH.uMin + (end / columns) * (SNAPPER_SAFE_WASH.uMax - SNAPPER_SAFE_WASH.uMin);
          const geometry = new T.PlaneGeometry(Math.min((u1 - u0) * options.width, 0.10 * options.width), 0.018);
          const line = mesh(owner, layer, geometry, foamMaterial, 'Snapper repeated channel foam');
          place(options, line, (u0 + u1) * 0.5, v, 0.058);
          lines.push({mesh: line, u0, u1, v, phase: row * 1.41 + start * 0.19});
        }
        start = -1;
      }
    }
  }
  const glintMaterial = basic(owner, 0xe8fff8, 0.48, T.AdditiveBlending);
  glintMaterial.map = mask;
  const glints: WashGlint[] = [];
  for (let index = 0; index < 18; index += 1) {
    const u = 0.018 + ((index * 0.071) % 0.125);
    const v = 0.777 + ((index * 0.047) % 0.078);
    const geometry = new T.PlaneGeometry((0.035 + (index % 4) * 0.012) * options.width, 0.014);
    const glint = mesh(owner, layer, geometry, glintMaterial, 'Snapper channel wash glint');
    place(options, glint, u, v, 0.062);
    glints.push({mesh: glint, u, v, phase: index * 1.31, size: 0.035 + (index % 4) * 0.012});
  }
  return {lines, glints};
}

function createBarrelSpit(owner: Owner, root: T.Group): SpitBurst {
  const layer = new T.Group();
  layer.name = 'Snapper barrel spit six-second burst';
  root.add(layer);
  const mask = softMask(owner);
  const base = basic(owner, 0xe5fbf3, 0.66, T.AdditiveBlending);
  base.map = mask;
  const geometry = new T.PlaneGeometry(1, 1);
  const meshes: T.Mesh[] = [];
  for (let index = 0; index < 12; index += 1) {
    const material = base.clone();
    owner.materials.push(material);
    meshes.push(mesh(owner, layer, geometry, material, 'Snapper barrel spit mist plume'));
  }
  return {meshes, sourceU: 0.81, sourceV: 0.51, targetU: 0.69, targetV: 0.54};
}

/** Localized Snapper water motion. The caller owns the scene clock and mount. */
export function createSnapperWaterEffects(options: SnapperWaterEffectsOptions): SnapperWaterEffects {
  const owner: Owner = {geometries: [], materials: [], textures: []};
  const root = new T.Group();
  root.name = 'Snapper localized water motion';
  root.renderOrder = 7;
  const veil = createTubeVeil(owner, root, options);
  const lip = createLipSpray(owner, root, options);
  const tube = createTubeMist(owner, root);
  const wash = createWash(owner, root, options);
  const spit = createBarrelSpit(owner, root);
  let disposed = false;
  let paused = false;
  let time = 0;
  let spitPhase = 0;
  let spitOpacity = 0;
  const update = (nextTime: number, playing = true) => {
    if (disposed) return;
    paused = !playing;
    if (!playing) return;
    time = nextTime;
    veil.material.uniforms.time.value = time;
    lip.droplets.forEach((droplet) => {
      const age = (time * droplet.speed + droplet.phase) % 1;
      const point = {u: droplet.u + age * 0.035, v: droplet.v - age * (0.060 + 0.018 * Math.sin(droplet.phase * TAU))};
      const u = clamp(point.u, 0.52, 0.99);
      const v = clamp(point.v, 0.34, 0.52);
      place(options, droplet.mesh, u, v, 0.070);
      const fade = Math.sin(age * Math.PI);
      (droplet.mesh.material as T.MeshBasicMaterial).opacity = fade * 0.54;
      droplet.mesh.scale.set(droplet.size * (0.90 + fade * 0.70), droplet.size * (1.05 + fade * 1.25), 1);
      droplet.mesh.visible = age < 0.97 && options.staticMask(u, v) < 0.30;
    });
    lip.wisps.forEach((wisp) => {
      const age = (time * 0.21 + wisp.phase * 0.06) % 1;
      const u = clamp(wisp.u + age * 0.052, 0.52, 0.99);
      const v = clamp(wisp.v - age * 0.075 + Math.sin(time * 1.2 + wisp.phase) * 0.005, 0.34, 0.54);
      place(options, wisp.mesh, u, v, 0.074);
      (wisp.mesh.material as T.MeshBasicMaterial).opacity = Math.sin(age * Math.PI) * 0.34;
      wisp.mesh.scale.set(wisp.size * (1 + age * 1.5), 0.070 + age * 0.15, 1);
      wisp.mesh.rotation.z = -0.16 + Math.sin(time * 0.85 + wisp.phase) * 0.08;
      wisp.mesh.visible = options.staticMask(u, v) < 0.30;
    });
    tube.clouds.forEach((cloud) => {
      const age = (time * cloud.speed + cloud.phase) % 1;
      // The broad clouds lift into the dark-blue air above the lip while the
      // smaller interior set stays in the hollow tube.
      const u = clamp(cloud.u + age * cloud.drift, SNAPPER_TUBE_MIST.uMin - 0.02, 0.995);
      const v = clamp(cloud.v - age * cloud.rise + Math.sin(time * 0.55 + cloud.phase * TAU) * 0.005, 0.25, 0.55);
      place(options, cloud.mesh, u, v, 0.078);
      const breath = 0.78 + 0.22 * Math.sin(time * 1.35 + cloud.phase * TAU);
      const fade = Math.sin(age * Math.PI);
      const material = cloud.mesh.material as T.MeshBasicMaterial;
      material.opacity = cloud.opacity * breath * fade;
      const drawnWidth = cloud.sizeX * (0.90 + age * 0.08);
      const drawnHeight = cloud.sizeY * (0.90 + age * 0.10);
      cloud.mesh.scale.set(drawnWidth, drawnHeight, 1);
      cloud.mesh.rotation.z = -0.12 + Math.sin(time * 0.42 + cloud.phase * TAU) * 0.10;
      cloud.mesh.visible = overlayVisible(options, u, v, drawnWidth / options.width * 0.50, drawnHeight / options.height * 0.50, 0.34);
    });
    tube.streaks.forEach((streak) => {
      const age = (time * streak.speed + streak.phase) % 1;
      const u = clamp(streak.u + age * 0.040, SNAPPER_TUBE_MIST.uMin - 0.01, 0.995);
      const v = clamp(streak.v - age * streak.rise + Math.sin(time * 1.1 + streak.phase * TAU) * 0.003, 0.27, SNAPPER_TUBE_MIST.vMax);
      place(options, streak.mesh, u, v, 0.083);
      const fade = Math.sin(age * Math.PI);
      const material = streak.mesh.material as T.MeshBasicMaterial;
      material.opacity = streak.opacity * fade;
      const drawnWidth = streak.sizeX * (0.88 + age * 0.16);
      const drawnHeight = streak.sizeY * (0.90 + fade * 0.25);
      streak.mesh.scale.set(drawnWidth, drawnHeight, 1);
      streak.mesh.rotation.z = -0.17 + Math.sin(time * 0.75 + streak.phase * TAU) * 0.065;
      streak.mesh.visible = age < 0.985 && overlayVisible(options, u, v, drawnWidth / options.width * 0.50, drawnHeight / options.height * 0.50, 0.36);
    });
    tube.droplets.forEach((droplet) => {
      const age = (time * droplet.speed + droplet.phase) % 1;
      const u = clamp(droplet.u + age * (0.022 + droplet.lift * 0.24), SNAPPER_TUBE_MIST.uMin - 0.015, 0.995);
      const v = clamp(droplet.v - age * droplet.lift + Math.sin(time * 2.2 + droplet.phase * TAU) * 0.003, 0.34, SNAPPER_TUBE_MIST.vMax);
      place(options, droplet.mesh, u, v, 0.088);
      const fade = Math.sin(age * Math.PI);
      const material = droplet.mesh.material as T.MeshBasicMaterial;
      material.opacity = (0.14 + (droplet.phase * 0.08)) * fade;
      const drawnSize = droplet.size * (0.85 + fade * 0.80);
      const drawnHeight = droplet.size * (0.92 + fade * 0.55);
      droplet.mesh.scale.set(drawnSize, drawnHeight, 1);
      droplet.mesh.visible = age < 0.98 && overlayVisible(options, u, v, drawnSize / options.width * 0.60, drawnHeight / options.height * 0.60, 0.38);
    });
    wash.lines.forEach((line) => {
      const drift = Math.sin(time * 1.4 + line.phase) * 0.003;
      const u0 = clamp(line.u0 + drift, SNAPPER_SAFE_WASH.uMin, SNAPPER_SAFE_WASH.uMax);
      const u1 = clamp(line.u1 + drift, SNAPPER_SAFE_WASH.uMin, SNAPPER_SAFE_WASH.uMax);
      const v = line.v + Math.sin(time * 1.0 + line.phase) * 0.0015;
      place(options, line.mesh, (u0 + u1) * 0.5, v, 0.060);
      line.mesh.scale.x = 0.88 + 0.22 * (0.5 + 0.5 * Math.sin(time * 2.0 + line.phase));
      const half = Math.min(u1 - u0, 0.10) * 0.5 * line.mesh.scale.x;
      const center = (u0 + u1) * 0.5;
      const leftEnd = clamp(center - half, SNAPPER_SAFE_WASH.uMin, SNAPPER_SAFE_WASH.uMax);
      const rightEnd = clamp(center + half, SNAPPER_SAFE_WASH.uMin, SNAPPER_SAFE_WASH.uMax);
      line.mesh.visible = options.washMask(leftEnd, v) > 0.35 && options.washMask(rightEnd, v) > 0.35;
    });
    wash.glints.forEach((glint) => {
      const u = clamp(glint.u + ((time * 0.010 + glint.phase * 0.003) % 0.11), SNAPPER_SAFE_WASH.uMin, SNAPPER_SAFE_WASH.uMax);
      const v = clamp(glint.v + Math.sin(time * 1.2 + glint.phase) * 0.002, SNAPPER_SAFE_WASH.vMin, SNAPPER_SAFE_WASH.vMax);
      place(options, glint.mesh, u, v, 0.064);
      glint.mesh.scale.x = 0.65 + 0.85 * (0.5 + 0.5 * Math.sin(time * 2.8 + glint.phase));
      const half = glint.size * 0.5 * glint.mesh.scale.x;
      glint.mesh.visible = options.washMask(clamp(u - half, SNAPPER_SAFE_WASH.uMin, SNAPPER_SAFE_WASH.uMax), v) > 0.35 && options.washMask(clamp(u + half, SNAPPER_SAFE_WASH.uMin, SNAPPER_SAFE_WASH.uMax), v) > 0.35;
    });

    // The barrel spits leftward from the hollow mouth once per six-second
    // cycle.  The crest wisps above continue on their own cadence; only this
    // short envelope is gated by the spit period.
    spitPhase = ((time % 6) + 6) % 6;
    spitOpacity = spitPhase < 1.35 ? Math.sin((spitPhase / 1.35) * Math.PI) : 0;
    spit.meshes.forEach((particle, index) => {
      // Each layer starts a fraction later and expands along the same
      // leftward jet, producing a readable soft plume instead of tiny beads.
      const lane = index % 4;
      const lag = lane * 0.060 + Math.floor(index / 4) * 0.018;
      const travel = Math.min(1, Math.max(0, (spitPhase - lag) / 1.08));
      const spread = (lane - 1.5) * 0.005;
      const u = spit.sourceU + (spit.targetU - spit.sourceU) * travel + spread;
      const v = spit.sourceV + (spit.targetV - spit.sourceV) * travel + (lane - 1.5) * 0.012 + Math.sin(index * 2.4 + spitPhase * 5) * 0.003;
      place(options, particle, u, v, 0.082);
      const material = particle.material as T.MeshBasicMaterial;
      const plumeWidth = 0.28 + travel * 0.54 + (index % 3) * 0.055;
      const plumeHeight = 0.085 + travel * 0.17 + (index % 4) * 0.018;
      material.opacity = spitOpacity * (0.19 + (index % 4) * 0.035);
      particle.scale.set(plumeWidth, plumeHeight, 1);
      particle.rotation.z = -0.22 + Math.sin(index + time * 1.2) * 0.045;
      particle.visible = spitOpacity > 0.015 && options.staticMask(u, v) < 0.45;
    });
  };
  update(0, true);
  return {
    root,
    update,
    diagnostics: () => ({lipDroplets: lip.droplets.length, lipWisps: lip.wisps.length, tubeVeil: 1, tubeClouds: tube.clouds.length, tubeStreaks: tube.streaks.length, tubeDroplets: tube.droplets.length, washLines: wash.lines.length, washGlints: wash.glints.length, spitPhase, spitOpacity, paused, time}),
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      new Set(owner.geometries).forEach((geometry) => geometry.dispose());
      owner.textures.forEach((texture) => texture.dispose());
      owner.materials.forEach((material) => material.dispose());
    },
  };
}
