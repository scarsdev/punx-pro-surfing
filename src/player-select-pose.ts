import * as T from 'three';
import {limbFrame,solveHinge} from './humanoid-popup';
import {RIDER_STANCE,boardRidingSurface} from './surf-board';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1),X=V(1);
/** The board on the selection pedestal (the game's own shortboard): nose
 * along +x for a natural rider, slid along so the rider stands at its centre,
 * the hull resting on the floor. The stance mirrors the whole display for a
 * goofy rider. */
export const SELECT_BOARD={x:-(RIDER_STANCE.frontX+RIDER_STANCE.rearX)/2,y:.03};
/** How far the surfer is lowered when he stands on the pedestal with no board under him (user, Nov 2026: "remove the
 * board from the stage under his feet"): his stance is still the one on the board, set down by the deck's height
 * under his front foot. */
export const SELECT_DECK_HEIGHT=SELECT_BOARD.y+boardRidingSurface(RIDER_STANCE.frontX,0);
/** Where an ankle stands on the selection board: the game's stance stations
 * (front foot near the centre, back foot on the tail pad), at the deck's
 * height there plus the rider's own ankle height. */
export function selectFootAnchor(front:boolean,restAnkle:T.Vector3){
 const station=front?RIDER_STANCE.frontX:RIDER_STANCE.rearX;
 // Soles centred on the stringer: the toes reach toward +z of the ankle.
 return V(SELECT_BOARD.x+station,SELECT_BOARD.y+boardRidingSurface(station,0)+restAnkle.y,-.035);
}
/** The select screen's idle, shared by every rig: a fighting-game bounce on
 * the spot, on the board. The knees pump about once a second (dip 0 tall to
 * 1 deepest); the weight rocks to the front foot and back over two pumps,
 * the hips dropping into each foot as it loads; the chest counters the hips;
 * the arms and head trail the body (lag), so the whole figure flows rather
 * than bobbing as one block. */
let idleEnergy=1;
/** How much the select idle moves: 1 the full bounce, 0 (the screen's MOTION OFF) standing still but still
 * breathing, so a fighter never freezes into a statue. */
export function setSelectIdleEnergy(energy:number){idleEnergy=Math.max(0,Math.min(1,energy));}
export function selectIdle(time:number,variant=0,energy=idleEnergy){
 const period=1.15+(variant%4)*.05,beat=time*Math.PI*2/period+variant*1.7;
 // Breathing, as a fighter does between rounds (user, Oct 2026: "breath and move like they do on mortal kombat player
 // select"): in quick, out slow, every ~3.4-3.9 s.
 const breathPeriod=3.4+(variant%3)*.25,inhale=time*Math.PI*2/breathPeriod+variant*2.3;
 return {
  beat,
  dip:energy*(.5-.5*Math.cos(beat)),lagDip:energy*(.5-.5*Math.cos(beat-.9)),
  shift:energy*Math.sin(beat*.5),lagShift:energy*Math.sin(beat*.5-.7),
  /** Shoulders rolling through each pump. */
  roll:energy*Math.sin(beat+.8),
  /** 0 breathed out, 1 a full breath in. */
  breath:(.6+.4*energy)*(.5-.5*Math.cos(inhale+.35*Math.sin(inhale))),
 };
}
/** The breath in the chest and shoulders: the upper spine opens and lifts, the neck counters it so the head stays
 * level, and both clavicles heave (raised about the chest's forward axis, each toward its own shoulder). */
export function breathingPose(breath:number,get:(n:string)=>{bone:T.Bone;p:T.Vector3}|undefined,worldQ:(n:string,q:T.Quaternion)=>void){
 const forward=V(0,0,1);
 for(const side of ['l','r']){
  const c=get(`clavicle_${side}`),arm=get(`upperarm_${side}`);if(!c||!arm)continue;
  const out=Math.sign(arm.p.x-c.p.x)||1;
  worldQ(`clavicle_${side}`,new T.Quaternion().setFromAxisAngle(forward,out*breath*.15).multiply(c.bone.getWorldQuaternion(new T.Quaternion())));
 }
}
/** A surfer's ready stance on his board, facing the camera: feet across the
 * board at the game's stations, knees bent forward over the toes and hips a
 * little back, chest open to the camera and head turned to the nose, arms out
 * low for balance. A slow weight shift and breathing idle; a raised fist on
 * lock-in; `land` (1 to 0) the crouch he lands in out of the spout (select-show.ts), rising into the idle. Feet are IK anchors; the chest, gaze and arms have separate curves
 * (it replaced a boxing guard: the roster read as a fighting game). Moving
 * on the spot with selectIdle, settling still for the lock-in salute. */
export function createSelectPose(model:T.Group){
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
 // Left foot leads (natural): the front foot at +x, toward the nose.
 const feet=['l','r'].map((side,i)=>selectFootAnchor(i===0,get(`foot_${side}`).p));
 // Front foot turned a little toward the nose, back foot near square to the stringer.
 const footYaw=[.38,.08].map(a=>new T.Quaternion().setFromAxisAngle(Y,a));
 const pelvisRest=get('pelvis').p.clone();
 const handFrames=new Map<string,T.Quaternion>();
 for(const side of ['l','r']){const rest=get(`middle_01_${side}`).p.clone().sub(get(`hand_${side}`).p);handFrames.set(side,limbFrame(rest,Y).invert().multiply(get(`hand_${side}`).q));}
 let reachError=0;
 function sample(time:number,variant=0,confirm=0,land=0){
  for(const r of rests.values()){r.bone.position.copy(r.localP);r.bone.quaternion.copy(r.localQ);}
  model.updateWorldMatrix(true,true);reachError=0;
  const salute=Math.sin(Math.min(1,confirm)*Math.PI*.5),still=(1-.8*salute)*(1-land);
  const idle=selectIdle(time,variant),dip=idle.dip*still,shift=idle.shift*still,roll=idle.roll*still,lagDip=idle.lagDip*still,lagShift=idle.lagShift*still,breath=idle.breath;
  const pelvis=get('pelvis').bone;
  // Hips between the feet, sunk into the stance and a touch back over the
  // heels, pumping down and rocking into each foot as it loads.
  pelvis.position.copy(pelvis.parent!.worldToLocal(pelvisRest.clone().add(V(shift*.045,-.18-dip*.055+salute*.03-land*.3,-.035-dip*.015-land*.07))));
  orient('pelvis',.03+dip*.05+land*.3,.08+shift*.06,-shift*.06);
  orient('spine_01',.05+dip*.04+land*.4,.05+shift*.03,-shift*.03);
  orient('spine_02',.07+dip*.04-breath*.045,.07-shift*.01,shift*.01+roll*.015);
  // The chest counters the hips and rolls with the pump, and opens on each breath.
  orient('spine_03',.06+dip*.05+land*.6-breath*.065,.10-shift*.06,roll*.035);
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
   // one back over the tail. They trail the pump (sinking less and later than
   // the shoulders, so they float up as he drops) and the weight, the hands
   // turning small circles; a raised fist on lock-in.
   const circle=idle.beat-(i===0?1.2:.4);
   const wrist=i===0
    ?V(.44+lagShift*.04,1.0-lagDip*.03+Math.cos(circle)*.014*still,.15+Math.sin(circle)*.025*still).lerp(V(.2,1.48,.2),salute)
    :V(-.42+lagShift*.04,.9-lagDip*.03-Math.cos(circle)*.014*still,.03+Math.sin(circle)*.02*still);
   // Landing: the hands hang low in front of the shoulders, wherever the crouch has taken them.
   if(land>0)wrist.lerp(point(upper).add(V(sign*.14,-.3,.2)),land);
   const arm=solveHinge(point(upper),wrist,V(sign*.8,-1,-.1),get(upper).p.distanceTo(get(lower).p),get(lower).p.distanceTo(get(hand).p));
   aim(upper,lower,arm.joint,arm.normal,Y);aim(lower,hand,arm.end,arm.normal,Y);reachError=Math.max(reachError,arm.unreachable);
   // Hands carry on along the forearm, palms down and a little in (no rigid paddle).
   const forearm=point(hand).sub(point(lower)).normalize();
   worldQ(hand,limbFrame(forearm,V(sign*.25,1,-.15)).multiply(handFrames.get(side)!));
   // Loosely curled fingers; a fist for the lock-in salute on the lead hand.
   for(const finger of ['index','middle','ring','pinky'])for(const joint of ['01','02','03']){
    const r=rests.get(`${finger}_${joint}_${side}`);if(!r)continue;
    const relaxed=(joint==='01'?.32:joint==='02'?.45:.3)*(1+.1*roll),fist=joint==='01'?1.2:joint==='02'?1.5:1.0;
    const curl=relaxed+(i===0?(fist-relaxed)*salute:0);
    const axis=Y.clone().applyQuaternion(r.q).cross(V(0,-1,0)).normalize().applyQuaternion(r.q.clone().invert());
    r.bone.quaternion.copy(r.localQ).multiply(new T.Quaternion().setFromAxisAngle(axis,curl));
   }
  }
  model.updateWorldMatrix(true,true);
 }
 return {sample,get reachError(){return reachError;},get feet(){return feet.map(p=>p.clone());},rests};
}
