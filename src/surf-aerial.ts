import {PLAIN_AIR,airProfile,airTimeToDrop,profiledLandingSpeed,profiledLaunchSpeed,stepAirVertical,type AirProfile} from './air-gravity';
import {resolveSessionWaveSettings} from './wave';
import {riderHandling,landingLimitDeg,hardLandingLimit,airTimeScale,airFloat} from './rider-upgrades';
import {createAirWindup,stepAirWindup,launchAirWindup,resetAirWindup,preparedAirSpinRate,type AirWindup} from './surf-air-windup';
import {createAirCarry,beginAirCarry,airCarryVelocity,SECTION_LANDING,type AirCarryState} from './surf-air-carry';
import {lineSectionKind,shoalExtent} from './line-sections';
import {poolWedgeRamp} from './wave-pool-wedge';
import {teahupooAirSection,perfectFinishCatch} from './surf-teahupoo-finish';
import {authoredRideOrientation} from './surf-authored-frame';
import {Vector3,Quaternion,Matrix4,Euler,MathUtils} from 'three';
import {faceContact,FACE_MAX} from './surf-contact';
import {sweptBarrelLipContact,sweptBoardLipCrossing} from './surf-water-contact';
import {checkBarrelLipCollision} from './surf-barrel';
import {crestStretchAt,sampleTravellingWave,barrelDimensions,breakDistance,breakFrontAt,peelPosition,sectionAhead,sectionFrontX,waveLifecycle,localWaveSettings,localWavePitch,type WaveSettings} from './wave';
import {AERIAL_GRAB_TIMING,createAerialGrab,stepAerialGrab,grabLabel,type AerialGrabState,type AerialGrabId} from './surf-aerial-grabs';
import type {DynamicRide} from './surf-dynamics';
import {superAirAtLaunch,flowSuperAirReward,superAirGradeLift,superAirAirtimeScale,superAirPointMultiplier,type SuperAirReward} from './surf-super-air';
import {AIR_TRICKS,isExitAir,type AirTrickId,bufferAirTrick,createAirTrick,stepAirTrick,airTrickReady,airMoveLabel,airTrickLandingAlignment,type AirMove,type AirTrickState,type AirTrickInput,type AirCatchMode,airReverseLanding,airReverseLandingAngle,AIR_REVERSE} from './surf-air-tricks';
import {airTrickRotation,airTrickPivotOffset,airTrickExitYaw} from './surf-air-trick-transform';
import {airTrickPace} from './air-trick-pace';
import {superWedgeArmed,superWedgeFlight,sampleSuperWedgeFlight,SUPER_WEDGE,type SuperWedgeFlight} from './super-wedge';

type Vec=[number,number,number];type Quat=[number,number,number,number];
/** A landing's speed along the face: at most `over` times the take-off speed (and never capped below `floor` m/s). */
export const AIR_LANDING_SPEED={over:1.1,floor:8};
export interface AerialState {
 carry:AirCarryState;
 windup:AirWindup;
 /** Cross-wave flights query the receiving face instead of the original lip. */
 transfer?:'hidden'|'return';
 /** Board speed at take-off (m/s): a landing keeps at most a little more than this (AIR_LANDING_SPEED). */
 launchSpeed?:number;
 mermaidGrace?:boolean;
 /** A Super Wedge flight across the bay past the Rock (super-wedge.ts); it owns the trajectory and the splashdown. */
 wedge?:SuperWedgeFlight;
 returnArc?:{points:[Vec,Vec,Vec,Vec];duration:number;catch?:{start:number;points:[Vec,Vec,Vec,Vec]}};
 transferDrift?:{points:[number,number,number,number];duration:number;startTime:number};
 phase:'grounded'|'launch'|'flight'|'landing'|'wipeout';grab:AerialGrabState;landingAssist:number;groundGrabBlocked:boolean;time:number;flightTime:number;
 /** How much harder a section down the line or the pool's wedge launched this air (line-sections.ts `launch`,
  * wave-pool-wedge.ts; 1 off the lip): it flies that much longer before it counts as having missed the face. */
 launchLift?:number;
 charge:number;armed:boolean;wasHeld:boolean;releaseBuffer:number;releaseCharge:number;progress:number;spin:number;yaw:number;yawRate:number;launchYaw:number;launchVy:number;/** How much faster than the plain arc the shaped air left the lip, and comes down (its heavier fall): air-gravity.ts. */launchShape?:number;landShape?:number;/** The touchdown's impact as the plain arc would have hit (what landings are judged on). */judgedImpact?:number;
 position:Vec;velocity:Vec;orientation:Quat;launchOrientation:Quat;
 impact:number;height:number;lipU:number|null;
 /** The air's offset from its lip line across the crest, in the wave's own metres: in z it is this × the crest's
  * stretch where the board is (wave.ts crestStretchAt; 1 but where the crest bends round). */
 lipOffsetZ:number;landings:number;lastResult:string;failure:string;
 /** Scoring telemetry only: manual/coasting spin excludes automatic catch yaw. */
 scoringSpin:number;landingAngle:number;reverseLanding?:boolean;tailFirst?:boolean;/** An air reverse landed (airReverseLanding): which side he rode it on. */airReverse?:'Frontside'|'Backside';catchOrientation?:Quat;
 nextSuperAir:number;superAirReady:boolean;superAir:SuperAirReward|null;spentSuperWedges:string[];trick:AirTrickState;trickPivotOffset?:Vec;
 moves:AirMove[];remainingTime?:number;perfectLandingRequired?:boolean;finishAirLanded?:boolean;/** The exit he bailed with, ending the ride on purpose. */exitMove?:AirTrickId;carryAssisted?:boolean;/** Rocket/hang/fall gravity for this lip air (air-gravity.ts). */airProfile?:AirProfile;lipCrossing?:{position:Vec;normal:Vec;u:number;flightTime:number;touchdownTime?:number};pierceLip?:boolean;pierceTime?:number;pierceContact?:boolean;
 /** The last grounded launch check: the board's u then and the time its step ends, so a climb that overshoots the lip window within one step (held, or released on that step) still launches. */
 lipCheck?:{u:number;end:number};
}
export interface AerialControl {held:boolean;catchMode?:AirCatchMode;carryAssist?:boolean;spin?:number;tilt?:Quat;grab?:AerialGrabId|null;trick?:AirTrickInput}
const clamp=MathUtils.clamp,V=(a:Vec)=>new Vector3(...a),q=(a:Quat)=>new Quaternion(...a);
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const AIR_GRAVITY=9.81;
export function createAerialState():AerialState{return {windup:createAirWindup(),carry:createAirCarry(),phase:'grounded',grab:createAerialGrab(),landingAssist:0,groundGrabBlocked:false,time:0,flightTime:0,charge:0,armed:true,wasHeld:false,releaseBuffer:0,releaseCharge:0,progress:0,spin:0,scoringSpin:0,landingAngle:0,nextSuperAir:1,superAirReady:false,superAir:null,spentSuperWedges:[],trick:createAirTrick(),moves:[],yaw:0,yawRate:0,launchYaw:0,launchVy:0,position:[0,0,0],velocity:[0,0,0],orientation:[0,0,0,1],launchOrientation:[0,0,0,1],impact:0,height:0,lipU:null,lipOffsetZ:0,landings:0,lastResult:'',failure:'',pierceContact:false};}
export const isAirborne=(a:AerialState)=>a.phase==='launch'||a.phase==='flight'||a.phase==='wipeout';

/** Local velocity of the same animated surface point, including shoreward wave
 * travel. The constrained ride stores velocity relative to this moving face. */
export function wavePointVelocity(x:number,u:number,time:number,s:WaveSettings){
 const a=sampleTravellingWave(x,u,time+.002,s),b=sampleTravellingWave(x,u,time-.002,s);
 return new Vector3((a[0]-b[0])/.004,(a[1]-b[1])/.004,(a[2]-b[2])/.004);
}

/** Vertical query over the FRONT face only. A curled roof has a downward normal
 * and is never accepted as a landing. Multiple z roots are filtered explicitly. */
export function aerialSurface(x:number,z:number,time:number,s:WaveSettings){
 let found:ReturnType<typeof faceContact>|undefined;
 let lo=0,p=sampleTravellingWave(x,0,time,s);
 for(let i=1;i<=24;i++){
  const hi=FACE_MAX*i/24,next=sampleTravellingWave(x,hi,time,s);
  if((p[2]-z)*(next[2]-z)<=0){
   let a=lo,b=hi,za=p[2]-z;
   // (20 halvings: a full shoulder's broad, rounded top spreads a cell over metres (SHOULDER_FULL), and 16 left it
   // ~0.015 mm off the root.)
   for(let j=0;j<20;j++){const mid=(a+b)/2,zm=sampleTravellingWave(x,mid,time,s)[2]-z;if(za*zm<=0)b=mid;else{a=mid;za=zm;}}
   const c=faceContact(x,(a+b)/2,time,s);
   if(c.normal.y>.08&&(!found||c.position.y>found.position.y))found=c;
  }
  lo=hi;p=next;
 }
 return found;
}

/** The constrained air stays over its launch parameter, so its receiving root
 * is close to that lip point. A descending z bracket identifies the upward
 * front-face branch; a curled/ambiguous bracket uses the general roof-filtered
 * scan. Unknown trajectories must continue to use aerialSurface directly. */
export function aerialLipSurface(x:number,z:number,time:number,s:WaveSettings,lipU:number|null){
 const fallback=()=>aerialSurface(x,z,time,s);
 if(lipU===null||!Number.isFinite(lipU)||lipU<LIP_AIR_U.min||lipU>LIP_AIR_U.max)return fallback();
 let lo=lipU-.012,hi=Math.min(FACE_MAX,lipU+.012);
 const residual=(u:number)=>sampleTravellingWave(x,u,time,s)[2]-z;
 if(!(residual(lo)>=0&&residual(hi)<=0))return fallback();
 let u=lipU;
 for(let i=0;i<7;i++){
  const error=residual(u);
  if(Math.abs(error)<1e-8){
   // Keep the same branch admissibility as the full scan: a tiny folded pair
   // hidden inside one scan cell must not become a new landing in this path.
   const cell=FACE_MAX/24,edge=Math.floor(u/cell)*cell;
   if(!(residual(edge)>=0&&residual(Math.min(FACE_MAX,edge+cell))<=0))return fallback();
   const contact=faceContact(x,u,time,s);
   return contact.normal.y>.08?contact:fallback();
  }
  if(error>0)lo=u;else hi=u;
  const d=(residual(u+.0001)-residual(u-.0001))/.0002;
  if(!Number.isFinite(d)||d>=0)return fallback();
  const candidate=u-error/d;
  u=candidate>lo&&candidate<hi?candidate:(lo+hi)/2;
 }
 return fallback();
}

/** The face heights (u) a lip air leaves from: a timed release anywhere from min
 * to max, held X only from `held` up (the earlier part is left for the release). */
export const LIP_AIR_U={min:.235,held:.249,max:.255};
/** A section down the line pitching as you launch off it (line-sections.ts): how much more it projects you. */
export const SECTION_AIR={lift:1.18,
 /** The most down-line speed (m/s) its throw adds, to carry you over its whitewater onto the face beyond. */forward:6};
export function tryAerialLaunch(m:DynamicRide,held:boolean,dt:number,time:number,s:WaveSettings,tilt?:Quat,spin=0){
 s=resolveSessionWaveSettings(s);
 const a=m.aerial;if(a.phase!=='grounded'||dt<=0||!Number.isFinite(dt))return false;
 // A fast climb on a coarse step can carry the board past the top of the lip
 // window between two checks: across the whole held window, or on the very
 // check that registers a late release. Then it leaves from where the climb
 // entered its window this step (held from .249, released from .235), as a
 // finer step would have. Only the check one step back counts: skipped steps
 // (airs, tail flairs, the lip in a tube) leave a stale u that is not this climb.
 const last=a.lipCheck,swept=!!last&&Math.abs(last.end-time)<dt*.01&&last.u<=LIP_AIR_U.max&&m.u>LIP_AIR_U.max;
 const u=swept?Math.max(last.u,held?LIP_AIR_U.held:LIP_AIR_U.min):m.u;
 if(last){last.u=m.u;last.end=time+dt;}else a.lipCheck={u:m.u,end:time+dt};
 // Compression in a tube is a tuck/pump, never a roof launch. Query the
 // current water before stepBarrel runs so a first covered frame is protected
 // even when the previous frame's inside flag is still false.
 const wave=waveLifecycle(time,s),shape=barrelDimensions(s,m.x),distance=breakDistance(m.x,wave.peelTime,s);
 // A section down the line pitching ahead of the curl (line-sections.ts): until its lip lands it is the ramp
 // a rider hits to launch, not a roof over them.
 const sectionLip=distance<shape.contact&&!s.secret&&breakFrontAt(m.x,wave.peelTime,s).front!=='curl';
 const underRoof=!sectionLip&&wave.breaking>.96&&localWaveSettings(s,m.x).hollow>.15&&localWavePitch(s,m.x)>.7
  &&distance>=0&&distance<shape.closure+shape.closureLength*.45&&m.u>1/7&&m.u<2/7;
 if(m.barrel.inside||underRoof){
  a.charge=0;a.releaseCharge=0;a.releaseBuffer=0;a.wasHeld=false;a.armed=false;resetAirWindup(a.windup);
  return false;
 }
 const preparing=a.armed&&(held||a.wasHeld||a.releaseBuffer>0)&&u>=.18&&u<=LIP_AIR_U.max&&m.speed>=5&&m.velocityAcross>2&&Math.sin(m.heading)>.30;
 stepAirWindup(a.windup,spin,preparing,dt);
 // Leave the early lip window available for the release bonus. If Cross/Shift
 // is still loaded at the far end, carry the approach into a smaller basic air.
 const heldReward=a.superAirReady&&held&&a.armed?superAirAtLaunch({x:m.x,u,speed:m.speed,across:m.velocityAcross,heading:m.heading,course:m.course,charge:a.charge+dt,releaseAge:0},time,s,a.spentSuperWedges):null;
 const heldLaunch=held&&a.armed&&a.charge+dt>=.12&&(!!heldReward||u>=LIP_AIR_U.held);
 if(held){
  a.wasHeld=true;a.releaseBuffer=0;if(a.armed)a.charge=Math.min(.7,a.charge+dt);
  if(!heldLaunch)return false;
 }else{
  if(a.wasHeld&&a.armed&&a.charge>=.12){a.releaseBuffer=.18;a.releaseCharge=a.charge;}
  a.wasHeld=false;a.charge=0;if(!a.armed)a.armed=true;
  if(a.releaseBuffer<=0)return false;a.releaseBuffer=Math.max(0,a.releaseBuffer-dt);
 }
 // Launch before the front-face tangent curls into an underside. A jump key
 // on flat water or a stalled/broadside board cannot manufacture a lip air.
 const c=faceContact(m.x,u,time,s);
 if((!heldLaunch&&a.releaseCharge<.12)||u<LIP_AIR_U.min||u>LIP_AIR_U.max||m.speed<5||m.velocityAcross<2||Math.sin(m.heading)<.30||c.across.y<.55)return false;
 m.u=u; // A swept climb leaves the face where it entered the window.
 const tangent=c.along.clone().multiplyScalar(m.velocityAlong).addScaledVector(c.across,m.velocityAcross);
 const carry=wavePointVelocity(m.x,m.u,time,s);
 // KS-style projection rises above the lip. Preserve down-line carry, convert
 // upface drive into height, and add no beachward kick. The moving lip carries
 // the horizontal flight plane; vertical flight remains ballistic.
 // Compare with the normal timed-release height for this same approach/load.
 // Ballistic rise is v² / (2g), so half height needs sqrt(0.5) launch speed.
 const launchCharge=heldLaunch?a.charge:a.releaseCharge;
 // A section pitching as you hit it projects you: the wedge pros look for to boost a transition air (a beach park's
 // wedges and backwash ramps, their own lift: line-sections.ts `launch`).
 const section=!s.secret&&distance>-8&&distance<shape.contact?sectionAhead(m.x,wave.peelTime,s,8,1.5):undefined;
 // The wave pool's wedge (wave-pool-wedge.ts): its side wave running up onto the face is a ramp, launching harder still.
 const ramp=section?undefined:poolWedgeRamp(m.x,wave.peelTime,s),wedge=section?lineSectionKind(section.kind).launch??SECTION_AIR.lift:ramp?ramp.launch:1;
 const timedLift=clamp((7.4+Math.max(0,tangent.y)*.30+launchCharge*1.5)*wedge,8.2,10.6*wedge);
 // Upgrade only after the normal launch gate succeeds. Failed attempts keep
 // the earned charge; no ramp, extra hold or special release timing is needed.
 if(heldLaunch)a.releaseCharge=a.superAirReady?launchCharge:0;
 // Off the Super Wedge's speed pad the air is its own flight past the Rock (below): the Flowmeter keeps its Super Air.
 const wedgeArmed=superWedgeArmed(m);
 a.superAir=a.superAirReady&&!wedgeArmed?(heldReward??superAirAtLaunch({x:m.x,u:m.u,speed:m.speed,across:m.velocityAcross,heading:m.heading,course:m.course,charge:a.releaseCharge,releaseAge:.18-a.releaseBuffer},time,s,a.spentSuperWedges)??flowSuperAirReward(s)):null;
 if(a.superAir){a.superAir.waveOrdinal=a.nextSuperAir;a.superAir.multiplier=superAirPointMultiplier(a.nextSuperAir);a.superAirReady=false;a.spentSuperWedges.push(a.superAir.wedge);}
 a.perfectLandingRequired=a.trick.catchMode==='manual'&&teahupooAirSection(s.profile,m.x);
 const baseLift=heldLaunch&&!a.superAir?timedLift*Math.SQRT1_2:timedLift;
 // (A super air flies its level's height: surf-super-air.ts SUPER_AIR_GRADES.)
 const lift=(a.superAir?superAirGradeLift(baseLift,carry.y,m.speed,a.releaseCharge):baseLift)*riderHandling(s.equipment,s.height).airLift;
 const ahead=sampleTravellingWave(m.x+tangent.x*.002,m.u,time+.002,s);
 const behind=sampleTravellingWave(m.x-tangent.x*.002,m.u,time-.002,s);
 // Same apex and airtime as the plain arc, launched faster for the rocket/hang/fall profile.
 // (The rider's Air rating sets how floaty: a learner's soft apex here, a pro's firmer one and quicker flight below.)
 a.airProfile=airProfile(carry.y+lift,airFloat());
 a.judgedImpact=undefined;a.launchShape=carry.y+lift>0?profiledLaunchSpeed(carry.y+lift,a.airProfile)/(carry.y+lift):1;
 a.landShape=carry.y+lift>0?profiledLandingSpeed(carry.y+lift,a.airProfile)/(carry.y+lift):1;
 const velocity=new Vector3(tangent.x,profiledLaunchSpeed(carry.y+lift,a.airProfile,superAirAirtimeScale(a.superAir)),(ahead[2]-behind[2])/.004);
 // Off a section, its throw carries you down the line toward the open face past its whitewater.
 if(section){
  const flight=Math.max(.5,2*(carry.y+lift)/9.81),t=waveLifecycle(time+flight,s).peelTime;
  const target=Math.min(sectionFrontX(section,t,s),shoalExtent(section.shoal)[1])+SECTION_LANDING;
  velocity.x=Math.max(velocity.x,Math.min((target-m.x)/flight,velocity.x+SECTION_AIR.forward));
 }
 // Off the wedge's ramp it comes down on the open face past the curl's lip (its flight is long: the curl runs on under it).
 if(ramp){const flight=Math.max(.5,2*(carry.y+lift)/9.81),target=peelPosition(waveLifecycle(time+flight,s).peelTime,s)+ramp.landAhead;
  velocity.x=Math.max(velocity.x,Math.min((target-m.x)/flight,velocity.x+SECTION_AIR.forward));}
 launchAirWindup(a.windup);a.launchLift=wedge;
 a.lipU=m.u;beginAirCarry(a.carry,m.x,time,s);if(ramp)a.carry.landAhead=ramp.landAhead;a.carryAssisted=false;a.pierceLip=false;a.pierceTime=-1;a.pierceContact=false;a.lipCrossing=undefined;
 const forward=c.along.clone().multiplyScalar(Math.cos(m.heading)).addScaledVector(c.across,Math.sin(m.heading)).normalize();
 const side=new Vector3().crossVectors(forward,c.normal).normalize();
 const rotation=tilt?authoredRideOrientation(forward,c.normal,q(tilt))
  :new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,c.normal,side)); // Match the live board frame at release.
 const up=new Vector3(0,1,0).applyQuaternion(rotation);
 const clearance=tilt? .04+.24*Math.sqrt(Math.max(0,1-c.normal.dot(up)**2)):.04;
 const nose=new Vector3(1,0,0).applyQuaternion(rotation);
 a.transfer=undefined;a.returnArc=undefined;a.transferDrift=undefined;a.wedge=undefined;a.grab=createAerialGrab();a.landingAssist=0;a.releaseBuffer=0;a.charge=0;a.phase='launch';a.time=0;a.flightTime=0;a.progress=0;a.armed=false;a.spin=0;a.yawRate=0;a.impact=0;a.failure='';
 a.scoringSpin=0;a.landingAngle=0;a.reverseLanding=false;a.tailFirst=false;a.airReverse=undefined;a.catchOrientation=undefined;a.trick={...createAirTrick(a.trick.wasHeld,a.trick.catchMode),queuedTrick:a.trick.queuedTrick,inputGrace:a.trick.inputGrace};a.trick.multi=!!a.superAir;a.trickPivotOffset=undefined;a.moves=[];a.remainingTime=undefined;
 a.yaw=a.launchYaw=Math.atan2(-nose.z,nose.x);a.launchVy=velocity.y-carry.y;a.launchSpeed=m.speed;
 // Project the approach's turning rate onto world yaw. A face-heading change
 // near a vertical lip is not numerically the same as a world-y rotation.
 const yawAt=(heading:number)=>{
  const f=c.along.clone().multiplyScalar(Math.cos(heading)).addScaledVector(c.across,Math.sin(heading)).normalize();
  const side=new Vector3().crossVectors(f,c.normal).normalize();
  const r=tilt?authoredRideOrientation(f,c.normal,q(tilt)):new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(f,c.normal,side));
  const n=new Vector3(1,0,0).applyQuaternion(r);return Math.atan2(-n.z,n.x);
 };
 const projection=angle(yawAt(m.heading+.001)-yawAt(m.heading-.001))/.002;
 a.yawRate=clamp((Number.isFinite(m.yawRate)?m.yawRate:0)*projection,-4.3,4.3);
 a.position=c.position.clone().addScaledVector(c.normal,clearance).toArray() as Vec;a.velocity=velocity.toArray() as Vec;
 a.lipOffsetZ=(a.position[2]-sampleTravellingWave(a.position[0],a.lipU,time,s)[2])/crestStretchAt(a.position[0],s);
 a.orientation=rotation.toArray() as Quat;a.launchOrientation=[...a.orientation];a.lastResult=a.superAir?(a.trick.catchMode==='auto'?`Super air · land to bank ×${a.superAir.multiplier}`:`Super air · ×${a.superAir.multiplier} pending clean ride-out`):heldLaunch?'Basic air · 50% height · time X release for full pop':'Lip launch';
 // The Super Wedge: fired across the bay from this lip, over the Rock, to splash down beyond it.
 const flight=wedgeArmed?superWedgeFlight(a.position,s):undefined;
 if(flight&&m.superWedge){
  a.wedge=flight;m.superWedge.launched=true;a.trick.multi=true;
  const v:Vec=[0,0,0];sampleSuperWedgeFlight(flight,0,[0,0,0],v);a.velocity=v;a.launchVy=v[1];
  a.lastResult='SUPER WEDGE · link your tricks, fly past the Rock';
 }
 m.grab=0;m.power=0;m.slipTime=0;m.gripUsage=0;
 return true;
}

/** Returns true when free flight owns integration, false for normal face riding.
 * Gravity uses an exact constant-acceleration step; impact uses swept crossing
 * against the moving surface, not a timer or a teleport at the end of a clip. */
/** The flight's velocity with its drop as the plain arc would bring it: what he rides out of a landing with and lines his
 * nose up to. The shaped fall (air-gravity.ts) slams in several times faster; that is the impact, not board speed. */
function rideOutVelocity(velocity:Vector3,a:AerialState,profile:AirProfile|undefined){
 const out=velocity.clone();if(profile&&out.y<0)out.y/=Math.max(1,a.landShape??1);return out;
}
/** Seconds before touchdown a let-go grab is fully open by. */
const GRAB_OPEN_MARGIN=.06;
export function stepAerial(m:DynamicRide,steer:number,dt:number,time:number,s:WaveSettings,requestedGrab:AerialGrabId|null=null,trickInput?:AirTrickInput){
 s=resolveSessionWaveSettings(s);
 const a=m.aerial;if(dt<=0||!Number.isFinite(dt))return isAirborne(a);
 if(requestedGrab===null)a.groundGrabBlocked=false;else if(a.phase!=='grounded')a.groundGrabBlocked=true;
 if(a.wedge&&a.phase!=='grounded')return stepSuperWedgeFlight(m,steer,dt,s,requestedGrab,trickInput);
 if(a.phase==='grounded'){a.carry.active=false;if(a.trick.catchMode==='auto')bufferAirTrick(a.trick,trickInput,dt);else a.trick.wasHeld=!!trickInput?.held;return false;}
 if(a.phase==='landing'){resetAirWindup(a.windup);a.carry.active=false;stepAerialGrab(a.grab,null,false,dt);a.time+=dt;if(a.pierceLip)a.pierceTime=(a.pierceTime??0)+dt;const recoveryTime=a.pierceLip?.9:a.trick.catchMode==='auto'?.25:.75;if(a.time>=recoveryTime){a.phase='grounded';a.time=0;a.charge=0;a.pierceLip=false;a.pierceTime=-1;a.pierceContact=false;}return false;}
 // Sustained lift extends the repeat arc by 30% instead of adding a stronger
 // launch impulse. Keep trick timing real-time and the physical face catch.
 const scale=a.phase!=='wipeout'&&!a.transfer?superAirAirtimeScale(a.superAir)*airTimeScale():1,gravity=AIR_GRAVITY/scale;
 // Lip airs: rocket out, hang at the top, accelerate down (air-gravity.ts).
 // Transfers keep the exact ballistic arcs they were solved with; wipeouts fall plainly.
 const profile=a.phase!=='wipeout'&&!a.transfer&&a.lipU!==null?a.airProfile??PLAIN_AIR:undefined;
 const oldRotation=q(a.orientation),old=V(a.position),velocity=V(a.velocity),next=old.clone().addScaledVector(velocity,dt);
 if(profile){const [y,vy]=stepAirVertical(old.y,velocity.y,dt,profile,scale);next.y=y;velocity.y=vy;}
 else{next.y-=.5*gravity*dt*dt;velocity.y-=gravity*dt;}
 a.carry.active=false;
 if(a.phase!=='wipeout'&&a.lipU!==null&&!a.transfer){
  const vx=velocity.x;
  velocity.x=airCarryVelocity(a.carry,old.x,vx,a.remainingTime??Math.max(0,(profile?airTimeToDrop(a.launchVy,0,profile,scale):2*a.launchVy/gravity)-a.flightTime),dt,time,s);
  if(a.carry.active)a.carryAssisted=true;
  next.x=old.x+(vx+velocity.x)*.5*dt;
 }
 // A short return air crosses to the main pocket, then joins its travel before
 // descending. Both cubic segments share a tangent; swept contact owns landing.
 if(a.transfer==='return'&&a.returnArc){
  const arc=a.returnArc,elapsed=a.flightTime+dt,catching=arc.catch&&elapsed>=arc.catch.start;
  const points=catching?arc.catch!.points:arc.points,duration=catching?arc.duration-arc.catch!.start:arc.catch?.start??arc.duration;
  const u=Math.min(1,(elapsed-(catching?arc.catch!.start:0))/duration),v=1-u;
  for(let k=0;k<3;k++){
   next.setComponent(k,v*v*v*points[0][k]+3*v*v*u*points[1][k]+3*v*u*u*points[2][k]+u*u*u*points[3][k]);
   velocity.setComponent(k,3*(v*v*(points[1][k]-points[0][k])+2*v*u*(points[2][k]-points[1][k])+u*u*(points[3][k]-points[2][k]))/duration);
  }
 }
 // The split-wave current carries the rider across the channel, then eases
 // lateral travel to the receiving wave's velocity. Vertical flight stays
 // ballistic and the usual swept contact/angle/impact checks still apply.
 if(a.transfer==='hidden'&&a.transferDrift&&a.phase!=='wipeout'){
  const {points:p,duration,startTime}=a.transferDrift,elapsed=a.flightTime+dt-startTime,u=clamp(elapsed/duration,0,1),v=1-u;
  velocity.z=3*(v*v*(p[1]-p[0])+2*v*u*(p[2]-p[1])+u*u*(p[3]-p[2]))/duration;
  next.z=v*v*v*p[0]+3*v*v*u*p[1]+3*v*u*u*p[2]+u*u*u*p[3]+Math.max(0,elapsed-duration)*velocity.z;
 }
 // Keep the board over its launch line as the crest peels/travels. Spin changes
 // orientation only; it must never steer the trajectory out toward the beach.
 if(a.phase!=='wipeout'&&a.lipU!==null){
  // (Across the crest in the wave's own metres: where it bends round, a fixed offset in z would close on the lip as
  // its cross-sections stretch, and a super air flown through the bend came down on it.)
  next.z=sampleTravellingWave(next.x,a.lipU,time+dt,s)[2]+a.lipOffsetZ*crestStretchAt(next.x,s);
  velocity.z=(next.z-old.z)/dt;
 }
 a.flightTime+=dt;a.time+=dt;m.age+=dt;m.distance+=Math.hypot(velocity.x,velocity.z-s.waveSpeed/3.6)*dt;
 m.x=next.x;m.speed=Math.hypot(velocity.x,velocity.y,velocity.z-s.waveSpeed/3.6);m.grab=0;m.power=0;m.gripUsage=0;m.lateralAcceleration=0;
 if(a.phase==='wipeout'){stepAerialGrab(a.grab,null,false,dt);a.landingAssist=0;
  a.position=next.toArray() as Vec;a.velocity=velocity.toArray() as Vec;
  if(a.time>=.7)m.reason=a.failure;return true;
 }
 // A caught trick cannot turn the falling sheet into a landing surface. Resolve
 // its swept impact before the face query, orientation assist or landing score.
 const lipHit=velocity.y<0?sweptBarrelLipContact(old,next,time,dt,s):undefined;
 if(lipHit){
  a.phase='wipeout';a.time=0;a.failure='Landed on the barrel lip — wipeout.';a.lastResult='Lip collision';
  a.landingAssist=0;a.height=0;a.impact=Math.abs(velocity.y);a.trickPivotOffset=undefined;
  a.position=lipHit.position.toArray() as Vec;a.velocity=velocity.toArray() as Vec;
  m.x=lipHit.position.x;m.reason=a.failure;
  stepAerialGrab(a.grab,null,false,dt);return true;
 }
 const surface=aerialLipSurface(next.x,next.z,time+dt,s,a.lipU);
 a.height=surface?Math.max(0,next.y-surface.position.y):Math.max(0,next.y);
 const surfaceVelocity=surface?wavePointVelocity(next.x,surface.u,time+dt,s):undefined;
 const waterVertical=surfaceVelocity?.y??0;
 const relativeUp=velocity.y-waterVertical;
 // Approximate moving-face contact time, useful for risk feedback, not a
 // landing timer. The swept crossing below is still the only touchdown owner.
 a.remainingTime=profile?airTimeToDrop(relativeUp,a.height,profile,scale):(relativeUp+Math.sqrt(relativeUp*relativeUp+2*gravity*a.height))/gravity;
 const previousCatches=a.trick.completed?.length??0;
 if(a.trick.catchMode==='manual'&&trickInput?.held&&!a.trick.wasHeld&&a.grab.weight>.05){
  a.trick.wasHeld=true;a.trick.message='Release the grab before starting another special';
 }else stepAirTrick(a.trick,trickInput,dt,a.flightTime,a.height,a.mermaidGrace,a.remainingTime,a.trick.catchMode==='manual'||a.grab.weight<=.05);
 const caught=a.trick.completed??[];
 for(let i=previousCatches;i<caught.length;i++){
  a.moves.push({kind:'special',...caught[i]});
  const exitYaw=a.trick.retryReset?0:airTrickExitYaw(caught[i].id,caught[i].turns);a.yaw+=exitYaw;
  if(Math.abs(Math.sin(exitYaw/2))>.5)a.reverseLanding=!a.reverseLanding;
 }
 // KS references keep the committed shape around the apex, then open before
 // contact (Indy114.75-115.125). Predict the remaining fall against the moving
 // face instead of treating a fixed downward velocity as 'animation finished'.
 const untilContact=relativeUp<0
  ?profile?airTimeToDrop(relativeUp,a.height,profile,scale):2*a.height/(Math.sqrt(relativeUp*relativeUp+2*gravity*a.height)-relativeUp):Infinity;
 const preparing=relativeUp<0?MathUtils.smoothstep(.65-untilContact,0,.59):0;
 const relative=new Vector3(velocity.x,velocity.y,velocity.z-s.waveSpeed/3.6);
 const steering=Math.abs(steer)>.12;
 // A completed half-turn is trick history, not a command to catch backwards.
 // Align to the same moving-face tangent used by touchdown, starting while
 // there is still time to turn. A held spin remains fully player-controlled.
 const catchTravel=surface?rideOutVelocity(velocity,a,profile).sub(surfaceVelocity!):relative.clone();
 if(surface)catchTravel.addScaledVector(surface.normal,-catchTravel.dot(surface.normal));
 const settleYaw=Math.atan2(-catchTravel.z,catchTravel.x);
 const aligning=airTrickReady(a.trick)&&surface&&(a.lipU!==null||a.transfer!==undefined)&&!steering
  ?MathUtils.smoothstep(1.4-a.remainingTime,0,.65):0;
 if(steering||aligning>0){
  // Only the direction prepared before takeoff earns the extra manual spin.
  // (A novice spins slower: air-trick-pace.ts.)
  const targetRate=steering?preparedAirSpinRate(a.windup,steer)*riderHandling(s.equipment,s.height).spin/airTrickPace():clamp(angle(settleYaw-a.yaw)*7,-5.5,5.5);
  const response=steering?1:aligning;
  a.yawRate+=(targetRate-a.yawRate)*(1-Math.exp(-dt*response/.11));
 }else a.yawRate*=Math.exp(-dt/.85); // Release coasts; it does not reverse the spin at the apex.
 a.yaw+=a.yawRate*dt;a.spin=a.yaw-a.launchYaw;
 if(steering||aligning===0)a.scoringSpin+=a.yawRate*dt;
 const pitch=clamp(Math.atan2(velocity.y,Math.max(3,Math.hypot(relative.x,relative.z)))*.65,-.42,.62);
 const rotation=new Quaternion().setFromEuler(new Euler(clamp(steer*.16,-.16,.16),a.yaw,pitch,'YXZ'));
 if(a.flightTime<.28)rotation.copy(q(a.launchOrientation).slerp(rotation,MathUtils.smoothstep(a.flightTime,0,.28)));
 if(a.phase==='launch'&&a.time>=.28){a.phase='flight';a.time=0;}
 // Bound the correction from the last displayed catch orientation. Blending
 // afresh from the uncorrected flight frame each tick caused a late 180° whip.
 // Neither this orientation assist nor trick completion changes translation.
 a.landingAssist=aligning;
 if(surface&&aligning>0&&catchTravel.lengthSq()>.01){
  const tangent=catchTravel.clone().normalize(),side=new Vector3().crossVectors(tangent,surface.normal).normalize();
  const target=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(tangent,surface.normal,side));
  const desired=rotation.clone().slerp(target,aligning).normalize();
  rotation.copy(q(a.catchOrientation??a.orientation).normalize().rotateTowards(desired,6*dt).normalize());
  a.catchOrientation=rotation.toArray() as Quat;
 }else a.catchOrientation=undefined;
 a.orientation=rotation.toArray() as Quat;
 // Backflip/rodeo rotate the rider and board together. Board-only shove-it and
 // Christ separation are rendered by their contact layer, never the wave solver.
 if(a.trick.id){
  const base=rotation.clone();rotation.multiply(airTrickRotation(a.trick));
  a.trickPivotOffset=airTrickPivotOffset(base,rotation).toArray() as Vec;
  a.orientation=rotation.toArray() as Quat;
 }
 // A successful landing may pierce the lip with its rail or tail, but a
 // normal face catch is not a lip hit. Record a real swept mesh intersection
 // near touchdown; assistance and trick choice do not decide this event.
 // Record the crossing even while a trick is still being caught: a late catch
 // (~0.1 s to face) passes through the lip first. Only a successful landing
 // below ever turns it into a pierce, so the catch still gates the reward.
 if(relativeUp<0&&a.height<1.5&&!a.lipCrossing){
  const crossing=sweptBoardLipCrossing(old,next,oldRotation,rotation,time,dt,s);
  if(crossing)a.lipCrossing={position:crossing.position.toArray() as Vec,normal:crossing.normal.toArray() as Vec,u:crossing.u,flightTime:a.flightTime-dt*(1-crossing.fraction)};
 }
 // Preserve the compact apex until the predicted landing-preparation window.
 // Moving-face changes may advance that window, but cannot rewind the pose.
 const poseProgress=relativeUp>0?.5*(1-clamp(relativeUp/Math.max(.01,a.launchVy),0,1)):.5+.5*preparing;
 a.progress=Math.max(a.progress,clamp(poseProgress,0,1));
 // Open the hands and restore both feet before the catch, even if Circle stays held.
 const allowGrab=a.trick.catchMode==='auto'?!a.trick.queuedTrick&&(a.trick.phase==='idle'||a.trick.phase==='caught'):!a.trick.id||!!a.superAir&&a.trick.phase==='caught';
 // (And let go in time to be open at touchdown, however quick the fall: air-gravity.ts slams him into the face.)
 const openBy=AERIAL_GRAB_TIMING.release*airTrickPace()+GRAB_OPEN_MARGIN;
 stepAerialGrab(a.grab,allowGrab?requestedGrab:null,allowGrab&&a.flightTime>.22&&(velocity.y>=0||a.height>2.2)&&!((a.remainingTime??Infinity)<openBy),dt);
 if(a.grab.id&&a.grab.performed.includes(a.grab.id)&&!a.moves.some(move=>move.kind==='grab'&&move.id===a.grab.id))a.moves.push({kind:'grab',id:a.grab.id});
 if(surface&&velocity.y<0&&a.flightTime>.25){
  const prior=aerialLipSurface(old.x,old.z,time,s,a.lipU);
  const before=prior?old.y-prior.position.y-.04*prior.normal.y:Infinity,after=next.y-surface.position.y-.04*surface.normal.y;
  if(before>0&&after<=0){
   let lo=0,hi=1;
   for(let i=0;i<12;i++){const f=(lo+hi)/2,p=old.clone().lerp(next,f),c=aerialLipSurface(p.x,p.z,time+dt*f,s,a.lipU);if(c&&p.y-c.position.y<=.04*c.normal.y)hi=f;else lo=f;}
   const p=old.clone().lerp(next,hi),hit=aerialLipSurface(p.x,p.z,time+dt*hi,s,a.lipU)!;
   const water=wavePointVelocity(p.x,hit.u,time+dt*hi,s),rel=velocity.clone().sub(water),normalSpeed=rel.dot(hit.normal);
   const rideOut=rideOutVelocity(velocity,a,profile).sub(water),rideOutNormal=rideOut.dot(hit.normal);
   const travel=rideOut.clone().addScaledVector(hit.normal,-rideOutNormal),nose=new Vector3(1,0,0).applyQuaternion(rotation);
   const tangentNose=nose.clone().addScaledVector(hit.normal,-nose.dot(hit.normal)).normalize();
   const rawAngle=Math.acos(clamp(tangentNose.dot(travel.clone().normalize()),-1,1));
   // An air reverse: a plain spin held round and coming in backwards lands tail first (airReverseLanding).
   const reverse=airReverseLanding(a.trick.id,steering,a.scoringSpin,rawAngle);
   const landing=reverse?{tailFirst:true,angle:airReverseLandingAngle(rawAngle)}:airTrickLandingAlignment(a.reverseLanding?'sean-penn':a.trick.id,a.trick.phase==='caught'&&steering,rawAngle);
   a.landingAngle=landing.angle;a.tailFirst=landing.tailFirst;
   // Control's pips (rider-upgrades.ts) let him stand up from a landing further off the face, and a harder one.
   const aligned=a.landingAngle<landingLimitDeg()*Math.PI/180,upright=new Vector3(0,1,0).applyQuaternion(rotation).dot(hit.normal)>.08;
   a.impact=Math.abs(normalSpeed);
   // The shaped flight (air-gravity.ts) comes down faster by design: judge the landing (hard-landing limit, speed
   // kept) as the plain arc would have hit, by how much faster than it the air comes down.
   const judged=a.impact/(profile?a.landShape??a.launchShape??1:1);a.judgedImpact=judged;
   const perfectCatch=!a.perfectLandingRequired||perfectFinishCatch(a.trick,a.moves);
   // An exit: into the water on purpose. The ride ends as an exit, not a missed landing.
   if(isExitAir(a.trick.id)&&a.trick.phase==='executing'){
    a.exitMove=a.trick.id!;a.phase='wipeout';a.time=0;a.failure=`Exit · ${AIR_TRICKS[a.trick.id!].name}`;a.lastResult='Exit';
    a.position=p.toArray() as Vec;a.velocity=velocity.toArray() as Vec;m.x=p.x;return true;
   }
   if(airTrickReady(a.trick)&&perfectCatch&&aligned&&upright&&judged<hardLandingLimit()){
    // Reject a board catch that would put the rider's head/torso in the lip
    // before incrementing landings or allowing Auto catch to bank the air.
    const landingBody={x:p.x,u:hit.u,reason:'',compression:.5};
    if(checkBarrelLipCollision(m.barrel,landingBody,dt,time+dt*hi,s)){
     a.phase='wipeout';a.time=0;a.failure=landingBody.reason;a.lastResult='Lip collision';
     a.landingAssist=0;a.trickPivotOffset=undefined;a.position=p.toArray() as Vec;a.velocity=velocity.toArray() as Vec;
     m.x=p.x;m.reason=a.failure;return true;
    }
    if(a.superAir?.perfectLandingOnly)a.finishAirLanded=true;
    const contactFlightTime=a.flightTime-dt*(1-hi);
    const crossedLip=!!a.lipCrossing&&a.lipCrossing.flightTime<=contactFlightTime+1e-7&&contactFlightTime-a.lipCrossing.flightTime<.4;
    a.pierceLip=crossedLip;a.pierceTime=crossedLip?0:-1;a.pierceContact=crossedLip;
    if(crossedLip)a.lipCrossing!.touchdownTime=time+dt*hi;
    a.phase='landing';a.time=0;a.progress=1;a.landings++;a.lastResult=`Landed · ${a.grab.performed.length?a.grab.performed.map(grabLabel).join(' + ')+' · ':''}${Math.abs(a.spin)*180/Math.PI<70?'straight air':`${Math.round(Math.abs(a.spin)*180/Math.PI/90)*90}° air`}`;
    if(a.trick.id)a.lastResult=`Landed · ${a.moves.map(airMoveLabel).join(' + ')}${a.tailFirst?' · tail-first':''} · ${a.trick.catchMode==='auto'?'banked on landing':'ride out to bank'}`;
    const retention=clamp(.97-judged*.012,.76,.95);travel.multiplyScalar(retention);
    // At most a little more speed than he took off with: a long drop (over a closeout section, down onto the flats)
    // turned the whole fall into board speed, half as fast again as he rode, hard to control for a second or two
    // through the next bottom turn (user, Oct 2026).
    const landingCap=AIR_LANDING_SPEED.over*Math.max(a.launchSpeed??travel.length(),AIR_LANDING_SPEED.floor);
    if(travel.length()>landingCap)travel.setLength(landingCap);
    m.x=p.x;m.u=hit.u;m.velocityAlong=travel.dot(hit.along);m.velocityAcross=travel.dot(hit.across);m.speed=travel.length();
    m.course=Math.atan2(m.velocityAcross,m.velocityAlong);
    // Preserve the nose at contact. Velocity and board heading are distinct;
    // resetting both to the course hid backwards catches with a ground spin.
    m.heading=Math.atan2(tangentNose.dot(hit.across),tangentNose.dot(hit.along));m.lean=0;m.bank=0;m.rollRate=0;m.yawRate=0;
    // The air reverse slides on round the way it spun until it points down the line again.
    if(reverse){a.airReverse=m.backside?'Backside':'Frontside';m.spinOut={dir:Math.sign(a.yawRate)||1,time:0};m.yawRate=(Math.sign(a.yawRate)||1)*AIR_REVERSE.spinOutRate*.6;a.lastResult=`Landed · ${a.airReverse} air reverse`;}m.pressure=0;m.slipTime=0;m.stallTime=0;m.recovery='face';m.compression=.5;
    a.position=hit.position.clone().addScaledVector(hit.normal,.04).toArray() as Vec;a.velocity=velocity.toArray() as Vec;m.path=[];return true;
   }
   a.phase='wipeout';a.time=0;a.failure=!perfectCatch?'Teahupoʻo finale — PERFECT trick catch required. Clean, sloppy or no catch wipes out.':!airTrickReady(a.trick)?`${a.trick.message||'Trick not caught'} — release in the catch window before touchdown.`:aligned?'Hard landing — restart to try a softer re-entry.':'Sideways landing — release rotation earlier to line up with your travel.';a.lastResult='Aerial wipeout';
  }
 }
 // (Off a section or the pool's wedge its launch flies that much longer, line-sections.ts `launch`, wave-pool-wedge.ts: a
 // backwash ramp's or the wedge's biggest airs came down after the plain 3.2 s and were called a miss.)
 if(a.phase!=='wipeout'&&(next.y<-.3||a.flightTime>(a.returnArc?a.returnArc.duration+.5:(a.superAir?5*superAirAirtimeScale(a.superAir):3.2*Math.max(1,a.launchLift??1))*airTimeScale()))){a.phase='wipeout';a.time=0;a.failure='Missed the landing face — aim the air back toward the wave.';a.lastResult='Missed face';}
 a.position=next.toArray() as Vec;a.velocity=velocity.toArray() as Vec;
 return true;
}

/** A Super Wedge flight (super-wedge.ts): the trajectory is the flight's own, across the bay; tricks, grabs, spin
 * and the catch work as in any air. It comes down on the flat water past the Rock: caught clean it glides on (the
 * game ends the wave there, main.ts), mid-trick it is a wipeout. Returns true: it owns integration throughout. */
function stepSuperWedgeFlight(m:DynamicRide,steer:number,dt:number,s:WaveSettings,requestedGrab:AerialGrabId|null,trickInput?:AirTrickInput){
 const a=m.aerial,w=a.wedge!;
 const glide=(drag:number)=>{
  const v=V(a.velocity).multiplyScalar(Math.exp(-dt/drag));v.y=0;
  const p=V(a.position).addScaledVector(v,dt);p.y=w.to[1];
  a.position=p.toArray() as Vec;a.velocity=v.toArray() as Vec;a.time+=dt;m.age+=dt;m.x=p.x;m.speed=v.length();
 };
 if(w.splash){w.splash.age+=dt;glide(SUPER_WEDGE.glide);return true;}
 if(a.phase==='wipeout'){glide(.35);stepAerialGrab(a.grab,null,false,dt);if(a.time>=.7)m.reason=a.failure;return true;}
 const p:Vec=[0,0,0],v:Vec=[0,0,0],t=Math.min(w.duration,a.flightTime+dt);
 sampleSuperWedgeFlight(w,t,p,v);
 const velocity=V(v),next=V(p);
 a.flightTime+=dt;a.time+=dt;m.age+=dt;m.distance+=Math.hypot(v[0],v[2])*dt;
 m.x=next.x;m.speed=velocity.length();m.grab=0;m.power=0;m.gripUsage=0;m.lateralAcceleration=0;
 a.height=Math.max(0,next.y-w.to[1]);a.remainingTime=Math.max(0,w.duration-a.flightTime);
 const previousCatches=a.trick.completed?.length??0;
 if(a.trick.catchMode==='manual'&&trickInput?.held&&!a.trick.wasHeld&&a.grab.weight>.05){
  a.trick.wasHeld=true;a.trick.message='Release the grab before starting another special';
 }else stepAirTrick(a.trick,trickInput,dt,a.flightTime,a.height,a.mermaidGrace,a.remainingTime,a.trick.catchMode==='manual'||a.grab.weight<=.05);
 const caught=a.trick.completed??[];
 for(let i=previousCatches;i<caught.length;i++){
  a.moves.push({kind:'special',...caught[i]});
  const exitYaw=a.trick.retryReset?0:airTrickExitYaw(caught[i].id,caught[i].turns);a.yaw+=exitYaw;
  if(Math.abs(Math.sin(exitYaw/2))>.5)a.reverseLanding=!a.reverseLanding;
 }
 // Spin under the player's hand; near the splashdown an idle board swings round to the line of flight.
 const steering=Math.abs(steer)>.12,travelYaw=Math.atan2(-v[2],v[0]);
 const aligning=airTrickReady(a.trick)&&!steering?MathUtils.smoothstep(1.4-a.remainingTime,0,.65):0;
 if(steering||aligning>0){
  const targetRate=steering?preparedAirSpinRate(a.windup,steer)*riderHandling(s.equipment,s.height).spin/airTrickPace():clamp(angle(travelYaw-a.yaw)*7,-5.5,5.5);
  a.yawRate+=(targetRate-a.yawRate)*(1-Math.exp(-dt*(steering?1:aligning)/.11));
 }else a.yawRate*=Math.exp(-dt/.85);
 a.yaw+=a.yawRate*dt;a.spin=a.yaw-a.launchYaw;
 if(steering||aligning===0)a.scoringSpin+=a.yawRate*dt;
 // Nose down the line of flight: up off the lip, level over the Rock, down into the bay. Flat for the splashdown.
 const pitch=clamp(Math.atan2(v[1],Math.max(3,Math.hypot(v[0],v[2])))*.65,-.42,.62)*(1-aligning);
 const rotation=new Quaternion().setFromEuler(new Euler(clamp(steer*.16,-.16,.16),a.yaw,pitch,'YXZ'));
 if(a.flightTime<.28)rotation.copy(q(a.launchOrientation).slerp(rotation,MathUtils.smoothstep(a.flightTime,0,.28)));
 if(a.phase==='launch'&&a.time>=.28){a.phase='flight';a.time=0;}
 a.landingAssist=aligning;a.catchOrientation=undefined;
 a.orientation=rotation.toArray() as Quat;a.trickPivotOffset=undefined;
 if(a.trick.id){
  const base=rotation.clone();rotation.multiply(airTrickRotation(a.trick));
  a.trickPivotOffset=airTrickPivotOffset(base,rotation).toArray() as Vec;
  a.orientation=rotation.toArray() as Quat;
 }
 const preparing=v[1]<0?MathUtils.smoothstep(.65-a.remainingTime,0,.59):0;
 a.progress=Math.max(a.progress,clamp(v[1]>0?.5*(1-clamp(v[1]/Math.max(.01,a.launchVy),0,1)):.5+.5*preparing,0,1));
 const allowGrab=a.trick.catchMode==='auto'?!a.trick.queuedTrick&&(a.trick.phase==='idle'||a.trick.phase==='caught'):!a.trick.id||a.trick.phase==='caught';
 stepAerialGrab(a.grab,allowGrab?requestedGrab:null,allowGrab&&a.flightTime>.22&&(v[1]>=0||a.height>2.2),dt);
 if(a.grab.id&&a.grab.performed.includes(a.grab.id)&&!a.moves.some(move=>move.kind==='grab'&&move.id===a.grab.id))a.moves.push({kind:'grab',id:a.grab.id});
 a.position=next.toArray() as Vec;a.velocity=velocity.toArray() as Vec;
 if(a.flightTime<w.duration)return true;
 // Splashdown past the Rock. The flat sea takes any board that isn't mid-trick and lands deck up.
 const upright=new Vector3(0,1,0).applyQuaternion(rotation).y>.2;
 a.impact=Math.abs(v[1]);a.landingAngle=0;a.progress=1;
 if(airTrickReady(a.trick)&&upright){
  w.splash={landed:true,age:0};a.landings++;if(m.superWedge)m.superWedge.landed=true;
  a.lastResult=`Landed · SUPER WEDGE past the Rock${a.moves.length?' · '+a.moves.map(airMoveLabel).join(' + '):''}`;
  a.velocity=[v[0]*.3,0,v[2]*.3];a.orientation=new Quaternion().setFromEuler(new Euler(0,a.yaw,0,'YXZ')).toArray() as Quat;a.trickPivotOffset=undefined;
  return true;
 }
 a.phase='wipeout';a.time=0;a.landingAssist=0;a.trickPivotOffset=undefined;a.lastResult='Super Wedge · splashed down';
 a.failure=!airTrickReady(a.trick)?'Super Wedge — still mid-trick at the splashdown past the Rock. Release in the catch window.':'Super Wedge — came down upside down past the Rock.';
 a.velocity=[v[0]*.15,0,v[2]*.15];
 return true;
}
