import {faceContact} from './surf-contact';
import {HOLD_GAUGES,gaugeBar,gaugeProgress,perfectBand} from './surf-hold-gauge';
import {resetLipCarve} from './surf-lip-carve';
import {reoLipU} from './surf-backside-reo';
import {peelPosition,sampleTravellingWave,waveLifecycle,type WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
import type {TailFlairState} from './surf-tail-flair';
import {SQUARE_ARC_METER_MAX_DEG,SQUARE_ARC_PERFECT_WINDOW,SQUARE_ARC_TARGET_DEG,type SquareArcMeterState} from './surf-arc-meter';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
/** Cubic Hermite 0 -> 1 over p (0-1), leaving at slope s0 and arriving at s1. */
const hermite=(p:number,s0:number,s1:number)=>{p=clamp(p,0,1);const p2=p*p,p3=p2*p;return (p3-2*p2+p)*s0+(3*p2-2*p3)+(p3-p2)*s1;};

/** Frontside and backside cutbacks: Circle out on the face, ahead of the curl
 * going down the line. From the top of the face the rider lays over onto the
 * top-turn rail (the heels frontside, the toes backside) and carves a long arc
 * round through down the face to pointing back at the curl, finishing mid-face,
 * then drives back toward it, into the pocket in front of where the lip is
 * landing, and the ride is his again.
 *
 * The arc's timing is from the player's clips (Oct 2026, ~/Downloads/FS
 * cutback.mp4 and backside cutback.mp4: slow over the top while the rail
 * bites, then round hard, spray arcing up off the tail), and since Oct 12 the
 * one the player picked as the cutback to replicate, ~/Downloads/FS tube to
 * cutback.mp4: up off the bottom turn and along the top (3.33 s), drawn
 * slowly round over it (to ~-.8 rad by 3.93, ~1.3 rad/s, the rail biting and
 * a fan going up over the back), then whipped round (~5.5 rad/s) through
 * straight down (4.07) to pointing back at the curl mid-face (4.33). The player
 * (Oct 7) cut what followed: the drive down to the bottom and the rebound up
 * into the lip, an automatic second loop that left him in the flats or in the
 * foam. Handed back pointing at the curl he turns back down the line himself;
 * that turn bites hard and tight, like the bottom turn out of an air
 * (armCutbackRedirect, surf-dynamics.ts). The player (Oct 12) cut the automatic
 * drive back toward the curl too, which took him too far back into it: let
 * Circle go any time in the arc and the ride is his as it comes round, well off
 * the curl; hold it on past the arc and the drive slingshots him back toward
 * the curl for as long as he holds, into the barrel if he holds too long.
 *
 * Kinematic like the other shaped moves, but a true carve: the board goes
 * where it points at its own speed, down the face as it comes round, so the
 * line of travel is one big rounded arc from the top (the player, Oct 12: the
 * old arc slid along the top and hooked round in a tight hairpin, two
 * parallel lines in and out). Pressed on the way up a projection, it waits for
 * the climb to top out, so it lays over from the top as in the clip. Wave-local heading: 0 down the line,
 * +pi/2 straight up the face; it always turns the top-turn way (heading
 * decreasing). */
export const CUTBACK={
 /** A Circle press on the face at least this high (share of the face's height, crest 1); pressed right up at the
  * lip it starts from belowLip (u) under it, laid over from the top (the player, Oct 14: a press as he came to the
  * top was refused there, which is where the big arc starts from)... */minShare:.36,belowLip:.008,
 /** ...travelling along the line or climbing to the top (heading, rad; climbing steeper than maxHeading, or climbing
  * faster than maxClimb of his speed, a press waits for the climb to top out: a snap or reo is Triangle or Square)... */
 minHeading:-.5,maxHeading:1.05,maxClimb:.88,
 /** ...at least this fast (m/s), and out ahead of the curl at least this far
  * (m) plus the distance it peels in this long (s), never under minRoom: room to carve round in front of it and
  * turn back down the line before the curl reaches him (cutbackRoom). Measured, Oct 14, both stances, turning straight
  * back down the line: clear from 16 m ahead at 5 m/s of peel, 23 at 6.5, 29 at 8, 33 at 9.5, 39 at 11, a little more
  * laid over from right up at the lip; this asks ~1.5 m more. (The old room, 5 m + 2.7 s, let him in to be caught by
  * the lip from 8 m/s of peel.) */
 minSpeed:6.5,minGap:-2,minLead:4.1,minRoom:8,
 /** The arc (s), from the entry heading round to pointing back at the curl:
  * one smooth turn, its rate easing in from arcIn and out to arcOut times the
  * mean (never more than ~1.2 times it), so the carve's curvature never jumps:
  * a surfboard carves round arcs, never a corner (the player, Oct 12: the old
  * slow draw then a whip round hooked a point at the bottom). */arc:1.15,arcIn:.45,arcOut:.8,
 /** How far down the face the arc carries him: planned to fall this share of
  * the face's height from the top of the arc, measured on the face where it
  * starts; the face lower down is flatter, so it lands ~.6 under the top (the
  * clip: from just under the lip at .9 to .33), never planned under arcFloor.
  * Started lower, the arc is that much smaller and quicker (the time scales
  * with the root of the drop, at least minArc of it). */arcDrop:.5,arcFloor:.3,minArc:.7,
 /** The carve's speed, set at the start so the arc reaches that low point (the
  * clip: a steady ~7 m/s), as a share of the entry speed within these; it eases
  * in from the entry speed over the first easeIn of the arc. */carve:[.45,.95] as readonly [number,number],easeIn:.2,
 /** A press on the way up a projection (climbing faster than this, m/s) is held good until the climb tops out, right
  * up into the lip (it lays over from just under it): no longer refused for topping out too close to it. */
 topClimb:3,
 /** Speed through the drive, as a share of the entry speed, coming back to driveSpeed. */bleed:.82,
 /** Driving back toward the curl, only with Circle still held past the arc:
  * nose this far (rad) down from straight back along the line, the speed
  * coming back to this share; for as long as Circle is held, until the hold
  * gauge spins him out (CUTBACK_HOLD.spin), or until it reaches the curl. */driveDown:.05,driveSpeed:.95,
 /** Let go (a tap: as the arc comes round; held: wherever the drive has got
  * to), the nose swings back down the face toward the beach, to exit (rad:
  * down the face, a touch back toward the curl), on from however it was turning
  * (carving on at that rate while the pull eases in over exitRamp s, then
  * critically damped over exitSettle s: the line has no kink), and after
  * exitTime s the ride is his, the speed coming back to exitSpeed of the entry
  * speed, set for the next bottom turn (the player, Oct 13: saving him from the
  * curl after every cutback got tiring). Its rail: exitBank (rad per rad/s of
  * turn); the board frame eases off through it. */
 exit:-2,exitSettle:.065,exitRamp:.13,exitTime:.48,exitSpeed:.85,exitBank:.1,
 /** The speed carve (Circle double-tapped; the player, Oct 13: not every carve
  * wraps all the way round): the same arc, cut once it has come within
  * speedLead (rad) of exit and settling onto it the same way. A double tap
  * once it has come more than speedLate past exit is a full cutback. */
 speedLead:.3,speedLate:.3,
 /** A sloppy cutback (released too soon, CUTBACK_HOLD) converted to the speed carve comes out of it slower:
  * this share of the entry speed. */
 sloppySpeed:.7,
 /** Held past the power end: the tail lets go and the board spins on round the top-turn way spinAngle (rad)
  * over spinTime s, starting fast and slowing as it skids (its travel lagging the board by spinSkid of the
  * spin), the speed scrubbing off toward spinSpeed of the entry speed; then the fins bite again and it swings
  * down toward the beach, slow. */
 spinAngle:.9,spinTime:.4,spinSkid:.65,spinSpeed:.45,
 /** Top-turn rail roll (rad) through the arc, coming off it to railOut of that
  * as the arc comes round (the clip: crouched and near flat heading back), and
  * flat through the drive: a quick hand-off to the turn back down the line. */railArc:.85,railOut:.35,railDrive:0,
};
/** The cutback's hold gauge (the player, Oct 13: a single press has no skill; skill-timed turns can boost or
 * cost the combo). Circle is held from the start of the carve; the gauge is how long, against the carve's own
 * arc time (100: held until it comes round). Let go under `good` and it is a sloppy cutback, converted to the
 * speed carve; from `good` it is a good cutback, perfect inside `perfect`, good again (late) after it; still
 * held at `spin` he pushes too hard at the power end and the tail spins out; held on through that whole
 * slide-out (CUTBACK.spinTime; the player, Oct 13) he loses it and wipes out (CUTBACK_HELD_TOO_LONG). Scored
 * by squareArcMultiplier (surf-arc-meter.ts), as the Square power carve's release is. */
export const CUTBACK_HOLD={good:HOLD_GAUGES.cutback.good,perfect:HOLD_GAUGES.cutback.perfect,spin:HOLD_GAUGES.cutback.late,
 /** Still held this far into the spin-out (the gauge's last sloppy passed): a Lame (surf-hold-gauge.ts), unless he
  * holds on through the whole slide-out and wipes out. */
 lame:HOLD_GAUGES.cutback.lame};
export const CUTBACK_HELD_TOO_LONG='Held the cutback too long · the tail spun out and he lost it. Let go of Circle as it comes round.';
export type CutbackTiming=NonNullable<TailFlairState['timing']>;
/** The hold gauge now (% of the arc's time): Circle held, on into the spin-out. */
export function cutbackHoldGauge(f:TailFlairState){return 100*((f.held??0)+(f.overHeld??0))/Math.max(.1,f.arcTime??CUTBACK.arc);}
/** How a release at this gauge is graded. */
export function cutbackTimingAt(gauge:number):CutbackTiming{
 const H=CUTBACK_HOLD,[p0,p1]=perfectBand(H);
 return gauge>=H.lame?'lame':gauge>=H.spin?'spun':gauge<H.good?'sloppy':gauge>=p0&&gauge<=p1?'perfect':'good';
}
/** The hold gauge on the HUD's turn-timing dial (surf-score-hud.ts), its perfect window on the dial's
 * perfect band, while Circle is still held. */
export function cutbackHoldMeter(f:TailFlairState):SquareArcMeterState{
 const H=CUTBACK_HOLD,[p0,p1]=SQUARE_ARC_PERFECT_WINDOW,gauge=cutbackHoldGauge(f);
 const dial=clamp(p0+(gauge-H.perfect[0])*(p1-p0)/(H.perfect[1]-H.perfect[0]),0,SQUARE_ARC_METER_MAX_DEG);
 // Held, and on through a spin-out (its warning, SPUN OUT, while there is still time to let go).
 const active=f.mode==='cutback'&&(f.phase==='pivot'||f.phase==='slide')&&(!f.letGo&&!f.speedCarve||spinning(f));
 return {active,arc:0,degrees:dial,progress:dial/SQUARE_ARC_METER_MAX_DEG,targetProgress:SQUARE_ARC_TARGET_DEG/SQUARE_ARC_METER_MAX_DEG,
  eligible:active,timing:active?f.timing==='lame'?'lame':f.timing==='spun'&&gauge<H.lame?'spun':cutbackTimingAt(gauge):null,kind:'cutback',readout:`${Math.round(gauge)}%`,
  bar:gaugeBar(HOLD_GAUGES.cutback),at:gaugeProgress(HOLD_GAUGES.cutback,gauge)};
}
/** The heading through the arc at progress g (0-1) from the entry heading,
 * round to pointing back at the curl (-pi) in one smooth turn. Always the
 * top-turn way (heading decreasing). */
export function cutbackArcHeading(start:number,g:number){
 return start+(-Math.PI-start)*hermite(clamp(g,0,1),CUTBACK.arcIn,CUTBACK.arcOut);
}
/** The u at a share of the face's height on this wave at x (0 bottom, 1 crest line). */
export function cutbackShareU(x:number,time:number,s:WaveSettings,share:number){
 const y=(u:number)=>faceContact(x,u,time,s).position.y,base=y(1/7),height=Math.max(.1,y(2/7)-base);
 for(let k=2/7;k>1/7;k-=.002)if((y(k)-base)/height<=share)return k;
 return 1/7;
}
/** The face height share at u. */
export function cutbackShare(x:number,time:number,s:WaveSettings,u:number){
 const y=(v:number)=>faceContact(x,v,time,s).position.y,base=y(1/7);
 return (y(u)-base)/Math.max(.1,y(2/7)-base);
}
/** How far (m) the curl is behind the rider along the line: positive out ahead of it. */
export function cutbackCurlGap(m:{x:number},time:number,s:WaveSettings){
 return m.x-peelPosition(waveLifecycle(time,s).peelTime,s);
}
/** How far (m) out ahead of the curl a cutback needs to start (CUTBACK.minGap, minLead, minRoom). */
export function cutbackRoom(time:number,s:WaveSettings){
 const C=CUTBACK;return Math.max(C.minRoom,C.minGap+C.minLead*cutbackPeelRate(time,s));
}
/** How fast (m/s) the curl is peeling down the line here and now. */
export function cutbackPeelRate(time:number,s:WaveSettings){
 const p=waveLifecycle(time,s).peelTime;
 return Math.max(0,(peelPosition(p+.5,s)-peelPosition(p,s))/.5);
}
/** How long (s) the drive back toward the curl runs: while Circle is held past
 * the arc, until the hold gauge spins him out; none for a speed carve. The
 * swing down (after a spin-out, the spin, then the swing) follows. */
export function cutbackDriveTime(f:TailFlairState){
 const T=f.arcTime??CUTBACK.arc;
 if(f.speedCarve)return 0;
 return Math.max(0,(f.letGo?(f.held??0):CUTBACK_HOLD.spin/100*T)-T);
}
/** Spinning out (held past the power end) this step. */
/** Spun out at the power end (a Lame, still held past the last sloppy, is one too). */
const spunOut=(f:TailFlairState)=>f.timing==='spun'||f.timing==='lame';
const spinning=(f:TailFlairState)=>spunOut(f)&&f.phase==='slide'&&f.spinAt!==undefined&&f.slideTime-f.spinAt<CUTBACK.spinTime;
/** The spray: a bottom turn's droplets and rail curtain (surf-carve-spray.ts,
 * surf-spray-curtain.ts; the player, Oct 12: its "cool fan of spray"), thrown
 * off the outside of the carve as hard as a full Square bottom turn at its drive
 * (load) while the cutback's rail is set, so it builds as the rail bites and
 * eases as he comes off it round the end. Against the player's photos and
 * notes (Oct 13):
 *  - the curtain (the fan he liked, until then seen only at the top, thrown over
 *    the lip) runs harder (curtain, x load) and each strip is fanned
 *    (curtainSpread, rad) from toward the tail to toward the nose, so it opens
 *    wide all through the turn;
 *  - the droplets are bigger and more of them, lifted well clear of the face and
 *    fanned (spread) either side of square to the rail;
 *  - both are thrown with the face's own travel (the face ran on through spray
 *    thrown without it and left it behind the wave), and what comes back down
 *    lands on the face and fades there like the wake (surf-spray-landing.ts).
 * (Its own thrown cloud read as cotton wool; a thick sheet as a sail, a fan of
 * hair or a silk ribbon.) */
export const CUTBACK_SPRAY={load:2.1,curtain:1.2,curtainSpread:1.4,droplets:{dropletSize:.5,mist:.3,density:2.6,lift:1.7,spread:1.2}};
/** Still projecting up the face off a bottom turn: a Circle press waits for the top (the caller keeps it good
 * meanwhile). */
export function cutbackProjecting(m:DynamicRide,time:number,s:WaveSettings){
 const C=CUTBACK;
 return m.velocityAcross>C.topClimb&&m.heading>0&&m.heading<Math.PI/2;
}
/** Why a Circle press can't start a cutback here, or undefined if it can. (The caller has checked it is grounded
 * and not mid-move.) */
export function cutbackRefusal(m:DynamicRide,time:number,s:WaveSettings){
 const C=CUTBACK;
 if(m.speed<C.minSpeed)return 'slow';
 if(m.barrel.inside)return 'barrel';
 if(m.heading<C.minHeading)return 'heading down';
 if(m.heading>C.maxHeading||m.velocityAcross>m.speed*C.maxClimb)return 'climbing steep';
 if(cutbackCurlGap(m,time,s)<cutbackRoom(time,s))return 'near curl';
 if(cutbackShare(m.x,time,s,Math.min(m.u,reoLipU(m.x,time,s,m.u)-C.belowLip))<C.minShare)return 'too low';
 return undefined;
}
/** Can a Circle press start a cutback here? (The caller has checked it is
 * grounded and not mid-move.) */
export function cutbackEligible(m:DynamicRide,time:number,s:WaveSettings){return cutbackRefusal(m,time,s)===undefined;}
/** The carve's speed at progress g: easing in from the entry speed to `speed`. */
const arcSpeed=(entry:number,speed:number,g:number)=>speed+(entry-speed)*(1-smooth(g/CUTBACK.easeIn));
/** Plan the arc from here: its length (s) and the carve speed that takes it
 * `drop` m of face (along it) down from its top to its low point. */
export function planCutbackArc(entry:number,heading:number,drop:number,share:number){
 const C=CUTBACK,T=C.arc*clamp(Math.sqrt(share/C.arcDrop),C.minArc,1),n=64;
 // How far (m, along the face) the arc falls from its top (rounding over a climb first) to its low point at carve speed v.
 const arc=(v:number)=>{let w=0,top=0,fall=0;for(let i=0;i<n;i++){const g=(i+.5)/n;w+=arcSpeed(entry,v,g)*Math.sin(cutbackArcHeading(heading,g))*T/n;top=Math.max(top,w);fall=Math.max(fall,top-w);}return {fall,rise:top};};
 let lo=entry*C.carve[0],hi=entry*C.carve[1];
 if(arc(lo).fall<drop)for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(arc(mid).fall<drop)lo=mid;else hi=mid;}
 const speed=arc(lo).fall>=drop?lo:(lo+hi)/2;
 return {time:T,speed,rise:arc(speed).rise};
}
export function startCutback(m:DynamicRide,fresh:TailFlairState,time:number,s:WaveSettings){
 const C=CUTBACK;
 // Pressed right up at the lip (or riding it), it lays over from just under it.
 m.u=Math.min(m.u,reoLipU(m.x,time,s,m.u)-C.belowLip);
 const here=cutbackShare(m.x,time,s,m.u);
 // The face (m, along it) from here down to a height.
 const faceTo=(share:number)=>{const to=cutbackShareU(m.x,time,s,share);let d=0,prev=faceContact(m.x,m.u,time,s).position;
  for(let i=1;i<=24;i++){const p=faceContact(m.x,m.u+(to-m.u)*i/24,time,s).position;d+=p.distanceTo(prev);prev=p;}return d;};
 // Its low point arcDrop of the face under the top of the arc, which rounds
 // over a climb first: plan once from here, then again from that top.
 let target=Math.max(C.arcFloor,here-C.arcDrop),plan=planCutbackArc(m.speed,m.heading,faceTo(target),here-target);
 const across=faceTo(target),top=here+plan.rise*(here-target)/Math.max(.1,across);
 target=Math.max(C.arcFloor,top-C.arcDrop);
 plan=planCutbackArc(m.speed,m.heading,faceTo(target)+plan.rise,Math.max(0,top-target));
 Object.assign(m.tailFlair,fresh,{phase:'pivot',mode:'cutback',yawDir:-1,id:m.tailFlair.id+1,entryHeading:m.heading,entryU:m.u,entrySpeed:m.speed,startSpeed:m.speed,
  exitHeading:-Math.PI+C.driveDown,heading:m.heading,travel:m.course,releaseRequired:false,extra:0,quality:1,
  backside:m.backside,arcTime:plan.time,arcSpeed:plan.speed,driveLeft:cutbackCurlGap(m,time,s),held:0,letGo:false,
  speedCarve:(m.circleDouble??0)>0&&!!m.circleWaited,swingAt:undefined,exitFrom:undefined,exitRate:undefined,timing:undefined,spinAt:undefined,overHeld:0});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}

/** The cutback clip timeline (s): the arc, then the drive's pose, held until
 * the ride is his again. (The clips still carry the old rebound keys after
 * 1.45 s; they are never reached.) */
export const CUTBACK_CLIP={arc:1.05,drive:.28,driveIn:.4,
 /** The arc pacing the clips' key poses were posed against (cubic Hermite
  * slopes, Oct 5): the arc's clip time follows how far round the board has
  * come in that pacing, so the body keeps up with the board through the draw and the whip. */
 pace:[.35,.8] as const};
/** Clip progress (0-1) at which the posed pacing has come `r` of the way round. */
function posedAt(r:number){
 const [s0,s1]=CUTBACK_CLIP.pace;let lo=0,hi=1;
 for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(hermite(mid,s0,s1)<r)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
export function cutbackClip(f:TailFlairState){
 const C=CUTBACK,K=CUTBACK_CLIP,start=f.entryHeading??0;
 if(f.phase==='pivot'){
  const g=clamp(f.time/(f.arcTime??C.arc),0,1);
  return {time:K.arc*(g>=1?1:posedAt((start-cutbackArcHeading(start,g))/(start+Math.PI))),slide:0};
 }
 // A speed carve, cut short: the rest of the turn's body (round to the drive's crouch) through its swing down.
 if(f.speedCarve&&f.phase==='slide'){
  const cut=K.arc*posedAt(clamp((start-(f.exitFrom??-Math.PI))/(start+Math.PI),0,1));
  return {time:cut+(K.arc+K.drive-cut)*smooth(f.slideTime/C.exitTime),slide:0};
 }
 return {time:K.arc+K.drive*clamp((f.phase==='slide'?f.slideTime:K.driveIn)/K.driveIn,0,1),slide:0};
}
/** How hard the cutback throws its bottom-turn spray: CUTBACK_SPRAY.load while
 * the rail is fully set, with the rail as it bites and comes off. */
export function cutbackSprayLoad(f:TailFlairState){return CUTBACK_SPRAY.load*cutbackRail(f)/CUTBACK.railArc;}
/** Top-turn rail roll (rad). */
export function cutbackRail(f:TailFlairState){
 const C=CUTBACK;
 // Spinning out, the tail is washing out across the face: a full rail's spray.
 if(spinning(f))return C.railArc;
 if(f.phase==='pivot'){const g=f.time/(f.arcTime??C.arc);return C.railArc*smooth(g/.25)*(1-(1-C.railOut)*smooth((g-.75)/.25));}
 if(f.phase==='slide')return C.railArc*C.railOut+(C.railDrive-C.railArc*C.railOut)*smooth(f.slideTime/.4);
 return 0;
}
/** 0-1 how fully the shaped-move board frame owns the board: in off the ride's
 * own frame, back out through the swing down (or over its last couple of
 * metres to the curl). */
export function cutbackFrameWeight(f:TailFlairState){
 const C=CUTBACK;
 if(f.phase==='pivot')return smooth(f.time/.12);
 if(f.phase==='slide')return Math.min(1-smooth((f.slideTime-cutbackDriveTime(f)-(spunOut(f)?C.spinTime:0))/C.exitTime),smooth((f.driveLeft??3)/2.5));
 return 0;
}

/** One step: the heading follows the arc while the board carves it at its
 * speed, going where it points; then the drive back toward the curl. */
export function stepCutback(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const before=m.heading,C=CUTBACK,T=f.arcTime??C.arc;
 let speed=f.entrySpeed,heading=m.heading,travel:number|undefined;
 // The hold gauge (CUTBACK_HOLD): Circle held from the start of the carve, graded as it is let go; let go
 // too soon it is a sloppy cutback. Still held at the power end, the tail spins out.
 if(!f.letGo){
  if(m.circle)f.held=(f.held??0)+dt;
  // (Let go too soon it is a sloppy cutback, scored low and slower out of it, but still the whole carve: cut
  // short to the speed carve it read as a misfire to the player, Oct 14. The speed carve is the double tap.)
  else{f.letGo=true;if(!f.speedCarve)f.timing=cutbackTimingAt(cutbackHoldGauge(f));}
  if(!f.letGo&&!f.speedCarve&&cutbackHoldGauge(f)>=CUTBACK_HOLD.spin){f.letGo=true;f.timing='spun';}
 }
 // Still holding on as the tail slides out: held through the whole slide-out, he loses it.
 if((f.timing==='spun'||f.timing==='lame')&&m.circle){
  f.overHeld=(f.overHeld??0)+dt;
  // Past the gauge's last sloppy it is a Lame (scored apart, surf-scoring.ts), whenever he lets go now.
  if(cutbackHoldGauge(f)>=CUTBACK_HOLD.lame)f.timing='lame';
  if(f.overHeld>=C.spinTime){m.reason=CUTBACK_HELD_TOO_LONG;f.phase='failed';f.weight=0;return true;}
 }
 const left=cutbackCurlGap(m,time,s);
 if(f.phase==='pivot'){
  const g=clamp(f.time/T,0,1);
  heading=cutbackArcHeading(f.entryHeading,g);
  speed=arcSpeed(f.entrySpeed,f.arcSpeed??f.entrySpeed*C.bleed,g);
  f.weight=smooth(g/.2);
  // A double tap: the speed carve on purpose (ungraded), cut short as it comes round toward the beach and settling onto it.
  if((m.circleDouble??0)>0&&heading>C.exit-C.speedLate){f.speedCarve=true;f.timing=undefined;}
  if(f.speedCarve&&heading<=C.exit+C.speedLead){f.phase='slide';f.time=0;f.slideTime=0;f.entryU=m.u;f.entrySpeed=speed;f.swingAt=0;f.exitFrom=heading;f.exitRate=angle(heading-before)/dt;}
  else if(f.time>=T){
   // The step's time past the arc's end carries on at the arc's end rate: clamped at its end, that step
   // turned only part of the way, a dip in the turn rate the swing would carry on from.
   heading+=(-Math.PI-f.entryHeading)*C.arcOut/T*(f.time-T);
   f.phase='slide';f.time=0;f.slideTime=0;f.entryU=m.u;f.entrySpeed=speed;
  }
 }else if(f.phase==='slide'){
  f.slideTime+=dt;f.weight=1;
  if(spunOut(f)&&f.swingAt===undefined&&(f.spinAt===undefined||f.slideTime-f.spinAt<C.spinTime)){
   // Spun out: the tail lets go and the board spins on round the top-turn way, fast at first and slowing as
   // it skids; it travels on more the way it was going than the way it points, scrubbing off speed.
   if(f.spinAt===undefined){f.spinAt=f.slideTime-dt;f.exitFrom=before;}
   const p=clamp((f.slideTime-f.spinAt)/C.spinTime,0,1),turned=C.spinAngle*(1-(1-p)*(1-p));
   heading=(f.exitFrom??before)-turned;travel=(f.exitFrom??before)-turned*(1-C.spinSkid);
   speed=m.speed+((f.startSpeed??f.entrySpeed)*C.spinSpeed-m.speed)*(1-Math.exp(-dt/.12));
  }else if(f.swingAt===undefined&&f.timing!=='spun'&&f.slideTime<=cutbackDriveTime(f)){
   // Held on: driving back toward the curl, the nose easing a touch down the face, speed coming back.
   const p=clamp(f.slideTime/.4,0,1);
   heading=-Math.PI+C.driveDown*smooth(p);
   speed=f.entrySpeed+((f.startSpeed??f.entrySpeed)*C.driveSpeed-f.entrySpeed)*smooth(p);
  }else{
   // Let go: the nose swings back down the face toward the beach, on from however it was turning: it
   // carves on at that rate while the pull toward the beach eases in (no flick), then settles critically damped.
   if(f.swingAt===undefined){f.swingAt=f.slideTime-dt;f.exitFrom=before;f.exitRate=m.yawRate;}
   const t=f.slideTime-f.swingAt,k=C.exitSettle,pull=smooth(t/C.exitRamp),r=f.exitRate??0;
   f.exitRate=r+pull*(-2*r/k-angle(before-C.exit)/(k*k))*dt;
   heading=before+f.exitRate*dt;
   // Back up to speed for the next bottom turn; less of it after a sloppy cutback, little after a spin-out.
   const share=spunOut(f)?C.spinSpeed:f.timing==='sloppy'?C.sloppySpeed:C.exitSpeed;
   speed=m.speed+((f.startSpeed??f.entrySpeed)*share-m.speed)*(1-Math.exp(-dt/.25));
   if(t>=C.exitTime){f.phase='landed';f.weight=0;f.exitHeading=angle(heading);}
  }
  // Slung right back into the curl: his again.
  if(left<=0&&f.phase!=='landed'){f.phase='landed';f.weight=0;f.exitHeading=angle(heading);}
 }
 m.heading=angle(heading);f.heading=m.heading;f.driveLeft=left;f.pitch=0;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 // The board goes where it points (skidding in a spin-out, where it was going): along and up or down the
 // face, through the face's own x/u Jacobian, as the ride integrates it.
 const course=angle(travel??m.heading),along=speed*Math.cos(course),across=speed*Math.sin(course);
 m.velocityAlong=along;m.velocityAcross=across;m.speed=speed;m.course=course;
 const c=faceContact(m.x,m.u,time,s),d=.0001,hi=sampleTravellingWave(m.x,m.u+d,time,s),lo=sampleTravellingWave(m.x,m.u-d,time,s);
 const tx=(hi[0]-lo[0])/(2*d),ty=(hi[1]-lo[1])/(2*d),tz=(hi[2]-lo[2])/(2*d);
 const du=across/Math.max(1,tx*c.across.x+ty*c.across.y+tz*c.across.z);
 m.x+=(c.along.x*along+c.across.x*across-tx*du)*dt;
 m.u=clamp(m.u+du*dt,1/7+.005,reoLipU(m.x,time,s,m.u));
 // The top-turn rail (negative bank), leaned into hard and compressed; as it
 // is when the ride is handed back, for the turn back down the line to roll on from.
 const rail01=cutbackRail(f)/C.railArc;
 if(f.phase!=='landed'){m.bank=-.62*rail01;m.lean=m.bank*1.45;m.compression=.7+.25*rail01;}
 // Swinging down: on the rail the turn asks for, flat again as it settles (the ride's own takes over).
 if(f.phase==='slide'&&f.swingAt!==undefined){m.bank=clamp(C.exitBank*angle(heading-before)/dt,-.62,.62);m.lean=m.bank*1.45;}
 m.rollRate=0;m.rearLoad=f.phase==='pivot'?.7:.55;
 m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=.7;m.slipTime=0;m.recovery='face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:.6*rail01});if(m.path.length>128)m.path.shift();}
 return true;
}
