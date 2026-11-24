import * as T from 'three';

/** Hands the rider over from the whole pose he was last drawn in (the clip and every procedural layer over it: the
 * power-carve crouch, the climb's upright, the drive lead) to the one now asked for, eased over a set time. For a move
 * whose own clip takes over from the ride's: those layers switch off with the old clip, and the body jumped in one
 * frame (the backside Square re-entry: head and chest 0.6 m at the hit, held there by its slow motion).
 *
 * update() after every other layer of the frame's pose; restore() before any of them next frame (the last one on is
 * the first one off). It remembers the pose it leaves each frame, so start() hands over from what was on screen. */
export function createPoseHandoff(model:T.Object3D){
 const bones:T.Object3D[]=[];model.traverse(o=>{if((o as T.Bone).isBone)bones.push(o);});
 const pose=()=>bones.map(()=>({p:new T.Vector3(),q:new T.Quaternion()}));
 const shown=pose(),from=pose(),saved=pose();
 let length=0,elapsed=0,applied=false,seen=false;
 return {
  /** Put the bones back as the other layers left them. */
  restore(){
   if(!applied)return;
   bones.forEach((b,i)=>{b.position.copy(saved[i].p);b.quaternion.copy(saved[i].q);});applied=false;
  },
  /** Hand over from the pose shown last frame, over `seconds`. */
  start(seconds:number){
   if(!seen||!(seconds>0))return;
   bones.forEach((_,i)=>{from[i].p.copy(shown[i].p);from[i].q.copy(shown[i].q);});length=seconds;elapsed=0;
  },
  /** No hand-over under way. */
  clear(){length=elapsed=0;},
  /** This frame's pose, blended from the handed-over one by what is left of the hand-over (eased); returns the share
   * of the new pose shown. */
  update(dt:number){
   let share=1;
   if(elapsed<length){
    elapsed=Math.min(length,elapsed+(Number.isFinite(dt)?Math.max(0,dt):0));
    const t=elapsed/length;share=t*t*(3-2*t);
    if(share<1){
     bones.forEach((b,i)=>{saved[i].p.copy(b.position);saved[i].q.copy(b.quaternion);b.position.lerp(from[i].p,1-share);b.quaternion.slerp(from[i].q,1-share);});
     applied=true;model.updateMatrixWorld(true);
    }
   }
   bones.forEach((b,i)=>{shown[i].p.copy(b.position);shown[i].q.copy(b.quaternion);});seen=true;
   return share;
  },
  get active(){return elapsed<length;},
 };
}
