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
 * round through down the face to pointing back toward the curl, finishing mid-face,
 * the turn running out there on its own line (driving on toward the curl, into
 * the pocket in front of where the lip is landing, while Circle is held), and the
 * ride is his again.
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
 /** Driving back toward the curl, only with Circle still held past the arc: on along the line the turn ran out
  * to (CUTBACK.rest), the speed coming back to this share; for as long as Circle is held, until the hold gauge
  * reads held too long (CUTBACK_HOLD.spin), or until it reaches the curl. */driveSpeed:.95,
 /** The end of the full cutback's turn (the player, Nov 7, backside: "you can see the turn curve in the wake it
  * doesnt need that last hook at the end as that forces a dulling of the surfers momentum"): the arc's turn runs
  * out on its own, its rate dying away over runOut s from whatever it was turning at (no step, no flick back the
  * other way), timed so it comes to rest `rest` (rad) down the face from straight back at the curl, on the rail it
  * carved as that rolls flat. (From Oct 13 to Nov 7 the nose carried on round to pointing straight back at the curl,
  * then flicked back down the face toward the beach, to `exit`: a hook the other way, the rail flipped, at the end
  * of the turn. The player, Oct 13, had asked not to be left saving him from the curl: he now comes out of it
  * dropping down the face away from the lip, and the turn back down the line, the player's, bites hard,
  * armCutbackRedirect.) Let go, he glides on there glide s and the ride is his (sooner than the old swing: from
  * the room it asks for, at any peel, the turn back down the line stays clear of the curl). */
 runOut:.12,rest:.4,glide:.25,
 /** Let go (a tap: as the arc comes round; held: wherever the drive has got to), the speed comes back to exitSpeed
  * of the entry speed, set for the next bottom turn, and the board frame eases off, until the ride is his: glide s
  * after, or exitTime s after for the speed carve and when held too long (the time to let go before he loses it,
  * spinTime, runs inside that; cutbackLetGoTime). The speed carve (below) settles out of its cut arc onto exit
  * (rad: down the face, a touch back toward the curl), on from however it was turning (carving on at that rate
  * while the pull eases in over exitRamp s, then critically damped over exitSettle s), on the rail its turn asks
  * for: exitBank (rad per rad/s of turn). */
 exit:-2,exitSettle:.065,exitRamp:.13,exitTime:.48,exitSpeed:.85,exitBank:.1,
 /** The speed carve (Circle double-tapped; the player, Oct 13: not every carve
  * wraps all the way round): the same arc, cut once it has come within
  * speedLead (rad) of exit and settling onto it the same way. A double tap
  * once it has come more than speedLate past exit is a full cutback. */
 speedLead:.3,speedLate:.3,
 /** A sloppy cutback (released too soon, CUTBACK_HOLD) converted to the speed carve comes out of it slower:
  * this share of the entry speed. */
 sloppySpeed:.7,
 /** Held past the power end (CUTBACK_HOLD.spin, the gauge's late sloppy): the carve is over and he is let go there,
  * at the speed it carried, gliding on as its turn runs out (runOut); no extra kick. (Until Nov 6 the tail let go
  * and the board spun on round the top-turn way another ~50 deg, scrubbing off to under half its speed, before the
  * swing down: the player, Nov 6, "the last part the surfer pushes a bit further and through the turn arc and it
  * actually hinders the surfers momentum".) Still holding Circle spinTime s after that, he loses it
  * (CUTBACK_HELD_TOO_LONG); the gauge's warning shows through that window. */
 spinTime:.4,
 /** Top-turn rail roll (rad) through the arc, coming off it to railOut of that
  * as the arc comes round (the clip: crouched and near flat heading back), and
  * flat through the drive: a quick hand-off to the turn back down the line. */railArc:.85,railOut:.35,railDrive:0,
};
/** The cutback's hold gauge (the player, Oct 13: a single press has no skill; skill-timed turns can boost or
 * cost the combo). Circle is held from the start of the carve; the gauge is how long, against the carve's own
 * arc time (100: held until it comes round). Let go under `good` and it is a sloppy cutback, converted to the
 * speed carve; from `good` it is a good cutback, perfect inside `perfect`, good again (late) after it; still
 * held at `spin` he has pushed too long at the power end (graded 'spun', the late sloppy) and it swings down on
 * its own, with no extra kick (CUTBACK.spinTime); held on spinTime s more (the player, Oct 13) he loses it and
 * wipes out (CUTBACK_HELD_TOO_LONG). Scored by squareArcMultiplier (surf-arc-meter.ts), as the Square power
 * carve's release is. */
export const CUTBACK_HOLD={good:HOLD_GAUGES.cutback.good,perfect:HOLD_GAUGES.cutback.perfect,spin:HOLD_GAUGES.cutback.late,
 /** Still held this far past the power end (the gauge's last sloppy passed): a Lame (surf-hold-gauge.ts), unless
  * he holds on through the whole CUTBACK.spinTime and wipes out. */
 lame:HOLD_GAUGES.cutback.lame};
export const CUTBACK_HELD_TOO_LONG='Held the cutback too long · he pushed past the turn and lost it. Let go of Circle as it comes round.';
export type CutbackTiming=NonNullable<TailFlairState['timing']>;
/** The hold gauge now (% of the arc's time): Circle held, on past the power end. */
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
 // Held, and on past the power end (its warning, TOO LONG · LET GO ○ NOW, while there is still time to let go).
 const active=f.mode==='cutback'&&(f.phase==='pivot'||f.phase==='slide')&&(!f.letGo&&!f.speedCarve||overHoldWindow(f));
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
/** The arc's rate of turn at progress g, as a share of its mean (the slope of its Hermite). */
const arcSlope=(g:number)=>{const p=clamp(g,0,1),C=CUTBACK;return (3*p*p-4*p+1)*C.arcIn+6*p*(1-p)+(3*p*p-2*p)*C.arcOut;};
/** Where (arc progress, 0-1) the full cutback's turn starts to run out (CUTBACK.runOut): carried on from there at
 * the arc's rate dying away, it comes to rest CUTBACK.rest down the face from straight back at the curl. */
export function cutbackRunOutAt(start:number,T:number){
 const C=CUTBACK,to=-Math.PI+C.rest,mean=(-Math.PI-start)/T;
 const rest=(g:number)=>cutbackArcHeading(start,g)+mean*arcSlope(g)*C.runOut;
 let lo=0,hi=1;for(let i=0;i<30;i++){const mid=(lo+hi)/2;if(rest(mid)>to)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
/** The full cutback's heading at arc progress g (on past 1 too, s/T): the arc, then its turn running out, the rate
 * dying away from the arc's with no step, coming to rest at -pi+CUTBACK.rest. Always the top-turn way. */
export function cutbackTurnHeading(start:number,g:number,T:number){
 const C=CUTBACK,at=cutbackRunOutAt(start,T);
 if(g<=at)return cutbackArcHeading(start,g);
 return cutbackArcHeading(start,at)+(-Math.PI-start)/T*arcSlope(at)*C.runOut*(1-Math.exp(-(g-at)*T/C.runOut));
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
 * the arc, until the hold gauge reads held too long; none for a speed carve.
 * Then he is let go, gliding on as the turn runs out. */
export function cutbackDriveTime(f:TailFlairState){
 const T=f.arcTime??CUTBACK.arc;
 if(f.speedCarve)return 0;
 return Math.max(0,(f.letGo?(f.held??0):CUTBACK_HOLD.spin/100*T)-T);
}
/** Held past the power end (a Lame, still held past the last sloppy, is too). */
const spunOut=(f:TailFlairState)=>f.timing==='spun'||f.timing==='lame';
/** How long (s) after he lets go the move still has the board (CUTBACK.glide, exitTime). */
export function cutbackLetGoTime(f:TailFlairState){return f.speedCarve||spunOut(f)?CUTBACK.exitTime:CUTBACK.glide;}
/** Within CUTBACK.spinTime of being held past the power end (spinAt): holding on now loses it, so the gauge warns. */
const overHoldWindow=(f:TailFlairState)=>spunOut(f)&&f.phase==='slide'&&f.spinAt!==undefined&&f.slideTime-f.spinAt<CUTBACK.spinTime;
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
  exitHeading:-Math.PI+C.rest,heading:m.heading,travel:m.course,releaseRequired:false,extra:0,quality:1,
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
 if(f.phase==='pivot'){const g=f.time/(f.arcTime??C.arc);return C.railArc*smooth(g/.25)*(1-(1-C.railOut)*smooth((g-.75)/.25));}
 if(f.phase==='slide')return C.railArc*C.railOut+(C.railDrive-C.railArc*C.railOut)*smooth(f.slideTime/.4);
 return 0;
}
/** 0-1 how fully the shaped-move board frame owns the board: in off the ride's
 * own frame, back out through the swing down (or over its last couple of
 * metres to the curl). */
export function cutbackFrameWeight(f:TailFlairState){
 const C=CUTBACK;
 if(f.phase==='pivot')return smooth(f.time/.12)*(f.blendIn??1);
 if(f.phase==='slide')return Math.min(1-smooth((f.slideTime-cutbackDriveTime(f))/cutbackLetGoTime(f)),smooth((f.driveLeft??3)/2.5));
 return 0;
}

/** One step: the heading follows the arc while the board carves it at its
 * speed, going where it points; then the drive back toward the curl. */
export function stepCutback(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const before=m.heading,C=CUTBACK,T=f.arcTime??C.arc;
 let speed=f.entrySpeed,heading=m.heading;
 // The hold gauge (CUTBACK_HOLD): Circle held from the start of the carve, graded as it is let go; let go
 // too soon it is a sloppy cutback. Still held at the power end it is late, and it swings down on its own.
 if(!f.letGo){
  if(m.circle)f.held=(f.held??0)+dt;
  // (Let go too soon it is a sloppy cutback, scored low and slower out of it, but still the whole carve: cut
  // short to the speed carve it read as a misfire to the player, Oct 14. The speed carve is the double tap.)
  else{f.letGo=true;if(!f.speedCarve)f.timing=cutbackTimingAt(cutbackHoldGauge(f));}
  if(!f.letGo&&!f.speedCarve&&cutbackHoldGauge(f)>=CUTBACK_HOLD.spin){f.letGo=true;f.timing='spun';f.spinAt=f.phase==='slide'?f.slideTime:0;}
 }
 // Still holding on past the power end: held on through CUTBACK.spinTime, he loses it.
 if((f.timing==='spun'||f.timing==='lame')&&m.circle){
  f.overHeld=(f.overHeld??0)+dt;
  // Past the gauge's last sloppy it is a Lame (scored apart, surf-scoring.ts), whenever he lets go now.
  if(cutbackHoldGauge(f)>=CUTBACK_HOLD.lame)f.timing='lame';
  if(f.overHeld>=C.spinTime){m.reason=CUTBACK_HELD_TOO_LONG;f.phase='failed';f.weight=0;return true;}
 }
 const left=cutbackCurlGap(m,time,s);
 if(f.phase==='pivot'){
  const g=clamp(f.time/T,0,1);
  // The arc, its turn running out as it comes round (the speed carve is cut before that, at exit+speedLead).
  heading=cutbackTurnHeading(f.entryHeading,f.time/T,T);
  speed=arcSpeed(f.entrySpeed,f.arcSpeed??f.entrySpeed*C.bleed,g);
  f.weight=smooth(g/.2);
  // A double tap: the speed carve on purpose (ungraded), cut short as it comes round toward the beach and settling onto it.
  if((m.circleDouble??0)>0&&heading>C.exit-C.speedLate){f.speedCarve=true;f.timing=undefined;}
  if(f.speedCarve&&heading<=C.exit+C.speedLead){f.phase='slide';f.time=0;f.slideTime=0;f.entryU=m.u;f.entrySpeed=speed;f.swingAt=0;f.exitFrom=heading;f.exitRate=angle(heading-before)/dt;}
  else if(f.time>=T){
   // (The step's time past the arc's end is on the run-out, unclamped, and the slide's clock starts from it, so
   // the turn rate has no dip there.)
   f.phase='slide';f.slideTime=f.time-T;f.time=0;f.entryU=m.u;f.entrySpeed=speed;
  }
 }else if(f.phase==='slide'){
  f.slideTime+=dt;f.weight=1;
  // The full cutback's line: its turn running out on its own (CUTBACK.runOut), held on or let go; no flick back
  // down the face at the end of it (the player, Nov 7: "that last hook at the end").
  const run=f.speedCarve?undefined:cutbackTurnHeading(f.entryHeading,1+f.slideTime/T,T);
  // (Held past the power end it is let go there: the drive ends and it glides on as let go, no extra kick.)
  if(f.swingAt===undefined&&!spunOut(f)&&f.slideTime<=cutbackDriveTime(f)&&run!==undefined){
   // Held on: driving on back toward the curl, speed coming back.
   const p=clamp(f.slideTime/.4,0,1);
   heading=run;
   speed=f.entrySpeed+((f.startSpeed??f.entrySpeed)*C.driveSpeed-f.entrySpeed)*smooth(p);
  }else{
   if(f.swingAt===undefined){f.swingAt=f.slideTime-dt;f.exitFrom=before;f.exitRate=m.yawRate;}
   const t=f.slideTime-f.swingAt;
   if(run!==undefined)heading=run;
   else{
    // The speed carve settles out of its cut arc toward the beach, on from however it was turning: it carves on at
    // that rate while the pull eases in (no flick), then settles critically damped.
    const k=C.exitSettle,pull=smooth(t/C.exitRamp),r=f.exitRate??0;
    f.exitRate=r+pull*(-2*r/k-angle(before-C.exit)/(k*k))*dt;
    heading=before+f.exitRate*dt;
   }
   // Back up to speed for the next bottom turn; less of it after a sloppy (too soon) cutback. Held too long it
   // keeps what it carried through the turn (the player, Nov 6: the old spin-out there killed his momentum).
   const share=f.timing==='sloppy'?C.sloppySpeed:C.exitSpeed;
   speed=m.speed+((f.startSpeed??f.entrySpeed)*share-m.speed)*(1-Math.exp(-dt/.25));
   if(t>=cutbackLetGoTime(f)){f.phase='landed';f.weight=0;f.exitHeading=angle(heading);}
  }
  // Slung right back into the curl: his again.
  if(left<=0&&f.phase!=='landed'){f.phase='landed';f.weight=0;f.exitHeading=angle(heading);}
 }
 m.heading=angle(heading);f.heading=m.heading;f.driveLeft=left;f.pitch=0;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 // The board goes where it points: along and up or down the face, through the face's own x/u Jacobian, as
 // the ride integrates it.
 const course=angle(m.heading),along=speed*Math.cos(course),across=speed*Math.sin(course);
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
 // The speed carve settling: on the rail its turn asks for, flat again as it settles (the ride's own takes over).
 // (The full cutback stays on the rail it carved, rolling flat as its turn runs out: no rail flip at the end.)
 if(f.phase==='slide'&&f.swingAt!==undefined&&f.speedCarve){m.bank=clamp(C.exitBank*angle(heading-before)/dt,-.62,.62);m.lean=m.bank*1.45;}
 m.rollRate=0;m.rearLoad=f.phase==='pivot'?.7:.55;
 m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=.7;m.slipTime=0;m.recovery='face';
 m.age+=dt;m.distance+=m.speed*dt;
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:.6*rail01});if(m.path.length>128)m.path.shift();}
 return true;
}
