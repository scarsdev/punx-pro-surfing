import {AIR_REVERSE} from './surf-air-tricks';
import {RIDE_PACE,rideCruise} from './ride-pace';
import {boardFit} from './surf-quiver';
import {riderHandling} from './rider-upgrades';
import {sampleSessionCurrent} from './surf-session-conditions';
import {superAirApproachRail} from './surf-super-air-approach';
import {FACE_TRICKS,FACE_TRICK_STEER,startFaceTrick,type FaceTrickId} from './surf-face-trick';
import {backsideRebound,createTailFlair,isLipBlast,tailFlairActive,startBacksideReo,startCutbackMove,startFloaterMove,startFrontsideSnapRelease,startTailBlast,stepTailFlair,type TailFlairState,type TailFlairControl} from './surf-tail-flair';
import {cutbackEligible,cutbackProjecting} from './surf-cutback';
import {floaterEligible} from './surf-floater';
import {REO_RAIL,reoLipU} from './surf-backside-reo';
import {snapReleaseU} from './surf-frontside-snap';
import {createBarrelLine,stepBarrelLine,stepBarrelTrim,hasBarrelLine} from './surf-barrel-line';
import {createBlowout,stepBlowout,blowoutEnvelope,blowoutPush,BLOWOUT_BREAKS,type Blowout} from './surf-blowout';
import {faceContact,FACE_MAX} from './surf-contact';
import {faceCarveSupport,faceCarveResistance} from './surf-face-turn';
import {smooth,sampleTravellingWave,localWaveSettings,resolveSessionWaveSettings,type WaveSettings} from './wave';
import {startSurf,type SurfMotion} from './surf-motion';
import {hullAndFins} from './surf-hydrodynamics';
import {boostAcceleration} from './surf-boost';
import {createSurfDrive,stepSurfDrive,type SurfDrive} from './surf-drive';
import {createBarrelState,barrelBrake,stepBarrel,stepBarrelStall,barrelExitAcceleration,barrelPumpAcceleration,barrelTurbulenceAcceleration,foamballAcceleration,checkBarrelLipCollision,type BarrelState,type BarrelControl} from './surf-barrel';
import {createAerialState,stepAerial,tryAerialLaunch,type AerialState,type AerialControl} from './surf-aerial';
import {createLipCarveState,resetLipCarve,stepLipCarve,type LipCarveState} from './surf-lip-carve';
import {stepSuperWedge,type SuperWedgeState} from './super-wedge';
import {stepPuristCutbackPose} from './purist-cutback-pose';
import {stepPuristLipPose} from './purist-lip-pose';
import {PURIST,PURIST_TUNING,puristFinHoldTarget,puristSlideSpray,type PuristBodyInput,createPuristArc,puristTurnDrive,puristTurnShare,puristFaceShare,puristFlatsDrag,puristTrimSpeed,puristWaveDrive,stepPuristArc,type PuristArc} from './purist-mode';

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const damp=(a:number,b:number,dt:number,t:number)=>a+(b-a)*(1-Math.exp(-dt/t));
const MANEUVERABILITY=2.25;
const POWER_CARVE_FORCE_BANK=3.3;
/** How deep toward the beach riding can go (u: 0 far flat water, 1/7 foot of the face). */
export const APRON_REDIRECT_U=.05,APRON_FLOOR_U=.015,APRON_NEUTRAL_FLOOR_U=.08;
/** Bank that counts as carving a bottom turn (radians of lean). */
export const APRON_CARVE_BANK=.25;
/** Rides currently below the usual apron because they carved there. */
const apronDeep=new WeakSet<object>();
export interface DynamicRide extends SurfMotion {
 barrelLine:ReturnType<typeof createBarrelLine>;
 model:'dynamic';velocityAlong:number;velocityAcross:number;rollRate:number;
 rearLoad:number;gripUsage:number;slipTime:number;phase:number;power:number;grab:number;pigdog:boolean;
 recovery:'face'|'lip'|'flats';stallTime:number;/** Waimea's Super Wedge speed pad, once hit (super-wedge.ts). */superWedge?:SuperWedgeState;/** Rider faces away from the wave (set by the game each frame from stance and break direction). */backside?:boolean;/** Move buttons (set by the game each step): Triangle held, for the snap to tail release (frontside) or the fin blast and tailslide (backside) at the lip; Square held and seconds left on a Square press, for the re-entry at the lip; seconds left on a Circle press, for a cutback on the face, and Circle held, for how far it goes; seconds left on a second Circle press made soon after the first (a double tap: the speed carve). */triangle?:boolean;square?:boolean;/** Seconds Square has been held down (0 while up), and how long the last hold lasted: the frontside re-entry's gauge counts from the press (user, Oct 2026: it showed too late for a short-held move). */squareHeld?:number;squareLastHold?:number;/** A frontside rider climbing at the lip with Square pressed, the re-entry about to go: its gauge shows already. */reentryArmed?:boolean;squareBuffer?:number;circleBuffer?:number;circle?:boolean;circleDouble?:number;/** The Circle press now pending was held good waiting for a climb to top out (a second press then is a double tap; after a refused press it is just a press). */circleWaited?:boolean;/** An air reverse sliding round on the water after a tail-first landing (surf-aerial, AIR_REVERSE): the way it spun and how long it has been sliding. */spinOut?:{dir:number;time:number};/** The stance the rider has switched to in the tube (R3 / N, main.ts): a frontside compressed crouch, or a backside no-hands pigdog (semi-crouched, hands in, off the rail). */tubeStance?:'crouch'|'noHands';/** A face trick asked for this step (○ + △ chord + direction, ?motion=ksps; surf-face-trick.ts). */faceTrickRequest?:FaceTrickId|null;/** Floater (surf-floater.ts): 0-1 how well this surfer on this board rides the lip (floaterSkill, set by the game); drive held (0-1, the barrel drive input) pumping along it. */floaterSkill?:number;floaterDrive?:number;/** Purist mode (purist-mode.ts, set by the game each step): this section's big move is made, so no lip move or cutback starts here; the board just turns. */bigMovesLocked?:boolean;/** Purist's dynamic control (Control B, purist-mode.ts): set by the game each step while it drives the ride (no canned lip moves then); the fins' hold (0 free .. 1 normal .. >1 biting); the board's heading off its travel (rad, + the travel to the left of the nose); the spray a slide throws (0-1); an arm throw under way (yaw direction, seconds left). */dcs?:boolean;finHold?:number;slip?:number;slideSpray?:number;armThrow?:{dir:number;left:number};/** How far the board has spun with its fins let go (rad, signed) and how long it has been sliding tail-first (s). */freeSpin?:number;tailFirst?:number;trueFor?:number;
 /** Purist: the rider's own carve, followed for a cutback drawn with the sticks (stepPuristArc), and the Circle cutback's styling it wears meanwhile (purist-cutback-pose.ts: pose only). */puristArc?:PuristArc;puristCutbackPose?:TailFlairState;/** Purist dynamic control: a lip move's styling (re-entry, snap to tail release, fin blast) worn by a top turn made with the body (purist-lip-pose.ts: pose only). */puristLipPose?:TailFlairState;/** Random spray blowout during a long barrel. */blowout:Blowout;misalignmentTime:number;powerCarry:number;/** 0-1 stored load from a bottom turn, spent projecting up the face. */projection?:number;aerial:AerialState;drive:SurfDrive;barrel:BarrelState;lipCarve:LipCarveState;tailFlair:TailFlairState;
}
export const isDynamic=(m:SurfMotion):m is DynamicRide=>'model' in m&&m.model==='dynamic';
export function startDynamicRide(time:number,s:WaveSettings):DynamicRide{
 s=resolveSessionWaveSettings(s);const m=startSurf(time,s),heading=-.28,speed=8.5;
 return {...m,barrelLine:createBarrelLine(),model:'dynamic',heading,course:heading,speed,u:.205,
  velocityAlong:speed*Math.cos(heading),velocityAcross:speed*Math.sin(heading),
  rollRate:0,rearLoad:.5,gripUsage:0,slipTime:0,phase:0,power:0,grab:0,pigdog:false,blowout:createBlowout(),recovery:'face',stallTime:0,misalignmentTime:0,powerCarry:0,aerial:createAerialState(),drive:createSurfDrive(),barrel:{...createBarrelState(),distance:-6},lipCarve:createLipCarveState(),tailFlair:createTailFlair()};
}

/** Board-local forces per unit combined rider/board mass (m/s²).
 * No target speed or heading-to-velocity assignment. Passive resistance always
 * removes kinetic energy. Coefficients are tunable, not measured hydrodynamics.
 */
export function boardForces(vForward:number,vSide:number,bank:number,rearLoad:number,power=0,grab=0){
 const planing=clamp(vForward*vForward/16,0,1);
 const capacity=MANEUVERABILITY*(14+Math.abs(bank)*(18+power*5+grab*2))*planing;
 const sideDemand=-vSide*(7+rearLoad*6+power*3+grab*2);
 return {forward:-.009*vForward*Math.abs(vForward)-(.045+power*.035+grab*.05)*Math.abs(bank)*vForward,
  side:clamp(sideDemand,-capacity,capacity),capacity,
  usage:Math.abs(sideDemand)/Math.max(.1,capacity)};
}

/** Engaged rail lift bends the velocity vector without doing work. Exact
 * rotation avoids the artificial energy gain of Euler centripetal forces.
 * Remaining grip is available for dissipative sideways-slip correction. */
export function railRedirect(along:number,across:number,yaw:number,capacity:number,dt:number){
 const speed=Math.hypot(along,across);
 const acceleration=clamp(speed*yaw,-capacity,capacity);
 const angle=speed>1e-6?acceleration/speed*dt:0;
 return {along:along*Math.cos(angle)-across*Math.sin(angle),
  across:along*Math.sin(angle)+across*Math.cos(angle),acceleration};
}

/** Higher peeling speed needs more projection through a linked power line.
 * A loaded Square turn earns this bounded arcade drive; it fades after release.
 * This changes forward work only, never position, heading or the wave clock. */
/** Cruising pace comes from RIDE_PACE (ride-pace.ts): classic 16 m/s, or the
 * tight ~11 m/s experiment that keeps turns compact and near the pocket. */
export function powerCarveSpeedCeiling(peelSpeed:number,carry:number,climb=0){
 // (The rider speed scales the cruise along the line only: projecting up the face to the lip (`climb`, the sine of
 // the heading) the wave drives him as at full pace, and a loaded power line still reaches the pace's top speed,
 // the rocket for big airs: slowing the climb too cost the launches' run-up and landed them back in the curl.)
 const base=rideCruise()+(RIDE_PACE.cruise-rideCruise())*clamp((climb-.35)/.4,0,1);
 const top=clamp((Number.isFinite(peelSpeed)?peelSpeed:0)*2.4*RIDE_PACE.topScale,RIDE_PACE.cruise,RIDE_PACE.topMax);
 return base+(top-base)*clamp(Number.isFinite(carry)?carry:0,0,1);
}
/** Arcade approximation of work supplied by the moving wave to a planing
 * board. Not a fluid solver or conserved passive-ramp model. No drive at rest,
 * backwards or during a broadside slide; no target-speed reset. The lower
 * apron retains arcade planing drive so a projected bottom turn can carry. */
export function waveDrive(vForward:number,vSide:number,uphill:number,slope:number,u:number,speedCeiling=rideCruise()){
 const planing=clamp((vForward-2)/4,0,1);
 const contact=clamp((u-.025)/.075,0,1)*clamp((.32-u)/.035,0,1);
 const alignment=vForward*vForward/Math.max(1,vForward*vForward+vSide*vSide*4);
 const headroom=clamp((speedCeiling-vForward)/3,0,1);
 // Sustained arcade wave engine: a loaded, aligned board keeps driving through
 // the entire arc. Extension is an extra accent, not the only source of drive.
 // Cancel most of the climb loss and keep useful down-line thrust underneath.
 return planing*contact*alignment*headroom*(4.6+1.3*Math.abs(slope)+9.81*Math.max(0,uphill)*1.15);
}

/** Seconds after touching down from an air during which turns bite harder. */
export const LANDING_SNAP_SECONDS=1.1;
const landingWindow=new WeakMap<object,number>();
/** Out of a cutback, handed back in the pocket pointing at the curl, the turn
 * back down the line bites as hard as the bottom turn out of an air (the same
 * fading window), so the redirect is quick and tight, the rider's own. */
const redirectArmed=new WeakMap<object,number>();
export function armCutbackRedirect(m:DynamicRide){
 const f=m.tailFlair;
 if(f.mode!=='cutback'||f.phase!=='landed'||redirectArmed.get(m)===f.id)return false;
 redirectArmed.set(m,f.id);landingWindow.set(m,LANDING_SNAP_SECONDS);return true;
}
/** 0-1 landing-snap strength: full while the landing settles, fading to 0
 * LANDING_SNAP_SECONDS after it (only for rides that just landed an air). */
export function landingSnap(m:{aerial:{phase:string}},dt:number){
 if(m.aerial.phase==='landing'){landingWindow.set(m,LANDING_SNAP_SECONDS);return 1;}
 const left=landingWindow.get(m);if(!left)return 0;
 const next=Math.max(0,left-dt);if(next>0)landingWindow.set(m,next);else landingWindow.delete(m);
 return next/LANDING_SNAP_SECONDS;
}
/** Where a frontside climb with Square pressed arms the re-entry's gauge (DynamicRide.reentryArmed): from this high up
 * the face (u), pointed up it at least this much (velocity across / speed, about 30 deg), and so from the press low on
 * the climb, not only in the last moment before the hit (user, Oct 2026: "the re-entry gauge rarely shows even if i hold
 * square"). A press held already (through a power carve) starts the gauge's hold fresh, at most `grace` s in. */
/** The Super Stall's brake on top of the full tube stall (1/s). */
export const SUPER_STALL_BRAKE=1.4;
export const REENTRY_ARM={u:.12,climb:.5,grace:.1} as const;
export function stepDynamicRide(m:DynamicRide,rail:number,dt:number,time:number,s:WaveSettings,crouch=0,foreAft=0,power=0,grab=0,boost=0,aerial?:AerialControl,barrelControl?:BarrelControl,lipExtension=false,flairControl?:TailFlairControl,flow?:{turn:number;pumpAcceleration:number;tuck:number},body?:PuristBodyInput){
 if(m.reason||dt<=0)return;
 // Purist's dynamic control drives this ride: its body, no canned lip moves (body undefined: the buttons' moves).
 const dcs=PURIST.enabled&&!!body;m.dcs=dcs;
 // Square's hold, from the press (the frontside re-entry's gauge counts it, surf-frontside-snap.ts).
 if(m.square)m.squareHeld=(m.squareHeld??0)+dt;else{if((m.squareHeld??0)>0)m.squareLastHold=m.squareHeld;m.squareHeld=0;}
 const reentryWasArmed=!!m.reentryArmed;m.reentryArmed=false;
 m.floaterDrive=Math.max(0,Math.min(1,barrelControl?.drive??0));
 // The board in this swell: the gun sized to it; a board ridden in waves over its range short of drive, one too big for
 // them stiff to turn (surf-quiver.ts boardFit). (Not on the hidden giant surface: it has its own board speed scale.)
 s=resolveSessionWaveSettings(s);// The board, with the rider's stat-point pips on it (rider-upgrades.ts).
 const board=riderHandling(s.equipment,s.height),fit=s.secret?{drive:1,turn:1}:boardFit(s.equipment,s.height);
 // A tail blast is the rider's own controlled move at the lip, not a body in the curl.
 const blasting=isLipBlast(m.tailFlair.mode)&&m.tailFlair.phase!=='idle'&&m.tailFlair.phase!=='landed'&&m.tailFlair.phase!=='failed';
 if(!blasting&&(m.aerial.phase==='grounded'||m.aerial.phase==='landing')&&checkBarrelLipCollision(m.barrel,m,dt,time,s)){m.age+=dt;return;}
 if(m.faceTrickRequest)startFaceTrick(m,m.faceTrickRequest,time,s);
 // (A face trick keeps the board's ordinary physics, with the steering damped while the pose is held.)
 if(m.tailFlair.mode==='face'&&tailFlairActive(m.tailFlair))rail*=FACE_TRICK_STEER;
 // (A section's big move made in purist mode: no new lip slide starts on it either.)
 // (Nor while he is drawing a cutback with the sticks: the arc is his.)
 const arcOwns=PURIST.enabled&&!!m.puristArc?.latched;
 if((m.bigMovesLocked||arcOwns||dcs)&&!tailFlairActive(m.tailFlair))flairControl=undefined;
 if(stepTailFlair(m,rail,dt,time,s,flairControl))return;
 armCutbackRedirect(m);
 const local=localWaveSettings(s,m.x);
 const grounded=m.aerial.phase==='grounded';
 // (Purist: an air ends the carve he was drawing.)
 if(!grounded&&m.puristArc){m.puristArc.turned=0;m.puristArc.latched=false;m.puristArc.special=false;m.puristArc.posed=false;}
 if(!grounded){m.barrelLine.strength=0;m.barrelLine.u=null;resetLipCarve(m.lipCarve);}
 const pigdog=grounded&&m.pigdog&&grab>.01&&!m.aerial.groundGrabBlocked;
 // The Super Stall (□ + △ in the tube, held): the tube stall at full, and a harder brake below.
 const superStall=m.tailFlair.mode==='face'&&tailFlairActive(m.tailFlair)&&!!m.tailFlair.faceTrick&&!!FACE_TRICKS[m.tailFlair.faceTrick].stall;
 stepBarrelStall(m.barrel,superStall?1:barrelControl?.stall??0,dt,grounded);
 m.barrel.drive=grounded&&m.barrel.inside?damp(m.barrel.drive,clamp(barrelControl?.drive??0,0,1),dt,.10):0;
 m.barrel.dragRequest=damp(m.barrel.dragRequest,pigdog?clamp(grab,0,1)*(1-m.barrel.drive):grounded&&!grab?clamp(barrelControl?.armDrag??0,0,1):0,dt,.12);
 m.barrel.curtainRequest=damp(m.barrel.curtainRequest,grounded&&!grab?clamp(barrelControl?.curtainDrag??0,0,1):0,dt,.12);
 // Last rendered fingertip contact gates the force. Reaching through air cannot
 // slow or stabilize the board; losing contact removes resistance immediately.
 m.barrel.drag=grounded&&(!grab||pigdog)?Math.min(1.5,m.barrel.dragRequest*clamp(barrelControl?.handContact??0,0,1)+(pigdog?0:m.barrel.curtainRequest*clamp(barrelControl?.curtainContact??0,0,1))):0;
 if(grounded&&(m.barrel.stall>.1||m.barrel.drag>.1))m.barrel.release=1;
 else m.barrel.release=Math.max(0,m.barrel.release-dt*.5);
 if(!grounded&&barrelControl)stepBarrel(m.barrel,m,dt,time,s,false);
 if(aerial?.catchMode&&m.aerial.phase==='grounded'&&m.aerial.trick.catchMode!==aerial.catchMode){
  m.aerial.trick.catchMode=aerial.catchMode;m.aerial.trick.queuedTrick=undefined;m.aerial.trick.inputGrace=0;
 }
 if(grounded)m.aerial.carry.enabled=aerial?.carryAssist??false;
 const airSpin=aerial?.spin??rail;
 if(flow&&!grounded)m.compression=damp(m.compression,.25+.65*flow.tuck,dt,.1);
 if(stepAerial(m,airSpin,dt,time,s,aerial?.grab,aerial?.trick)){resetLipCarve(m.lipCarve);stepSurfDrive(m.drive,m.compression,0,0,0,m.u,false,dt);return;}
 if(tryAerialLaunch(m,aerial?.held??false,dt,time,s,aerial?.tilt,airSpin)){resetLipCarve(m.lipCarve);stepSurfDrive(m.drive,m.compression,0,0,0,m.u,false,dt);stepAerial(m,airSpin,dt,time,s,aerial?.grab,aerial?.trick);return;}
 if(m.aerial.phase!=='grounded'||m.aerial.groundGrabBlocked)grab=0;
 const c=faceContact(m.x,m.u,time,s);
 const d=.0001,p=sampleTravellingWave(m.x,m.u+d,time,s),q=sampleTravellingWave(m.x,m.u-d,time,s);
 const tx=(p[0]-q[0])/(2*d),ty=(p[1]-q[1])/(2*d),tz=(p[2]-q[2])/(2*d);
 const faceScale=Math.max(1,tx*c.across.x+ty*c.across.y+tz*c.across.z);
 const alongBefore=m.velocityAlong,acrossBefore=m.velocityAcross;
 // (Purist: the right stick's exertion works wherever the wave's curve is under him, a bottom turn included.)
 const support=PURIST.enabled?puristTurnShare(m.u):faceCarveSupport(m.u);
 // Square cannot keep loading the same face-carve rail over flat water.
 // Opposite rail remains available immediately for the next bottom turn.
 const inputRail=clamp(superAirApproachRail(m,rail,!!aerial?.held,time,s),-1,1);
 // (Purist: the right stick's exertion never takes the rail away; only the power itself fades low on the face.)
 const requestedRail=(flow?clamp(inputRail*(.6+flow.turn*.8),-1,1):inputRail)*(power>.35&&inputRail<0&&!PURIST.enabled?support:1);
 // A powered face turn draws its pressure over a readable arc. An explicit
 // rail-sign reversal is an unload event even while Square stays held, so the
 // next bottom turn can engage without waiting for the old pressure to decay.
 const railSwitch=Math.abs(inputRail)>.001&&Math.abs(m.pressure)>.08&&Math.sign(inputRail)!==Math.sign(m.pressure);
 m.pressure=damp(m.pressure,requestedRail,dt,railSwitch?.025:power>.35?.045:.025);
 m.power=Math.min(support,damp(m.power,clamp(power,0,1)*support,dt,.12));
 m.grab=damp(m.grab,clamp(grab,0,1),dt,.12);
 m.compression=damp(m.compression,clamp((aerial?.held&&m.aerial.armed? .50:.25)+Math.abs(m.pressure)*.4+crouch*.6+m.grab*.5+m.barrel.stall*.28,.2,.95),dt,.16);
 // Toe/heel pressure selects the rail; tail pressure is an independent axis.
 m.rearLoad=damp(m.rearLoad,clamp(.5+foreAft*.25+m.power*.25+m.barrel.stall*.375-m.barrel.drive*.12+(dcs?PURIST_TUNING.stampPivot*clamp(body!.stamp,0,1):0),.25,.8),dt,m.barrel.stall>.01||m.barrel.drive>.01?.10:.18);
 const unloading=m.pressure*m.lean<0||Math.abs(m.pressure*.95)<Math.abs(m.lean);
 m.lean=damp(m.lean,m.pressure*.95,dt,unloading?.035:.045);
 // Roll inertia: moving the body applies a loading torque, not an instant bank.
 // Square extends the line by holding a lower bank than a normal hard rail;
 // the finite radius can still complete into a barrelward return when held.
 // Covered, the rail only feathers: no room to lay the board over or wiggle
 // up and down the wall for speed (a real tube punishes that with the lip).
 // Deeper in the tube the tighter: full feathering limits once well behind the
 // lip, normal rails at the opening (where a lip launch or exit still needs them).
 const covered=m.barrel.inside&&m.aerial.phase==='grounded'?smooth(.25,.55,m.barrel.depth):0;
 // (Purist: exertion leans him further into the turn, not the arcade Square's drawn-out lower bank.)
 const targetBank=m.lean*(PURIST.enabled?.7*(1+PURIST_TUNING.turnLean*m.power):power>.35?.50:.7)*(1-.55*covered);
 const switching=targetBank*m.bank<0;
 // Landing snap: straight out of an air the bottom turn bites hard and tight
 // (a short, fading window), rather than a long lazy arc.
 const snap=landingSnap(m,dt);
 // Critically damped loading/release: quick input onset, same settled rail angle.
 const roll=board.rollResponse*(1+snap)*(PURIST.enabled?PURIST_TUNING.rollQuick:1);
 m.rollRate+=((unloading||switching?576:400)*roll*roll*(targetBank-m.bank)-(unloading||switching?48:40)*roll*m.rollRate)*dt;
 m.bank=clamp(m.bank+m.rollRate*dt,-.72+.34*covered,.72-.34*covered);
 const f=Math.cos(m.heading),h=Math.sin(m.heading);
 const vf=m.velocityAlong*f+m.velocityAcross*h;
 const vs=-m.velocityAlong*h+m.velocityAcross*f;
 // A sustained backwards ride loses planing fin authority, which can make
 // yaw recovery impossible. Allow brief snap/pivot inputs, then gently weather-
 // cock a grounded board back toward its actual travel direction. Airs, tail
 // flair, barrel drag and normal slides are excluded from this recovery.
 const travelHeading=Math.atan2(m.velocityAcross,m.velocityAlong);
 const headingError=Math.atan2(Math.sin(travelHeading-m.heading),Math.cos(travelHeading-m.heading));
 const reversed=grounded&&m.speed>3.5&&Math.cos(headingError)<-.8&&!m.barrel.inside&&m.barrel.drag<.1&&!m.lipCarve.active;
 m.misalignmentTime=reversed?m.misalignmentTime+dt:Math.max(0,m.misalignmentTime-dt*2);
 // A real loaded carve builds carry; pressing Square at rest or sliding
 // sideways earns none. Let it persist through the opposite-rail bottom arc.
 const loadedCarve=m.power>.65&&Math.abs(m.bank)>.08&&vf>5&&Math.abs(vs)<vf*.3;
 m.powerCarry=clamp(m.powerCarry+dt*(loadedCarve?1.5:-.08),0,1);
 // A loaded bottom turn (rail on, low on the face, planing) stores projection;
 // it is spent over ~1 s once the rail is released.
 const bottomLoad=grounded&&m.u<.2&&Math.abs(rail)>.4&&vf>5;
 m.projection=clamp((m.projection??0)+dt*(bottomLoad?2.5:-.9),0,1);
 // Square carries a visibly committed bank while the water force follows the
 // finite-radius line; sustained pressure may therefore return barrelward.
 const forceBank=PURIST.enabled?m.bank*(1+PURIST_TUNING.turnBite*m.power):power>.35?m.bank*POWER_CARVE_FORCE_BANK:m.bank;
 // Purist dynamic control: the fins hold as hard as he stands on them (R2's stamp), let go as he goes light (the right
 // stick up) or the tail comes out over the lip; let go, the tail slides out as far and as long as the forces take it.
 if(dcs){
  // (Loading an air, ✕ held, he projects off the lip with the fins in: the lip only frees the tail of a turn.)
  const projecting=!!aerial?.held;
  const target=puristFinHoldTarget(body!.stamp,body!.unweight,m.u,m.velocityAcross>0&&!projecting)*(1-clamp(m.lipCarve.exposure,0,1)*(projecting?0:PURIST_TUNING.lipRelease));
  m.finHold=damp(m.finHold??1,target,dt,target<(m.finHold??1)?PURIST_TUNING.releaseTau:PURIST_TUNING.catchTau);
 }else m.finHold=1;
 const forces=hullAndFins(vf,vs,m.yawRate,forceBank,m.rearLoad,m.power,m.grab,m.u,m.finHold);
 // Moment from spatial hull/fin forces changes yaw through rotational inertia.
 // The old 2.25x commanded-yaw multiplier is no longer used by live steering.
 m.yawRate+=forces.torque*board.rail/(1.4*board.yawInertia)*fit.turn*dt*(flow ? .7+flow.turn*1.1 : 1)*(1+1.2*snap)*(PURIST.enabled?PURIST_TUNING.yawQuick:1);
 // Purist dynamic control: his shoulders twist the board (into the turn or against it) and his arms throw it round
 // (L1 / R1); with the fins holding that is a sharper turn, with them free it swings the tail out. The hull damps a
 // free board's spin.
 let bodyTurning=false;
 if(dcs&&grounded&&!m.barrel.inside){
  const P=PURIST_TUNING,b=body!;
  if(b.armThrow)m.armThrow={dir:Math.sign(b.armThrow),left:P.throwTime};
  // (A board whose tail is out of the water has little to turn against: the body whips it round far quicker.)
  const whip=1+P.freeTwist*clamp(1-(m.finHold??1),0,1);
  let torque=P.twist*clamp(b.twist,-1,1)*whip;
  if(m.armThrow&&m.armThrow.left>0){torque+=P.throw*m.armThrow.dir*whip;m.armThrow.left-=dt;}else m.armThrow=undefined;
  m.yawRate+=torque*board.rollResponse*dt;
  m.yawRate*=Math.exp(-P.freeYawDamp*clamp(1-(m.finHold??1),0,1)*dt);
  // (Only while the fins are free: bitten back in with the board tail-first, they swing it round whatever he does.)
  bodyTurning=(Math.abs(b.twist)>.25||!!m.armThrow||(m.finHold??1)<.6)&&(m.finHold??1)<.8;
 }
 // (The board coming back into line by itself, below, waits while he is turning it himself: a reverse is his.)
 if(m.misalignmentTime>.18&&!bodyTurning){
  let error=headingError;
  // At exactly 180 degrees either direction is equally short; let the selected
  // rail choose, with existing angular momentum as the zero-input tiebreaker.
  if(Math.abs(Math.abs(error)-Math.PI)<.05){
   const sign=Math.abs(inputRail)>.05?Math.sign(inputRail):Math.abs(m.yawRate)>.05?Math.sign(m.yawRate):1;
   error=sign*Math.PI;
  }
  const blend=clamp((m.misalignmentTime-.18)/.3,0,1);
  m.yawRate+=clamp(error*6-m.yawRate*3.5,-8,8)*blend*dt;
  // A prolonged reverse slide should not turn the ordinary rail-washout timer
  // into a permanent movement lock while this recovery is actively working.
  m.slipTime=0;
 }
 // An air reverse: the fins free, the board slides on round the way it spun until it points down the line again
 // (a second at most), not back the short way and not as a washout.
 if(m.spinOut){
  m.spinOut.time+=dt;
  const remaining=((m.spinOut.dir>0?headingError:-headingError)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
  if(m.aerial.phase==='launch'||m.aerial.phase==='flight'||m.reason||remaining<.12||remaining>2*Math.PI-.12||m.spinOut.time>1.1)m.spinOut=undefined;
  else{m.yawRate=m.spinOut.dir*clamp(remaining*5,2.5,AIR_REVERSE.spinOutRate);m.slipTime=0;m.misalignmentTime=0;}
 }
 // Hand resistance steadies the current line, while deliberate rail input wins.
 if(m.barrel.drag>0){const hold=m.barrel.drag*(1-Math.min(1,Math.abs(rail)));m.yawRate*=Math.exp(-8*hold*dt);m.heading=damp(m.heading,m.course,dt,1/Math.max(.001,hold*5));}
 // Square is the stylized, hard-leaning power carve (Kelly Slater's-style):
 // it sweeps round at a strong, readable pace rather than whipping. Only its
 // rate eases; how far round and where it goes stay the rider's.
 if(!PURIST.enabled&&power>.35&&m.aerial.phase==='grounded'&&Math.abs(m.yawRate)>POWER_CARVE_SWEEP)m.yawRate=Math.sign(m.yawRate)*(POWER_CARVE_SWEEP+(Math.abs(m.yawRate)-POWER_CARVE_SWEEP)*Math.exp(-6*dt));
 // Projection: let go of the rail climbing out of a bottom turn and the board
 // finishes turning up into the climb, then the fins hold it on its line near
 // 12 o'clock instead of drifting on round past it toward the lip.
 // Holding the rail still turns as far as the rider wants.
 const climbing=grounded&&!m.barrel.inside&&m.tailFlair.phase==='idle'&&!m.lipCarve.active&&m.velocityAcross>0&&m.u<PROJECTION_U;
 if(climbing&&(m.projection??0)>0){
  // The fins track the board along its own line (heading follows the travel
  // direction as gravity bends it), shedding the turn's leftover yaw.
  // Only as the board nears straight up the face (12 o'clock) or swings past
  // it: an early release still finishes turning up into the climb.
  const toVertical=Math.atan2(Math.sin(m.heading-Math.PI/2),Math.cos(m.heading-Math.PI/2));
  const near=m.yawRate*toVertical>0?1:clamp((PROJECTION_ZONE-Math.abs(toVertical))/(PROJECTION_ZONE-.1),0,1);
  const w=(m.projection??0)*clamp(1-Math.abs(rail)/.35,0,1)*near;
  m.yawRate+=(headingError*6-m.yawRate)*(1-Math.exp(-PROJECTION_TRACK*w*dt));
 }
 m.heading+=m.yawRate*dt;
 m.heading=Math.atan2(Math.sin(m.heading),Math.cos(m.heading));
 // Purist: the rider's own carve, followed; held round past vertical back toward the curl it is a cutback, his arc.
 if(PURIST.enabled){stepPuristArc(m.puristArc??=createPuristArc(),dt,grounded&&!m.barrel.inside&&!tailFlairActive(m.tailFlair)&&m.speed>4,m.yawRate,m.bank,m.heading,!m.bigMovesLocked);if(dcs)stepPuristLipPose(m,dt,clamp(-body!.twist,0,1));else m.puristLipPose=undefined;stepPuristCutbackPose(m,dt);}
 const side=forces.across*board.rail*(1+.8*snap);
 const forwardForce=(forces.along*board.rail+.009*(1-board.drag)*vf*Math.abs(vf))*(flow?1-.16*flow.tuck:1);
 // Opt-in arcade thrust, not a speed reset; only while planing in forward contact.
 const thrust=boostAcceleration(vf,boost)*clamp((vf-2)/3,0,1)*clamp((m.u-.10)/.04,0,1)*vf*vf/Math.max(1,vf*vf+vs*vs*4);
 if(flow){m.drive.compression=m.compression;m.drive.push=flow.pumpAcceleration;m.drive.releasing=flow.pumpAcceleration>.05;m.drive.extension=m.drive.releasing?clamp((.95-m.compression)/.7,0,1):0;m.drive.work+=Math.max(0,flow.pumpAcceleration)*Math.max(0,vf)*dt;}
 // (A fish's pumps burst harder, a gun's less: board.burst.)
 // (Purist: his pumps take him past what the wave alone carries him to, and count for more.)
 const push=(flow?flow.pumpAcceleration:stepSurfDrive(m.drive,m.compression,vf,vs,m.bank,m.u,m.aerial.phase==='grounded',dt,PURIST.enabled?puristTrimSpeed(local.height,RIDE_PACE.speedScale)+PURIST_TUNING.pumpOver:15)*(PURIST.enabled?PURIST_TUNING.pumpGain:1))*board.burst;
 // Brief arcade re-planing assistance after a deliberate brake prevents an
 // unrecoverable dead stop below the existing wave engine's 2 m/s threshold.
 const release=5*m.barrel.release*clamp((4-vf)/3,0,1)*clamp((m.u-.12)/.025,0,1);
 const dragDriveCut=m.barrel.drag*clamp((vf-local.speed*.8)/Math.max(1,local.speed*.2),0,1)*.95;
 // Square spends some wave projection on the drawn-out carve, but the old .85
 // cut deadened the board before the loaded turn had earned carry. Keep a
 // bounded 25% cut and restore 5% as the real loaded carve carries;
 // this only scales existing wave work and never injects speed or heading.
 const powerDriveCut=PURIST.enabled?0:m.power*(.25-.05*m.powerCarry);
 // Bigger-wave drive is scoped to the hidden surface; ordinary surfing keeps
 // its existing tuning. Raise sustained speed and acceleration through forces,
 // preserving steering, braking and continuous transfer/return velocities.
 const bigWave=s.secret?.boardSpeedScale??1;
 // Purist (purist-mode.ts): the wave's push only on its face, up to the trim speed its height carries, and a climb
 // costs speed; the rider's own pumping (push) still adds to it.
 const waveWork=PURIST.enabled?puristWaveDrive(vf,vs,c.along.y*f+c.across.y*h,c.across.y,m.u,puristTrimSpeed(local.height,RIDE_PACE.speedScale)*bigWave)
  :waveDrive(vf,vs,c.along.y*f+c.across.y*h,c.across.y,m.u,powerCarveSpeedCeiling(local.speed,m.powerCarry,Math.sin(m.heading))*bigWave);
 // Purist: his exertion driving through a loaded turn (the right stick into it, compressing down into it) adds speed,
 // as a bottom turn pushed hard does in real life (purist-mode.ts puristTurnDrive).
 const turnWork=PURIST.enabled?puristTurnDrive(vf,m.yawRate,clamp(Math.max(m.power,PURIST_TUNING.railExertion*Math.abs(m.pressure))+.4*clamp((crouch-.3)/.5,0,1),0,1),m.u,puristTrimSpeed(local.height,RIDE_PACE.speedScale)+PURIST_TUNING.turnOver)*board.burst:0;
 const drive=((flow ? .28 : 1)*waveWork*bigWave*board.drive*fit.drive*(1-powerDriveCut)+thrust+push+release+turnWork)*(1-m.barrel.stall)*(1-dragDriveCut);
 const carveResistance=PURIST.enabled?puristFlatsDrag(vf,m.u):faceCarveResistance(vf,m.power,local.height);
 m.velocityAlong+=(-9.81*c.along.y+(forwardForce+drive-carveResistance)*f-side*h)*dt;
 m.velocityAcross+=(-9.81*c.across.y+(forwardForce+drive-carveResistance)*h+side*f)*dt;
 // Down supports the current line immediately while brake strength builds;
 // forward drive and wet-hand drag also offset downslope pull. No
 // world-space line teleport; the player retains rail control in either direction.
 m.velocityAcross+=9.81*c.across.y*Math.max((barrelControl?.stall??0)>.01?1:m.barrel.stall,m.barrel.drive,m.barrel.drag)*(1-Math.min(1,Math.abs(rail)))*dt;
 stepBarrelLine(m,dt,time,s,rail,power,aerial?.held??false,alongBefore,acrossBefore,c.along.x,c.across.x,tx,faceScale,
  (barrelControl?.stall??0)>.01||m.barrel.stall>.01||m.barrel.drag>.01,m.barrel.drive>.01||hasBarrelLine(s)&&(barrelControl?.drive??0)>.01);
 // Blowout: the compressed tube blasts spray out and spits the rider forward
 // out of it; only a hard tail stall (the brake below) holds them deep.
 if(grounded){
  stepBlowout(m.blowout,dt,m.barrel.inside,m.barrel.time,!s.secret&&BLOWOUT_BREAKS.has(s.profile?.id??'')?1:0);
  const blast=blowoutEnvelope(m.blowout);
  // The blast holds the board level on its line against gravity, not up into the roof.
  if(blast>0){m.velocityAcross+=9.81*c.across.y*blast*dt;m.velocityAlong+=blowoutPush(blast,m.velocityAlong,local.speed,m.barrel.distance,m.barrel.stall)*dt;}
 }
 if(grounded&&m.barrel.inside){
  m.velocityAlong+=(barrelExitAcceleration(m.velocityAlong,m.barrel.drive,local.speed)*(1+m.barrel.skillLevel*.12)
   +(flow?0:barrelPumpAcceleration(m.barrel,m.velocityAlong,local.speed)))*(1-m.barrel.stall)*dt;
  m.velocityAlong+=barrelTurbulenceAcceleration(m.barrel,m.velocityAlong,local.speed)/board.tubeStability*dt;
  // Extra gun hold damps lateral disturbance; it never grants lip immunity.
  m.velocityAcross*=Math.exp(-Math.max(0,board.tubeStability-1)*1.8*dt);
 }
 if(s.conditions){
  const current=sampleSessionCurrent(m.x,m.u,time,s.conditions);
  // Drag transfers current momentum into the shared tangent solver. A bounded
  // force preserves contact/collision and does not move the rider directly.
  m.velocityAlong+=(current.x*c.along.x+current.z*c.along.z)*.65*dt;
  m.velocityAcross+=(current.x*c.across.x+current.z*c.across.z)*.65*dt;
 }
 // Tight pace: a committed bottom turn projects the rider up the face (drive
 // along the board as it swings toward the lip), so snaps are easy to line up.
 if(RIDE_PACE.snap&&grounded&&!m.barrel.inside&&m.u<.2&&Math.abs(rail)>.4&&m.velocityAcross>0&&vf>5){
  const push=BOTTOM_PROJECTION*clamp((.2-m.u)/.06,0,1)*clamp((Math.abs(rail)-.4)/.4,0,1)*clamp((RIDE_PACE.cruise+2-vf)/3,0,1)*(PURIST.enabled?PURIST_TUNING.projection*puristTurnShare(m.u):1);
  m.velocityAlong+=push*f*dt;m.velocityAcross+=push*h*dt;
 }
 // Projection drive: the released bottom turn's stored load sends the board
 // up the face with speed for the lip (any pace; only out of a real bottom turn).
 if(grounded&&!m.barrel.inside&&m.tailFlair.phase==='idle'&&m.velocityAcross>0&&m.u<PROJECTION_U&&vf>5&&(m.projection??0)>0){
  const push=PROJECTION_DRIVE*(m.projection??0)*clamp(1-Math.abs(rail)/.35,0,1)*clamp(m.velocityAcross/Math.max(1,m.speed)/.4,0,1)*clamp((RIDE_PACE.cruise+4-vf)/3,0,1)*(PURIST.enabled?PURIST_TUNING.projection*puristTurnShare(m.u):1);
  m.velocityAlong+=push*f*dt;m.velocityAcross+=push*h*dt;
 }
 const braked=barrelBrake(m.velocityAlong,m.velocityAcross,m.barrel.stall,m.barrel.drag,rail,local.speed,dt);
 m.velocityAlong=braked.along;m.velocityAcross=braked.across;
 if(superStall){const k=Math.exp(-SUPER_STALL_BRAKE*dt);m.velocityAlong*=k;m.velocityAcross*=k;}
 stepBarrelTrim(m,dt,time,s,rail,alongBefore,c.along.x,c.across.x,tx,faceScale,
  (barrelControl?.stall??0)>.01||m.barrel.stall>.01||m.barrel.drag>.01,m.barrel.drive>.01||boost>.01);
 // Wave work points toward the exit, not toward the rider's current heading.
 m.velocityAlong+=foamballAcceleration(m.barrel,m.velocityAlong)*(1-m.barrel.stall*.9)*dt;
 m.speed=Math.hypot(m.velocityAlong,m.velocityAcross);
 m.course=Math.atan2(m.velocityAcross,m.velocityAlong);
 m.lateralAcceleration=side+9.81*c.along.y*h-9.81*c.across.y*f;
 m.gripUsage=forces.usage;
 // (Purist dynamic control: how far the board is off its travel, and the spray that throws.)
 if(dcs){m.slip=grounded&&m.speed>1?headingError:0;m.slideSpray=grounded?puristSlideSpray(vs)*clamp(m.speed/6,0,1):0;
  // Over-cooked: spun round and round with the fins let go, or left sliding tail-first, slow: he has lost it.
  const P=PURIST_TUNING;
  // (Counted from when the board last ran true down its line, fins holding, for a moment: a spin passing through
  // line on its way round doesn't count.)
  m.trueFor=Math.abs(m.slip)<.35&&(m.finHold??1)>.7?(m.trueFor??0)+dt:0;
  m.freeSpin=(m.trueFor??0)>.25?0:(m.freeSpin??0)+m.yawRate*dt;
  m.tailFirst=grounded&&Math.abs(m.slip)>P.stallSlip&&m.speed<P.stallSpeed?(m.tailFirst??0)+dt:0;
  if(Math.abs(m.freeSpin)>P.spinOut){m.reason='Spun out · the tail let go and kept going round.';return;}
  if(m.tailFirst>P.stallTime){m.reason='Lost the tail · slid out sideways and stopped dead.';return;}
 }else{m.slip=0;m.slideSpray=0;}
 m.slipTime=m.gripUsage>1.2?m.slipTime+dt:Math.max(0,m.slipTime-dt*2);
 // Convert tangent velocity into surface coordinates, retaining the nonorthogonal
 // x/u Jacobian. The animated face is a constraint, NOT a water velocity field.
 const du=m.velocityAcross/faceScale;
 m.x+=(c.along.x*m.velocityAlong+c.across.x*m.velocityAcross-tx*du)*dt;
 const attemptedU=m.u+du*dt;
 const continuingLip=m.lipCarve.active;
 m.u=attemptedU;m.age+=dt;m.distance+=m.speed*dt;
 stepLipCarve(m.lipCarve,{attemptedU,velocityAcross:m.velocityAcross,speed:m.speed,bank:m.bank,power:m.power,grab:m.grab,grounded:true,lipExtension,faceHeight:Math.abs(c.position.y-sampleTravellingWave(m.x,0,time,s)[1]),acrossY:c.across.y},dt);
 // Over-committing a Square carve into the lip blasts the tail out over it
 // (surf-tail-flair.ts) instead of stopping dead; the flair carrier owns the
 // motion from the next step.
 // (Purist: once a section's big move is made, nothing more starts on it: bigMovesLocked.)
 const movesOpen=!m.bigMovesLocked&&!(PURIST.enabled&&m.puristArc?.latched);
 // (Purist: the fins only break free when he snaps them, the right stick against the turn or Triangle: m.triangle.)
 const blastOpen=movesOpen&&!dcs&&(!PURIST.enabled||!!m.triangle);
 if(blastOpen&&m.lipCarve.active&&power>.35&&m.speed>=7&&m.velocityAcross>0&&(m.lipCarve.overrun||m.lipCarve.support<=TAIL_BLAST_SUPPORT)&&startTailBlast(m)){m.u=.28;return;}
 // Lip moves are on buttons only, at the lip approach (arriving steep, over
 // ~48 deg up the face): with no button the lip is left free for an air.
 // - Triangle: frontside the snap to tail release (a little under the lip);
 //   backside the fin blast and tailslide, the stab, spin and hang off the lip
 //   itself (lower than SNAP_U on a hollow wave; surf-backside-reo.ts).
 // - Square, pressed on the way up or held: the re-entry, either side: the
 //   snap's hit, then straight back down the face (surf-frontside-snap.ts). The
 //   board's path is the wave's, so backside it is the same move, mirrored by
 //   the rider's stance.
 // - The rebound out of a roundhouse: pointing back at the curl, a backside
 //   rider faces the lip, so Triangle and Square are the frontside snap and
 //   re-entry, reflected along the line (backsideRebound, surf-tail-flair.ts).
 // - Triangle held climbing at a section down the line about to throw (line-sections.ts): a floater, locking
 //   onto its lip like a grind, along it while held and down with its lip (surf-floater.ts).
 if(movesOpen&&RIDE_PACE.snap&&m.triangle&&m.tailFlair.phase!=='failed'&&(!m.takeoff||m.takeoff.phase==='riding')&&floaterEligible(m,time,s)&&startFloaterMove(m))return;
 const lipApproach=movesOpen&&!dcs&&RIDE_PACE.snap&&m.u>=.22&&m.velocityAcross>m.speed*.75&&m.speed>=7&&m.aerial.phase==='grounded'&&!m.barrel.inside&&m.tailFlair.phase!=='failed';
 const reentryU=Math.min(SNAP_U,snapReleaseU(m.x,time,s,m.u)-.004);
 if(lipApproach&&m.triangle){
  // Out of a roundhouse, pointing back at the curl, a backside rider's hit is frontside (backsideRebound).
  if(m.backside&&!backsideRebound(m)?m.u>=Math.min(SNAP_U,reoLipU(m.x,time,s,m.u)-.004)&&startBacksideReo(m):m.u>=reentryU&&startFrontsideSnapRelease(m,true))return;
 }else if(lipApproach&&(m.square||(m.squareBuffer??0)>0)&&m.u>=reentryU&&startFrontsideSnapRelease(m,false)){m.squareBuffer=0;return;}
 // Pressed on the way up, frontside, climbing the face (held, or a tap still pending): the re-entry is coming, its
 // gauge up from the press.
 if(RIDE_PACE.snap&&(m.square||(m.squareBuffer??0)>0)&&(!m.backside||backsideRebound(m))&&m.u>=REENTRY_ARM.u&&m.velocityAcross>m.speed*REENTRY_ARM.climb&&m.speed>=6
  &&m.aerial.phase==='grounded'&&!m.barrel.inside&&(m.tailFlair.phase==='idle'||m.tailFlair.phase==='landed')){
  if(m.square&&!reentryWasArmed)m.squareHeld=Math.min(m.squareHeld??0,REENTRY_ARM.grace);
  m.reentryArmed=true;
 }
 // A Circle press out on the face going along the line: a cutback round to
 // pointing back at the curl (surf-cutback.ts).
 // Pressed on the way up a projection, it waits for the climb to top out and lays over from the top.
 if((m.circleBuffer??0)<=0)m.circleWaited=false;
 if(movesOpen&&RIDE_PACE.snap&&(m.circleBuffer??0)>0&&m.aerial.phase==='grounded'&&m.tailFlair.phase!=='failed'&&(!m.takeoff||m.takeoff.phase==='riding')){
  if(cutbackProjecting(m,time,s)){m.circleBuffer=Math.max(m.circleBuffer??0,2*dt);m.circleWaited=true;if((m.circleDouble??0)>0)m.circleDouble=Math.max(m.circleDouble??0,2*dt);}
  else if(cutbackEligible(m,time,s)&&startCutbackMove(m,time,s)){m.circleBuffer=0;m.circleWaited=false;return;}
 }
 // (Not while a Circle press is pending: he is coming to the top for the cutback, not the snap.)
 if(blastOpen&&RIDE_PACE.snap&&m.aerial.phase==='grounded'&&!m.barrel.inside&&m.tailFlair.phase!=='failed'&&!((m.circleBuffer??0)>0)&&m.u>=SNAP_U&&m.speed>=7&&m.velocityAcross>m.speed*.75&&Math.abs(rail)>.3
  &&rail>REO_RAIL&&startTailBlast(m,'snap')){m.u=Math.min(m.u,.28);return;}
 if(continuingLip||m.lipCarve.active)m.u=.28;
 recoverFaceEdge(m,dt,lipExtension&&(power>.35||grab>.35)&&m.speed>=6&&Math.abs(m.bank)>.08);
 // Over the Super Wedge's speed pad: a burst of speed (super-wedge.ts).
 if(stepSuperWedge(m,s,dt)||m.superWedge&&m.age-m.superWedge.at<.4)m.course=Math.atan2(m.velocityAcross,m.velocityAlong);
 // Collision is mandatory even with no stall/hand-drag control packet.
 if(barrelControl)stepBarrel(m.barrel,m,dt,time,s);
 else checkBarrelLipCollision(m.barrel,m,dt,time,s);
 if(m.reason)return;
 const last=m.path.at(-1);
 if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,drive:m.drive.push,spray:m.power*clamp(Math.abs(forces.across)/38,0,1)*clamp(m.speed/12,0,1)});if(m.path.length>128)m.path.shift();}
}

/** Arcade contact recovery: redirect outward carry at the face envelope
 * without deleting kinetic energy or braking an inward return. */
/** Lip carve: how fast outward travel is turned to follow the board (rad/s)
 * and how much speed it bleeds (1/s), both at full edge pressure. */
/** Lip-carve support at or below which an over-committed Square carve blasts. */
export const TAIL_BLAST_SUPPORT=.55;
/** Square power carve's sweep rate (rad/s, ~200 deg/s). */
export const POWER_CARVE_SWEEP=3.5;
/** Face height (u) at which a steep, steering approach snaps off the lip. */
export const SNAP_U=.255;
/** Up-face drive (m/s^2) from a committed bottom turn in the tight pace. */
export const BOTTOM_PROJECTION=4;
/** Projection out of a bottom turn: below this face height, climbing with the
 * rail released, yaw decays at this rate (1/s) as the fins track straight. */
export const PROJECTION_U=.26,PROJECTION_TRACK=24,
 /** Within this angle (rad) of straight up the face, the released board stops turning. */
 PROJECTION_ZONE=.45,
 /** Drive (m/s^2) along the board while it projects up the face, up to cruise+4 m/s. */
 PROJECTION_DRIVE=4;
export const LIP_CARRY_TURN=3.2,LIP_CARRY_BLEED=.35;
export function recoverFaceEdge(m:DynamicRide,dt:number,lipApproach=false){
 m.recovery=m.u>.255?'lip':m.u<.12?'flats':'face';
 // A committed planing turn may briefly clear the visible edge. Keep the
 // front-face coordinate bounded and let the shared lip state carry the
 // board's real exposed footprint; the old redirect is only for ordinary
 // edge approaches and would jolt a fins-out carve upright.
 if(m.lipCarve.active){
  m.recovery='lip';
  // A loaded tail-out carve meets a compliant outer edge. Its outward travel
  // is carried round the top, not deleted: the fins turn it to follow the
  // board (speed kept, a little bled), so the carve sweeps smoothly through the
  // lip instead of stopping dead and pivoting. Heading is never rotated here.
  const edgePressure=clamp((.55-m.lipCarve.support)/.33,0,1);
  if(m.velocityAcross>0&&edgePressure>0){
   const speed=Math.hypot(m.velocityAlong,m.velocityAcross),course=Math.atan2(m.velocityAcross,m.velocityAlong);
   // Carried round in the carve's own turning direction (its yaw).
   const turn=Math.sign(m.yawRate||1)*LIP_CARRY_TURN*edgePressure*dt;
   const kept=speed*Math.exp(-LIP_CARRY_BLEED*edgePressure*dt),next=course+turn;
   // Only when following the board brings the rider back down the face; a
   // board still pointing up and over bleeds its outward travel as before.
   if(Math.sin(next)*kept<m.velocityAcross){m.velocityAlong=Math.cos(next)*kept;m.velocityAcross=Math.sin(next)*kept;}
   else m.velocityAcross*=Math.exp(-10*edgePressure*dt);
  }
  if(m.u>.28)m.u=.28;
 }else {
 // Temporary rounded lip return until aerial contact is integrated. Turn the
 // outgoing path progressively without deleting speed or reflecting it in a
 // single frame. This boundary assist is explicitly not a fluid force.
 if(!lipApproach&&m.u>.25&&m.velocityAcross>0){
  const angle=-clamp((m.u-.25)/.03,0,1)*4*dt;
  const along=m.velocityAlong,across=m.velocityAcross;
  const sign=along>=0?1:-1;
  m.velocityAlong=along*Math.cos(angle)-sign*across*Math.sin(angle);
  m.velocityAcross=sign*along*Math.sin(angle)+across*Math.cos(angle);
 }
 if(m.u>.28)m.u=.28;
 // The lower apron redirects outward carry along the wave, just as the lip
 // redirects an upward approach. Braking both directions here erased the
 // carve exit and then braked the player's return toward the face as well.
 // A rider carving on a loaded rail can draw a bottom turn right out to the
 // far edge of the apron (it used to stop dead at u .08 with the velocity
 // still pointing at the beach: an invisible wall). Without that commitment
 // the old, higher redirect keeps neutral ride-outs off the dead flats.
 const carving=Math.abs(m.bank)>APRON_CARVE_BANK;
 if(carving&&m.u<APRON_NEUTRAL_FLOOR_U)apronDeep.add(m);else if(m.u>=APRON_NEUTRAL_FLOOR_U)apronDeep.delete(m);
 const carvingDeep=carving||apronDeep.has(m);
 if(!carvingDeep){
  if(m.u<.105&&m.velocityAcross<0){
   const along=m.velocityAlong,across=m.velocityAcross;
   // Follow the loaded rail through a roundhouse. Choosing only the current
   // along-wave velocity would fight the next turn while pointing back at foam.
   const sign=Math.abs(m.bank)>.03?Math.sign(m.bank):along>=0?1:-1;
   const angle=Math.min(Math.atan2(-across,sign*along),clamp((.105-m.u)/.025,0,1)*.5*dt);
   m.velocityAlong=along*Math.cos(angle)-sign*across*Math.sin(angle);
   m.velocityAcross=sign*along*Math.sin(angle)+across*Math.cos(angle);
  }
  if(m.u<APRON_NEUTRAL_FLOOR_U)m.u=APRON_NEUTRAL_FLOOR_U;
 }else if(m.velocityAcross<0){
  const along=m.velocityAlong,across=m.velocityAcross;
  const sign=Math.abs(m.bank)>.03?Math.sign(m.bank):along>=0?1:-1;
  // Carving: the same along-wave redirect the apron has always given (it is
  // what makes the bottom turn bite and drive round), just without the wall;
  // near the far edge it firms up with the carry. Deep and no longer carving:
  // come round firmly toward the face.
  const depth=clamp((APRON_REDIRECT_U-m.u)/(APRON_REDIRECT_U-APRON_FLOOR_U),0,1);
  const usual=clamp((.105-m.u)/.025,0,1)*.5;
  const rate=carving?Math.max(usual,depth*(.5+.3*Math.abs(across))):Math.max(2.5,usual,depth*(.5+.3*Math.abs(across)));
  const angle=Math.min(Math.atan2(-across,sign*along),rate*dt);
  m.velocityAlong=along*Math.cos(angle)-sign*across*Math.sin(angle);
  m.velocityAcross=sign*along*Math.sin(angle)+across*Math.cos(angle);
 }
 // Out of a deep carve without the rail: ease back up to the usual apron.
 if(carvingDeep&&!carving&&m.u<APRON_NEUTRAL_FLOOR_U)m.u+=(APRON_NEUTRAL_FLOOR_U-m.u)*(1-Math.exp(-4*dt));
 if(m.u<APRON_FLOOR_U){
  m.u=APRON_FLOOR_U;
  // At the very edge, carry along the wave rather than stopping against it.
  // (Purist: what was heading out to sea is lost against it, not turned along the wave for free.)
  if(m.velocityAcross<0){const sign=Math.abs(m.bank)>.03?Math.sign(m.bank):m.velocityAlong>=0?1:-1;m.velocityAlong=sign*(PURIST.enabled?Math.abs(m.velocityAlong):Math.hypot(m.velocityAlong,m.velocityAcross));m.velocityAcross=0;}
 }
 }
 m.speed=Math.hypot(m.velocityAlong,m.velocityAcross);
 m.course=Math.atan2(m.velocityAcross,m.velocityAlong);
 // Waiting on a tube break's line for the throwing lip is a choice, not a stall-out.
 const intentionalStall=m.barrel.stall>.1||m.barrel.drag>.1||m.barrel.inside||m.barrelLine.strength>.5&&m.barrelLine.u!==null;
 m.stallTime=m.speed<1.3&&!intentionalStall?m.stallTime+dt:0;
 if(m.stallTime>4)m.reason='Stalled for four seconds — restart to catch another wave.';
 if(m.slipTime>3)m.reason='Sustained rail washout — restart to catch another wave.';
}

/** Demonstration pilot supplies input only; never writes position or speed. */
export function dynamicDemoInput(m:DynamicRide){
 if(m.phase===0&&m.u<.17)m.phase=1;
 if(m.phase===1&&m.heading>.5)m.phase=2;
 if(m.phase===2&&m.u>.205)m.phase=3;
 if(m.phase===3&&m.heading<-.3)m.phase=4;
 const target=[-.4,.65,.65,-.5,0][m.phase];
 return {rail:clamp((target-m.heading)*3-m.yawRate*.6,-1,1),
  crouch:m.phase===1||m.phase===3?.7:0,foreAft:m.phase===1||m.phase===3?.85:-.25};
}
