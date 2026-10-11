/** Switches for the experiments built from the Kelly Slater's Pro Surfer study (BreakwaterOPUS/research/ksps-re):
 * which wave model and which riding physics this session uses. They're picked from the URL for review and default to
 * STAB's own, so nothing changes unless a URL asks for it.
 *
 * - `?wave=ksps`: the wave's shape comes from a KSPS-style breaking-cycle grid evaluated as a spline surface. STAB's
 *   rendering, foam and spray are unchanged.
 * - `?physics=a`: STAB's riding plus three KSPS mechanisms: drag against the water flowing up the face, fin grip on
 *   that flow, and staying in the pocket.
 * - `?physics=b`: the KSPS riding model in full, in place of STAB's. */
export type WaveModel='stab'|'ksps';
export type PhysicsModel='stab'|'a'|'b';
const WAVE_MODELS:readonly WaveModel[]=['stab','ksps'],PHYSICS_MODELS:readonly PhysicsModel[]=['stab','a','b'];
function fromUrl<T extends string>(key:string,allowed:readonly T[],fallback:T):T{
 try{const v=typeof location==='undefined'?null:new URLSearchParams(location.search).get(key);return allowed.includes(v as T)?v as T:fallback;}
 catch{return fallback;}
}
let wave:WaveModel=fromUrl('wave',WAVE_MODELS,'stab'),physics:PhysicsModel=fromUrl('physics',PHYSICS_MODELS,'stab');
export const waveModel=()=>wave;
export const physicsModel=()=>physics;
/** Tests and tools: switch for this process. */
export function setWaveModel(next:WaveModel){wave=next;}
export function setPhysicsModel(next:PhysicsModel){physics=next;}
