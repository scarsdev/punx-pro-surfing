import * as T from 'three';

/** Back on his board after a hold-down, and not happy about it (the user, Nov 4 2026: as he came up he lay there "a
 * frozen mannequin with no movement at all", where "he should be shaking his head embarrassed"; then, of him hovering
 * over the deck in the wipeout clip's last pose, "his weight should be gravity fed down upon the board"). First his
 * weight comes down: he drops onto the deck, lying along it as he does to paddle (surf-paddle-pose.ts, his arms left
 * trailing in the water), gathering speed as he falls, and the board sinks under him. Then his chin drops and he shakes
 * his head side to side, slowing as he gives up on it, his back heaving with hard breaths after the hold-down all the
 * while. Its own clock, from the moment he's back on (the wipeout's has stopped by then). The lens that came up with him
 * holds on it (holddown-camera.ts); his voice (sfx:wipeout-upset) comes in with the shake. */
export const WIPEOUT_UPSET={
 /** How long his weight takes to come down onto the deck (s, falling: slow, then faster), and the board's bob as it takes
  * him (its overshoot, share of its sinking, and how fast it settles, /s). */
 settle:.32,bob:.35,bobRate:13,bobDamp:6,
 /** Seconds before the shake starts (down on the deck, a breath), the chin's drop (rad), how long it takes to go down
  * (s), and the share of it he lifts again once he's done shaking. */
 delay:.45,droop:.3,droopIn:.3,lift:.4,
 /** The shake: side to side (rad either way at its widest), swings a second (each way and back), how long it lasts as
  * it lasts (s: wide for the first `hold` of that, dying away over the rest), and its start eased in (s). */
 shake:.5,rate:2.2,shakeFor:1.4,hold:.5,shakeIn:.12,
 /** Of each turn, the share in the neck (the rest in the head). */
 neckShare:.45,
 /** Hard breathing: the upper back's rise (rad) and breaths a second, easing off over `calm` s. */
 breath:.07,breaths:.55,calm:4,
} as const;

const ease=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** How far down onto the deck his weight has come `t` s after he's back on (0-1: as a fall, slow then faster). */
export function wipeoutSettle(t:number){const k=Math.max(0,Math.min(1,t/WIPEOUT_UPSET.settle));return k*k;}
/** How far the board has sunk under him (share of its draft with him lying on it): following him down, overshooting
 * a little as he lands, and settling. */
export function wipeoutBoardSink(t:number){
 const U=WIPEOUT_UPSET,after=t-U.settle;
 return after<0?wipeoutSettle(t):1+U.bob*Math.exp(-after*U.bobDamp)*Math.sin(after*U.bobRate);
}
/** His head and back `t` s after he's back on (rad): the head's turn side to side, the chin's drop, the back's rise with
 * each breath. */
export function wipeoutUpset(t:number){
 const U=WIPEOUT_UPSET,s=Math.max(0,t-U.delay);
 if(t<0)return {shake:0,droop:0,breath:0};
 const shake=U.shake*ease(0,U.shakeIn,s)*(1-ease(U.shakeFor*U.hold,U.shakeFor,s))*Math.sin(2*Math.PI*U.rate*s);
 const droop=U.droop*ease(0,U.droopIn,s)*(1-U.lift*ease(U.shakeFor,U.shakeFor+.6,s));
 const breath=U.breath*(.5-.5*Math.cos(2*Math.PI*U.breaths*t))*(1-.5*ease(0,U.calm,t));
 return {shake,droop,breath};
}

/** Runs after the wipeout clip, the lying pose and the flail (surf-wipeout-physics.ts), on the rig as it stands,
 * mirrored or not. The clip is held on its last frame by then, and three's mixer writes a bone only when its value
 * changes: so a bone left as this put it last frame gets the pose it had before back (or every turn would pile onto the
 * last), and one something else has written since (the lying pose) is taken as it now is; given back when it's over. */
export function createWipeoutUpset(model:T.Object3D){
 const neck=model.getObjectByName('neck_01'),head=model.getObjectByName('Head'),chest=model.getObjectByName('spine_03');
 const left=model.getObjectByName('upperarm_l'),right=model.getObjectByName('upperarm_r');
 const V=()=>new T.Vector3(),along=V(),side=V(),face=V(),a=V(),b=V(),axis=V(),inverse=new T.Matrix4(),q=new T.Quaternion();
 const base=new Map<T.Object3D,T.Quaternion>(),last=new Map<T.Object3D,T.Quaternion>();
 /** Turns a bone `angle` about a world axis: in its parent's frame, the sense kept through a mirrored parent. */
 const turn=(bone:T.Object3D,worldAxis:T.Vector3,angle:number)=>{
  if(!angle||!bone.parent)return;inverse.copy(bone.parent.matrixWorld).invert();
  axis.copy(worldAxis).transformDirection(inverse);
  bone.quaternion.premultiply(q.setFromAxisAngle(axis,bone.parent.matrixWorld.determinant()<0?-angle:angle));
 };
 /** The sign that turns `end` (a direction) toward the ground about `about`. */
 const downward=(about:T.Vector3,end:T.Vector3)=>a.crossVectors(about,end).y>0?-1:1;
 return {
  /** Poses him `t` s after he's back on his board (nothing before). */
  apply(t:number){
   if(!neck||!head||!chest||!left||!right||t<0)return;
   for(const bone of [chest,neck,head]){const was=last.get(bone),pose=base.get(bone);
    if(was&&pose&&bone.quaternion.equals(was))bone.quaternion.copy(pose);else base.set(bone,bone.quaternion.clone());}
   const {shake,droop,breath}=wipeoutUpset(t);
   // (His neck's line, his shoulders' line and where his face looks, in the clip's pose this frame.)
   head.updateWorldMatrix(true,false);left.updateWorldMatrix(true,false);right.updateWorldMatrix(true,false);
   along.subVectors(head.getWorldPosition(a),neck.getWorldPosition(b)).normalize();
   side.subVectors(left.getWorldPosition(a),right.getWorldPosition(b)).normalize();
   face.set(0,0,1).transformDirection(head.matrixWorld);
   // The back rising with each breath (the head end up), then the chin down and the head turning side to side.
   turn(chest,side,-downward(side,along)*breath);chest.updateWorldMatrix(false,false);
   const nod=downward(side,face)*droop,N=WIPEOUT_UPSET.neckShare;
   turn(neck,side,nod*N);turn(neck,along,shake*N);
   neck.updateWorldMatrix(false,false);head.updateWorldMatrix(false,false);
   turn(head,side,nod*(1-N));turn(head,along,shake*(1-N));
   for(const bone of [chest,neck,head])last.set(bone,bone.quaternion.clone());
  },
  /** Over (the wipeout's done with): the clip's own pose back. */
  release(){for(const [bone,pose] of base)if(last.get(bone)?.equals(bone.quaternion))bone.quaternion.copy(pose);base.clear();last.clear();},
 };
}
