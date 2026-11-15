import * as T from 'three';
import {BOARD,boardDeck} from './surf-board';
import {limbFrame,solveHinge,type createHumanoidPopup} from './humanoid-popup';
import type {PaddleEntry} from './surf-takeoff';

/** Lying on the board to paddle (user, Nov 2026: he paddled "with his chest arched high and his body hovering over the
 * deck"; pros paddle relaxed, the chest almost at the waterline and the shoulders just above it). Over the Paddle clip
 * the trunk comes down onto the deck with the back gently arched, the head up a little, and the legs lie straight and
 * together along the deck to the tail. Board frame: x to the nose, y up. */
export const PADDLE_POSE={
 /** Each spine segment's rise toward the head (rad; lumbar, mid back, upper chest to the neck). Rising more at every
  * segment keeps the back arched: folding the clip's arch down at each joint rounded the mid back into a hump (user:
  * "be careful of the hump back"). Low (user, Nov 4: "notice how low to the board he is paddling"): the chest flat on
  * the deck, only the upper chest and head lifted. */
 spine:[0,.035,.12] as const,
 /** The neck's rise (rad) to the head, and where the face looks (rad, below level): chin low, eyes ahead. */
 neck:.6,face:-.08,
 /** How far (m) the hips settle onto the deck. */
 hipsDown:.03,
 /** Bone centres over the deck (m) with the legs lying on it: knees, ankles. */
 knee:.11,ankle:.045,
 /** Half the gap (m) between the knees and between the ankles: legs together. */
 kneeGap:.07,ankleGap:.055,
 /** The toes' line from the ankle (board x, y): pointed back, tops of the feet down. */
 toe:[-.55,-.83] as const,
 /** Seconds into the pop-up over which the paddle pose hands over to the pop-up (surf-popup-pose.ts). */
 release:.18,
} as const;

/** The stroke itself (user, Nov 4 2026, with a Backdoor paddle-in for reference: our stroke "feels childish"; "notice
 * how low to the board he is paddling and how much effort is going in to the paddling"). A swimmer's crawl, not a
 * dog-paddle by the shoulders: each hand goes in far ahead of the head with the arm long, pulls down deep under the
 * rail and back past the hip, comes out by the thigh and swings forward over the water with the elbow up, the arms
 * half a stroke apart. The chest rolls onto each pulling arm and the shoulder reaches with it. Flat out with the
 * wave arriving under him, the legs kick behind too. Root frame, as PADDLE_POSE. */
export const PADDLE_STROKE={
 /** One arm's wrist round a stroke: [share of the cycle, m ahead of the shoulder, m from the water line (up +), m out
  * past the shoulder]. In at 0, deepest at a quarter, out by the thigh at half, then swung round wide and low over
  * the water (a surfer's straight-arm recovery, not a swimmer's folded one). */
 path:[[0,.48,.01,.08],[.1,.40,-.17,.11],[.24,.16,-.36,.12],[.37,-.16,-.33,.11],[.5,-.42,-.09,.10],[.6,-.36,.07,.21],[.75,-.02,.12,.40],[.89,.34,.09,.24]] as const,
 /** The wrists at rest, not stroking: in the water by the rail, a little ahead of the shoulders. */
 rest:[.12,-.12,.12] as const,
 /** An easy stroke's share of the path's reach and depth (flat out reaches all of it). */
 easy:.72,
 /** Chest roll (rad) onto the pulling arm, flat out; the share the lower back takes; the share the neck turns back. */
 roll:.17,lowRoll:.3,headHold:.8,
 /** How far (m) the reaching shoulder comes forward (and the finishing one goes back). */
 reach:.05,
 /** The flutter kick: knee bend (rad) at the top of a kick, kicks per leg each stroke cycle, the legs apart (m). */
 kick:1.5,kickRate:2,kickGap:.04,
 /** Stroke cycles a second (both arms): stroking at all, an easy paddle, flat out (surf-takeoff: strokeTime / 1.2). */
 rates:[.2,.62,1.15] as const,
 /** Seconds the stroke's activity, its power and the kick take to follow the paddling. */
 settle:[.12,.3,.35] as const,
 /** Where in its kick (0..1) a foot slaps down on the water, and the least kick and stroke that splash (paddle-splash.ts). */
 slap:.86,splashKick:.12,splashStroke:.35,
} as const;
/** A splash the stroke threw this frame (paddle-splash.ts): a foot slapping down on a kick, a hand going in at the
 * catch or coming out by the hip; where (root frame, unmirrored rig: the water's surface there) and how hard (0..1). */
export interface PaddleSplashEvent {kind:'kick'|'in'|'out';at:T.Vector3;scale:number}
/** The Paddle clip's length (s): surf-takeoff's strokeTime counts its seconds. */
export const PADDLE_CLIP_SECONDS=1.2;

/** What drives the stroke: the stroke clock in cycles (strokeTime / PADDLE_CLIP_SECONDS), the frame's seconds, and how
 * much of the wave is under him (0 far off, 1 lifting him: the kick comes in with it). */
export interface PaddleDrive {cycle:number;dt:number;wave:number}
export function paddleDrive(entry:PaddleEntry|undefined,dt:number):PaddleDrive|undefined{
 if(!entry||entry.phase!=='paddling'&&entry.phase!=='popup'&&entry.phase!=='missed')return undefined;
 const wave=entry.faceSeen?1:Number.isFinite(entry.waveDistance)?T.MathUtils.clamp((14-entry.waveDistance)/10,0,1):0;
 return {cycle:entry.strokeTime/PADDLE_CLIP_SECONDS,dt,wave};
}

/** How deep (m) the board rides with him lying on it, below where it floats empty (its base just clear of the water):
 * the water up its rails, the deck at his chest a centimetre or two above it. */
export const PADDLE_DRAFT=.05;
/** The deck's height (m) over the water with him lying on it. */
const DECK_FREEBOARD=.015;
/** The board's draft (m) now: all of it paddling (or paddling on after a calm miss), rising through the pop-up's
 * handover to the moving face (surfer-lab: the first .48 s). */
export function paddleBoardDraft(entry:Pick<PaddleEntry,'phase'|'popupTime'|'wipedOut'>|undefined){
 if(!entry)return 0;
 if(entry.phase==='paddling'||entry.phase==='missed'&&!entry.wipedOut)return PADDLE_DRAFT;
 return entry.phase==='popup'?PADDLE_DRAFT*(1-T.MathUtils.smoothstep(entry.popupTime,0,.48)):0;
}

/** How much of the paddle pose the rider takes: all of it paddling (or paddling on after a calm miss), handing over
 * through the start of the pop-up. */
export function paddlePoseWeight(entry:Pick<PaddleEntry,'phase'|'popupTime'|'wipedOut'>|undefined){
 if(!entry)return 0;
 if(entry.phase==='paddling'||entry.phase==='missed'&&!entry.wipedOut)return 1;
 return entry.phase==='popup'?1-T.MathUtils.smoothstep(entry.popupTime,0,PADDLE_POSE.release):0;
}

const clamp01=(v:number)=>T.MathUtils.clamp(v,0,1);
/** A point on the stroke path at `u` (cycle share), Catmull-Rom through its keys round the loop. */
export function strokePoint(u:number){
 const P=PADDLE_STROKE.path,n=P.length;u=((u%1)+1)%1;
 let k=n-1;for(let i=0;i<n;i++)if(u>=P[i][0])k=i;
 const t0=P[k][0],t1=k+1<n?P[k+1][0]:1,f=(u-t0)/(t1-t0);
 const p=(i:number)=>P[((i%n)+n)%n];
 const a=p(k-1),b=p(k),c=p(k+1),d=p(k+2),f2=f*f,f3=f2*f;
 const cr=(j:1|2|3)=>.5*(2*b[j]+(-a[j]+c[j])*f+(2*a[j]-5*b[j]+4*c[j]-d[j])*f2+(-a[j]+3*b[j]-3*c[j]+d[j])*f3);
 return [cr(1),cr(2),cr(3)] as const;
}
/** 0 through the pull, rising to 1 mid recovery (the arm over the water) and back. */
const recovering=(u:number)=>{u=((u%1)+1)%1;return u<.5?0:Math.sin(Math.PI*(u-.5)/.5);};
/** The knee's bend through a kick (0..1): drawn up, then snapped down. */
const kickBend=(v:number)=>{v=((v%1)+1)%1;return v<.62?T.MathUtils.smoothstep(v,0,.62):1-T.MathUtils.smoothstep(v,.62,.9);};
/** Did a clock moving from `a` to `b` pass `at` (mod 1)? */
const passed=(a:number,b:number,at:number)=>b>a&&Math.floor(b-at)>Math.floor(a-at);

/** Runs after the authored clip, on the unmirrored rig, before anything fits the soles. */
export function createPaddlePose(rig:Pick<ReturnType<typeof createHumanoidPopup>,'root'|'rests'>){
 const {root,rests}=rig,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const rest=(n:string)=>{const r=rests.get(n);if(!r)throw new Error(`Missing paddle bone ${n}`);return r;};
 const get=(n:string)=>rest(n).bone;
 const pelvis=get('pelvis'),spine=['spine_01','spine_02','spine_03','neck_01'].map(get),head=get('Head');
 const arms=(['l','r'] as const).map(s=>{
  const a=rest(`upperarm_${s}`),b=rest(`lowerarm_${s}`),c=rest(`hand_${s}`),m=rest(`middle_01_${s}`),normal=V(0,s==='l'?-1:1);
  return {s,clavicle:get(`clavicle_${s}`),a:a.bone,b:b.bone,c:c.bone,fingers:m.bone,
   frames:[limbFrame(b.p.clone().sub(a.p),normal).invert().multiply(a.q),limbFrame(c.p.clone().sub(b.p),normal).invert().multiply(b.q)],
   hand:limbFrame(m.p.clone().sub(c.p),V(0,1)).invert().multiply(c.q)};
 });
 const legs=(['l','r'] as const).map(s=>({thigh:get(`thigh_${s}`),calf:get(`calf_${s}`),foot:get(`foot_${s}`),ball:get(`ball_${s}`)}));
 const bones=[pelvis,...spine,head,...arms.flatMap(a=>[a.clavicle,a.a,a.b,a.c]),...legs.flatMap(l=>[l.thigh,l.calf,l.foot])];
 const saved=bones.map(b=>({b,p:V(),q:new T.Quaternion()}));
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const point=(b:T.Object3D)=>b.getWorldPosition(V()).applyMatrix4(inverse);
 const orientation=(b:T.Object3D)=>{b.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,b.matrixWorld);return new T.Quaternion().setFromRotationMatrix(rotation.extractRotation(relative)).normalize();};
 const orient=(b:T.Object3D,q:T.Quaternion)=>{b.quaternion.copy(orientation(b.parent!).invert().multiply(q));b.updateWorldMatrix(false,true);};
 /** Swing `b` (keeping its twist) so its own `from` line turns onto `to` (root frame). */
 const swing=(b:T.Object3D,from:T.Vector3,to:T.Vector3)=>orient(b,orientation(b).premultiply(new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize())));
 const aim=(b:T.Object3D,child:T.Object3D,target:T.Vector3)=>swing(b,point(child).sub(point(b)),target.clone().sub(point(b)));
 const turn=(b:T.Object3D,axis:T.Vector3,angle:number)=>orient(b,orientation(b).premultiply(new T.Quaternion().setFromAxisAngle(axis,angle)));
 /** The same line pitched to `angle` (rad) toward the head, keeping its sideways share. (He lies along the root's x,
  * head to the nose, whichever stance the mirror makes him afterwards.) */
 const pitched=(d:T.Vector3,angle:number)=>{const n=d.clone().normalize(),flat=Math.sqrt(Math.max(0,1-n.z*n.z));return V(Math.cos(angle)*flat,Math.sin(angle)*flat,n.z);};
 // The deck under a root-frame point (the rider's root sits on the board without turning), and the water by it.
 const deck=(x:number)=>boardDeck(Math.max(BOARD.tail,Math.min(BOARD.nose,x+root.position.x)),0)-root.position.y;
 const water=(x:number)=>deck(x)-DECK_FREEBOARD;
 let applied=false,lastCycle=NaN;
 /** The stroke's state, eased: stroking at all, its power (easy to flat out) and the kick. */
 const drive={activity:0,power:0,kick:0};
 const metrics={weight:0,activity:0,power:0,kick:0};
 /** This frame's splashes (cleared each update). */
 const splashes:PaddleSplashEvent[]=[];
 function restore(){if(applied){for(const s of saved){s.b.position.copy(s.p);s.b.quaternion.copy(s.q);}root.updateWorldMatrix(true,true);}applied=false;metrics.weight=0;}
 function clear(){restore();lastCycle=NaN;drive.activity=drive.power=drive.kick=0;}
 function follow(input:PaddleDrive){
  const S=PADDLE_STROKE,R=S.rates,dt=Math.max(0,input.dt);
  const rate=Number.isFinite(lastCycle)&&dt>0?Math.max(0,(input.cycle-lastCycle)/dt):0;
  if(dt>0||!Number.isFinite(lastCycle))lastCycle=input.cycle;
  if(!(dt>0))return;
  const ease=(tau:number)=>1-Math.exp(-dt/tau),hard=clamp01((rate-R[1])/(R[2]-R[1]));
  drive.activity+=(clamp01(rate/R[0])-drive.activity)*ease(S.settle[0]);
  drive.power+=(hard-drive.power)*ease(S.settle[1]);
  drive.kick+=(hard*clamp01(input.wave)-drive.kick)*ease(S.settle[2]);
 }
 return {restore,clear,metrics,drive,splashes,update(weight:number,input?:PaddleDrive){
  const before=lastCycle;splashes.length=0;
  restore();if(input)follow(input);
  if(!(weight>1e-6))return;metrics.weight=weight=Math.min(1,weight);
  for(const s of saved){s.p.copy(s.b.position);s.q.copy(s.b.quaternion);}applied=true;
  root.updateWorldMatrix(true,true);inverse.copy(root.matrixWorld).invert();
  const P=PADDLE_POSE,S=PADDLE_STROKE,cycle=input?input.cycle:0;
  const active=input?drive.activity:0,amp=T.MathUtils.lerp(S.easy,1,drive.power),kick=input?drive.kick:0;
  Object.assign(metrics,{activity:active,power:input?drive.power:0,kick});
  // The clip's stroke, kept where nothing drives one (back on his board after a wipeout, arms trailing).
  const armQ=arms.map(a=>orientation(a.a));
  if(P.hipsDown){const seat=point(pelvis).add(V(0,-P.hipsDown,0));pelvis.position.copy(pelvis.parent!.worldToLocal(root.localToWorld(seat)));pelvis.updateWorldMatrix(false,true);}
  // The back gently arched down onto the deck, the head up a little and looking ahead.
  const chain=[...spine,head];
  for(let i=0;i<spine.length;i++){const d=point(chain[i+1]).sub(point(chain[i]));swing(chain[i],d,pitched(d,i<P.spine.length?P.spine[i]:P.neck));}
  // Rolled onto the pulling arm (the left arm lies on -z: rolling about +x lifts that side), the head held level.
  if(active>1e-4){
   const axis=point(spine[3]).sub(point(spine[0])).normalize();
   const roll=-S.roll*amp*active*Math.sin(2*Math.PI*(cycle-.04));
   turn(spine[0],axis,roll*S.lowRoll);turn(spine[1],axis,roll*(1-S.lowRoll)*.6);turn(spine[2],axis,roll*(1-S.lowRoll)*.4);
   turn(spine[3],axis,-roll*S.headHold);
  }
  const face=V(0,0,1).applyQuaternion(orientation(head));swing(head,face,pitched(face,P.face));
  if(!input)arms.forEach((a,i)=>orient(a.a,armQ[i]));
  else for(const [i,arm] of arms.entries()){
   // The left arm leads; the right is half a stroke behind it.
   const u=cycle+(i===0?0:.5),rec=recovering(u);
   if(active>1e-4){const reach=S.reach*amp*active*Math.cos(2*Math.PI*u);aim(arm.clavicle,arm.a,point(arm.a).add(V(reach,0,0)));}
   const shoulder=point(arm.a),side=Math.sign(shoulder.z)||(i===0?-1:1);
   const [ax,ay,az]=strokePoint(u),stroke=V(shoulder.x+ax*amp,0,shoulder.z+side*az);stroke.y=water(stroke.x)+ay*(ay<0?amp:1);
   const still=V(shoulder.x+S.rest[0],0,shoulder.z+side*S.rest[2]);still.y=water(still.x)+S.rest[1];
   const wrist=still.lerp(stroke,active);
   const elbow=point(arm.b),hand=point(arm.c),lengths=[shoulder.distanceTo(elbow),elbow.distanceTo(hand)];
   // High elbow out and up through the pull; on the way forward the arm swings round long and wide, low over the
   // water, its elbow just soft (not folded up over his back).
   const pole=V(-.15-.15*rec,.35+.25*rec,side*(1-.2*rec)).normalize();
   const hinge=solveHinge(shoulder,wrist,pole,lengths[0],lengths[1]);
   orient(arm.a,limbFrame(hinge.joint.clone().sub(shoulder),hinge.normal).multiply(arm.frames[0]));
   orient(arm.b,limbFrame(hinge.end.clone().sub(hinge.joint),hinge.normal).multiply(arm.frames[1]));
   // The palm pushes back through the pull, then turns down to go in fingertips first.
   const fingers=hinge.end.clone().sub(hinge.joint).normalize(),back=V(1,.25,0).lerp(V(0,1,0),rec).normalize();
   orient(arm.c,limbFrame(fingers,back).multiply(arm.hand));
  }
  // Legs straight and together along the deck, the feet to the tail; flat out with the wave coming, kicking.
  for(const [li,leg] of legs.entries()){
   const hip=point(leg.thigh),side=Math.sign(hip.z)||1,thigh=hip.distanceTo(point(leg.calf)),shin=point(leg.calf).distanceTo(point(leg.foot));
   const reach=(from:T.Vector3,length:number,y:number,z:number)=>{const dy=y-from.y,dz=z-from.z;return V(from.x-Math.sqrt(Math.max(1e-6,length*length-dy*dy-dz*dz)),y,z);};
   aim(leg.thigh,leg.calf,reach(hip,thigh,deck(hip.x-thigh)+P.knee,side*(P.kneeGap+S.kickGap*kick)));
   const knee=point(leg.calf),flat=reach(knee,shin,deck(knee.x-shin)+P.ankle,side*(P.ankleGap+S.kickGap*kick)).sub(knee);
   // Each leg kicks twice a stroke cycle, the two legs alternating: the knee bends, lifting the foot, and snaps down.
   const lift=kick*S.kick*kickBend(cycle*S.kickRate+(li===0?.5:0)),pitch=Math.atan2(flat.y,-flat.x)+lift,across=flat.z/shin;
   const along=Math.sqrt(Math.max(0,1-across*across));
   aim(leg.calf,leg.foot,knee.clone().add(V(-Math.cos(pitch)*along,Math.sin(pitch)*along,across).multiplyScalar(shin)));
   // Pointed: tops of the feet down on the deck, along the shin as it kicks.
   const toe=T.MathUtils.lerp(Math.atan2(P.toe[1],-P.toe[0]),pitch-.35,clamp01(lift/.6));
   aim(leg.foot,leg.ball,point(leg.foot).add(V(-Math.cos(toe),Math.sin(toe),0)));
  }
  if(weight<1)for(const s of saved){s.b.quaternion.slerpQuaternions(s.q,s.b.quaternion.clone(),weight);s.b.position.lerpVectors(s.p,s.b.position.clone(),weight);}
  root.updateWorldMatrix(true,true);
  // What the stroke threw this frame: each foot slapping down on a kick, each hand going in and coming out.
  if(input&&input.dt>0&&Number.isFinite(before)&&weight>.5){
   const surface=(b:T.Object3D)=>{const p=point(b);p.y=water(p.x);return p;};
   // (A foot coming down over the tail splashes just off it, in the water, not under the board.)
   const offTail=BOARD.tail-root.position.x-.08;
   if(kick>S.splashKick)legs.forEach((leg,li)=>{const off=li===0?.5:0;if(passed(before*S.kickRate+off,cycle*S.kickRate+off,S.slap)){const at=surface(leg.ball);at.x=Math.min(at.x,offTail);at.y=water(at.x);splashes.push({kind:'kick',at,scale:kick});}});
   if(active>S.splashStroke)arms.forEach((arm,i)=>{const off=i===0?0:.5,scale=active*(.45+.55*drive.power);
    if(passed(before+off,cycle+off,0))splashes.push({kind:'in',at:surface(arm.fingers),scale});
    if(passed(before+off,cycle+off,.5))splashes.push({kind:'out',at:surface(arm.c),scale});});
  }
 }};
}
