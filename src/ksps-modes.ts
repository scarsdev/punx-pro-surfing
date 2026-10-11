/** Switches for the experiments built from the Kelly Slater's Pro Surfer study (BreakwaterOPUS/research/ksps-re):
 * which riding physics this session uses. Picked from the URL for review and defaulting to STAB's own, so nothing
 * changes unless a URL asks for it. (A KSPS wave model was tried and dropped: branch ksps-wave.)
 *
 * - `?physics=a`: STAB's riding plus three KSPS mechanisms: drag against the water flowing up the face, fin grip on
 *   that flow, and staying in the pocket.
 * - `?physics=b`: the KSPS riding model in full, in place of STAB's. */
export type PhysicsModel='stab'|'a'|'b';
const PHYSICS_MODELS:readonly PhysicsModel[]=['stab','a','b'];
function fromUrl<T extends string>(key:string,allowed:readonly T[],fallback:T):T{
 try{const v=typeof location==='undefined'?null:new URLSearchParams(location.search).get(key);return allowed.includes(v as T)?v as T:fallback;}
 catch{return fallback;}
}
let physics:PhysicsModel=fromUrl('physics',PHYSICS_MODELS,'stab');
export const physicsModel=()=>physics;
/** Tests and tools: switch for this process. */
export function setPhysicsModel(next:PhysicsModel){physics=next;}
