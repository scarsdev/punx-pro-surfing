/** Independently authored from KS_STILL_FRAME_MOVEMENT_STUDY.md.
 * Offsets are shoulder-relative metres in the chest frame: X along the
 * shoulder line, Y up, Z forward. No KS animation data or timing is used.
 * Pure sampling keeps pause, replay and IK deterministic; the body controller
 * owns temporal lead/lag. Do not add idle noise to planted/contact targets.
 */
type Point = [number, number, number];
type Pair = [Point, Point];
const open:Pair=[[.23,-.30,.18],[-.29,-.27,.10]];
const toeLoad:Pair=[[.10,-.31,.27],[-.36,-.13,-.08]];
const heelLoad:Pair=[[.32,-.17,.19],[-.10,-.34,.22]];
const extend:Pair=[[.30,-.14,.21],[-.34,-.18,.01]];
const toeSweep:Pair=[[.08,-.25,.30],[-.39,-.07,-.10]];
const heelSweep:Pair=[[.37,-.10,-.08],[-.08,-.29,.27]];
const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:0));
const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
const mix=(a:Point,b:Point,t:number):Point=>a.map((v,i)=>v+(b[i]-v)*t) as Point;

export function ridingGesture(input:{lean:number;compression:number;load:number;drive:number;follow:number;side:number}){
 const lean=clamp(input.lean,-1,1),side=clamp(input.side,-1,1);
 // A continuous cross-rail blend avoids swapping arm roles at sign(lean)=0.
 const heel=smooth((lean+.45)/.9),sweepHeel=smooth((side+.5));
 const pressure=smooth(Math.abs(lean)/.8);
 const load=clamp(Math.max(input.load,clamp(input.compression)*pressure*.6));
 const drive=clamp(input.drive),follow=clamp(input.follow);
 const hands=open.map((hand,i)=>{
  let reach=mix(hand,mix(toeLoad[i],heelLoad[i],heel),load);
  reach=mix(reach,extend[i],drive);
  // The trailing sweep follows the rise rather than cloning the leading arm.
  reach=mix(reach,mix(toeSweep[i],heelSweep[i],sweepHeel),follow*.7);
  // Small pressure response remains readable during ordinary/manual trim.
  reach[1]+=(i===0?1:-1)*lean*.065*(1-load)*(1-drive);
  return reach;
 }) as Pair;
 return {hands};
}
