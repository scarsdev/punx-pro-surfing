import {CLOSEOUTS,closeoutAhead,breakPeelTime,breakProgress,sampleBreak} from './break-profile';
import {barrelDimensions,localWaveSettings,localWavePitch,peelPosition,waveLifecycle,smooth,type WaveSettings} from './wave';
import type {DynamicRide} from './surf-dynamics';
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export const hasBarrelLine=(s:WaveSettings)=>!s.secret&&(s.profile?.id==='teahupoo'||s.profile?.id==='desert-point'||s.profile?.id==='skeleton-bay');
// Keep the selected takeoff position; bring the throwing lip twelve metres
// closer by choosing its initial phase, rather than moving the rider down-break.
export function barrelEntryTime(time:number,s:WaveSettings){
 if(!hasBarrelLine(s)||!s.profile)return time;
 const wave=waveLifecycle(time,s),peel=peelPosition(wave.peelTime,s);
 return time+breakPeelTime(s.profile,peel+12,s.speed)-wave.peelTime;
}
export const createBarrelLine=()=>({strength:0,u:null as number|null});
/** In the tube the stick moves the held line up or down the face (face u per second at full rail)
 * instead of releasing it. In there the board runs at the peel's pace (~4 m/s at Snapper), far too slow
 * for its rail to climb or to hold against gravity: releasing the line dropped every steering rider,
 * whichever way they steered, down the face into the landing lip. The band keeps the line on the face
 * the tube covers: its low end is a metre or so above that landing, its high end under the lip. With a
 * closeout coming (CLOSEOUTS.warn) a deliberate turn lets go again, to straighten out or kick out. */
export const TUBE_LINE_RATE=.05,TUBE_LINE_MIN=.165,TUBE_LINE_MAX=.245;

/** Tail stalls and tube drive hold the chosen face line on every break. Forces
 * are bounded and positions are never snapped. The dedicated tube presets
 * also settle a neutral approach. A deliberate stall settles the drop, then
 * remembers the chosen face height. Deliberate turns immediately release it,
 * except in the tube, where the rail raises or lowers it (TUBE_LINE_RATE).
 * This is game-feel tuning, not a measured model of moving-water momentum. */
export function stepBarrelLine(m:DynamicRide,dt:number,time:number,s:WaveSettings,rail:number,power:number,airHeld:boolean,
 alongBefore:number,acrossBefore:number,alongX:number,acrossX:number,tx:number,faceScale:number,braking:boolean,driving:boolean){
 const line=m.barrelLine;
 const controlled=braking||driving;
 const skeleton=s.profile?.id==='skeleton-bay'&&!s.secret;
 // Every dedicated tube break (Teahupoo, Desert Point, Skeleton) carries the
 // real pop-up's line from the moment the rider stands.
 const tube=hasBarrelLine(s),fresh=tube&&m.takeoff?.phase==='riding'&&m.barrel.completed===0;
 if(!hasBarrelLine(s)&&!controlled&&!m.barrel.inside){line.strength=0;line.u=null;return;}
 const local=localWaveSettings(s,m.x);
 const peel=peelPosition(waveLifecycle(time,s).peelTime,s),distance=peel-m.x;
 // In the tube the rail steers the line (below); elsewhere, or with a closeout about to shut the tube, a
 // deliberate turn releases it. (A board that has lost its planing pace with nothing held still loses the
 // line, and slides out below the cover.)
 const tubeSteer=m.barrel.inside&&!(s.profile&&!s.secret&&closeoutAhead(s.profile,peel)<CLOSEOUTS.warn);
 const eligible=m.aerial.phase==='grounded'&&(!airHeld||m.barrel.inside)&&power<.1
  // (A fresh pop-up's line holds before the wave has finished breaking: a big swell's fuller shoulder, wave.ts
  // SHOULDER_FULL, catches a paddler far ahead of the curl earlier, and waiting for .96 let them slide onto the flats.)
  &&local.hollow>.15&&(fresh||waveLifecycle(time,s).breaking>.96)
  // A fresh drop overshoots low; the line catches it there and carves back up (the bottom turn).
  &&m.u>(fresh&&line.u!==null?.085:.155)&&m.u<.25&&Math.abs(m.heading)<(fresh?1.4:.85)&&m.velocityAlong>(controlled||(skeleton||fresh)&&(m.barrel.inside||line.u!==null)?(fresh&&!skeleton?-2.5:-.25):3)
  // A real pop-up lands ahead of the peeling lip. Support its chosen face line
  // immediately, before the old 24 m proximity gate lets it slide onto the flats.
  &&(distance> -24||fresh)&&distance<barrelDimensions(s,m.x).closure+(m.barrel.inside?barrelDimensions(s,m.x).closureLength*.45:0);
 const input=tubeSteer?1:1-smooth(.08,.35,Math.abs(rail));
 // (A blowout's blast spits the rider forward level on their line: a stall still holds it.)
 if(!eligible||input<=0){line.strength=0;line.u=null;return;}
 // Skeleton's round tube needs a low trim on the curved floor. Capturing
 // the pop-up's .205 line held the rider almost halfway up its vertical wall.
 // This is a force target: the board descends continuously and rail input
 // still releases the support immediately.
 if(line.u===null)line.u=skeleton?clamp(m.u,.166,.174):m.u>.21?.192:clamp(m.u,.175,.205);
 if(tubeSteer)line.u=clamp(line.u+clamp(rail,-1,1)*TUBE_LINE_RATE*dt,Math.min(line.u,TUBE_LINE_MIN),Math.max(line.u,TUBE_LINE_MAX));
 line.strength+=(1-line.strength)*(1-Math.exp(-dt/.16));
 const weight=line.strength*input;
 // Convert desired face height into tangent velocity using the same Jacobian
 // as the ride solver, so growing/steepening sections keep the chosen line.
 const targetAcross=clamp((line.u-m.u)*faceScale*3,-3,3);
 const acrossAcceleration=clamp((targetAcross-acrossBefore)*7,-14,14);
 m.velocityAcross+=(acrossBefore+acrossAcceleration*dt-m.velocityAcross)*weight;
 const targetHeading=Math.atan2(targetAcross,Math.max(4,m.velocityAlong));
 m.yawRate*=Math.exp(-10*weight*dt);
 m.heading+=(targetHeading-m.heading)*(1-Math.exp(-6*weight*dt));
 // Approach trim remains separate from the tail brake. Skeleton's released
 // in-tube trim is applied after drag by stepBarrelTrim below.
 if(hasBarrelLine(s)&&!(s.profile?.id==='skeleton-bay'&&braking)&&!driving&&!m.barrel.inside&&m.barrel.completed===0){
  const tubeWeight=smooth(.4,.8,local.hollow)*smooth(.45,.8,localWavePitch(s,m.x));
  const peelNext=peelPosition(waveLifecycle(time+.04,s).peelTime,s);
  const rate=(peelNext-peel)/.04;
  // Teahupoo / Desert Point: a hands-off rider holds the line and the throwing
  // lip comes to them (racing it takes Up / drive); Skeleton keeps its glide.
  const wait=fresh&&!skeleton;
  const targetX=rate+clamp((distance-5)*.65,wait?-rate:-4,4);
  const crossX=(acrossX-tx/faceScale)*m.velocityAcross;
  // Far out in front, the waiting rider slips back toward the curl (a stall
  // into the pocket); within ten metres they settle and let the lip arrive.
  const targetAlong=clamp((targetX-crossX)/Math.max(.4,alongX),wait?(distance< -10?-1.5:.5):4,24);
  const acceleration=clamp((targetAlong-alongBefore)*3,-6,braking?0:6);
  const supported=alongBefore+acceleration*dt;
  m.velocityAlong+=((braking?Math.min(m.velocityAlong,supported):supported)-m.velocityAlong)*weight*tubeWeight;
 }
}

/** Skeleton's continuous tube carries a released, aligned board at the wave's
 * steady glide: the peel pace without this wave's surges (break-profile.ts
 * peelSurges). It once matched the instantaneous peel, so a hands-off rider
 * sat at one depth for the whole wave; now the lip races off and hangs back
 * and the rider has to drive or stall to stay in. Apply after water drag,
 * using a bounded acceleration from the previous velocity; no position, barrel
 * depth or collision is overridden. Down and Up relinquish this trim. */
export function stepBarrelTrim(m:DynamicRide,dt:number,time:number,s:WaveSettings,rail:number,alongBefore:number,
 alongX:number,acrossX:number,tx:number,faceScale:number,braking:boolean,driving:boolean){
 if(s.secret||s.profile?.id!=='skeleton-bay'||!m.barrel.inside||m.barrelLine.strength<=0||braking||driving||m.drive.push>.1||m.barrel.pumpBoost>0)return;
 const weight=m.barrelLine.strength*(1-smooth(.08,.35,Math.abs(rail)));
 const peel=peelPosition(waveLifecycle(time,s).peelTime,s);
 const rate=(peelPosition(waveLifecycle(time+.04,s).peelTime,s)-peel)/.04;
 // (A closeout shutting down at the peel is no speed to carry the rider at either.)
 const section=sampleBreak(s.profile,breakProgress(s.profile,peel));
 const glide=rate/((section.surge??1)*(1+(CLOSEOUTS.pace-1)*(section.closeout??0)));
 const crossX=(acrossX-tx/faceScale)*m.velocityAcross;
 const targetAlong=clamp((glide-crossX)/Math.max(.4,alongX),0,24);
 const acceleration=clamp((targetAlong-alongBefore)*4,-6,8);
 m.velocityAlong+=(alongBefore+acceleration*dt-m.velocityAlong)*weight;
}
