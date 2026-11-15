import {Euler,Quaternion,Vector3} from 'three';
/** The alley-oop's tumble (radians): the bank into the spin halfway round, and the nose up then down through it. */
export const ALLEY_OOP_CORK={bank:.55,pitch:.42};
import {airTrickAllowsTailLanding,type AirTrickState,type AirTrickId} from './surf-air-tricks';
type AirTrickTransformState=Pick<AirTrickState,'id'|'rotation'> & Partial<Pick<AirTrickState,'phase'|'weight'|'retryReset'>>;
const full=Math.PI*2;
/** Bound only the render angle. Held/recovery rotation remains cumulative in
 * the parent; completed turns never leak into the following grab or special.
 * Weight gates the inactive layer, never scales an executing/recovering spin. */
export function airTrickVisualAngle(t:AirTrickTransformState){
 if(!t.id||t.phase==='caught'||t.weight===0||!Number.isFinite(t.rotation))return 0;
 return t.rotation%full;
}
/** Original arcade rodeo: one corked inversion plus one yaw revolution.
 * The flight solver owns translation; this pivots the visible assembly around
 * its tucked centre, instead of orbiting the surfer's head around his feet. */
export function airTrickRotation(t:AirTrickTransformState,out=new Quaternion()){
 out.identity();
 const angle=airTrickVisualAngle(t);
 const retryYaw=t.id&&t.retryReset?airTrickExitYaw(t.id,t.retryReset.turns)*(1-(t.weight??0)/Math.max(.001,t.retryReset.weight)):0;
 if(t.id==='andrecht'&&t.phase!=='caught')return out.setFromAxisAngle(new Vector3(0,0,1),Math.PI*Math.max(0,Math.min(1,t.weight??0)));
 if(angle===0){
  // A half-turn catch transfers this orientation to the flight's carrier yaw.
  if(t.phase!=='caught'&&t.weight!==0&&t.id&&airTrickAllowsTailLanding(t.id)&&Number.isFinite(t.rotation)&&t.rotation!==0)
   out.setFromAxisAngle(new Vector3(0,1,0),airTrickExitYaw(t.id,Math.round(t.rotation/full)));
  return out;
 }
 if(t.id==='rodeo'){
  // Each revolution has the same cork and angular velocity across its seam.
  // Modulo is visual only: holding past any catch still visibly over-rotates.
  const yaw=angle-.10*full*Math.sin(angle);
  const inversion=angle+.11*full*Math.sin(angle/2)**2;
  out.setFromAxisAngle(new Vector3(0,1,0),yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(.45,0,1).normalize(),inversion));
 }
 if(t.id==='backflip')out.setFromAxisAngle(new Vector3(0,0,1),angle);
 // The chord flips: front over the nose, and the two side flips heels- and toes-over-head.
 if(t.id==='front-flip')out.setFromAxisAngle(new Vector3(0,0,1),-angle);
 if(t.id==='right-flip')out.setFromAxisAngle(new Vector3(1,0,0),angle);
 if(t.id==='left-flip')out.setFromAxisAngle(new Vector3(1,0,0),-angle);
 if(t.id==='mctwist')out.setFromAxisAngle(new Vector3(0,1,0),t.rotation*1.5-retryYaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(.15,0,1).normalize(),angle));
 if(t.id==='miller-flip')out.setFromAxisAngle(new Vector3(0,1,0),-angle).multiply(new Quaternion().setFromAxisAngle(new Vector3(.55,0,1).normalize(),-angle));
 if(t.id==='madonna')out.setFromAxisAngle(new Vector3(0,1,0),t.rotation*.5-retryYaw);
 if(t.id==='sean-penn')out.setFromAxisAngle(new Vector3(0,1,0),-t.rotation*.5-retryYaw);
 // Alley-oop: a full backside 360 each cycle, against the direction of travel (user's reference: John John
 // Florence), the same way round as the sean penn's half turn; caught facing forward again.
 // Not a flat rotor: off the lip the nose comes up, through the spin the board banks into it, and coming round the
 // nose drops toward the landing (John John's: vertical nose up, flat, vertical nose down; the user: "no angled
 // launch and real life rotation, he just spins in air stiff like a helicopter rotor"). Both vanish at the start
 // and the catch, so nothing snaps.
 if(t.id==='alley-oop'){
  const p=angle/full;
  out.setFromAxisAngle(new Vector3(0,1,0),-angle).multiply(new Quaternion().setFromEuler(new Euler(ALLEY_OOP_CORK.bank*Math.sin(Math.PI*p),0,ALLEY_OOP_CORK.pitch*Math.sin(2*Math.PI*p),'XYZ')));
 }
 if(t.id==='varial-sexchange')out.setFromAxisAngle(new Vector3(0,1,0),t.rotation*.5-retryYaw);
 return out;
}
export function airTrickPivotOffset(base:Quaternion,rotated:Quaternion,out=new Vector3()){
 return out.set(-.12,.58,0).applyQuaternion(base).sub(new Vector3(-.12,.58,0).applyQuaternion(rotated));
}

/** Committed half-turns transfer into carrier yaw on catch, preserving
 * orientation across the executing/caught transition and linked specials. */
export function airTrickExitYaw(id:AirTrickId,turns:number){
 return airTrickAllowsTailLanding(id)?(id==='sean-penn'?-1:1)*Math.PI*turns:0;
}
/** Independent board motion. Feet leave the deck in the matching pose layer. */
export function airTrickBoardRotation(t:AirTrickTransformState,stance:1|-1,out=new Quaternion()){
 out.identity();const angle=airTrickVisualAngle(t);
 const retryYaw=t.id&&t.retryReset?airTrickExitYaw(t.id,t.retryReset.turns)*(1-(t.weight??0)/Math.max(.001,t.retryReset.weight)):0;
 if(!angle)return out;
 if(t.id==='shoveit'||t.id==='varial')out.setFromAxisAngle(new Vector3(0,1,0),angle*stance);
 // Opposed body/board half-turns plus a complete kickflip meet at catch.
 if(t.id==='varial-sexchange')out.setFromAxisAngle(new Vector3(0,1,0),-angle).multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),angle*stance));
 if(t.id==='kickflip-indy'){
  const p=Math.min(1,angle/full/.66),ease=p*p*(3-2*p);
  out.setFromAxisAngle(new Vector3(1,0,0),full*ease*stance);
 }
 return out;
}
