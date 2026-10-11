import {RIDE_PACE} from './ride-pace';
import {THRUSTER_FINS} from './surf-board';
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
// Base rail and foil authority. Lower-face curvature is shaped separately so
// a strongly banked bottom turn can retain a broad path.
export const RAIL_AUTHORITY=2;
/** Analog loading before the face-dependent arc constraint.
 * Power progressively restores the sharper response across the whole stick. */
export function railDriveResponse(bank:number,power=0){
 const commitment=clamp(Math.abs(bank)/.665,0,1);
 const drawn=.20+.80*commitment*commitment;
 // Square's load remains progressive through the dynamic pressure state; keep
 // the existing analog rail response here so normal steering remains stable.
 return drawn+(1-drawn)*clamp(power,0,1)*.70;
}
/** The lower face supports a long pressure arc; the upper face releases a
 * tighter carve. Limit rail lift, rather than changing heading or deleting
 * forward speed. Strong body lean can therefore coexist with a broad path. */
export function faceRailLift(raw:number,forward:number,bank:number,u:number,power=0){
 const t=clamp((u-.185)/.050,0,1),baseUpper=t*t*(3-2*t);
 // Power keeps the rail engaged but draws it out across the face. A held
 // Square must not bypass the limiter at the top of the face and turn into a
 // forced reversal; the cap preserves a longer-radius line under pressure.
 const powerLevel=clamp(power,0,1);
 const upper=baseUpper*(1-.55*powerLevel)+(1-baseUpper)*powerLevel*.14;
 const commitment=clamp(Math.abs(bank)/.665,0,1);
 // RIDE_PACE.lowerRail loosens the lower-face cap: the classic tuning forces a
 // broad bottom turn however hard the rider leans; the tight pace lets the
 // lean decide, so a committed bottom turn can be a compact U.
 const limit=Math.max(.001,forward*forward*(.040+.027*commitment)*RIDE_PACE.lowerRail);
 const bottom=limit*Math.tanh(raw/limit);
 return bottom+(raw-bottom)*upper;
}
/** Reduced hull/fin model. Acceleration units include combined rider mass.
 * x is noseward, y is toward the selected positive rail. Each foil samples
 * its own lateral velocity including yaw; tail forces therefore resist slip
 * and generate a moment, rather than commanding a target heading.
 * Coefficients are gameplay calibration, not measured thruster coefficients. */
/** Speed (m/s) above which extra bow-wave drag (RIDE_PACE.overDrag) grows with the square of the excess. */
export const OVERSPEED=13;
/** `flow`, `grip` and `flowYaw` are Physics A's (surf-physics-a.ts): the water's own velocity across the board
 * (toward the positive rail), which the fins and hull grip against in place of still water; the share of grip the
 * fins and rail keep (below 1 while the tail is released, so the board slides; the rail's turning moment stays);
 * and the share of the flow's push on the fins that turns the board (the rest acts through it as a whole). The
 * defaults are STAB's still water and full grip, exactly. */
export function hullAndFins(forward:number,side:number,yaw:number,bank:number,rearLoad:number,power=0,grab=0,faceU?:number,flow=0,grip=1,flowYaw=1){
 const planing=clamp(forward/4,0,1);
 // A closed Circle grab braces the board against the selected rail. Keep the
 // gain deliberately small: it sharpens the same player-selected arc, while
 // leaving neutral steering and release physics unchanged.
 const grabRailGain=1+.10*clamp(grab,0,1);
 // Square's existing pressure and animation load provide its drawn-out
 // commitment. Do not add another yaw multiplier here; the closed Circle
 // grab remains the only modest rail-authority gain in this pass.
 const requestedRail=Math.sin(bank)*forward*Math.abs(forward)*.32*RAIL_AUTHORITY*planing*grabRailGain*railDriveResponse(bank,power);
 const rail=faceU===undefined?requestedRail:faceRailLift(requestedRail,forward,bank,faceU,power);
 // Lift must be perpendicular to velocity AT the application point. Using
 // only COM velocity would let the offset moment create free yaw energy.
 const lever=.20+.35*rearLoad,localSide=side+yaw*lever;
 const localSpeed=Math.hypot(forward,localSide);
 let along=localSpeed>0?-rail*localSide/localSpeed:0;
 let across=localSpeed>0?rail*forward/localSpeed:0;
 let torque=across*lever;
 // (A released tail lets go of the water: the rail's lift drops with the fins, its turning moment stays.)
 along*=grip;across*=grip;
 let finSide=0,usage=0;
 const tailGrip=.7+rearLoad*.8+power*.15;
 for(const {x,weight:area} of THRUSTER_FINS){
  const lateral=side-flow+yaw*x;
  const capacity=(2+forward*forward*.09)*area*tailGrip*planing*RAIL_AUTHORITY*grip;
  const demand=-lateral*(3+Math.abs(forward)*1.3)*area*tailGrip*grip;
  const lift=clamp(demand,-capacity,capacity);
  // (Physics A: part of the flow's push on the fins acts through the board as a whole, without a yaw moment.)
  const turning=flowYaw===1?lift:clamp(-(lateral+flow*(1-flowYaw))*(3+Math.abs(forward)*1.3)*area*tailGrip*grip,-capacity,capacity);
  across+=lift;finSide+=lift;torque+=x*turning;
  if(planing>.1)usage=Math.max(usage,Math.abs(demand)/Math.max(.1,capacity));
 }
 // Hull side resistance at the stance centre, plus quadratic wetted drag.
 across-=(side-flow)*(2+planing*2);
 // Tighter arcs already dissipate energy through local fin slip. Lower wetted
 // drag retains connected-carve carry; all resistance still opposes motion.
 // Steering authority must not also multiply the baseline rail-drag term.
 along-=.002*forward*Math.abs(forward)+Math.abs(rail)/RAIL_AUTHORITY*.018*Math.sign(forward)+grab*.05*Math.abs(bank)*forward;
 // Above a surfable pace the hull pushes a growing bow wave: drops no longer
 // run away to race-car speeds (keeps turns compact).
 const over=Math.max(0,Math.abs(forward)-OVERSPEED);along-=RIDE_PACE.overDrag*over*over*Math.sign(forward);
 return {along,across,torque:torque-yaw*.8,finSide,usage};
}
