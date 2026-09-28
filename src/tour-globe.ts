import * as THREE from 'three';

import { loadWorldPolygons, type GlobePoint, type GlobePolygon } from './tour-globe-data';

import './tour-globe.css';

const TITLE = 'REBEL WORLD TOUR';
const DURATION = 1.5;
const GLOBE_RADIUS = 2.05;
const TAU = Math.PI * 2;

type MaterialWithTextures = THREE.Material & {
  map?: THREE.Texture | null;
  alphaMap?: THREE.Texture | null;
  emissiveMap?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  metalnessMap?: THREE.Texture | null;
};

function required<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Tour globe is missing ${selector}`);
  }
  return element;
}

function clamp(value: number, minimum = 0, maximum = 1): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function smoothstep(value: number): number {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

function easeInOut(value: number): number {
  const t = clamp(value);
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
}

function continuousTravel(value: number): number {
  const t = clamp(value);
  // A front-loaded ease makes the globe pay off immediately while remaining
  // a single monotonic path; there is no center hold or second launch.
  return 1 - (1 - t) ** 3;
}

function setOrbitOpacity(group: THREE.Group, opacity: number): void {
  group.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial) {
      object.material.opacity = opacity;
    }
  });
}

function spherePoint(point: GlobePoint, radius: number): THREE.Vector3 {
  const [longitude, latitude] = point;
  const phi = THREE.MathUtils.degToRad(90 - latitude);
  const theta = THREE.MathUtils.degToRad(longitude);
  return new THREE.Vector3(
    // The camera looks toward the globe from +Z. Reflecting X keeps east
    // moving toward screen-right instead of presenting a mirrored atlas.
    -Math.sin(phi) * Math.cos(theta) * radius,
    Math.cos(phi) * radius,
    Math.sin(phi) * Math.sin(theta) * radius,
  );
}

function makeRadialTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Tour globe could not create a glow texture');
  }
  const gradient = context.createRadialGradient(128, 128, 4, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(153, 233, 255, .82)');
  gradient.addColorStop(0.18, 'rgba(64, 189, 255, .42)');
  gradient.addColorStop(0.58, 'rgba(20, 97, 180, .13)');
  gradient.addColorStop(1, 'rgba(5, 18, 48, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return new THREE.CanvasTexture(canvas);
}

function makeCurvedBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Tour globe could not create the banner texture');
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'rgba(2, 9, 24, .9)';
  context.fillRect(20, 36, canvas.width - 40, canvas.height - 72);
  context.strokeStyle = 'rgba(255, 219, 116, .92)';
  context.lineWidth = 5;
  context.strokeRect(21, 37, canvas.width - 42, canvas.height - 74);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '900 116px Arial Black, Impact, sans-serif';
  context.lineJoin = 'round';
  context.shadowColor = 'rgba(102, 215, 255, .72)';
  context.shadowBlur = 24;
  context.strokeStyle = 'rgba(1, 6, 16, .96)';
  context.lineWidth = 18;
  context.strokeText(TITLE, canvas.width / 2, canvas.height / 2 + 2);

  const textGradient = context.createLinearGradient(0, 76, 0, 190);
  textGradient.addColorStop(0, '#ffffff');
  textGradient.addColorStop(0.4, '#fff8d7');
  textGradient.addColorStop(0.72, '#e8c76a');
  textGradient.addColorStop(1, '#fffbe9');
  context.fillStyle = textGradient;
  context.shadowColor = 'rgba(255, 238, 151, .9)';
  context.shadowBlur = 18;
  context.fillText(TITLE, canvas.width / 2, canvas.height / 2 + 2);
  context.shadowBlur = 0;
  return new THREE.CanvasTexture(canvas);
}

function makeFlareTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Tour globe could not create a flare texture');
  }
  const gradient = context.createLinearGradient(0, 0, canvas.width, 0);
  gradient.addColorStop(0, 'rgba(0, 255, 255, 0)');
  gradient.addColorStop(0.18, 'rgba(22, 221, 255, .12)');
  gradient.addColorStop(0.46, 'rgba(225, 255, 255, .78)');
  gradient.addColorStop(0.5, 'rgba(255, 255, 255, .98)');
  gradient.addColorStop(0.54, 'rgba(225, 255, 255, .78)');
  gradient.addColorStop(0.82, 'rgba(22, 221, 255, .12)');
  gradient.addColorStop(1, 'rgba(0, 255, 255, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  // Feather the sprite vertically so the flare reads as light, not a
  // translucent rectangle crossing the whole frame.
  context.globalCompositeOperation = 'destination-in';
  const verticalFade = context.createLinearGradient(0, 0, 0, canvas.height);
  verticalFade.addColorStop(0, 'rgba(255, 255, 255, 0)');
  verticalFade.addColorStop(0.22, 'rgba(255, 255, 255, .08)');
  verticalFade.addColorStop(0.42, 'rgba(255, 255, 255, .82)');
  verticalFade.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  verticalFade.addColorStop(0.58, 'rgba(255, 255, 255, .82)');
  verticalFade.addColorStop(0.78, 'rgba(255, 255, 255, .08)');
  verticalFade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  context.fillStyle = verticalFade;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'source-over';

  const bloom = context.createRadialGradient(512, 32, 0, 512, 32, 180);
  bloom.addColorStop(0, 'rgba(255, 255, 255, .95)');
  bloom.addColorStop(0.2, 'rgba(89, 234, 255, .42)');
  bloom.addColorStop(1, 'rgba(0, 120, 255, 0)');
  context.fillStyle = bloom;
  context.fillRect(320, 8, 384, 48);
  return new THREE.CanvasTexture(canvas);
}

function makeCurvedRibbon(radius: number, height: number): THREE.BufferGeometry {
  const segments = 96;
  const angleStart = -1.45;
  const angleEnd = 1.45;
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let index = 0; index <= segments; index += 1) {
    const u = index / segments;
    const angle = THREE.MathUtils.lerp(angleStart, angleEnd, u);
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    const left = index * 2;
    const right = left + 1;

    positions[left * 3] = x;
    positions[left * 3 + 1] = -height / 2;
    positions[left * 3 + 2] = z;
    positions[right * 3] = x;
    positions[right * 3 + 1] = height / 2;
    positions[right * 3 + 2] = z;

    uvs[left * 2] = u;
    uvs[left * 2 + 1] = 0;
    uvs[right * 2] = u;
    uvs[right * 2 + 1] = 1;

    if (index < segments) {
      const next = (index + 1) * 2;
      indices.push(left, next, right, right, next, next + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

type PlanarPoint = [longitude: number, latitude: number];

function interpolatePlanarTriangle(a: PlanarPoint, b: PlanarPoint, c: PlanarPoint, row: number, column: number, subdivisions: number): PlanarPoint {
  const bWeight = column / subdivisions;
  const cWeight = row / subdivisions;
  const aWeight = 1 - bWeight - cWeight;
  return [
    a[0] * aWeight + b[0] * bWeight + c[0] * cWeight,
    a[1] * aWeight + b[1] * bWeight + c[1] * cWeight,
  ];
}

function appendSurfaceVertex(vertices: number[], point: PlanarPoint): void {
  const surfacePoint = spherePoint(point, GLOBE_RADIUS + 0.035);
  vertices.push(surfacePoint.x, surfacePoint.y, surfacePoint.z);
}

function appendSubdividedTriangle(vertices: number[], a: PlanarPoint, b: PlanarPoint, c: PlanarPoint): void {
  // ShapeGeometry triangulates each coastline on a flat map. Subdividing those
  // triangles before lifting them onto the sphere keeps long interiors on the
  // curved surface instead of cutting through the ocean as a single chord.
  const subdivisions = 4;
  for (let row = 0; row < subdivisions; row += 1) {
    for (let column = 0; column < subdivisions - row; column += 1) {
      const p0 = interpolatePlanarTriangle(a, b, c, row, column, subdivisions);
      const p1 = interpolatePlanarTriangle(a, b, c, row, column + 1, subdivisions);
      const p2 = interpolatePlanarTriangle(a, b, c, row + 1, column, subdivisions);
      appendSurfaceVertex(vertices, p0);
      appendSurfaceVertex(vertices, p1);
      appendSurfaceVertex(vertices, p2);

      if (column < subdivisions - row - 1) {
        const p3 = interpolatePlanarTriangle(a, b, c, row + 1, column + 1, subdivisions);
        appendSurfaceVertex(vertices, p1);
        appendSurfaceVertex(vertices, p3);
        appendSurfaceVertex(vertices, p2);
      }
    }
  }
}

function makeWorldLand(polygons: readonly GlobePolygon[]): THREE.Group {
  const land = new THREE.Group();
  land.name = 'recognizable-world-land';
  const material = new THREE.MeshStandardMaterial({
    color: 0xd8ac45,
    emissive: 0x5c3507,
    emissiveIntensity: 0.42,
    metalness: 0.82,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  const outlineMaterial = new THREE.LineBasicMaterial({
    color: 0xffedaa,
    transparent: true,
    opacity: 0.72,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });

  for (const polygon of polygons) {
    const shape = new THREE.Shape();
    polygon.points.forEach(([longitude, latitude], index) => {
      if (index === 0) {
        shape.moveTo(longitude, latitude);
      } else {
        shape.lineTo(longitude, latitude);
      }
    });
    shape.closePath();

    const planarGeometry = new THREE.ShapeGeometry(shape, 1);
    const planarPosition = planarGeometry.getAttribute('position');
    const planarIndex = planarGeometry.getIndex();
    const surfaceVertices: number[] = [];
    const triangleCount = planarIndex ? planarIndex.count / 3 : planarPosition.count / 3;
    for (let triangle = 0; triangle < triangleCount; triangle += 1) {
      const aIndex = planarIndex ? planarIndex.getX(triangle * 3) : triangle * 3;
      const bIndex = planarIndex ? planarIndex.getX(triangle * 3 + 1) : triangle * 3 + 1;
      const cIndex = planarIndex ? planarIndex.getX(triangle * 3 + 2) : triangle * 3 + 2;
      appendSubdividedTriangle(
        surfaceVertices,
        [planarPosition.getX(aIndex), planarPosition.getY(aIndex)],
        [planarPosition.getX(bIndex), planarPosition.getY(bIndex)],
        [planarPosition.getX(cIndex), planarPosition.getY(cIndex)],
      );
    }
    planarGeometry.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(surfaceVertices, 3));
    geometry.computeVertexNormals();

    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `land-${polygon.name.toLowerCase().replaceAll(' ', '-')}`;
    mesh.renderOrder = 1;
    land.add(mesh);

    const outlinePoints = polygon.points.map((point) => spherePoint(point, GLOBE_RADIUS + 0.055));
    const outlineGeometry = new THREE.BufferGeometry().setFromPoints(outlinePoints);
    const outline = new THREE.LineLoop(outlineGeometry, outlineMaterial);
    outline.name = `${mesh.name}-outline`;
    outline.renderOrder = 2;
    land.add(outline);
  }

  return land;
}

function makeOrbit(radius: number, tilt: number, color: number, opacity: number): THREE.Mesh {
  const points: THREE.Vector3[] = [];
  const rotation = new THREE.Euler(tilt, 0.28, -0.17);
  for (let index = 0; index < 160; index += 1) {
    const angle = (index / 159) * TAU;
    const point = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    point.applyEuler(rotation);
    points.push(point);
  }
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  const geometry = new THREE.TubeGeometry(curve, 160, 0.018, 6, true);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'depth-occluded-orbit';
  mesh.renderOrder = 3;
  return mesh;
}

function makeSweepArc(width: number, height: number, phase: number, color: number, opacity: number): THREE.Mesh {
  const path = new THREE.CubicBezierCurve3(
    new THREE.Vector3(-width, height * 0.36 + phase, -0.12),
    new THREE.Vector3(-width * 0.28, height * 1.14 + phase, 0.08),
    new THREE.Vector3(width * 0.28, -height * 1.14 + phase, 0.16),
    new THREE.Vector3(width, -height * 0.36 + phase, -0.06),
  );
  const points = path.getPoints(128);
  const rotation = new THREE.Euler(0.14, 0.06, -0.12);
  points.forEach((point) => point.applyEuler(rotation));
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const geometry = new THREE.TubeGeometry(curve, 128, 0.034, 6, false);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'screen-crossing-sweep-arc';
  mesh.renderOrder = 5;
  return mesh;
}

function makeTrail(points: THREE.Vector3[], color: number, radius: number): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.2);
  const geometry = new THREE.TubeGeometry(curve, 64, radius, 5, false);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'entry-trail';
  mesh.renderOrder = 5;
  return mesh;
}

function disposeMaterial(material: THREE.Material): void {
  const textured = material as MaterialWithTextures;
  textured.map?.dispose();
  textured.alphaMap?.dispose();
  textured.emissiveMap?.dispose();
  textured.normalMap?.dispose();
  textured.roughnessMap?.dispose();
  textured.metalnessMap?.dispose();
  material.dispose();
}

function disposeObject(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose();
      if (Array.isArray(object.material)) {
        object.material.forEach(disposeMaterial);
      } else {
        disposeMaterial(object.material);
      }
    }
  });
}

const canvas = required<HTMLCanvasElement>('#tour-globe-canvas');
const outgoing = required<HTMLElement>('#outgoing-plate');
const destination = required<HTMLElement>('#destination-plate');
const whiteCut = required<HTMLElement>('#white-cut');
const lensFlare = required<HTMLElement>('#lens-flare');
const playButton = required<HTMLButtonElement>('#play-toggle');
const replayButton = required<HTMLButtonElement>('#replay');
const scrub = required<HTMLInputElement>('#scrub');
const timeLabel = required<HTMLElement>('#time-label');
const stateLabel = required<HTMLElement>('#state-label');
const reducedMotion = required<HTMLInputElement>('#reduced-motion');

const queryValue = new URLSearchParams(window.location.search).get('t');
const queryTime = queryValue === null ? null : Number(queryValue);
let elapsed = queryTime !== null && Number.isFinite(queryTime) ? clamp(queryTime, 0, DURATION) : 0;
let playing = queryTime === null;
let reduced = reducedMotion.checked;
let wasPlayingWhenHidden = false;
let frameHandle = 0;
let previousFrameTime = performance.now();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.set(0, 0.1, 8.9);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;

scene.add(new THREE.HemisphereLight(0xdaf1ff, 0x020817, 1.7));
const keyLight = new THREE.DirectionalLight(0xfff4cd, 3.8);
keyLight.position.set(-4, 5, 7);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x22b8ff, 12, 15, 2);
rimLight.position.set(4, -1, 5);
scene.add(rimLight);

const globeRig = new THREE.Group();
globeRig.name = 'globe-stinger-rig';
scene.add(globeRig);

const halo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: makeRadialTexture(),
    color: 0x2caeff,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  }),
);
halo.name = 'cyan-globe-halo';
halo.scale.set(5.7, 5.7, 1);
halo.position.z = -0.9;
halo.renderOrder = 0;
globeRig.add(halo);

const ocean = new THREE.Mesh(
  new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48),
  new THREE.MeshPhysicalMaterial({
    color: 0x06152f,
    emissive: 0x03102d,
    emissiveIntensity: 0.66,
    metalness: 0.58,
    roughness: 0.27,
    clearcoat: 0.42,
    clearcoatRoughness: 0.23,
  }),
);
ocean.name = 'navy-ocean';
ocean.renderOrder = 0;
globeRig.add(ocean);

const worldLandStatus = required<HTMLElement>('#world-land-status');

const beltGroup = new THREE.Group();
beltGroup.name = 'tilted-equatorial-belt';
beltGroup.rotation.z = -0.13;
beltGroup.rotation.x = 0.035;
const belt = new THREE.Mesh(
  new THREE.TorusGeometry(GLOBE_RADIUS * 1.015, 0.245, 20, 128),
  new THREE.MeshStandardMaterial({
    color: 0x030b1d,
    emissive: 0x050d21,
    emissiveIntensity: 0.8,
    metalness: 0.8,
    roughness: 0.3,
    transparent: true,
    opacity: 0.98,
  }),
);
belt.rotation.x = Math.PI / 2;
belt.renderOrder = 1;
beltGroup.add(belt);
for (const offset of [-0.235, 0.235]) {
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(GLOBE_RADIUS * 1.02, 0.018, 10, 128),
    new THREE.MeshBasicMaterial({
      color: 0xffd66f,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = offset;
  rim.renderOrder = 2;
  beltGroup.add(rim);
}
globeRig.add(beltGroup);

const banner = new THREE.Mesh(
  makeCurvedRibbon(GLOBE_RADIUS * 1.14, 0.63),
  new THREE.MeshBasicMaterial({
    map: makeCurvedBannerTexture(),
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  }),
);
banner.name = 'curved-rebel-world-tour-banner';
banner.renderOrder = 4;
beltGroup.add(banner);

const orbitGroup = new THREE.Group();
orbitGroup.name = 'occluded-orbits';
orbitGroup.add(makeOrbit(GLOBE_RADIUS * 1.18, 0.5, 0xffe19a, 0.9));
orbitGroup.add(makeOrbit(GLOBE_RADIUS * 1.26, -0.78, 0xffffff, 0.78));
orbitGroup.add(makeOrbit(GLOBE_RADIUS * 1.34, 1.1, 0x6defff, 0.62));
// The hero orbit set follows the globe trajectory directly. A separate lead
// set below can cross the frame before the globe exists without introducing a
// position discontinuity when the globe starts offscreen left.
scene.add(orbitGroup);

const leadOrbitGroup = new THREE.Group();
leadOrbitGroup.name = 'screen-space-ring-lead';
// Open, elongated arcs make the lead read as a screen wipe. The hero set
// below remains circular and depth-tested once the globe is in view.
leadOrbitGroup.add(makeSweepArc(7.4, 2.55, 0, 0xffe19a, 0.9));
leadOrbitGroup.add(makeSweepArc(7.05, 2.2, 0.24, 0xffffff, 0.78));
leadOrbitGroup.add(makeSweepArc(7.65, 2.85, -0.24, 0x6defff, 0.62));
scene.add(leadOrbitGroup);

const trails = [
  makeTrail(
    [
      new THREE.Vector3(-5.5, -2.25, -0.3),
      new THREE.Vector3(-3.8, -1.62, 0.1),
      new THREE.Vector3(-2.15, -0.72, 0.45),
      new THREE.Vector3(-0.85, -0.15, 0.55),
    ],
    0xffdf8a,
    0.026,
  ),
  makeTrail(
    [
      new THREE.Vector3(-5.2, -1.2, -0.8),
      new THREE.Vector3(-3.45, -1.05, 0.24),
      new THREE.Vector3(-1.7, -0.48, 0.72),
      new THREE.Vector3(-0.4, 0.05, 0.62),
    ],
    0xffffff,
    0.013,
  ),
  makeTrail(
    [
      new THREE.Vector3(-4.8, -2.8, -0.6),
      new THREE.Vector3(-3.2, -1.9, -0.1),
      new THREE.Vector3(-1.8, -1.0, 0.38),
      new THREE.Vector3(-0.55, -0.35, 0.58),
    ],
    0x64eaff,
    0.009,
  ),
];
trails.forEach((trail) => scene.add(trail));

const flareSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: makeFlareTexture(),
    color: 0x8cf5ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  }),
);
flareSprite.name = 'cyan-horizontal-lens-flare';
flareSprite.position.set(0, 0.04, 3.9);
flareSprite.scale.set(10.8, 0.62, 1);
flareSprite.renderOrder = 20;
scene.add(flareSprite);

function resize(): void {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function updateVisuals(): void {
  const leadEnd = 0.14;
  const globeEntryStart = 0.08;
  const flashStart = 1.13;
  const clearTime = 1.3;

  let globeScale: number;
  let globeX: number;
  let globeY: number;
  let globeZ: number;
  const travel = continuousTravel((elapsed - globeEntryStart) / (clearTime - globeEntryStart));
  // Keep the globe enlarging throughout the pass, but hold the broadcast
  // title inside the frame long enough to read before the final punch.
  const zoom = travel ** 6.5;
  if (reduced) {
    const reducedT = smoothstep(elapsed / 0.34);
    globeScale = THREE.MathUtils.lerp(0.82, 1.12, reducedT);
    globeX = THREE.MathUtils.lerp(-0.25, 0, reducedT);
    globeY = THREE.MathUtils.lerp(-0.14, 0, reducedT);
    globeZ = 0;
  } else {
    // One continuous left-to-right transit: it remains in motion through the
    // readable hero and grows toward camera as it passes the right edge.
    globeScale = THREE.MathUtils.lerp(0.5, 3.8, zoom);
    globeX = THREE.MathUtils.lerp(-4.7, 1.6, travel);
    globeY = -1.45 * (1 - travel) ** 2.6 - 0.06 * Math.sin(travel * Math.PI);
    globeZ = THREE.MathUtils.lerp(-0.72, 0.58, travel ** 1.25);
  }

  globeRig.position.set(globeX, globeY, globeZ);
  globeRig.scale.setScalar(globeScale);
  const rotationT = reduced ? 0 : travel;
  globeRig.rotation.set(
    reduced ? -0.04 : -0.06 + Math.sin(rotationT * Math.PI) * 0.045,
    reduced ? -0.12 : -0.36 + rotationT * 1.24,
    reduced ? -0.04 : -0.04 + rotationT * 0.08,
  );

  // Lead rings cross the frame independently before the globe exists. After
  // the lead, the hero orbit set follows the globe's exact continuous path.
  if (reduced) {
    orbitGroup.position.set(globeX, globeY, globeZ);
    orbitGroup.scale.setScalar(globeScale);
    orbitGroup.rotation.set(0, 0, 0);
    leadOrbitGroup.visible = false;
    setOrbitOpacity(leadOrbitGroup, 0);
  } else {
    const lead = easeInOut(elapsed / leadEnd);
    orbitGroup.position.set(globeX, globeY, globeZ);
    orbitGroup.scale.setScalar(globeScale);
    orbitGroup.rotation.set(globeRig.rotation.x, globeRig.rotation.y * 0.82, globeRig.rotation.z);

    leadOrbitGroup.position.set(
      THREE.MathUtils.lerp(-2.4, 1.4, lead),
      THREE.MathUtils.lerp(0.65, -0.2, lead) + Math.sin(lead * Math.PI) * 0.34,
      THREE.MathUtils.lerp(-0.72, -0.08, lead),
    );
    leadOrbitGroup.scale.setScalar(THREE.MathUtils.lerp(1.05, 1.18, lead));
    leadOrbitGroup.rotation.set(0.2 + lead * 0.24, -0.32 + lead * 0.42, -0.34 + lead * 0.38);
    if (elapsed >= leadEnd) {
      const handoff = smoothstep((elapsed - leadEnd) / 0.2);
      leadOrbitGroup.position.lerp(new THREE.Vector3(globeX, globeY, globeZ), handoff);
      leadOrbitGroup.scale.setScalar(THREE.MathUtils.lerp(1.18, globeScale, handoff));
      leadOrbitGroup.rotation.set(
        THREE.MathUtils.lerp(0.44, globeRig.rotation.x, handoff),
        THREE.MathUtils.lerp(0.1, globeRig.rotation.y * 0.82, handoff),
        THREE.MathUtils.lerp(0.04, globeRig.rotation.z, handoff),
      );
    }
    leadOrbitGroup.visible = elapsed >= 0.01 && elapsed < 0.42;
  }

  globeRig.visible = reduced ? elapsed < clearTime : elapsed >= globeEntryStart && elapsed < clearTime;
  orbitGroup.visible = reduced ? elapsed < clearTime : elapsed >= globeEntryStart && elapsed < clearTime;

  const trailOpacity = reduced
    ? 0
    : smoothstep((elapsed - 0.08) / 0.05) * (1 - smoothstep((elapsed - 0.32) / 0.1));
  for (const trail of trails) {
    const material = trail.material as THREE.MeshBasicMaterial;
    material.opacity = trailOpacity;
  }

  const orbitOpacity = reduced
    ? 0.18
    : smoothstep((elapsed - 0.14) / 0.16) * (1 - smoothstep((elapsed - 1.16) / 0.12));
  const leadOrbitOpacity = reduced
    ? 0
    : smoothstep((elapsed - 0.01) / 0.04) * (1 - smoothstep((elapsed - 0.26) / 0.12));
  setOrbitOpacity(orbitGroup, orbitOpacity);
  setOrbitOpacity(leadOrbitGroup, leadOrbitOpacity);

  const flareOpacity = reduced
    ? 0.08
    : smoothstep((elapsed - 0.83) / 0.1) * (1 - smoothstep((elapsed - 1.28) / 0.08));
  (flareSprite.material as THREE.SpriteMaterial).opacity = flareOpacity * 0.25;
  lensFlare.style.opacity = `${flareOpacity * 0.16}`;

  const outgoingFade = smoothstep((elapsed - 0.02) / 0.24);
  outgoing.style.opacity = `${1 - outgoingFade}`;
  const reveal = smoothstep((elapsed - 1.2) / 0.18);
  destination.style.opacity = `${reveal}`;
  const flashIn = smoothstep((elapsed - flashStart) / 0.06);
  const flashOut = smoothstep((elapsed - clearTime) / 0.15);
  whiteCut.style.opacity = `${flashIn * (1 - flashOut)}`;

  scrub.value = elapsed.toFixed(2);
  timeLabel.textContent = `${elapsed.toFixed(2)} / ${DURATION.toFixed(2)} s`;
  playButton.textContent = playing ? 'Pause' : 'Play';
  playButton.setAttribute('aria-label', playing ? 'Pause globe stinger' : 'Play globe stinger');
  stateLabel.textContent = queryValue !== null && !playing ? 'Deterministic review pose' : playing ? 'Playing once' : elapsed >= DURATION ? 'Complete' : 'Paused';
}

function setElapsed(next: number): void {
  elapsed = clamp(next, 0, DURATION);
  updateVisuals();
}

function togglePlaying(): void {
  if (!playing && elapsed >= DURATION) {
    elapsed = 0;
  }
  playing = !playing;
  updateVisuals();
  canvas.focus({ preventScroll: true });
}

function replay(): void {
  elapsed = 0;
  playing = true;
  updateVisuals();
  canvas.focus({ preventScroll: true });
}

function keyboard(event: KeyboardEvent): void {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement) {
    return;
  }
  if (event.key === ' ') {
    event.preventDefault();
    togglePlaying();
  } else if (event.key.toLowerCase() === 'r') {
    replay();
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    playing = false;
    setElapsed(elapsed - 0.05);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    playing = false;
    setElapsed(elapsed + 0.05);
  } else if (event.key === 'Home') {
    playing = false;
    setElapsed(0);
  } else if (event.key === 'End') {
    playing = false;
    setElapsed(DURATION);
  }
}

function dispose(): void {
  cancelAnimationFrame(frameHandle);
  window.removeEventListener('resize', resize);
  window.removeEventListener('keydown', keyboard);
  document.removeEventListener('visibilitychange', visibility);
  disposeObject(scene);
  renderer.dispose();
}

function visibility(): void {
  if (document.hidden) {
    wasPlayingWhenHidden = playing;
    playing = false;
    updateVisuals();
  } else if (wasPlayingWhenHidden && elapsed < DURATION) {
    wasPlayingWhenHidden = false;
    playing = true;
    previousFrameTime = performance.now();
  }
}

playButton.addEventListener('click', togglePlaying);
replayButton.addEventListener('click', replay);
scrub.addEventListener('input', () => {
  playing = false;
  setElapsed(Number(scrub.value));
});
reducedMotion.addEventListener('change', () => {
  reduced = reducedMotion.checked;
  updateVisuals();
});
window.addEventListener('resize', resize);
window.addEventListener('keydown', keyboard);
document.addEventListener('visibilitychange', visibility);
window.addEventListener('beforeunload', dispose, { once: true });

resize();
updateVisuals();

void loadWorldPolygons()
  .then((polygons) => {
    globeRig.add(makeWorldLand(polygons));
    worldLandStatus.textContent = `${polygons.length} local land rings`;
    document.body.classList.remove('is-loading');
  })
  .catch((error: unknown) => {
    worldLandStatus.textContent = 'World outline asset unavailable';
    document.body.classList.add('asset-error');
    console.error(error);
  });

function frame(now: number): void {
  const delta = Math.min(0.05, Math.max(0, (now - previousFrameTime) / 1000));
  previousFrameTime = now;
  if (playing) {
    elapsed = Math.min(DURATION, elapsed + delta);
    if (elapsed >= DURATION) {
      playing = false;
    }
    updateVisuals();
  }
  renderer.render(scene, camera);
  frameHandle = requestAnimationFrame(frame);
}

frameHandle = requestAnimationFrame(frame);
