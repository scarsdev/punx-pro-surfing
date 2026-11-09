/** PURIST MODE: just you and the sea. A Free Surf session ridden the way it is in real life:
 * - the wave's push carries the board, not a motor under it: the push lives on the face, climbing costs speed, and a
 *   bottom turn drawn out onto the flats bogs; the rider adds to it with his own pumping (Control B's right stick);
 * - a few airs a wave at most (never two off one section), if he earns them, and one big turn a section (a re-entry,
 *   snap, fin blast, floater or cutback);
 *   no flips, no varials, no super airs;
 * - those moments slow down so he can feel them and make the small tweaks that land them;
 * - no music, no sound effects, no scores: wind, the waves crashing and the gulls (nature mode's soundscape).
 * Picked from the main menu (PURIST) or Pause → Gameplay; `?purist=1` / `?purist=0` for one visit.
 * Tune it here (PURIST_TUNING), not in the tests. */

/** Pause → Gameplay's A/B toggles (off is the build before each): `load` load and release (PURIST_TUNING.load*);
 * `stallGuard` the stick-back stall only where it is meant (puristOpenStall). */
export const PURIST={enabled:false,load:true,stallGuard:true};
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
 climbLift:.45,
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
 turnDrive:.2,turnLoadMax:30,turnFrom:.1,turnFull:.135,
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
 projection:.8,
 /** Load and release (Shredders' pre-load, skate's speed into pop; the user, Nov 8: projection kept "at all times"):
  * compressing (crouch past loadCrouch: the right stick down, or L2) through a turn low on the wave (under loadU, where
  * its curve is, planing) stores load, loadRate a second at a turn's full load (loadG m/s²: speed × turn rate);
  * letting the compression go (under releaseCrouch) delivers it as a push along the board, releaseAccel m/s² at full
  * load for releaseTime s, up to the trim speed + releaseOver m/s. Released climbing out of the turn (heading
  * releaseFrom..releaseTo rad, under releaseU) it all goes in; early or late, releaseMiss of it. Held and never let go
  * it seeps away (loadDecay a second once the turn is over). A release carries into the next air: up to liftBonus
  * more launch, fading over carryTime s. */
 loadCrouch:.5,releaseCrouch:.3,loadU:.2,loadG:16,loadRate:2.4,loadDecay:.8,releaseAccel:7,releaseTime:.4,releaseOver:6,
 releaseFrom:.2,releaseTo:1.4,releaseU:.235,releaseMiss:.35,liftBonus:.08,carryTime:1.5,
 /** The stall guard (the user, Nov 9: ten takeoffs, each one ended at the bottom of the wave with no speed): the left
  * stick pulled back is the tail stall, a hard brake that also holds him against the face's pull, and a thumb drifting
  * down the face on the drop, or swept round through the bottom turn, set it off; 35% of a pull took a quarter of his
  * speed, 60% stopped him dead. With the guard, on the open face it stalls only when meant: pulled firmly back
  * (stallFirm to full at stallFull of the stick), nearly straight back (the rail under stallStraight of the pull), up
  * off the bottom (over stallU) and not pointed down the face (sin(heading) over stallDown). Otherwise the pull back
  * is just the back foot's weight (the pivot). In the tube it is the stall it always was. */
 stallFirm:.5,stallFull:.7,stallStraight:.5,stallU:.17,stallDown:-.34,
 /** One big turn a section (a section: sectionMetres down the line, or sectionHeights face heights).
  * Airs: up to airsPerWave a wave, each at least a section on from the last air (a turn made there doesn't take an air
  * away). The user, Nov 8: not one strict air a wave, but not 16 either. */
 airsPerWave:3,sectionMetres:28,sectionHeights:7,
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
/** 0-1: how much of the wave's curve is under him to push a turn against (PURIST_TUNING.turnFrom). */
export const puristTurnShare=(u:number)=>smooth(PURIST_TUNING.turnFrom,PURIST_TUNING.turnFull,u);

/** The tail stall (0-1) a pull back of the stick asks for on the open face with the stall guard on
 * (PURIST_TUNING.stall*): `back` the pull (0-1), `rail` the steering (−1-1), `u` and `heading` where he is. */
export function puristOpenStall(back:number,rail:number,u:number,heading:number){
 const P=PURIST_TUNING,b=clamp(back);if(b<=0)return 0;
 const firm=smooth(P.stallFirm,P.stallFull,b);
 const straight=1-smooth(P.stallStraight*.5,P.stallStraight,Math.abs(Number.isFinite(rail)?rail:0)/b);
 const placed=smooth(P.stallU-.015,P.stallU,u)*smooth(P.stallDown-.2,P.stallDown,Math.sin(Number.isFinite(heading)?heading:0));
 const stall=b*firm*straight*placed;
 return stall<.05?0:stall;
}

// ── Load and release ──────────────────────────────────────────────────────────────────────────────────
/** The bottom turn's stored load (0-1), whether he is compressed, the release under way (s left, its push m/s²), its
 * timing (1 or releaseMiss), what it carries into the next air (0-1), and how many releases. */
export interface PuristLoadState {load:number;crouched:boolean;release:number;push:number;quality:number;carry:number;count:number}
export const createPuristLoad=():PuristLoadState=>({load:0,crouched:false,release:0,push:0,quality:0,carry:0,count:0});
export interface PuristLoadInput {crouch:number;u:number;/** Forward speed along the board (m/s). */speed:number;yawRate:number;heading:number;/** The release's top speed (m/s). */ceiling:number}
/** One grounded step: stores, releases and delivers the load; returns the push along the board this step (m/s²). */
export function stepPuristLoad(s:PuristLoadState,dt:number,i:PuristLoadInput){
 const P=PURIST_TUNING;if(!(dt>0))return 0;
 s.carry=Math.max(0,s.carry-dt/P.carryTime);
 const crouched=i.crouch>=P.loadCrouch,letGo=i.crouch<=P.releaseCrouch;
 const turning=crouched&&i.u<P.loadU&&puristTurnShare(i.u)>0&&i.speed>5;
 if(turning)s.load=Math.min(1,s.load+P.loadRate*clamp(Math.abs(i.speed*i.yawRate)/P.loadG)*dt);
 else s.load=Math.max(0,s.load-P.loadDecay*dt);
 if(s.crouched&&letGo&&s.load>.1){
  const timed=i.heading>=P.releaseFrom&&i.heading<=P.releaseTo&&i.u<=P.releaseU;
  s.quality=timed?1:P.releaseMiss;s.push=P.releaseAccel*s.load*s.quality;s.release=P.releaseTime;
  s.carry=Math.max(s.carry,s.load*s.quality);s.load=0;s.count++;
 }
 if(crouched)s.crouched=true;else if(letGo)s.crouched=false;
 if(s.release<=0)return 0;
 s.release-=dt;
 return s.push*clamp((i.ceiling-i.speed)/2);
}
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

// ── A few airs a wave, one big turn a section ──────────────────────────────────────────────────────────────
export type PuristMove='air'|'turn';
export interface PuristBudget {airs:number;/** Down-the-line x where the last big move was made, and how far its section runs. */lastX:number|null;reach:number;/** Where the last air was. */lastAirX:number|null;moves:number;refused:number;lastRefusal:string}
export const createPuristBudget=():PuristBudget=>({airs:0,lastX:null,reach:PURIST_TUNING.sectionMetres,lastAirX:null,moves:0,refused:0,lastRefusal:''});
export function resetPuristBudget(b:PuristBudget){Object.assign(b,createPuristBudget());}
/** The length of one section (m) on a wave this high. */
export const puristSectionLength=(waveHeight:number)=>Math.max(PURIST_TUNING.sectionMetres,PURIST_TUNING.sectionHeights*(Number.isFinite(waveHeight)?waveHeight:0));
/** May he make this big move here (x m down the line)? An air needs the wave's air left; any big move needs a fresh
 * section (he has ridden a section's length on from the last one). */
export function puristMoveAllowed(b:PuristBudget,kind:PuristMove,x:number){
 // (Airs: up to airsPerWave a wave, each a section on from the last air; a turn made on the section doesn't take an air
 // away. The user, Nov 8: airs were refused after a big turn on the same section; and not one strict air a wave, not 16.)
 if(kind==='air')return b.airs<PURIST_TUNING.airsPerWave&&(b.lastAirX===null||!Number.isFinite(x)||Math.abs(x-b.lastAirX)>=b.reach);
 return b.lastX===null||!Number.isFinite(x)||Math.abs(x-b.lastX)>=b.reach;
}
/** Why a move was not his to make (for the faint note on screen, if any). */
export function puristRefusal(b:PuristBudget,kind:PuristMove){return kind==='air'?b.airs>=PURIST_TUNING.airsPerWave?'AIRS USED ON THIS WAVE':'TOO SOON AFTER YOUR LAST AIR':'SECTION USED';}
/** He made a big move at x on a wave this high: the section is spent (and the wave's air, for an air). */
export function puristSpendMove(b:PuristBudget,kind:PuristMove,x:number,waveHeight:number){
 if(kind==='air'){b.airs++;b.lastAirX=Number.isFinite(x)?x:b.lastAirX;}
 b.lastX=Number.isFinite(x)?x:b.lastX;b.reach=puristSectionLength(waveHeight);b.moves++;
}

// ── Slow motion at the moments ──────────────────────────────────────────────────────────────────────────
export type PuristMomentKind='none'|'air-launch'|'air'|'lip'|'blast'|'carve'|'cutback';
export interface PuristMomentInput {
 /** The aerial phase ('launch' | 'flight' | ...), the board's vertical speed in the air (m/s), and the tail flair. */
 airPhase:string;airVy:number;/** The tail flair's mode (undefined: the plain lip slide). */flairMode?:string;flairActive:boolean;
 /** Grounded carving: the rail's power (0-1), bank (rad), height on the face (u). */
 power:number;bank:number;u:number;
 /** A cutback drawn with the sticks, and the section's big move (PuristArc latched and special). */
 cutback?:boolean;
}
export function puristMomentKind(i:PuristMomentInput):PuristMomentKind{
 if(i.airPhase==='launch')return 'air-launch';
 if(i.airPhase==='flight')return 'air';
 if(i.flairActive)return i.flairMode==='reo'||i.flairMode==='blast'?'blast':i.flairMode==='cutback'?'carve':'lip';
 // (A carve slows only once it is a cutback on an open section: big turns are the section's one moment.)
 if(i.cutback)return 'cutback';
 return 'none';
}
/** The game-clock scale a moment asks for. In the air it is deepest at the top of the float, opening out toward the
 * launch and the landing. */
export function puristMomentTarget(kind:PuristMomentKind,airVy=0){
 const P=PURIST_TUNING;
 if(kind==='air')return P.slowAir+(1-P.slowAir)*.55*smooth(2.5,9,Math.abs(airVy));
 return kind==='air-launch'?P.slowAirLaunch:kind==='lip'?P.slowLip:kind==='blast'?P.slowBlast:kind==='carve'?P.slowCarve:kind==='cutback'?P.slowCutback:1;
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
