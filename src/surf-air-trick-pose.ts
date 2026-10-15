import * as T from 'three';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';
import {createV4AirGrab,type AirGrabPoseId} from './surf-v4-air-grab';
import {BOARD,boardWidth,boardRocker} from './surf-board';
import type {AirTrickState,AirTrickId} from './surf-air-tricks';

/** A special's pose, or 'air-reverse': the body through a plain spin (L1 / R1) once it is well round. */
export type AirTrickPoseId=AirTrickId|'air-reverse';
/** How far into the spinning body (0-1) a plain spun air is: from 30 to 140 degrees round (the user's references, Oct
 * 2026: John John Florence's frontside and Filipe Toledo's backside air reverses, the front arm thrown up overhead).
 * Linear: the pose eases it once, and the caller smooths it over time (the user: "blend that arm so its not so
 * sudden"). */
export const airReversePoseAmount=(spin:number)=>Number.isFinite(spin)?T.MathUtils.clamp((Math.abs(spin)-.52)/(2.44-.52),0,1):0;
/** The air reverse's front hand from the shoulder as the pose comes in (0-1): out to the side as in the plain air, then
 * up and out, then overhead and back, along a curve rather than straight up past the face. */
export function airReverseFrontHand(w:number,out=new T.Vector3()){
 const t=T.MathUtils.clamp(w,0,1),a=(1-t)*(1-t),b=2*(1-t)*t,c=t*t;
 return out.set(.40*a+.30*b-.08*c,.10*a+.5*b+.56*c,-.12*a-.14*b+.05*c);
}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Y=V(0,1);
/** Visual grip/body envelope only; does not complete a trick or change input.
 * Super-air repeats the release/re-tuck without wrapping the parent's rotation.
 * Recovery samples the same curve as execution, including a late release just
 * beyond catchTurns, so changing phase cannot snap the hands onto/off the rail. */
export function airTrickPoseAmount(trick:(Pick<AirTrickState,'id'|'rotation'|'weight'> & Partial<Pick<AirTrickState,'multi'|'phase'>>)|undefined){
 if(!trick?.id||trick.phase==='caught'||!Number.isFinite(trick.weight)||!Number.isFinite(trick.rotation))return 0;
 const weight=T.MathUtils.clamp(trick.weight,0,1);
 if(trick.id!=='backflip')return weight;
 const full=Math.PI*2,rotation=Math.abs(trick.rotation),cycle=trick.multi?rotation%full:rotation;
 // Keep the original first-turn acquisition and early final rail release.
 // Later revolutions acquire over their first 90 degrees, starting relaxed
 // on the seam; both ends of the wrap have zero slope.
 const acquire=trick.multi&&rotation>=full?T.MathUtils.smoothstep(cycle,0,Math.PI/2):1;
 const release=T.MathUtils.smoothstep(cycle,T.MathUtils.degToRad(230),T.MathUtils.degToRad(300));
 return weight*acquire*(1-release);
}

/** Body-only aerial gestures, sampled from the parent's acquisition/recovery
 * weight (0..1); no clock or whole-body spin is owned here.
 *
 * `board` is the common, unmodified boardGroup frame, NOT boardVisual.root.
 * Call restore BEFORE the next mixer/base-contact pass, then update AFTER it.
 * Assign boardVisual.root.position = boardOffset and quaternion = boardRotation
 * each frame, composing the parent's shove-it yaw separately. Never apply these
 * outputs to boardGroup/the rider. Do not run grounded foot contact AFTER this
 * layer: Christ and shove-it deliberately leave the deck and catch at weight=0.
 * Stance reflects the rig.root in the caller; this solver never reflects it.
 * Clear restores bones AND zeroes outputs on landing, reset, model switch or
 * disposal. Repeated update calls restore their own edits and cannot accumulate.
 */
export function createAirTrickPose(rig:ReturnType<typeof createHumanoidPopup>,board:T.Object3D){
 const {root,model,rests}=rig,grab=createV4AirGrab(rig,board);
 const bones=[...rests.values()].map(r=>r.bone);
 const base=bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const get=(name:string)=>{const r=rests.get(name);if(!r)throw Error(`Air trick missing joint ${name}`);return r;};
 const bone=(name:string)=>get(name).bone;
 const rearHand=get('hand_r'),rearFinger=get('middle_01_r');
 const rearPalm=rearFinger.p.clone().sub(rearHand.p).multiplyScalar(.55).applyQuaternion(rearHand.q.clone().invert());
 const rearHandFrame=limbFrame(rearFinger.p.clone().sub(rearHand.p),Y).invert().multiply(rearHand.q);
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const refresh=()=>{root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();};
 const qOf=(b:T.Object3D)=>{
  b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);rotation.extractRotation(relative);
  return new T.Quaternion().setFromRotationMatrix(rotation).normalize();
 };
 const setQ=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(qOf(b.parent!).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const move=(b:T.Object3D,p:T.Vector3)=>{b.position.copy(b.parent!.worldToLocal(root.localToWorld(p.clone())));b.updateWorldMatrix(false,true);};
 const chains=['l','r'].flatMap(s=>[['thigh','calf','foot'],['upperarm','lowerarm','hand']].map(names=>{
  const [a,b,c]=names.map(n=>get(`${n}_${s}`));
  const d0=b.p.clone().sub(a.p),d1=c.p.clone().sub(b.p),normal=V().crossVectors(d0,d1).normalize();
  return {a:a.bone,b:b.bone,c:c.bone,lengths:[d0.length(),d1.length()],
   correction:[limbFrame(d0,normal).invert().multiply(a.q),limbFrame(d1,normal).invert().multiply(b.q)]};
 }));
 function hinge(name:string,target:T.Vector3,pole:T.Vector3,weight:number){
  const c=chains.find(c=>c.a.name===name)!;
  const solution=solveHinge(point(c.a),target,pole,c.lengths[0],c.lengths[1]);
  for(const [b,child,destination,correction] of [[c.a,c.b,solution.joint,c.correction[0]],[c.b,c.c,solution.end,c.correction[1]]] as const){
   const direction=destination.clone().sub(point(b)).normalize();
   const swing=new T.Quaternion().setFromUnitVectors(point(child).sub(point(b)).normalize(),direction).multiply(qOf(b));
   const anatomical=limbFrame(direction,solution.normal).multiply(correction);
   setQ(b,swing.slerp(anatomical,weight));
  }
 }
 const boardOffset=V(),boardRotation=new T.Quaternion(),assemblyTweak=new T.Quaternion();
 const metrics:{active:AirTrickPoseId|null;maxFootError:number;palmError:number|null}={active:null,maxFootError:0,palmError:null};
 let saved=false,delegated=false;
 const resetOutputs=()=>{boardOffset.set(0,0,0);boardRotation.identity();assemblyTweak.identity();metrics.active=null;metrics.maxFootError=0;metrics.palmError=null;};
 function restore(){
  if(delegated)grab.restore();
  if(saved)bones.forEach((b,i)=>{b.position.copy(base[i].p);b.quaternion.copy(base[i].q);});
  saved=delegated=false;resetOutputs();refresh();
 }
 function clear(){restore();grab.clear();}
 return {restore,clear,metrics,
  get boardOffset(){return boardOffset;},get boardRotation(){return boardRotation;},get assemblyTweak(){return assemblyTweak;},
  update(id:AirTrickPoseId|null,amount:number,stance:1|-1,rotation=0){
   restore();
   if(!id||!Number.isFinite(amount)||amount<=0)return;
   let weight=T.MathUtils.smoothstep(T.MathUtils.clamp(amount,0,1),0,1);
   bones.forEach((b,i)=>{base[i].p.copy(b.position);base[i].q.copy(b.quaternion);});saved=true;metrics.active=id;
   const grips:Partial<Record<AirTrickPoseId,AirGrabPoseId>>={
    rodeo:'indy',mctwist:'mute',madonna:'madonna','miller-flip':'indy',
    'sean-penn':'sean-penn',andrecht:'andrecht',judo:'judo',rocket:'rocket',cannonball:'cannonball',truckdriver:'truckdriver',
   };
   const cycle=(Math.abs(rotation)%(Math.PI*2))/(Math.PI*2);
   const kickflipCatch=id==='kickflip-indy'&&cycle>.66;
   if(id==='kickflip-indy'&&!kickflipCatch)weight*=1-T.MathUtils.smoothstep(cycle,.52,.66);
   const grip=kickflipCatch?'indy':grips[id];
   if(grip){
    const gripAmount=kickflipCatch?amount*T.MathUtils.smoothstep(cycle,.66,.93):amount;
    grab.update(grip,gripAmount,stance,'AirFlight',id==='rodeo'||id==='miller-flip');
    delegated=true;metrics.palmError=grab.palmError;
    // All contact points share the same board carrier when presenting a grab.
    // Rotating the board mesh alone here would tear planted feet off the deck.
    if(!['rodeo','mctwist','miller-flip','andrecht'].includes(id))assemblyTweak.copy(grab.boardTweak);
    return;
   }
   refresh();
   const oldQ=new Map(bones.map(b=>[b,qOf(b)]));
   const feet=(['l','r'] as const).map(side=>({side,position:point(bone(`foot_${side}`)),q:qOf(bone(`foot_${side}`)),
    knee:point(bone(`calf_${side}`)),hip:point(bone(`thigh_${side}`))}));
   const hands=(['l','r'] as const).map(side=>({side,position:point(bone(`hand_${side}`))}));
   const centre=feet[0].position.clone().lerp(feet[1].position,.5),hip=bone('pelvis'),oldHip=point(hip);
   let hips=new T.Quaternion(),chest=new T.Quaternion();
   if(id==='backflip'){
    move(hip,oldHip.clone().lerp(centre.clone().add(V(-.035,.39,-.09)),weight));
    // Hinge from the hips toward the nose/toe rail, keeping the pelvis above
    // the shins. A shoulder-only fold left the hand unreachable, and fitting
    // that reach by translating the pelvis collapsed the legs onto the deck.
    hips.setFromEuler(new T.Euler(1.30,.45,-.25,'YXZ'));chest.setFromEuler(new T.Euler(1.90,.95,-.30,'YXZ'));
   }else if(id==='superman'){
    // Pitch the nose up around the rail grips, then ease flat for the catch.
    boardRotation.setFromAxisAngle(V(0,0,1),T.MathUtils.degToRad(15)*weight);
    const gripPivot=V(.20,boardRocker(.20)+.012,0);
    boardOffset.copy(gripPivot).sub(gripPivot.clone().applyQuaternion(boardRotation));
    const forward=board.localToWorld(V(1,0,0)).applyMatrix4(inverse).sub(board.localToWorld(V()).applyMatrix4(inverse)).normalize();
    move(hip,oldHip.clone().lerp(board.localToWorld(V(-.55,.44,0)).applyMatrix4(inverse),weight));
    const down=board.localToWorld(V(0,-1,0)).applyMatrix4(inverse).sub(board.localToWorld(V()).applyMatrix4(inverse)).normalize();
    const side=V().crossVectors(forward,down).normalize(),front=V().crossVectors(side,forward).normalize();
    hips.setFromRotationMatrix(new T.Matrix4().makeBasis(side,forward,front));chest.copy(hips);
   }else if(id==='air-reverse'){
    // The spinning body (JJF, Toledo): knees bent, the shoulders leading the spin round, leaning back a little off
    // the board, eyes over the lead shoulder to the landing.
    const lead=Math.sign(rotation)||1;
    move(hip,oldHip.clone().lerp(centre.clone().add(V(-.03,.56,-.02)),weight));
    hips.setFromEuler(new T.Euler(.1,.2*lead,.02,'YXZ'));chest.setFromEuler(new T.Euler(.06,.62*lead,-.06,'YXZ'));
   }else if(id==='alley-oop'){
    // The user's reference (John John Florence's alley-oop): no grab; compact, knees tucked up under him, the
    // shoulders leading the backside spin, the arms out wide for balance.
    move(hip,oldHip.clone().lerp(centre.clone().add(V(-.02,.5,-.03)),weight));
    hips.setFromEuler(new T.Euler(.24,-.18,.02,'YXZ'));chest.setFromEuler(new T.Euler(.36,-.52,-.04,'YXZ'));
   }else if(id==='christ'){
    const leg=chains.find(c=>c.a.name==='thigh_l')!,length=leg.lengths[0]+leg.lengths[1];
    move(hip,oldHip.clone().lerp(centre.clone().add(V(0,.30+length*.96,.015)),weight));
    hips.setFromEuler(new T.Euler(0,.03,0));chest.setFromEuler(new T.Euler(-.045,.03,0));
   }else{
    move(hip,oldHip.clone().add(V(0,.12*weight,0)));
    hips.setFromEuler(new T.Euler(.10,-.14,.04,'YXZ'));chest.setFromEuler(new T.Euler(.20,.24,-.04,'YXZ'));
   }
   const orient=(name:string,q:T.Quaternion)=>setQ(bone(name),oldQ.get(bone(name))!.clone().slerp(q.clone().multiply(get(name).q),weight));
   orient('pelvis',hips);
   ['spine_01','spine_02','spine_03'].forEach((n,i)=>orient(n,hips.clone().slerp(chest,(i+1)/3)));
   const gaze=chest.clone().slerp(new T.Quaternion().setFromAxisAngle(Y,.72),.65);
   orient('neck_01',gaze);orient('Head',gaze);
   for(const side of ['l','r'])orient(`clavicle_${side}`,chest);
   // Backflip: rear hand grips the toe-side rail at 50% of the whole board,
   // not 50% of the stance gap. Board/root conversion handles both mirrors and
   // the parent's inversion; the grip must never change sides mid-rotation.
   let flipGrip:{palm:T.Vector3;wrist:T.Vector3;q:T.Quaternion}|undefined;
   if(id==='backflip'){
    const x=BOARD.tail+BOARD.length*.5;
    const rail=V(x,boardRocker(x)+.012,stance*boardWidth(.5));
    const palm=board.localToWorld(rail.clone()).applyMatrix4(inverse);
    const out=board.localToWorld(rail.clone().add(V(0,0,stance))).applyMatrix4(inverse).sub(palm).normalize();
    const q=limbFrame(out.clone().multiplyScalar(.72).addScaledVector(Y,-.70),out.clone().multiplyScalar(.70).addScaledVector(Y,.72)).multiply(rearHandFrame);
    flipGrip={palm,wrist:palm.clone().sub(rearPalm.clone().applyQuaternion(q)),q};
   }
   const targets=feet.map(f=>{
    const target=f.position.clone();
    if(['shoveit','varial','varial-sexchange','kickflip-indy'].includes(id))target.y+=.27*weight;
    if(id==='superman'){
     const c=chains.find(c=>c.a.name===`thigh_${f.side}`)!,reach=(c.lengths[0]+c.lengths[1])*.96;
     const aft=board.localToWorld(V(-1,.06,f.side==='l'?-.07:.07)).applyMatrix4(inverse).sub(board.localToWorld(V()).applyMatrix4(inverse)).normalize();
     target.lerp(point(c.a).addScaledVector(aft,reach),weight);
    }
    if(id==='christ'){
     const c=chains.find(c=>c.a.name===`thigh_${f.side}`)!,reach=(c.lengths[0]+c.lengths[1])*.975;
     // Parallel, almost extended legs; both soles are deliberately off-deck.
     target.lerp(point(c.a).add(V(f.side==='l'?.045:-.045,-1,.015).normalize().multiplyScalar(reach)),weight);
    }
    return target;
   });
   // Fit the shared pelvis before solving either leg, retaining the original
   // ankle targets for backflip and legal hinge ranges throughout recovery.
   for(let pass=0;pass<24;pass++){
    let error=0;
    for(const [i,f] of feet.entries()){
     const c=chains.find(c=>c.a.name===`thigh_${f.side}`)!,[a,b]=c.lengths;
     const delta=point(c.a).sub(targets[i]),d=delta.length();
     const minimum=Math.sqrt(a*a+b*b+2*a*b*Math.cos((id==='backflip'?135:150)*Math.PI/180))+.001;
     const correction=T.MathUtils.clamp(d,minimum,a+b-.002)-d;
     if(Math.abs(correction)>1e-7){move(hip,point(hip).addScaledVector(delta.normalize(),correction));error=Math.max(error,Math.abs(correction));}
    }
    if(error<1e-7)break;
   }
   for(const [i,f] of feet.entries()){
    const axis=f.position.clone().sub(f.hip).normalize(),pole=f.knee.clone().sub(f.hip);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize().lerp(V(f.side==='l'?.18:.38,.08,1).normalize(),weight);
    hinge(`thigh_${f.side}`,targets[i],pole,weight);setQ(bone(`foot_${f.side}`),f.q);
    metrics.maxFootError=Math.max(metrics.maxFootError,point(bone(`foot_${f.side}`)).distanceTo(targets[i]));
   }
   let supermanPalmError=0;
   for(const h of hands){
    const front=h.side==='l',upper=bone(`upperarm_${h.side}`),lower=bone(`lowerarm_${h.side}`),hand=bone(`hand_${h.side}`);
    const c=chains.find(c=>c.a===upper)!,reach=(c.lengths[0]+c.lengths[1])*.985;
    let target:T.Vector3;
    let superGrip:{palm:T.Vector3;q:T.Quaternion;offset:T.Vector3}|undefined;
    if(id==='superman'){
     const handRest=get(hand.name),fingerRest=get(`middle_01_${h.side}`);
     const offset=fingerRest.p.clone().sub(handRest.p).multiplyScalar(.55).applyQuaternion(handRest.q.clone().invert());
     const handFrame=limbFrame(fingerRest.p.clone().sub(handRest.p),Y).invert().multiply(handRest.q);
     const x=.20,z=(front?-1:1)*stance*boardWidth((x-BOARD.tail)/BOARD.length);
     const palm=board.localToWorld(V(x,boardRocker(x)+.012,z).applyQuaternion(boardRotation).add(boardOffset)).applyMatrix4(inverse);
     const out=board.localToWorld(V(x,boardRocker(x)+.012,z+Math.sign(z)).applyQuaternion(boardRotation).add(boardOffset)).applyMatrix4(inverse).sub(palm).normalize();
     const q=limbFrame(out.clone().multiplyScalar(.72).addScaledVector(Y,-.7),out.clone().multiplyScalar(.7).addScaledVector(Y,.72)).multiply(handFrame);
     superGrip={palm,q,offset};
    }
    if(superGrip)target=superGrip.palm.clone().sub(superGrip.offset.clone().applyQuaternion(superGrip.q));
    else if(id==='christ')target=point(upper).add(V(front?1:-1,.015,0).normalize().multiplyScalar(reach));
    else if(id==='backflip')target=front?point(upper).add(V(.30,.06,-.18)):flipGrip!.wrist.clone();
    // Air reverse: the front arm thrown up and back overhead, the back arm low and out over the board.
    else if(id==='air-reverse')target=point(upper).add(front?airReverseFrontHand(weight):V(-.22,-.16,.24));
    // Alley-oop: arms spread wide through the spin; coming round to land, the front arm swings up overhead.
    else if(id==='alley-oop')target=point(upper).add(front?V(.46,.12,-.06).lerp(V(.1,.52,-.04),T.MathUtils.smoothstep(cycle,.6,.92)):V(-.46,.16,.06));
    else target=point(upper).add(V(front?.40:-.37,front?.08:.18,front?-.12:.12));
    target=h.position.clone().lerp(target,weight);
    hinge(upper.name,target,V(front?.55:-.55,-.45,.35),weight);
    const wrist=oldQ.get(lower)!.clone().invert().multiply(oldQ.get(hand)!);
    wrist.slerp(get(lower.name).q.clone().invert().multiply(get(hand.name).q),weight);
    const handQ=qOf(lower).multiply(wrist);
    if(flipGrip&&!front)handQ.slerp(flipGrip.q,weight);
    if(superGrip)handQ.slerp(superGrip.q,weight);
    setQ(hand,handQ);
    if(superGrip&&weight>.999)supermanPalmError=Math.max(supermanPalmError,point(hand).add(superGrip.offset.clone().applyQuaternion(qOf(hand))).distanceTo(superGrip.palm));
   }
   if(id==='superman'&&weight>.999)metrics.palmError=supermanPalmError;
   if(flipGrip){
    // Fingers wrap below the toe rail; thumb opposes them on the deck side.
    for(const finger of ['index','middle','ring','pinky'])for(let i=1;i<=3;i++){
     const r=get(`${finger}_0${i}_r`);
     const axis=Y.clone().applyQuaternion(r.q).cross(V(0,-1,0)).normalize().applyQuaternion(r.q.clone().invert());
     const curl=r.localQ.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,T.MathUtils.degToRad([44,66,46][i-1])));
     r.bone.quaternion.slerp(curl,weight);
    }
    const thumb=bone('thumb_01_r'),mid=bone('thumb_02_r'),end=bone('thumb_03_r');
    const thumbTarget=flipGrip.palm.clone().add(V(.025,.024,-.03));
    const thumbPose=solveHinge(point(thumb),thumbTarget,V(.3,.8,-.2),point(thumb).distanceTo(point(mid)),point(mid).distanceTo(point(end)));
    for(const [a,b,p] of [[thumb,mid,thumbPose.joint],[mid,end,thumbPose.end]] as const){
     const swing=new T.Quaternion().setFromUnitVectors(point(b).sub(point(a)).normalize(),p.clone().sub(point(a)).normalize()).multiply(qOf(a));
     setQ(a,qOf(a).slerp(swing,weight));
    }
    refresh();
    if(weight>.999)metrics.palmError=point(bone('hand_r')).lerp(point(bone('middle_01_r')),.55).distanceTo(flipGrip.palm);
   }
   if(id==='christ'){
    // Stand the board vertically beside the front hand. Compute translation
    // from the actual solved palm, including root scale, mirror and placement.
    boardRotation.slerp(new T.Quaternion().setFromAxisAngle(V(0,0,1),-Math.PI/2),weight);
    const x=.10,rail=V(x,boardRocker(x)+.012,-stance*boardWidth((x-BOARD.tail)/BOARD.length));
    const palm=board.worldToLocal(bone('hand_l').getWorldPosition(V()).lerp(bone('middle_01_l').getWorldPosition(V()),.55));
    boardOffset.copy(palm).sub(rail.clone().applyQuaternion(boardRotation)).multiplyScalar(weight);
    metrics.palmError=palm.distanceTo(rail.applyQuaternion(boardRotation).add(boardOffset));
   }
   refresh();
  },
 };
}
