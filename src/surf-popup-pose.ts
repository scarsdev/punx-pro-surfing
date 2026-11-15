import * as T from 'three';
import {BOARD,RIDER_STANCE,boardDeck} from './surf-board';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';
import type {PaddleEntry} from './surf-takeoff';
import {FRONT_FOOT} from './surf-v4-contact';

/** The pop-up (user, Nov 4 2026: ours "feels childish", a surf-school push-up with the hips piked high, a lunge step
 * and then standing up tall; the reference, a late Backdoor takeoff, timed at full speed from its 4x replay). Off the
 * last stroke the palms go flat on the deck by the chest, the arms press the chest up with the hips left on the deck,
 * both feet swing up under him in one move, and he stays folded low with both hands still on the rails while the
 * board drops; only then do the hands let go, the arms going out wide, still low. Board frame (x to the nose, y up,
 * z across: the unmirrored rig is a regular foot, prone with his left side on -z, standing facing +z). Seconds into
 * the pop-up; heights over the deck under each point. Each key is posed as if on a level board; `lean` is the share
 * of the board's tilt off level he takes back out, standing up against gravity on a steep face (none lying on the
 * deck, a little while his hands still hold the rails, most of it riding down the face), turned about his feet. */
/** The front foot lands as he rides (surf-v4-contact FRONT_FOOT): square across the board, 90° to the stringer and the
 * line he rides (user, Nov 9 2026: "the front foot should be perpendicular to the rail at 90 degrees to the direction
 * of travel"; it was turned 26° to the nose), on the riding stance's spot, 2 in nose-ward of the old one ("too far back
 * it needs to go forward more"). The back foot is as it was. */
const FRONT_SOLE=[[0,1,0],[0,0,1]] as const,FRONT_LAND=RIDER_STANCE.frontX-.02+FRONT_FOOT.forward;
/** The front knee's bend, once he lets go of the rails: in, toward the back knee (user, Nov 9: "knock the front knee
 * backward more so its not so poo-man stnace", "the front knee needs to bend so the surfer is more knock-kneed"). It
 * was [.7,.2,.7], out over the nose and toes, the knees wide apart. With the hips this low the knee comes down as it
 * turns in; this keeps it about a hand behind the front foot, near the back knee's height. */
const FRONT_KNEE_IN=[-.25,.55,.8] as const;
export const POPUP_KEYS=[
 {t:.12,name:'plant',lean:0,
  pelvis:[-.17,.14,0],hips:[[1,.05,0],[0,-1,0]],chest:[[1,.22,0],[0,-1,0]],head:[[.57,.82,0],[.82,-.57,0]],
  hands:[[.17,.035,-.19],[.17,.035,.19]],elbows:[[-.7,.6,-.5],[-.7,.6,.5]],
  feet:[[-1.04,.05,-.055],[-1.04,.05,.055]],soles:[[[.83,-.55,0],[-.55,-.83,0]],[[.83,-.55,0],[-.55,-.83,0]]],knees:[[0,-1,-.1],[0,-1,.1]]},
 // The arms straight, the chest up, hips and legs still on the deck.
 {t:.26,name:'press',lean:0,
  pelvis:[-.15,.15,0],hips:[[1,.1,0],[0,-1,0]],chest:[[.8,.6,0],[.6,-.8,0]],head:[[.3,.95,0],[.95,-.3,0]],
  hands:[[.17,.035,-.19],[.17,.035,.19]],elbows:[[-.6,.3,-.8],[-.6,.3,.8]],
  feet:[[-1.02,.11,-.07],[-1.02,.11,.07]],soles:[[[.83,-.55,0],[-.55,-.83,0]],[[.83,-.55,0],[-.55,-.83,0]]],knees:[[0,-1,-.1],[0,-1,.1]]},
 // The hips spring up to the shoulders (they stay over the hands): the knees come off the deck before the feet move.
 {t:.32,name:'lift',lean:0,
  pelvis:[-.17,.36,0],hips:[[.95,.3,.05],[.25,-.95,.2]],chest:[[1,.12,0],[.12,-1,0]],head:[[.2,.98,0],[.98,-.2,0]],
  hands:[[.17,.035,-.19],[.17,.035,.19]],elbows:[[-.6,.3,-.8],[-.6,.3,.8]],
  feet:[[-.92,.2,-.06],[-.95,.17,.04]],soles:[[[.5,-.85,0],[-.85,-.5,0]],[[.5,-.85,0],[-.85,-.5,0]]],knees:[[.6,-.8,-.1],[.5,-.85,.1]]},
 // Both feet swing up under him together, the body flat between the hands and the hips.
 {t:.38,name:'draw',lean:.05,
  pelvis:[-.24,.44,0],hips:[[.85,.5,.1],[.1,-.85,.45]],chest:[[1,-.1,0],[-.1,-1,-.04]],head:[[.15,.99,0],[.99,-.15,0]],
  hands:[[.17,.035,-.19],[.17,.035,.19]],elbows:[[-.6,.3,-.8],[-.6,.3,.8]],
  feet:[[-.42,.3,-.04],[-.8,.25,-.02]],soles:[[[-.95,.3,0],[-.3,-.95,.1]],[[-.95,.3,0],[-.3,-.95,.1]]],knees:[[1,.3,.3],[.9,.25,.4]]},
 // Landed: feet across the stringer, folded right down, the hands still on the rails, head up looking down the line.
 {t:.46,name:'feet',lean:.1,
  pelvis:[-.30,.30,-.02],hips:[[.6,.7,.3],[.35,-.55,.75]],chest:[[1,0,0],[0,-1,.05]],head:[[.15,.98,0],[.95,-.15,.2]],
  hands:[[.17,.035,-.19],[.17,.035,.19]],elbows:[[-.5,.2,-.85],[-.5,.2,.85]],
  feet:[[FRONT_LAND,.085,-.06],[RIDER_STANCE.rearX+.03,.085,-.06]],soles:[FRONT_SOLE,[[0,1,0],[.1,0,1]]],knees:[[.7,.2,.7],[.3,.2,.95]]},
 {t:.5,name:'hold',lean:.15,
  pelvis:[-.31,.30,-.03],hips:[[.55,.75,.3],[.3,-.5,.8]],chest:[[1,.04,0],[.04,-1,.06]],head:[[.15,.98,.05],[.95,-.15,.25]],
  hands:[[.16,.035,-.19],[.16,.035,.19]],elbows:[[-.5,.2,-.85],[-.5,.2,.85]],
  feet:[[FRONT_LAND,.085,-.06],[RIDER_STANCE.rearX+.03,.085,-.06]],soles:[FRONT_SOLE,[[0,1,0],[.1,0,1]]],knees:[[.7,.2,.7],[.3,.2,.95]]},
 // Let go: the hands off the rails and out wide, the chest coming up and open to the face, still low.
 {t:.6,name:'release',lean:.65,
  pelvis:[-.33,.42,-.03],hips:[[.3,.9,.3],[.1,-.2,.97]],chest:[[.5,.78,.38],[.3,-.4,.86]],head:[[.2,.97,.1],[.85,-.2,.5]],
  hands:[[.36,.6,.28],[-.78,.48,.26]],elbows:[[-.2,-1,.3],[.2,-1,.2]],
  // Frontside (user, Nov 4: "as usual"): the front arm relaxed down by his side, the rear one out from his chest.
  handsFS:[[.06,.42,.12],[-.42,.76,.64]],elbowsFS:[[0,-.2,-1],[0,-1,-.1]],
  feet:[[FRONT_LAND,.085,-.06],[RIDER_STANCE.rearX+.03,.085,-.06]],soles:[FRONT_SOLE,[[0,1,0],[.1,0,1]]],knees:[FRONT_KNEE_IN,[.3,.2,.95]]},
 // Down the face folded low, chest over the front knee, eyes down the line (the clip's taller stance takes over at
 // the bottom; the arms are surf-takeoff-pose's by then).
 {t:1.1,name:'drop',lean:.85,
  pelvis:[-.35,.5,-.03],hips:[[.25,.92,.3],[.1,-.25,.97]],chest:[[.4,.82,.4],[.25,-.35,.9]],head:[[.2,.97,.1],[.85,-.2,.5]],
  hands:[[.40,.68,.30],[-.76,.58,.28]],elbows:[[-.2,-1,.3],[.2,-1,.2]],
  handsFS:[[.05,.45,.12],[-.45,.8,.66]],elbowsFS:[[0,-.2,-1],[0,-1,-.1]],
  feet:[[FRONT_LAND,.085,-.06],[RIDER_STANCE.rearX+.03,.085,-.06]],soles:[FRONT_SOLE,[[0,1,0],[.1,0,1]]],knees:[FRONT_KNEE_IN,[.3,.2,.95]]},
] as const;
/** Seconds: the pop-up's pose takes over off the stroke, the hands start to let go (off the rails by `released`), and
 * the clip's stance takes back over through `out`, by the hand-over to riding mid-face (surf-takeoff TAKEOFF_DURATION;
 * surf-takeoff-pose's arms stream out from the let-go). The user, Nov 14 2026: "its a very fast process irl"; he held
 * the rails till .72-.92 s and was folded low till 1.45-1.9 s. Up early, on a wave with no drop, it hands over by
 * `early` instead, for the pumping. */
export const POPUP_TIMING={in:.12,letGo:.5,released:.6,out:[.6,.8] as [number,number],early:[.92,1.15] as [number,number]} as const;

/** The knee bone's least height (m) over the deck: a knee on the board, not through it. */
const KNEE_CLEAR=.07;
/** How much of the pop-up pose the rider takes at `popupTime` into the pop-up. */
export function popupPoseWeight(entry:Pick<PaddleEntry,'phase'|'popupTime'|'early'>|undefined){
 if(!entry||entry.phase!=='popup')return 0;
 const t=entry.popupTime,[a,b]=entry.early?POPUP_TIMING.early:POPUP_TIMING.out;
 return T.MathUtils.smoothstep(t,0,POPUP_TIMING.in)*(1-T.MathUtils.smoothstep(t,a,b));
}

type Vec=readonly [number,number,number];
type Key=typeof POPUP_KEYS[number];
/** A key's hands and elbows: frontside, its own where it has them. */
const handsOf=(k:Key,frontside:boolean)=>frontside&&'handsFS' in k?k.handsFS:k.hands;
const elbowsOf=(k:Key,frontside:boolean)=>frontside&&'elbowsFS' in k?k.elbowsFS:k.elbows;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),v3=(a:Vec)=>V(a[0],a[1],a[2]);
/** Catmull-Rom through the keys at time `t`: each key's value from `pick`. */
function through(t:number,pick:(k:Key)=>Vec){
 const K=POPUP_KEYS,n=K.length;
 if(t<=K[0].t)return v3(pick(K[0]));if(t>=K[n-1].t)return v3(pick(K[n-1]));
 let i=0;while(i<n-2&&t>K[i+1].t)i++;
 const f=(t-K[i].t)/(K[i+1].t-K[i].t),p=(j:number)=>v3(pick(K[Math.max(0,Math.min(n-1,j))]));
 const a=p(i-1),b=p(i),c=p(i+1),d=p(i+2),f2=f*f,f3=f2*f;
 return b.clone().multiplyScalar(2).add(c.clone().sub(a).multiplyScalar(f))
  .add(a.clone().multiplyScalar(2).sub(b.clone().multiplyScalar(5)).add(c.clone().multiplyScalar(4)).sub(d).multiplyScalar(f2))
  .add(b.clone().multiplyScalar(3).sub(a).sub(c.clone().multiplyScalar(3)).add(d).multiplyScalar(f3)).multiplyScalar(.5);
}
/** A body part's turn from the rest T-pose (which stands facing +z, up +y): its up and facing lines. */
export function bodyTurn(up:T.Vector3,facing:T.Vector3){
 const y=up.clone().normalize(),z=facing.clone().addScaledVector(y,-facing.dot(y));
 if(z.lengthSq()<1e-8)z.set(0,0,1).addScaledVector(y,-y.z);
 z.normalize();const x=V().crossVectors(y,z).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}

/** Runs after the paddle pose, on the unmirrored rig, before the drop's own poses (surf-takeoff-pose.ts). */
export function createPopupPose(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig;
 const rest=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Missing pop-up bone ${n}`);return r;};
 const trunk=['pelvis','spine_01','spine_02','spine_03'].map(rest),neck=rest('neck_01'),head=rest('Head');
 const arms=(['l','r'] as const).map(s=>{
  const a=rest(`upperarm_${s}`),b=rest(`lowerarm_${s}`),c=rest(`hand_${s}`),m=rest(`middle_01_${s}`),normal=V(0,s==='l'?-1:1);
  return {clavicle:rest(`clavicle_${s}`),a:a.bone,b:b.bone,c:c.bone,
   frames:[limbFrame(b.p.clone().sub(a.p),normal).invert().multiply(a.q),limbFrame(c.p.clone().sub(b.p),normal).invert().multiply(b.q)],
   hand:limbFrame(m.p.clone().sub(c.p),V(0,1)).invert().multiply(c.q)};
 });
 const legs=(['l','r'] as const).map(s=>{
  const a=rest(`thigh_${s}`),b=rest(`calf_${s}`),c=rest(`foot_${s}`),X=V(1);
  return {a:a.bone,b:b.bone,foot:c,frames:[limbFrame(b.p.clone().sub(a.p),X).invert().multiply(a.q),limbFrame(c.p.clone().sub(b.p),X).invert().multiply(b.q)]};
 });
 const bones=[...trunk.map(r=>r.bone),neck.bone,head.bone,...arms.flatMap(a=>[a.clavicle.bone,a.a,a.b,a.c]),...legs.flatMap(l=>[l.a,l.b,l.foot.bone])];
 const saved=bones.map(b=>({b,p:V(),q:new T.Quaternion()}));
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);return new T.Quaternion().setFromRotationMatrix(rotation.extractRotation(relative)).normalize();};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(orientation(b.parent!).invert().multiply(q));b.updateWorldMatrix(false,true);};
 let applied=false;const metrics={weight:0,time:0};
 function restore(){if(applied){for(const s of saved){s.b.position.copy(s.p);s.b.quaternion.copy(s.q);}root.updateWorldMatrix(true,true);}applied=false;metrics.weight=0;}
 return {restore,clear:restore,metrics,update(entry:Pick<PaddleEntry,'phase'|'popupTime'|'early'>|undefined,frontside=false){
  restore();const weight=popupPoseWeight(entry);if(!(weight>1e-6))return;
  const t=entry!.popupTime;metrics.weight=weight;metrics.time=t;
  for(const s of saved){s.p.copy(s.b.position);s.q.copy(s.b.quaternion);}applied=true;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  // Board-frame key points to the root's frame (it sits on the board unturned, shifted to the stance as he stands).
  const deckAt=(p:T.Vector3)=>boardDeck(Math.max(BOARD.tail,Math.min(BOARD.nose,p.x)),p.z);
  const place=(p:T.Vector3)=>{p.y+=deckAt(p);return p.sub(root.position);};
  // Upright against gravity, not the deck (the share `lean` of the board's tilt taken back out about his feet).
  const share=through(t,k=>[k.lean,0,0] as const).x,up=V(0,1,0).transformDirection(inverse);
  const lean=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(V(0,1,0),up),T.MathUtils.clamp(share,0,1));
  const pivot=place(V((RIDER_STANCE.frontX+RIDER_STANCE.rearX)/2,.085,-.06));
  const about=(p:T.Vector3,q:T.Quaternion)=>p.sub(pivot).applyQuaternion(q).add(pivot);
  const turnOf=(k:'hips'|'chest'|'head')=>bodyTurn(through(t,key=>key[k][0]),through(t,key=>key[k][1])).premultiply(lean);
  // The trunk: hips placed and turned, the spine bending through to the chest, the neck to the head.
  const hips=turnOf('hips'),chest=turnOf('chest'),face=turnOf('head');
  const pelvis=trunk[0].bone;pelvis.position.copy(pelvis.parent!.worldToLocal(root.localToWorld(about(place(through(t,k=>k.pelvis)),lean))));
  trunk.forEach((r,i)=>orient(r.bone,hips.clone().slerp(chest,i/(trunk.length-1)).multiply(r.q)));
  orient(neck.bone,chest.clone().slerp(face,.5).multiply(neck.q));orient(head.bone,face.clone().multiply(head.q));
  const letGo=T.MathUtils.smoothstep(t,POPUP_TIMING.letGo,POPUP_TIMING.released);
  for(const [i,arm] of arms.entries()){
   orient(arm.clavicle.bone,chest.clone().multiply(arm.clavicle.q));
   // (A hand on the rail stays there; let go, it goes with the body.)
   const shoulder=point(arm.a),wrist=about(place(through(t,k=>handsOf(k,frontside)[i])),new T.Quaternion().slerp(lean,letGo));
   const lengths=[shoulder.distanceTo(point(arm.b)),point(arm.b).distanceTo(point(arm.c))];
   // A palm still on the deck stays on it: out of reach, it slides along the rail toward under the shoulder.
   const reach=(lengths[0]+lengths[1])*.97;
   if(letGo<1&&wrist.distanceTo(shoulder)>reach){
    const under=place(V(shoulder.x+root.position.x,.035,wrist.z+root.position.z)),from=wrist.clone();let lo=0,hi=1;
    if(under.distanceTo(shoulder)<reach){for(let k=0;k<12;k++){const m=(lo+hi)/2;if(from.clone().lerp(under,m).distanceTo(shoulder)>reach)lo=m;else hi=m;}wrist.lerp(from.clone().lerp(under,hi),1-letGo);}
   }
   const hinge=solveHinge(shoulder,wrist,through(t,k=>elbowsOf(k,frontside)[i]).normalize().applyQuaternion(lean),lengths[0],lengths[1]);
   orient(arm.a,limbFrame(hinge.joint.clone().sub(shoulder),hinge.normal).multiply(arm.frames[0]));
   orient(arm.b,limbFrame(hinge.end.clone().sub(hinge.joint),hinge.normal).multiply(arm.frames[1]));
   // Palms flat on the deck, fingers to the nose, until he lets go; then in line with the forearm.
   const planted=limbFrame(V(1,0,0),V(0,1,0)).multiply(arm.hand);
   const free=limbFrame(hinge.end.clone().sub(hinge.joint),V(0,1,0)).multiply(arm.hand);
   orient(arm.c,planted.slerp(free,letGo));
  }
  for(const [i,leg] of legs.entries()){
   const hip=point(leg.a),ankle=place(through(t,k=>k.feet[i]));
   const lengths=[hip.distanceTo(point(leg.b)),point(leg.b).distanceTo(point(leg.foot.bone))];
   // (Knees kept off the deck as the feet come through: the bend turned up until it clears.)
   const pole=through(t,k=>k.knees[i]).normalize().applyQuaternion(lean);let hinge=solveHinge(hip,ankle,pole,lengths[0],lengths[1]);
   for(let k=0;k<6&&hinge.joint.y-deckAt(hinge.joint.clone().add(root.position))+root.position.y<KNEE_CLEAR;k++)hinge=solveHinge(hip,ankle,pole.lerp(V(1,.5,pole.z).normalize(),.4).normalize(),lengths[0],lengths[1]);
   orient(leg.a,limbFrame(hinge.joint.clone().sub(hip),hinge.normal).multiply(leg.frames[0]));
   orient(leg.b,limbFrame(hinge.end.clone().sub(hinge.joint),hinge.normal).multiply(leg.frames[1]));
   orient(leg.foot.bone,bodyTurn(through(t,k=>k.soles[i][0]),through(t,k=>k.soles[i][1])).multiply(leg.foot.q));
  }
  if(weight<1)for(const s of saved){s.b.quaternion.slerpQuaternions(s.q,s.b.quaternion.clone(),weight);s.b.position.lerpVectors(s.p,s.b.position.clone(),weight);}
  root.updateWorldMatrix(true,true);
 }};
}
