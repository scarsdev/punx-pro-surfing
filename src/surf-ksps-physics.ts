/** Physics B (`?physics=b`, ksps-modes.ts): Kelly Slater's Pro Surfer's riding model, rebuilt in STAB's own
 * terms in place of STAB's riding step. The mechanisms come from the study in
 * BreakwaterOPUS/research/ksps-re (BOARD-PHYSICS.md; WAVE-MODEL.md for the stationary curl the water flows
 * through). Nothing here is ported code: each mechanism is re-expressed on STAB's wave (the cross-section
 * parameter u, faceContact, breakDistance, barrelDimensions) and scaled to metres at KSPS's own tempo (KSPS_SCALE).
 *
 * How the riding works (section numbers are BOARD-PHYSICS.md's):
 * - §3 Glued to the wave: the board lives on STAB's face (x, u) and its velocity stays in the face's tangent
 *   plane, so curvature never costs speed. It leaves only through a jump.
 * - §4 Speed comes from drag against moving water. In the wave's frame the water runs up the face (a conveyor
 *   at a fixed seaward rate) and the rider feels only half the curl's along-shore flow. Water drag acts on the
 *   whole relative velocity; fin drag only on its part sideways to the nose. Trim across the face and the fins
 *   ride the upward flow, which holds you up; point down and the flow is along the nose, so gravity takes you.
 *   On the flats and the base of the face grip and drag drop to 22% and thrust triples. Water drag ramps up
 *   to 16x toward the far end of the shoulder.
 * - §5 Turning is yaw on the nose: a short ramp, then a fixed carve rate per move; the velocity follows the
 *   nose only through fin drag (the carve). Triangle releases the fins (22%) for a slide.
 * - §4.3 Thrust along the nose: a little when cruising, more when turning or crouching, tripled in the flats.
 * - §6 Airs: hold Cross to crouch, release to jump. At the lip with the nose up it is a lip air (vertical
 *   speed boosted by the air stat, horizontal speed re-pointed along the wave, small airs pulled back over the
 *   lip); anywhere else a hop. Air gravity, no drag.
 * - §7 Landing is judged against a mirror of the takeoff heading, in bands at 12/30/60 degrees; a nearly level
 *   board always lands; 60-120 degrees off (sideways) wipes out; near 180 is a fakie (reverted on landing).
 * - §8 Tube: stall (stick back) on the face facing down the line. The stall pulls you back toward the curl
 *   and sets your line to the tube line; once covered you are in the tube: forward drives out, back drifts
 *   deeper (to a limit, beyond which you are pushed out), nothing holds your depth; the stick strafes the line
 *   and fights the balance meter.
 * - §9 Wipeouts by where you are: the barrel ceiling (too steep in the tube, or the lip hitting you), the curl
 *   at hard-tube breaks, falling behind the curl, sliding backwards too long, losing the tube balance, and bad
 *   landings.
 *
 * Bypassed in B: STAB's special moves (reo, snap, fin blast, tail blast, cutback, floater, lip carve), the
 * Flowmeter's super airs, arm drags, blowouts and the barrel-line assist. Scoring is not touched. */
import {Matrix4,Quaternion,Vector3} from 'three';
import type {DynamicRide} from './surf-dynamics';
import {stepAerial,wavePointVelocity,type AerialControl} from './surf-aerial';
import {stepBarrel,stepBarrelStall,type BarrelControl} from './surf-barrel';
import {faceContact,FACE_MAX,type FaceContact} from './surf-contact';
import {airTrickReady,bufferAirTrick,createAirTrick,stepAirTrick} from './surf-air-tricks';
import {createAerialGrab,stepAerialGrab} from './surf-aerial-grabs';
import {airTrickExitYaw,airTrickPivotOffset,airTrickRotation} from './surf-air-trick-transform';
import {resetAirWindup} from './surf-air-windup';
import {resetLipCarve} from './surf-lip-carve';
import {createTailFlair} from './surf-tail-flair';
import {stepSurfDrive} from './surf-drive';
import {sweptBarrelLipContact} from './surf-water-contact';
import {barrelDimensions,breakDistance,localWavePitch,localWaveSettings,peelPosition,resolveSessionWaveSettings,sampleTravellingWaveAt,travellingWaveColumn,waveLifecycle,type TravellingWaveColumn,type WaveSettings} from './wave';

const DEG=Math.PI/180;
/** KSPS units to STAB's. Physics B keeps KSPS's tempo: time runs 1:1 and only lengths are scaled, by .73 (KSPS's
 * Pipeline wave is ~6 u tall, STAB's waves ~4.4 m). So speeds and accelerations are KSPS's x.73, and every rate
 * (drag 1/s, turn deg/s) is KSPS's own. That includes KSPS's exaggerated on-wave gravity (30-108 u/s² per beach,
 * times its speed factor), where its snappy pace comes from, corrected for STAB's steeper face (KSPS_B.gravity).
 * Reference only: the numbers in KSPS_B below are already in STAB units. */
export const KSPS_SCALE={length:.73,time:1} as const;

/** Every Physics B tunable, in metres, seconds and radians. Comments name the KSPS mechanism and its value there.
 * Every on-wave force in KSPS is multiplied by the beach's speed factor and the surfer's speed stat; the values here
 * fold in Pipeline's (.70 x .93 = .65), with other breaks relative to it in KSPS_BREAKS. */
export const KSPS_B={
 /** §4 Gravity on the wave: Pipeline's 78 u/s² x .65 x .73 = 37 m/s², then x.6 for the face. KSPS balances its
  * gravity against a face rising ~24° (Pipeline's face rows: 3.2 u over 7.2 u); STAB's face runs 45-90° from mid-face
  * to the lip, so gravity along it is ~1.7x stronger at the same g. Uncorrected, nothing could climb a STAB face
  * (measured in the game: a turn up the face stalled halfway); x.6 restores KSPS's pull along the face. */
 gravity:22,
 /** §4.1 The moving water. Up the face the water runs at a fixed seaward rate (KSPS 7 u/s at Pipeline), here this
  * share of the wave's own travel speed (3.9 m/s on a 24 km/h wave): with the face-corrected gravity above that keeps
  * KSPS's trim balance, a board trimming across a 45° face carried up at ~2.6 m/s (KSPS: 3.2 u/s x .73 = 2.3). Along
  * the surface the flow is rate / cos(slope). STAB's faces stand vertical below the lip, far steeper than KSPS's (~24° across Pipeline's face
  * rows), so the cosine is floored at .5: up to twice the seaward rate, not a flow that grows without limit at the
  * wall and shoves a nose-up board back into the curl. */
 currentShare:.58,currentMinCos:.5,
 /** §4.1 Only half the along-shore flow counts while riding: drag pulls you toward half the peel speed, not to rest. */
 alongShare:.5,
 /** §4.2 Water drag on the whole relative velocity (KSPS .30 x .65) and fin ("skag") drag on its part sideways to
  * the nose (KSPS 8.2 x .65), in 1/s: KSPS's rates unchanged. */
 waterDrag:.195,finDrag:5.33,
 /** §4.2 The flats (in front of the trough) and the base of the face: drag and grip x.22. */
 flatsGrip:.22,
 /** §4.2 / §5 Fin-release moves (Triangle + stick here, KSPS moves 4/5): fin drag x.22. */
 finRelease:.22,
 /** §4.2 Drag ramps to 1+15 = 16x out toward the far end of the shoulder (KSPS: markers 0x1b to 0x1d, the second
  * being the far end of the wave), here from `shoulderStart` m ahead of the curl over `shoulderLength` m more, where
  * STAB's unbroken shoulder fades away (it is down to 30% height 130 m out). The ramp is added on top of the flats'
  * reduced drag rather than scaled by it, so it holds you on the flats too. §3 Past `shoulderWall` m the wave's soft
  * wall pushes you back (limit_gain). */
 shoulderRamp:15,shoulderStart:60,shoulderLength:70,shoulderWall:140,
 /** §4.2 On top of the lip (KSPS state 0x57): the water pushes back against the flow at .6 of it, and you can't
  * carry on over (seaward speed clamped to 0); going over is pushed back toward the beach at this rate per metre
  * of overshoot (KSPS GoneOverLip vz = -10|dz|). The lip state holds within this much u of the lip line. */
 lipCounterFlow:.6,lipPushBack:10,lipHoldU:.002,
 /** §4.3 Thrust along the nose per unit of the thrust fraction (KSPS 17 x .65 x .73 = 8.07 m/s²): .05 cruising,
  * .5 turning, crouching or carving; crouched for a jump .5 x (up-face share of the nose) + .05. On the flats and
  * the base of the face x3, x4.5 when carving (WASH_MOD / WASH_CARVE_MOD). */
 thrust:8.07,idleThrust:.05,turnThrust:.5,wash:3,washCarve:4.5,
 /** §4.2 Stick pressure: forward pushes along the nose, back brakes it, only while the nose points level or down
  * (KSPS stick_factor .55 x .65 x .73). */
 stickPush:.26,stickNoseY:.02,
 /** §4.4 Nudges back toward the wave: out on the flats (toward_wave_force 5) and on any near-level water (1), both
  * x.65 x.73 like every on-wave force. `flatsRise`: KSPS's grid sinks the trough below its flats (Pipeline rows 0-2
  * rise ~1.6 u toward the beach), so gravity rolls a rider out front back toward the wave; STAB's apron is level,
  * so that slope's pull (~4°) is added here on the flats. */
 towardWave:2.37,levelNudge:.47,levelCos:Math.cos(15*DEG),flatsRise:2.6,
 /** §3 Soft wall far out on the flats and at the end of the wave (limit_gain 25 x .65 x .73) and the hard floor. */
 softWallU:.06,softWall:11.9,floorU:.03,
 /** §5 Turning. Yaw ramps in at 300°/s² until 50°/s, capped at 21·rate·boost °/s on the way; then jumps to the carve
  * rate 20·rate·stick·boost °/s. Boost x1.5 above 5 u/s (3.65 m/s); fin-release x1.35. After 8.2 rad of turning one
  * way the rate is pinned at 100°/s. */
 yawRamp:300*DEG,rampLimit:50*DEG,rampCap:21*DEG,carveRate:20*DEG,
 fastSpeed:3.65,fastBoost:1.5,slideBoost:1.35,slowdownAngle:8.2,turnMod:100*DEG,stickDead:.05,
 /** §2 The move table: max lean (deg) and turn rate per move. Stick alone is KSPS's crouch turn (move 1); Square is
  * the carve (15), Circle the sharp turn (2), Triangle the fin-release slide (4); stall is 16, air spin 18. */
 moves:{straight:{lean:45,rate:4},turn:{lean:52,rate:6},snap:{lean:50,rate:9.5},slide:{lean:3,rate:12},carve:{lean:59,rate:7.5},stall:{lean:8,rate:2.5}},
 /** §3 Roll toward the move's max lean at 4.5/s (render only), capped for STAB's rider. */
 leanRate:4.5,bankMax:.72,
 /** Where the lip line is searched for (it is where the face turns vertical, or the crest), and its cap. */
 lipSearchU:.17,lipMaxU:.28,
 /** §8 The tube line sits this share of the way from the trough up to the lip line (KSPS Pipeline: just under
  * the lip, a little over half the face). §4.2 The base line (KSPS marker 0x28) this share: below it the face
  * counts as the flats (grip and drag x.22, thrust x3); above it you can stall. The study leaves 0x28's height
  * open; low on the face is the reading under which its own claim holds, that fin drag gives the bottom turn. */
 tubeLineHeight:.55,baseLineHeight:.12,
 /** §6 Airs. Air gravity 14.4 u/s² (20 x .72) x .73. A lip air's vertical speed is (climb + 20 u/s, x.73)·air·.59;
  * 25 u/s off the top of the lip near the curl, with a 4.5 u/s shoreward push. Horizontal speed (less .28 of the
  * current) x.85, re-pointed along the wave. Hops: 9.5 u/s x .75 up, 1.4 u/s shoreward. Lip airs are pulled
  * toward a point .5 u shoreward of the lip at 4/s (CorrectLipError). */
 air:{gravity:10.5,pop:14.6,popTop:18.25,statScale:.59,keep:.85,currentShare:.28,topShoreward:3.3,hop:5.2,hopShoreward:1,springRate:4,springOffset:.37,clearance:.04,
  /** A lip air needs the board within `band` m (height) of the lip line, i.e. past the crest in KSPS's regions,
   * nose more than 10° up; the air off the top also needs the lip state, within `grindZone` m of the curl. */
  band:1,noseUp:Math.sin(10*DEG),grindZone:9,
  /** Analog spin (move 18): yaw accelerates at 875·rotate °/s², capped at 450·rotate °/s, stops with the stick. */
  spinAccel:875*DEG,spinCap:450*DEG,
  maxTime:4,seaY:-.3,minFlight:.1,wipeoutFall:.7,blend:.28},
 /** §7 Landing: vertical speed x.25 then glued tangent keeping speed; a board within 25° of level always lands;
  * bands against the mirrored takeoff heading (deg); landing on the lip line itself always lands. */
 landing:{splash:.25,levelUpY:.906,clean:12,solid:30,sketchy:60,sideways:120,reverse:150,fakie:168,lipU:.003,recovery:.5},
 /** §8 Stall: stick back past .85 facing down the line, on the face above the base line; released below .25. It
  * pulls 12 u/s² (x.73) against your facing and holds the speed relative to the curl to ±10 u/s (x.73). It sets the
  * line toward the tube line at 3/s outside the tube, 6/s inside, from at most 1.9 u (x.73) away, weakened by up
  * to .8 the farther outside the tube; x.2 at breaks without a tube (the grab rail). */
 stall:{input:.85,release:.25,facingCos:.5,pull:8.8,maxRel:7.3,
  /** Drifting back, at most this share of the peel speed relative to the curl: KSPS's 10 of its 12 u/s peel. STAB's
   * curls peel slower (3-11 m/s), and the board should still move forward, just slower than the curl. */
  backShare:.83,towardTube:3,inTube:6,deltaMax:1.4,maxOutside:.8,grabRail:.2},
 /** §8 In the tube: depth is metres behind the curl over the tube's closure. Forward (drive, or Cross) moves toward
  * the exit at 1.5 u/s per frame (~45 u/s², x.73) up to 10 u/s relative (x.73); back drifts deeper only while
  * shallower than gap2; nothing holds depth; past pushOut you are pushed out at 3 u/s per frame. The stick strafes
  * the line (~1.5 u/s, x.73). Uncovered for .5 s ends the tube. */
 tube:{forward:33,push:66,maxRel:7.3,gap1:.25,gap2:.5,pushOut:.55,strafe:1.1,endTime:.5,
  /** Ceiling wipeout: the face's normal y below this while covered (KSPS .2; .15 at hard-tube breaks). */
  steepNormal:.2},
 /** §8 Balance meter. Duration 3·(1 + 2·balance) s; random kicks of ±.6·.7·f at 30 Hz (f = time in tube /
  * duration); the stick adds .6·.5·.7·f per second; it drifts from centre at .07·|pos|; position moves at velocity
  * x60 x the break's balance speed. Past ±1 you fall. */
 balance:{hardness:3,statFudge:2,kick:.6*.7,user:.6*.5*.7,drift:.07,rate:60,hz:30},
 /** §8 The curl region: behind the curl up to the lip's landing, within 2 u (1.5 m) of the lip line. Busted through
  * at most breaks; a wipeout at hard-tube ones. */
 curl:{height:1.5},
 /** §9 Sliding backwards (velocity within 16° of straight back along the nose): wobble after .65 s, wipeout after
  * 1.3 s. Only while moving. */
 backslide:{cos:-.96,minSpeed:.8,wobble:.65,wipeout:1.3},
 /** §11 The surfer's stats: air 0.5-1 (launch speed), speed 0.85-1 relative to the .93 folded in above (scales
  * every on-wave force), rotate 0.39-1 (air spin), balance 0-1 (tube meter). */
 surfer:{air:.75,speed:1,rotate:.67,balance:.5},
} as const;

/** §11 Per-beach physics rows (BEACHDATA) for STAB breaks with a KSPS counterpart, relative to Pipeline, each
 * including the beach's speed factor: gravity (col 13), water drag (col 10), fin drag (col 11) and thrust (the speed
 * factor alone). `balance` is KSPS's tube-meter speed (col 87); `noTube` its grab-rail breaks (col 40, STAB's Lowers
 * for Trestles); `hardTube` its hard-tube breaks (col 41: no busting the curl, a steeper ceiling limit). */
export const KSPS_BREAKS:Readonly<Partial<Record<string,{gravity:number;fin:number;water:number;thrust:number;balance:number;noTube?:boolean;hardTube?:boolean}>>>={
 pipeline:{gravity:1,fin:1,water:1,thrust:1,balance:.5},
 teahupoo:{gravity:1.08,fin:1,water:1.05,thrust:.9,balance:.5},
 'g-land':{gravity:.97,fin:.84,water:1.16,thrust:1.06,balance:1,hardTube:true},
 jbay:{gravity:.62,fin:1.18,water:.86,thrust:1.07,balance:1},
 lowers:{gravity:.54,fin:.89,water:.93,thrust:1.07,balance:.5,noTube:true},
};
const BASE_BREAK={gravity:1,fin:1,water:1,thrust:1,balance:1,noTube:false,hardTube:false};
const breakRow=(s:WaveSettings)=>(s.profile&&!s.secret?KSPS_BREAKS[s.profile.id]:undefined)??BASE_BREAK;

export type KspsMode='surf'|'stall'|'tube';
export type KspsRegion='flats'|'base'|'face'|'lip';
export type KspsMove=keyof typeof KSPS_B.moves;
export type KspsLanding='clean'|'solid'|'sketchy'|'sideways'|'reverse'|'fakie'|'clean-fakie'|'level'|'lip'|'mid-trick';
type Vec3=[number,number,number];
export interface KspsSurferStats {air:number;speed:number;rotate:number;balance:number}
export interface KspsAirState {
 kind:'lip'|'top'|'hop';takeoff:Vec3;vx:number;vy:number;vzRel:number;zRel:number;spring:boolean;lipU:number;
 /** Board frame along the flight path: up (perpendicular to the path) and the spin angle of the nose about it. */
 up:Vec3;sigma:number;sigma0:number;spinRate:number;
}
/** Physics B's own state on the ride (DynamicRide.ksps). */
export interface KspsRideState {
 mode:KspsMode;region:KspsRegion;move:KspsMove;
 yawRate:number;turned:number;crossHeld:boolean;crossArmed:boolean;onLip:boolean;/** In an air B launched. */flying:boolean;
 lipU:number;tubeU:number;baseU:number;current:number;drag:number;
 backslide:number;tubeOut:number;tubeTime:number;balance:number;balanceVel:number;balanceClock:number;rng:number;
 lastLanding:KspsLanding|'';air:KspsAirState;stats:KspsSurferStats;
}
export function createKspsState(seed=1,stats:KspsSurferStats=KSPS_B.surfer):KspsRideState{
 return {mode:'surf',region:'face',move:'straight',yawRate:0,turned:0,crossHeld:false,crossArmed:false,onLip:false,flying:false,lipU:.245,tubeU:.21,baseU:.16,current:0,drag:0,
  backslide:0,tubeOut:0,tubeTime:0,balance:0,balanceVel:0,balanceClock:0,rng:(seed>>>0)||1,lastLanding:'',
  air:{kind:'lip',takeoff:[1,0,0],vx:0,vy:0,vzRel:0,zRel:0,spring:false,lipU:.245,up:[0,1,0],sigma:0,sigma0:0,spinRate:0},stats:{...stats}};
}

const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const smoothstep=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
/** Deterministic noise for the tube meter (xorshift32 on the ride's state). */
function random(k:KspsRideState){let x=k.rng;x^=x<<13;x^=x>>>17;x^=x<<5;k.rng=x>>>0||1;return k.rng/4294967296;}
const zAt=(col:TravellingWaveColumn,u:number)=>sampleTravellingWaveAt(col,u)[2];
const yAt=(col:TravellingWaveColumn,u:number)=>sampleTravellingWaveAt(col,u)[1];

/** The face's reference lines at a column: the lip line (where the face turns vertical, its most seaward point;
 * or the crest on a sloping wave), the tube line a share of the way up to it from the trough, and the base line
 * low on the face (KSPS marker 0x28: below it the face counts as the flats; above it you can stall). */
export function kspsFaceLines(col:TravellingWaveColumn,out:{lipU:number;tubeU:number;baseU:number}){
 const g=.3819660112501051;let a:number=KSPS_B.lipSearchU,b=FACE_MAX;
 let x1=a+g*(b-a),x2=b-g*(b-a),f1=zAt(col,x1),f2=zAt(col,x2);
 for(let i=0;i<16;i++){
  if(f1<f2){b=x2;x2=x1;f2=f1;x1=a+g*(b-a);f1=zAt(col,x1);}
  else{a=x1;x1=x2;f1=f2;x2=b-g*(b-a);f2=zAt(col,x2);}
 }
 const lip=Math.min(KSPS_B.lipMaxU,(a+b)/2),y0=yAt(col,1/7),rise=yAt(col,lip)-y0;
 out.lipU=lip;out.tubeU=faceHeightU(col,y0+KSPS_B.tubeLineHeight*rise,lip);out.baseU=faceHeightU(col,y0+KSPS_B.baseLineHeight*rise,lip);
 return out;
}
/** The u on the face (between the trough and the lip line, where height only rises) at height y. */
function faceHeightU(col:TravellingWaveColumn,y:number,lip:number){
 let lo=1/7,hi=lip;
 for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(yAt(col,mid)<y)lo=mid;else hi=mid;}
 return Math.min(lip,(lo+hi)/2);
}
/** The front-face root below the lip line at cross-shore position z (the face's z falls monotonically from the far
 * flats to the lip line): its u, 0 beyond the far flats, or -1 seaward of the lip (over the back). */
function faceRoot(col:TravellingWaveColumn,z:number,uMax:number){
 if(z>=zAt(col,0))return 0;
 if(z<zAt(col,uMax))return -1;
 let lo=0,hi=uMax;
 for(let i=0;i<22;i++){const mid=(lo+hi)/2;if(zAt(col,mid)>z)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}

/** §7 The landing band: the board's nose against a mirror of its takeoff nose (x forced down the line, the larger
 * of the up and cross-shore parts negated and the other dropped), and whether the board is near level. */
export function kspsLandingBand(nose:Readonly<Vec3>,takeoff:Readonly<Vec3>,boardUpY:number):{band:KspsLanding;angle:number;lands:boolean}{
 const L=KSPS_B.landing;
 if(boardUpY>L.levelUpY)return {band:'level',angle:0,lands:true};
 const ex=Math.abs(takeoff[0]),vertical=Math.abs(takeoff[1])>=Math.abs(takeoff[2]);
 const ey=vertical?-takeoff[1]:0,ez=vertical?0:-takeoff[2],el=Math.hypot(ex,ey,ez)||1;
 const nl=Math.hypot(nose[0],nose[1],nose[2])||1;
 const angle=Math.acos(clamp((nose[0]*ex+nose[1]*ey+nose[2]*ez)/(el*nl),-1,1))/DEG;
 const band:KspsLanding=angle<L.clean?'clean':angle<L.solid?'solid':angle<L.sketchy?'sketchy':angle<L.sideways?'sideways':angle<L.reverse?'reverse':angle<L.fakie?'fakie':'clean-fakie';
 return {band,angle:angle*DEG,lands:band!=='sideways'};
}

// Scratch objects: the step allocates none of its own per frame.
const _v=new Vector3(),_w=new Vector3(),_n=new Vector3(),_d=new Vector3(),_s=new Vector3(),_nose=new Vector3(),_old=new Vector3(),_next=new Vector3(),_pivot=new Vector3();
const _m=new Matrix4(),_q=new Quaternion(),_q2=new Quaternion(),_q3=new Quaternion();
const _lines={lipU:.245,tubeU:.21,baseU:.16};
/** Thirty-one balance readouts for the barrel HUD (no strings built per frame). */
const BALANCE_CUES=Array.from({length:31},(_,i)=>{const p=i-15,left=p<0?'◀'.repeat(Math.ceil(-p/3)):'',right=p>0?'▶'.repeat(Math.ceil(p/3)):'';return `Balance ${left.padStart(5,'·')}|${right.padEnd(5,'·')} · steer against it · Up: drive out`;});

function wipeout(m:DynamicRide,reason:string){if(!m.reason)m.reason=reason;}

/** Physics B's riding step: owns the frame in place of stepDynamicRide's body. */
export function stepKspsRide(m:DynamicRide,rail:number,dt:number,time:number,s:WaveSettings,crouch=0,foreAft=0,power=0,grab=0,aerial?:AerialControl,barrelControl?:BarrelControl){
 if(m.reason||dt<=0||!Number.isFinite(dt))return;
 s=resolveSessionWaveSettings(s);
 const k=m.ksps??=createKspsState(m.barrel.seed+1);
 const a=m.aerial;
 m.floaterDrive=0;m.barrelLine.strength=0;m.barrelLine.u=null;resetLipCarve(m.lipCarve);
 // STAB's special moves are bypassed in B: one started from outside (a dev hook) is dropped.
 if(m.tailFlair.phase!=='idle'){const id=m.tailFlair.id;Object.assign(m.tailFlair,createTailFlair(),{id});}
 const airborne=a.phase==='launch'||a.phase==='flight'||a.phase==='wipeout';
 // An air B didn't launch (a dev inspector calling STAB's launch) flies and lands on STAB's rules.
 if(airborne&&!k.flying){if(stepAerial(m,aerial?.spin??rail,dt,time,s,aerial?.grab??null,aerial?.trick))return;}
 const requestedGrab=aerial?.grab??null;
 if(requestedGrab===null)a.groundGrabBlocked=false;else if(a.phase!=='grounded')a.groundGrabBlocked=true;
 if(airborne&&k.flying){
  stepFlight(m,k,dt,time,s,aerial?.spin??rail,aerial);
  stepSurfDrive(m.drive,m.compression,0,0,0,m.u,false,dt);
  if(!m.reason&&a.phase!=='wipeout')stepBarrel(m.barrel,m,dt,time,s,false);
  return;
 }
 if(aerial?.catchMode&&a.phase==='grounded'&&a.trick.catchMode!==aerial.catchMode){a.trick.catchMode=aerial.catchMode;a.trick.queuedTrick=undefined;a.trick.inputGrace=0;}
 if(a.trick.catchMode==='auto')bufferAirTrick(a.trick,aerial?.trick,dt);else a.trick.wasHeld=!!aerial?.trick?.held;
 if(a.phase==='landing'){a.time+=dt;if(a.time>=KSPS_B.landing.recovery){a.phase='grounded';a.time=0;}}
 stepGround(m,k,rail,dt,time,s,crouch,foreAft,power,grab,aerial,barrelControl);
}

function stepGround(m:DynamicRide,k:KspsRideState,rail:number,dt:number,time:number,s:WaveSettings,crouch:number,foreAft:number,power:number,grab:number,aerial:AerialControl|undefined,barrelControl:BarrelControl|undefined){
 const P=KSPS_B,a=m.aerial,row=breakRow(s);
 const wave=waveLifecycle(time,s),pt=wave.peelTime;
 const peelRate=(peelPosition(pt+.05,s)-peelPosition(pt,s))/.05;
 const d=breakDistance(m.x,pt,s),shape=barrelDimensions(s,m.x),local=localWaveSettings(s,m.x),H=Math.max(1,local.height);
 const formed=!row.noTube&&wave.breaking>.96&&local.hollow>.15&&localWavePitch(s,m.x)>.7;
 const col=travellingWaveColumn(m.x,time,s,wave);
 kspsFaceLines(col,_lines);k.lipU=_lines.lipU;k.tubeU=_lines.tubeU;k.baseU=_lines.baseU;
 const c=faceContact(m.x,m.u,time,s);
 const pa=sampleTravellingWaveAt(col,m.u+1e-4),pb=sampleTravellingWaveAt(col,m.u-1e-4);
 const tx=(pa[0]-pb[0])/2e-4,ty=(pa[1]-pb[1])/2e-4,tz=(pa[2]-pb[2])/2e-4;
 const faceScale=Math.max(1,tx*c.across.x+ty*c.across.y+tz*c.across.z);
 const stick=clamp(rail,-1,1),held=!!aerial?.held;
 const stallIn=Math.max(barrelControl?.stall??0,foreAft,0),driveIn=Math.max(barrelControl?.drive??0,-foreAft,0);
 const lipBand=P.air.band/faceScale;
 k.region=m.u<1/7?'flats':m.u<k.baseU?'base':m.u>=k.lipU-lipBand?'lip':'face';
 const flats=k.region==='flats'||k.region==='base';
 // §8 Stall and tube states.
 const covered=formed&&d>=1&&d<shape.closure+shape.closureLength*.45&&m.u>1/7&&m.u<2/7;
 if(k.mode==='surf'&&stallIn>=P.stall.input&&Math.cos(m.heading)>P.stall.facingCos&&m.u>=k.baseU)k.mode='stall';
 if(k.mode==='stall'){if(stallIn<P.stall.release)k.mode='surf';else if(covered){k.mode='tube';k.tubeOut=0;k.tubeTime=0;k.balance=0;k.balanceVel=0;k.balanceClock=0;}}
 if(k.mode==='tube'){k.tubeOut=covered?0:k.tubeOut+dt;if(k.tubeOut>P.tube.endTime)k.mode='surf';}
 // §5 Turning: the move picks the rate, the yaw ramps in then holds the carve rate. The tube strafes instead.
 const move:KspsMove=k.mode!=='surf'?'stall':Math.abs(stick)<P.stickDead?'straight':power>.35?'carve':m.triangle?'slide':grab>.35?'snap':'turn';
 k.move=move;
 if(k.mode==='tube'){k.yawRate=0;k.turned=0;m.heading+=wrap(m.course-m.heading)*(1-Math.exp(-dt/.3));}
 else turn(k,move,stick,m.speed,dt);
 m.heading=wrap(m.heading+k.yawRate*dt);
 const f=Math.cos(m.heading),h=Math.sin(m.heading);
 const C=P.currentShare*s.waveSpeed/3.6,Cs=C/Math.max(P.currentMinCos,-c.across.z);
 k.current=Cs;
 if(k.mode==='surf'){
  // §4 Forces against the moving water, gravity, thrust and nudges; all scaled by the speed stat.
  const ramp=P.shoulderRamp*clamp((-d-P.shoulderStart)/P.shoulderLength,0,1);
  const grip=flats?P.flatsGrip:1;
  const kW=P.waterDrag*row.water*(grip+ramp),kS=P.finDrag*row.fin*grip*(move==='slide'?P.finRelease:1);
  k.drag=grip+ramp;
  const relA=m.velocityAlong-P.alongShare*peelRate,relC=k.onLip?P.lipCounterFlow*Cs:m.velocityAcross-Cs;
  const relS=-relA*h+relC*f;
  let FA=-kW*relA+kS*relS*h,FC=-kW*relC-kS*relS*f;
  const g=P.gravity*row.gravity;FA-=g*c.along.y;FC-=g*c.across.y;
  const crouched=held&&k.crossArmed;
  const fraction=crouched?P.turnThrust*Math.max(0,h)+P.idleThrust:move==='turn'||move==='carve'||crouch>.3?P.turnThrust:P.idleThrust;
  const thrust=P.thrust*row.thrust*fraction*(flats?move==='carve'?P.washCarve:P.wash:1);
  FA+=thrust*f;FC+=thrust*h;
  if(Math.abs(foreAft)>.25&&stallIn<P.stall.input&&c.along.y*f+c.across.y*h<=P.stickNoseY){const push=-Math.sign(foreAft)*P.stickPush;FA+=push*f;FC+=push*h;}
  if(m.u<1/7)FC+=P.towardWave+P.flatsRise;
  if(c.normal.y>P.levelCos)FC+=P.levelNudge;
  if(m.u<P.softWallU)FC+=P.softWall*(P.softWallU-m.u)/P.softWallU;
  // §3 Soft wall at the end of the wave: past this far ahead of the curl you are pushed back toward it.
  const beyond=-d-P.shoulderWall;if(beyond>0)FA-=P.softWall*Math.min(1,beyond/H);
  const stat=k.stats.speed;
  m.velocityAlong+=FA*stat*dt;m.velocityAcross+=FC*stat*dt;
  if(k.onLip&&m.velocityAcross>0)m.velocityAcross=0;
 }else if(k.mode==='stall'){
  // §8 The stall: a fixed pull against your facing (braking, then back toward the curl), and the line set toward the tube line.
  const S=P.stall,dir=f>=0?1:-1,back=Math.min(S.maxRel,S.backShare*Math.max(0,peelRate));
  const rel=clamp(m.velocityAlong-peelRate-dir*S.pull*dt,-back,S.maxRel);
  m.velocityAlong=peelRate+rel;
  const toward=clamp((k.tubeU-m.u)*faceScale,-S.deltaMax,S.deltaMax),outside=Math.max(0,(1-d)/Math.max(1,shape.closure));
  m.velocityAcross=(formed?1:S.grabRail)*(1-Math.min(outside,S.maxOutside))*toward*S.towardTube;
  k.drag=0;
 }else{
  // §8 In the tube: depth by the stick, the line held to the tube line, strafed by the stick.
  const T=P.tube,depth=d/Math.max(1,shape.closure);
  let rel=m.velocityAlong-peelRate;
  if(driveIn>.25||held)rel=Math.min(T.maxRel,Math.max(rel,0)+T.forward*dt);
  else if(depth>T.pushOut)rel=Math.min(T.maxRel,Math.max(rel,0)+T.push*dt);
  else if(stallIn>.25&&depth<T.gap2)rel=Math.max(-Math.min(T.maxRel,P.stall.backShare*Math.max(0,peelRate)),Math.min(rel,0)-T.forward*dt);
  else rel=0;
  m.velocityAlong=peelRate+rel;
  m.velocityAcross=clamp((k.tubeU-m.u)*faceScale,-P.stall.deltaMax,P.stall.deltaMax)*P.stall.inTube+stick*T.strafe;
  k.drag=0;
 }
 // §3 Glue: integrate on the face; the lip line is as far as the board goes (§6 GoneOverLip pushes it back).
 const du=m.velocityAcross/faceScale;
 m.x+=(c.along.x*m.velocityAlong+c.across.x*m.velocityAcross-tx*du)*dt;
 let u=m.u+du*dt;
 if(u>k.lipU){const over=(u-k.lipU)*faceScale;u=k.lipU;if(m.velocityAcross>0)m.velocityAcross=-P.lipPushBack*over;}
 if(u<P.floorU){u=P.floorU;if(m.velocityAcross<0)m.velocityAcross=0;}
 m.u=u;k.onLip=u>=k.lipU-P.lipHoldU;
 m.speed=Math.hypot(m.velocityAlong,m.velocityAcross);m.course=Math.atan2(m.velocityAcross,m.velocityAlong);
 m.age+=dt;m.distance+=m.speed*dt;
 presentGround(m,k,stick,move,crouch,power,grab,held,stallIn,dt);
 // §6 Cross: hold to crouch, release to jump. A fresh press while grounded arms it; the tube uses it to drive.
 if(held&&!k.crossHeld&&a.phase==='grounded'&&k.mode!=='tube')k.crossArmed=true;
 const released=!held&&k.crossHeld&&k.crossArmed;
 k.crossHeld=held;
 if(k.mode==='tube')k.crossArmed=false;
 if(released){
  k.crossArmed=false;
  const noseY=c.along.y*f+c.across.y*h;
  const kind=k.region==='lip'&&noseY>P.air.noseUp?(k.onLip&&d>-P.air.grindZone&&d<shape.contact?'top':'lip'):'hop';
  launch(m,k,kind,c,col,time,s,peelRate);
  return;
 }
 // §8 Tube meter and the barrel's own cover, contact and HUD.
 stepBarrelStall(m.barrel,k.mode==='stall'?1:k.mode==='tube'&&stallIn>.25?stallIn:0,dt,true);
 m.barrel.drive=k.mode==='tube'?clamp(Math.max(driveIn,held?1:0),0,1):0;
 m.barrel.drag=m.barrel.dragRequest=m.barrel.curtainRequest=0;m.barrel.release=0;
 stepBarrel(m.barrel,m,dt,time,s);
 if(m.reason)return;
 if(k.mode==='tube'&&covered){
  const B=P.balance;k.tubeTime+=dt;
  const span=B.hardness*(1+B.statFudge*k.stats.balance),share=k.tubeTime/span;
  k.balanceClock+=dt;
  while(k.balanceClock>=1/B.hz){k.balanceClock-=1/B.hz;k.balanceVel+=(random(k)*2-1)*B.kick*share/B.hz;}
  k.balanceVel+=(stick*B.user*share+Math.sign(k.balance)*B.drift*Math.abs(k.balance))*dt;
  k.balance+=k.balanceVel*dt*B.rate*row.balance;
  if(m.barrel.inside){m.barrel.danger=clamp(Math.abs(k.balance),0,1);m.barrel.cue=BALANCE_CUES[Math.round(clamp(k.balance,-1,1)*15)+15];}
  if(Math.abs(k.balance)>1)return wipeout(m,'Lost your balance in the tube.');
  if(c.normal.y<(row.hardTube?.15:P.tube.steepNormal))return wipeout(m,'Rode up into the barrel ceiling.');
 }
 // §9 Wipeouts by where you are.
 if(k.mode==='surf'&&formed&&d>=0&&d<shape.contact&&m.u>=k.lipU-P.curl.height/faceScale&&row.hardTube)return wipeout(m,'Caught in the curl.');
 if(k.mode!=='tube'&&d>shape.closure+shape.closureLength*.45)return wipeout(m,'Fell behind the curl.');
 const sliding=k.mode==='surf'&&m.speed>P.backslide.minSpeed&&(m.velocityAlong*f+m.velocityAcross*h)/m.speed<P.backslide.cos;
 k.backslide=sliding?k.backslide+dt:0;
 if(k.backslide>P.backslide.wipeout)return wipeout(m,'Slid backwards down the wave.');
 if(k.backslide>P.backslide.wobble&&m.barrel.resultTime<=0)m.barrel.cue='Wobbling backwards: turn the nose round!';
 const last=m.path.at(-1);
 if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,drive:0,spray:m.power*clamp(m.speed/12,0,1)});if(m.path.length>128)m.path.shift();}
}

/** §5 Yaw: zeroed with no stick or on a reversal; ramps at YAW_ACC to ACC_LIMIT, then the move's carve rate. */
function turn(k:KspsRideState,move:KspsMove,stick:number,speed:number,dt:number){
 const P=KSPS_B;
 if(Math.abs(stick)<P.stickDead){k.yawRate=0;k.turned=0;return;}
 if(k.yawRate!==0&&Math.sign(k.yawRate)!==Math.sign(stick)){k.yawRate=0;k.turned=0;}
 const rate=P.moves[move].rate,boost=move==='slide'?P.slideBoost:speed>P.fastSpeed?P.fastBoost:1;
 const carve=boost*P.carveRate*rate*stick;
 if(Math.abs(k.yawRate)<P.rampLimit&&Math.abs(k.yawRate)<Math.abs(carve)){const cap=Math.min(P.rampCap*rate*boost,Math.abs(carve));k.yawRate=clamp(k.yawRate+P.yawRamp*stick*dt,-cap,cap);}
 else k.yawRate=carve;
 k.turned+=k.yawRate*dt;
 if(move!=='slide'&&Math.abs(k.turned)>P.slowdownAngle&&Math.abs(k.yawRate)>P.turnMod)k.yawRate=Math.sign(k.yawRate)*P.turnMod;
}

/** The ride's presentation fields (lean, compression, loads) for the rider, camera and HUD. */
function presentGround(m:DynamicRide,k:KspsRideState,stick:number,move:KspsMove,crouch:number,power:number,grab:number,held:boolean,stallIn:number,dt:number){
 const P=KSPS_B,quick=1-Math.exp(-dt/.05),slow=1-Math.exp(-dt/.12);
 const target=k.mode==='tube'?0:clamp(stick*P.moves[move].lean*DEG,-P.bankMax,P.bankMax);
 const before=m.bank;m.bank+=(target-m.bank)*(1-Math.exp(-P.leanRate*dt));m.rollRate=(m.bank-before)/dt;
 m.pressure+=(stick-m.pressure)*quick;m.lean=clamp(m.bank/.7,-1,1);
 m.power+=(clamp(power,0,1)-m.power)*slow;m.grab+=(clamp(grab,0,1)-m.grab)*slow;
 const tuck=k.mode==='tube'?.7:clamp(.25+Math.abs(m.pressure)*.4+crouch*.6+(held&&k.crossArmed?.25:0)+(k.mode==='stall'?.28:0),.2,.95);
 m.compression+=(tuck-m.compression)*(1-Math.exp(-dt/.16));
 m.rearLoad+=((k.mode==='stall'||stallIn>.25&&k.mode==='tube'?.8:.5)-m.rearLoad)*slow;
 m.yawRate=k.yawRate;m.lateralAcceleration=m.speed*k.yawRate;
 const slip=m.speed>.5?Math.abs(Math.sin(m.course-m.heading)):0;m.gripUsage=slip;m.slipTime=0;m.stallTime=0;m.misalignmentTime=0;
 m.powerCarry=0;m.projection=0;m.recovery=k.region==='lip'?'lip':k.region==='flats'?'flats':'face';
 stepSurfDrive(m.drive,m.compression,0,0,0,m.u,false,dt);
}

/** §6 Jump: rewrite the velocity for a lip air, an air off the top, or a hop, and hand the board to the flight. */
function launch(m:DynamicRide,k:KspsRideState,kind:KspsAirState['kind'],c:FaceContact,col:TravellingWaveColumn,time:number,s:WaveSettings,peelRate:number){
 const A=KSPS_B.air,a=m.aerial,air=k.air,f=Math.cos(m.heading),h=Math.sin(m.heading);
 const nose=_nose.copy(c.along).multiplyScalar(f).addScaledVector(c.across,h).normalize();
 const vt=_v.copy(c.along).multiplyScalar(m.velocityAlong).addScaledVector(c.across,m.velocityAcross);
 if(kind==='hop'){air.vx=vt.x;air.vy=A.hop;air.vzRel=A.hopShoreward;}
 else{
  air.vy=(vt.y+(kind==='top'?A.popTop:A.pop))*k.stats.air*A.statScale;
  const hx=m.velocityAlong-(1-A.currentShare)*peelRate;
  air.vx=peelRate+(hx<0?-1:1)*Math.hypot(hx,vt.z)*A.keep;
  air.vzRel=kind==='top'?A.topShoreward:0;
 }
 air.vy=Math.max(air.vy,1);
 air.kind=kind;air.lipU=k.lipU;air.spring=kind!=='hop';air.spinRate=0;
 air.takeoff[0]=nose.x;air.takeoff[1]=nose.y;air.takeoff[2]=nose.z;
 const p=_w.copy(c.position).addScaledVector(c.normal,A.clearance);
 air.zRel=p.z-zAt(col,air.lipU);
 const carry=wavePointVelocity(m.x,m.u,time,s);
 // Board frame along the flight path; the nose's spin angle about its up starts where the nose already points.
 flightFrame(air,air.vx,air.vy,air.vzRel);
 _n.fromArray(air.up);_s.crossVectors(_n,_d);
 air.sigma=air.sigma0=Math.atan2(nose.dot(_s),nose.dot(_d));
 _s.crossVectors(nose,c.normal).normalize();
 _m.makeBasis(nose,c.normal,_s);_q.setFromRotationMatrix(_m);
 a.launchOrientation=_q.toArray() as [number,number,number,number];a.orientation=[...a.launchOrientation];
 a.position=[p.x,p.y,p.z];a.velocity=[air.vx,air.vy,carry.z+air.vzRel];
 a.phase='launch';a.time=0;a.flightTime=0;a.progress=0;a.height=0;a.impact=0;a.landingAssist=0;a.armed=false;a.charge=0;a.releaseBuffer=0;a.releaseCharge=0;a.wasHeld=false;
 a.spin=0;a.yawRate=0;a.scoringSpin=0;a.landingAngle=0;a.reverseLanding=false;a.tailFirst=false;a.catchOrientation=undefined;a.trickPivotOffset=undefined;
 a.yaw=a.launchYaw=Math.atan2(-nose.z,nose.x);a.launchVy=air.vy;a.lipU=air.lipU;a.lipOffsetZ=air.zRel;a.remainingTime=2*air.vy/A.gravity;
 a.superAir=null;a.transfer=undefined;a.returnArc=undefined;a.transferDrift=undefined;a.wedge=undefined;a.lipCrossing=undefined;a.pierceLip=false;a.pierceTime=-1;a.pierceContact=false;a.carry.active=false;
 a.grab=createAerialGrab();a.moves=[];a.failure='';a.lastResult=kind==='hop'?'Hop':kind==='top'?'Air off the top':'Lip air';
 a.trick={...createAirTrick(a.trick.wasHeld,a.trick.catchMode),queuedTrick:a.trick.queuedTrick,inputGrace:a.trick.inputGrace};
 resetAirWindup(a.windup);
 m.grab=0;m.power=0;m.gripUsage=0;m.slipTime=0;k.mode='surf';k.yawRate=0;k.turned=0;k.backslide=0;k.onLip=false;k.flying=true;
 m.barrel.stall=0;m.barrel.drive=0;
}

/** The board's frame in flight: _d along the path (relative to the wave), its up perpendicular to it in the
 * vertical plane (kept from the last frame when the path is vertical). */
function flightFrame(air:KspsAirState,vx:number,vy:number,vz:number){
 _d.set(vx,vy,vz);
 if(_d.lengthSq()<1e-8)_d.set(1,0,0);
 _d.normalize();
 _n.set(-_d.y*_d.x,1-_d.y*_d.y,-_d.y*_d.z);
 if(_n.lengthSq()<1e-6)_n.fromArray(air.up);
 _n.addScaledVector(_d,-_n.dot(_d)).normalize();
 air.up[0]=_n.x;air.up[1]=_n.y;air.up[2]=_n.z;
}

/** §6/§7 Ballistic flight in the wave's frame (no drag, no current), the analog spin and STAB's tricks and grabs,
 * then touchdown judged against the mirrored takeoff heading. */
function stepFlight(m:DynamicRide,k:KspsRideState,dt:number,time:number,s:WaveSettings,spinIn:number,aerial:AerialControl|undefined){
 const A=KSPS_B.air,a=m.aerial,air=k.air,g=A.gravity,t1=time+dt;
 _old.fromArray(a.position);
 const y=_old.y+air.vy*dt-.5*g*dt*dt;air.vy-=g*dt;
 const x=_old.x+air.vx*dt,zRelBefore=air.zRel;
 air.zRel+=air.vzRel*dt;
 const col=travellingWaveColumn(x,t1,s),zLip=zAt(col,air.lipU);
 // CorrectLipError pulls toward a point .5 u shoreward of the lip point: the lip's edge, which is the thrown tip
 // (u 3/7) once it reaches out past the vertical wall, so small airs come down in front of it, not onto it.
 if(air.spring&&a.phase!=='wipeout')air.zRel+=(Math.max(0,zAt(col,3/7)-zLip)+A.springOffset-air.zRel)*(1-Math.exp(-A.springRate*dt));
 const z=zLip+air.zRel;
 _next.set(x,y,z);
 a.position[0]=x;a.position[1]=y;a.position[2]=z;
 a.velocity[0]=air.vx;a.velocity[1]=air.vy;a.velocity[2]=(z-_old.z)/dt;
 a.flightTime+=dt;a.time+=dt;m.age+=dt;m.x=x;
 const vzRel=(air.zRel-zRelBefore)/dt;
 m.speed=Math.hypot(air.vx,air.vy,vzRel);m.distance+=Math.hypot(air.vx,vzRel)*dt;
 m.grab=0;m.power=0;m.gripUsage=0;m.lateralAcceleration=0;m.yawRate=air.spinRate;
 if(a.phase==='wipeout'){stepAerialGrab(a.grab,null,false,dt);a.landingAssist=0;if(a.time>=A.wipeoutFall)wipeout(m,a.failure);return;}
 // Spin (move 18): only while the stick is held.
 const rotate=k.stats.rotate;
 if(Math.abs(spinIn)>KSPS_B.stickDead)air.spinRate=clamp(air.spinRate+A.spinAccel*spinIn*rotate*dt,-A.spinCap*rotate,A.spinCap*rotate);
 else air.spinRate=0;
 air.sigma+=air.spinRate*dt;a.scoringSpin+=air.spinRate*dt;
 // The face below: the front face's root at this cross-shore position.
 const uRoot=faceRoot(col,z,air.lipU),surfaceY=uRoot>=0?yAt(col,uRoot):-Infinity;
 a.height=Math.max(0,y-(Number.isFinite(surfaceY)?surfaceY:0));
 a.remainingTime=(air.vy+Math.sqrt(air.vy*air.vy+2*g*a.height))/g;
 // STAB's air tricks and grabs ride along; KSPS's rule: still mid-trick at touchdown is a wipeout.
 const trickInput=aerial?.trick,before=a.trick.completed?.length??0;
 if(a.trick.catchMode==='manual'&&trickInput?.held&&!a.trick.wasHeld&&a.grab.weight>.05){a.trick.wasHeld=true;a.trick.message='Release the grab before starting another special';}
 else stepAirTrick(a.trick,trickInput,dt,a.flightTime,a.height,a.mermaidGrace,a.remainingTime,a.trick.catchMode==='manual'||a.grab.weight<=.05);
 const caught=a.trick.completed??[];
 for(let i=before;i<caught.length;i++){
  a.moves.push({kind:'special',...caught[i]});
  const exitYaw=a.trick.retryReset?0:airTrickExitYaw(caught[i].id,caught[i].turns);air.sigma+=exitYaw;
  if(Math.abs(Math.sin(exitYaw/2))>.5)a.reverseLanding=!a.reverseLanding;
 }
 const allowGrab=a.trick.catchMode==='auto'?!a.trick.queuedTrick&&(a.trick.phase==='idle'||a.trick.phase==='caught'):!a.trick.id;
 stepAerialGrab(a.grab,allowGrab?aerial?.grab??null:null,allowGrab&&a.flightTime>.22&&(air.vy>=0||a.height>2.2),dt);
 if(a.grab.id&&a.grab.heldTime>=.1){let seen=false;for(const move of a.moves)if(move.kind==='grab'&&move.id===a.grab.id){seen=true;break;}if(!seen)a.moves.push({kind:'grab',id:a.grab.id});}
 // Orientation: the board lies along its path, its nose spun about its up by sigma.
 flightFrame(air,air.vx,air.vy,vzRel);
 _s.crossVectors(_n,_d);
 _nose.copy(_d).multiplyScalar(Math.cos(air.sigma)).addScaledVector(_s,Math.sin(air.sigma));
 _w.crossVectors(_nose,_n).normalize();
 _m.makeBasis(_nose,_n,_w);_q.setFromRotationMatrix(_m);
 if(a.flightTime<A.blend)_q.copy(_q2.fromArray(a.launchOrientation).slerp(_q,smoothstep(0,A.blend,a.flightTime)));
 if(a.trick.id){
  _q3.copy(_q);_q.multiply(airTrickRotation(a.trick,_q2));airTrickPivotOffset(_q3,_q,_pivot);
  if(a.trickPivotOffset){a.trickPivotOffset[0]=_pivot.x;a.trickPivotOffset[1]=_pivot.y;a.trickPivotOffset[2]=_pivot.z;}else a.trickPivotOffset=[_pivot.x,_pivot.y,_pivot.z];
 }else a.trickPivotOffset=undefined;
 _q.toArray(a.orientation);
 a.yaw=Math.atan2(-_nose.z,_nose.x);a.spin=air.sigma-air.sigma0;a.yawRate=air.spinRate;
 a.progress=Math.max(a.progress,clamp(a.flightTime/Math.max(.2,a.flightTime+a.remainingTime),0,1));
 if(a.phase==='launch'&&a.flightTime>=A.blend){a.phase='flight';a.time=0;}
 // The falling lip.
 if(air.vy<0){
  const hit=sweptBarrelLipContact(_old,_next,time,dt,s);
  if(hit){a.phase='wipeout';a.time=0;a.failure='Landed on the barrel lip.';a.lastResult='Lip collision';a.position=hit.position.toArray() as Vec3;wipeout(m,a.failure);return;}
 }
 if(uRoot>=0&&air.vy<0&&a.flightTime>A.minFlight&&y<=surfaceY){land(m,k,uRoot,x,t1,s);return;}
 if(y<A.seaY||a.flightTime>A.maxTime){a.phase='wipeout';a.time=0;a.failure=uRoot<0?'Went over the back of the wave.':'Missed the landing.';a.lastResult='Aerial wipeout';}
}

/** §7 Touchdown: splash (vertical speed x.25), glue to the face keeping speed, and judge the landing. */
function land(m:DynamicRide,k:KspsRideState,u:number,x:number,time:number,s:WaveSettings){
 const L=KSPS_B.landing,a=m.aerial,air=k.air;
 const c=faceContact(x,u,time,s),water=wavePointVelocity(x,u,time,s);
 const rel=_v.set(a.velocity[0]-water.x,(a.velocity[1]-water.y)*L.splash,a.velocity[2]-water.z);
 const speed=rel.length();
 a.impact=Math.abs(rel.dot(c.normal));
 rel.addScaledVector(c.normal,-rel.dot(c.normal));
 if(rel.lengthSq()>1e-9)rel.setLength(speed);
 const nose:Vec3=[_nose.x,_nose.y,_nose.z];
 const judged=!airTrickReady(a.trick)?{band:'mid-trick' as KspsLanding,angle:Math.PI/2,lands:false}
  :u>=air.lipU-L.lipU?{band:'lip' as KspsLanding,angle:0,lands:true}
  :kspsLandingBand(nose,air.takeoff,air.up[1]);
 k.lastLanding=judged.band;a.landingAngle=judged.angle;
 if(!judged.lands){
  a.phase='wipeout';a.time=0;a.lastResult='Aerial wipeout';
  a.failure=judged.band==='mid-trick'?`${a.trick.message||'Trick not caught'}: still mid-trick at touchdown.`:'Sideways landing: line the board up with the way you took off.';
  return;
 }
 // Fakie and reverse landings revert: the board swings round to its travel on the way down.
 const reverted=judged.band==='fakie'||judged.band==='clean-fakie'||judged.band==='reverse';
 a.reverseLanding=reverted;
 m.x=x;m.u=Math.min(u,air.lipU);m.velocityAlong=rel.dot(c.along);m.velocityAcross=rel.dot(c.across);
 m.speed=Math.hypot(m.velocityAlong,m.velocityAcross);m.course=Math.atan2(m.velocityAcross,m.velocityAlong);
 const noseHeading=Math.atan2(_nose.dot(c.across),_nose.dot(c.along));
 m.heading=reverted?wrap(noseHeading+Math.PI):noseHeading;
 m.lean=0;m.bank=0;m.rollRate=0;m.yawRate=0;m.pressure=0;m.slipTime=0;m.stallTime=0;m.recovery='face';m.compression=.5;m.path=[];
 a.phase='landing';a.time=0;a.progress=1;a.landings++;a.landingAssist=0;a.trickPivotOffset=undefined;
 a.position=[c.position.x+c.normal.x*.04,c.position.y+c.normal.y*.04,c.position.z+c.normal.z*.04];
 a.lastResult=`Landed · ${judged.band==='clean-fakie'?'clean fakie':judged.band}${a.moves.length?' · '+a.moves.length+' move'+(a.moves.length>1?'s':''):''}`;
 k.yawRate=0;k.turned=0;k.backslide=0;k.crossArmed=false;k.mode='surf';k.flying=false;
}
