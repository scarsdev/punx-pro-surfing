/**
 * Full-body retarget of captured SMPL/SMPL-X joint positions (GVHMR, 22 joints,
 * y-up metres) onto the game's 65-bone driver rig.
 *
 * Direction-based, so it does not depend on SMPL rest axes or bone lengths:
 * every driver bone is rotated so its (primary, secondary) axes match the
 * captured limb direction and bend plane. The motion is expressed relative to
 * the rider's feet (a board frame), which is what matters on a surfboard: board
 * travel, heading and height stay owned by game physics, and the game's foot
 * contact IK plants the soles on the deck afterwards.
 */
import * as T from 'three';

export const SMPL = {pelvis:0,lHip:1,rHip:2,spine1:3,lKnee:4,rKnee:5,spine2:6,lAnkle:7,rAnkle:8,spine3:9,lFoot:10,rFoot:11,neck:12,lCollar:13,rCollar:14,head:15,lShoulder:16,rShoulder:17,lElbow:18,rElbow:19,lWrist:20,rWrist:21} as const;
export type Capture = {fps:number;frames:number;joints:number[][][]};
export type Pose = Map<string,{p:T.Vector3;q:T.Quaternion}>;

const v = (a:number[]) => new T.Vector3(a[0],a[1],a[2]);
const UP = new T.Vector3(0,1,0);

/** Gaussian temporal smoothing of joint positions (GVHMR global output jitters). */
export function smoothJoints(frames:T.Vector3[][],sigma=1.2){
 if(sigma<=0)return frames;
 const r=Math.ceil(sigma*2.5),w=Array.from({length:2*r+1},(_,i)=>Math.exp(-((i-r)**2)/(2*sigma*sigma)));
 return frames.map((_,f)=>frames[f].map((__,j)=>{
  const out=new T.Vector3();let total=0;
  for(let k=-r;k<=r;k++){const g=Math.min(frames.length-1,Math.max(0,f+k));out.addScaledVector(frames[g][j],w[k+r]);total+=w[k+r];}
  return out.divideScalar(total);
 }));
}

/** Express every frame relative to the feet: origin between the ankles, x from the
 * right ankle to the left ankle (horizontal), y up, z = facing. The driver's Trim
 * pose uses the same convention (left foot at +x, facing +z).
 * levelFeet: take x along the real ankle line (not flattened), removing board pitch so
 * both feet sit level, as on the authored board. Needed for carves on a steep face,
 * where gravity-up leaves the front foot far above the back foot; body lean is kept. */
export function toFeetFrame(frames:T.Vector3[][],smoothFrame=4,levelFeet=false){
 const raw=frames.map(j=>{const x=j[SMPL.lAnkle].clone().sub(j[SMPL.rAnkle]);if(!levelFeet)x.y=0;return x.lengthSq()>1e-8?x.normalize():new T.Vector3(1,0,0);});
 // Smooth the heading so foot jitter does not rotate the whole body.
 const xs=raw.map((_,f)=>{const s=new T.Vector3();for(let k=-smoothFrame;k<=smoothFrame;k++)s.add(raw[Math.min(raw.length-1,Math.max(0,f+k))]);return s.normalize();});
 return frames.map((j,f)=>{
  const x=xs[f],y=UP.clone().addScaledVector(x,-UP.dot(x)).normalize(),z=new T.Vector3().crossVectors(x,y).normalize();
  const origin=j[SMPL.lAnkle].clone().add(j[SMPL.rAnkle]).multiplyScalar(.5);
  const inv=new T.Matrix4().makeBasis(x,y,z).invert();
  return j.map(p=>p.clone().sub(origin).applyMatrix4(inv));
 });
}

/** Mirror a pose sequence across the body's sagittal plane (swap left/right). Used to
 * convert a capture to the other stance. */
export function mirrorFrames(frames:T.Vector3[][]){
 const swap=[0,2,1,3,5,4,6,8,7,9,11,10,12,14,13,15,17,16,19,18,21,20];
 return frames.map(j=>swap.map(s=>new T.Vector3(-j[s].x,j[s].y,j[s].z)));
}

function basis(primary:T.Vector3,secondary:T.Vector3){
 const p=primary.clone().normalize();
 const s=secondary.clone().addScaledVector(p,-secondary.dot(p));
 if(s.lengthSq()<1e-10){const alt=Math.abs(p.y)<.9?UP:new T.Vector3(0,0,1);s.copy(alt).addScaledVector(p,-alt.dot(p));}
 s.normalize();
 const t=new T.Vector3().crossVectors(p,s);
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(p,s,t));
}
/** Bend-plane pole of a three-joint limb; falls back when the limb is straight. */
function pole(a:T.Vector3,b:T.Vector3,c:T.Vector3,fallback:T.Vector3){
 const axis=c.clone().sub(a),len=axis.length();if(len<1e-6)return fallback.clone();axis.divideScalar(len);
 const off=b.clone().sub(a);off.addScaledVector(axis,-off.dot(axis));
 const bend=off.length()/Math.max(1e-6,b.distanceTo(a));
 const w=T.MathUtils.smoothstep(bend,.04,.18); // straight limb → trust the fallback
 return off.normalize().multiplyScalar(w).addScaledVector(fallback.clone().normalize(),1-w);
}

type Spec={bone:string;child:string;cap:(j:T.Vector3[])=>[T.Vector3,T.Vector3];rest:(P:(n:string)=>T.Vector3)=>T.Vector3};

export function createRetargeter(model:T.Object3D,reference:Pose){
 model.updateMatrixWorld(true);
 const bone=(n:string)=>{const b=model.getObjectByName(n);if(!b)throw new Error('driver missing '+n);return b;};
 // Rest (bind) pose of the driver, in model space.
 const restWorldQ=new Map<string,T.Quaternion>(),restP=new Map<string,T.Vector3>(),restLocal=new Map<string,{p:T.Vector3;q:T.Quaternion}>();
 model.traverse(o=>{if((o as any).isBone){restWorldQ.set(o.name,o.getWorldQuaternion(new T.Quaternion()));restP.set(o.name,o.getWorldPosition(new T.Vector3()));restLocal.set(o.name,{p:o.position.clone(),q:o.quaternion.clone()});}});
 const P=(n:string)=>restP.get(n)!;
 const hips=(j:T.Vector3[])=>j[SMPL.lHip].clone().sub(j[SMPL.rHip]);
 const shoulders=(j:T.Vector3[])=>j[SMPL.lShoulder].clone().sub(j[SMPL.rShoulder]);
 // Spine twist between the hip and shoulder lines: blend the angle about the
 // spine (not the raw vectors, which cancel and flip once the shoulders turn
 // 90 degrees or more from the hips, as in a snap).
 const blendLR=(j:T.Vector3[],w:number)=>{
  const ax=j[SMPL.neck].clone().sub(j[SMPL.pelvis]).normalize();
  const flat=(v:T.Vector3)=>v.clone().addScaledVector(ax,-v.dot(ax)).normalize();
  const h=flat(hips(j)),s=flat(shoulders(j));
  const angle=Math.atan2(new T.Vector3().crossVectors(h,s).dot(ax),h.dot(s));
  return h.applyAxisAngle(ax,angle*w);
 };
 const dir=(j:T.Vector3[],a:number,b:number)=>j[b].clone().sub(j[a]);
 const fwd=(j:T.Vector3[])=>new T.Vector3().crossVectors(hips(j),UP).normalize(); // facing: left(+x) × up = +z
 const restHips=()=>P('thigh_l').clone().sub(P('thigh_r'));
 const restShoulders=()=>P('upperarm_l').clone().sub(P('upperarm_r'));
 const restLR=(w:number)=>restHips().normalize().multiplyScalar(1-w).addScaledVector(restShoulders().normalize(),w);
 const Z=new T.Vector3(0,0,1),NZ=new T.Vector3(0,0,-1);
 const leg=(s:'l'|'r'):Spec[]=>{
  const [hip,knee,ankle,foot]=s==='l'?[SMPL.lHip,SMPL.lKnee,SMPL.lAnkle,SMPL.lFoot]:[SMPL.rHip,SMPL.rKnee,SMPL.rAnkle,SMPL.rFoot];
  const kneePole=(j:T.Vector3[])=>pole(j[hip],j[knee],j[ankle],fwd(j));
  return [
   {bone:'thigh_'+s,child:'calf_'+s,cap:j=>[dir(j,hip,knee),kneePole(j)],rest:()=>Z},
   {bone:'calf_'+s,child:'foot_'+s,cap:j=>[dir(j,knee,ankle),kneePole(j)],rest:()=>Z},
   {bone:'foot_'+s,child:'ball_'+s,cap:j=>[dir(j,ankle,foot),UP.clone()],rest:()=>UP},
  ];
 };
 const arm=(s:'l'|'r'):Spec[]=>{
  const [collar,shoulder,elbow,wrist]=s==='l'?[SMPL.lCollar,SMPL.lShoulder,SMPL.lElbow,SMPL.lWrist]:[SMPL.rCollar,SMPL.rShoulder,SMPL.rElbow,SMPL.rWrist];
  // T-pose, palms down: flexing the elbow puts the elbow behind the shoulder-wrist line.
  const elbowPole=(j:T.Vector3[])=>pole(j[shoulder],j[elbow],j[wrist],fwd(j).negate());
  return [
   {bone:'clavicle_'+s,child:'upperarm_'+s,cap:j=>[dir(j,collar,shoulder),UP.clone()],rest:()=>UP},
   {bone:'upperarm_'+s,child:'lowerarm_'+s,cap:j=>[dir(j,shoulder,elbow),elbowPole(j)],rest:()=>NZ},
   {bone:'lowerarm_'+s,child:'hand_'+s,cap:j=>[dir(j,elbow,wrist),elbowPole(j)],rest:()=>NZ},
  ];
 };
 const specs:Spec[]=[
  {bone:'pelvis',child:'spine_01',cap:j=>[dir(j,SMPL.pelvis,SMPL.spine1),hips(j)],rest:()=>restHips()},
  {bone:'spine_01',child:'spine_02',cap:j=>[dir(j,SMPL.spine1,SMPL.spine2),blendLR(j,.33)],rest:()=>restLR(.33)},
  {bone:'spine_02',child:'spine_03',cap:j=>[dir(j,SMPL.spine2,SMPL.spine3),blendLR(j,.66)],rest:()=>restLR(.66)},
  {bone:'spine_03',child:'neck_01',cap:j=>[dir(j,SMPL.spine3,SMPL.neck),shoulders(j)],rest:()=>restShoulders()},
  {bone:'neck_01',child:'Head',cap:j=>[dir(j,SMPL.neck,SMPL.head),shoulders(j)],rest:()=>restShoulders()},
  {bone:'Head',child:'Head',cap:j=>[dir(j,SMPL.neck,SMPL.head),shoulders(j)],rest:()=>restShoulders()},
  ...leg('l'),...leg('r'),...arm('l'),...arm('r'),
 ];
 const restBasis=new Map<string,T.Quaternion>();
 for(const s of specs){
  const primary=s.bone==='Head'?P('Head').clone().sub(P('neck_01')):P(s.child).clone().sub(P(s.bone));
  restBasis.set(s.bone,basis(primary,s.rest(P)));
 }
 // Scale captured pelvis offsets by leg length so a different-sized person keeps
 // the same crouch depth relative to the driver's legs.
 const driverLeg=P('thigh_l').distanceTo(P('calf_l'))+P('calf_l').distanceTo(P('foot_l'));
 const refPelvisWorld=(()=>{const p=reference.get('pelvis')!;return p.p.clone();})();
 const refAnkleMid=(()=>{applyPose(reference);const a=bone('foot_l').getWorldPosition(new T.Vector3()),b=bone('foot_r').getWorldPosition(new T.Vector3());return a.add(b).multiplyScalar(.5);})();

 function applyPose(pose:Pose){
  for(const [name,value] of pose){const b=model.getObjectByName(name);if(!b)continue;b.position.copy(value.p);b.quaternion.copy(value.q);}
  model.updateMatrixWorld(true);
 }
 /** Solve one captured frame (already in the feet frame) into a driver pose. */
 // Hands have no SMPL-22 joint past the wrist; a capture may give a palm frame
 // instead (fingers direction + palm normal, feet frame) and a weight.
 const handRest=(s:'l'|'r')=>basis(P('middle_01_'+s).clone().sub(P('hand_'+s)),UP.clone().negate());
 const handRestBasis={l:handRest('l'),r:handRest('r')};
 // A capture's head follows its neck and shoulder line; a look (SMPL joint index, weight) turns the face
 // toward that joint instead, e.g. a foot the rider watches through a turn. Pitched down at most
 // LOOK_DOWN: past that a rider looks with his eyes, not by folding his neck.
 // The head is turned from where it already faces (the driver faces +z at rest) by the shortest arc,
 // so it keeps its roll and no handedness convention is assumed.
 const LOOK_DOWN=50*Math.PI/180,LOOK_UP=30*Math.PI/180,REST_FACE=new T.Vector3(0,0,1);
 function lookAt(j:T.Vector3[],joint:number,head:T.Quaternion){
  const up=j[SMPL.head].clone().sub(j[SMPL.neck]).normalize(),g=j[joint].clone().sub(j[SMPL.head]);
  const v=g.dot(up),h=g.addScaledVector(up,-v),hl=h.length();if(hl<1e-6)return null;
  const pitch=T.MathUtils.clamp(Math.atan2(v,hl),-LOOK_DOWN,LOOK_UP),face=h.divideScalar(hl).multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch));
  const now=REST_FACE.clone().applyQuaternion(head.clone().multiply(restWorldQ.get('Head')!.clone().invert()));
  return new T.Quaternion().setFromUnitVectors(now.normalize(),face.normalize()).multiply(head);
 }
 function solve(j:T.Vector3[],captureLeg:number,palms?:Partial<Record<'l'|'r',{w:number;dir:T.Vector3;normal:T.Vector3}>>,look?:{joint:number;w:number}):Pose{
  const pose:Pose=new Map();
  // Start from the reference pose (authored Trim) so fingers, hands and root keep
  // their authored values; every solved bone below overrides it.
  for(const [n,v] of reference)pose.set(n,{p:v.p.clone(),q:v.q.clone()});
  applyPose(pose);
  const world=new Map<string,T.Quaternion>();
  for(const s of specs){
   const [primary,secondary]=s.cap(j);
   const wq=basis(primary,secondary).multiply(restBasis.get(s.bone)!.clone().invert()).multiply(restWorldQ.get(s.bone)!);
   if(s.bone==='Head'&&look&&look.w>0){const q=lookAt(j,look.joint,wq);if(q)wq.slerp(q,Math.min(1,look.w));}
   world.set(s.bone,wq);
   const b=bone(s.bone),parentQ=b.parent!.getWorldQuaternion(new T.Quaternion());
   const local=parentQ.invert().multiply(wq).normalize();
   pose.get(s.bone)!.q.copy(local);b.quaternion.copy(local);b.updateMatrixWorld(true);
  }
  for(const side of ['l','r'] as const){const h=palms?.[side];if(!h||h.w<=0)continue;
   const name='hand_'+side,wq=basis(h.dir.clone(),h.normal.clone()).multiply(handRestBasis[side].clone().invert()).multiply(restWorldQ.get(name)!);
   const b=bone(name),parentQ=b.parent!.getWorldQuaternion(new T.Quaternion());
   const local=parentQ.invert().multiply(wq).normalize(),q=pose.get(name)!.q.slerp(local,h.w);b.quaternion.copy(q);b.updateMatrixWorld(true);}
  // Pelvis height/offset relative to the feet, scaled to the driver's legs.
  const scale=driverLeg/Math.max(.2,captureLeg);
  const offset=j[SMPL.pelvis].clone().sub(j[SMPL.lAnkle].clone().add(j[SMPL.rAnkle]).multiplyScalar(.5)).multiplyScalar(scale);
  const pelvisWorld=refAnkleMid.clone().add(offset);
  const pelvis=bone('pelvis'),parent=pelvis.parent!;parent.updateMatrixWorld(true);
  pose.get('pelvis')!.p.copy(parent.worldToLocal(pelvisWorld.clone()));
  return pose;
 }
 return {solve,applyPose,restLocal,specs:specs.map(s=>s.bone),refPelvisWorld};
}

export function captureLegLength(j:T.Vector3[]){
 return (j[SMPL.lHip].distanceTo(j[SMPL.lKnee])+j[SMPL.lKnee].distanceTo(j[SMPL.lAnkle])+j[SMPL.rHip].distanceTo(j[SMPL.rKnee])+j[SMPL.rKnee].distanceTo(j[SMPL.rAnkle]))/2;
}

/** Sample an authored clip into a Pose (used as the reference/base pose). */
export function samplePose(model:T.Object3D,clip:T.AnimationClip,time:number):Pose{
 const mixer=new T.AnimationMixer(model),action=mixer.clipAction(clip);action.play();mixer.setTime(time);model.updateMatrixWorld(true);
 const pose:Pose=new Map();model.traverse(o=>{if((o as any).isBone)pose.set(o.name,{p:o.position.clone(),q:o.quaternion.clone()});});
 action.stop();mixer.uncacheRoot(model);return pose;
}

/** Build a clip from poses sampled at `fps`, resampled to 60 fps with slerp. */
export function posesToClip(name:string,poses:Pose[],fps:number,outFps=60){
 const names=[...poses[0].keys()];
 const duration=(poses.length-1)/fps,count=Math.max(2,Math.round(duration*outFps)+1),times=Array.from({length:count},(_,i)=>i/outFps);
 // Keep quaternion hemispheres continuous before interpolation.
 for(const n of names)for(let i=1;i<poses.length;i++){const a=poses[i-1].get(n)!.q,b=poses[i].get(n)!.q;if(a.dot(b)<0)b.set(-b.x,-b.y,-b.z,-b.w);}
 const at=(n:string,t:number)=>{const x=Math.min(poses.length-1,t*fps),i=Math.floor(x),k=Math.min(poses.length-1,i+1),a=x-i,A=poses[i].get(n)!,B=poses[k].get(n)!;return {p:A.p.clone().lerp(B.p,a),q:A.q.clone().slerp(B.q,a)};};
 const tracks:T.KeyframeTrack[]=[];
 for(const n of names){
  const s=times.map(t=>at(n,t));
  tracks.push(new T.VectorKeyframeTrack(n+'.position',times,s.flatMap(x=>x.p.toArray())));
  tracks.push(new T.QuaternionKeyframeTrack(n+'.quaternion',times,s.flatMap(x=>x.q.toArray())));
 }
 return new T.AnimationClip(name,times.at(-1)!,tracks);
}

export function loadCapture(json:Capture){return json.joints.map(f=>f.map(v));}
