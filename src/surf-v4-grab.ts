import * as T from 'three';
import {createHumanoidPopup,limbFrame,solveHinge} from './humanoid-popup';
import {BOARD,boardWidth,boardRocker} from './surf-board';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const X=V(1),Y=V(0,1),clamp=T.MathUtils.clamp;
/** Grounded KS-style rail carve: supported asymmetrical legs, a rail contact,
 * open free arm and torso extending over the bank. This is not an aerial tuck. */
export function createV4RailGrab(rig:ReturnType<typeof createHumanoidPopup>,board:T.Object3D){
 const model=rig.model,bones=[...rig.rests.values()].map(r=>r.bone);
 const base=bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
 let saved=false;
 const inv=new T.Matrix4(),matrix=new T.Matrix4(),rotation=new T.Matrix4();
 const bone=(name:string)=>{const b=model.getObjectByName(name);if(!b)throw Error(`Grab rig missing ${name}`);return b;};
 const refresh=()=>{model.updateWorldMatrix(true,true);inv.copy(model.matrixWorld).invert();};
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inv);
 const qOf=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);matrix.multiplyMatrices(inv,b.matrixWorld);rotation.extractRotation(matrix);return new T.Quaternion().setFromRotationMatrix(rotation).normalize();};
 const setQ=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(qOf(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const snapshot=()=>bones.forEach((b,i)=>{base[i].p.copy(b.position);base[i].q.copy(b.quaternion);base[i].s.copy(b.scale);});
 snapshot();for(const r of rig.rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
 refresh();
 const rest=new Map(bones.map(b=>[b.name,{p:point(b),q:qOf(b),local:b.quaternion.clone()}]));
 bones.forEach((b,i)=>{b.position.copy(base[i].p);b.quaternion.copy(base[i].q);});refresh();
 const orient=(name:string,q:T.Quaternion)=>setQ(bone(name),q.clone().multiply(rest.get(name)!.q));
 const move=(b:T.Object3D,p:T.Vector3)=>{const world=model.localToWorld(p.clone());b.position.copy(b.parent!.worldToLocal(world));b.updateWorldMatrix(false,true);};
 const aim=(b:T.Object3D,child:T.Object3D,target:T.Vector3)=>{const p=point(b),from=point(child).sub(p).normalize(),to=target.clone().sub(p).normalize();setQ(b,new T.Quaternion().setFromUnitVectors(from,to).multiply(qOf(b)));};
 const lengths=['l','r'].map(s=>[rest.get(`upperarm_${s}`)!.p.distanceTo(rest.get(`lowerarm_${s}`)!.p),rest.get(`lowerarm_${s}`)!.p.distanceTo(rest.get(`hand_${s}`)!.p)]);
 const hands=Object.fromEntries((['l','r'] as const).map(s=>{
  const handRest=rest.get(`hand_${s}`)!,finger=rest.get(`middle_01_${s}`)!;
  return [s,{palmLocal:finger.p.clone().sub(handRest.p).multiplyScalar(.55).applyQuaternion(handRest.q.clone().invert()),
   handFrame:limbFrame(finger.p.clone().sub(handRest.p),Y).invert().multiply(handRest.q)}];
 }));
 let palmError:number|null=null,grippingHand:'l'|'r'|null=null;
 function solveArm(side:'l'|'r',target:T.Vector3,pole:T.Vector3,handQ?:T.Quaternion){
  const up=bone(`upperarm_${side}`),low=bone(`lowerarm_${side}`),hand=bone(`hand_${side}`),l=lengths[side==='l'?0:1];
  const solved=solveHinge(point(up),target,pole,l[0],l[1]);aim(up,low,solved.joint);aim(low,hand,solved.end);if(handQ)setQ(hand,handQ);
 }
 return {
  // Restore the last clean mixer result before sampling again; otherwise its
  // binding cache can mistake our procedural edits for an unchanged held pose.
  restore(){if(saved)bones.forEach((b,i)=>{b.position.copy(base[i].p);b.quaternion.copy(base[i].q);b.scale.copy(base[i].s);});saved=false;},
  clear(){saved=false;palmError=null;grippingHand=null;},
  update(amount:number,rail:1|-1,stance:1|-1,clip:string,tilt?:T.Quaternion,pigdog=0,lateDrop=false){
   snapshot();saved=true;palmError=null;grippingHand=null;
   // A backside reef late drop grabs the rail over the stand-up/drop clips once the feet are planted.
   if(amount<=.001||(lateDrop?['Paddle','Wipeout']:['Paddle','PopUp','PaddleToStand','TakeOff','Wipeout']).includes(clip))return;
   refresh();const footOrientations=['l','r'].map(s=>qOf(bone(`foot_${s}`)));const side=rail*stance;
   // Left chain is the board-front arm in the authored rig. Stance reflection
   // changes anatomical chirality, not its front/back role. Frontside bottom
   // turns reach the outside heel rail with this front hand.
   const gripSide=side<0?'l':'r',freeSide=gripSide==='l'?'r':'l';
   grippingHand=gripSide;const {palmLocal,handFrame}=hands[gripSide];
   // Pigdog uses the rear chain on the toe side; mirrors change chirality,
   // never which arm is behind the front foot. Blend from the loaded rail pose.
   const pig=side>0?clamp(pigdog,0,1):0;
   const weight=T.MathUtils.smoothstep(clamp(amount/.92,0,1),0,1);
   // Reference 6.8-7.6s: compress for the reach, then lengthen the stance
   // as the board rolls onto its rail. A held turn keeps this loaded shape;
   // it does not replay a timed crouch. Use authored tilt, not world wave slope.
   const bank=tilt?Math.acos(clamp(Y.clone().applyQuaternion(tilt).y,-1,1)):1;
   const extension=T.MathUtils.smoothstep(bank,.18,.85);
   const compressed=side>0?V(-.18,.66,-.06):V(-.38,.62,.03);
   const extended=side>0?V(-.24,.72,-.08):V(-.42,.65,.02);
   move(bone('pelvis'),compressed.lerp(extended,extension).lerp(V(-.1,.60,-.1),pig));
   // Rotate the chest over the reaching shoulder while keeping unequal leg
   // support. A lateral fold lowers the shoulder without collapsing the hips.
   const hips=new T.Quaternion().setFromEuler(new T.Euler(side>0?1.5:-1.0,side>0?.45:.65,side>0?.55:-.55,'YXZ'));
   const chest=new T.Quaternion().setFromEuler(new T.Euler(side>0?1.75:-1.0,side>0?.65:.75,side>0?.85:-1.2,'YXZ'));
   hips.slerp(new T.Quaternion().setFromEuler(new T.Euler(.8,1.2,.1,'YXZ')),pig);
   chest.slerp(new T.Quaternion().setFromEuler(new T.Euler(.2,1.8,1.2,'YXZ')),pig);
   orient('pelvis',hips);
   ['spine_01','spine_02','spine_03'].forEach((n,i)=>orient(n,hips.clone().slerp(chest,(i+1)/3)));
   const gazeAim=new T.Quaternion().setFromEuler(new T.Euler(side*.18,.90,-.06,'YXZ'));
   gazeAim.slerp(new T.Quaternion().setFromEuler(new T.Euler(.04,1.45,-.08,'YXZ')),pig);
   // Follow the low torso: a fixed board-up gaze hyperextends the neck at grab apex.
   const gaze=chest.clone().rotateTowards(gazeAim,T.MathUtils.degToRad(55));
   orient('neck_01',chest.clone().slerp(gaze,.65));orient('Head',gaze);
   for(const s of ['l','r']){
    const sign=s==='l'?1:-1,reach=s===gripSide?.12:-.06;
    const shoulder=chest.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),-sign*.04)).multiply(new T.Quaternion().setFromAxisAngle(Y,-sign*reach));
    orient(`clavicle_${s}`,shoulder);orient(`upperarm_${s}`,chest);orient(`lowerarm_${s}`,chest);orient(`hand_${s}`,chest);
   }
   // The rail target is on the ACTUAL game hull and transformed through the
   // board/model hierarchy, including scale, vertical calibration and stance.
   // On the steeper face-carve bank, reach the wider rail between the feet;
   // the tapered tail puts the palm almost underneath the turn centre.
   // The pigdog rear palm closes at the board midpoint, independently of
   // stance translation and turn bank.
   const railX=T.MathUtils.lerp((side>0?-.46+.31*T.MathUtils.smoothstep(bank,1.0,1.2):-.04)+rig.root.position.x,0,pig),railZ=rail*boardWidth((railX-BOARD.tail)/BOARD.length);
   const railWorld=board.localToWorld(V(railX,boardRocker(railX)+.014,railZ));
   const target=railWorld.clone().applyMatrix4(inv);
   const direction=V(0,-.72,side*.69).normalize(),normal=V(0,.69,side*.72).normalize();
   const gripQ=limbFrame(direction,normal).multiply(handFrame),wrist=target.clone().sub(palmLocal.clone().applyQuaternion(gripQ));
   // Settle the torso toward the grip if this rig's arm would otherwise
   // overextend. Feet are solved afterward; never stretch an arm to the rail.
   const reach=wrist.clone().sub(point(bone(`upperarm_${gripSide}`))),armLengths=lengths[gripSide==='l'?0:1],maxReach=armLengths[0]+armLengths[1]-.012;
   if(reach.length()>maxReach)move(bone('pelvis'),point(bone('pelvis')).add(reach.clone().setLength(reach.length()-maxReach)));
   solveArm(gripSide,wrist,V(gripSide==='l'?.4:-.4,.12,side*.5),gripQ);
   const freeShoulder=point(bone(`upperarm_${freeSide}`));
   const outward=freeShoulder.clone().sub(point(bone('spine_03')));outward.y=0;outward.normalize();
   // KS's free arm trails long behind the hip, below the shoulder in
   // gravity space. A generic sideways reach rises beside the head on bank.
   const gravity=Y.clone();if(tilt)gravity.applyQuaternion(tilt.clone().invert());gravity.z*=stance;
   const trail=V(freeSide==='r'?-.38:.38,0,-.10).addScaledVector(gravity,-.26).normalize().multiplyScalar(.475);
   const freeTarget=side>0?freeShoulder.clone().addScaledVector(outward,.46).add(V(0,-.08,0)):freeShoulder.clone().add(trail);
   // Front arm reaches back toward the inside wall; the live water-contact
   // pass fits this arm alone to the local face. Rear hand owns rail contact.
   freeTarget.lerp(V(.46,.76,-.32),pig);
   solveArm(freeSide,freeTarget,outward.clone().multiplyScalar(.4).add(V(0,-.4,0)));
   for(const finger of ['index','middle','ring','pinky'])for(let i=1;i<=3;i++){
    const n=`${finger}_0${i}_${gripSide}`,r=rest.get(n);if(!r)continue;
    const direction=Y.clone().applyQuaternion(r.q),axis=direction.cross(V(0,-1,0)).normalize().applyQuaternion(r.q.clone().invert());
    bone(n).quaternion.copy(r.local).multiply(new T.Quaternion().setFromAxisAngle(axis,T.MathUtils.degToRad([42,65,48][i-1])));
   }
   // Oppose the thumb onto the deck side of the rail, instead of leaving
   // it hanging beside the four curled fingers. Solve the two thumb links.
   for(let i=1;i<=3;i++){const n=`thumb_0${i}_${gripSide}`;bone(n).quaternion.copy(rest.get(n)!.local);}
   refresh();const thumb=bone(`thumb_01_${gripSide}`),thumbMid=bone(`thumb_02_${gripSide}`),thumbEnd=bone(`thumb_03_${gripSide}`);
   const thumbTarget=board.localToWorld(V(railX+.045,boardRocker(railX)+.03,railZ-rail*.035)).applyMatrix4(inv);
   const thumbPose=solveHinge(point(thumb),thumbTarget,V(.3,.8,-side*.2),point(thumb).distanceTo(point(thumbMid)),point(thumbMid).distanceTo(point(thumbEnd)));
   aim(thumb,thumbMid,thumbPose.joint);aim(thumbMid,thumbEnd,thumbPose.end);
   // The balancing hand keeps the authored relaxed shape. Restoring bind-pose
   // fingers here used to turn it into a flat, splayed hand whenever a grab held.
   bones.forEach((b,i)=>{if(/^(index|middle|ring|pinky|thumb)_/.test(b.name)&&b.name.endsWith(`_${freeSide}`))b.quaternion.copy(base[i].q);});
   bones.forEach((b,i)=>{b.position.lerpVectors(base[i].p,b.position,weight);b.quaternion.slerpQuaternions(base[i].q,b.quaternion.clone(),weight).normalize();});refresh();
   // Pelvis articulation must not pitch the soles off the deck. Preserve the
   // authored foot frames before the leg contact solve changes either knee.
   ['l','r'].forEach((s,i)=>setQ(bone(`foot_${s}`),footOrientations[i]));
   // At full closure, keep the wrist/palm on its selected rail while the
   // shoulder and board keep moving. Never move the hand across the deck.
   if(weight>.999){solveArm(gripSide,wrist,V(gripSide==='l'?.4:-.4,.12,side*.5),gripQ);refresh();palmError=point(bone(`hand_${gripSide}`)).lerp(point(bone(`middle_01_${gripSide}`)),.55).distanceTo(target)*model.scale.x;}
  },
  get palmError(){return palmError;},
  get grippingHand(){return grippingHand;}
 };
}
