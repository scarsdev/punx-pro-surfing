import {faceContact,FACE_MAX} from './surf-contact';
import {stepFaceTrick,type FaceTrickId} from './surf-face-trick';
import {stepArcMove,type ArcMoveId} from './surf-arc-moves';
import {sampleTravellingWave,type WaveSettings} from './wave';
import {BOARD} from './surf-board';
import {resetLipCarve} from './surf-lip-carve';
import type {DynamicRide} from './surf-dynamics';
import {REO,reoLipU,reoVerticality,stepBacksideReo} from './surf-backside-reo';
import {carryReentryHold,startSnapRelease,stepSnapRelease} from './surf-frontside-snap';
import {startCutback,stepCutback} from './surf-cutback';
import {startFloater,stepFloater} from './surf-floater';
import {startCloseoutTurn,stepCloseoutTurn} from './surf-closeout-turn';
import {RIDE_PACE} from './ride-pace';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
// Raise the tail centreline another six inches about the midpoint lip pivot.
export const TAIL_FLAIR_SLIDE_PITCH=-Math.asin(Math.sin(.38)+.1524/(BOARD.length/2));
export type TailFlairPhase='idle'|'pivot'|'slide'|'reentry'|'landed'|'failed';
export interface TailFlairControl {held:boolean;eligible:boolean;
 /** R1 held with Circle (G with E): under the tight pace Circle alone is the cutback, so the lip slide is this chord. */
 chord?:boolean}
export interface TailFlairState {
 phase:TailFlairPhase;time:number;slideTime:number;balance:number;balanceVelocity:number;
 difficulty:number;dangerTime:number;controlSum:number;entryHeading:number;entryU:number;
 entrySpeed:number;exitHeading:number;returnWeight:number;returnPitch:number;returnExposure:number;releaseBalance:number;weight:number;pitch:number;
 exposure:number;id:number;releaseRequired:boolean;
 /** 'blast': an over-committed Square carve breaking free at the lip. It keeps
  * rotating in the carve's direction (yawDir) with no balance game.
  * 'reo': the backside re-entry (surf-backside-reo.ts): pivot is the hit,
  * slide the hang in the lip, reentry the drop.
  * 'release': the frontside snap to tail release (surf-frontside-snap.ts):
  * pivot is the snap, slide the released tail, reentry the fins biting.
  * 'cutback': a cutback, frontside or backside (surf-cutback.ts): pivot is
  * the arc round to pointing back at the curl, slide the drive back toward it.
  * 'floater': up onto a section's roof, along it, down with its lip (surf-floater.ts): pivot is the climb on,
  * slide the ride along the roof, reentry the way down with the lip and the absorb.
  * 'closeout': the closeout turn off a section's lip as it pitches (surf-closeout-turn.ts): pivot is the hit, slide
  * the projection off the lip toward the beach, reentry the landing. */
 mode?:'flair'|'blast'|'snap'|'carve360'|'reo'|'release'|'cutback'|'floater'|'face'|'arc'|'closeout';
 /** 'arc': a □ + △ turn move (surf-arc-moves.ts): which one, the leg under way, when it began (s into the move), and
  * the heading, speed and bank it began from. */
 arcMove?:ArcMoveId;arcLeg?:number;arcLegAt?:number;arcFrom?:number;arcFromSpeed?:number;arcFromBank?:number;
 /** 'face': a face trick held while trimming (surf-face-trick.ts): which one. */
 faceTrick?:FaceTrickId;yawDir?:number;heading?:number;travel?:number;
 /** Reo: radians pushed past 180 deg into the tailslide; 0-1 how vertical the
  * hit was; the hit's whole swing (rad, entry to straight down the face). */
 extra?:number;quality?:number;sweep?:number;
 /** Reo: the climb's sideways speed (m/s along the lip) carried into the hit;
  * the spin (rad/s) carried into the hang; the hung pose's weight at release. */
 carry?:number;spin?:number;hangPose?:number;
 /** Snap to tail release: the hardest push into the top turn held through the
  * snap (0-1); the crest height it is thrown at (u); the climb's speed into it (m/s). */
 pushMax?:number;peakU?:number;startSpeed?:number;
 /** Snap to tail release: the face heights (u) it falls to, hung, dropping and
  * riding out. Cutback: where the arc comes round, where the drive sinks to (the third unused). */
 pathU?:[number,number,number];
 /** Frontside re-entry: the height (u) held on the crest while the tail swings up through the lip (reentryHoldU), and
  * held on past perfect, the height it can push on up to (more of the tail out the top). */
 holdU?:number;holdOverU?:number;
 /** Frontside re-entry: the height (u) a tap leaves it at, its tail just under the top of the wave. */
 holdTapU?:number;
 /** Floater: how far out (m) toward the beach from the crest line the board is on the way down, its height (m)
  * and how fast it is dropping (m/s); where it landed against the ride's own place (m, wave space), eased out
  * over the absorb. */
 out?:number;fallY?:number;fallV?:number;landing?:[number,number,number];
 /** Floater: how long it had ridden the top (s) as the stretch it is on came to the open face (unbroken). */
 openAt?:number;
 /** Floater, closeout turn: where it is coming down to (m: the floater's touchdown, the closeout turn's water). */
 fallTo?:number;
 /** Closeout turn: how fast (m/s) it goes out toward the beach off the apex (closeoutProjection). */
 projection?:number;
 /** Cutback: how far (m) the curl is ahead, which the drive back toward it
  * cannot run past (into the barrel); ridden backside (toes on the rail)
  * rather than frontside. */
 driveLeft?:number;backside?:boolean;
 /** Cutback: the arc's planned length (s) and carve speed (m/s), sized so its low point lands where planned. */
 arcTime?:number;arcSpeed?:number;
 /** Cutback: how drawn out (over 1) or tightened its whole turn is for the wave's size (surf-arc-scale.ts), set at
  * the start: the arc, its swing back down the face, the drive and the hold gauge's windows all take this times
  * as long. */
 arcScale?:number;
 /** Frontside lip hit: the tail let loose (the snap to tail release, Triangle)
  * rather than straight back down the face (the frontside re-entry). */
 release?:boolean;
 /** Backside re-entry (Square), frontside re-entry (Square) and cutback (Circle): seconds the move's button
  * stayed held from the start, until it was first let go (letGo). Held longer,
  * the move goes further round (the frontside re-entry: its tail further out the top). */
 held?:number;letGo?:boolean;
 /** The frontside snap: when its swing stopped (s into the pivot, from the let go) and the heading it stopped at. */
 stopAt?:number;pivotHeading?:number;
 /** Cutback: a speed carve (Circle double-tapped), its arc cut short as it comes
  * round pointing at the beach; and the swing back down the face it hands back
  * on: when it began (slide s), the heading it began from, and its turn rate (rad/s), from the one it began on. */
 speedCarve?:boolean;swingAt?:number;exitFrom?:number;exitRate?:number;
 /** Cutback: how the Circle hold was timed (surf-cutback.ts CUTBACK_HOLD; none for a double-tapped speed
  * carve), and when (slide s) a hold past the power end spun the tail out. */
 timing?:'sloppy'|'good'|'perfect'|'spun'|'lame';spinAt?:number;
 /** Closeout turn: how far the section's lip at the rider's column had pitched at the hit (m past its breaking front). */
 lipAt?:number;
 /** Closeout turn: pressed below the lip or not yet climbing at it, the carve up to it before the hit (s left, s in all). */
 climb?:number;climbFor?:number;
 /** Closeout turn: the board's bank brought into the hit (out of the bottom turn), eased off through it. */
 entryBank?:number;
 /** Cutback: seconds Circle stayed held on after the tail spun out (held through the whole slide-out, he loses it). */
 overHeld?:number;
}
export const tailFlairActive=(f:TailFlairState)=>f.phase==='pivot'||f.phase==='slide'||f.phase==='reentry';
/** Lip moves ridden through on a set line, with no balance game: the fin blast,
 * the snap, the carving 360, the backside reo and the frontside snap to tail release. */
/** A face trick (surf-face-trick.ts): an active move with no balance game, no fins-out board frame and no lip spray. */
export const isFaceTrickMove=(mode:TailFlairState['mode'])=>mode==='face';
export const isLipBlast=(mode:TailFlairState['mode'])=>mode==='blast'||mode==='snap'||mode==='carve360'||mode==='reo'||mode==='release'||mode==='cutback'||mode==='floater'||mode==='arc'||mode==='closeout';
/** The moves with their own board frame, key-pose clip and spray (the reo,
 * the frontside snap to tail release and the cutbacks). */
export const isShapedLipMove=(mode:TailFlairState['mode'])=>mode==='reo'||mode==='release'||mode==='cutback';
export function createTailFlair():TailFlairState{return {phase:'idle',time:0,slideTime:0,balance:0,balanceVelocity:0,difficulty:0,dangerTime:0,controlSum:0,entryHeading:0,entryU:0,entrySpeed:0,exitHeading:0,returnWeight:0,returnPitch:0,returnExposure:0,releaseBalance:0,weight:0,pitch:0,exposure:0,id:0,releaseRequired:false};}
export function stepFlairBalance(f:TailFlairState,steer:number,dt:number){
 if(!(dt>0)||!Number.isFinite(dt))return;
 f.slideTime+=dt;f.difficulty=1+Math.min(5,f.slideTime*1.3);
 const disturbance=(Math.sin(f.slideTime*2.4+.7)+.35*Math.sin(f.slideTime*5.7+1.2))*.22*f.difficulty;
 f.balanceVelocity+=(disturbance+f.balance*(.55+f.slideTime*.55)+clamp(steer,-1,1)*3.6-f.balanceVelocity*1.7)*dt;
 f.balance+=f.balanceVelocity*dt;f.controlSum+=(1-clamp(Math.abs(f.balance),0,1))*dt;
 f.dangerTime=Math.abs(f.balance)>1?f.dangerTime+dt:Math.max(0,f.dangerTime-dt*2);
}
/** Arcade lip-slide carrier. It owns motion only during pivot/slide/reentry;
 * ordinary approach, Square turns and actual aerials retain their own solver. */
export function stepTailFlair(m:DynamicRide,rail:number,dt:number,time:number,s:WaveSettings,control?:TailFlairControl){
 const f=m.tailFlair;
 if(!(dt>0)||!Number.isFinite(dt))return false;
 if(!control?.held)f.releaseRequired=false;
 if(!tailFlairActive(f)){
  if(f.phase==='failed'||m.aerial.phase!=='grounded'||m.aerial.groundGrabBlocked||m.takeoff&&m.takeoff.phase!=='riding')return false;
  // Under the tight pace Circle is the cutback (surf-cutback.ts), held for its timing gauge, and this lip slide is
  // R1 + Circle (the player, Oct 13: keep Circle simple on the face, and the lip move a formal move of its own; its
  // wobble on a Circle press too high for a cutback read as a fit). The classic pace keeps Circle.
  if(RIDE_PACE.snap&&!control?.chord)return false;
  if(!control?.held||!control.eligible||f.releaseRequired||m.u<.258||m.speed<7||m.velocityAcross<1.2||rail>-.18)return false;
  Object.assign(f,createTailFlair(),{phase:'pivot',id:f.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,exitHeading:-.8,releaseRequired:true});
  resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 }
 if(m.aerial.phase!=='grounded'){
  f.phase='failed';f.weight=0;resetLipCarve(m.lipCarve);return false;
 }
 f.time+=dt;
 if(f.mode==='reo')return stepBacksideReo(m,f,rail,dt,time,s);
 if(f.mode==='release')return stepSnapRelease(m,f,rail,dt,time,s);
 if(f.mode==='cutback')return stepCutback(m,f,rail,dt,time,s);
 if(f.mode==='floater')return stepFloater(m,f,rail,dt,time,s);
 if(f.mode==='closeout')return stepCloseoutTurn(m,f,rail,dt,time,s);
 if(f.mode==='face')return stepFaceTrick(m,f,m.faceTrickRequest??null);
 if(f.mode==='arc')return stepArcMove(m,f,rail,dt,time,s);
 if(isLipBlast(f.mode))return stepTailBlast(m,f,rail,dt,time,s);
 const held=control?.held&&control.eligible;
 const beginReturn=()=>{f.phase='reentry';f.time=0;f.entryHeading=m.heading;f.entryU=m.u;f.returnWeight=f.weight;f.returnPitch=f.pitch;f.returnExposure=f.exposure;f.releaseBalance=f.balance;};
 if(f.phase==='pivot'){
  const progress=smooth(f.time/.32);
  m.u=f.entryU+(FACE_MAX-f.entryU)*progress;
  // Nose redirects down-face; the tail releases from the rail and comes over.
  m.heading=angle(f.entryHeading+angle(-Math.PI/2-f.entryHeading)*progress);
  f.weight=progress;f.pitch=Math.sin(progress*Math.PI)*.72+TAIL_FLAIR_SLIDE_PITCH*progress;
  f.exposure=.12*Math.sin(progress*Math.PI);
  if(!held&&f.time>.1)beginReturn();
  else if(f.time>=.32){f.phase='slide';f.time=0;f.balance=.035;f.pitch=TAIL_FLAIR_SLIDE_PITCH;f.exposure=0;}
 }else if(f.phase==='slide'){
  stepFlairBalance(f,rail,dt);
  m.u=FACE_MAX;m.heading=-Math.PI/2+clamp(f.balance,-1.1,1.1)*.24;
  f.weight=1;f.pitch=TAIL_FLAIR_SLIDE_PITCH;f.exposure=0;
  if(f.dangerTime>.12){f.phase='failed';m.reason='Tail flair lost balance — keep the pointer centred or release Circle sooner.';}
  else if(!held)beginReturn();
 }else if(f.phase==='reentry'){
  const progress=smooth(f.time/.58);
  m.heading=angle(f.entryHeading+angle(f.exitHeading-f.entryHeading)*progress);
  m.u=f.entryU+(.224-f.entryU)*progress;
  f.weight=f.returnWeight*(1-progress);f.pitch=f.returnPitch*(1-progress);f.exposure=f.returnExposure*(1-progress);
  if(f.time>=.58){f.phase='landed';f.weight=0;f.pitch=0;f.exposure=0;resetLipCarve(m.lipCarve);}
 }
 const c=faceContact(m.x,m.u,time,s);
 const height=Math.max(.4,Math.abs(c.position.y-sampleTravellingWave(m.x,0,time,s)[1]));
 const maxExposure=Math.min(.75,.15*height/(BOARD.length*Math.max(.2,c.across.y)));
 if(tailFlairActive(f))Object.assign(m.lipCarve,{active:true,contact:'partial',overrun:false,exposure:Math.min(maxExposure,f.exposure),support:.55,ghostHeight:Math.min(.15,f.exposure*BOARD.length*Math.max(.2,c.across.y)/height)});
 // Travel remains along the crest while the board points across that motion.
 // On reentry the velocity smoothly realigns with the nose, recovering rail bite.
 const travelAngle=f.phase==='reentry'?f.exitHeading*smooth(f.time/.58):f.phase==='landed'?f.exitHeading:0;
 const speedTarget=Math.max(6.5,f.entrySpeed*(f.phase==='pivot'?.84:f.phase==='slide'?.68:.78));
 m.speed+=(speedTarget-m.speed)*(1-Math.exp(-dt/.22));
 m.velocityAlong=m.speed*Math.cos(travelAngle);m.velocityAcross=m.speed*Math.sin(travelAngle);
 m.course=travelAngle;m.x+=c.along.x*m.velocityAlong*dt;
 m.bank=-.18+clamp(f.balance,-1,1)*.22;m.lean=-.5+clamp(f.balance,-1,1)*.22;
 m.compression=.86;m.rearLoad=.82;m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=0;m.gripUsage=.65;m.slipTime=0;m.recovery=m.u>.255?'lip':'face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:f.phase==='pivot'?1:.65});if(m.path.length>128)m.path.shift();}
 return true;
}

/** Seconds of the tail blast's pivot, slide and re-entry, and the heading it
 * leaves on (down the face, angled the way the carve was turning). */
// A fin blast: the tail throws off the lip, then the rider rocks straight back
// down the face (a short back end, not a lingering slide).
export const TAIL_BLAST={pivot:.2,slide:.1,reentry:.3,exitAngle:.6};
/** A vertical snap (J-Bay style): whips ~160 deg in ~0.4 s and re-enters down
 * the face angled back toward the pocket. Timed to be seen (~1 s, plus the
 * game's slow-motion accent), not blinked past. */
export const SNAP={pivot:.24,slide:.1,reentry:.3,exitAngle:.45};
/** Carving 360 (Kelly Slater): a blast or snap entered past vertical, the board
 * already pointing back toward the barrel. Instead of grinding back through the
 * pitching lip, the lip carries him round the rest of the circle while he
 * keeps travelling with the wave, then he comes down with the foam and rides
 * on down the line. Timed from the reference clip (~1.1 s in the lip). */
export const CARVE_360={pivot:.35,slide:.3,reentry:.4,exitAngle:.3,carry:.78,
 /** Highest point on the face: always under the lip (crest line 2/7 = .286). */peakU:.24,
 /** The drop: where he lands on the face, and the lip's push down (x entry speed). */dropU:.19,push:.4};
/** Heading past vertical (rad) at which a lip hit becomes a carving 360. */
export const CARVE_360_PAST=.15;
/** The blast rides just below the crest: at the crest line itself (2/7) the
 * face is near vertical and the rider rendered lying flat. */
export const TAIL_BLAST_U=.27;
/** 0-1 through a whole tail blast / snap (pivot, slide and re-entry as one move). */
export function tailBlastProgress(f:TailFlairState){
 const B=f.mode==='carve360'?CARVE_360:f.mode==='snap'?SNAP:TAIL_BLAST,T=B.pivot+B.slide+B.reentry;
 const t=f.phase==='pivot'?f.time:f.phase==='slide'?B.pivot+f.time:f.phase==='reentry'?B.pivot+B.slide+f.time:f.phase==='landed'?T:0;
 return clamp(t/T,0,1);
}
/** An over-committed Square carve at the lip: instead of stopping dead, the
 * tail breaks free and blasts out over the lip, the board keeps rotating round
 * in the carve's direction, then the rider re-enters down the face. */
export function startTailBlast(m:DynamicRide,requested:'blast'|'snap'='blast'){
 const f=m.tailFlair;
 if(tailFlairActive(f)||f.phase==='failed'||m.aerial.phase!=='grounded')return false;
 // The wave peels toward +x, the barrel behind: a board already pointing back
 // (cos < 0) past vertical cannot blast back through the lip.
 // Backside riders rarely carve a 360 off the lip: past vertical they blast it instead.
 const past=Math.cos(m.heading)<-Math.sin(CARVE_360_PAST),backBlast=past&&!!m.backside;
 const mode=past&&!m.backside?'carve360':requested;
 // A backside blast from past vertical swings the board back toward the open face
 // (forward, away from the barrel) rather than continuing round into the lip.
 const yawDir=backBlast?(Math.sin(m.heading)>=0?-1:1):mode==='carve360'?Math.sign(Math.sin(m.heading)>=0?1:-1)*(Math.cos(m.heading)<0?1:-1)||1:Math.sign(m.yawRate||-m.pressure||1);
 // A snap re-enters down and back toward the pocket; a blast continues its arc.
 const exitHeading=mode==='carve360'?-CARVE_360.exitAngle:mode==='snap'?angle(-Math.PI/2-(Math.cos(m.course)>=0?1:-1)*SNAP.exitAngle):angle(-Math.PI/2-yawDir*TAIL_BLAST.exitAngle);
 // Carry the board's exposure over the lip into the blast and ease it out.
 Object.assign(f,createTailFlair(),{phase:'pivot',mode,yawDir,id:f.id+1,entryHeading:m.heading,entryU:Math.min(m.u,.28),entrySpeed:m.speed,exitHeading,heading:m.heading,
 travel:mode==='carve360'||backBlast?0:Math.cos(m.course)>=0?0:Math.PI,releaseRequired:false,exposure:m.lipCarve.exposure,returnExposure:m.lipCarve.exposure});
 m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}
/** Backside re-entry: arriving at the lip near vertical and steering into the
 * top turn, the board pivots round the top-turn way (surf-backside-reo.ts). */
export function startBacksideReo(m:DynamicRide){
 const f=m.tailFlair;
 if(tailFlairActive(f)||f.phase==='failed'||m.aerial.phase!=='grounded')return false;
 // The whole swing, the top-turn way round, from the entry heading to straight down the face.
 let sweep=angle(m.heading+Math.PI/2-REO.hitShort);if(sweep<=0)sweep+=Math.PI*2;
 // (The tailslide's Triangle hold starts afresh: no hold, let-go or grade carried over from the last move.)
 Object.assign(f,createTailFlair(),{phase:'pivot',mode:'reo',yawDir:-1,id:f.id+1,entryHeading:m.heading,entryU:Math.min(m.u,REO.peakU),entrySpeed:m.speed,
  exitHeading:-Math.PI/2+REO.exitLine,heading:m.heading,travel:m.course,releaseRequired:false,extra:0,quality:reoVerticality(m.course),sweep,carry:Math.max(0,m.velocityAlong),
  held:0,letGo:false,timing:undefined,stopAt:undefined,overHeld:0});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}
/** A backside roundhouse (DynamicRide.roundhouse): carved round until the nose points back at the curl within
 * acos(`round`) (~37 deg) of straight back along the line; it lasts until the rider heads down the line again (cos of
 * the heading over `clear`). */
export const ROUNDHOUSE={round:.8,clear:.2} as const;
/** The rebound out of a roundhouse cutback: a backside rider carved round and
 * climbing back into the lip pointing at the curl (past vertical, as far as
 * the carving 360's) faces the wave. Their hit off it is frontside, heels and
 * chest to the lip, turning the other way round from a backside hit, never a
 * backside re-entry or fin blast (the player, Oct 2026: the figure 8).
 * Only out of a roundhouse: a backside rider climbing into the lip past 12 o'clock is still on their backside, and
 * their snap or re-entry stays a (very high risk) backside one (user, Oct 2026: "it shouldnt be converted into a
 * frontside turn if the surfer is on their backside ever"). */
export const backsideRebound=(m:Pick<DynamicRide,'backside'|'heading'|'roundhouse'>)=>!!m.backside&&!!m.roundhouse&&Math.cos(m.heading)<-Math.sin(CARVE_360_PAST);
/** Frontside at the lip, arriving near vertical: with Triangle the snap to
 * tail release, else (steering into the top turn) the frontside re-entry
 * (surf-frontside-snap.ts). A backside rider's rebound (backsideRebound) gets
 * the same frontside move, reflected along the line. */
export function startFrontsideSnapRelease(m:DynamicRide,release=true){
 if(tailFlairActive(m.tailFlair)||m.tailFlair.phase==='failed'||m.aerial.phase!=='grounded')return false;
 const rebound=backsideRebound(m);
 // (The re-entry runs backside too, mirrored by the stance: remember which, for its name.)
 if(!startSnapRelease(m,createTailFlair(),release,rebound))return false;
 m.tailFlair.backside=!!m.backside&&!rebound;
 // The frontside re-entry's hold counts from the press, pressed on the way up (its gauge was already showing).
 if(!release&&!m.tailFlair.backside)carryReentryHold(m.tailFlair,m.square?m.squareHeld??0:m.squareLastHold??0,!!m.square);
 return true;
}
/** Cutback: out on the face going along the line, a carve round to pointing
 * back at the curl (surf-cutback.ts). */
/** The closeout turn: Square at a section's lip as it pitches (surf-closeout-turn.ts). */
export function startCloseoutTurnMove(m:DynamicRide,time:number,s:WaveSettings){
 if(tailFlairActive(m.tailFlair)||m.tailFlair.phase==='failed'||m.aerial.phase!=='grounded')return false;
 return startCloseoutTurn(m,createTailFlair(),time,s);
}
export function startFloaterMove(m:DynamicRide){
 if(tailFlairActive(m.tailFlair)||m.tailFlair.phase==='failed'||m.aerial.phase!=='grounded')return false;
 return startFloater(m,createTailFlair());
}
/** R1 + Circle is the tail flair chord only this close (u) under the lip, and above it. */
export const FLAIR_CHORD_BELOW_LIP=.015;
/** Does R1 held with Circle read as the tail flair's chord here? Only at the lip (the player, Oct 14): anywhere else
 * R1 is the hand drag and Circle still the cutback. Not airborne, and not in a cutback (one laid over from just under
 * the lip with a hand dragging keeps its hold). */
export function flairChordAt(m:DynamicRide,time:number,s:WaveSettings){
 const f=m.tailFlair,inCutback=f.mode==='cutback'&&f.phase!=='idle'&&f.phase!=='landed'&&f.phase!=='failed';
 return m.aerial.phase==='grounded'&&!inCutback&&m.u>=reoLipU(m.x,time,s,m.u)-FLAIR_CHORD_BELOW_LIP;
}
export function startCutbackMove(m:DynamicRide,time:number,s:WaveSettings){
 if(tailFlairActive(m.tailFlair)||m.tailFlair.phase==='failed'||m.aerial.phase!=='grounded')return false;
 return startCutback(m,createTailFlair(),time,s);
}
function stepTailBlast(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const B=f.mode==='carve360'?CARVE_360:f.mode==='snap'?SNAP:TAIL_BLAST,dir=f.yawDir??1,c360=f.mode==='carve360';
 // The whole rotation, always the carve's way round, from entry to the exit heading.
 let total=angle(f.exitHeading-f.entryHeading)*dir;if(total<0)total+=Math.PI*2;
 const at=(fraction:number)=>angle(f.entryHeading+dir*total*fraction);
 // One continuous move: a single eased progress over the whole blast drives the
 // rotation, the rise and drop on the face and the tail's weight, so it never
 // stops and restarts between the pivot, slide and re-entry (the old kinks).
 const g=tailBlastProgress(f),rise=smooth(clamp(g/.4,0,1)),fall=smooth(clamp((g-.45)/.55,0,1));
 m.heading=at(smooth(g));
 // A carving 360 stays in the lip, just under the crest (not out over it).
 const peakU=c360?CARVE_360.peakU:TAIL_BLAST_U;
 // Once round, he centers over the front foot and drops with gravity, the lip
 // pushing him back down the face (a quicker, deeper fall than a blast).
 const fall360=c360?Math.pow(fall,1.5):fall;
 m.u=c360?f.entryU+(peakU-f.entryU)*rise-(peakU-CARVE_360.dropU)*fall360:f.entryU+(peakU-f.entryU)*rise-(peakU-.224)*fall;
 f.weight=rise*(1-fall);f.pitch=c360?0:(TAIL_FLAIR_SLIDE_PITCH+.42*Math.sin(Math.PI*clamp(g/.5,0,1)))*f.weight; // a carve stays flat on its rail, no tail slide
 f.exposure=f.returnExposure*(1-smooth(f.phase==='pivot'?clamp(f.time/B.pivot,0,1):1)); // the lip overhang eases out over the pivot only
 if(f.phase==='slide'){f.slideTime+=dt;f.controlSum+=dt;}
 if(f.phase==='pivot'&&f.time>=B.pivot){f.phase='slide';f.time=0;}
 else if(f.phase==='slide'&&f.time>=B.slide){f.phase='reentry';f.time=0;}
 else if(f.phase==='reentry'&&f.time>=B.reentry){f.phase='landed';f.weight=0;f.pitch=0;f.exposure=0;m.heading=f.exitHeading;resetLipCarve(m.lipCarve);}
 f.heading=m.heading;
 const c=faceContact(m.x,m.u,time,s);
 // Only the pivot eases the lip overhang out; after that the tail rides the crest.
 if(f.phase==='pivot')Object.assign(m.lipCarve,{active:true,contact:'partial',overrun:false,exposure:f.exposure,support:.55,ghostHeight:Math.min(.15,m.lipCarve.ghostHeight)});
 else if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 // Travel runs along the crest while the tail slides, then realigns with the nose.
 // A carving 360 is carried by the lip: it keeps travelling with the wave (+x)
 // the whole way round, never back toward the barrel.
 const base=f.travel??0,travelAngle=c360?(f.phase==='landed'?f.exitHeading:angle(f.exitHeading*fall)):f.phase==='landed'?f.exitHeading:angle(base+angle(f.exitHeading-base)*fall);
 const speedTarget=Math.max(7,f.entrySpeed*(c360?CARVE_360.carry+CARVE_360.push*fall:f.mode==='snap'?.92-.06*f.weight:.9-.1*f.weight));
 m.speed+=(speedTarget-m.speed)*(1-Math.exp(-dt/.22));
 m.velocityAlong=m.speed*Math.cos(travelAngle);m.velocityAcross=m.speed*Math.sin(travelAngle);
 m.course=travelAngle;m.x+=c.along.x*m.velocityAlong*dt;
 // A carving 360 is toe-side the whole way round: the bottom-turn rail, which
 // the animation reads as bank*stance < 0 (stance is applied to the visual
 // bank there), so the physics bank is negative here.
 if(c360){m.bank=-.5;m.lean=-.7;}else{m.bank=-.3*dir;m.lean=-.55*dir;}m.compression=.9;m.rearLoad=.85;m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=0;m.gripUsage=.65;m.slipTime=0;m.recovery=m.u>.255?'lip':'face';
 m.age+=dt;m.distance+=m.speed*dt;
 // Full spray the whole way through: the blast is a fan thrown off the tail.
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:1-.3*fall});if(m.path.length>128)m.path.shift();}
 return true;
}
