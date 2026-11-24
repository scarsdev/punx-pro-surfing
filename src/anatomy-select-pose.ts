import * as T from 'three';
import {limbFrame,solveHinge} from './humanoid-popup';
import {breathingPose,selectFootAnchor,selectIdle} from './player-select-pose';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1),X=V(1);
/** The anatomy pilot's ready stance on the selection board, as the roster's
 * (player-select-pose.ts): feet across the board at the game's stations, knees
 * over the toes, chest to camera, head turned to the nose, arms out low for
 * balance; `depth` sinks him deeper into it. Feet are IK anchors; the chest,
 * gaze and arms have separate curves rather than translating a whole rig.
 * Moving on the spot with the roster's selectIdle. */
export function createAnatomySelectPose(model:T.Group){
 model.updateMatrixWorld(true);
 const rests=new Map<string,{bone:T.Bone;p:T.Vector3;q:T.Quaternion;localP:T.Vector3;localQ:T.Quaternion}>();
 model.traverse(o=>{if(o instanceof T.Bone)rests.set(o.name,{bone:o,p:o.getWorldPosition(V()),q:o.getWorldQuaternion(new T.Quaternion()),localP:o.position.clone(),localQ:o.quaternion.clone()});});
 const get=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Selection rig is missing ${n}`);return r;};
 const point=(n:string)=>get(n).bone.getWorldPosition(V());
 const worldQ=(n:string,q:T.Quaternion)=>{const b=get(n).bone;b.quaternion.copy(b.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const orient=(n:string,x:number,y:number,z:number)=>worldQ(n,new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')).multiply(get(n).q));
 const frames=new Map<string,T.Quaternion>();
 for(const side of ['l','r'])for(const chain of [['upperarm','lowerarm','hand'],['thigh','calf','foot']]){
  const [a,b,c]=chain.map(n=>`${n}_${side}`),d0=get(b).p.clone().sub(get(a).p),d1=get(c).p.clone().sub(get(b).p),normal=V().crossVectors(d0,d1).normalize();
  frames.set(a,limbFrame(d0,normal).invert().multiply(get(a).q));frames.set(b,limbFrame(d1,normal).invert().multiply(get(b).q));
 }

 function aim(n:string,child:string,target:T.Vector3,normal:T.Vector3,restNormal:T.Vector3){
  let correction=frames.get(n);if(!correction){correction=limbFrame(get(child).p.clone().sub(get(n).p),restNormal).invert().multiply(get(n).q);frames.set(n,correction);}
  worldQ(n,limbFrame(target.clone().sub(point(n)),normal).multiply(correction));
 }
 const feet=['l','r'].map((side,i)=>selectFootAnchor(i===0,get(`foot_${side}`).p));
 // Front foot turned a little toward the nose, back foot near square to the stringer.
 const footYaw=[.38,.08].map(a=>new T.Quaternion().setFromAxisAngle(Y,a));
 const pelvisRest=get('pelvis').p.clone();
 let reachError=0;
 function sample(time:number,variant=0,confirm=0,depth=0,land=0){
  for(const r of rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
  model.updateWorldMatrix(true,true);reachError=0;
  // A brief, readable salute on confirmation, then cut to the VS intro.
  // (`land`, 1 to 0: the crouch he lands in out of the spout, as the roster's.)
  const salute=Math.sin(Math.min(1,confirm)*Math.PI*.5),still=(1-.8*salute)*(1-land);
  const idle=selectIdle(time,variant),dip=idle.dip*still,shift=idle.shift*still,roll=idle.roll*still,lagDip=idle.lagDip*still,lagShift=idle.lagShift*still,breath=idle.breath;
  const pelvis=get('pelvis').bone;
  // Hips between the feet, sunk into the stance and a touch back over the
  // heels, pumping down and rocking into each foot as it loads.
  pelvis.position.copy(pelvis.parent!.worldToLocal(pelvisRest.clone().add(V(shift*.045,-.17-dip*.055-depth*.12+salute*.03-land*.3,-.035-dip*.015-depth*.04-land*.07))));
  orient('pelvis',.03+dip*.05+land*.3,.08+shift*.06,-shift*.06);
  orient('spine_01',.05+dip*.04+land*.4,.05+shift*.03,-shift*.03);
  orient('spine_02',.07+dip*.04-breath*.045,.07-shift*.01,shift*.01+roll*.015);
  // The chest counters the hips and rolls with the pump, and opens on each breath.
  orient('spine_03',.06+dip*.05+depth*.12+land*.6-breath*.065,.10-shift*.06,roll*.035);
  orient('neck_01',-.02-dip*.03+breath*.1+land*.25,.12-shift*.03,-roll*.02);
  breathingPose(breath,n=>rests.get(n),worldQ);
  // Looking down the line, toward the nose, the head a beat behind the body.
  orient('Head',.08+(lagDip-dip)*.08-salute*.12-land*.1,.62-lagShift*.04+.05*Math.sin(time*.7+variant)-salute*.45,-roll*.02);
  for(const [i,side] of ['l','r'].entries()){
   const thigh=`thigh_${side}`,calf=`calf_${side}`,foot=`foot_${side}`;
   // Knees forward over the toes, a little out toward each end of the board.
   const leg=solveHinge(point(thigh),feet[i],V(i===0?.3:-.3,.03,1),get(thigh).p.distanceTo(get(calf).p),get(calf).p.distanceTo(get(foot).p));
   aim(thigh,calf,leg.joint,leg.normal,X);aim(calf,foot,leg.end,leg.normal,X);worldQ(foot,footYaw[i].clone().multiply(get(foot).q));
   reachError=Math.max(reachError,leg.unreachable);
   const upper=`upperarm_${side}`,lower=`lowerarm_${side}`,hand=`hand_${side}`,sign=i===0?1:-1;
   // Arms out low for balance: the leading arm toward the nose, the trailing
   // one back over the tail, trailing the pump and the weight with the hands
   // turning small circles (as the roster's); a raised fist on lock-in.
   const circle=idle.beat-(i===0?1.2:.4);
   const wrist=i===0
    ?V(.43+lagShift*.04,.99-lagDip*.03+Math.cos(circle)*.014*still-depth*.08,.15+Math.sin(circle)*.025*still).lerp(V(.2,1.45,.2),salute)
    :V(-.41+lagShift*.04,.89-lagDip*.03-Math.cos(circle)*.014*still-depth*.06,.03+Math.sin(circle)*.02*still);
   // Landing: the hands hang low in front of the shoulders, wherever the crouch has taken them.
   if(land>0)wrist.lerp(point(upper).add(V(sign*.14,-.3,.2)),land);
   const arm=solveHinge(point(upper),wrist,V(sign*.8,-1,-.1),get(upper).p.distanceTo(get(lower).p),get(lower).p.distanceTo(get(hand).p));
   aim(upper,lower,arm.joint,arm.normal,Y);aim(lower,hand,arm.end,arm.normal,Y);reachError=Math.max(reachError,arm.unreachable);
   // Preserve the native wrist roll, then make the palm follow its forearm.
   // An absolute world-space palm target produced a sharp wrist kink.
   const restForward=get(`middle_01_${side}`).p.clone().sub(get(hand).p).normalize();
   const across=get(`index_01_${side}`).p.clone().sub(get(`pinky_01_${side}`).p).normalize();
   const palmar=restForward.clone().cross(across).normalize().multiplyScalar(sign);
   const inherited=get(hand).bone.getWorldQuaternion(new T.Quaternion());
   const delta=inherited.clone().multiply(get(hand).q.clone().invert());
   const currentForward=restForward.clone().applyQuaternion(delta);
   const forearm=point(hand).sub(point(lower)).normalize();
   const forward=currentForward.clone().lerp(forearm,.88).normalize();
   const aligned=new T.Quaternion().setFromUnitVectors(currentForward,forward).multiply(inherited);
   const palmNow=palmar.clone().applyQuaternion(aligned.clone().multiply(get(hand).q.clone().invert()));
   const wantedPalm=V(-sign,-.35,.08).addScaledVector(forward,-V(-sign,-.35,.08).dot(forward)).normalize();
   const roll=T.MathUtils.clamp(Math.atan2(forward.dot(palmNow.clone().cross(wantedPalm)),palmNow.dot(wantedPalm)),-.3,.3);
   worldQ(hand,new T.Quaternion().setFromAxisAngle(forward,roll).multiply(aligned));
   // The asset already has relaxed, curved fingers. Add only a small staggered
   // closure around each anatomical hinge, not a world-up-derived curl.
   for(const [f,finger] of ['index','middle','ring','pinky'].entries())for(const [j,joint] of ['01','02','03'].entries()){
    const r=get(`${finger}_${joint}_${side}`);
    const fingerForward=Y.clone().applyQuaternion(r.q);
    const axis=fingerForward.clone().cross(palmar).normalize().applyQuaternion(r.q.clone().invert());
    const flex=[.07,.12,.08][j]*[.50,.75,1,1.08][f]*(1+.12*breath);
    r.bone.quaternion.copy(r.localQ).multiply(new T.Quaternion().setFromAxisAngle(axis,flex));
   }
   // Let the thumb oppose the fingers instead of leaving it flared upright.
   for(const [j,joint] of ['01','02','03'].entries()){
    const r=get(`thumb_${joint}_${side}`),direction=Y.clone().applyQuaternion(r.q);
    const towardIndex=get(`index_02_${side}`).p.clone().sub(r.p).normalize();
    const axis=direction.clone().cross(towardIndex).normalize().applyQuaternion(r.q.clone().invert());
    r.bone.quaternion.copy(r.localQ).multiply(new T.Quaternion().setFromAxisAngle(axis,[.14,.10,.06][j]));
   }
  }
  model.updateWorldMatrix(true,true);
 }
 return {sample,get reachError(){return reachError;},get feet(){return feet.map(p=>p.clone());},rests};
}
