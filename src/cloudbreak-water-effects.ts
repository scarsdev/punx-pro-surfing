import * as T from 'three';

/** Normalized bounds are part of the QA contract for the Cloudbreak pass. */
export const CLOUDBREAK_SPRAY_BOUNDS = {uMin: 0.17, uMax: 0.43, vMin: 0.30, vMax: 0.35} as const;
export const CLOUDBREAK_LAGOON_BOUNDS = {uMin: 0.15, uMax: 0.85, vMin: 0.44, vMax: 0.65} as const;

export type CloudbreakWaterEffectsOptions = {
  width: number;
  height: number;
  depthAt: (u: number, v: number) => number;
  /** The existing profile water mask, including boat/island/foliage exclusions. */
  waterMask: (u: number, v: number) => number;
};

export type CloudbreakWaterEffects = {
  root: T.Group;
  update: (time: number, playing?: boolean) => void;
  diagnostics: () => {
    sprayParticles: number;
    sprayWisps: number;
    lagoonFoamLines: number;
    lagoonGlints: number;
    paused: boolean;
    time: number;
  };
  dispose: () => void;
};

type Owner = {geometries: T.BufferGeometry[]; materials: T.Material[]; textures:T.Texture[]};
type Vec3 = [number, number, number];
type Droplet = {mesh: T.Mesh; u: number; v: number; phase: number; size: number; speed: number};
type Wisp = {mesh: T.Mesh; u: number; v: number; phase: number; size: number};

function softMask(owner:Owner){const size=32,data=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=(y*size+x)*4,dx=(x+.5)/size*2-1,dy=(y+.5)/size*2-1,a=Math.max(0,1-dx*dx-dy*dy);data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(a*a*255);}const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.needsUpdate=true;t.magFilter=t.minFilter=T.LinearFilter;owner.textures.push(t);return t;}
const TAU = Math.PI * 2;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function basic(owner: Owner, color: number, opacity: number, blending: T.Blending = T.NormalBlending): T.MeshBasicMaterial {
  const material = new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending,
    toneMapped: false,
  });
  owner.materials.push(material);
  return material;
}

function mesh(owner: Owner, parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, name: string): T.Mesh {
  owner.geometries.push(geometry);
  const result = new T.Mesh(geometry, material);
  result.name = name;
  result.frustumCulled = false;
  parent.add(result);
  return result;
}

function world(options: CloudbreakWaterEffectsOptions, u: number, v: number, depthBias: number): T.Vector3 {
  const x = clamp(u, 0.01, 0.99);
  const y = clamp(v, 0.01, 0.99);
  const z=options.depthAt(x,y)+depthBias,d=options.height/2/Math.tan(T.MathUtils.degToRad(20)),scale=(d-z)/d;return new T.Vector3((x-.5)*options.width*scale,(.5-y)*options.height*scale,z);
}

function place(options: CloudbreakWaterEffectsOptions, object: T.Object3D, u: number, v: number, depthBias: number): void {
  object.position.copy(world(options, u, v, depthBias));
}

function createSpray(owner: Owner, root: T.Group, options: CloudbreakWaterEffectsOptions): {droplets: Droplet[]; wisps: Wisp[]} {
  const sprayRoot = new T.Group();
  sprayRoot.name = 'Cloudbreak windblown lip spray';
  root.add(sprayRoot);
  const dropletMaterial = basic(owner, 0xe9fbf3, 0.64, T.AdditiveBlending);
  dropletMaterial.map=softMask(owner);const dropletGeometry = new T.PlaneGeometry(1,1);
  owner.geometries.push(dropletGeometry);
  const droplets: Droplet[] = [];
  for (let index = 0; index < 54; index += 1) {
    const spread = (index * 0.6180339887) % 1;
    const u = CLOUDBREAK_SPRAY_BOUNDS.uMin + spread * (CLOUDBREAK_SPRAY_BOUNDS.uMax - CLOUDBREAK_SPRAY_BOUNDS.uMin);
    const v = CLOUDBREAK_SPRAY_BOUNDS.vMin + ((index * 0.173) % 1) * (CLOUDBREAK_SPRAY_BOUNDS.vMax - CLOUDBREAK_SPRAY_BOUNDS.vMin);
    const particleMat=dropletMaterial.clone();owner.materials.push(particleMat);const droplet = mesh(owner, sprayRoot, dropletGeometry, particleMat, 'Cloudbreak spray droplet');
    droplets.push({mesh: droplet, u, v, phase: (index * 0.371) % 1, size: 0.015 + (index % 5) * 0.003, speed: 0.68 + (index % 7) * 0.045});
  }
  const wispMaterial = basic(owner, 0xd7f5ee, 0.24, T.AdditiveBlending);wispMaterial.map=softMask(owner);
  const wispGeometry = new T.PlaneGeometry(1, 1, 1, 1);
  owner.geometries.push(wispGeometry);
  const wisps: Wisp[] = [];
  for (let index = 0; index < 14; index += 1) {
    const u = 0.18 + ((index * 0.074) % 0.24);
    const v = .294+Math.max(0,u-.21)*.24;
    const mistMat=wispMaterial.clone();owner.materials.push(mistMat);const wisp = mesh(owner, sprayRoot, wispGeometry, mistMat, 'Cloudbreak soft wind spray wisp');
    wisps.push({mesh: wisp, u, v, phase: index * 0.91, size: 0.38 + (index % 4) * 0.08});
  }
  return {droplets, wisps};
}

/**
 * Localized Cloudbreak water motion. It is deliberately a child overlay: the
 * plate shader remains responsible for refraction and the mask callback keeps
 * this pass away from the baked boats, island, foliage, and shore.
 */
export function createCloudbreakWaterEffects(options: CloudbreakWaterEffectsOptions): CloudbreakWaterEffects {
  const owner: Owner = {geometries: [], materials: [],textures:[]};
  const root = new T.Group();
  root.name = 'Cloudbreak localized water motion';
  root.renderOrder = 7;
  const spray = createSpray(owner, root, options);
  const actors = [...spray.droplets, ...spray.wisps];
  let disposed = false;
  let paused = false;
  let time = 0;

  root.traverse((object) => {
    if (object instanceof T.Mesh) object.frustumCulled = false;
  });

  const update = (nextTime: number, playing = true) => {
    if (disposed) return;
    paused = !playing;
    if (!playing) return;
    time = nextTime;
    const crest = CLOUDBREAK_SPRAY_BOUNDS;
    spray.droplets.forEach((droplet) => {
      const age = (time * droplet.speed + droplet.phase) % 1;
      const wind = age * (0.035 + 0.010 * Math.sin(droplet.phase * TAU));
      const lift = age * (0.045 + 0.012 * Math.sin(droplet.phase * 5));
      const u = clamp(droplet.u + wind, crest.uMin - 0.015, crest.uMax + 0.09);
      const v = clamp(droplet.v - lift + Math.sin(time * 3.1 + droplet.phase * TAU) * 0.007, 0.16, 0.37);
      place(options, droplet.mesh, u, v, 0.064);
      const pulse = Math.sin(age*Math.PI);(droplet.mesh.material as T.MeshBasicMaterial).opacity=pulse*.38;
      droplet.mesh.scale.set(droplet.size * (0.82 + pulse * 0.65), droplet.size * (0.95 + pulse * 1.3), droplet.size * (0.72 + pulse * 0.45));
      droplet.mesh.visible = age < 0.96 && options.waterMask(droplet.u, droplet.v) > 0.02;
    });
    spray.wisps.forEach((wisp) => {
      const age = (time * 0.24 + wisp.phase * 0.07) % 1;
      const u = clamp(wisp.u + age * 0.055, crest.uMin - 0.01, crest.uMax + 0.12);
      const v = clamp(wisp.v - age * 0.075 + Math.sin(time * 1.2 + wisp.phase) * 0.006, 0.16, 0.37);
      place(options, wisp.mesh, u, v, 0.070);
      (wisp.mesh.material as T.MeshBasicMaterial).opacity=Math.sin(age*Math.PI)*.30;wisp.mesh.scale.set(wisp.size * (1.0 + age * 1.4), 0.12 + age * 0.22, 1);
      wisp.mesh.rotation.z = -0.14 + Math.sin(time * 0.9 + wisp.phase) * 0.10;
      wisp.mesh.visible = options.waterMask(wisp.u, wisp.v) > 0.02;
    });
  };

  update(0, true);
  return {
    root,
    update,
    diagnostics: () => ({sprayParticles: spray.droplets.length, sprayWisps: spray.wisps.length, lagoonFoamLines: 0, lagoonGlints: 0, paused, time}),
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      new Set(owner.geometries).forEach((geometry) => geometry.dispose());owner.textures.forEach(t=>t.dispose());
      owner.materials.forEach((materialValue) => materialValue.dispose());
    },
  };
}
