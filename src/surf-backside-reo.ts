import {faceContact} from './surf-contact';
import {resetLipCarve} from './surf-lip-carve';
import type {WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
import type {TailFlairState} from './surf-tail-flair';
import type {SquareArcMeterState} from './surf-arc-meter';
import {HOLD_GAUGES,gaugeBar,gaugeProgress,gradeHold,type HoldGrade} from './surf-hold-gauge';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));

/** Backside re-entry ("reo"), from the player's clips and notes (Oct 2026).
 * A big heel-side bottom turn with his eyes on the apex of the lip, a vertical
 * climb, then the hit: he stabs the board up into the lip and whips it round
 * on the front foot, the nose swinging 12 -> 3 -> 6 o'clock with full power and
 * the tail ripping free out of the top in a burst of spray. The lip then holds
 * him for a moment (the hang). The spin carries on through the hang, further
 * while he keeps pushing the tail (up to a quarter turn past 180 deg, the nose
 * back toward the pocket), or he can steer it back toward the line. Then the
 * board releases and he drops straight back down the face with the heading he
 * has: no more rotation once he is unhung (in real life that is a wipeout).
 *
 * Wave-local heading: 0 down the line, +pi/2 straight up the face. The hit
 * always turns the top-turn way (heading decreasing). */
export const REO={
 /** Seconds for the hit. In the clips the nose is past 90 deg in ~.13 s and
  * pointing down the face by ~.4 s. */
 pivot:.4,
 /** Swing rate off the lip, and the spin still left at the end of the hit
  * (both as multiples of the hit's mean rate): the board is still turning as
  * the lip catches it. */
 whip:1.6,carrySpin:.35,
 /** Where the hit's swing ends, short of straight down the face (rad); the
  * spin carried into the hang takes it round the rest. */
 hitShort:.3,
 /** Highest point on the face during the hit: just under the crest (2/7)... */
 peakU:.27,
 /** ...and never where the face has turned over: the lip is the highest point
  * whose face still looks up and out (normal y at least this, ~78 deg steep). */
 lipNormal:.2,
 /** Share of the hit spent stabbing up into the lip, and how far (u) past the
  * lip line the board's stab reaches into it. */
 stab:.35,stabInto:.008,
 /** The hang: held in the lip at least hangMin s, up to hangMax while he keeps
  * pushing or steering; the carried spin dies away over spinFade s. Triangle
  * still held keeps the tail sliding in it (the tailslide's gauge,
  * HOLD_GAUGES.tailslide: let go after REO.pivot + hangMin is mid-perfect);
  * let go, he drops as soon as it has hung tapHang s. */
 hangMin:.22,hangMax:.6,spinFade:.1,tapHang:.12,
 /** Hung on in the lip into the gauge's late sloppy and Lame, the board stalls:
  * the drop lands up to this share slower (all of it by the Lame point). */
 overHold:.25,
 /** Stick past which he pushes the tail on round (top-turn way) or pulls it back. */
 push:.5,
 /** The push: at most a quarter turn past 6 o'clock, at up to this rate (rad/s). */
 extraMax:Math.PI/2,slideRate:4.5,
 /** Steering back toward the face while hung turns the nose back toward the
  * line at this rate (rad/s), no further than exitLine (rad) from straight down. */
 realignRate:4,exitLine:.35,
 /** Extra hang (s) allowed while he is still steering the nose back. */
 realignHang:.35,
 /** Sideways skid (m/s) while he pushes the tail: a metre or so, never a skate. */
 skid:2.2,
 /** The drop: seconds from release to landing, speed (m/s) leaving the lip and
  * at least this at the landing, where on the face (u) it hands back to the
  * ride, and the bank it lands on. */
 recover:.3,dropSpeed:3,landSpeed:11,dropU:.215,exitBank:.06,
 /** Share of the board's sideways aim the drop follows (the rest is straight down). */
 dropFollow:.5,
};
/** Steering into the top turn at least this hard at the lip starts a reo. */
export const REO_RAIL=-.3;
/** The backside tailslide's hold, graded so far (as it would be let go now). */
export const tailslideGrade=(f:TailFlairState):HoldGrade=>f.timing==='lame'?'lame':f.letGo&&f.timing&&f.timing!=='spun'?f.timing:gradeHold(HOLD_GAUGES.tailslide,f.held??0);
/** The backside tailslide's hold gauge for the HUD (surf-score-hud.ts): live while Triangle is held, then its result. */
export function tailslideHoldMeter(f:TailFlairState):SquareArcMeterState{
 const G=HOLD_GAUGES.tailslide,held=f.held??0,moving=f.mode==='reo'&&f.phase!=='landed'&&f.phase!=='idle',active=moving&&!f.letGo;
 return {active,released:moving&&!!f.letGo,arc:0,degrees:0,progress:gaugeProgress(G,held),targetProgress:gaugeProgress(G,(G.perfect[0]+G.perfect[1])/2),eligible:active,
  timing:moving?tailslideGrade(f):null,kind:'tailslide',readout:`${held.toFixed(2)} s`,bar:gaugeBar(G),at:gaugeProgress(G,held)};
}

/** The lip the rider hits on this slice of wave: the highest face height (u),
 * at most REO.peakU, still facing up and out. On a hollow wave that is where
 * the face turns vertical under the pitching lip, well below the crest. */
export function reoLipU(x:number,time:number,s:WaveSettings,from=.22){
 let u=Math.min(from,REO.peakU);
 for(let k=u+.004;k<=REO.peakU+1e-9;k+=.004){if(faceContact(x,k,time,s).normal.y<REO.lipNormal)break;u=k;}
 return u;
}
/** 0-1 how vertical the approach was: 1 at 12 o'clock, 0 at the snap limit
 * (climbing at ~41 deg off vertical). A straighter hit throws more tail. */
export function reoVerticality(course:number){return clamp(1-Math.abs(angle(course-Math.PI/2))/.72,0,1);}
/** Share of the hit's swing done at progress g (0-1): a cubic leaving the lip
 * at REO.whip times the mean rate and ending at REO.carrySpin times it. */
export function reoSwing(g:number){g=clamp(g,0,1);const s=REO.whip,e=REO.carrySpin;return s*g+(3-2*s-e)*g*g+(s+e-2)*g*g*g;}

/** The BacksideReo clip timeline, s: the hit (pivot), then the drop and
 * landing. Through the hang the hit's last pose holds while the hung pose
 * (BacksideReoSlide: weight over the front foot, back leg on the tail) blends
 * in, more the further he pushes; it eases out again as he drops. */
export const REO_CLIP={pivot:REO.pivot,recover:.45};
const hangPose=(f:TailFlairState)=>smooth(f.slideTime/.1)*(.55+.45*clamp((f.extra??0)/REO.extraMax,0,1));
export function backsideReoClip(f:TailFlairState){
 if(f.phase==='pivot')return {time:clamp(f.time,0,REO.pivot),slide:0};
 if(f.phase==='slide')return {time:REO.pivot,slide:hangPose(f)};
 const r=f.phase==='reentry'?clamp(f.time/REO.recover,0,1):1;
 return {time:REO.pivot+REO_CLIP.recover*r,slide:(f.hangPose??0)*(1-smooth(r/.6))};
}

/** 0-1 impact of the hit: up as the tail rips free through the lip, gone by
 * the time the nose points down (drives the slow-motion accent and camera jolt). */
export function reoImpact(f:TailFlairState){
 if(f.phase!=='pivot')return 0;
 const g=f.time/REO.pivot;return smooth(g/.12)*(1-smooth((g-.35)/.3))*(.6+.4*(f.quality??1));
}
/** The reo's spray: load (x fan) for the droplets off the tail, how much of the
 * lip-fan throw they get, and the share of load and fan the see-through sheet
 * gets. A hard vertical hit explodes: full lip-fan droplets thrown high into
 * the sky; the sheet stays light (strong, it read as a flat pane of water). */
export const REO_SPRAY={load:2.3,dropletFan:1,sheetLoad:.5,sheetFan:.4,
 /** Fan of the splash as the rail lands back on the face. */landing:.45,
 /** Droplet launch speed (m/s, x fan) off the tail: the board barely moves, the tail whips. */throwSpeed:13,
 /** Share of fine mist, and the emission rate: both low, or the droplets pile up
  * round the near-still board as a cotton-wool cloud. */mist:.06,density:.4,
 /** The reo's fan goes straight up into the sky (no lean back toward the pocket). */aimBack:0,
 /** Droplets a little whiter than a carve's, hanging a little longer (SNAP_RELEASE_SPRAY). */whiten:.4,linger:1.15,
 /** No continuous wall: the reo's fan is thrown up into the sky. */wall:0,dropletSize:1,
 /** The thrown mass (surf-spray-cloud.ts, as the frontside snap's): streaky splashes swept round with the tail, this
  * strength per unit of fan. The droplets and sheet above keep their full-fan look past a fan of 1; only this grows. */
 cloud:1,
 /** The tail's arm (m) from the pivot under the front foot: its sweep speed is this times the spin. */tailArm:.85,
 /** Held in the lip with no push the tail still skids round at this spin (rad/s) for the throw, and every throw is
  * lifted this much (m/s) up the face: the fan arcs up over the lip toward the shoulder, never a column on the spot. */
 holdSpin:2.5,lift:6,
 /** The rip as the tail tears free: this much over the hold's throw. */rip:.3,
 /** Driven round through the hold, the throw grows by up to `hard` with the spin (a full push, REO.slideRate) and by
  * up to `far` with how far the tail has gone past 6 o'clock (REO.extraMax). */hard:.45,far:.6,
 /** The release: as the tail lets go of the lip the throw bursts this much over the hold's, (.4-1)x by how far it
  * was driven round, fading over burstTime s and gone by twice that (a pop off the lip, long before the landing). */
 burst:1.5,burstTime:.12};
/** The tail's throw (no landing splash): the rip as the tail breaks free over the lip, a steady throw on through the
 * Triangle hold that grows the harder and further the tail is driven round (`spin`, the board's spin now, rad/s),
 * then a burst as the tail lets go and he drops. A straighter hit throws more. */
function reoThrow(f:TailFlairState,spin:number){
 const P=REO_SPRAY,q=.7+.3*(f.quality??1),far=clamp((f.extra??0)/REO.extraMax,0,1);
 // The explosion as the tail rips free (a vertical hit is quality 1), then the
 // throw keeps feeding while the tail comes round.
 if(f.phase==='pivot')return q*(1+P.rip)*smooth(f.weight/.2)*(1-.2*smooth((f.weight-.8)/.2));
 // Hung in the lip the tail keeps throwing water, more the harder and further he drives it round.
 if(f.phase==='slide')return q*(.55+.45*Math.exp(-f.slideTime/.15)+P.hard*clamp(Math.abs(spin)/REO.slideRate,0,1)+P.far*far);
 // The tail lets go: a burst off the lip as he drops, bigger the further it was driven.
 if(f.phase==='reentry')return q*(.6+P.far*far+P.burst*(.4+.6*far))*Math.exp(-f.time/P.burstTime)*(1-smooth(f.time/(2*P.burstTime)));
 return 0;
}
/** 0-2.4 spray fan for the droplets and sheet: the tail's throw (reoThrow), then the rail slapping back in on the landing. */
export function backsideReoFan(f:TailFlairState,spin=0){
 const landing=f.phase==='reentry'?(.7+.3*(f.quality??1))*REO_SPRAY.landing*smooth((f.time/REO.recover-.72)/.2):0;
 return reoThrow(f,spin)+landing;
}
/** Strength of the reo's thrown mass (surf-spray-cloud.ts): the tail's throw alone, no landing splash. */
export const backsideReoCloud=(f:TailFlairState,spin=0)=>reoThrow(f,spin)*REO_SPRAY.cloud;
/** One step of the reo. The carrier is kinematic like the other lip moves:
 * heading and face height follow the move. The fins hold through the hit, so
 * it is a stab and a spin almost on the spot (only the climb's own sideways
 * speed, or a short skid while he pushes the tail, moves it along the lip);
 * the lip holds him for a moment, then he drops hard back down the face along
 * the heading he has, gathering speed into the landing. */
export function stepBacksideReo(m:DynamicRide,f:TailFlairState,rail:number,dt:number,time:number,s:WaveSettings){
 const before=m.heading,quality=f.quality??1,down=-Math.PI/2;
 const push=smooth((-rail-.3)/(REO.push-.3+.2)),back=smooth((rail-.3)/(REO.push-.3+.2));
 // The board releases: heading locked from here to the landing.
 const release=()=>{f.phase='reentry';f.time=0;f.exitHeading=m.heading;f.entryU=m.u;f.returnWeight=f.weight;f.hangPose=hangPose(f);};
 // The tailslide's Triangle hold (HOLD_GAUGES.tailslide), from the hit: graded as it is let go (Lame held past the
 // last sloppy); at the gauge's end he lets it go himself.
 const G=HOLD_GAUGES.tailslide;
 if(!f.letGo&&(f.phase==='pivot'||f.phase==='slide')){
  if(m.triangle&&(f.held??0)<G.max)f.held=(f.held??0)+dt;else{f.letGo=true;f.timing=gradeHold(G,f.held??0);}
  if(!f.letGo&&(f.held??0)>=G.lame)f.timing='lame';
 }
 let along=0,across=0;
 if(f.phase==='pivot'){
  const g=clamp(f.time/REO.pivot,0,1),swing=reoSwing(g),stab=1-(1-clamp(g/REO.stab,0,1))**2;
  m.heading=angle(f.entryHeading-(f.sweep??Math.PI)*swing);
  // Stab up into the lip with the climb's own momentum and spin round on the
  // front foot in it; a pitching lip carries him down sooner.
  const lip=Math.max(f.entryU-.01,reoLipU(m.x,time,s,f.entryU-.01));
  const peak=Math.min(REO.peakU,lip+REO.stabInto,f.entryU+(REO.peakU-f.entryU)*(.5+.5*quality));
  m.u=f.entryU+(peak-f.entryU)*stab;
  // The fins hold: only the little sideways momentum the climb had carries on.
  along=(f.carry??0)*(1-.6*g);across=f.entrySpeed*Math.sin(f.travel??Math.PI/2)*(1-stab);
  // The tail breaks free once the nose is past ~60 deg round and the tail is
  // swinging up over the lip.
  f.weight=smooth((swing-.3)/.5);
  if(f.time>=REO.pivot){
   // Hung in the lip: carry on from the hit's end with its spin (heading kept
   // unwrapped in entryHeading through the hang).
   f.phase='slide';f.time=0;f.entryU=m.u;f.entryHeading=down+REO.hitShort;m.heading=f.entryHeading;
   f.spin=REO.carrySpin*(f.sweep??Math.PI)/REO.pivot;
  }
 }else if(f.phase==='slide'){
  f.slideTime+=dt;f.controlSum+=dt;
  const past=down-f.entryHeading;
  // The spin carried off the lip dies away; pushing drives the tail on round,
  // steering back toward the face turns the nose back toward the line.
  let rate=-(f.spin??0)*Math.exp(-f.slideTime/REO.spinFade);
  if(push>0&&past<REO.extraMax)rate=Math.min(rate,-REO.slideRate*push*Math.pow(clamp(1-past/REO.extraMax,0,1),.6));
  if(back>0)rate=Math.max(rate,REO.realignRate*back);
  let next=f.entryHeading+rate*dt;
  if(rate>0)next=Math.max(f.entryHeading,Math.min(next,down+REO.exitLine));else next=Math.max(next,down-REO.extraMax);
  f.entryHeading=next;m.heading=angle(next);f.extra=Math.max(0,down-next);
  // Held up in the lip (carried a touch higher by it); pushing skids the tail a little.
  m.u=f.entryU+.003*smooth(f.slideTime/.15)-.012*push*smooth(f.slideTime/.4);
  along=.4+REO.skid*push*(1-.5*clamp(f.slideTime/REO.hangMax,0,1));
  f.weight=1;
  const pushing=push>.05&&f.extra<REO.extraMax-1e-3,steering=back>.05&&next<down+REO.exitLine-1e-3;
  // Triangle still held, the tail slides on in the lip; let go, he drops once it has hung a moment. Pulling a big
  // push back toward the line keeps him hung a little longer.
  if(f.letGo&&(f.slideTime>=REO.hangMax+(steering?REO.realignHang:0)||f.slideTime>=REO.tapHang&&!pushing&&!steering))release();
 }else if(f.phase==='reentry'){
  const r=clamp(f.time/REO.recover,0,1);
  // Dropping: slow off the top and fast into the landing, no more rotation.
  m.heading=f.exitHeading;
  m.u=f.entryU+(REO.dropU-f.entryU)*Math.pow(r,1.6);
  // (Hung on in the lip past the gauge's late good, it stalled: a slower landing.)
  const stall=1-REO.overHold*clamp(((f.held??0)-G.late)/(G.lame-G.late),0,1);
  const v=REO.dropSpeed+(Math.max(REO.landSpeed,f.entrySpeed*.95)*stall-REO.dropSpeed)*Math.pow(r,1.2);
  // Falling, so mostly straight down the face; only part of the way the nose
  // points carries sideways (an over-rotated board drops, it doesn't skate).
  const sideways=REO.dropFollow*Math.cos(f.exitHeading);
  along=v*sideways;across=-v*Math.sqrt(1-sideways*sideways);
  f.weight=f.returnWeight*(1-smooth(r/.7));
  if(r>=1){f.phase='landed';f.weight=0;}
 }
 // The board frame (surf-backside-reo-frame.ts) lifts the free tail clear of the lip.
 f.pitch=0;f.heading=m.heading;f.exposure=0;
 if(m.lipCarve.active)resetLipCarve(m.lipCarve);
 m.velocityAlong=along;m.velocityAcross=across;m.speed=Math.hypot(along,across);
 m.course=Math.atan2(across,along);
 const c=faceContact(m.x,m.u,time,s);m.x+=c.along.x*m.velocityAlong*dt;
 // The toe rail (the top-turn rail, negative bank) through the hit, flatter
 // hung in the lip, then flattening out to land.
 const set=f.phase==='reentry'?smooth(clamp(f.time/REO.recover,0,1)):f.phase==='landed'?1:0;
 m.bank=f.phase==='slide'?-.18:f.phase==='pivot'?-.38:-.18*(1-set)+REO.exitBank*set;
 m.lean=m.bank*1.45;
 // Compressed into the hit, folded hung in the lip, and slammed down by the landing.
 m.compression=f.phase==='pivot'?.72+.2*f.weight:f.phase==='slide'?.9:f.phase==='landed'?.95:.8+.15*set;
 m.rearLoad=f.phase==='slide'?.85+.05*push:f.phase==='pivot'?.85:.85-.3*set;
 m.pressure=rail;m.power=0;m.grab=0;m.pigdog=false;
 m.yawRate=f.phase==='landed'||f.phase==='reentry'?0:angle(m.heading-before)/dt;
 m.gripUsage=.65;m.slipTime=0;m.recovery=m.u>.255?'lip':'face';
 m.age+=dt;m.distance+=m.speed*dt;
 // Wake foam stays light while he is hung there: stations stacked on one spot
 // piled into a cotton-wool blob (the spray systems carry the throw).
 const last=m.path.at(-1);if(!last||m.age-last.age>=.06){m.path.push({x:m.x,u:m.u,age:m.age,bank:m.bank,speed:m.speed,spray:f.phase==='reentry'?.45*set:.15});if(m.path.length>128)m.path.shift();}
 return true;
}
