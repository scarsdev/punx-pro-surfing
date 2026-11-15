import {Matrix4,Quaternion,Vector3} from 'three';

/** Surfer POV: the camera is the rider's eyes. It sits at the head and turns with
 * the body, as vision does in life (user, Oct 27): the whole turn of the body
 * under it (carves, cutbacks, slides) and part of the head's own looks (at the
 * lip, back at the curl), so the board stays under the feet. It tilts a little
 * with the carve, keeps the horizon level the way eyes do, and steadies only the
 * head's jitter. Without the head it looks where a surfer looks (down the line
 * they are riding, the exit when tubed). In the air the view turns with the
 * body's spin and flips, so the player can see how far round they are and when
 * to stop for the landing (user, Oct 27). */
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
/** Turning with the body: how quickly the eyes take its turn (s; the neck's jitter is smoothed, a carve is not), how
 * much of the head's turn away from the board they take (the rig's head rides ~50 degrees off the nose, over the
 * chest; all of it lost the board) and how much of its up/down (the rest stays on the face ahead, for the board). */
export const POV_HEAD_TAU=.07,POV_HEAD_SHARE=.4,POV_HEAD_PITCH_SHARE=.5;
/** Back on the water after an air, the eyes ease from the body lock into the riding view (s). In the air the eye
 * moves this share of the way from the head to the point as high over the board on the body's up: tucks, grabs and
 * the lean into the landing swing the head out over the rail, and the board should stay under the feet in the view. */
export const POV_AIR_EASE=.12,POV_AIR_EYE=.6;

export interface PovInput {
 /** Head joint (world). */
 head:Vector3;
 /** The board/rider position (world): a steady anchor for travel and in the air. */
 anchor:Vector3;
 /** Board nose direction (world). */
 board:Vector3;
 /** Board deck normal (world): its roll tilts the head. */
 deck:Vector3;
 /** Where the head faces (world, unit): when given, the eyes turn with the body (the board under the feet and a share
  * of the head's turn off it), in carves, cutbacks and airs alike. */
 face?:Vector3;
 /** Rider's speed (m/s). */
 speed:number;
 /** Paddling or popping up: the eyes follow the board's nose (the wave draws
  * the board back up the face as it lifts, so its travel points out to sea). */
 takeoff?:boolean;
 /** In flight: the view goes round with the board and the rider on it (`board` and `deck` give their turn). */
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
const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),basis=new Matrix4(),fu=new Vector3(),fs=new Vector3();
/** A frame looking along `forward` (x) with `up` (y, need only lean the right way) as a rotation; false (and `out`
 * left as it was) when they are parallel. A mirrored rider's nose and deck still give a true rotation. */
function frameOf(out:Quaternion,forward:Vector3,up:Vector3){
 fu.copy(up).addScaledVector(forward,-up.dot(forward));
 if(fu.lengthSq()<1e-8||forward.lengthSq()<1e-8)return false;
 fu.normalize();fs.crossVectors(forward,fu).normalize();
 out.setFromRotationMatrix(basis.makeBasis(forward,fu,fs));return true;
}

/** Head-down pitch for the travel's climb/drop angle (radians): eyes lead the
 * line a little below the horizon, more on a steep drop. */
export function povPitch(climb:number,tube:number,airborne:boolean){
 // Riding, eyes on the face just ahead (below the horizon), which also keeps the
 // board in the lower field; in the tube they lift to the lip and the exit.
 // In the air never so far down that the horizon and the wave leave the top of the view: they show how far round
 // a spin has gone and where the landing lies.
 const lead=airborne?-.32:-.24+.19*clamp(tube,0,1);
 return clamp(lead+.5*clamp(climb,-1.2,.9),airborne?-.55:-.85,.3);
}

export class PovCameraRig {
 readonly position=new Vector3();readonly target=new Vector3();readonly up=new Vector3(0,1,0);
 fov=POV_FOV;
 yaw=0;pitch=-.15;roll=0;
 /** The head's heading and up/down this frame (radians; NaN when not following it). */
 faceYaw=NaN;facePitch=NaN;
 /** How much of the view turns with the body in the air: 1 in flight, easing to 0 back on the water. */
 airLock=0;
 private initialized=false;private flew=false;
 private readonly velocity=new Vector3();private readonly previous=new Vector3();private readonly eye=new Vector3();
 private readonly look=new Vector3();private readonly right=new Vector3();private readonly v=new Vector3();private readonly steady=new Vector3();
 private readonly body=new Quaternion();private readonly body0=new Quaternion();private readonly turn=new Quaternion();
 private readonly view=new Quaternion();private readonly held=new Quaternion();private readonly twist=new Quaternion();
 reset(){this.initialized=false;this.flew=false;this.airLock=0;}
 /** Touchdown: the riding view picks up from where the air left the eyes (it then eases them back to the water). */
 private settle(){
  if(this.airLock===0)return;
  this.v.copy(X).applyQuaternion(this.held);
  if(Math.hypot(this.v.x,this.v.z)>.2)this.yaw+=wrap(Math.atan2(this.v.z,this.v.x)-this.yaw);
  this.pitch=Math.asin(clamp(this.v.y,-1,1));
  this.right.set(-Math.sin(this.yaw),0,Math.cos(this.yaw));this.v.copy(Y).applyQuaternion(this.held);
  this.roll=clamp(Math.atan2(this.v.dot(this.right),this.v.y),-.5,.5);
 }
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
  // In the air (not tumbling in a wipeout) the view turns with the body: the eyes keep the heading they took off
  // with and lead the flight up and down (the riding view in the air), and the body's turn since take-off (`board`
  // and `deck` are the rider's spin and trick rotation there) turns all of that, so a spin goes round and a flip goes
  // over with the board kept under the feet. Back on the water the riding view picks up where the air left the
  // eyes and takes over in a fraction of a second.
  const flying=input.airborne&&!input.wipeout;
  if(first)this.airLock=0;
  frameOf(this.body,input.board,input.deck);
  if(flying&&(first||!this.flew)){this.body0.copy(this.body);this.twist.identity();}
  if(flying)this.turn.copy(this.body0).invert().premultiply(this.body);
  else if(this.flew&&!first)this.settle();
  // Where to look: with the body, not tumbling in a wipeout. On the water, all of the board's heading under the
  // feet and a share of the head's turn off it. In the air, the take-off heading (turned with the body below).
  // Without a head: along the travel once moving, else along the board.
  const facing=input.face&&!input.wipeout?input.face:undefined;
  const face=facing&&Math.hypot(facing.x,facing.z)>.25?facing:undefined;
  let yaw:number;
  const boardYaw=Math.atan2(input.board.z,input.board.x);
  const travelYaw=Math.atan2(this.velocity.z,this.velocity.x);
  if(flying)yaw=this.yaw;
  else if(facing){
   const faceYaw=face?Math.atan2(face.z,face.x):NaN;
   yaw=Math.hypot(input.board.x,input.board.z)>.3?boardYaw+(face?wrap(faceYaw-boardYaw)*POV_HEAD_SHARE:0):face?faceYaw:this.yaw;
  }
  else if(input.wipeout)yaw=horizontal>.5?travelYaw:this.yaw;
  else if(input.takeoff)yaw=boardYaw;
  // Riding: between the line of travel and the board's heading, so the board stays
  // under you and the view swings with a carve; the nose alone when slow.
  else yaw=boardYaw+wrap(travelYaw-boardYaw)*.55*clamp((horizontal-1.5)/2.5,0,1);
  if(!facing&&input.exit&&input.tube>0)yaw+=wrap(Math.atan2(input.exit.z,input.exit.x)-yaw)*.65*clamp(input.tube,0,1);
  let climb=horizontal>.5?Math.atan2(this.velocity.y,horizontal):0;
  if(!facing&&input.glance&&(input.glanceWeight??0)>0&&!input.airborne&&!input.wipeout){
   this.v.subVectors(input.glance,input.head);
   const off=wrap(Math.atan2(this.v.z,this.v.x)-yaw),w=clamp(input.glanceWeight!,0,1)*clamp((Math.cos(off)+.35)/.6,0,1);
   yaw+=off*w;
   climb+=(Math.atan2(this.v.y,Math.hypot(this.v.x,this.v.z))-climb)*w;
  }
  const lead=povPitch(climb,input.tube,input.airborne);
  const pitch=face&&!flying?clamp(lead+(Math.asin(clamp(face.y,-1,1))-lead)*POV_HEAD_PITCH_SHARE,-.85,.3):lead;
  this.faceYaw=face?Math.atan2(face.z,face.x):NaN;this.facePitch=face?Math.asin(clamp(face.y,-1,1)):NaN;
  // Roll: share of the deck's tilt across the gaze; none for reduced motion or upside down.
  this.look.set(Math.cos(yaw),0,Math.sin(yaw));this.right.set(-this.look.z,0,this.look.x);
  const deckUp=input.deck.y;
  const roll=input.reducedMotion||input.airborne||input.wipeout||deckUp<.2?0:clamp(Math.asin(clamp(input.deck.dot(this.right),-1,1))*POV_ROLL_SHARE,-POV_ROLL_MAX,POV_ROLL_MAX);
  // Eyes steady the view: quick to follow a carve, slow to settle tumbling.
  // With the head: as quick as the head turns, only its jitter smoothed.
  const tauYaw=input.wipeout?.45:facing?POV_HEAD_TAU*(input.reducedMotion?3:1):input.reducedMotion?.22:.13;
  if(first){this.yaw=yaw;this.pitch=pitch;this.roll=roll;}
  else{this.yaw+=wrap(yaw-this.yaw)*ease(dt,tauYaw);this.pitch+=(pitch-this.pitch)*ease(dt,facing?.1:input.airborne?.3:.16);this.roll+=(roll-this.roll)*ease(dt,.14);}
  this.look.set(Math.cos(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.sin(this.yaw)*Math.cos(this.pitch));
  this.right.set(-Math.sin(this.yaw),0,Math.cos(this.yaw));
  this.up.set(0,1,0).multiplyScalar(Math.cos(this.roll)).addScaledVector(this.right,Math.sin(this.roll));
  if(flying&&frameOf(this.view,this.look,this.up)){
   // With reduced motion only the spin turns it (the turn's twist about the vertical; held mid-flip, where it has
   // none): the horizon stays level through flips.
   if(input.reducedMotion){const n=Math.hypot(this.turn.y,this.turn.w);if(n>.2)this.twist.set(0,this.turn.y/n,0,this.turn.w/n);this.view.premultiply(this.twist);}
   else this.view.premultiply(this.turn);
   this.held.copy(this.view);this.airLock=1;
  }else if(this.airLock>0){
   this.airLock*=1-ease(dt,POV_AIR_EASE);if(this.airLock<.002)this.airLock=0;
   if(frameOf(this.view,this.look,this.up))this.view.slerp(this.held,this.airLock);
  }
  if(this.airLock>0){this.look.copy(X).applyQuaternion(this.view);this.up.copy(Y).applyQuaternion(this.view);}
  // The eye: at the head, but in a tumble the head swings around the body, so hold the eye steadier above the board;
  // in the air, over the board on the body's up (which a flip carries round). Turned with the body, it sits up and
  // forward in the view's own frame.
  if(input.wipeout)this.steady.set(0,1.45,0).add(input.anchor);
  else this.steady.copy(input.deck).multiplyScalar(Math.max(.5,this.v.subVectors(input.head,input.anchor).dot(input.deck))).add(input.anchor);
  this.eye.copy(input.head).lerp(this.steady,input.wipeout?.65:POV_AIR_EYE*this.airLock);
  this.v.set(Math.cos(this.yaw)*POV_EYE_FORWARD,POV_EYE_UP,Math.sin(this.yaw)*POV_EYE_FORWARD);
  if(this.airLock>0)this.v.lerp(this.steady.copy(this.up).multiplyScalar(POV_EYE_UP).addScaledVector(this.look,POV_EYE_FORWARD),this.airLock);
  this.eye.add(this.v);
  if(first)this.position.copy(this.eye);else this.position.lerp(this.eye,ease(dt,.035));
  this.target.copy(this.position).add(this.look);
  this.flew=flying;
  const L=input.lens??POV_LENS,speedFov=input.reducedMotion?0:L.speed*clamp((input.speed-6)/10,0,1);
  const lens=L.base+speedFov+L.tube*clamp(input.tube,0,1);
  // Keep at least ~90 degrees across on a portrait screen.
  const portrait=2*Math.atan(Math.tan(45*Math.PI/180)/Math.max(.45,input.aspect))*180/Math.PI;
  const goal=clamp(Math.max(lens,input.aspect<1?portrait:0),40,110);
  this.fov=first?goal:this.fov+(goal-this.fov)*ease(dt,.4);
  this.initialized=true;
 }
}
