import * as T from 'three';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';
import {takeoffClock,takeoffRush,type PaddleEntry} from './surf-takeoff';
import {popupPoseWeight} from './surf-popup-pose';

/** The arms down the crest drop, from the pop-up's let-go (surf-popup-pose.ts). Backside: out wide and trailing a little
 * behind the chest, about shoulder height (user, Nov 4 2026, with a Backdoor late drop for reference: the arm thrown up
 * over his head read as childish). Frontside, as he rides (user: "as usual we need the front arm relaxed down by his
 * side and the rear arm more perpendicular to the chest"; out wide read as a scarecrow): the front arm hanging by his
 * side, elbow soft, and the rear one reaching straight out from his chest, a little low. Runs after the pop-up, before
 * the final sole fit, on the unmirrored rig. */
export function createTakeoffPose(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const get=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Missing takeoff bone ${n}`);return r;};
 const core=['pelvis','spine_01','spine_02','spine_03','neck_01'].map(n=>get(n).bone);
 const arms=(['l','r'] as const).map(side=>{
  const a=get(`upperarm_${side}`),b=get(`lowerarm_${side}`),c=get(`hand_${side}`),normal=V(0,side==='l'?-1:1);
  // (The hand's rest frame: its middle finger along y, the back of the hand (rest up) along z, for setting the palm.)
  return {side,a:a.bone,b:b.bone,c:c.bone,frames:[limbFrame(b.p.clone().sub(a.p),normal).invert().multiply(a.q),limbFrame(c.p.clone().sub(b.p),normal).invert().multiply(b.q)],
   hand:limbFrame(get(`middle_01_${side}`).p.clone().sub(c.p),V(0,1)).invert().multiply(c.q)};
 });
 const saved=[...core,...arms.flatMap(a=>[a.a,a.b,a.c])].map(b=>({b,p:V(),q:new T.Quaternion()}));
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);return new T.Quaternion().setFromRotationMatrix(rotation.extractRotation(relative)).normalize();};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(orientation(b.parent!).invert().multiply(q));b.updateWorldMatrix(false,true);};
 let applied=false;const metrics={weight:0};
 function restore(){if(applied){for(const s of saved){s.b.position.copy(s.p);s.b.quaternion.copy(s.q);}root.updateWorldMatrix(true,true);}applied=false;metrics.weight=0;}
 return {restore,clear:restore,metrics,update(entry:PaddleEntry|undefined,age:number,enabled=true,frontside=false){
  restore();if(!enabled||!entry||!['popup','riding'].includes(entry.phase))return;
  const time=takeoffClock(entry,age);
  // (From the pop-up's let-go, surf-popup-pose.ts: both hands are on the rails until then. Out wide down the rest of
  // the drop, gone by the bottom: the pop-up is over by .8 s now, the drop his to ride.)
  const weight=T.MathUtils.smoothstep(time,.52,.72)*(1-T.MathUtils.smoothstep(time,1.2,1.6));
  if(weight<1e-6)return;metrics.weight=weight;
  for(const s of saved){s.p.copy(s.b.position);s.q.copy(s.b.quaternion);}applied=true;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  const lateral=point(arms[0].a).sub(point(arms[1].a)).normalize();
  // Head stays lifted towards the line while the chest braces against the drop.
  // (Not while the pop-up's own crouch holds him, feet planted on the deck: dropped, the seat sank them through it.)
  const settle=weight*(1-popupPoseWeight(entry));
  const hips=core[0],seat=point(hips).add(V(-.025,-.065,0).multiplyScalar(settle));
  hips.position.copy(hips.parent!.worldToLocal(root.localToWorld(seat)));hips.updateWorldMatrix(false,true);
  for(const [i,b]of core.entries())if(i>0)orient(b,orientation(b).premultiply(new T.Quaternion().setFromAxisAngle(lateral,(i===4?-.1:.14/3)*settle)));
  const up=point(core[4]).sub(point(core[1])).normalize(),back=V().crossVectors(up,lateral).normalize();
  // The arms' reach is set against gravity, not the trunk: folded low and leaning over the front knee, the trunk's
  // "behind" points at the sky and took the rear arm up over his head.
  const level=V(0,1,0).transformDirection(inverse),span=lateral.clone().addScaledVector(level,-lateral.dot(level)).normalize(),aft=V().crossVectors(level,span).normalize();
  for(const arm of arms){
   const start=point(arm.a),elbow=point(arm.b),hand=point(arm.c),lengths=[start.distanceTo(elbow),elbow.distanceTo(hand)];
   const source=[arm.a,arm.b,arm.c].map(b=>b.quaternion.clone());
   const wrist=orientation(arm.b).invert().multiply(orientation(arm.c));
   const side=arm.side==='l'?1:-1;
   // (Backside, user Nov 9 2026, where both arms reached out straight and wide: "bend the back arm at elbow and lower the
   // front arm a little", then "rather than the back arm being bent and pointed toward the tail of the board it should
   // be bent and pointed toward the toe side rail", "front arm forearm should be relaxed and palm of hand should be
   // rotated 180 degrees" and "lets relax the front arm lower". The front arm hanging low and a little out, a soft elbow,
   // its palm in to his leg; the back one bent, reaching out in front of his chest to the toe-side rail, elbow dropped
   // out to the side, palm down.)
   const stream=!frontside?side>0?aft.clone().multiplyScalar(.25).addScaledVector(span,.55).addScaledVector(level,-.8+.1*takeoffRush(time)).normalize()
    :aft.clone().multiplyScalar(-.85).addScaledVector(span,-.3).addScaledVector(level,-.35).normalize()
    :side>0?level.clone().multiplyScalar(-.92).addScaledVector(aft,-.22).addScaledVector(span,.12).normalize()
    :aft.clone().multiplyScalar(-.9).addScaledVector(span,-.2).addScaledVector(level,-.28).normalize();
   const end=start.clone().addScaledVector(stream,(lengths[0]+lengths[1])*(frontside?side>0?.93:.95:side>0?.92:.72));
   const pole=!frontside?side>0?level.clone().multiplyScalar(-.6).addScaledVector(aft,1):level.clone().multiplyScalar(-1).addScaledVector(span,-.6).addScaledVector(aft,.2):side>0?aft.clone().addScaledVector(level,.1):level.clone().multiplyScalar(-1).addScaledVector(span,-.3);
   const hinge=solveHinge(start,end,pole,lengths[0],lengths[1]);
   orient(arm.a,limbFrame(hinge.joint.clone().sub(start),hinge.normal).multiply(arm.frames[0]));
   orient(arm.b,limbFrame(hinge.end.clone().sub(hinge.joint),hinge.normal).multiply(arm.frames[1]));
   // (Backside the palm is set, not carried over from the pop-up's hand on a forearm rolled with the new elbow.)
   // (The front hand relaxed, its palm to his leg and a touch forward: it faced back, toward his heels, then flat out
   // forward, broadside to a camera behind him ("why is the front hand so huge"). Its elbow is soft and back, so the
   // forearm rolls with the hand: the rig has no forearm twist bones.)
   const palmBack=frontside?undefined:side>0?span.clone().addScaledVector(aft,.35):level;
   orient(arm.c,palmBack?limbFrame(hinge.end.clone().sub(hinge.joint),palmBack).multiply(arm.hand):orientation(arm.b).multiply(wrist));
   [arm.a,arm.b,arm.c].forEach((b,i)=>b.quaternion.slerpQuaternions(source[i],b.quaternion.clone(),weight));arm.a.updateWorldMatrix(false,true);
  }
 }};
}
