import * as T from 'three';
import {createHumanoidPopup,limbFrame,popupTargets,solveHinge} from './humanoid-popup';
import {BOARD,boardWidth,boardRocker} from './surf-board';
import type {BodyMotion} from './surf-body-motion';
import {ridingGesture} from './surf-ride-gestures';
import type {ReferenceTurnPose} from './reference-turn';

/** Animation inputs only. Board forces and the input response live in surf-dynamics. */
export interface HumanoidRideInput {
 lean:number;compression:number;rearLoad:number;power?:number;grab?:number;yawRate?:number;balanceRoll?:number;
 action?:Pick<BodyMotion,'load'|'drive'|'follow'|'look'|'side'>;
 /** Latch the chosen rail on grab entry; a held grab must not cross the deck. */
 grabRail?:number;
 armDrag?:number;armDragSide?:number;
 /** Actual sampled water point in the rig's board-local frame, at the palm. */
 armDragTarget?:readonly [number,number,number];
 /** World up expressed in board coordinates, including its up/downface pitch. */
 gravityUp?:readonly [number,number,number];
 reference?:ReferenceTurnPose;
 /** Finale-only relaxed standing blend; ordinary surfing remains untouched. */
 finishStand?:number;
 /** Results-only gestures, blended through the same bounded limb IK. */
 finishReaction?:{win:number;lose:number;pulse:number;shake:number};
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const X=V(1),Y=V(0,1),Z=V(0,0,1);
const clamp=T.MathUtils.clamp;
const standing=popupTargets(1.85);
export function humanoidRideTargets(input:HumanoidRideInput){
 // Gameplay trim starts at .25 and an ordinary held rail reaches about .65.
 // Map that useful range to a readable crouch; retain extra travel for ×/Shift.
 const rawCompression=clamp(input.compression,0,1);
 const compression=rawCompression<=.65?clamp((rawCompression-.20)/.45,0,1)*.8:.8+clamp((rawCompression-.65)/.30,0,1)*.2;
 const lean=.95*Math.tanh(clamp(input.lean,-.95,.95)*2)/Math.tanh(1.9);
 const rearLoad=clamp(input.rearLoad,.25,.8),power=clamp(input.power??0,0,1),grab=clamp(input.grab??0,0,1);
 const balanceRoll=input.gravityUp?0:clamp(input.balanceRoll??0,-1.2,1.2);
 const load=clamp(input.action?.load??0,0,1),drive=Math.pow(clamp(input.action?.drive??0,0,1),1.5);
 const follow=clamp(input.action?.follow??0,0,1),look=clamp(input.action?.look??0,-1,1);
 const side=clamp(input.action?.side??0,-1,1);
 // Complete the whole supported reach before the raw >.95 diagnostic threshold:
 // moving only the wrist early can leave the shoulder too far from the rail.
 // Keep the established early reach speed. A cubic Hermite finish joins its
 // unit slope at .8 to a stationary contact pose at .95, without a boundary pop.
 const finish=clamp((grab-.8)/.15,0,1);
 const reaching=grab<=.8?grab:.8+.2*(.75*finish+1.5*finish*finish-1.25*finish*finish*finish);
 const contact=input.grabRail===undefined?0:reaching;
 const grabRail=(input.grabRail??-1)<0?-1:1;
 // Turn commitment is a shared rotation about the support-frame board axis,
 // not a subtraction from the anatomical hip hinge. Apply it AFTER reference
 // blending too: a weight-one authored pose must still respond to live load.
 // Smooth, signed and bounded to .57 rad; release reduces commitment without
 // changing the gravity frame (which keeps steep/inverted boards head-up).
 // Square (power) commits the body further into the turn.
 const turnLean=new T.Quaternion().setFromAxisAngle(X,-.60*lean*(.45+.55*load)*(1+.5*power));
 const upright=new T.Quaternion();
 if(input.gravityUp){
  const up=V(...input.gravityUp).normalize();
  upright.setFromUnitVectors(Y,up).slerp(new T.Quaternion(),.18+.82*contact);
 }
 // Surfing starts flexed: trim is not an upright standing rest pose. Keep
 // extension below standing height and reserve compression travel for turns.
 const pelvis=V(-.25-(rearLoad-.5)*.35-load*.025+drive*.03,.64-compression*.29-power*.10-load*.025+drive*.075,-.10-lean*.18).applyAxisAngle(X,balanceRoll*.6);
 if(input.reference){
  pelvis.lerp(V(...input.reference.pelvis),input.reference.weight);
 }
 pelvis.sub(V(-.25,.10,0)).applyQuaternion(turnLean).applyQuaternion(upright).add(V(-.25,.10,0));
 // Rear-foot loading moves the hips, so the rear knee folds more while the
 // front leg supports the arc. IK retains both fixed ankles and bone lengths.
 pelvis.x-=.12*(rearLoad-.5)*load*(1-contact);
 pelvis.lerp(V(-.27,.27,grabRail<0?.04:-.13),contact);
 const finishStand=clamp(input.finishStand??0,0,1);
 pelvis.lerp(V(-.25,.88,-.015),finishStand);
 const feet=standing.feet.map((foot,i)=>foot.clone().lerp(V(i===0?-.03:-.47,foot.y,foot.z),finishStand));
 const drag=grab<.01?clamp(input.armDrag??0,0,1):0;
 if(input.armDragTarget){
  // Feet stay planted below. Shift the supported hips toward the wall and
  // lower slightly; the leg solve still bounds reach and knee folding.
  pelvis.lerp(V(-.27,.29,clamp(input.armDragTarget[2]*.28,-.25,.25)),drag);
 }
 return {
  lean,compression,rearLoad,power,grab,drag,balanceRoll,load,drive,follow,look,side,contact,grabRail,upright,turnLean,yaw:clamp(input.yawRate??0,-2,2),pelvis,
  // Neither the ankle targets nor foot yaw follows the leaning ribcage.
  feet,footRotations:standing.footRotations,finishStand,
 };
}

/** Procedural riding layer on the imported hierarchy, with board-local foot IK.
 * Solve in a separate matrix cache rather than world coordinates: the wave can
 * translate, roll and mirror its parent without contaminating the joint solve.
 * The pop-up mixer remains owned by the rig and is not advanced during riding.
 */
export function createHumanoidRide(rig:ReturnType<typeof createHumanoidPopup>){
 const {root,rests}=rig;
 const get=(name:string)=>{const r=rests.get(name);if(!r)throw new Error(`Missing riding bone: ${name}`);return r;};
 // A replacement skin can join this hierarchy after the solver is created.
 // Cache on first use so finale poses also support asynchronously loaded skins.
 const matrices=new WeakMap<T.Object3D,T.Matrix4>();
 const matrix=(o:T.Object3D)=>{let value=matrices.get(o);if(!value){value=new T.Matrix4();matrices.set(o,value);}return value;};
 function updateBranch(o:T.Object3D){
  if(o===root)matrix(o).identity();
  else {o.updateMatrix();matrix(o).multiplyMatrices(matrix(o.parent!),o.matrix);}
  for(const child of o.children)updateBranch(child);
 }
 const position=V(),scale=V(),parentQ=new T.Quaternion();
 const point=(name:string)=>V().setFromMatrixPosition(matrix(get(name).bone));
 function worldQ(name:string,q:T.Quaternion){
  const bone=get(name).bone;
  matrix(bone.parent!).decompose(position,parentQ,scale);
  bone.quaternion.copy(parentQ.invert().multiply(q)).normalize();updateBranch(bone);
 }
 const orient=(name:string,delta:T.Quaternion)=>worldQ(name,delta.clone().multiply(get(name).q));
 const frames=new Map<string,T.Quaternion>();
 function prepare(name:string,child:string,normal:T.Vector3){
  frames.set(name,limbFrame(get(child).p.clone().sub(get(name).p),normal).invert().multiply(get(name).q));
 }
 for(const s of ['l','r']){
  prepare(`thigh_${s}`,`calf_${s}`,X);prepare(`calf_${s}`,`foot_${s}`,X);
  // Mirrored arm chains need opposite bind-frame roll references. Using +Y
  // for both put a half-turn into the front humerus and collapsed its shoulder.
  // Carry the same roll through the forearm so the elbow only hinges, rather
  // than counter-twisting 180 degrees. Elbow/hand IK positions stay unchanged.
  const armNormal=s==='l'?Y.clone().negate():Y;
  prepare(`upperarm_${s}`,`lowerarm_${s}`,armNormal);
  prepare(`lowerarm_${s}`,`hand_${s}`,armNormal);
  prepare(`hand_${s}`,`middle_01_${s}`,Z);
 }
 const length=(a:string,b:string)=>get(a).p.distanceTo(get(b).p);
 const lengths=['l','r'].map(s=>({thigh:length(`thigh_${s}`,`calf_${s}`),calf:length(`calf_${s}`,`foot_${s}`),upper:length(`upperarm_${s}`,`lowerarm_${s}`),lower:length(`lowerarm_${s}`,`hand_${s}`)}));
 // Ask the same hinge solver for its minimum legal distance (150° flexion),
 // instead of treating a folded leg as having zero minimum reach.
 const legReach=lengths.map(l=>({min:solveHinge(V(),V(),Y,l.thigh,l.calf).end.length()+.002,max:l.thigh+l.calf-.012}));
 function aim(name:string,target:T.Vector3,normal:T.Vector3){worldQ(name,limbFrame(target.clone().sub(point(name)),normal).multiply(frames.get(name)!));}
 const inverse=new T.Matrix4(),delta=new T.Quaternion();
 return {
  update(input:HumanoidRideInput){
   const t=humanoidRideTargets(input),c=t.compression,lean=t.lean;
   const reaction=input.finishReaction,win=clamp(reaction?.win??0,0,1)*t.finishStand,lose=clamp(reaction?.lose??0,0,1)*t.finishStand;
   const pulse=clamp(reaction?.pulse??0,-1,1),shake=clamp(reaction?.shake??0,-1,1);
   // glTF rotations are float32; normalize untouched joints too, so a rest
   // rotation cannot introduce tiny pose-dependent scaling into the chain.
   for(const r of rests.values()){r.bone.quaternion.copy(r.localQ).normalize();r.bone.position.copy(r.localP);}
   updateBranch(root);
   const pelvis=get('pelvis').bone;
   pelvis.position.copy(t.pelvis).applyMatrix4(inverse.copy(matrix(pelvis.parent!)).invert());
   const hips=new T.Quaternion().setFromEuler(new T.Euler(.12+t.balanceRoll*.6,-lean*.18+t.look*.14,-.08-t.load*.08,'YXZ'));
   hips.premultiply(t.turnLean);
   hips.slerp(new T.Quaternion().setFromEuler(new T.Euler(t.grabRail<0?-.20:.55,.08,0,'YXZ')),t.contact);
   hips.premultiply(t.upright);
   hips.slerp(new T.Quaternion(),t.finishStand);
   orient('pelvis',hips);
   // Project the shared pelvis into both leg reach shells after reference and
   // gravity blending. Both excessive extension and excessive folding would
   // otherwise make the hinge solver move a planted ankle off its target.
   for(let pass=0;pass<16;pass++){
    let correction=0;
    for(let i=0;i<2;i++){
     const offset=point(i===0?'thigh_l':'thigh_r').sub(t.feet[i]);
     const distance=offset.length(),wanted=clamp(distance,legReach[i].min,legReach[i].max);
     if(Math.abs(wanted-distance)>1e-7){
      if(distance<1e-8)offset.copy(Y);else offset.multiplyScalar(1/distance);
      const corrected=point('pelvis').addScaledVector(offset,wanted-distance);
      pelvis.position.copy(corrected).applyMatrix4(inverse.copy(matrix(pelvis.parent!)).invert());updateBranch(pelvis);
      correction=Math.max(correction,Math.abs(wanted-distance));
     }
    }
    if(correction<1e-7)break;
   }
   // Hinge in the torso's yawed anatomical frame, then lean the whole body in
   // the support frame. Subtracting lean inside this Euler angle used to erase
   // the hinge on one rail, including the weight-one reference path.
   const fold=.40+c*.18+t.load*.12-t.drive*.08;
   const chestRoll=clamp(fold,-.20,.92);
   const chest=new T.Quaternion().setFromEuler(new T.Euler(chestRoll+t.balanceRoll,.20+lean*.38+t.yaw*.08+t.look*.34+t.follow*t.side*.26,-.18-(t.rearLoad-.5)*.20-t.drive*.03-t.load*.25,'YXZ'));
   if(input.reference){
    const r=input.reference;
    chest.slerp(new T.Quaternion().setFromEuler(new T.Euler(r.fold+t.balanceRoll,.20+r.twist,-.24-t.load*.15,'YXZ')),r.weight);
   }
   chest.premultiply(t.turnLean);
   chest.slerp(new T.Quaternion().setFromEuler(new T.Euler(t.grabRail<0?-1.32:1.7,.20,-.08,'YXZ')),t.contact);
   chest.premultiply(t.upright);
   if(input.armDragTarget){
    // A farther wall calls for a torso lean, not a longer arm. A nearby low
    // target uses the existing crouch with a much smaller extra lean.
    const toward=input.armDragTarget[2]<0?-1.35:1.65;
    chest.slerp(new T.Quaternion().setFromEuler(new T.Euler(toward,.20,-.08,'YXZ')),t.drag);
   }
   chest.slerp(new T.Quaternion().setFromEuler(new T.Euler(.03,.16,0,'YXZ')),t.finishStand);
   if(win+lose>0)chest.multiply(new T.Quaternion().setFromEuler(new T.Euler(-.10*win+.20*lose,.03*win*pulse,0)));
   // Distribute the bend through the spine instead of hinging the entire body.
   ['spine_01','spine_02','spine_03'].forEach((name,i)=>orient(name,hips.clone().slerp(chest,(i+1)/3)));
   const gaze=new T.Quaternion().setFromEuler(new T.Euler(.035+t.balanceRoll,.72+t.yaw*.22+t.look*.30,-.02-t.drive*.08,'YXZ'));
   gaze.premultiply(t.turnLean);
   gaze.slerp(new T.Quaternion().setFromEuler(new T.Euler(t.grabRail*.52,.85,-.05,'YXZ')),t.contact);
   gaze.premultiply(t.upright);
   if(win+lose>0)gaze.slerp(new T.Quaternion().setFromEuler(new T.Euler(-.12*win+.38*lose,.16+.20*shake*lose,0,'YXZ')),Math.max(win,lose));
   orient('neck_01',chest.clone().slerp(gaze,.55));orient('Head',gaze);
   let maxFootError=0,maxArmClamp=0;
   const gesture=ridingGesture({lean,compression:c,load:t.load,drive:t.drive,follow:t.follow,side:t.side});
   for(let i=0;i<2;i++){
    const s=i===0?'l':'r',side=i===0?1:-1,l=lengths[i];
    const thigh=`thigh_${s}`,calf=`calf_${s}`,foot=`foot_${s}`;
    // Knees track toward the toes, with modest independent front/rear flexion.
    const pole=V(i===0?.15:.38,.35,1).applyQuaternion(t.upright)
     .lerp(V(i===0?.32:-.08,.10,1).applyQuaternion(hips),t.contact).normalize();
    const leg=solveHinge(point(thigh),t.feet[i],pole,l.thigh,l.calf);
    aim(thigh,leg.joint,leg.normal);aim(calf,leg.end,leg.normal);
    worldQ(foot,t.footRotations[i].clone().multiply(get(foot).q));
    maxFootError=Math.max(maxFootError,point(foot).distanceTo(t.feet[i]));
    // Small clavicle lead, then a hanging upper arm and forward-leading forearm.
    orient(`clavicle_${s}`,chest.clone().multiply(delta.setFromAxisAngle(Y,side*.035*Math.abs(lean))));
    const upper=`upperarm_${s}`,lower=`lowerarm_${s}`,hand=`hand_${s}`;
    const shoulder=point(upper);
    // Authored hand trajectories distinguish open balance, rail loading and
    // release/sweep. Elbow and wrist still use the corrected anatomical chain.
    const reach=V(...gesture.hands[i]);
    if(input.reference)reach.lerp(V(...input.reference.hands[i]),input.reference.weight);
    reach.lerp(V(i===0?.06:-.06,-.48,.05),t.finishStand);
    // Open celebratory hands above the shoulders; frustration gathers the
    // forearms, throws them down, then keeps them tense beside the hips.
    reach.lerp(V(side*.24,.31+.065*pulse,.13),win);
    reach.lerp(V(side*(.10+.025*pulse),-.16-.27*pulse,.29-.20*pulse),lose);
    reach.applyQuaternion(chest);
    const target=shoulder.clone().add(reach);
    if(i===1&&(input.armDrag??0)>0&&t.grab<.01){
     // Trailing palm reaches outside the board toward the wave wall, with an
     // anatomical reach clamp below. This is distinct from grasping the rail.
     target.lerp(input.armDragTarget?V(...input.armDragTarget):V(-.55,.14,(input.armDragSide??-1)*.48),clamp(input.armDrag??0,0,1));
    }
    // The r chain belongs to the rear foot; l is the front foot. Rear hand
    // grabs either rail; front hand remains free to balance.
    const grabbing=i===1;
    const grabDirection=V(0,-.72,t.grabRail*.69).normalize();
    const grabQ=limbFrame(grabDirection,X).multiply(frames.get(hand)!);
    if(grabbing&&t.grab>0){
     if(input.grabRail===undefined)target.lerp(V(-.10,.11,-.22*Math.tanh(lean*3+.2)),t.grab);
     else {
      const palmOffset=get(`middle_01_${s}`).p.clone().sub(get(hand).p).multiplyScalar(.55).applyQuaternion(get(hand).q.clone().invert()).applyQuaternion(grabQ);
      // Rear-hand rail point between the feet, 25 cm ahead of the rear ankle.
      const rail=V(-.45,boardRocker(-.45)+.012,t.grabRail*boardWidth((-.45-BOARD.tail)/BOARD.length));
      // Wrist, body support and orientation share the smooth contact envelope.
      target.lerp(rail.sub(palmOffset),t.contact);
     }
    }
    const armReach=target.clone().sub(shoulder),wanted=armReach.length(),limit=(l.upper+l.lower)*.96;
    if(wanted>limit)target.copy(shoulder).add(armReach.setLength(limit));
    // Keep the elbow pole lateral to the reach. A downward pole can become
    // collinear with a descending grab and flip the entire elbow plane.
    // The free elbow follows the shoulder frame, below and behind the reach.
    // Transport its bend plane with the chest, instead of leaving it fixed to
    // the board while the ribcage turns. Preserve the proven grab-contact pole.
    const elbowPole=V(side*.55,-.50+side*lean*.45,-.50).applyQuaternion(chest)
     .lerp(V(side,.15,-.3).applyQuaternion(t.upright),grabbing?t.contact:0);
    const arm=solveHinge(shoulder,target,elbowPole,l.upper,l.lower);
    maxArmClamp=Math.max(maxArmClamp,arm.unreachable+Math.max(0,wanted-limit));
    aim(upper,arm.joint,arm.normal);aim(lower,arm.end,arm.normal);
    const handDirection=arm.end.clone().sub(arm.joint).normalize();
    // A small relaxed wrist drop, transported with the chest rather than a
    // rigid paddle hand. Contact fully overrides it; no wrist roll interpolation.
    handDirection.lerp(V(0,-1,.12).applyQuaternion(chest),.075*(1-t.contact)).normalize();
    // Transport wrist roll with the elbow plane. Interpolating two moving
    // absolute quaternions previously switched shortest arcs at 180 degrees,
    // snapping the wrist on grab entry. Only bend direction toward the rail;
    // retain the stable arm-plane normal throughout the transition.
    if(grabbing)handDirection.lerp(grabDirection,t.contact).normalize();
    const handQ=limbFrame(handDirection,arm.normal).multiply(frames.get(hand)!);
    worldQ(hand,handQ);
    if(i===1&&input.armDragTarget&&t.drag>.01){
     // Palm, not wrist, meets the sampled wall. Iterate the small wrist-to-palm
     // offset with the same hinge limits; never stretch bones to fake contact.
     const palmTarget=V(...input.armDragTarget);
     for(let pass=0;pass<3;pass++){
      const palm=point(hand).lerp(point(`middle_01_${s}`),.55);
      const correction=palmTarget.clone().sub(palm).multiplyScalar(t.drag);
      const wrist=point(hand).add(correction);
      const solved=solveHinge(shoulder,wrist,elbowPole,l.upper,l.lower);
      aim(upper,solved.joint,solved.normal);aim(lower,solved.end,solved.normal);
      worldQ(hand,handQ);
     }
    }
   }
   root.updateWorldMatrix(true,true);
   const palm=point('hand_r').lerp(point('middle_01_r'),.55);
   const rail=V(-.45,boardRocker(-.45)+.012,t.grabRail*boardWidth((-.45-BOARD.tail)/BOARD.length));
   return {maxFootError,maxArmClamp,palm:palm.toArray() as [number,number,number],grabError:input.grabRail!==undefined&&t.grab>.95?palm.distanceTo(rail):null};
  },
 };
}
