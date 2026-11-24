import type {TailFlairState} from './surf-tail-flair';
import {FACE_TRICKS} from './surf-face-trick';
import {arcMoveDuration,isArcMove} from './surf-arc-moves';

/** Extreme trick cam (the player, Nov 3 2026: "an extreme trick cam ... zoom right in during all tricks - turns/airs/
 * grabs/flips/tube tricks/face tricks and bailouts ... like angled filmer but then it'll crash zoom and slow down time
 * during the middle section of the trick and then resume normal time as it zooms out again"). Between moves it is
 * Jetski angled (jetski-filmer.ts JETSKI_ANGLED, on a ski of its own). Through the middle of each move the lens
 * crash-zooms in to `half` m of frame either side of the rider (`airHalf` in the air, where the board turns over and
 * round him; `bailHalf` in a wipeout, body and board coming apart) and the clock slows to `slow` of real time (never
 * quicker than it already runs: an air's hang, a snap's accent); as the move ends it zooms back out and the clock comes
 * back up with the zoom. In a tube the barrel camera keeps the shot (as Jetski angled hands it over) and a tube trick
 * narrows its lens to `tubeZoom` of its width.
 *
 * The zoom rides a critically damped spring on real time: in with time constant `crash` s (a crash zoom, ~.25 s),
 * out with `out` s (~1 s), the lens moving in proportion (zoomed by its tangent, as a zoom ring does). At full zoom
 * the far coast goes soft (`blur`, air-lens.ts steady strength: the long lens's depth of field) and the aim takes a
 * little of a hand's sway (`sway` of the beach filmer's, game-camera.ts handheldSway).
 *
 * The middle of each move (trickCamFocus):
 * - a lip move or turn (cutback, snap, re-entry, fin blast, floater, closeout turn...): from `lead` s into its first
 *   phase (the hit or the arc round) through the hang in the lip, out as it comes back down (reentry), a cutback as it
 *   drives back to the curl; the closeout turn's middle is the hit, its projection off the lip the way down. Off a
 *   floater or a closeout turn the way down to the water is at real time again within `drop` s, the zoom easing out
 *   after it (user, 3 Nov 2026: slowed, the fall "floats through the air like an astronaut on the moon");
 * - a face or tube trick: from `from` to `to` of its clip, a held tube trick from `heldAfter` s in while it is held;
 * - an air (and the grabs, spins and flips in it): from `airFrom` to `airTo` of the flight, or while a trick or grab
 *   is on with more than `airTail` s to touchdown; airs shorter than `airLeast` s (a hop off the chop) are left alone;
 * - a bail: from `bailFrom` s into it to `bailTo` s after he hits the water (the hold-down camera takes it under). */
export const TRICK_CAM={
 // (The player, Nov 4 2026: "make the slow motion on the trick a little less slow its currently too much": 45% speed, was 30%.)
 slow:.45,crash:.07,out:.32,
 half:1.6,across:1.3,airHalf:2.1,bailHalf:2.4,tubeZoom:.55,
 lead:.08,from:.15,to:.8,heldAfter:.35,
 airFrom:.18,airTo:.8,airTail:.22,airLeast:.35,
 bailFrom:.06,bailTo:.3,drop:.08,
 blur:.45,sway:.5,
};
/** The view's preset value (game-camera.ts GAME_CAMERA_PRESETS). */
export const TRICK_CAM_VIEW='trick-cam';
export type TrickCamKind='turn'|'face'|'tube'|'air'|'bail';

/** What trickCamFocus reads of the ride: the lip move, the air and the wipeout, as surf-dynamics and surf-wipeout keep them. */
export interface TrickCamRide {
 tailFlair:Pick<TailFlairState,'phase'|'time'|'mode'|'faceTrick'|'arcMove'>;
 aerial:{phase:string;flightTime:number;remainingTime?:number;wedge?:unknown;trick:{phase:string};grab?:{weight:number}};
 /** The wipeout under way (surferLab.wipeout), if any: seconds since it began, and since he hit the water (-1 before). */
 wipeout?:{active:boolean;finished?:boolean;elapsed:number;impactAge:number};
}

/** The move under way and whether it is in its middle (the crash zoom's goal); undefined between moves. */
export function trickCamFocus(r:TrickCamRide):{kind:TrickCamKind;focus:boolean;down?:boolean}|undefined{
 const C=TRICK_CAM,w=r.wipeout;
 if(w?.active&&!w.finished)return {kind:'bail',focus:w.elapsed>=C.bailFrom&&(w.impactAge<0||w.impactAge<=C.bailTo)};
 const a=r.aerial;
 if(a.phase==='launch'||a.phase==='flight'){
  // (A Super Wedge flight has its own camera across the bay: no zoom, no slow motion.)
  if(a.wedge)return undefined;
  const t=Math.max(0,a.flightTime),left=Number.isFinite(a.remainingTime)?Math.max(0,a.remainingTime!):Infinity,whole=t+left;
  if(whole<C.airLeast)return {kind:'air',focus:false};
  // (Touchdown not known yet: in the middle once it has been up a moment.)
  const share=Number.isFinite(whole)?t/whole:t>=C.airLeast*.5?.5:0;
  const trick=a.trick.phase==='executing'||(a.grab?.weight??0)>.5;
  return {kind:'air',focus:share>=C.airFrom&&share<=C.airTo||trick&&left>C.airTail&&t>=C.lead};
 }
 const f=r.tailFlair;
 if(f.phase!=='pivot'&&f.phase!=='slide'&&f.phase!=='reentry')return undefined;
 if(f.mode==='face'&&f.faceTrick){
  const trick=FACE_TRICKS[f.faceTrick],kind=trick.where==='tube'?'tube':'face';
  if(trick.hold)return {kind,focus:f.time>=C.heldAfter};
  const share=f.time/trick.duration;
  return {kind,focus:share>=C.from&&share<=C.to};
 }
 if(f.mode==='arc'&&isArcMove(f.arcMove)){const share=f.time/arcMoveDuration(f.arcMove);return {kind:'turn',focus:share>=C.from&&share<=C.to};}
 // Not the lip moves the game makes on its own, with no button for them (the player, Nov 4 2026: "sometimes a surfer will
 // misfire a button and not carve or mistime an air and the surfer does a wiggle around in a circle in the lip"): the
 // vertical snap (steered hard into the top with no button, as when going for an air), the blast (a Square carve
 // over-committed into the lip) and the carving 360 either turns into past vertical. Wide, at real time at once (`down`,
 // so one straight after a move doesn't carry its slow motion).
 if(f.mode==='snap'||f.mode==='blast'||f.mode==='carve360')return {kind:'turn',focus:false,down:true};
 // A cutback's middle is the arc round to the curl; its slide is the drive back out of it.
 if(f.mode==='cutback')return {kind:'turn',focus:f.phase==='pivot'&&f.time>=C.lead};
 // Off a floater's roof or a closeout turn's hit, the fall to the water: real time (`down`).
 if(f.mode==='floater'&&f.phase==='reentry'||f.mode==='closeout'&&f.phase!=='pivot')return {kind:'turn',focus:false,down:true};
 return {kind:'turn',focus:f.phase==='pivot'?f.time>=C.lead:f.phase==='slide'};
}

/** The crash zoom (0 out, 1 all the way in) and the clock that goes with it. */
export class TrickCamZoom {
 zoom=0;private rate=0;
 /** The slow motion's share (0 real time, 1 TRICK_CAM.slow): the zoom's, but once a fall off a lip starts (`down`), back
  * to real time within TRICK_CAM.drop s, the zoom easing out after it, until the next move's middle. */
 private slow=0;private dropping=false;
 /** The move it is on (the last one, as it zooms back out): it sets the frame. */
 kind:TrickCamKind='turn';
 reset(){this.zoom=this.rate=this.slow=0;this.dropping=false;}
 /** One real frame toward in (`focus`) or out, the spring stepped exactly: x = goal + (e + (v + w e) t) exp(-w t). */
 step(focus:boolean,dt:number,kind?:TrickCamKind,down=false){
  if(kind)this.kind=kind;
  const t=Math.max(0,Math.min(.1,dt));if(t<=0)return this.zoom;
  const goal=focus?1:0,w=1/(focus?TRICK_CAM.crash:TRICK_CAM.out),e=this.zoom-goal,k=Math.exp(-w*t),c=this.rate+w*e;
  this.zoom=goal+(e+c*t)*k;this.rate=(this.rate-w*c*t)*k;
  // (All but out: out, so the clock is real time again rather than a hair under it.)
  if(this.zoom<=.002&&!focus){this.zoom=this.rate=0;}
  this.zoom=Math.max(0,Math.min(1,this.zoom));
  if(focus)this.dropping=false;else if(down)this.dropping=true;
  this.slow=this.dropping?Math.min(this.zoom,this.slow*Math.exp(-t/TRICK_CAM.drop)):this.zoom;
  return this.zoom;
 }
 /** The clock (a share of real time) at this zoom, given the one it would run at anyway: down to TRICK_CAM.slow at
  * full zoom (back to real time sooner through a fall: `slow`), never quicker than `base`. */
 timeScale(base:number){return base+(Math.min(base,TRICK_CAM.slow)-base)*this.slow;}
 /** Of the frame (m either side of the rider) for the move it is on. */
 get half(){return this.kind==='air'?TRICK_CAM.airHalf:this.kind==='bail'?TRICK_CAM.bailHalf:TRICK_CAM.half;}
}

/** The lens (degrees) at `zoom` between the filmer's own `wide` and the crash zoom's `tight`, by its tangent. */
export function trickCamLens(wide:number,tight:number,zoom:number){
 const z=Math.max(0,Math.min(1,zoom)),a=Math.tan(wide*Math.PI/360),b=Math.tan(Math.min(wide,tight)*Math.PI/360);
 return 2*Math.atan(a*Math.pow(b/a,z))*180/Math.PI;
}
