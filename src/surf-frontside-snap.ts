import {faceContact} from './surf-contact';
import {resetLipCarve} from './surf-lip-carve';
import {REO,reoLipU,reoVerticality} from './surf-backside-reo';
import type {WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
import type {TailFlairState} from './surf-tail-flair';
import {HOLD_GAUGES,gaugeBar,gaugeProgress,gradeHold,type HoldGrade} from './surf-hold-gauge';
import type {SquareArcMeterState} from './surf-arc-meter';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));

/** Frontside snap to tail release, from the player's clip and notes (Oct
 * 2026). The board's path was tracked off the clip frame by frame (15 and 30
 * fps; the camera pans with him but never tilts, so heights on the face read
 * true): its height up the face (crest 1, bottom 0) and its angle on the face.
 *
 *   s from hit  height  heading     the clip
 *   -.27        .62     1.45        climbing near vertical from the bottom turn
 *   -.13        .89     1.0
 *    0          1.0     0           the hit: on the crest line itself, along it
 *    .13        .80     -.4         hung: projection along the line all but gone,
 *                                   but already falling from the crest
 *    .27        .69     -1.8        the tail lets go and spins fast (~10 rad/s)
 *    .33        .66     -2.4
 *    .47        .66     -3.1        nose back at the pocket, stopped falling
 *    .53-.8     .62-.56 -3.4        on round past it (~280 deg in all), riding
 *                                   across the face back into the curl, no nose drop
 *
 * Unlike the backside reo the board never leaves the face, so the fins
 * re-grabbing is part of the move.
 * Wave-local heading: 0 down the line, +pi/2 straight up the face; the snap
 * turns the top-turn way (heading decreasing), except the backside rebound out
 * of a roundhouse, which is this move reflected along the line (startSnapRelease). */
export const SNAP_RELEASE={
 /** Seconds for the snap itself, up the face to along the crest (the clip: ~.2 s). */
 snap:.2,
 /** The snap's swing rate leaving the climb, as a multiple of its mean rate:
  * slow as the rail loads, then whipped round. */
 load:.45,
 /** Hung at the crest (s) after the snap, the nose easing on round this far
  * (rad) past along the line. */
 hang:.13,hangTurn:.4,
 /** It is triggered a little under the lip line (u)... */
 below:.025,
 /** ...and the snap carries the board right up to the top of the standing
  * face (the clip: the crest line itself): the highest u at most topMax where
  * the face is not yet curling over (normal y at least `overhang`: the
  * throwing lip is not something to ride). */
 topMax:.283,overhang:-.1,
 /** The drop: seconds from the hang to the fins grabbing (a held push keeps
  * the tail out up to holdMax s longer), the tail going extraFlick rad past
  * straight down the face (extraMax with the push held), leaving the hang
  * spinning `spin` times the drop's mean rate. */
 drop:.34,holdMax:.12,extraFlick:1.6,extraMax:1.9,spin:1.2,
 /** How far it falls from the top, in shares of the face's height (the
  * clip's, whatever this wave's shape): hung, through the drop, riding out. */
 fall:[.2,.34,.44] as const,
 /** Stick past which the push drives the tail on round. */
 push:.5,
 /** The fins grab: seconds to drive off, holding the line the board points (back at the pocket). */
 regrab:.35,
 /** Without Triangle, the frontside re-entry: the same climb, hit and hang,
  * then no tail release: the board comes round only to straight down the
  * face (this far toward the line, rad) in `drop` s, the spin dying as it goes
  * (no more rotation once off the lip: the backside reo's rule), falling hard
  * (m/s), then `regrab` s driving off down the face, ready for the next move. */
 reo:{drop:.3,exitLine:.3,regrab:.25,fallSpeed:8,
  /** Backside, how long Square stays held from the hit takes the drop on
   * round, as the push does the backside fin blast's (the player, Oct 2026):
   * a tap (up to `tap` s) comes down angled down the line, held `full` s it
   * goes on through straight down to as far round as the fin blast's push
   * (REO.extraMax past 6 o'clock), the nose back at the curl. Riding out at
   * keep[0] of the approach speed (a tap: more than he came in with, the
   * user, Nov 2026, "maintain momentum"), down to keep[1] held right round,
   * never under minExit m/s. */
  hold:{tap:.12,full:.55,keep:[1.05,.7] as const,minExit:6.5},
  /** Backside (the player, Nov 2026: "i want the surfer and his board to dominate the lip more and really push water
   * and pierce the apex of the lip and get hung there and then fall fast and hard and maintain momentum"; it stopped
   * at the top of the standing face, the climb eased to a halt at the hit, and sank a fifth of the face through the
   * hang, a metre on a big wave): the snap drives on up with the climb's own speed, slowing only as the board gets to
   * the apex, its centre `apexBelow` m under the top of the wave (the tail and fins up through the lip line), into a
   * lip curled no further than `apexOverhang` (normal y), there in stabTime s (at least, at most); hung there it
   * settles only fall[0] of the face; then it falls hard from `fallStart` m/s, gathering evenly into the speed it
   * rides out at (keep above), to fall[1] and fall[2] of the face as SNAP_RELEASE.fall. His whole body is handed
   * over into the re-entry's pose over `blendIn` s (surf-pose-handoff.ts), there as the board gets to the lip: the
   * ride's carve layers switched off as its clip came in, and head and chest jumped 0.6 m in a single frame at the
   * hit, held there by its slow motion (the "squashes down"). */
  back:{apexBelow:.2,apexOverhang:-.45,stabTime:[.06,.18] as const,fall:[.02,.34,.44] as const,fallStart:5,blendIn:.16}},
 /** Speeds (m/s): along the line hung at the crest; falling from the crest
  * (the clip: ~6, a fifth of the face in .13 s); at least exitSpeed riding out. */
 hangSpeed:.3,fallSpeed:6,exitSpeed:11,
 /** The loose tail skids him sideways toward the shoulder (down the line) at
  * up to this speed (m/s), dying out over the drop: about a metre. */
 skid:6.5,
 /** Heel-rail roll (rad): set hard through the snap, easing hung at the
  * crest, near flat once the tail lets go. */
 railLoad:.55,railHang:.42,railLoose:.12,
 /** How far the deck turns from the face toward world up through the snap and
  * hang (0-1): at the crest the water turns over, and on the wall itself the
  * heel rail faced the deck down at the water, him hanging off it sideways. */
 stand:.5,
 /** How far the board lies over flat at the lip itself mid-snap: not at all;
  * in the clip it stays on the face (its deck and bottom in view throughout),
  * and laid flat on top he read as standing on top of the wave. */
 top:0,
};
/** The frontside re-entry (Square, frontside: the backside re-entry keeps SNAP_RELEASE.reo, "backside was already
 * perfect"; a backside rider's rebound, the frontside move reflected, gets it too; user, Oct 2026, with photos: "pushing the tail into and through the top of the lip", "staying
 * centred over the board ready to complete the move and go into the next bottom turn with momentum from rolling
 * back down from the top of the wave crest"; "if the tail (rear 25% of the board) breaches the top of the wave
 * thats even better"; it had been "a one-two: nose high, then back down"). One continuous swing of `swing` s from
 * the climb round to the nose pointing down the face (`exitLine` rad toward the line): up to along the crest in
 * the first `hitShare` of it, slow as the rail loads (`load` times that half's mean rate) and whipped through the
 * crest at `whip` times it, then on round at that rate to the nose down, arriving at `arrive` times its mean. Through it the board rides up to the crest and stays there pivoting, so as the nose comes down
 * the tail swings up through the top of the lip: held where the board's rear quarter (`breach` m behind its middle)
 * stands `clear` m above the top of the wave, never where the face has curled over past `overhang` (normal y).
 * Hung there `hold` s, the tail in the lip, centred over the board; then he rolls back down the face from
 * `fallStart` to `fallSpeed` m/s over `drop` s (no more rotation once off the lip), and drives off for `regrab` s
 * into the next bottom turn. */
export const FRONTSIDE_REENTRY={swing:.42,hitShare:.5,load:.5,whip:1.5,arrive:.3,breach:.45,clear:.06,overhang:-.45,hold:.1,drop:.32,fallStart:2,fallSpeed:10,regrab:.25,exitLine:.3,
 /** Square held (HOLD_GAUGES.reentry; user, Oct 2026: "the board should tweak above the lip less and more as per button
  * hold time"): a tap leaves the tail at the lip, held to the middle of perfect the rear quarter goes clear of the top,
  * held on to the Lame point it pushes on up into the curling lip (to `overOverhang`) until the board from `overBreach`
  * m behind its middle back (its rear 0.75 m) is clear of the top. */
 overBreach:.15,overOverhang:-.85,
 /** A tap: the board held this low that its tail end (`tail` m behind its middle) stays `tapUnder` m under the top. */
 tail:.9,tapUnder:.12,
 /** Riding out at this share of the usual speed by grade. */
 exit:{perfect:1,good:.95,sloppy:.82,lame:.6} as const satisfies Record<HoldGrade,number>} as const;
/** The frontside re-entry itself: Square (no tail release), the frontside way (a backside rider's rebound too). */
export const isFrontsideReentry=(f:Pick<TailFlairState,'release'|'backside'>)=>f.release===false&&!f.backside;
/** The backside re-entry itself: Square, backside (not the rebound). */
const isBacksideReentry=(f:TailFlairState)=>f.release===false&&!!f.backside&&f.yawDir!==1;
/** The top of the standing face (u) at x: the highest point at most topMax
 * where the face has not yet curled over. Never below `from` less a little (a
 * snap thrown from up in the lip already stays there). */
/** The face heights (u) the snap falls to from `top`: SNAP_RELEASE.fall in
 * shares of the face's height, found on this wave's own face. */
export function snapReleasePathU(x:number,time:number,s:WaveSettings,top:number,F:readonly number[]=SNAP_RELEASE.fall):[number,number,number]{
 const y=(u:number)=>faceContact(x,u,time,s).position.y,base=y(1/7),height=Math.max(.1,y(2/7)-base),peak=(y(top)-base)/height;
 // One pass down the face (once per snap), noting where each share is passed.
 const out:[number,number,number]=[1/7,1/7,1/7];let i=0;
 for(let k=top;k>=1/7&&i<3;k-=.002){const h=(y(k)-base)/height;while(i<3&&h<=peak-F[i])out[i++]=k;}
 return out;
}
export function snapReleaseTopU(x:number,time:number,s:WaveSettings,from:number){
 const S=SNAP_RELEASE;let u=.2;
 for(let k=.2;k<=S.topMax+1e-9;k+=.003){if(faceContact(x,k,time,s).normal.y<S.overhang)break;u=k;}
 return clamp(Math.max(u,from-.02),.2,S.topMax);
}
/** Backside, the apex of the lip (u) at x the Square re-entry drives up to: where the face stands
 * SNAP_RELEASE.reo.back.apexBelow m under the top of the wave, in a lip curled no further than its apexOverhang; never
 * under `from` (the top of the standing face). */
export function backsideReentryApexU(x:number,time:number,s:WaveSettings,from:number){
 const B=SNAP_RELEASE.reo.back;let top=-Infinity,best=from;
 for(let u=.2;u<=2/7+1e-9;u+=.004)top=Math.max(top,faceContact(x,u,time,s).position.y);
 for(let u=from;u<=2/7+1e-9;u+=.001){const c=faceContact(x,u,time,s);if(c.normal.y<B.apexOverhang)break;best=u;if(c.position.y>=top-B.apexBelow)break;}
 return best;
}
/** Cubic Hermite 0 -> 1 over p (0-1), leaving at slope s0 and arriving at s1. */
const hermite=(p:number,s0:number,s1:number)=>{p=clamp(p,0,1);const p2=p*p,p3=p2*p;return (p3-2*p2+p)*s0+(3*p2-2*p3)+(p3-p2)*s1;};
/** Share of the snap's swing done at progress g (0-1): leaving at
 * SNAP_RELEASE.load times the mean rate, arriving at `end` times it (the hang's rate). */
export function snapReleaseSwing(g:number,end=.5){return hermite(g,SNAP_RELEASE.load,end);}
/** Frontside riders snap a little under the lip line. */
export const snapReleaseU=(x:number,time:number,s:WaveSettings,from:number)=>reoLipU(x,time,s,from)-SNAP_RELEASE.below;
/** Seconds the whole pivot phase lasts: the snap, then hung at the crest. */
export const SNAP_RELEASE_PIVOT=SNAP_RELEASE.snap+SNAP_RELEASE.hang;
/** The frontside re-entry's pivot phase: the whole swing round to the nose down, then hung with the tail in the lip. */
export const REENTRY_PIVOT=FRONTSIDE_REENTRY.swing+FRONTSIDE_REENTRY.hold;
/** Seconds this move's pivot phase lasts, and how far into it (s) the hit is (the board along the crest). */
/** (Exported for the purist lip pose, purist-lip-pose.ts: the hit's, drop's and regrab's lengths.) */
export const pivotTimeOf=(f:TailFlairState)=>isFrontsideReentry(f)?REENTRY_PIVOT:SNAP_RELEASE_PIVOT;
const hitTimeOf=(f:TailFlairState)=>isFrontsideReentry(f)?FRONTSIDE_REENTRY.swing*FRONTSIDE_REENTRY.hitShare:SNAP_RELEASE.snap;
/** The frontside re-entry's hold on the crest (u) at x: from the top of the standing face `peak`, up until the
 * board's rear quarter (FRONTSIDE_REENTRY.breach m behind its middle), pointing back up the face at the exit heading
 * as the nose comes down, stands `clear` m above the top of the wave there; never where the face has curled over
 * past FRONTSIDE_REENTRY.overhang. */
export function reentryHoldU(x:number,time:number,s:WaveSettings,peak:number,exit=-Math.PI/2+FRONTSIDE_REENTRY.exitLine,breach:number=FRONTSIDE_REENTRY.breach,overhang:number=FRONTSIDE_REENTRY.overhang){
 const R=FRONTSIDE_REENTRY,up=Math.abs(Math.sin(exit));let top=-Infinity;
 for(let u=.12;u<=.5;u+=.004)top=Math.max(top,faceContact(x,u,time,s).position.y);
 let best=peak;
 for(let u=peak;u<=peak+.03;u+=.001){
  const c=faceContact(x,u,time,s);if(c.normal.y<overhang)break;
  best=u;if(c.position.y+breach*up*c.across.y>=top+R.clear)break;
 }
 return best;
}
/** The drop's length with this much push held (0-1). */
const dropTime=(push:number)=>SNAP_RELEASE.drop+SNAP_RELEASE.holdMax*clamp(push,0,1);
/** The drop's length for this move: the re-entry's own, or the release's with its push. */
export const dropTimeOf=(f:TailFlairState)=>isFrontsideReentry(f)?FRONTSIDE_REENTRY.drop:f.release===false?SNAP_RELEASE.reo.drop:dropTime(f.pushMax??0);
/** The drive off's length for this move. */
export const regrabOf=(f:TailFlairState)=>isFrontsideReentry(f)?FRONTSIDE_REENTRY.regrab:f.release===false?SNAP_RELEASE.reo.regrab:SNAP_RELEASE.regrab;

/** Backside, 0-1 how far round the Square re-entry has been held (0 a tap). */
const reentryHoldShare=(f:TailFlairState)=>{const H=SNAP_RELEASE.reo.hold;return clamp(((f.held??0)-H.tap)/(H.full-H.tap),0,1);};
/** Where the held backside re-entry comes down: from angled down the line round to the nose back at the curl. */
const reentryHoldExit=(f:TailFlairState)=>-Math.PI/2+SNAP_RELEASE.reo.exitLine-(SNAP_RELEASE.reo.exitLine+REO.extraMax)*reentryHoldShare(f);
/** The speed the held backside re-entry rides out at: less the further round it came. */
const reentryHoldSpeed=(f:TailFlairState)=>{const H=SNAP_RELEASE.reo.hold;return Math.max(H.minExit,(f.startSpeed??0)*(H.keep[0]+(H.keep[1]-H.keep[0])*reentryHoldShare(f)));};
/** The re-entry's exit heading in the move's own frame: angled down the line,
 * ready to link. Reflected (the rebound) that is past straight down, so it too
 * comes down aimed down the line: the figure 8 closed. */
const reentryExit=(rebound:boolean)=>-Math.PI/2+(rebound?-1:1)*SNAP_RELEASE.reo.exitLine;
/** Start it (the caller has checked the approach: frontside, steep, steering
 * into the top turn). `rebound`: a backside rider out of a roundhouse, pointing
 * back at the curl and so facing the lip, hits it the frontside way round the
 * other way (heels, chest to the lip): the same move reflected along the line
 * (yawDir +1). Its entry, exit, carry and travel are kept in that reflected
 * frame (heading pi - h, along-the-line motion reversed); f.heading stays the
 * board's real heading for the frame and spray. */
export function startSnapRelease(m:DynamicRide,fresh:TailFlairState,release=true,rebound=false){
 const heading=rebound?angle(Math.PI-m.heading):m.heading,course=rebound?angle(Math.PI-m.course):m.course;
 // The swing to along the crest (heading 0), at least a little.
 const sweep=Math.max(.3,angle(heading));
 // The step may have carried the climb past the crest line this frame.
 m.u=Math.min(m.u,.28);
 Object.assign(m.tailFlair,fresh,{phase:'pivot',mode:'release',yawDir:rebound?1:-1,id:m.tailFlair.id+1,entryHeading:heading,entryU:m.u,entrySpeed:m.speed,
  release,exitHeading:release?-Math.PI/2-SNAP_RELEASE.extraFlick:reentryExit(rebound),heading:m.heading,travel:course,releaseRequired:false,extra:0,quality:reoVerticality(course),sweep,carry:Math.max(0,(rebound?-1:1)*m.velocityAlong),spin:0,pushMax:0,peakU:Number.NaN,startSpeed:m.speed});
 resetLipCarve(m.lipCarve);m.barrelLine.strength=0;m.barrelLine.u=null;
 return true;
}

/** The frontside re-entry's tap height (u): from the top of the standing face `peak` down until the board's tail end,
 * pointing back up the face as the nose comes down, sits FRONTSIDE_REENTRY.tapUnder m under the top of the wave. */
export function reentryTapU(x:number,time:number,s:WaveSettings,peak:number,exit=-Math.PI/2+FRONTSIDE_REENTRY.exitLine){
 const R=FRONTSIDE_REENTRY,up=Math.abs(Math.sin(exit));let top=-Infinity;
 for(let u=.12;u<=.5;u+=.004)top=Math.max(top,faceContact(x,u,time,s).position.y);
 for(let u=peak;u>=peak-.06;u-=.001){const c=faceContact(x,u,time,s);if(c.position.y+R.tail*up*c.across.y<=top-R.tapUnder)return u;}
 return peak-.06;
}
/** The frontside re-entry's hold, graded so far (as it would be let go now). */
export const reentryGrade=(f:TailFlairState):HoldGrade=>f.timing==='lame'?'lame':f.letGo&&f.timing&&f.timing!=='spun'?f.timing:gradeHold(HOLD_GAUGES.reentry,f.held??0);
/** How far up the frontside re-entry's tail goes, from its hold: 0 a tap (the tail just under the lip), 1 held to the middle
 * of perfect (its rear quarter clear of the top), 2 held to the Lame point (FRONTSIDE_REENTRY.overBreach out). */
export function reentryTweak(held:number){
 const G=HOLD_GAUGES.reentry,mid=(G.perfect[0]+G.perfect[1])/2;
 return held<=mid?clamp(held/mid,0,1):1+clamp((held-mid)/(G.lame-mid),0,1);
}
/** Start the frontside re-entry's hold from the press: held so far `held` s (Square still down if `down`; let go already
 * on the way up, it is graded there and then). */
export function carryReentryHold(f:TailFlairState,held:number,down:boolean){
 f.held=Math.max(0,held);if(!down){f.letGo=true;f.timing=gradeHold(HOLD_GAUGES.reentry,f.held);}
}
/** The frontside re-entry's gauge before the hit: pressed on the way up (DynamicRide.reentryArmed), held `held` s
 * (`released`: let go already, a tap with the press still pending, so its result). */
export function reentryPressMeter(held:number,released=false):SquareArcMeterState{
 const G=HOLD_GAUGES.reentry;
 return {active:!released,released,arc:0,degrees:0,progress:gaugeProgress(G,held),targetProgress:gaugeProgress(G,(G.perfect[0]+G.perfect[1])/2),eligible:true,
  timing:gradeHold(G,held),kind:'reentry',readout:`${held.toFixed(2)} s`,bar:gaugeBar(G),at:gaugeProgress(G,held)};
}
/** The frontside re-entry's hold gauge for the HUD (surf-score-hud.ts): live while Square is still held; let go before
 * the hit, its result. */
export function reentryHoldMeter(f:TailFlairState):SquareArcMeterState{
 const G=HOLD_GAUGES.reentry,held=f.held??0,moving=isFrontsideReentry(f)&&f.phase!=='landed'&&f.phase!=='idle',active=moving&&!f.letGo;
 return {active,released:moving&&!!f.letGo,arc:0,degrees:0,progress:gaugeProgress(G,held),targetProgress:gaugeProgress(G,(G.perfect[0]+G.perfect[1])/2),eligible:active,
  timing:moving?reentryGrade(f):null,kind:'reentry',readout:`${held.toFixed(2)} s`,bar:gaugeBar(G),at:gaugeProgress(G,held)};
}

/** The FrontsideSnapRelease clip timeline (s), one authored pass: the snap
 * and the hang at the crest, the drop as the board comes on round, then the
 * fins grabbing and driving off. A held push stretches the drop. */
export const SNAP_RELEASE_CLIP={pivot:.33,drop:.37,regrab:.35};
/** The FrontsideReo clip timeline (s): the same hit and hang, the drop back down the face, the drive off. */
export const FRONTSIDE_REO_CLIP={pivot:.33,drop:.3,regrab:.25};
export function snapReleaseClip(f:TailFlairState){
 const C=f.release===false?FRONTSIDE_REO_CLIP:SNAP_RELEASE_CLIP,handoff=isBacksideReentry(f)?SNAP_RELEASE.reo.back.blendIn:undefined;
 if(f.phase==='pivot')return {time:C.pivot*clamp(f.time/pivotTimeOf(f),0,1),slide:0,handoff};
 if(f.phase==='slide')return {time:C.pivot+C.drop*clamp(f.slideTime/dropTimeOf(f),0,1),slide:0,handoff};
 const r=f.phase==='reentry'?clamp(f.time/regrabOf(f),0,1):1;
 return {time:C.pivot+C.drop+C.regrab*r,slide:0,handoff};
}
/** Seconds since the hit (the snap thrown round to along the crest), or -1 before it. */
export function snapReleaseSinceHit(f:TailFlairState){
 const hit=hitTimeOf(f),after=pivotTimeOf(f)-hit;
 if(f.phase==='pivot')return f.time>=hit?f.time-hit:-1;
 if(f.phase==='slide')return after+f.slideTime;
 if(f.phase==='reentry')return after+dropTimeOf(f)+f.time;
 return -1;
}
/** 0-1 impact (camera jolt): a hard kick the instant the snap is thrown, gone in a quarter second. */
export function snapReleaseImpact(f:TailFlairState){
 const q=.6+.4*(f.quality??1),t=snapReleaseSinceHit(f);
 if(t<0)return f.phase==='pivot'?.25*q*smooth((f.time/hitTimeOf(f)-.5)/.5):0;
 return q*Math.exp(-t/.11);
}
/** The spray: building as the rail loads, exploding as the snap is thrown
 * (a burst past full strength: faster, more), still pouring off the loose tail
 * through the drop, dying as the fins grab. Same meaning as REO_SPRAY. */
export const SNAP_RELEASE_SPRAY={
 /** Thrown like a bottom turn's spray (the see-through streaky curtain and its
  * droplets off the rail), at these rail loads per unit of fan, the curtain
  * near its hardest bottom turn; droplets few and small (thrown down the face
  * at the camera they read as cotton balls). */
 curtainLoad:1.6,dropletLoad:.25,density:.4,dropletSize:.3,
 /** The thrown mass (surf-spray-cloud.ts): streaky splashes swept round with
  * the board, drawn like the bottom turn's spray (round puffs read as cotton wool). */
 cloud:1,
 /** The tail's arm (m) from the pivot under the front foot: its sweep speed is this times the spin. */tailArm:.85,
 /** No continuous sheet (surf-spray-wall.ts): it read as a fan of hair. */
 wall:0,
 /** The burst as the snap is thrown: this much over full strength, fading over `burstTime` s. */burst:.45,burstTime:.2};
export function snapReleaseFan(f:TailFlairState){
 const q=.7+.3*(f.quality??1),t=snapReleaseSinceHit(f),P=SNAP_RELEASE_SPRAY;
 // The rail biting through the whip already throws it (the clip: from ~.07 s before the hit).
 if(t<0)return f.phase==='pivot'?q*1.1*smooth((f.time/hitTimeOf(f)-.05)/.4):0;
 const burst=1+P.burst*Math.exp(-t/P.burstTime);
 if(f.phase==='pivot')return q*burst;
 // The re-entry's tail never lets go: the throw dies as it drops.
 if(f.phase==='slide')return q*burst*(1-(f.release===false?.7:.3)*smooth(f.slideTime/dropTimeOf(f)));
 if(f.phase==='reentry')return q*(f.release===false?.35:.7)*(1-smooth(f.time/regrabOf(f)/.5));
 return 0;
}
/** Heel-rail roll (rad; the top-turn rail): loaded and buried through the
 * snap, easing hung at the crest, near flat once the tail lets go, flattening
 * out as the fins grab. */
export function snapReleaseRail(f:TailFlairState){
 // The reflected rebound sets the board's other edge (lipMoveFrame rolls onto +Z).
 return (f.yawDir===1?-1:1)*heelRail(f);
}
function heelRail(f:TailFlairState){
 const S=SNAP_RELEASE;
 if(isFrontsideReentry(f)){
  // The frontside re-entry: loaded through the swing, held set while the tail is in the lip, easing as he rolls down.
  const R=FRONTSIDE_REENTRY;
  if(f.phase==='pivot')return S.railLoad*smooth(f.time/(R.swing*.6))+(S.railHang-S.railLoad)*smooth((f.time-R.swing)/R.hold);
  if(f.phase==='slide')return S.railHang+(S.railLoose-S.railHang)*smooth(f.slideTime/R.drop);
  return S.railLoose*(1-smooth(f.time/regrabOf(f)/.4));
 }
 if(f.phase==='pivot'){
  // Loading as the nose comes round off the vertical: set while it still
  // pointed up the wall, it faced the deck down at the water.
  if(f.time<S.snap)return S.railLoad*smooth((f.time/S.snap-.2)/.7);
  return S.railLoad+(S.railHang-S.railLoad)*smooth((f.time-S.snap)/S.hang);
 }
 if(f.phase==='slide')return S.railLoose+(S.railHang-S.railLoose)*(1-smooth(f.slideTime/.08));
 return S.railLoose*(1-smooth(f.time/regrabOf(f)/.4));
}
/** 0-1 how far the deck turns from the face toward world up (lipMoveFrame's
 * `stand`): in as the snap comes round to the crest, held hung there, out as
 * he drops (the face below the crest is the board's again). */
export function snapReleaseStand(f:TailFlairState){
 const S=SNAP_RELEASE;
 if(f.phase==='pivot')return S.stand*smooth(f.time/hitTimeOf(f)/.8);
 if(f.phase==='slide')return S.stand*(1-smooth(f.slideTime/dropTimeOf(f)/.55));
 return 0;
}
/** 0-1 how far the board lies over at the lip itself through the snap. */
export function snapReleaseTop(f:TailFlairState){
 if(f.phase!=='pivot')return 0;
 const h=f.heading??0,g=f.time/pivotTimeOf(f),along=Math.max(0,(f.yawDir===1?-1:1)*Math.cos(h));
 return SNAP_RELEASE.top*Math.min(1,along*1.4)*smooth(g/.2)*(1-smooth((g-.72)/.28));
}
/** 0-1 how fully the lip-move board frame owns the board. */
export function snapReleaseFrameWeight(f:TailFlairState){
 if(f.phase==='pivot')return smooth(f.time/.06);
 if(f.phase==='slide')return 1;
 if(f.phase==='reentry')return 1-smooth((f.time/regrabOf(f)-.6)/.4);
 return 0;
}

/** One step. Kinematic like the other lip moves: heading and face height
 * follow the path tracked off the clip (SNAP_RELEASE). Thrown round up to the
 * top of the face and hung there (projection along the line all but halted)
 * while already falling, the tail spinning loose on round as he drops, then
 * riding out the way the board points as the fins grab. */
export function stepSnapRelease(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 // The reflected rebound (yawDir +1) runs in its own frame, heading pi - h,
 // and is put back at the end (along-the-line motion and the rail reversed).
 const flip=f.yawDir===1,before=m.heading,down=-Math.PI/2,S=SNAP_RELEASE;
 if(flip)m.heading=angle(Math.PI-m.heading);
 const push=smooth(((flip?rail:-rail)-.3)/.4);
 // Backside, Square held from the hit (until first let go) takes the re-entry's drop further round.
 const hold=f.release===false&&!!f.backside&&!flip;
 if(hold&&!f.letGo&&(f.phase==='pivot'||f.phase==='slide')){if(m.square)f.held=(f.held??0)+dt;else f.letGo=true;}
 // Push held through the snap takes the tail all the way round (set once the tail lets go).
 if(f.phase==='pivot')f.pushMax=Math.max(f.pushMax??0,push);
 const hangRate=S.hangTurn/S.hang,sweep=f.sweep??Math.PI/2;
 if(!Number.isFinite(f.peakU)){
  f.peakU=snapReleaseTopU(m.x,time,s,f.entryU);
  // (Backside, Square: on up to the apex of the lip and hung there, SNAP_RELEASE.reo.back.)
  if(hold)f.peakU=backsideReentryApexU(m.x,time,s,f.peakU);
  f.pathU=snapReleasePathU(m.x,time,s,f.peakU,hold?S.reo.back.fall:undefined);
 }
 const frontside=isFrontsideReentry(f);
 if(frontside&&!Number.isFinite(f.holdU)){
  f.holdU=reentryHoldU(m.x,time,s,f.peakU??m.u);
  f.holdOverU=Math.max(f.holdU,reentryHoldU(m.x,time,s,f.peakU??m.u,-Math.PI/2+FRONTSIDE_REENTRY.exitLine,FRONTSIDE_REENTRY.overBreach,FRONTSIDE_REENTRY.overOverhang));
  f.holdTapU=Math.min(f.holdU,reentryTapU(m.x,time,s,f.peakU??m.u));
 }
 // The frontside re-entry's Square hold (HOLD_GAUGES.reentry), graded as it is let go; held on past the last sloppy
 // it is a Lame (scored apart, surf-scoring.ts) whenever he lets go.
 if(frontside&&!f.letGo&&f.phase!=='landed'){
  if(m.square)f.held=(f.held??0)+dt;else{f.letGo=true;f.timing=gradeHold(HOLD_GAUGES.reentry,f.held??0);}
  if(!f.letGo&&(f.held??0)>=HOLD_GAUGES.reentry.lame)f.timing='lame';
 }
 // How high it pushes on the crest: from its tail just under the top (a tap) to the rear quarter clear (perfect)
 // and on out (held long).
 const tweak=reentryTweak(f.held??0),reentryTop=frontside?(tweak<=1?(f.holdTapU??m.u)+((f.holdU??m.u)-(f.holdTapU??m.u))*tweak
  :(f.holdU??m.u)+((f.holdOverU??f.holdU??m.u)-(f.holdU??m.u))*(tweak-1)):m.u;
 const peak=f.peakU??m.u,[hungU,dropU,settleU]=f.pathU??[peak-.02,peak-.035,peak-.045];
 let along=0,across=0;
 if(f.phase==='pivot'&&frontside){
  // The frontside re-entry: one swing from the climb round to the nose down the face, slow as the rail loads,
  // whipped through the crest; up to the crest by the hit and held there pivoting, so the tail swings up through
  // the top of the lip as the nose comes down; then hung a beat, the tail in the lip, centred over the board.
  const R=FRONTSIDE_REENTRY,g=clamp(f.time/R.swing,0,1),end=-Math.PI/2+(flip?-1:1)*R.exitLine,top=reentryTop;
  // (Two halves meeting at the hit at the same turn rate: up to along the crest, the same for the rebound reflected,
  // then on round to this move's own exit.)
  const T=R.swing,h=R.hitShare,spanA=Math.max(.05,f.entryHeading),spanB=Math.abs(end),rate=R.whip*spanA/(h*T);
  m.heading=angle(g<h?f.entryHeading-spanA*hermite(g/h,R.load,R.whip)
   :-spanB*hermite((g-h)/(1-h),clamp(rate*(1-h)*T/spanB,0,3),R.arrive));
  m.u=f.entryU+(top-f.entryU)*smooth(g/R.hitShare);
  along=(f.carry??0)*(1-smooth(g/.6));across=f.entrySpeed*Math.max(0,Math.sin(f.travel??Math.PI/2))*Math.pow(1-smooth(g/R.hitShare),2);
  f.weight=.6*smooth(g/.6)+.4*smooth((f.time-R.swing)/R.hold);
  if(f.time>=REENTRY_PIVOT){f.phase='slide';f.time=0;f.slideTime=0;}
 }else if(f.phase==='slide'&&frontside){
  f.slideTime+=dt;f.controlSum+=dt;
  // No tail release and no more rotation once off the lip: he rolls back down from the top of the crest the way
  // the board points, faster and faster, into the next bottom turn.
  const R=FRONTSIDE_REENTRY,p=clamp(f.slideTime/R.drop,0,1),end=-Math.PI/2+(flip?-1:1)*R.exitLine;
  // (From where the push left it: its height as he set off down, held there.)
  if(f.slideTime<=dt+1e-9)f.entryU=reentryTop;
  const top=f.entryU;
  m.heading=angle(end);f.extra=0;m.u=top+(dropU-top)*p*p;
  const v=(R.fallStart+(R.fallSpeed-R.fallStart)*p)*(reentryGrade(f)==='lame'?R.exit.lame:1);along=v*Math.cos(end);across=v*Math.sin(end);
  f.weight=1;
  if(p>=1){f.phase='reentry';f.time=0;f.entryHeading=end;f.exitHeading=end;f.entryU=m.u;f.returnWeight=f.weight;f.entrySpeed=v;}
 }else if(f.phase==='pivot'){
  if(f.time<S.snap){
   // Thrown round to along the crest, arriving at the hang's rate, carried
   // up to the top of the standing face as the climb dies.
   const g=f.time/S.snap;
   m.heading=angle(f.entryHeading-sweep*snapReleaseSwing(g,clamp(hangRate*S.snap/sweep,0,3)));
   // Up to the top as the nose comes round (the clip: there by ~2/3 of the
   // snap); straight up there with the nose still pointing up the wall, it
   // speared the curling lip.
   m.u=f.entryU+(peak-f.entryU)*smooth(g/.7);
   along=(f.carry??0)*(1-smooth(g/.8));across=f.entrySpeed*Math.max(0,Math.sin(f.travel??Math.PI/2))*(1-g)*(1-g);
   if(hold){
    // Backside, Square: driven on up to the apex with the climb's own speed, slowing only as it gets there (no halt
    // at the hit).
    const B=S.reo.back,climb=faceContact(m.x,peak,time,s).position.distanceTo(faceContact(m.x,f.entryU,time,s).position);
    const T=clamp(2*climb/Math.max(1,f.entrySpeed*Math.sin(f.travel??Math.PI/2)),B.stabTime[0],B.stabTime[1]),k=clamp(f.time/T,0,1);
    m.u=f.entryU+(peak-f.entryU)*(1-(1-k)**2);across=2*climb/T*(1-k);
   }
   f.weight=.6*smooth((g-.5)/.5);
  }else{
   // Hung: the nose easing on round, projection along the line all but
   // halted, but already falling from the crest (a fifth of the face in .13 s).
   const q=clamp((f.time-S.snap)/S.hang,0,1);
   m.heading=angle(-S.hangTurn*q);m.u=peak+(hungU-peak)*Math.pow(q,1.4);
   along=S.hangSpeed;across=-(hold?.5:S.fallSpeed)*Math.min(1,q/.3);f.weight=.6+.4*smooth(q);
  }
  if(f.time>=SNAP_RELEASE_PIVOT){
   f.phase='slide';f.time=0;f.slideTime=0;
   // How far round the loose tail goes: further with the push held.
   f.spin=S.extraFlick+(S.extraMax-S.extraFlick)*clamp(f.pushMax??0,0,1);
  }
 }else if(f.phase==='slide'&&f.release===false){
  f.slideTime+=dt;f.controlSum+=dt;
  // The frontside re-entry: no tail release. Off the crest the board comes
  // round only to straight down the face, the spin dying as it goes, and he
  // drops hard back down it.
  const R=S.reo,p=clamp(f.slideTime/R.drop,0,1),end=hold?reentryHoldExit(f):reentryExit(flip),span=end+S.hangTurn;
  const raw=-S.hangTurn+span*hermite(p,clamp(hangRate*R.drop/Math.abs(span),0,3),0);
  m.heading=angle(raw);f.extra=hold?Math.max(0,down-raw):0;
  m.u=hungU+(dropU-hungU)*Math.pow(p,1.3);
  let v=1+(R.fallSpeed-1)*smooth(p);
  if(hold){
   // Backside: falling hard off the lip from the start, gathering speed evenly into the speed he rides out at.
   const land=reentryHoldSpeed(f),v0=Math.min(R.back.fallStart,land);
   m.u=hungU+(dropU-hungU)*(2*v0*p+(land-v0)*p*p)/(v0+land);v=v0+(land-v0)*p;
  }
  along=v*Math.cos(raw);across=v*Math.sin(raw);
  f.weight=1;
  if(p>=1){f.phase='reentry';f.time=0;f.entryHeading=end;f.exitHeading=end;f.entryU=m.u;f.returnWeight=f.weight;f.entrySpeed=v;}
 }else if(f.phase==='slide'){
  f.slideTime+=dt;f.controlSum+=dt;
  // The tail lets go and spins on round fast (the clip's quickest rotation),
  // past straight down to the pocket, slowing as the fins catch; the fall
  // stops as the nose comes round, the loose tail skidding him toward the
  // shoulder, then the board starts to run the way it points.
  const T=dropTime(f.pushMax??0),p=clamp(f.slideTime/T,0,1),end=-(Math.PI/2+(f.spin??S.extraFlick)),span=-S.hangTurn-end;
  const raw=-S.hangTurn-span*hermite(p,S.spin,.25);
  m.heading=angle(raw);f.extra=Math.max(0,down-raw);
  m.u=hungU+(dropU-hungU)*smooth(p/.6);
  along=S.skid*(1-smooth(p/.8))+3*Math.cos(raw)*smooth((p-.6)/.4);across=-S.fallSpeed*(1-smooth(p/.6));
  f.weight=1;
  if(p>=1){
   f.phase='reentry';f.time=0;f.entryHeading=end;f.entryU=m.u;f.returnWeight=f.weight;f.entrySpeed=Math.max(3,Math.hypot(along,across));
   f.exitHeading=end;
  }
 }else if(f.phase==='reentry'){
  // The fins bite and he rides out the way the board points, back across the
  // face toward the pocket, picking up his speed.
  const r=clamp(f.time/regrabOf(f),0,1);
  m.heading=angle(f.exitHeading);
  m.u=f.entryU+(settleU-f.entryU)*smooth(r);
  const target=hold?reentryHoldSpeed(f):Math.max(S.exitSpeed,(f.startSpeed??0)*.85)*(frontside?FRONTSIDE_REENTRY.exit[reentryGrade(f)]:1);
  const v=f.entrySpeed+(target-f.entrySpeed)*Math.pow(r,1.1);
  along=v*Math.cos(m.heading)+(f.release===false?0:S.skid*.1*(1-smooth(r/.3)));across=v*Math.sin(m.heading);
  f.weight=f.returnWeight*(1-smooth(r/.5));
  if(r>=1){f.phase='landed';f.weight=0;m.heading=angle(f.exitHeading);}
 }
 if(flip){m.heading=angle(Math.PI-m.heading);along=-along;}
 f.pitch=0;f.heading=m.heading;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 m.velocityAlong=along;m.velocityAcross=across;m.speed=Math.hypot(along,across);m.course=Math.atan2(across,along);
 const c=faceContact(m.x,m.u,time,s);m.x+=c.along.x*m.velocityAlong*dt;
 const set=f.phase==='reentry'?smooth(clamp(f.time/regrabOf(f),0,1)):f.phase==='landed'?1:0;
 // The heel rail (the top-turn rail, negative bank; the reflected rebound's is positive) loaded through the snap,
 // let go as the tail breaks free, then rolled level as the fins grab.
 const dropP=f.phase==='slide'?clamp(f.slideTime/dropTimeOf(f),0,1):0;
 // (The frontside re-entry holds its rail set while the tail is in the lip, letting go as he rolls down.)
 m.bank=(flip?-1:1)*(f.phase==='pivot'?-.6:f.phase==='slide'?(frontside?-.6+.48*smooth(dropP):-.12):-.12*(1-set)+.05*set);
 m.lean=m.bank*1.45;
 // Compressing as the power goes in, deepest through the drop, driving off.
 m.compression=frontside
  // The frontside re-entry: deep and exerting through the hit, held with the tail in the lip, rising a little to roll down.
  ?(f.phase==='pivot'?.8+.15*smooth(f.time/hitTimeOf(f)):f.phase==='slide'?.95-.1*smooth(dropP):.85-.15*set)
  :f.phase==='pivot'?.75+.2*smooth(f.time/SNAP_RELEASE_PIVOT):f.phase==='slide'?.95:.95-.2*set;
 // The back foot throws the snap; through the drop and the drive off the
 // weight goes onto the front foot.
 m.rearLoad=frontside
  // The frontside re-entry stays centred over the board, just back to drive the tail through, onto the front foot as he rolls down.
  ?(f.phase==='pivot'?.62-.04*smooth((f.time-FRONTSIDE_REENTRY.swing)/FRONTSIDE_REENTRY.hold):f.phase==='slide'?.58-.18*smooth(dropP):.4+.1*set)
  :f.phase==='pivot'?.85-.15*smooth((f.time-S.snap)/S.hang):f.phase==='slide'?.7-.4*smooth(f.slideTime/dropTimeOf(f)):.3+.2*set;
 m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'?0:angle(m.heading-before)/dt;
 m.gripUsage=.65;m.slipTime=0;m.recovery=m.u>.255?'lip':'face';
 m.age+=dt;m.distance+=m.speed*dt;
 // Wake foam stays light while he is hung there: stations stacked on one spot
 // piled into a cotton-wool blob (the spray systems carry the throw).
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:f.phase==='reentry'?.45*set:.15});if(m.path.length>128)m.path.shift();}
 return true;
}
