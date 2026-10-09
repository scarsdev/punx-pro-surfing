import {Vector3} from 'three';

/** Surfer POV: the camera is the rider's eyes. It sits at the head, looks where
 * a surfer looks (down the line they are riding, the exit when tubed, the wave
 * rising behind them while paddling), tilts a little with the carve and is
 * steadied the way eyes and neck steady a real head, so spins and flips do not
 * whip the view around. */
export const POV_CAMERA='pov';
export const POV_LABEL="Surfer's eyes · POV";
/** Vertical lens (degrees): wide like peripheral vision, a touch wider at speed and in the tube. */
export const POV_FOV=70,POV_SPEED_FOV=6,POV_TUBE_FOV=8;
/** A lens: its base angle and how much it widens at speed and in the tube (degrees, vertical). */
export interface PovLens {base:number;speed:number;tube:number}
export const POV_LENS:PovLens={base:POV_FOV,speed:POV_SPEED_FOV,tube:POV_TUBE_FOV};
/** The wide view: surfer's eyes through a wide action-camera lens that opens right up in the tube, so the
 * barrel wraps around you and the water rushes past at the edges (user, Oct 2026, after another game's POV tube
 * clips). ~80 degrees riding, up to the rig's 110 in the tube. */
export const POV_WIDE_CAMERA='pov-wide';
export const POV_WIDE_LABEL="Surfer's eyes · wide tube lens";
export const POV_WIDE_LENS:PovLens={base:80,speed:8,tube:24};
/** Either surfer's-eyes view. */
export const isPovCamera=(value:unknown)=>value===POV_CAMERA||value===POV_WIDE_CAMERA;
export const povLens=(value:unknown)=>value===POV_WIDE_CAMERA?POV_WIDE_LENS:POV_LENS;
/** How much of the board's roll the head takes (surfers keep their eyes level). */
export const POV_ROLL_SHARE=.3,POV_ROLL_MAX=.32;
/** Eye offset from the head joint (m): up and forward along the gaze. */
export const POV_EYE_UP=.09,POV_EYE_FORWARD=.1;
/** Human vision reaches much further below the line of sight than above it, so
 * the board under your feet sits in the lower field while you look ahead. The
 * lens is shifted, not tilted: the eye-line sits this share of the view height
 * above centre, the horizon stays level and verticals stay upright. */
export const POV_EYE_LINE=.22;
/** In the tube the eyes are on the lip and the exit: less of the lower field. */
export const povEyeLine=(tube:number)=>POV_EYE_LINE*(1-.55*Math.max(0,Math.min(1,tube)));
/** Camera near plane in POV, so hands and the board's nose are not clipped. */
export const POV_NEAR=.04;

export interface PovInput {
 /** Head joint (world). */
 head:Vector3;
 /** The board/rider position (world): a steady anchor for travel and in the air. */
 anchor:Vector3;
 /** Board nose direction (world). */
 board:Vector3;
 /** Board deck normal (world): its roll tilts the head. */
 deck:Vector3;
 /** Rider's speed (m/s). */
 speed:number;
 /** Paddling or popping up: the eyes follow the board's nose (the wave draws
  * the board back up the face as it lifts, so its travel points out to sea). */
 takeoff?:boolean;
 airborne:boolean;
 wipeout:boolean;
 /** 0..1 under the lip. */
 tube:number;
 /** Toward the barrel's mouth (world), while tubed. */
 exit?:Vector3;
 /** Where a surfer's eyes go: the face down the line (world). */
 glance?:Vector3;
 /** 0..1 how much of the gaze goes to the glance target when it lies ahead;
  * it fades out when the target falls behind the travel (carving back to the curl). */
 glanceWeight?:number;
 aspect:number;
 reducedMotion:boolean;
 /** The lens (POV_LENS unless given). */
 lens?:PovLens;
}

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const wrap=(a:number)=>a-Math.PI*2*Math.round(a/(Math.PI*2));
/** Exponential approach factor for a time constant (s). */
export const ease=(dt:number,tau:number)=>tau<=0?1:1-Math.exp(-Math.max(0,dt)/tau);

/** Head-down pitch for the travel's climb/drop angle (radians): eyes lead the
 * line a little below the horizon, more on a steep drop. */
export function povPitch(climb:number,tube:number,airborne:boolean){
 // Riding, eyes on the face just ahead (below the horizon), which also keeps the
 // board in the lower field; in the tube they lift to the lip and the exit.
 const lead=airborne?-.32:-.24+.19*clamp(tube,0,1);
 return clamp(lead+.5*clamp(climb,-1.2,.9),-.85,.3);
}

export class PovCameraRig {
 readonly position=new Vector3();readonly target=new Vector3();readonly up=new Vector3(0,1,0);
 fov=POV_FOV;
 yaw=0;pitch=-.15;roll=0;
 private initialized=false;
 private readonly velocity=new Vector3();private readonly previous=new Vector3();private readonly eye=new Vector3();
 private readonly look=new Vector3();private readonly right=new Vector3();private readonly v=new Vector3();private readonly steady=new Vector3();
 reset(){this.initialized=false;}
 update(input:PovInput,dt:number,snap=false){
  const first=!this.initialized||snap;
  // Travel from the steady anchor (the head orbits the body in spins and flips).
  if(first){this.velocity.set(0,0,0);this.previous.copy(input.anchor);}
  else if(dt>0){
   this.v.subVectors(input.anchor,this.previous).divideScalar(dt);
   if(this.v.lengthSq()<60*60)this.velocity.lerp(this.v,ease(dt,.12));
   this.previous.copy(input.anchor);
  }
  const horizontal=Math.hypot(this.velocity.x,this.velocity.z);
  // Where to look: along the travel once moving, else along the board.
  let yaw:number;
  const boardYaw=Math.atan2(input.board.z,input.board.x);
  const travelYaw=Math.atan2(this.velocity.z,this.velocity.x);
  if(input.airborne||input.wipeout)yaw=horizontal>.5?travelYaw:this.yaw;
  else if(input.takeoff)yaw=boardYaw;
  // Riding: between the line of travel and the board's heading, so the board stays
  // under you and the view swings with a carve; the nose alone when slow.
  else yaw=boardYaw+wrap(travelYaw-boardYaw)*.55*clamp((horizontal-1.5)/2.5,0,1);
  if(input.exit&&input.tube>0)yaw+=wrap(Math.atan2(input.exit.z,input.exit.x)-yaw)*.65*clamp(input.tube,0,1);
  let climb=horizontal>.5?Math.atan2(this.velocity.y,horizontal):0;
  if(input.glance&&(input.glanceWeight??0)>0&&!input.airborne&&!input.wipeout){
   this.v.subVectors(input.glance,input.head);
   const off=wrap(Math.atan2(this.v.z,this.v.x)-yaw),w=clamp(input.glanceWeight!,0,1)*clamp((Math.cos(off)+.35)/.6,0,1);
   yaw+=off*w;
   climb+=(Math.atan2(this.v.y,Math.hypot(this.v.x,this.v.z))-climb)*w;
  }
  const pitch=povPitch(climb,input.tube,input.airborne);
  // Roll: share of the deck's tilt across the gaze; none for reduced motion or upside down.
  this.look.set(Math.cos(yaw),0,Math.sin(yaw));this.right.set(-this.look.z,0,this.look.x);
  const deckUp=input.deck.y;
  const roll=input.reducedMotion||input.airborne||input.wipeout||deckUp<.2?0:clamp(Math.asin(clamp(input.deck.dot(this.right),-1,1))*POV_ROLL_SHARE,-POV_ROLL_MAX,POV_ROLL_MAX);
  // Eyes steady the view: quick to follow a carve, slow to settle in the air and tumbling.
  const tauYaw=input.wipeout?.45:input.airborne?.28:input.reducedMotion?.22:.13;
  if(first){this.yaw=yaw;this.pitch=pitch;this.roll=roll;}
  else{this.yaw+=wrap(yaw-this.yaw)*ease(dt,tauYaw);this.pitch+=(pitch-this.pitch)*ease(dt,input.airborne?.3:.16);this.roll+=(roll-this.roll)*ease(dt,.14);}
  this.look.set(Math.cos(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.sin(this.yaw)*Math.cos(this.pitch));
  // The eye: at the head, but in a spin or a tumble the head swings around
  // the body, so hold the eye steadier above the board.
  this.steady.copy(input.anchor);this.steady.y+=1.45;
  const wild=input.airborne||input.wipeout?.65:0;
  this.eye.copy(input.head).lerp(this.steady,wild);
  this.eye.y+=POV_EYE_UP;this.eye.x+=Math.cos(this.yaw)*POV_EYE_FORWARD;this.eye.z+=Math.sin(this.yaw)*POV_EYE_FORWARD;
  if(first)this.position.copy(this.eye);else this.position.lerp(this.eye,ease(dt,.035));
  this.target.copy(this.position).add(this.look);
  this.right.set(-Math.sin(this.yaw),0,Math.cos(this.yaw));
  this.up.set(0,1,0).multiplyScalar(Math.cos(this.roll)).addScaledVector(this.right,Math.sin(this.roll));
  const L=input.lens??POV_LENS,speedFov=input.reducedMotion?0:L.speed*clamp((input.speed-6)/10,0,1);
  const lens=L.base+speedFov+L.tube*clamp(input.tube,0,1);
  // Keep at least ~90 degrees across on a portrait screen.
  const portrait=2*Math.atan(Math.tan(45*Math.PI/180)/Math.max(.45,input.aspect))*180/Math.PI;
  const goal=clamp(Math.max(lens,input.aspect<1?portrait:0),40,110);
  this.fov=first?goal:this.fov+(goal-this.fov)*ease(dt,.4);
  this.initialized=true;
 }
}
