/** Physics A (`?physics=a`, ksps-modes.ts): STAB's own riding solver (surf-dynamics.ts) plus three mechanisms
 * from the Kelly Slater's Pro Surfer study (BreakwaterOPUS/research/ksps-re/BOARD-PHYSICS.md §4-5), rebuilt in
 * STAB's terms and retuned to its metres, seconds and 9.81 gravity. Nothing here runs under 'stab' or 'b'.
 *
 * STAB's ride velocities (velocityAlong, velocityAcross) are tangent to the face, in a frame that keeps world x
 * along the shore and rides shoreward with the wave. In that frame:
 *
 * 1. The water flows up the face. Still water, seen from a wave running at the beach, streams seaward through
 *    it, and the surface carries it up the face toward the lip (KSPS: the curl stays put and the water flows
 *    through it). Along the shore STAB's x is still water, so a rider feels the whole along-shore current of the
 *    peeling wave; KSPS lets a rider feel only half of it, which in STAB's frame is water drifting down the line
 *    at half the peel speed. The board feels a light linear water drag against this moving water.
 * 2. The fins grip the flow up the face. STAB's fins and hull resist the board's sideways slip relative to it
 *    instead of still water (hullAndFins `flow`). Trimming across the face, the water streaming up under the
 *    board pushes on the fins and holds the rider up against gravity: the wave pulls you up (most of that push
 *    also turns the nose into the moving water; `flowYaw` keeps the rest from undoing the lift). Pointing down the
 *    face lines the flow up with the nose, the fins let go and gravity takes the board down. Releasing the tail
 *    cuts the fins' and rail's grip to KSPS's 22% (hullAndFins `grip`) so the board slides: the power slide
 *    (Triangle with the stick turning down the face, anywhere on the wave; Triangle is KSPS's slide button and
 *    STAB's tail-release button): the tail skids out throwing spray and scrubs speed. After it, and just after a
 *    tail-release lip move hands the board back, the fins re-bite.
 * 3. Staying in the pocket. Along the line the water drag ramps up (15x; KSPS 16x) as the rider runs out ahead of
 *    the curl onto the shoulder and the flats in front of it (wave.ts breakDistance < 0), so a rider racing off
 *    down the line bogs down and the curl catches up; turning back toward the curl is never braked, so a cutback
 *    to the pocket brings the speed back. A section breaking down the line moves the front with it
 *    (breakDistance carries its lead), so racing to one costs nothing.
 *
 * In the tube, a stall, hand drag or a held tube line, STAB's barrel systems own the face line (tube steering,
 * surf-barrel-line.ts), so the flow fades out there; KSPS likewise rides the tube along the shore only. The
 * scripted lip moves (snap, reo, cutback, floater, fin blast) own the board while they run and are untouched, and
 * so is the hidden giant wave (switched off; it keeps its own tuned drive). */
import type {Vector3} from 'three';
import {breakDistance,smooth,waveLifecycle,type WaveShapeSettings,type WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));

/** Every Physics A tunable. KSPS's values are references only: its units differ (gravity 30-108 per beach and a
 * per-beach force scale), so these were tuned by riding STAB's waves headless. */
export const PHYSICS_A={
 /** The water's seaward speed through the wave, as a share of the wave's shoreward speed. KSPS uses the whole
  * wave speed, against fins about a third as stiff as STAB's; this share lets a trimming board hold its height
  * and climb a little. */
 flowShare:.12,
 /** The flow follows the surface, so its speed up the face is its seaward speed over the face's seaward lean
  * (KSPS). Capped so a near-vertical wall does not fire the board into the lip. */
 slopeGainMax:1.6,
 /** Share of the flow's push on the fins that turns the board (weathercocks its nose into the moving water); the
  * rest acts through the board as a whole. All of it (the physical answer) turned a free board's nose down by
  * as much as the flow lifted it, so trimming never held; much less and a trimming board runs away up to the
  * lip. */
 flowYaw:.85,
 /** Share of the peeling wave's along-shore current the rider feels (KSPS 0.5). In STAB's frame the water then
  * drifts down the line at (1 - this) x the peel speed. */
 currentFelt:.5,
 /** Linear water drag against the moving water (1/s). KSPS's is ~0.2 after its speed scale; STAB's hull
  * already has its own drag, so this is lighter. */
 waterDrag:.05,
 /** On the flat water in front of the face (u under the face's foot, 1/7) the flow up the face is cut to this
  * share (KSPS 0.22 in its flats). The drag is not: riders spend most of a ride down there. */
 flats:.22,
 /** Along the line, the water drag grows to this multiple out on the shoulder (KSPS 1 + 15), against running on
  * away from the curl only: the way back to it is never braked. */
 shoulderDrag:15,
 /** The shoulder ramp runs from this far ahead of the curl to this far (wave heights). A free-surf pop-up lands
  * ~9 wave heights out, so straight-lining it bogs down until the rider turns back: to ~8 m/s along the flats in
  * the real game, while up on the face (where a cutback starts) it keeps cutback speed (surf-cutback.ts
  * CUTBACK.minSpeed). */
 shoulderStart:4,shoulderFull:10,
 /** Grip the fins and rail keep while the tail is released (KSPS 0.22 for its slide moves). */
 finRelease:.22,
 /** A power slide turns this much harder (KSPS 1.35 for its slide moves). */
 slideTurn:1.35,
 /** Power slide: it starts anywhere on the wave with Triangle held and at least this much stick turning the nose
  * down the face (toward the beach), not climbing (velocity up the face under this share of the speed), so the
  * bottom turn, the climb to a lip move and the floater's climb keep their grip; then it holds while both stay
  * held. */
 slideRail:.35,slideMaxClimb:.2,
 /** How far the slide skids (rad between the nose and the travel): the fins start to catch again here and hold
  * the board by here. */
 slideSlip:[.35,.7] as const,
 /** Once a tail-release lip move hands back (the snap to tail release, fin blast and tailslide, vertical snap,
  * tail blast, tail flair), the fins re-bite from finRelease to full over this long (s); after a power slide,
  * over this long (quickly, so letting go stops the spin). */
 rebite:.45,slideRebite:.1,
 /** Seconds for the flow to come back after the tube, a stall or a held tube line (it lets go at once). */
 fade:.25,
} as const;

/** This step's flow, drag and grip, kept per ride (for tests and debugging). Velocities are in the ride's tangent
 * frame: down the line and up the face (m/s). */
export interface PhysicsAState {
 /** Water velocity: down the line and up the face. */
 along:number;across:number;
 /** Linear drag rate against it (1/s) up and down the face and along the line (with the shoulder ramp), and
  * the shoulder multiplier. */
 drag:number;alongDrag:number;shoulder:number;
 /** 0-1: how much of the flow acts (the tube, stalls, hand drag and a held tube line fade it). */
 fade:number;
 /** Grip the fins and rail keep (finRelease..1), the yaw multiplier, and the power slide: 0 off, else the sign
  * of the rail it is held on. */
 grip:number;turn:number;slide:number;
 /** Metres behind the breaking front (negative: ahead of it, on the shoulder). */
 distance:number;
 /** The tail-release lip move whose hand-back started the last re-bite, seconds of it left, and its length. */
 rebiteId:number;rebiteLeft:number;rebiteSpan:number;
}
const states=new WeakMap<object,PhysicsAState>();
export function physicsAState(m:object):PhysicsAState{
 let st=states.get(m);
 if(!st){st={along:0,across:0,drag:0,alongDrag:0,shoulder:1,fade:1,grip:1,turn:1,slide:0,distance:0,rebiteId:-1,rebiteLeft:0,rebiteSpan:PHYSICS_A.rebite};states.set(m,st);}
 return st;
}

/** Water speed up the face (m/s) for a seaward flow through the wave, given the z of the face's unit up-slope
 * direction: the flow follows the surface, so a steeper face carries it faster, up to slopeGainMax. */
export function faceFlow(seaward:number,acrossZ:number){
 // Up a face points seaward (-z); at a vertical or overhanging lip the cap holds.
 const lean=-acrossZ;
 return seaward*(lean>1/PHYSICS_A.slopeGainMax?1/lean:PHYSICS_A.slopeGainMax);
}
/** Water drag multiplier for a rider `distance` m behind the breaking front (negative: out on the shoulder). */
export function shoulderDrag(distance:number,height:number){
 const h=Math.max(1,height);
 return 1+(PHYSICS_A.shoulderDrag-1)*smooth(PHYSICS_A.shoulderStart*h,PHYSICS_A.shoulderFull*h,-distance);
}
/** Lip moves that hand the board back with its tail still loose. (The re-entry, cutback, floater and carving
 * 360 come off on a biting rail.) The tail flair has no mode. */
const releasesTail=(f:DynamicRide['tailFlair'])=>f.mode===undefined||f.mode==='flair'||f.mode==='reo'||f.mode==='blast'||f.mode==='snap'||f.mode==='release'&&f.release!==false;
/** The power slide this step: 0 off, else the sign of the rail it is held on. It starts with Triangle held and the
 * stick turning the nose down the face, anywhere on the wave, going along or down it (positive rail turns the
 * heading up; down the face is heading -pi/2), and holds while Triangle and that stick stay held (`slide`, last
 * step's). */
export function powerSlide(m:DynamicRide,rail:number,slide=0){
 const P=PHYSICS_A;
 if(!m.triangle||Math.abs(rail)<P.slideRail||m.aerial.phase!=='grounded'||m.barrel.inside||m.tailFlair.phase==='failed'||m.takeoff&&m.takeoff.phase!=='riding')return 0;
 if(slide)return Math.sign(rail)===slide?slide:0;
 const toDown=Math.atan2(Math.sin(-Math.PI/2-m.heading),Math.cos(-Math.PI/2-m.heading));
 return rail*toDown>0&&m.velocityAcross<=P.slideMaxClimb*Math.max(1,m.speed)?Math.sign(rail):0;
}

/** One grounded solver step of Physics A: the water's velocity, the drag against it and the grip. `across` is
 * the face's unit up-slope direction (surf-contact.ts faceContact). Writes and returns the ride's state (one
 * object per ride, reused every step). */
export function stepPhysicsA(m:DynamicRide,across:Vector3,local:WaveShapeSettings,rail:number,dt:number,time:number,s:WaveSettings){
 const P=PHYSICS_A,st=physicsAState(m);
 // The tube, stalls, hand drag and a held tube line own the face line: fade the flow out (line strength is last step's).
 // It lets go at once and comes back gradually.
 const hold=clamp(Math.max(m.barrel.stall,m.barrel.drag,m.barrelLine.strength),0,1),target=m.barrel.inside?0:1-hold;
 st.fade=target<st.fade?target:st.fade+(target-st.fade)*(1-Math.exp(-dt/P.fade));
 // Weak on the flats in front of the face.
 const face=(P.flats+(1-P.flats)*smooth(1/7-.01,1/7+.03,m.u))*st.fade;
 st.across=faceFlow(P.flowShare*Math.max(0,local.waveSpeed)/3.6,across.z)*face;
 st.along=(1-P.currentFelt)*Math.max(0,local.speed)*st.fade;
 st.distance=breakDistance(m.x,waveLifecycle(time,s).peelTime,s);
 st.shoulder=shoulderDrag(st.distance,local.height);
 st.drag=P.waterDrag*st.fade;st.alongDrag=st.drag*st.shoulder;
 // The tail released: a held power slide, then the fins re-biting after it or after a tail-release lip move.
 const f=m.tailFlair,was=st.slide;
 if(f.phase==='landed'&&f.id!==st.rebiteId){st.rebiteId=f.id;st.rebiteLeft=releasesTail(f)?P.rebite:0;st.rebiteSpan=P.rebite;}
 else st.rebiteLeft=Math.max(0,st.rebiteLeft-dt);
 st.slide=powerSlide(m,rail,st.slide);
 if(was&&!st.slide){st.rebiteLeft=P.slideRebite;st.rebiteSpan=P.slideRebite;}
 // A slide skids out to a broad angle and holds there: past it the fins catch again, so the board scrubs speed
 // rather than spinning broadside to a stop.
 const slip=Math.abs(Math.atan2(Math.sin(m.course-m.heading),Math.cos(m.course-m.heading)));
 st.grip=st.slide?P.finRelease+(1-P.finRelease)*smooth(P.slideSlip[0],P.slideSlip[1],slip):st.rebiteLeft>0?1-(1-P.finRelease)*st.rebiteLeft/st.rebiteSpan:1;
 st.turn=st.slide?P.slideTurn:1;
 return st;
}
/** The water's velocity across a board heading `heading` (toward its positive rail): what the fins and hull
 * grip against in place of still water. Only the flow up the face: KSPS's fins grip its along-shore drift too, but
 * on STAB's stiffer fins that set a board pointing down the face crabbing ~10 deg sideways down the line, so the
 * drift acts through the water drag alone. */
export const flowSide=(st:PhysicsAState,heading:number)=>st.across*Math.cos(heading);
/** Spray thrown off the tail (0-1, the ride path's `spray`): full while a power slide skids, fading as the fins
 * re-bite. */
export const slideSpray=(st:PhysicsAState)=>st.slide?1:st.rebiteLeft>0&&st.rebiteSpan===PHYSICS_A.slideRebite?st.rebiteLeft/st.rebiteSpan:0;
/** The linear water drag against the moving water, applied exactly (stable at any step). */
export function applyWaterDrag(m:{velocityAlong:number;velocityAcross:number},st:PhysicsAState,dt:number){
 if(!(st.drag>0))return;
 // The shoulder resists running on away from the curl, never the way back to it.
 m.velocityAlong+=(st.along-m.velocityAlong)*(1-Math.exp(-(m.velocityAlong>st.along?st.alongDrag:st.drag)*dt));
 m.velocityAcross+=(st.across-m.velocityAcross)*(1-Math.exp(-st.drag*dt));
}
