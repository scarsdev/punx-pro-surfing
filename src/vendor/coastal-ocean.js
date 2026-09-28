/**
 * Adapted from iamtechartist/ocean-simulation (MIT, copyright 2026 Techartist).
 * Source: https://github.com/iamtechartist/ocean-simulation
 * See ../../../THIRD_PARTY_NOTICES/ocean-simulation-LICENSE.txt.
 * Breakwater adaptation: local scene transforms, standard-depth optical passes,
 * supplied bathymetry, bounded ceremony quality, and explicit resource lifetime.
 */
import * as THREE from 'three';
import {makeFoamNoise} from './shorebreak/foam-noise.js';
import {shoreBreakFoamGLSL} from '../shorebreak-foam';
async function buildCoastalField(THREE, heightData, heightResolution, extent, compact, floatLinear = true, swellAngle = 1.45) {
  const n = compact ? 256 : 384, dx = extent / n;
  const direction = [Math.cos(swellAngle), Math.sin(swellAngle)];
  const k0 = 2 * Math.PI / 78, omega2 = 9.81 * k0, c0 = Math.sqrt(9.81 / k0);
  const bed = new Float32Array(n * n), slow = new Float32Array(n * n);
  const travel = new Float64Array(n * n).fill(1e8);
  const fixed = new Uint8Array(n * n);
  const readBed = (x, z) => {
    const ix = Math.max(0, Math.min(heightResolution - 1, Math.floor((x / extent + .5) * heightResolution)));
    const iz = Math.max(0, Math.min(heightResolution - 1, Math.floor((z / extent + .5) * heightResolution)));
    return THREE.DataUtils.fromHalfFloat(heightData[(iz * heightResolution + ix) * 4]);
  };
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x, wx = (x + .5) * dx - extent * .5, wz = (z + .5) * dx - extent * .5;
    bed[i] = readBed(wx, wz);
    const h = Math.max(.38, -bed[i]);
    let k = Math.max(k0, Math.sqrt(omega2 / (9.81 * h)));
    for (let j = 0; j < 5; j++) {
      const t = Math.tanh(k * h);
      k = Math.max(k0, k - (9.81 * k * t - omega2) / (9.81 * (t + k * h * (1 - t * t))));
    }
    slow[i] = k / Math.sqrt(omega2);
    // Waves cannot travel through land or through emerged rock tops.
    if (bed[i] > 1.8) continue;
    if (x === (direction[0] >= 0 ? 0 : n-1) || z === (direction[1] >= 0 ? 0 : n-1)) {
      travel[i] = ((wx + extent) * direction[0] + (wz + extent) * direction[1]) / c0;
      fixed[i] = 1;
    }
  }
  // Monotone Godunov fast sweeps solve |grad T| = 1 / c(h), allowing arrival
  // around both sides of headlands. No circular island influence mask is used.
  for (let cycle = 0; cycle < 8; cycle++) {
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      for (let zz = 0; zz < n; zz++) for (let xx = 0; xx < n; xx++) {
        const x = sx > 0 ? xx : n - xx - 1, z = sz > 0 ? zz : n - zz - 1, i = z * n + x;
        if (fixed[i] || bed[i] > 1.8) continue;
        const a = Math.min(x ? travel[i - 1] : 1e8, x + 1 < n ? travel[i + 1] : 1e8);
        const b = Math.min(z ? travel[i - n] : 1e8, z + 1 < n ? travel[i + n] : 1e8);
        const step = slow[i] * dx, diff = Math.abs(a - b);
        const value = diff >= step ? Math.min(a, b) + step : (a + b + Math.sqrt(Math.max(0, 2 * step * step - diff * diff))) * .5;
        travel[i] = Math.min(travel[i], value);
      }
    }
    await new Promise(requestAnimationFrame);
  }
  const data = new Float32Array(n * n * 4);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x, wx = (x + .5) * dx - extent * .5, wz = (z + .5) * dx - extent * .5;
    const reference = ((wx + extent) * direction[0] + (wz + extent) * direction[1]);
    if (travel[i] > 1e7) { data.set([0, ...direction, .04], i * 4); continue; }
    const validTime = j => travel[j] > 1e7 ? travel[i] : travel[j];
    const gx = validTime(z * n + Math.min(n - 1, x + 1)) - validTime(z * n + Math.max(0, x - 1));
    const gz = validTime(Math.min(n - 1, z + 1) * n + x) - validTime(Math.max(0, z - 1) * n + x);
    const length = Math.hypot(gx, gz) || 1;
    let exposure = 0;
    // Directional fetch integrates a fan of incident swell rays. Penumbras,
    // headland exposure and cove shelter follow terrain, including large rocks.
    for (let ray = -3; ray <= 3; ray++) {
      const angle = swellAngle + ray * .14, rx = Math.cos(angle), rz = Math.sin(angle);
      let energy = 1;
      for (let step = 1; step <= 28; step++) {
        const distance = step * 12;
        const h = readBed(wx - rx * distance, wz - rz * distance);
        if (h > .8) { energy = .025; break; }
        if (h > -.5) energy *= .87;
      }
      exposure += energy / 7;
    }
    // Diffracted arrivals retain some energy; blocked lee water stays quiet.
    exposure = .09 + .91 * exposure;
    data.set([Math.max(-10, Math.min(800, travel[i] * c0 - reference)), gx / length, gz / length, exposure], i * 4);
  }
  const pixels = floatLinear ? data : Uint16Array.from(data,value=>THREE.DataUtils.toHalfFloat(value));
  const texture = new THREE.DataTexture(pixels, n, n, THREE.RGBAFormat, floatLinear ? THREE.FloatType : THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return { texture, data, resolution: n, direction, c0 };
}

const coastalGLSL = `
  uniform sampler2D uCoastMap;
  uniform float uSwellGain, uSurfaceWind;
  uniform vec2 uWindDirection, uSwellDirection;
  vec4 coastField(vec2 p) {
    vec2 uv = p / 1100.0 + .5;
    vec4 c = texture2D(uCoastMap, clamp(uv, .001, .999));
    float edge = 1.0 - smoothstep(.41, .495, max(abs(uv.x - .5), abs(uv.y - .5)));
    c = mix(vec4(0.0, uSwellDirection, 1.0), c, edge);
    c.a=clamp(c.a,.0,1.0);
    c.yz *= inversesqrt(max(dot(c.yz,c.yz),1e-8));
    return c;
  }
  float energyRegion(vec2 p) {
    // Very broad moving interference envelopes; no small stationary noise.
    return .88 + .09 * sin(dot(p, vec2(.0031, .0017)) - uTime * .012)
      + .065 * sin(dot(p, vec2(-.0013, .0041)) + uTime * .009);
  }
  vec2 swellCoordinates(vec2 p, vec4 c) { return p + uSwellDirection * c.x; }
  vec2 windCoordinates(vec2 p) {
    return vec2(dot(p, uWindDirection), dot(p, vec2(-uWindDirection.y, uWindDirection.x)));
  }
  vec2 turnSwell(vec2 v, vec2 direction) {
    vec2 base = uSwellDirection;
    return direction * dot(v, base) + vec2(-direction.y, direction.x) * dot(v, vec2(-base.y, base.x));
  }
  vec2 turnWind(vec2 v) { return uWindDirection * v.x + vec2(-uWindDirection.y, uWindDirection.x) * v.y; }
  float coastalDepth(vec2 p) { return max(.05, -texture2D(uHeightMap, clamp(p / 1100.0 + .5, .001, .999)).r); }
  // Local foam is excess surf/rock whitewater. Offshore whitecaps already live
  // in the ocean-wide spectral history, so they must not fill a finite tile.
  float coastalFoamSupport(float depth) { return 1.0-smoothstep(22.0,40.0,depth); }
  float swellEnvelope(float depth, float exposure) {
    float kh = .08055 * depth;
    float shoal = clamp(pow(1.0 / max(.05, tanh(kh)), .25) * mix(.86, 1.0, smoothstep(12.0, 45.0, depth)), .86, 1.8);
    float energy = sqrt(exposure);
    // Depth-limited saturation dissipates breakers, after the shoaling gain.
    float limit = min(1.0, (.36 * depth + .065) / max(.08, .64 * uSwellGain * shoal * energy));
    return shoal * energy * limit;
  }
  float breakerPotential(vec2 p, float crest, float compression) {
    vec4 c = coastField(p);
    float depth = coastalDepth(p);
    float height = 1.5 * uSwellGain * sqrt(c.a);
    float instability = smoothstep(.48, .9, height / max(.3, depth));
    // Only the upper part of an unstable crest injects whitewater. Testing
    // any positive elevation made every passing half-wave whiten the shelf.
    float amplitude = max(.12,.64*uSwellGain*swellEnvelope(depth,c.a));
    float crestEvent = smoothstep(.45,1.05,crest/amplitude);
    float exposure = smoothstep(.08,.65,c.a);
    return instability * crestEvent * smoothstep(.05,.5,depth)
      * (1.0-smoothstep(9.0,18.0,depth)) * exposure
      + compression * .10 * exposure;
  }
`;

const historyGLSL = `
  uniform sampler2D uFoamWide, uFoamNear;
  uniform vec3 uFoamRegion;
  uniform float uFoamDetail;
  vec4 coastalHistory(vec2 p) {
    vec2 wideUV = p / 760.0 + .5;
    float wideEdge = max(abs(wideUV.x-.5),abs(wideUV.y-.5));
    vec4 wide = vec4(0);
    if (wideEdge < .498) wide = texture2D(uFoamWide,clamp(wideUV,.001,.999)) * (1.0-smoothstep(.475,.498,wideEdge));
    vec2 uv = (p - uFoamRegion.xy) / uFoamRegion.z + .5;
    float blend = (1.0 - smoothstep(.32, .47, max(abs(uv.x - .5), abs(uv.y - .5)))) * uFoamDetail;
    if (blend < .001) return wide;
    return mix(wide, texture2D(uFoamNear, clamp(uv, .001, .999)), blend);
  }
`;

function createFoamSystem({ THREE, compact, floatTarget, simulationMaterial, runPass, clearSimulation, uniforms, spectrumGLSL, noiseGLSL }) {
  const shared = { uFoamWide: { value: null }, uFoamNear: { value: null }, uFoamRegion: { value: new THREE.Vector3(40, 100, 128) }, uFoamDetail: { value: 0 } };
  const levels = [
    { size: compact ? 192 : 256, region: new THREE.Vector3(0, 0, 760) },
    { size: compact ? 256 : 384, region: shared.uFoamRegion.value.clone() }
  ];
  const material = simulationMaterial({ ...uniforms, ...shared, uPrevious: { value: null }, uRegion: { value: new THREE.Vector3() }, uPreviousRegion: { value: new THREE.Vector3() }, uSize: { value: 768 }, uDelta: { value: 1 / 30 }, uNear: { value: 0 } }, `
    uniform sampler2D uHeightMap, uPrevious, uFoamWide;
    uniform vec3 uRegion, uPreviousRegion;
    uniform float uTime, uSize, uDelta, uStorm, uNear;
    ${noiseGLSL}
    ${spectrumGLSL}
    vec4 previousAt(vec2 p) {
      vec2 uv = (p - uPreviousRegion.xy) / uPreviousRegion.z + .5;
      if (max(abs(uv.x-.5), abs(uv.y-.5)) > .496) {
        return uNear > .5 ? texture2D(uFoamWide, clamp(p / 760.0 + .5, .001, .999)) : vec4(0);
      }
      return texture2D(uPrevious, uv);
    }
    void main() {
      vec2 uv = gl_FragCoord.xy / uSize;
      vec2 p = uRegion.xy + (uv - .5) * uRegion.z;
      vec4 bed = texture2D(uHeightMap, p / 1100.0 + .5);
      if (bed.g > 2.1) { gl_FragColor = vec4(0); return; }
      float interactionDepth = max(.05,-bed.r);
      if (interactionDepth >= 40.0) { gl_FragColor=vec4(0); return; }
      // Only transport foam that escaped the surf here; do not regenerate
      // offshore FFT whitecaps inside the rectangular coastal allocation.
      if (interactionDepth > 28.0) {
        vec4 old = previousAt(p-uWindDirection*(.22+uSurfaceWind*.18)*uDelta);
        float coverage = old.r*exp(-uDelta/mix(4.0,12.0,uStorm));
        gl_FragColor = vec4(coverage,old.g*exp(-uDelta*.85),0,0);
        return;
      }
      float stepSize = 1.8;
      vec2 grad = vec2(
        texture2D(uHeightMap, (p + vec2(stepSize,0)) / 1100.0 + .5).r - texture2D(uHeightMap, (p - vec2(stepSize,0)) / 1100.0 + .5).r,
        texture2D(uHeightMap, (p + vec2(0,stepSize)) / 1100.0 + .5).r - texture2D(uHeightMap, (p - vec2(0,stepSize)) / 1100.0 + .5).r) / (2.0 * stepSize);
      vec2 inland = grad * inversesqrt(max(dot(grad,grad),1e-8));
      vec4 coast = coastField(p);
      float depth = max(.05, -bed.g);
      vec3 wave = waveDisplacement(p, uRegion.z / uSize, 1.0);
      vec2 slope = waveSlopeFiltered(p, uRegion.z / uSize, 1.0);
      float compression = smoothstep(.3, .75, length(slope)) * smoothstep(.1, .8, wave.y);
      float breaking = clamp(breakerPotential(p, wave.y, compression), 0.0, 1.0);
      vec4 local = previousAt(p);
      // Shoreward bore momentum, offshore drainage, orbital drift, wind drift,
      // and a divergence-free eddy perturbation around obstacle gradients.
      // Sample the incoming bore offshore, then delay it by distance up the beach.
      vec2 shoreSource = p - inland * (10.0 + max(0.0,bed.g) * 5.0);
      vec3 arriving = waveDisplacement(shoreSource, .65, 1.0);
      float runPulse = smoothstep(-.10, .40, arriving.y);
      float surf = 1.0 - smoothstep(.4, 6.0, depth);
      vec2 flow = coast.yz * (.32 + breaking * 1.7) + uWindDirection * uSurfaceWind * .14 * coast.a;
      flow += inland * surf * (runPulse * 1.8 - .65 - local.b * .35);
      float eddy = sin(dot(p, vec2(.52,.37)) - uTime * .8) * cos(dot(p,vec2(-.27,.43)) + uTime*.57);
      flow += vec2(-grad.y, grad.x) * clamp(bed.b * 5.0 + local.r * 1.8, 0.0, 3.0) * eddy;
      flow -= inland * max(0.0, dot(flow, inland)) * smoothstep(.0, .7, bed.r) * bed.b;
      float speed = length(flow);
      flow *= min(1.0, 4.5 / max(.001, speed));
      vec2 advected = p - flow * uDelta;
      vec4 old = previousAt(advected);
      float life = mix(2.8, 7.0, coast.a) * mix(1.0, 1.4, uStorm);
      float foam = old.r * exp(-uDelta / life);
      float fresh = old.g * exp(-uDelta * .85);
      float shallowSlope = length(grad);
      float runupGain = mix(1.55,.8,smoothstep(.10,.45,shallowSlope));
      float reach = clamp(.08 + max(0.0,arriving.y) * runupGain + breaking * .23, .0, 1.6);
      reach *= .8 + .2 * noise2(p * .29 + flow * uTime * .06);
      float water = max(0.0, reach - bed.g) * (1.0 - smoothstep(.5, 2.0, bed.g));
      float swash = mix(local.b, clamp(water, 0.0, .22), 1.0 - exp(-uDelta * (water > local.b ? 4.0 : .75)));
      float impact = bed.b * smoothstep(-1.5, .1, bed.r) * compression * .65;
      float surfSource = 1.0-smoothstep(14.0,28.0,interactionDepth);
      float source = (breaking * .50 + compression * .025 * coast.a) * surfSource + impact;
      source += smoothstep(.025,.11, swash) * (1.0 - smoothstep(.0,.45, swash)) * smoothstep(-.35,.08,bed.g) * runPulse * .10;
      float deposited = 1.0 - exp(-uDelta * source * 1.7);
      foam = clamp(foam + (1.0 - foam) * deposited, 0.0, 1.0);
      fresh = max(fresh, deposited * 3.5);
      // A holds recent wetting history in place while foam R/G is transported.
      float wet = max(local.a * exp(-uDelta / 38.0), smoothstep(.008,.07,swash));
      foam *= 1.0 - smoothstep(.05,.8, bed.r) * bed.b;
      gl_FragColor = vec4(foam, clamp(fresh,0.0,1.0), swash, wet);
    }
  `);
  levels.forEach(level => {
    level.elapsed = 0;
    level.targets = [floatTarget(level.size, level.size), floatTarget(level.size, level.size)];
    level.index = 0;
    for (const target of level.targets) {
      target.texture.minFilter = target.texture.magFilter = THREE.LinearFilter;
      target.texture.wrapS = target.texture.wrapT = THREE.ClampToEdgeWrapping;
      runPass(clearSimulation, target);
    }
  });
  shared.uFoamWide.value = levels[0].targets[0].texture;
  shared.uFoamNear.value = levels[1].targets[0].texture;
  return {
    uniforms: shared, levels,
    update(delta, camera, target, quality) {
      const vx=target.x-camera.position.x,vz=target.z-camera.position.z;
      const length=Math.max(1,Math.hypot(vx,vz));
      const ahead=Math.min(length,Math.max(18,Math.min(42,camera.position.y*2.4)));
      const focusX=camera.position.x+vx/length*ahead,focusZ=camera.position.z+vz/length*ahead;
      const detail = camera.position.y < 65 ? 1 : 0;
      shared.uFoamDetail.value += (detail - shared.uFoamDetail.value) * (1 - Math.exp(-delta * 2));
      for (let i = 0; i < levels.length; i++) {
        const level = levels[i];
        if (i === 1 && detail === 0 && shared.uFoamDetail.value < .005) { level.elapsed=0; continue; }
        level.elapsed += delta;
        // Meter-sized distant cells can advance less often than the close field.
        const interval = i === 0 ? (quality < .7 ? 1/10 : 1/15) : (quality < .7 ? 1/24 : 1/30);
        if (level.elapsed < interval) continue;
        const dt = Math.min(level.elapsed,.12); level.elapsed=0;
        material.uniforms.uPreviousRegion.value.copy(level.region);
        if (i === 1) level.region.set(Math.round(focusX / 8) * 8, Math.round(focusZ / 8) * 8, 128);
        material.uniforms.uRegion.value.copy(level.region);
        material.uniforms.uPrevious.value = level.targets[level.index].texture;
        material.uniforms.uSize.value = level.size;
        material.uniforms.uDelta.value = dt;
        material.uniforms.uNear.value = i;
        level.index = 1 - level.index;
        runPass(material, level.targets[level.index]);
        shared[i ? 'uFoamNear' : 'uFoamWide'].value = level.targets[level.index].texture;
      }
      shared.uFoamRegion.value.copy(levels[1].region);
    }
  };
}


// optics.js
// Analytic capillary slopes, integrated over the pixel footprint. Unresolved
// slope energy is transferred into the BRDF rather than aliased into sparkle.
const microSurfaceGLSL = `
  vec3 microSurface(vec2 p, float footprint, float shelter) {
    vec2 windP = windCoordinates(p);
    float patches = .62 + .38 * sin(dot(p,vec2(.013,.019)) - uTime*.034)
      * sin(dot(p,vec2(-.027,.009)) + uTime*.023);
    // A cove blocks incoming swell, but its surface still feels the local wind.
    float strength = (.24 + .76 * min(1.8,uSurfaceWind)) * mix(.65,1.0,shelter) * patches;
    // Beyond this footprint the longest micro band has <0.007% amplitude.
    // Integrate its variance directly instead of evaluating six invisible phases.
    if (footprint > .35) return vec3(0,0,.5*.018*.018*strength*strength*(1.0-pow(.87,12.0))/(1.0-.87*.87));
    vec2 slope = vec2(0);
    float variance = .0;
    for (int i = 0; i < 6; i++) {
      float f = float(i);
      float angle = -.65 + f * .267 + .15*sin(f*4.7);
      vec2 direction = vec2(cos(angle),sin(angle));
      float k = 21.0 * pow(1.53,f);
      float omega = sqrt(9.81*k + .000074*k*k*k);
      float phase = dot(windP,direction)*k - uTime*omega + sin(dot(p,vec2(.37,-.29))+f)*.3;
      float amplitude = .018 * pow(.87,f) * strength;
      float bandFilter = exp(-.18*k*k*footprint*footprint);
      slope += direction * cos(phase) * amplitude * bandFilter;
      variance += amplitude*amplitude*.5*(1.0-bandFilter*bandFilter);
    }
    return vec3(turnWind(slope), variance);
  }
`;



/** Scene-local coastal ocean. Call prepare immediately before the scene render. */
export async function createCoastalOcean({ renderer, scene, camera, parent, seaLevel, sampleBed, sampleBedColor, style, compact=false, signal }) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) throw new Error('Coastal water requires floating point render targets.');
  const resources = new Set();
  const own = value => { resources.add(value); return value; };
  const root = new THREE.Group(); root.name = style.name+' FFT coastal water';
  root.position.y = seaLevel;
  const terrainSize = 1100, mapResolution = 384;
  const heightData = new Uint16Array(mapResolution*mapResolution*4);
  for (let z=0;z<mapResolution;z++) for (let x=0;x<mapResolution;x++) {
    const h=sampleBed((x+.5)/mapResolution*terrainSize-terrainSize/2,(z+.5)/mapResolution*terrainSize-terrainSize/2);
    const i=(z*mapResolution+x)*4;
    heightData[i]=heightData[i+1]=THREE.DataUtils.toHalfFloat(h);
    heightData[i+2]=0;heightData[i+3]=THREE.DataUtils.toHalfFloat(1);
  }
  const heightMap=own(new THREE.DataTexture(heightData,mapResolution,mapResolution,THREE.RGBAFormat,THREE.HalfFloatType));
  heightMap.minFilter=heightMap.magFilter=THREE.LinearFilter;
  heightMap.wrapS=heightMap.wrapT=THREE.ClampToEdgeWrapping;heightMap.needsUpdate=true;
  const bedColors=new Float32Array(mapResolution*mapResolution*4);
  if(sampleBedColor)for(let z=0;z<mapResolution;z++)for(let x=0;x<mapResolution;x++){
    const c=sampleBedColor((x+.5)/mapResolution*terrainSize-terrainSize/2,(z+.5)/mapResolution*terrainSize-terrainSize/2);
    bedColors.set([...c,1],(z*mapResolution+x)*4);
  }
  const bedColorMap=own(new THREE.DataTexture(Uint16Array.from(bedColors,v=>THREE.DataUtils.toHalfFloat(v)),mapResolution,mapResolution,THREE.RGBAFormat,THREE.HalfFloatType));
  bedColorMap.minFilter=bedColorMap.magFilter=THREE.LinearFilter;bedColorMap.needsUpdate=true;
  let coastalField;
  try { coastalField=await buildCoastalField(THREE,heightData,mapResolution,terrainSize,compact,renderer.extensions.has('OES_texture_float_linear'),style.swellAngle); }
  catch(error) { resources.forEach(r=>r.dispose()); throw error; }
  own(coastalField.texture);
  if(signal?.aborted){resources.forEach(r=>r.dispose());throw new DOMException('Coastal scene was closed','AbortError');}
  const startupTarget=renderer.getRenderTarget(),startupTone=renderer.toneMapping;
  renderer.toneMapping=THREE.NoToneMapping;
  try {
  const timeUniform={value:0},sunDirection=new THREE.Vector3(-.45,.85,.24).normalize();
  let ready=false,frame=0,disposed=false;
  let seed=1972;
  const random=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const TAU=Math.PI*2;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const noiseGLSL = `
    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * .1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    float noise2(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + 1.0), u.x), u.y);
    }
    float fractal(vec2 p) {
      mat2 turn = mat2(.80, .60, -.60, .80);
      float f = .55 * noise2(p);
      p = turn * p * 2.03 + 17.1;
      f += .28 * noise2(p);
      p = turn * p * 2.07 - 9.2;
      return f + .17 * noise2(p);
    }
  `;
  const fftResolutions = compact ? [64, 64, 64] : [128, 128, 64];
  const simulationScene = new THREE.Scene();
  const simulationCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const simulationQuad = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)));
  simulationQuad.frustumCulled = false;
  simulationScene.add(simulationQuad);
  const passVertex = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const simulationMaterial = (uniforms, fragmentShader) => own(new THREE.ShaderMaterial({ uniforms, vertexShader: passVertex, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }));
  const floatTarget = (width, height, mipmaps = false) => {
    const target = own(new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false }));
    target.texture.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
    target.texture.magFilter = mipmaps ? THREE.LinearFilter : THREE.NearestFilter;
    target.texture.generateMipmaps = mipmaps;
    target.texture.wrapS = target.texture.wrapT = THREE.RepeatWrapping;
    return target;
  };
  const runPass = (material, target) => { simulationQuad.material = material; renderer.setRenderTarget(target); renderer.render(simulationScene, simulationCamera); };
  const clearSimulation = simulationMaterial({}, 'void main() { gl_FragColor = vec4(0.0); }');
  const gaussian = () => Math.sqrt(-2 * Math.log(Math.max(1e-8, random()))) * Math.cos(TAU * random());
  class SpectralCascade {
    constructor(length, minWave, maxWave, rms, direction, fftSize) {
      this.length = length;
      this.size = fftSize;
      this.ping = [floatTarget(fftSize, fftSize), floatTarget(fftSize, fftSize)];
      this.displacement = floatTarget(fftSize, fftSize, true);
      this.normals = [floatTarget(fftSize, fftSize, true), floatTarget(fftSize, fftSize, true)];
      this.normalIndex = 0;
      const coefficients = new Float32Array(fftSize * fftSize * 2);
      const initial = new Float32Array(fftSize * fftSize * 4);
      const deltaK = TAU / length, peakOmega = Math.sqrt(9.81 * TAU / 78);
      let energy = 0;
      for (let z = 0; z < fftSize; z++) for (let x = 0; x < fftSize; x++) {
        const kx = (x < fftSize / 2 ? x : x - fftSize) * deltaK, kz = (z < fftSize / 2 ? z : z - fftSize) * deltaK;
        const k = Math.hypot(kx, kz), index = (z * fftSize + x) * 2;
        if (k < .00001) continue;
        const wavelength = TAU / k;
        const band = smooth(minWave, minWave * 1.35, wavelength) * (1 - smooth(maxWave * .75, maxWave, wavelength));
        if (band === 0) continue;
        const omega = Math.sqrt(9.81 * k), sigma = omega <= peakOmega ? .07 : .09;
        const peak = Math.exp(-.5 * ((omega - peakOmega) / (sigma * peakOmega)) ** 2);
        const jonswap = .0081 * 9.81 ** 2 / omega ** 5 * Math.exp(-1.25 * (peakOmega / omega) ** 4) * 3.3 ** peak;
        const alignment = (kx * Math.cos(direction) + kz * Math.sin(direction)) / k;
        const spreading = .97 * Math.max(alignment, 0) ** (length > 1000 ? 14 : 3) + .015;
        const density = jonswap * .5 * Math.sqrt(9.81 / k) / k * spreading * deltaK ** 2 * band;
        const amplitude = Math.sqrt(density * .5);
        coefficients[index] = gaussian() * amplitude;
        coefficients[index + 1] = gaussian() * amplitude;
        energy += coefficients[index] ** 2 + coefficients[index + 1] ** 2;
      }
      const scale = rms / Math.sqrt(Math.max(1e-15, energy * 2));
      for (let z = 0; z < fftSize; z++) for (let x = 0; x < fftSize; x++) {
        const i = (z * fftSize + x) * 4, k = i / 2;
        const opposite = (((fftSize - z) % fftSize) * fftSize + (fftSize - x) % fftSize) * 2;
        initial[i] = coefficients[k] * scale; initial[i + 1] = coefficients[k + 1] * scale;
        initial[i + 2] = coefficients[opposite] * scale; initial[i + 3] = coefficients[opposite + 1] * scale;
      }
      const initialTexture = new THREE.DataTexture(initial, fftSize, fftSize, THREE.RGBAFormat, THREE.FloatType);
      own(initialTexture); initialTexture.needsUpdate = true;
      this.evolve = simulationMaterial({ uInitial: { value: initialTexture }, uTime: timeUniform, uSize: { value: fftSize }, uLength: { value: length } }, `
        uniform sampler2D uInitial;
        uniform float uTime, uLength;
        uniform int uSize;
        vec2 multiplyComplex(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
        void main() {
          ivec2 cell = ivec2(gl_FragCoord.xy);
          vec2 k = vec2(cell);
          if (cell.x >= uSize / 2) k.x -= float(uSize);
          if (cell.y >= uSize / 2) k.y -= float(uSize);
          k *= 6.283185307 / uLength;
          float magnitude = length(k);
          if (magnitude < .00001) { gl_FragColor = vec4(0.0); return; }
          float omega = sqrt(9.81 * magnitude * (1.0 + magnitude * magnitude * .000074));
          vec2 rotation = vec2(cos(omega * uTime), sin(omega * uTime));
          vec4 initial = texelFetch(uInitial, cell, 0);
          vec2 h = multiplyComplex(initial.xy, vec2(rotation.x, -rotation.y)) + multiplyComplex(vec2(initial.z, -initial.w), rotation);
          vec2 d = k / magnitude;
          vec2 packedDisplacement = vec2(-h.y * d.x - h.x * d.y, h.x * d.x - h.y * d.y);
          gl_FragColor = vec4(h, packedDisplacement);
        }
      `);
      this.transform = simulationMaterial({ uInput: { value: null }, uStep: { value: 2 }, uSize: { value: fftSize }, uHorizontal: { value: 1 } }, `
        uniform sampler2D uInput;
        uniform float uStep, uSize, uHorizontal;
        vec2 multiplyComplex(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
        void main() {
          vec2 cell = gl_FragCoord.xy - .5;
          float index = uHorizontal > .5 ? cell.x : cell.y;
          float evenIndex = floor(index / uStep) * uStep * .5 + mod(index, uStep * .5);
          vec2 evenCell = uHorizontal > .5 ? vec2(evenIndex, cell.y) : vec2(cell.x, evenIndex);
          vec2 oddCell = evenCell + (uHorizontal > .5 ? vec2(uSize * .5, 0) : vec2(0, uSize * .5));
          vec4 evenValue = texelFetch(uInput, ivec2(evenCell), 0), oddValue = texelFetch(uInput, ivec2(oddCell), 0);
          float angle = 6.283185307 * index / uStep;
          vec2 twiddle = vec2(cos(angle), sin(angle));
          gl_FragColor = evenValue + vec4(multiplyComplex(twiddle, oddValue.xy), multiplyComplex(twiddle, oddValue.zw));
        }
      `);
      this.pack = simulationMaterial({ uInput: { value: null }, uGain: { value: 1 } }, `
        uniform sampler2D uInput;
        uniform float uGain;
        void main() {
          vec4 field = texelFetch(uInput, ivec2(gl_FragCoord.xy), 0);
          float chop = min(2.0, pow(uGain, .75)) * 1.05;
          gl_FragColor = vec4(field.b * chop, field.r * uGain, field.a * chop, 1.0);
        }
      `);
      this.derive = simulationMaterial({ uDisplacement: { value: this.displacement.texture }, uPrevious: { value: this.normals[0].texture }, uSize: { value: fftSize }, uLength: { value: length }, uDelta: { value: 1 / 60 }, uFoamStorm: {value:0} }, `
        uniform sampler2D uDisplacement, uPrevious;
        uniform float uSize, uLength, uDelta, uFoamStorm;
        void main() {
          vec2 uv = gl_FragCoord.xy / uSize, texel = vec2(1.0 / uSize, 0.0);
          vec3 dx = (texture2D(uDisplacement, uv + texel.xy).xyz - texture2D(uDisplacement, uv - texel.xy).xyz) * uSize / (2.0 * uLength);
          vec3 dz = (texture2D(uDisplacement, uv + texel.yx).xyz - texture2D(uDisplacement, uv - texel.yx).xyz) * uSize / (2.0 * uLength);
          vec3 n = cross(vec3(dz.x, dz.y, 1.0 + dz.z), vec3(1.0 + dx.x, dx.y, dx.z));
          n *= inversesqrt(max(dot(n, n), 1e-12));
          vec2 slope = clamp(-n.xz / max(.25, n.y), vec2(-4.0), vec2(4.0));
          float jacobian = (1.0 + dx.x) * (1.0 + dz.z) - dx.z * dz.x;
          float previous = texture2D(uPrevious, uv - vec2(1.9, .8) * uDelta / uLength).b;
          float breaking = smoothstep(.22, .48, 1.0 - jacobian);
          float foam = max(previous * exp(-uDelta * mix(.62,.35,uFoamStorm)), breaking);
          gl_FragColor = vec4(slope, foam, dot(slope, slope));
        }
      `);
      for (const target of this.normals) runPass(clearSimulation, target);
      renderer.setRenderTarget(null);
    }
    update(delta) {
      runPass(this.evolve, this.ping[0]);
      let index = 0;
      for (let axis = 0; axis < 2; axis++) {
        this.transform.uniforms.uHorizontal.value = axis === 0 ? 1 : 0;
        for (let size = 2; size <= this.size; size *= 2) {
          this.transform.uniforms.uInput.value = this.ping[index].texture;
          this.transform.uniforms.uStep.value = size;
          index = 1 - index;
          runPass(this.transform, this.ping[index]);
        }
      }
      this.pack.uniforms.uInput.value = this.ping[index].texture;
      runPass(this.pack, this.displacement);
      this.derive.uniforms.uPrevious.value = this.normals[this.normalIndex].texture;
      this.derive.uniforms.uDelta.value = delta;
      this.normalIndex = 1 - this.normalIndex;
      runPass(this.derive, this.normals[this.normalIndex]);
    }
  }
  const cascades = [new SpectralCascade(1792, 20, 950, .26, style.swellAngle, fftResolutions[0]), new SpectralCascade(211, 2.5, 30, .16, 0, fftResolutions[1]), new SpectralCascade(27.3, .25, 3.8, .017, .30, fftResolutions[2])];
  cascades.forEach((cascade,index)=>{cascade.pack.uniforms.uGain.value=[style.swellGain,.58,.66][index];});
  const surfaceWind = { value: style.surfaceWind };
  const residualStorm = { value: 0 };
  cascades.forEach(cascade=>{cascade.derive.uniforms.uFoamStorm=residualStorm;});
  const windDirection = { value: new THREE.Vector2(Math.cos(1.26), Math.sin(1.26)) };
  const spectralUniforms = { uSwellDirection: { value: new THREE.Vector2(Math.cos(style.swellAngle),Math.sin(style.swellAngle)) }, uCoastMap: { value: coastalField.texture }, uSwellGain: cascades[0].pack.uniforms.uGain, uSurfaceWind: surfaceWind, uWindDirection: windDirection };
  cascades.forEach((cascade, i) => {
    spectralUniforms[`uDisplacement${i}`] = { value: cascade.displacement.texture };
    spectralUniforms[`uSlope${i}`] = { value: cascade.normals[0].texture };
  });
  const updateSpectrum = (delta, frame) => {
    cascades.forEach((cascade, i) => {
      if (i === 0 && frame % 2 !== 0) return;
      cascade.update(i === 0 ? delta * 2 : delta);
      spectralUniforms[`uSlope${i}`].value = cascade.normals[cascade.normalIndex].texture;
    });
    renderer.setRenderTarget(null);
  };
  const spectrumGLSL = `
    uniform sampler2D uDisplacement0, uDisplacement1, uDisplacement2;
    uniform sampler2D uSlope0, uSlope1, uSlope2;
    ${coastalGLSL}
    vec3 spectralLOD(float footprint) {
      return max(vec3(0.0), log2(max(vec3(.001), footprint * vec3(${fftResolutions.map(size => size.toFixed(1)).join(', ')}) / vec3(1792.0, 211.0, 27.3))));
    }
    vec3 waveDisplacement(vec2 p, float footprint, float attenuation) {
      vec3 lod = spectralLOD(footprint);
      vec4 c = coastField(p);
      float depth = coastalDepth(p);
      vec3 swell = textureLod(uDisplacement0, swellCoordinates(p,c) / 1792.0, lod.x).xyz;
      float along = dot(swell.xz, uSwellDirection);
      float steepening = (1.0 - smoothstep(2.0, 12.0, depth)) * sqrt(c.a);
      float rms = max(.2, .64 * uSwellGain);
      float skew = clamp((.17 * (swell.y*swell.y-along*along) - .19*swell.y*along) / rms, -.4*rms, .5*rms);
      swell.y += skew * steepening;
      swell.xz = turnSwell(swell.xz, c.yz) * mix(1.0,1.24,steepening);
      float failure = smoothstep(.50,.95,1.5*uSwellGain*sqrt(c.a)/max(.3,depth));
      float lip = smoothstep(.28,.88,swell.y/rms) * failure;
      swell.xz += c.yz * lip * rms * .28;
      swell.y += lip * rms * .065;
      swell *= swellEnvelope(depth,c.a) * energyRegion(p);
      vec2 windP = windCoordinates(p);
      vec3 sea = textureLod(uDisplacement1, windP / 211.0, lod.y).xyz;
      vec3 shortSea = textureLod(uDisplacement2, windP / 27.3, lod.z).xyz;
      sea.xz = turnWind(sea.xz); shortSea.xz = turnWind(shortSea.xz);
      float shoreFade = smoothstep(.015,.8,depth) * energyRegion(p);
      return swell + (sea * mix(.38,1.0,c.a) + shortSea * mix(.68,1.0,c.a)) * shoreFade;
    }
    vec2 waveSlopeFiltered(vec2 p, float footprint, float attenuation) {
      vec3 lod = spectralLOD(footprint);
      vec4 c = coastField(p);
      float depth = coastalDepth(p);
      vec2 swell = textureLod(uSlope0, swellCoordinates(p,c) / 1792.0, lod.x).xy;
      vec3 dis = textureLod(uDisplacement0, swellCoordinates(p,c) / 1792.0, lod.x).xyz;
      float phaseCompression = min(3.6, inversesqrt(max(.05,tanh(.08055*depth))));
      swell += uSwellDirection * dot(swell,uSwellDirection) * (phaseCompression-1.0);
      float steepening = (1.0-smoothstep(2.0,12.0,depth)) * sqrt(c.a);
      swell *= 1.0 + steepening * clamp((.35*dis.y - .30*dot(dis.xz,uSwellDirection)) / max(.2,.64*uSwellGain), -.35,.8);
      swell = turnSwell(swell,c.yz) * swellEnvelope(depth,c.a) * energyRegion(p);
      vec2 windP = windCoordinates(p);
      vec2 sea = textureLod(uSlope1, windP / 211.0, lod.y).xy * mix(.38,1.0,c.a)
        + textureLod(uSlope2, windP / 27.3, lod.z).xy * mix(.68,1.0,c.a);
      return swell + turnWind(sea) * smoothstep(.015,.8,depth) * energyRegion(p);
    }
  `;
  const foamSystem = createFoamSystem({ THREE, compact, floatTarget, simulationMaterial, runPass, clearSimulation,
    uniforms: { ...spectralUniforms, uTime: timeUniform, uHeightMap: { value: heightMap }, uStorm: residualStorm }, spectrumGLSL, noiseGLSL });
  const foamUniforms = foamSystem.uniforms;
  const bathymetryGLSL = `
    float bedHeight(vec2 p) {
      vec2 uv = p / uTerrainSize + .5;
      if (max(abs(uv.x - .5), abs(uv.y - .5)) > .498) return -190.0;
      return texture2D(uHeightMap, uv).r;
    }
    float shoreAttenuation(float depth) { return swellEnvelope(max(.05,depth), 1.0); }
  `;
  const causticWide = floatTarget(compact ? 384 : 512, compact ? 384 : 512, true);
  const causticDetail = floatTarget(512, 512, true);
  const causticUniforms = { uCausticWide: { value: causticWide.texture }, uCausticDetail: { value: causticDetail.texture }, uCausticRegion: { value: new THREE.Vector3(40, 100, 120) }, uCausticDetailActive: { value: 0 } };
  const causticScene = new THREE.Scene();
  const causticGeometry = own(new THREE.PlaneGeometry(1, 1, compact ? 96 : 144, compact ? 96 : 144));
  const causticWideGeometry = own(new THREE.PlaneGeometry(1,1,compact ? 64 : 96,compact ? 64 : 96));
  const causticMaterial = new THREE.ShaderMaterial({
    uniforms: { ...spectralUniforms, uTime: timeUniform, uSunDirection: { value: sunDirection }, uHeightMap: { value: heightMap }, uTerrainSize: { value: terrainSize }, uRegion: { value: new THREE.Vector3(0, 0, 760) }, uSpacing: { value: 760 / (compact ? 96 : 144) } },
    side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false,
    vertexShader: `
      uniform float uTime, uTerrainSize, uSpacing;
      uniform vec3 uRegion, uSunDirection;
      uniform sampler2D uHeightMap;
      varying vec3 vSource, vReceiver;
      varying float vValid;
      ${spectrumGLSL}
      ${bathymetryGLSL}
      void main() {
        vec2 p = uRegion.xy + position.xy * uRegion.z;
        float floorHeight = bedHeight(p);
        if (floorHeight >= .1 || floorHeight <= -27.0) {
          vSource=vec3(p.x,0,p.y); vReceiver=vec3(p.x,floorHeight,p.y); vValid=0.0;
          gl_Position=vec4(position.xy*2.0,0,1);
          return;
        }
        float attenuation = shoreAttenuation(max(0.0, -floorHeight));
        vec3 displacement = waveDisplacement(p, uSpacing, attenuation);
        vec2 slope = waveSlopeFiltered(p, uSpacing * .75, attenuation);
        vec3 surface = vec3(p.x, 0.0, p.y) + displacement;
        vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
        vec3 ray = refract(-uSunDirection, normal, .7501875);
        float low = 0.0, high = 0.0;
        vec3 hit = surface;
        if (floorHeight < .1 && floorHeight > -32.0) {
          for (int i = 0; i < 11; i++) {
            high += 4.0;
            hit = surface + ray * high;
            if (hit.y <= bedHeight(hit.xz)) break;
            low = high;
          }
          for (int i = 0; i < 5; i++) {
            float midpoint = (low + high) * .5;
            vec3 testPoint = surface + ray * midpoint;
            if (testPoint.y > bedHeight(testPoint.xz)) low = midpoint; else high = midpoint;
          }
          hit = surface + ray * ((low + high) * .5);
        }
        vSource = surface;
        vReceiver = hit;
        vValid = (1.0 - smoothstep(-.25, .1, floorHeight)) * (1.0 - smoothstep(17.0, 27.0, -floorHeight));
        gl_Position = vec4((hit.xz - uRegion.xy) / uRegion.z * 2.0, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vSource, vReceiver;
      varying float vValid;
      void main() {
        float sourceArea = length(cross(dFdx(vSource), dFdy(vSource)));
        float receivingArea = length(cross(dFdx(vReceiver), dFdy(vReceiver)));
        float concentration = clamp(sourceArea / max(receivingArea, .000001), .0, 16.0);
        float energy = concentration * clamp(vValid, 0.0, 1.0) * .97;
        gl_FragColor = vec4(vec3(energy), 1.0);
      }
    `
  });
  own(causticMaterial);
  const causticMesh = new THREE.Mesh(causticGeometry, causticMaterial);
  causticMesh.frustumCulled = false;
  causticScene.add(causticMesh);
  const updateCaustics = (refreshWide = true) => {
    renderer.setClearColor(0x000000, 0);
    causticMaterial.uniforms.uRegion.value.set(0, 0, 760);
    causticMaterial.uniforms.uSpacing.value = 760 / (compact ? 64 : 96);
    if (refreshWide) { causticMesh.geometry=causticWideGeometry; renderer.setRenderTarget(causticWide); renderer.render(causticScene, simulationCamera); }
    if (causticUniforms.uCausticDetailActive.value > .001 || !ready) {
      causticMesh.geometry=causticGeometry;
      causticMaterial.uniforms.uRegion.value.copy(causticUniforms.uCausticRegion.value);
      causticMaterial.uniforms.uSpacing.value = 120 / (compact ? 96 : 144);
      renderer.setRenderTarget(causticDetail); renderer.render(causticScene, simulationCamera);
    }
    renderer.setRenderTarget(null);
  };
  const world = {value:new THREE.Matrix4()}, inverseWorld={value:new THREE.Matrix4()};
  const common={...spectralUniforms,...foamUniforms,...causticUniforms,uTime:timeUniform,
    uHeightMap:{value:heightMap},uTerrainSize:{value:terrainSize},uOceanWorld:world,uOceanInverse:inverseWorld,
    uSunDirection:{value:sunDirection},uAbsorption:{value:new THREE.Vector3(...style.absorption)},uScatter:{value:new THREE.Vector3(...style.scatter)},
    uSand:{value:new THREE.Vector3(...style.sand)},uRock:{value:new THREE.Vector3(...style.rock)},uBedColorMap:{value:bedColorMap},uUseBedColor:{value:sampleBedColor?1:0}};
  const reefGLSL=`
    uniform vec3 uAbsorption,uScatter,uSand,uRock;uniform sampler2D uBedColorMap;uniform float uUseBedColor;
    vec3 reefAlbedo(vec2 p,float h){
      if(uUseBedColor>.5)return texture2D(uBedColorMap,clamp(p/1100.+.5,.001,.999)).rgb*(.92+.08*noise2(p*4.5));
      float coral=smoothstep(.40,.61,fractal(p*.065+fractal(p*.014)*4.));
      float grain=noise2(p*4.5);
      vec3 sand=uSand*( .86+.14*grain );
      vec3 reef=mix(uRock,uRock*vec3(2.7,1.37,1.),noise2(p*.39));
      return mix(sand,reef,coral*smoothstep(.6,3.,-h));
    }
    float causticAt(vec2 p){
      vec2 nearUV=(p-uCausticRegion.xy)/uCausticRegion.z+.5;
      float edge=1.-smoothstep(.30,.48,max(abs(nearUV.x-.5),abs(nearUV.y-.5)));
      return mix(texture2D(uCausticWide,p/760.+.5).r,texture2D(uCausticDetail,clamp(nearUV,.001,.999)).r,edge*uCausticDetailActive);
    }
  `;
  const causticDecl=`uniform sampler2D uCausticWide,uCausticDetail;uniform vec3 uCausticRegion;uniform float uCausticDetailActive;`;
  const bedGeometry=own(new THREE.PlaneGeometry(terrainSize,terrainSize,192,192));bedGeometry.rotateX(-Math.PI/2);
  const bp=bedGeometry.attributes.position;
  for(let i=0;i<bp.count;i++)bp.setY(i,sampleBed(bp.getX(i),bp.getZ(i))-.025);
  bedGeometry.computeVertexNormals();
  const bedMaterial=own(new THREE.ShaderMaterial({uniforms:common,
    vertexShader:`varying vec3 bed;void main(){bed=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 bed;${noiseGLSL}${causticDecl}${reefGLSL}
      void main(){if(bed.y>-.08)discard;vec3 c=reefAlbedo(bed.xz,bed.y);
      float light=.83+min(2.4,causticAt(bed.xz))*.32;
      c*=light;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
  const seabed=new THREE.Mesh(bedGeometry,bedMaterial);seabed.name=style.name+' seabed';root.add(seabed);
  const waterGeometry=own(new THREE.PlaneGeometry(1,1,192,192));waterGeometry.rotateX(-Math.PI/2);
  const reflection=own(new THREE.WebGLRenderTarget(640,360,{type:THREE.HalfFloatType,depthBuffer:true}));
  reflection.texture.minFilter=THREE.LinearMipmapLinearFilter;reflection.texture.generateMipmaps=true;
  const refraction=own(new THREE.WebGLRenderTarget(960,540,{type:THREE.HalfFloatType,depthBuffer:true}));
  refraction.depthTexture=new THREE.DepthTexture(960,540,THREE.UnsignedIntType);
  const reflectionCamera=new THREE.PerspectiveCamera();
  const reflectionClip=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const projection={value:new THREE.Matrix4()},reflProjection={value:new THREE.Matrix4()};
  const invProjection={value:new THREE.Matrix4()},cameraWorld={value:new THREE.Matrix4()};
  const waterUniforms={...common,uShoreFoam:{value:own(makeFoamNoise())},uOrigin:{value:new THREE.Vector2()},uReflection:{value:reflection.texture},uSceneColor:{value:refraction.texture},uSceneDepth:{value:refraction.depthTexture},
    uSceneProjection:projection,uReflectionProjection:reflProjection,uInverseProjection:invProjection,uCameraWorld:cameraWorld};
  // The seabed capture retains both caustic scales. The water's ray-miss
  // fallback uses only the wide map, leaving one sampler for ShoreBreak foam
  // within the 16 texture-unit WebGL2 baseline (vertex + fragment bindings).
  const waterReefGLSL=reefGLSL.slice(0,reefGLSL.indexOf('float causticAt'))+
    'float causticAt(vec2 p){return texture2D(uCausticWide,p/760.+.5).r;}';
  const waterMaterial=own(new THREE.ShaderMaterial({uniforms:waterUniforms,side:THREE.DoubleSide,
    vertexShader:`uniform float uTime;uniform sampler2D uHeightMap;uniform vec2 uOrigin;
      varying vec3 vWorld,vLocal;varying vec2 vUndisplaced;varying float vAuthoredFoam,vAuthored,vAuthoredHeight;
      ${spectrumGLSL}
      void main(){
        vAuthoredFoam=0.;vAuthored=0.;vAuthoredHeight=0.;vec2 q=position.xz*2.;
        // Dense near the beach, with continuous geometry out to the horizon.
        vec2 p=uOrigin+sign(q)*((exp(abs(q)*5.2)-1.)*28.);
        vec3 d=waveDisplacement(p,max(.16,length(p-uOrigin)*.004),1.);
        vLocal=vec3(p.x,0.,p.y)+d;vUndisplaced=p;
        vec4 w=modelMatrix*vec4(vLocal,1.);vWorld=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform float uTime,uTerrainSize;
      uniform sampler2D uHeightMap,uReflection,uSceneColor,uSceneDepth;
      uniform vec3 uSunDirection;
      uniform mat4 uOceanWorld,uOceanInverse,uSceneProjection,uReflectionProjection,uInverseProjection,uCameraWorld;
      varying vec3 vWorld,vLocal;varying vec2 vUndisplaced;varying float vAuthoredFoam,vAuthored,vAuthoredHeight;
      ${noiseGLSL}${spectrumGLSL}${historyGLSL}${bathymetryGLSL}${microSurfaceGLSL}uniform sampler2D uCausticWide;${waterReefGLSL}${shoreBreakFoamGLSL}
      vec3 scenePosition(vec2 uv){float depth=texture2D(uSceneDepth,uv).r;vec4 p=uInverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);return (uCameraWorld*vec4(p.xyz/p.w,1.)).xyz;}
      vec2 projectPoint(vec3 p,mat4 m){vec4 v=m*vec4(p,1.);return v.xy/max(.001,v.w)*.5+.5;}
      void main(){
        // The spectral surface owns flat water. Discard inactive authored skirts,
        // otherwise their different tessellation leaves reflective seams offshore.
        if(vAuthored>.5&&vAuthoredHeight<.045&&vAuthoredFoam<.02)discard;
        float floorHeight=bedHeight(vLocal.xz);float depth=max(0.,vLocal.y-floorHeight);
        if(floorHeight>vLocal.y+.02)discard;
        float footprint=max(length(dFdx(vUndisplaced)),length(dFdy(vUndisplaced)));
        vec4 coast=coastField(vUndisplaced),history=coastalHistory(vUndisplaced);
        vec2 slope=waveSlopeFiltered(vUndisplaced,footprint,1.);
        vec3 micro=microSurface(vUndisplaced,footprint,coast.a);slope+=micro.xy;
        vec3 N=normalize(mat3(uOceanWorld)*vec3(-slope.x,1.,-slope.y));
        if(vAuthored>.5){vec3 face=normalize(cross(dFdx(vWorld),dFdy(vWorld)));if(face.y<0.)face=-face;N=normalize(face+N-vec3(0,1,0));}
        vec3 V=normalize(cameraPosition-vWorld);float NoV=max(.01,dot(N,V));
        vec3 reflectDir=reflect(-V,N);
        vec3 sky=mix(vec3(.10,.32,.55),vec3(.018,.13,.34),sqrt(max(0.,reflectDir.y)));
        vec2 ruv=projectPoint(vWorld,uReflectionProjection)+slope*.009;
        float re=min(min(ruv.x,1.-ruv.x),min(ruv.y,1.-ruv.y));
        vec4 reflectionSample=textureLod(uReflection,clamp(ruv,.001,.999),1.2+min(1.8,footprint*.3));
        vec3 reflected=mix(sky,reflectionSample.rgb,smoothstep(.0,.08,re)*reflectionSample.a);
        vec3 scatter=uScatter+vec3(.001,.031,.020)*exp(-depth*.10);
        vec3 transmission=scatter;
        vec2 screenUV=projectPoint(vWorld,uSceneProjection);
        if(depth<65.){
          vec3 ray=refract(-V,N,.7501875);
          vec3 rayLocal=normalize(mat3(uOceanInverse)*ray);
          float distance=depth/max(.25,-rayLocal.y);
          vec3 hit=vLocal+rayLocal*distance;
          for(int i=0;i<3;i++){distance=mix(distance,max(0.,vLocal.y-bedHeight(hit.xz))/max(.25,-rayLocal.y),.65);hit=vLocal+rayLocal*distance;}
          vec3 worldHit=(uOceanWorld*vec4(hit,1.)).xyz;
          vec2 uv=projectPoint(worldHit,uSceneProjection);
          float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
          uv=clamp(mix(screenUV,uv,smoothstep(0.,.09,edge)*smoothstep(0.,1.6,depth)),.001,.999);
          vec3 receiver=scenePosition(uv);
          float confidence=(1.-smoothstep(.8,5.+distance*.05,length(receiver-worldHit)))*smoothstep(0.,.04,edge);
          confidence*=1.-smoothstep(vWorld.y-.08,vWorld.y+.03,receiver.y);
          vec3 bedLight=reefAlbedo(hit.xz,bedHeight(hit.xz))*(.83+min(2.4,causticAt(hit.xz))*.32);
          vec3 radiance=mix(bedLight,texture2D(uSceneColor,uv).rgb,confidence);
          vec3 through=exp(-uAbsorption*min(distance,160.));
          transmission=radiance*through+scatter*(1.-through);
        }
        float fresnel=.02037+.97963*pow(1.-NoV,5.);
        transmission=mix(transmission,scatter*1.65,vAuthored*smoothstep(.15,1.5,vLocal.y)*.65);
        vec3 result=mix(transmission,reflected,fresnel);
        vec3 H=normalize(V+uSunDirection);float NoH=max(0.,dot(N,H));
        float variance=min(.02,.14*(dot(dFdx(N),dFdx(N))+dot(dFdy(N),dFdy(N))));
        float rough=clamp(.022+sqrt(variance+micro.z),.022,.18);
        float a2=rough*rough,den=NoH*NoH*(a2-1.)+1.;
        float glint=a2/max(.000001,3.14159*den*den)*.015;
        result+=vec3(1.,.91,.70)*(glint/(1.+glint/2.8));
        vec3 lod=spectralLOD(footprint);
        vec4 wave0=textureLod(uSlope0,swellCoordinates(vUndisplaced,coast)/1792.,lod.x);
        vec4 wave1=textureLod(uSlope1,windCoordinates(vUndisplaced)/211.,lod.y);
        vec2 foamUV=(vUndisplaced-coast.yz*uTime*.38)*.32;
        foamUV.y-=max(0.,vLocal.y)*vAuthored*.32;
        float lace=shoreBreakFoam(foamUV,.56,.80);
        // Foam history describes the sea surface, not an intact vertical face.
        float foam=smoothstep(.09,.8,history.r)*mix(.18,.85,lace)*coastalFoamSupport(depth)*(1.-vAuthored*smoothstep(.12,.70,vLocal.y));
        foam+=wave1.b*.10*coast.a*smoothstep(3.,12.,depth);
        float shore=(1.-smoothstep(.0,.40,depth))*smoothstep(-.05,.03,vLocal.y-floorHeight);
        foam=max(foam,shore*.66*shoreBreakFoam(foamUV,.3,.85));
        foam=max(foam,shoreBreakFoam(foamUV,1.-smoothstep(.2,.9,vAuthoredFoam),vAuthoredFoam));
        // A thin crest transmits more cyan light than the deep body of the wave.
        result+=uScatter*2.1*vAuthored*smoothstep(.25,2.8,vLocal.y)*(1.-fresnel)*(1.-clamp(foam,0.,1.));
        result=mix(result,vec3(.86,.94,.90),clamp(foam,0.,.90));
        float haze=1.-exp(-pow(length(cameraPosition-vWorld)/9500.,1.2));
        result=mix(result,vec3(.37,.64,.81),haze);
        gl_FragColor=vec4(result,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));
  const ocean=new THREE.Mesh(waterGeometry,waterMaterial);ocean.name=style.name+' surface';ocean.frustumCulled=false;waterMaterial.userData.coastalWater=true;root.add(ocean);
  parent.add(root);parent.updateWorldMatrix(true,true);
  const localCamera={position:new THREE.Vector3()},localTarget=new THREE.Vector3(),forward=new THREE.Vector3();
  const mirrorTarget=new THREE.Vector3(),seaWorld=new THREE.Vector3();
  const size=new THREE.Vector2();let lastTime=-1,prepared=0,captures=0;
  const oldColor=new THREE.Color();
  function prepare(time){
    if(disposed)return;
    const target=renderer.getRenderTarget(),tone=renderer.toneMapping,alpha=renderer.getClearAlpha(),auto=renderer.shadowMap.autoUpdate;
    renderer.getClearColor(oldColor);
    const hidden=[];
    scene.traverse(o=>{if(o.isMesh&&(o.material?.userData?.coastalWater||o.userData.coastalSky))hidden.push([o,o.visible]);});
    const background=scene.background;
    try{
      parent.updateWorldMatrix(true,true);world.value.copy(root.matrixWorld);inverseWorld.value.copy(root.matrixWorld).invert();
      localCamera.position.copy(camera.position).applyMatrix4(inverseWorld.value);
      camera.getWorldDirection(forward);localTarget.copy(camera.position).addScaledVector(forward,60).applyMatrix4(inverseWorld.value);
      waterUniforms.uOrigin.value.set(localCamera.position.x,localCamera.position.z);
      const delta=lastTime<0?1/30:Math.min(.10,Math.max(0,time-lastTime));lastTime=time;timeUniform.value=time;
      renderer.toneMapping=THREE.NoToneMapping;renderer.shadowMap.autoUpdate=false;
      if(delta>0||!ready){
        updateSpectrum(Math.max(delta,1/60),frame);
        foamSystem.update(delta,localCamera,localTarget,.8);
        if(frame%5===0||!ready){
          const p=localCamera.position.clone().lerp(localTarget,.65);
          causticUniforms.uCausticRegion.value.set(Math.round(p.x/4)*4,Math.round(p.z/4)*4,120);
          causticUniforms.uCausticDetailActive.value=1;
          updateCaustics(frame%15===0||!ready);
        }
        frame++;
      }
      // Refresh captures together so color and depth always describe the same view.
      if(prepared%4===0||!ready){
        renderer.getSize(size);const w=Math.min(960,Math.round(size.x)),h=Math.round(w*size.y/size.x);
        if(refraction.width!==w||refraction.height!==h){refraction.setSize(w,h);reflection.setSize(Math.round(w*.66),Math.round(h*.66));}
        camera.updateMatrixWorld();hidden.forEach(([o])=>o.visible=false);
        projection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        invProjection.value.copy(camera.projectionMatrixInverse);cameraWorld.value.copy(camera.matrixWorld);
        root.getWorldPosition(seaWorld);
        reflectionCamera.copy(camera);
        reflectionCamera.position.y=2*seaWorld.y-camera.position.y;
        camera.getWorldDirection(forward);mirrorTarget.copy(camera.position).add(forward);mirrorTarget.y=2*seaWorld.y-mirrorTarget.y;
        reflectionCamera.up.set(0,-1,0);reflectionCamera.lookAt(mirrorTarget);reflectionCamera.updateMatrixWorld();
        reflProjection.value.multiplyMatrices(reflectionCamera.projectionMatrix,reflectionCamera.matrixWorldInverse);
        scene.background=null;renderer.setClearColor(0x000000,0);
        const bedVisible=seabed.visible;seabed.visible=false;
        // Only above-water geometry belongs in the mirror. Submerged hulls
        // otherwise reflect upward as a second outline above the real boat.
        const savedClipping=renderer.clippingPlanes;
        reflectionClip.constant=-seaWorld.y;
        try{renderer.clippingPlanes=[reflectionClip];renderer.setRenderTarget(reflection);renderer.render(scene,reflectionCamera);}
        finally{seabed.visible=bedVisible;renderer.clippingPlanes=savedClipping;}
        renderer.setRenderTarget(refraction);renderer.render(scene,camera);captures+=2;
      }
      ready=true;prepared++;
    }finally{
      hidden.forEach(([o,visible])=>o.visible=visible);scene.background=background;renderer.setRenderTarget(target);renderer.setClearColor(oldColor,alpha);renderer.toneMapping=tone;renderer.shadowMap.autoUpdate=auto;
    }
  }
  function createBreakerMaterial(base){
    const material=own(new THREE.ShaderMaterial({uniforms:waterUniforms,side:THREE.DoubleSide,fragmentShader:waterMaterial.fragmentShader,
      vertexShader:`uniform float uTime;uniform sampler2D uHeightMap;attribute float foamAmount;
        varying vec3 vWorld,vLocal;varying vec2 vUndisplaced;varying float vAuthoredFoam,vAuthored,vAuthoredHeight;
        ${spectrumGLSL}
        void main(){vAuthoredFoam=foamAmount;vAuthored=1.;vAuthoredHeight=position.y+${base.toFixed(6)};vUndisplaced=position.xz;
          vec3 d=waveDisplacement(position.xz,max(.16,length(position.xz)*.004),1.);
          d*=mix(1.,.25,smoothstep(.0,1.,position.y+${base.toFixed(6)}));
          vLocal=position+vec3(0,${base.toFixed(6)},0)+d;
          vec4 w=modelMatrix*vec4(position+d,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
    }));material.userData.coastalWater=true;return material;
  }
  return {root,prepare,createBreakerMaterial,get diagnostics(){return {ready,frame,captures,fft:fftResolutions.join('/'),foam:'ShoreBreak cellular',resources:resources.size,reflection:[reflection.width,reflection.height],refraction:[refraction.width,refraction.height]};},
    dispose(){if(disposed)return;disposed=true;root.removeFromParent();resources.forEach(r=>r.dispose());resources.clear();}};
  } catch(error){root.removeFromParent();resources.forEach(r=>r.dispose());throw error;}
  finally {renderer.setRenderTarget(startupTarget);renderer.toneMapping=startupTone;}
}
