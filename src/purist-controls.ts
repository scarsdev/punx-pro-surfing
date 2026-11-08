/** PURIST mode's Control B (purist-mode.ts): the left stick steers, the right stick is the rider's body.
 * - Left stick: X steers onto a rail; Y weights the board (back: the back foot, stalling; forward: driving the front).
 * - Right stick down: compress (load a bottom turn or a pump); let it come back up to extend (the pump's release).
 * - Right stick into the turn (the same way as the left stick): drive it harder, the rail's power (analog); at the lip,
 *   the re-entry.
 * - Right stick hard against the turn (counter-rotating): snap the fins free (the frontside snap release, the backside
 *   fin blast and tailslide). Straight up (unweighting): a floater at a section's lip.
 * - The cutback is drawn with the sticks: hold the left stick round off the top, back toward the curl, as far as you
 *   want it to go, the right stick into it for how hard you lean and drive it (purist-mode.ts stepPuristArc). Switch the
 *   left stick the other way for the rebound.
 * - R2 or ○ in the tube: grab the rail (the pigdog). L2: tuck. L1 / R1: hand drags.
 * - ✕: the air (load it climbing, let go at the lip). In the air the left stick turns him, the right stick grabs and
 *   tweaks (its direction picks the grab). R3 the tube stance (surf-gamepad.ts).
 * The read is the classic pad read's fields, so the ride takes it unchanged. Tune PURIST_PAD here. */
import {selectAerialGrab} from './surf-aerial-grabs';
import {selectAirTrick} from './surf-air-tricks';

export const PURIST_PAD={
 /** Left stick X past this counts as turning (for into / against the turn). */
 turning:.25,
 /** Right stick into the turn: power from `from` to full at `full`. */
 powerFrom:.2,powerFull:.85,
 /** Right stick against the turn past this: the snap. Straight up past `unweight` (with X under `upright`): the floater. */
 snap:.6,unweight:.72,upright:.4,
 /** Right stick across with the left stick idle leans the board this much (the shoulders lead). */
 lean:.35,
 /** The left stick's rail response: |stick|^railCurve (1 linear; under 1, part-way over turns harder). */
 railCurve:.6,
 /** The right stick up past this (of full) starts going light on the tail. */
 unweightFrom:.45,
 /** In the air: the right stick past `grab` grabs; the left stick's spin scale. */
 grab:.45,spin:.65,
 /** R2 past this grabs the rail. */
 railGrab:.5,
} as const;

type Pad={axes:readonly number[];buttons:readonly {pressed:boolean;value:number}[]};
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
/** The classic dead zone and response curve (surf-gamepad.ts stickAxis), repeated so this stays a leaf module. */
function axis(value=0){
 if(!Number.isFinite(value))return 0;
 const magnitude=Math.min(1,Math.abs(value));
 return magnitude<=.15?0:Math.sign(value)*Math.pow((magnitude-.15)/.85,1.3);
}

/** The body's intent from the two sticks (screen space: right stick X with the left's sign is into the turn). */
export function puristBody(lx:number,rx:number,ry:number){
 const P=PURIST_PAD,turning=Math.abs(lx)>P.turning;
 const into=turning&&Math.sign(rx)===Math.sign(lx)?Math.abs(rx):0;
 const against=turning&&Math.sign(rx)===-Math.sign(lx)?Math.abs(rx):0;
 return {
  power:clamp((into-P.powerFrom)/(P.powerFull-P.powerFrom)),
  snap:against>P.snap,
  unweight:-ry>P.unweight&&Math.abs(rx)<P.upright,
  compress:clamp(ry),
  lean:turning?0:-rx*P.lean,
 };
}

/** `armThrow`: the arm throw pressed this read (L1 / R1's rising edge, screen space: R1 to the right, -1, as the rail;
 * the gamepad keeps the edges). */
export function puristPadRead(pad:Pad,airborne:boolean,_now=0,inTube=false,armThrow=0){
 const P=PURIST_PAD;
 const button=(n:number)=>!!pad.buttons[n]?.pressed,analog=(n:number)=>clamp(Number.isFinite(pad.buttons[n]?.value)?pad.buttons[n].value:0);
 const lx=axis(pad.axes[0]),ly=axis(pad.axes[1]),rx=axis(pad.axes[2]),ry=axis(pad.axes[3]);
 const cross=button(0),circle=button(1),leftDrag=button(4)?1:0,rightDrag=button(5)?1:0;
 const exertion=Math.min(1,Math.hypot(rx,ry));
 const trick=selectAirTrick(false,0,0);
 if(airborne){
  // In the air: the left stick turns him (capped by purist-mode.ts puristAirSpin), the right stick grabs and tweaks.
  const directed=Math.hypot(rx,ry)>P.grab,sector=Math.round(Math.atan2(ry,rx)/(Math.PI/4));
  const aerialGrab=directed?selectAerialGrab(true,Math.round(Math.cos(sector*Math.PI/4)),Math.round(Math.sin(sector*Math.PI/4))):null;
  const airSpin=lx*P.spin;
  return {active:true,rail:airSpin,airSpin,twist:0,stamp:0,unweight:0,armThrow:0,foreAft:0,stall:0,drive:0,crouch:Math.max(analog(6),clamp(ry)*.6),power:0,grab:0,triangle:0,
   aerial:cross,aerialGrab,trick,poseChord:null,leftDrag:0,rightDrag:0,armDrag:0,boost:false,pump:0,turnIntensity:exertion,weight:ry,
   status:`Control B · air · turn ${Math.round(airSpin/P.spin*100)}%${aerialGrab?' · '+aerialGrab.toUpperCase():''}`};
 }
 const body=puristBody(lx,rx,ry);
 // The dynamic body (purist-mode.ts PuristBodyInput, in the rail's sense): the right stick across twists the shoulders,
 // up goes light on the tail, R2 stamps it; L1 / R1 throw the arms (in the tube they are the hand drags). No canned
 // lip move rides on the sticks: the board does what the body and the fins do (the floater, at a section's lip, aside).
 // (Going light is the right stick pushed up on purpose: a diagonal push into a turn that drifts up doesn't loosen the fins.)
 // (The left stick's rail on a curve: part-way over is already a committed turn, not a lazy deep one; PURIST_PAD.railCurve.)
 const rail=clamp(-Math.sign(lx)*Math.pow(Math.abs(lx),P.railCurve),-1,1),foreAft=ly,twist=-rx,stamp=analog(7),unweight=clamp((-ry-P.unweightFrom)/(1-P.unweightFrom))*(Math.abs(rx)>-ry*1.2?.5:1);
 // (L2 or Circle grab the rail, only in the tube for now: the pigdog.)
 const grab=inTube&&(circle||analog(6)>=P.railGrab)?1:0;
 return {active:rail!==0||foreAft!==0||exertion>0||grab>0||cross||leftDrag>0||rightDrag>0||stamp>0,
  rail,airSpin:0,twist,stamp,unweight,armThrow:inTube?0:armThrow,foreAft,stall:Math.max(0,foreAft),drive:Math.max(0,-foreAft),crouch:inTube?Math.max(body.compress,analog(6)):body.compress,
  power:body.power,grab,triangle:body.unweight?1:0,aerial:cross,aerialGrab:null,trick,poseChord:null,
  leftDrag:inTube?leftDrag:0,rightDrag:inTube?rightDrag:0,armDrag:inTube?Math.max(leftDrag,rightDrag):0,boost:false,pump:0,turnIntensity:exertion,weight:ry,
  status:`Control B · rail ${Math.round(rail*100)}% · twist ${Math.round(twist*100)}% · light ${Math.round(unweight*100)}% · stamp ${Math.round(stamp*100)}%${armThrow?' · ARM THROW':''}${grab?' · RAIL GRAB':''}${cross?' · AIR LOADED':''}`};
}
