/** PURIST MODE: just you and the sea. A Free Surf session ridden the way it is in real life:
 * - the wave's push carries the board, not a motor under it: the push lives on the face, climbing costs speed, and a
 *   bottom turn drawn out onto the flats bogs; the rider adds to it with his own pumping (Control B's right stick);
 * - one air a wave, if he earns it, and one big turn a section (a re-entry, snap, fin blast, floater or cutback);
 *   no flips, no varials, no super airs;
 * - those moments slow down so he can feel them and make the small tweaks that land them;
 * - no music, no sound effects, no scores: wind, the waves crashing and the gulls (nature mode's soundscape).
 * Picked from the main menu (PURIST) or Pause → Gameplay; `?purist=1` / `?purist=0` for one visit.
 * Tune it here (PURIST_TUNING), not in the tests. */

export const PURIST={enabled:false};
export function setPuristMode(on:boolean){PURIST.enabled=!!on;}
export const puristOn=()=>PURIST.enabled;
export function readPuristMode(query:URLSearchParams){const q=query.get('purist');return q==='1'||q==='on'||q==='true';}

const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

export const PURIST_TUNING={
 /** Where the wave's push lives (u: 0 far out on the flats, 1/7 the foot of the face): from just off the foot, full on
  * the face. Out on the flats there is none (the arcade's wave engine drove out to u .025). */
 pushFrom:.118,pushFull:.168,
 /** Push trimming along the face (m/s²) and its growth with the face's steepness (the arcade: 4.6 and 1.3). */
 push:2.2,steep:2.6,
 /** The share of a climb's lost speed the rising face hands back (the arcade's engine gave 115%: a climb cost nothing). */
 climbLift:.5,
 /** Trim speed the wave carries him up to: base + per metre of face, times the RIDER SPEED setting over its 90%
  * default. Bigger waves are faster. Pumping (surf-drive.ts) can go past it. */
 trimBase:6.4,trimPerMetre:1.35,trimMin:7.5,trimMax:16.5,
 /** His own pumping (compress, then extend through a redirect on the face: surf-drive.ts) counts this much more than
  * the arcade's, and can take him this far (m/s) over the wave's trim speed. */
 pumpGain:3,pumpOver:3.5,
 /** Water drag out on the flats (1/s, on top of the hull's), full by the far edge of the apron: a bottom turn drawn
  * out there bogs. */
 flatsDrag:.55,flatsFrom:.13,flatsFull:.06,
 /** Turning (the user, Nov 8: "driving hard through a bottom turn is a speed increasing move irl"): the right stick's
  * exertion pushed into a loaded turn works against its load (the centripetal acceleration, speed × turn rate, m/s²,
  * up to turnLoadMax) and drives the board on, turnDrive of that load at full exertion, up to the trim speed plus the
  * pumping headroom. Only where the wave's curve is under him: from turnFrom (u, just out from the foot) to full by
  * turnFull; none out on the flats. */
 turnDrive:.22,turnLoadMax:30,turnFrom:.1,turnFull:.135,
 /** A turn driven hard can take him this far (m/s) past the wave's trim speed: more than pumping on the face can. */
 turnOver:5.5,
 /** Exertion leans the rider further into the turn (turnLean of his lean at full) and bites the rail harder
  * (turnBite more rail force at full), instead of the arcade's Square drawing the turn out. Low on the face the rail
  * can draw this many times the arcade's tightest arc (lowerRail), more with exertion (lowerRailPower). */
 turnLean:.2,turnBite:.3,lowerRail:1.4,lowerRailPower:.6,
 /** The left stick's response: the roll onto the rail (rollQuick) and the yaw it turns at (yawQuick), × the arcade's. */
 rollQuick:1.2,yawQuick:1.05,
 /** The share of the bottom turn's stored projection drive released up the face as the rail comes off (the arcade's
  * PROJECTION_DRIVE), from where the turn drive works. */
 projection:1,
 // ── The dynamic control system (Control B): no canned lip moves; the fins hold or let go by physics ──────────
 /** Fin hold (×the fins' grip): stamping R2 bites up to 1+stampBite, the right stick up (going light) takes away up
  * to unweightRelease of it, the tail coming out over the lip (lipFrom → lipFull, climbing) up to lipRelease.
  * It lets go in releaseTau s and bites back in catchTau s. */
 stampBite:.4,unweightRelease:.85,lipRelease:.3,lipFrom:.262,lipFull:.275,releaseTau:.05,catchTau:.14,
 /** R2's stamp also moves weight onto the tail: the pivot (rearLoad, .25-.8). */
 stampPivot:.3,
 /** A thruster's three fins: their grip (×) under purist dynamic control before the stamp or going light change it.
  * The user, Nov 8: "too easy to slide out ... too skaty, not like I have 3 big fins". */
 finGrip:1.4,
 /** The rail itself drives a turn this much (share of full exertion, at full rail), with no right stick: a plain
  * bottom turn holds its speed; the right stick drives it on. Projection out of it below. */
 railExertion:.2,
 /** The body twisting the board (rad/s² at full right stick across, into the turn or against it), the arm throw
  * (L1 / R1: rad/s² for throwTime s), and how the hull damps the board's spin while the fins are free (1/s). */
 twist:4,throw:20,throwTime:.13,freeYawDamp:4.2,
 /** How much quicker the body whips the board round with its fins fully let go (× twist and throw). */
 freeTwist:4,
 /** The flat hull's sideways grip with the fins fully let go, as a share of its usual (it planes sideways: the slide). */
 freeHullSide:0.3,
 /** A slide (the board's heading off its travel, rad) this far out is a moment: slowed (slowSlide) and the section's
  * big move; and the spray it throws grows from slideSprayFrom m/s of sideways speed to full over slideSpraySpan. */
 slideMoment:.6,slowSlide:.5,
 /** A hit at the lip: the board whipped round down off the top of the face (from u hitU, turning down faster than hitYaw
  * rad/s, coming off a climb) is a moment too (the arcade's lip-hit slow motion), for hitTime s at most. */
 hitU:.235,hitYaw:3.2,hitTime:.45,slideSprayFrom:1.2,slideSpraySpan:5,
 /** Over-cooked: spun more than spinOut (rad) with the fins let go, or slid tail-first / broadside past stallSlip
  * (rad) for stallTime s under stallSpeed m/s: he has lost it (a wipeout). */
 spinOut:7.9,stallSlip:1.9,stallTime:.5,stallSpeed:9,
 /** One air a wave, one big turn a section (a section: this many metres down the line, or this many face heights). */
 airsPerWave:1,sectionMetres:28,sectionHeights:7,
 /** Airs: rotation capped (degrees, 540 at most for the best), no flips. */
 maxSpinDegrees:540,
 /** An air's launch (m/s up): this share of the board's own climbing speed at the lip, plus the load held on ✕,
  * between these (the arcade launches at 8.2-10.6 m/s: 3.4-5.7 m above the lip; 5.6 here is about 1.6 m). */
 airProject:.62,airCharge:.8,airLiftMin:2.4,airLiftMax:5.6,
 /** Slow motion at the moments (game clock scale): the air's float at the top, the lip hit, the fin blast/tailslide,
  * a hard power carve; eased in and out (s). */
 slowAir:.42,slowAirLaunch:.8,slowLip:.45,slowBlast:.4,slowCarve:.7,easeIn:.08,easeOut:.22,
 /** A cutback drawn with the sticks (stepPuristArc): once a carve has turned `arcCutback` rad one way and points past
  * vertical back toward the curl (cos(heading) under `arcBack`), it is a cutback, the rider's own arc: no canned lip move
  * takes it over until he lets go of the rail (the bank under `arcBank` for `arcLetGo` s) or carves the other way
  * (yaw past `arcSwitch` rad/s the other way). Slowed at `slowCutback`. */
 arcCutback:1.4,arcBack:-.25,arcBank:.12,arcLetGo:.3,arcSwitch:.6,slowCutback:.55,
} as const;

/** 0-1: how much of the wave's push reaches the board at this height on the face. */
export const puristFaceShare=(u:number)=>smooth(PURIST_TUNING.pushFrom,PURIST_TUNING.pushFull,u)*clamp((.32-u)/.035);
/** 0-1: how far out on the flats he is (the extra drag's share). */
export const puristFlatsShare=(u:number)=>smooth(PURIST_TUNING.flatsFrom,PURIST_TUNING.flatsFull,u);

/** The speed (m/s) the wave carries a board trimming on a face this high (m), at this RIDER SPEED (1 = full pace). */
export function puristTrimSpeed(faceHeight:number,speedScale=.9){
 const P=PURIST_TUNING;
 return clamp(P.trimBase+P.trimPerMetre*(Number.isFinite(faceHeight)?faceHeight:0),P.trimMin,P.trimMax)*clamp(speedScale/.9,.75,1.25);
}
/** The wave's push on a purist board (m/s², along it): planing, aligned with its travel, on the face, under trim speed.
 * No drive at rest, backwards, sliding sideways or out on the flats. `uphill` the climb's gravity share (as waveDrive),
 * `slope` the face's steepness. */
export function puristWaveDrive(vForward:number,vSide:number,uphill:number,slope:number,u:number,trim:number){
 const P=PURIST_TUNING;
 const planing=clamp((vForward-2)/4);
 const alignment=vForward*vForward/Math.max(1,vForward*vForward+vSide*vSide*4);
 const headroom=clamp((trim-vForward)/2.5);
 return planing*puristFaceShare(u)*alignment*headroom*(P.push+P.steep*Math.abs(slope)+9.81*Math.max(0,uphill)*P.climbLift);
}
/** Control B's body each step (main.ts → stepDynamicRide), in the ride's own rail sense (handed like the rail): the
 * twist of the shoulders (-1..1, into the rail's turn or against it), R2's stamp on the tail (0-1), going light
 * (the right stick up, 0-1) and an arm throw (L1 / R1: -1, 0 or 1 on the step it is pressed). */
export interface PuristBodyInput {twist:number;stamp:number;unweight:number;armThrow:number}
/** The fins' hold for a body and where he is on the face (purist dynamic control): 0 free, 1 normal, >1 biting. */
export function puristFinHoldTarget(stamp:number,unweight:number,u:number,climbing:boolean){
 const P=PURIST_TUNING,lip=climbing?smooth(P.lipFrom,P.lipFull,u):0;
 return P.finGrip*(1+P.stampBite*clamp(stamp))*(1-P.unweightRelease*clamp(unweight))*(1-P.lipRelease*lip);
}
/** 0-1: the spray a slide throws off the tail, from the board's sideways speed (m/s). */
export const puristSlideSpray=(sideways:number)=>clamp((Math.abs(sideways)-PURIST_TUNING.slideSprayFrom)/PURIST_TUNING.slideSpraySpan);
/** 0-1: how much of the wave's curve is under him to push a turn against (PURIST_TUNING.turnFrom). */
export const puristTurnShare=(u:number)=>smooth(PURIST_TUNING.turnFrom,PURIST_TUNING.turnFull,u);
/** The rider's exertion driving through a loaded turn (m/s², along the board): `exertion` 0-1, the turn's load from
 * the board's speed and turn rate, where on the wave, up to `ceiling` (m/s). */
export function puristTurnDrive(vForward:number,yawRate:number,exertion:number,u:number,ceiling:number){
 const P=PURIST_TUNING;
 const planing=clamp((vForward-3)/3),load=Math.min(P.turnLoadMax,Math.abs(vForward*yawRate));
 return P.turnDrive*clamp(exertion)*load*planing*puristTurnShare(u)*clamp((ceiling-vForward)/2);
}
/** Extra drag out on the flats (m/s², against the board's travel). */
export const puristFlatsDrag=(vForward:number,u:number)=>PURIST_TUNING.flatsDrag*puristFlatsShare(u)*vForward;

// ── The cutback drawn with the sticks ───────────────────────────────────────────────────────────────────
/** One carve's arc: how far it has turned (rad, signed), how long the rail has been let go, whether it has become a
 * cutback (latched) and whether that cutback was the section's big move (special: the section was open). `count`
 * counts the cutbacks drawn. */
export interface PuristArc {turned:number;slack:number;latched:boolean;special:boolean;count:number;/** This arc has worn the cutback's styling already (purist-cutback-pose.ts: once an arc). */posed?:boolean}
export const createPuristArc=():PuristArc=>({turned:0,slack:0,latched:false,special:false,count:0,posed:false});
/** Follows the rider's own carve (grounded, his line; not a canned move): see PURIST_TUNING.arcCutback. */
export function stepPuristArc(a:PuristArc,dt:number,carving:boolean,yawRate:number,bank:number,heading:number,sectionOpen:boolean){
 const P=PURIST_TUNING;if(!(dt>0))return a;
 a.slack=carving&&Math.abs(bank)>=P.arcBank?0:a.slack+dt;
 const otherWay=Math.abs(yawRate)>P.arcSwitch&&Math.abs(a.turned)>.05&&Math.sign(yawRate)!==Math.sign(a.turned);
 if(a.slack>P.arcLetGo||otherWay){a.turned=0;a.latched=false;a.special=false;a.posed=false;}
 if(carving&&a.slack===0)a.turned+=yawRate*dt;
 if(!a.latched&&Math.abs(a.turned)>=P.arcCutback&&Math.cos(heading)<P.arcBack){a.latched=true;a.special=sectionOpen;a.count++;}
 return a;
}

// ── One air a wave, one big turn a section ──────────────────────────────────────────────────────────────
export type PuristMove='air'|'turn';
export interface PuristBudget {airs:number;/** Down-the-line x where the last big move was made, and how far its section runs. */lastX:number|null;reach:number;moves:number;refused:number;lastRefusal:string}
export const createPuristBudget=():PuristBudget=>({airs:0,lastX:null,reach:PURIST_TUNING.sectionMetres,moves:0,refused:0,lastRefusal:''});
export function resetPuristBudget(b:PuristBudget){Object.assign(b,createPuristBudget());}
/** The length of one section (m) on a wave this high. */
export const puristSectionLength=(waveHeight:number)=>Math.max(PURIST_TUNING.sectionMetres,PURIST_TUNING.sectionHeights*(Number.isFinite(waveHeight)?waveHeight:0));
/** May he make this big move here (x m down the line)? An air needs the wave's air left; any big move needs a fresh
 * section (he has ridden a section's length on from the last one). */
export function puristMoveAllowed(b:PuristBudget,kind:PuristMove,x:number){
 // (An air is the wave's one air, wherever it comes: a section already turned on doesn't take it away. The user, Nov 8:
 // under the dynamic control every lip turn used the section and no air would go.)
 if(kind==='air')return b.airs<PURIST_TUNING.airsPerWave;
 return b.lastX===null||!Number.isFinite(x)||Math.abs(x-b.lastX)>=b.reach;
}
/** Why a move was not his to make (for the faint note on screen, if any). */
export function puristRefusal(b:PuristBudget,kind:PuristMove){return kind==='air'&&b.airs>=PURIST_TUNING.airsPerWave?'AIR USED ON THIS WAVE':'SECTION USED';}
/** He made a big move at x on a wave this high: the section is spent (and the wave's air, for an air). */
export function puristSpendMove(b:PuristBudget,kind:PuristMove,x:number,waveHeight:number){
 if(kind==='air')b.airs++;
 b.lastX=Number.isFinite(x)?x:b.lastX;b.reach=puristSectionLength(waveHeight);b.moves++;
}

// ── Slow motion at the moments ──────────────────────────────────────────────────────────────────────────
export type PuristMomentKind='none'|'air-launch'|'air'|'lip'|'blast'|'carve'|'cutback'|'slide';
export interface PuristMomentInput {
 /** The aerial phase ('launch' | 'flight' | ...), the board's vertical speed in the air (m/s), and the tail flair. */
 airPhase:string;airVy:number;/** The tail flair's mode (undefined: the plain lip slide). */flairMode?:string;flairActive:boolean;
 /** Grounded carving: the rail's power (0-1), bank (rad), height on the face (u). */
 power:number;bank:number;u:number;
 /** A cutback drawn with the sticks, and the section's big move (PuristArc latched and special). */
 cutback?:boolean;
 /** A hit at the lip (the board whipped round down off the top), the section's big move. */
 hit?:boolean;
 /** A slide (fins free, tail out) that is the section's big move. */
 slide?:boolean;
}
export function puristMomentKind(i:PuristMomentInput):PuristMomentKind{
 if(i.airPhase==='launch')return 'air-launch';
 if(i.airPhase==='flight')return 'air';
 if(i.flairActive)return i.flairMode==='reo'||i.flairMode==='blast'?'blast':i.flairMode==='cutback'?'carve':'lip';
 // (A carve slows only once it is a cutback on an open section: big turns are the section's one moment.)
 if(i.hit)return 'lip';
 if(i.slide)return 'slide';
 if(i.cutback)return 'cutback';
 return 'none';
}
/** The game-clock scale a moment asks for. In the air it is deepest at the top of the float, opening out toward the
 * launch and the landing. */
export function puristMomentTarget(kind:PuristMomentKind,airVy=0){
 const P=PURIST_TUNING;
 if(kind==='air')return P.slowAir+(1-P.slowAir)*.55*smooth(2.5,9,Math.abs(airVy));
 return kind==='air-launch'?P.slowAirLaunch:kind==='lip'?P.slowLip:kind==='blast'?P.slowBlast:kind==='carve'?P.slowCarve:kind==='cutback'?P.slowCutback:kind==='slide'?P.slowSlide:1;
}
/** Eases the purist clock toward each moment's scale (in fast, out gently). Integrates the ease so the same moment
 * lasts the same at any frame rate. */
export function createPuristMoment(){
 let scale=1,kind:PuristMomentKind='none';
 return {
  get scale(){return scale;},get kind(){return kind;},
  reset(){scale=1;kind='none';},
  advance(realDt:number,input:PuristMomentInput|null){
   const dt=Number.isFinite(realDt)?Math.max(0,realDt):0;if(dt===0)return scale;
   kind=input?puristMomentKind(input):'none';
   const target=puristMomentTarget(kind,input?.airVy??0),tau=target<scale?PURIST_TUNING.easeIn:PURIST_TUNING.easeOut;
   scale=target+(scale-target)*Math.exp(-dt/tau);
   return scale;
  },
 };
}

// ── Just the sea: the sounds that stay ──────────────────────────────────────────────────────────────────
/** Sound events that are the sea and its life, not the game: nature mode's wind, roar and crashes, thunder, and the
 * wildlife's own calls and the boats out in the channel. Everything else (music, scores, tricks, menus, cues,
 * warnings, announcers) is silent in purist mode. */
const PURIST_SOUNDS=new Set(['sfx:thunder','sfx:dolphin-calls','sfx:whale-song','sfx:orca-calls','sfx:boat-loop']);
export const puristSoundAllowed=(id:string)=>id.startsWith('nature:')||PURIST_SOUNDS.has(id);

// ── Airs ────────────────────────────────────────────────────────────────────────────────────────────────
/** Caps an air's spin input once he has turned the purist maximum (radians turned so far, the spin input). */
export function puristAirSpin(spin:number,turned:number){
 const max=PURIST_TUNING.maxSpinDegrees*Math.PI/180;
 return Math.abs(turned)>=max&&Math.sign(spin)===Math.sign(turned)?0:spin;
}
