import {Vector3,type Box3} from 'three';

/** Skate cam (the user, Nov 10 2026, with two skateboarding-game frames: "directly behind at all times · doesnt rotate if
 * skater rotates · slightly above"): a chase camera locked in behind the way the rider is going over the wave, as the
 * skateboarding games' camera is behind the way the skater rolls. It turns with the line of travel (along the line, and
 * up or down the face as far as that moves him across the water: SkateCamInput.travel), never with the board or the body,
 * so a spin, a reverse or a flip turns him round in front of it while it holds its line; in the air it holds the take-off's
 * line until he lands.
 * - `back` m behind him and `up` m over the board, looking at a point `aim` m up him and `ahead` m on along the travel,
 *   through a `lens`-degree lens (vertical).
 * - It swings round behind a new line of travel on a critically damped spring of time constant `turn` s (no jolt as a
 *   swing starts or stops: 90% of the way round in about 4 x `turn`); travel slower than `still` m/s across the water
 *   (paddling, a stall, straight up a vertical face) steers it less, down to not at all.
 * - It keeps `clearance` m over the water and the rocks and its sightline to him `sight` m over the face, rising to that
 *   with time constant `rise` s and settling back with `settle` s, at most `most` m.
 * - In the air it backs off along its line, at once, as far as his whole body (`body` m round the aim, or the air's
 *   bounds) takes to fit `fit` of the frame, easing back in with `settle` s. */
export const SKATE_CAM={back:4.8,up:2.3,aim:1,ahead:1.6,lens:58,turn:.15,still:2,clearance:.8,sight:.5,rise:.05,settle:.45,most:10,body:2,fit:.84};
export const SKATE_CAM_VIEW='skate-cam';
export interface SkateCamInput {
 /** The rider (wave-local, before mirroring). */
 rider:Vector3;
 /** Which way he is travelling over the wave (wave-local, before mirroring; m/s, y ignored), if known: on the water,
  * not in the air or a wipeout. */
 travel?:Vector3;
 airborne:boolean;
 /** His turning body in the air (wave-local, before mirroring), when known. */
 airBounds?:Box3;
 aspect:number;
 /** The highest water (the ridden wave) or ground at a wave-local point, where known. */
 floor?:(x:number,z:number)=>number|undefined;
}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const wrap=(a:number)=>a-2*Math.PI*Math.round(a/(2*Math.PI));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

/** The skate cam's rig, wave-local before mirroring (GameCameraRig mirrors it to the break). */
export class SkateCam {
 readonly position=new Vector3();readonly target=new Vector3();
 fov=SKATE_CAM.lens;
 /** The line it films along (rad, wave-local: 0 down the line, toward +z the beach), and the travel's line, unwrapped
  * (so a long turn keeps turning the way it is going). */
 yaw=0;private goal=0;private spin=0;
 /** Its rise over the water (m) and the air's back-off (m), eased. */
 private lift=0;private reach=0;private ready=false;
 private dir=new Vector3();private look=new Vector3();private point=new Vector3();
 reset(){this.ready=false;}
 update(i:SkateCamInput,dt:number,snap=false){
  const C=SKATE_CAM,r=i.rider,first=snap||!this.ready;dt=clamp(dt,0,.1);
  const t=i.travel,flat=t?Math.hypot(t.x,t.z):0;
  // (The travel's line, read at once from a clear line of travel and not at all from too slow a one.)
  const w=t&&!i.airborne?smooth(C.still*.25,C.still,flat):0;
  if(w>0)this.goal+=wrap(Math.atan2(t!.z,t!.x)-this.goal)*(first?1:1-Math.exp(-dt*w/.03));
  if(first){this.yaw=this.goal;this.spin=0;}
  else{
   // (A critically damped spring, stepped exactly.)
   const k=1/C.turn,x=this.yaw-this.goal,e=Math.exp(-k*dt),c=(this.spin+k*x)*dt;
   this.yaw=this.goal+(x+c)*e;this.spin=(this.spin-k*c)*e;
  }
  const d=this.dir.set(Math.cos(this.yaw),0,Math.sin(this.yaw));
  this.target.copy(r).addScaledVector(d,C.ahead).y+=C.aim;
  const P=this.position.copy(r).addScaledVector(d,-C.back);P.y+=C.up;
  // In the air: back off along the line till his whole body fits (at once; easing back in after).
  const base=P.distanceTo(this.target),half=Math.atan(Math.tan(C.lens*Math.PI/360)*Math.min(1,Math.max(.45,i.aspect))*C.fit);
  let radius=0;
  if(i.airborne){
   radius=C.body;
   const b=i.airBounds;
   if(b&&!b.isEmpty())for(let n=0;n<8;n++)radius=Math.max(radius,this.point.set(n&1?b.max.x:b.min.x,n&2?b.max.y:b.min.y,n&4?b.max.z:b.min.z).distanceTo(this.target));
  }
  const reach=Math.max(0,radius/Math.sin(half)-base);
  this.reach=first||reach>this.reach?reach:this.reach+(reach-this.reach)*(1-Math.exp(-dt/C.settle));
  if(this.reach>0)P.sub(this.target).multiplyScalar((base+this.reach)/base).add(this.target);
  // Over the water and the rocks, its sightline to him clear of the face (a drop: it is up the face behind him).
  let lift=0;
  if(i.floor){
   const L=this.look.copy(r);L.y+=C.aim;
   let need=-Infinity;
   const under=i.floor(P.x,P.z);if(under!==undefined)need=under+C.clearance;
   for(let k=1;k<5;k++){
    const s=k/5,q=this.point.lerpVectors(P,L,s),floor=i.floor(q.x,q.z);
    if(floor!==undefined)need=Math.max(need,(floor+C.sight-L.y*s)/(1-s));
   }
   lift=clamp(need-P.y,0,C.most);
  }
  this.lift=first?lift:this.lift+(lift-this.lift)*(1-Math.exp(-dt/(lift>this.lift?C.rise:C.settle)));
  P.y+=this.lift;
  this.fov=C.lens;this.ready=true;
 }
}
