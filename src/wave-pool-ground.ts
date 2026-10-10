import * as THREE from 'three';
import {addHaze, type HazeUniforms} from './real-coast';

/**
 * The wave pool's ground: the satellite plate the map shows (wave-pool-california-satellite-v1.png) draped
 * around the pool at its true scale, so the deck, lawns, paths, roads and parking sit exactly where the map
 * has them, and California farmland beyond it to the horizon: fields of orchards, fallow and plowed ground
 * and the odd green crop, dirt roads between them, all fading into the haze. Plate frame: x along the
 * pool, z across it (the plate's south +z), metres from the pool's centre.
 */
export const PLATE_PIXELS = 1254;
/** Metres per plate pixel, and the plate pixel at the pool's centre (the plate's pool is 1066 x 207 px). */
export const PLATE_METRES_PER_PIXEL = .7;
export const PLATE_POOL_CENTRE: readonly [number, number] = [631, 619.5];
/** Plate pixel (on the 1254 px plate) to the plate frame, metres. */
export const platePoint = (px: number, py: number): [number, number] => [(px - PLATE_POOL_CENTRE[0]) * PLATE_METRES_PER_PIXEL, (py - PLATE_POOL_CENTRE[1]) * PLATE_METRES_PER_PIXEL];

/** Farmland beyond the plate: a grid of fields, each with a crop. */
export const FIELD_SIZE: readonly [number, number] = [380, 300];
export const FIELD_GRID = 48;
export type FieldKind = 'orchard' | 'fallow' | 'plowed' | 'green' | 'stubble';
const KINDS: readonly FieldKind[] = ['orchard', 'fallow', 'plowed', 'green', 'stubble'];
/** Deterministic field crops (the same table drives the ground shader and the 3D orchards). */
export function fieldAt(ix: number, iz: number): {kind: FieldKind; rows: number; shade: number} {
  let h = Math.imul(ix * 73856093 ^ iz * 19349663, 0x5bd1e995) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15;
  const u = (h & 0xffff) / 0x10000, v = ((h >>> 16) & 0xff) / 256;
  const kind = u < .46 ? 'orchard' : u < .66 ? 'fallow' : u < .8 ? 'stubble' : u < .92 ? 'plowed' : 'green';
  return {kind, rows: (h >>> 24) & 1, shade: v};
}
/** Field cell (indices) of a plate-frame point. */
export const fieldCell = (x: number, z: number): [number, number] => [Math.floor(x / FIELD_SIZE[0]), Math.floor(z / FIELD_SIZE[1])];
/** Orchard tree spacing (m) in the ground texture; 3D orchards stand on every other one. */
export const ORCHARD_SPACING = 7.5;

function fieldTexture() {
  const data = new Uint8Array(FIELD_GRID * FIELD_GRID * 4);
  for (let j = 0; j < FIELD_GRID; j++) for (let i = 0; i < FIELD_GRID; i++) {
    const f = fieldAt(i - FIELD_GRID / 2, j - FIELD_GRID / 2), o = (j * FIELD_GRID + i) * 4;
    data[o] = KINDS.indexOf(f.kind) * 50; data[o + 1] = f.rows * 255; data[o + 2] = Math.round(f.shade * 255); data[o + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, FIELD_GRID, FIELD_GRID, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.needsUpdate = true;
  return texture;
}

const groundGLSL = /* glsl */`
uniform sampler2D poolPlate,poolFields;
uniform float poolPlateReady;
varying vec3 vPlateFrame;
varying float vViewDistance;
vec3 srgb(vec3 c){return pow(c/255.,vec3(2.2));}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 poolFarmland(vec2 p,float footprint){
  vec2 cellSize=vec2(${FIELD_SIZE[0]}.,${FIELD_SIZE[1]}.),cell=floor(p/cellSize),f=fract(p/cellSize);
  vec4 field=texelFetch(poolFields,ivec2(clamp(cell+${FIELD_GRID / 2}.,0.,${FIELD_GRID - 1}.)),0);
  float kind=floor(field.r*255./50.+.5),shade=field.b,large=vnoise(p*.004),fine=vnoise(p*.09);
  vec3 soil=mix(srgb(vec3(168.,134.,99.)),srgb(vec3(190.,160.,124.)),large*.7+shade*.3)*(.94+.1*fine);
  vec3 col=soil;
  float detail=1.-smoothstep(1.2,3.5,footprint);
  if(kind<.5){
    // Orchard: rows of dark round trees with their shadows (the sun high in the south).
    vec2 q=(field.g>.5?p.yx:p)/${ORCHARD_SPACING.toFixed(1)};vec2 id=floor(q),r=fract(q)-.5;
    float d=length(r-(vec2(h21(id),h21(id+7.))-.5)*.12),size=.3+.06*h21(id+3.);
    float canopy=1.-smoothstep(size-.05,size+.03,d),shadow=1.-smoothstep(size-.08,size+.05,length(r-vec2(.12,.16)));
    vec3 leaf=mix(srgb(vec3(42.,50.,33.)),srgb(vec3(66.,74.,46.)),h21(id+11.));
    vec3 near=mix(mix(soil,soil*.55,shadow*.8),leaf,canopy);
    col=mix(mix(soil*.8,leaf,.42),near,detail);
  }else if(kind<1.5){
    col=soil*(1.02+.05*vnoise(p*.03));
  }else if(kind<2.5){
    // Plowed: furrows across the field.
    float furrow=.5+.5*sin((field.g>.5?p.x:p.y)*2.1);
    col=mix(soil*.86,mix(soil*.72,soil*.95,furrow),detail)*vec3(1.,.96,.92);
  }else if(kind<3.5){
    col=mix(srgb(vec3(96.,104.,62.)),srgb(vec3(122.,124.,74.)),large)*(.92+.12*fine);
  }else{
    float stripe=.5+.5*sin((field.g>.5?p.x:p.y)*.7);
    col=mix(srgb(vec3(196.,172.,128.)),srgb(vec3(212.,190.,146.)),mix(.5,stripe,detail))*(.95+.08*fine);
  }
  // Dirt farm roads along the field edges.
  vec2 edge=min(f,1.-f)*cellSize;float road=1.-smoothstep(2.5,4.5,min(edge.x,edge.y));
  return mix(col,srgb(vec3(186.,160.,124.)),road*.9);
}
vec3 poolGround(){
  vec2 p=vPlateFrame.xz,footprint2=fwidth(p);float footprint=max(footprint2.x,footprint2.y);
  vec2 uv=(p/${PLATE_METRES_PER_PIXEL}+vec2(${PLATE_POOL_CENTRE[0]},${PLATE_POOL_CENTRE[1]}))/${PLATE_PIXELS}.;
  float inside=smoothstep(0.,.07,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)))*poolPlateReady;
  vec3 plate=texture2D(poolPlate,vec2(uv.x,1.-uv.y)).rgb;
  vec3 farm=poolFarmland(p,footprint);
  return mix(farm,plate,inside);
}
`;

/**
 * The ground: a plane at deck height reaching `radius` metres out, with the pool cut out of it (a rounded
 * rectangle `length` x `width`, corner radius `corner`). Lit like the rest of the scene; its colour comes from
 * the plate, then the farmland, then the haze (setHaze).
 */
export function createWavePoolGround(o: {length: number; width: number; corner: number; deckHeight: number; radius: number}, haze: HazeUniforms) {
  const outer = new THREE.Shape();
  outer.moveTo(-o.radius, -o.radius); outer.lineTo(o.radius, -o.radius); outer.lineTo(o.radius, o.radius); outer.lineTo(-o.radius, o.radius); outer.closePath();
  const hole = new THREE.Path(), hl = o.length / 2, hw = o.width / 2, r = o.corner;
  hole.moveTo(-hl + r, -hw); hole.lineTo(hl - r, -hw); hole.quadraticCurveTo(hl, -hw, hl, -hw + r); hole.lineTo(hl, hw - r);
  hole.quadraticCurveTo(hl, hw, hl - r, hw); hole.lineTo(-hl + r, hw); hole.quadraticCurveTo(-hl, hw, -hl, hw - r); hole.lineTo(-hl, -hw + r);
  hole.quadraticCurveTo(-hl, -hw, -hl + r, -hw);
  outer.holes.push(hole);
  const geometry = new THREE.ShapeGeometry(outer, 12);
  // The shape is drawn in x, y: lay it flat, facing up (y becomes -z; the hole is symmetric).
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, o.deckHeight, 0);
  const fields = fieldTexture();
  const uniforms = {poolPlate: {value: null as THREE.Texture | null}, poolFields: {value: fields}, poolPlateReady: {value: 0}};
  const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .93, metalness: 0, side: THREE.DoubleSide});
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlateFrame;\nvarying float vViewDistance;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPlateFrame=position;vViewDistance=-mvPosition.z;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + groundGLSL)
      .replace('#include <map_fragment>', 'diffuseColor.rgb*=poolGround();');
  };
  material.customProgramCacheKey = () => 'wave-pool-ground-v1';
  // The farmland fades into the horizon haze as the realistic coasts' land does.
  addHaze(material, haze, 'wave-pool-ground');
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Wave pool ground: satellite plate and farmland';
  mesh.receiveShadow = true;
  if (typeof document !== 'undefined') {
    new THREE.TextureLoader().load('/assets/atlas/wave-pool-california-satellite-v1.png', texture => {
      texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; texture.generateMipmaps = true;
      uniforms.poolPlate.value = texture; uniforms.poolPlateReady.value = 1;
    });
  }
  return {
    mesh,
    dispose() { geometry.dispose(); material.dispose(); fields.dispose(); uniforms.poolPlate.value?.dispose(); },
  };
}
