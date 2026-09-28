/** Deterministic JONSWAP/Phillips ocean spectrum shared by vertex, fragment,
 * and CPU buoyancy. Wave count, amplitudes, and phases are pure math from
 * (seed, windSpeed, dominantWavelength, peakEnhancement, meanDirection, spread,
 * depth, waveCount, gain). The same values are uploaded to the shader, so the
 * sampled surface and the rendered surface are the same field.
 */
export const OMEGA_FOLD_SECONDS = 8192;
export const TWO_PI = Math.PI * 2;
export const GRAVITY = 9.81;
export const SHADER_MAX_WAVES = 96; // 96 vec4s + 96 floats: within WebGL uniform limits

export interface SpectrumParams {
  seed: number;
  windSpeed: number;
  dominantWavelength: number;
  peakEnhancement: number;
  meanDirection: number;
  spread: number;
  depth: number;
  waveCount: number;
  gain: number;
}

export interface PlaneWave {
  a: number;
  kx: number;
  kz: number;
  omega: number;
  phase: number;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wavenumberFromOmega(omega: number, depth: number): number {
  if (depth <= 0) return (omega * omega) / GRAVITY;
  let k = (omega * omega) / GRAVITY;
  for (let i = 0; i < 24; i++) {
    const th = Math.tanh(k * depth);
    const f = k * GRAVITY * th - omega * omega;
    const df = GRAVITY * (th + k * depth * th * th);
    const step = f / df;
    k -= step;
    if (k <= 0) k = 1e-9;
    if (Math.abs(step) < 1e-6 * Math.max(1, k)) break;
  }
  return k;
}

/** JONSWAP energy spectral density (relative units — the bank is rms-normalized). */
export function jonswap(omega: number, p: SpectrumParams): number {
  const omegaPeak = Math.sqrt(GRAVITY * (TWO_PI / p.dominantWavelength));
  const below = omega < omegaPeak;
  const beta = below ? 2 : 1;
  const sigma = below ? 0.07 : 0.09;
  const gamma = Math.max(1, p.peakEnhancement);
  const A = 0.5 * Math.exp(-0.15 * Math.min(1, 5.1 / Math.max(1, p.windSpeed)));
  const base = A * GRAVITY * GRAVITY * Math.pow(omega, -5) * Math.exp(-0.5 * Math.pow(omegaPeak / omega, 4));
  const peak = Math.pow(gamma, beta) * Math.exp(-(beta / 2) * Math.pow((omega - omegaPeak) / (sigma * omegaPeak), 2));
  return base * peak;
}

export interface WaveBank {
  waves: PlaneWave[];
  /** Composite rms (metres) — the normalised gain. */
  rms: number;
  /** Dominant wavelength (m). */
  dominantWavelength: number;
}

export function buildWaveBank(p: SpectrumParams): WaveBank {
  const rng = mulberry32((p.seed * 2654435761 + 1013904223) >>> 0);
  const n = Math.max(16, Math.min(SHADER_MAX_WAVES, p.waveCount));
  const omegaPeak = Math.sqrt(GRAVITY * (TWO_PI / p.dominantWavelength));
  const waves: PlaneWave[] = [];
  for (let i = 0; i < n; i++) {
    // Cascade bands: 0–30% swell, 30–60% waves, 60–100% ripples.
    const band = i / n < 0.3 ? 0 : i / n < 0.6 ? 1 : 2;
    const lo = omegaPeak * (band === 0 ? 0.10 : band === 1 ? 0.38 : 1.2);
    const hi = omegaPeak * (band === 0 ? 0.42 : band === 1 ? 1.2 : 6.0);
    const u = rng();
    const omega = Math.exp(Math.log(lo) + u * (Math.log(hi) - Math.log(lo)));
    const kk = wavenumberFromOmega(omega, p.depth);
    const dir = p.meanDirection + (rng() * 2 - 1) * p.spread;
    const phase = rng() * TWO_PI;
    // JONSWAP energy at this frequency; the bank is rms-normalised below so
    // the absolute value only matters as a relative band-weighting.
    const A_share = jonswap(omega, p);
    waves.push({ a: A_share, kx: kk * Math.cos(dir), kz: kk * Math.sin(dir), omega, phase });
  }
  // Normalize so the composite rms (metres) matches a target wave height that
  // scales gently with the dominant wavelength and the user gain dial. The
  // 0.16 * sqrt(L/12) coefficient keeps 12 m swells at roughly 2 m Hs so the
  // default view reads as an open-ocean swell rather than a tsunami.
  let variance = 0;
  for (const w of waves) variance += w.a * w.a;
  const rms = Math.sqrt(variance / 2);
  const targetRms = Math.min(1.2, 0.16 * Math.sqrt(p.dominantWavelength / 12) * p.gain);
  if (rms > 1e-6) {
    const scale = targetRms / rms;
    for (const w of waves) w.a *= scale;
  }
  return { waves, rms: targetRms, dominantWavelength: p.dominantWavelength };
}

export function foldTime(seconds: number): number {
  const t = seconds + OMEGA_FOLD_SECONDS;
  return (t % OMEGA_FOLD_SECONDS + OMEGA_FOLD_SECONDS) % OMEGA_FOLD_SECONDS;
}

export function heightAt(waves: PlaneWave[], x: number, z: number, t: number): number {
  const tt = foldTime(t);
  let h = 0;
  for (let i = 0; i < waves.length; i++) {
    const w = waves[i];
    h += w.a * Math.cos(w.kx * x + w.kz * z - w.omega * tt + w.phase);
  }
  return h;
}

export function normalAt(waves: PlaneWave[], x: number, z: number, t: number): [number, number, number] {
  const tt = foldTime(t);
  let nx = 0;
  let nz = 0;
  for (let i = 0; i < waves.length; i++) {
    const w = waves[i];
    const s = w.a * Math.sin(w.kx * x + w.kz * z - w.omega * tt + w.phase);
    nx += w.kx * s;
    nz += w.kz * s;
  }
  const len = Math.sqrt(nx * nx + 1 + nz * nz);
  return [nx / len, 1 / len, nz / len];
}

export function buoyancySample(waves: PlaneWave[], x: number, z: number, t: number) {
  return { height: heightAt(waves, x, z, t), normal: normalAt(waves, x, z, t) };
}
