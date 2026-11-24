import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createHumanoidPopup} from './humanoid-popup';
import {createV4Animation} from './surf-v4-animation';
import {placeV4Stance} from './surf-v4-stance';
import {BOARD,RIDER_STANCE,boardDeck} from './surf-board';
import {createPaddleEntry,type PaddleEntry} from './surf-takeoff';
import {createPaddlePose,paddlePoseWeight} from './surf-paddle-pose';
import {POPUP_KEYS,POPUP_TIMING,createPopupPose,popupPoseWeight} from './surf-popup-pose';
import {FRONT_FOOT} from './surf-v4-contact';

async function fixture(){
 if(typeof ProgressEvent==='undefined')Object.assign(globalThis,{ProgressEvent:class{}});
 const base=new URL('../public/assets/surfer-prototype/',import.meta.url);
 const json=JSON.parse(readFileSync(new URL('Superhero_Male_FullBody.gltf',base),'utf8'));
 json.buffers.forEach((b:{uri:string})=>b.uri='data:application/octet-stream;base64,'+readFileSync(new URL(b.uri,base)).toString('base64'));
 delete json.images;delete json.textures;json.materials=json.materials.map(()=>({}));
 const model=(await new GLTFLoader().parseAsync(JSON.stringify(json),'')).scene;
 const bytes=readFileSync(new URL('../public/assets/surfer-v4/surfer-study.glb',import.meta.url)),size=bytes.readUInt32LE(12),pack=JSON.parse(bytes.subarray(20,20+size).toString());
 pack.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+size).toString('base64');delete pack.images;delete pack.textures;pack.materials=pack.materials.map(()=>({}));
 const clips=(await new GLTFLoader().parseAsync(JSON.stringify(pack),'')).animations;
 const rig=createHumanoidPopup(model),paddle=createPaddlePose(rig),popup=createPopupPose(rig),animation=createV4Animation(model,clips);
 const board=new T.Group();board.add(rig.root);
 /** The rider as the game poses him `time` into the pop-up (surfer-lab: the clip, the paddle pose handing over, the pop-up). */
 const sample=(time:number,entry:Pick<PaddleEntry,'phase'|'popupTime'|'early'|'wipedOut'>={...createPaddleEntry(),phase:'popup',popupTime:time})=>{
  popup.restore();paddle.restore();
  const clip=2.4+Math.min(.85,time);animation.sample('PaddleToStand',clip,1);placeV4Stance(rig.root,model,'PaddleToStand',clip);
  paddle.update(paddlePoseWeight(entry));popup.update(entry);board.updateMatrixWorld(true);
 };
 const at=(name:string)=>board.worldToLocal(model.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
 const over=(name:string)=>{const v=at(name);return v.y-boardDeck(Math.min(BOARD.nose,Math.max(BOARD.tail,v.x)),v.z);};
 return {model,rig,popup,paddle,sample,at,over};
}
const TIMES=Array.from({length:29},(_,i)=>i*.05);

test('the pop-up pose comes in off the last stroke and hands back to the stance at the bottom of the drop',()=>{
 const entry={...createPaddleEntry(),phase:'popup' as const};
 assert.equal(popupPoseWeight({...entry,popupTime:0}),0);
 assert.equal(popupPoseWeight({...entry,popupTime:POPUP_TIMING.in}),1);
 assert.equal(popupPoseWeight({...entry,popupTime:POPUP_TIMING.out[0]}),1,'held low down the face');
 assert.equal(popupPoseWeight({...entry,popupTime:POPUP_TIMING.out[1]}),0);
 assert.equal(popupPoseWeight({...entry,popupTime:POPUP_TIMING.early[1],early:true}),0,'up early: gone for the pumping');
 for(const phase of ['paddling','riding','missed'] as const)assert.equal(popupPoseWeight({...entry,phase,popupTime:.5}),0,phase);
 assert.equal(popupPoseWeight(undefined),0);
 let last=0;for(let t=0;t<=POPUP_TIMING.in;t+=1/120){const w=popupPoseWeight({...entry,popupTime:t});assert.ok(w>=last&&w-last<.12,'eases in');last=w;}
});

test('palms flat on the deck by his chest from the plant until he lets go',async()=>{
 const f=await fixture();
 for(const t of TIMES.filter(t=>t>=POPUP_KEYS[0].t&&t<=POPUP_TIMING.letGo)){
  f.sample(t);
  for(const s of ['l','r']){
   const hand=f.at(`hand_${s}`);
   // (The jump of the feet through may lift a palm a few centimetres.)
   assert.ok(f.over(`hand_${s}`)>-.01&&f.over(`hand_${s}`)<.11,`hand_${s} off the deck at ${t}: ${f.over(`hand_${s}`).toFixed(3)}`);
   assert.ok(hand.x>.08&&hand.x<.26,`hand_${s} not by his chest at ${t}: ${hand.x.toFixed(2)}`);
  }
 }
});

test('no piked push-up: the hips stay down through the press, then spring up to his shoulders',async()=>{
 const f=await fixture();
 for(const t of TIMES.filter(t=>t>=POPUP_KEYS[0].t&&t<=.26)){f.sample(t);assert.ok(f.over('pelvis')<.2,`hips up in the press at ${t}`);}
 f.sample(.36);assert.ok(f.over('pelvis')>.35,'hips never come up for the feet');
 // Shoulders over the hands, not leaving them: no more than an arm's length up.
 for(const t of TIMES.filter(t=>t>=.26&&t<=POPUP_TIMING.letGo)){f.sample(t);for(const s of ['l','r'])assert.ok(f.at(`upperarm_${s}`).distanceTo(f.at(`hand_${s}`))<.52,`shoulder_${s} off over the deck at ${t}`);}
});

test('both feet land together on the stance, and he stays folded low through the drop',async()=>{
 // (The front foot on the riding stance's spot, FRONT_FOOT.forward nose-ward of the old one: user, Nov 9.)
 // (Till the clip's stance takes over, POPUP_TIMING.out: by .8 s, mid-face, since the user's Nov 14 2026 "its a very
 // fast process irl"; it held him folded low to 1.45 s.)
 const f=await fixture(),spots=[RIDER_STANCE.frontX-.02+FRONT_FOOT.forward,RIDER_STANCE.rearX+.03];
 f.sample(.38);for(const s of ['l','r'])assert.ok(f.over(`foot_${s}`)>.15,`foot_${s} still on the deck as they come through`);
 for(const t of TIMES.filter(t=>t>=.46&&t<=POPUP_TIMING.out[0]+1e-9)){
  f.sample(t);
  ['l','r'].forEach((s,i)=>{
   assert.ok(Math.abs(f.over(`foot_${s}`)-.085)<.03,`foot_${s} off the deck at ${t}: ${f.over(`foot_${s}`).toFixed(3)}`);
   assert.ok(Math.abs(f.at(`foot_${s}`).x-spots[i])<.04,`foot_${s} off its spot at ${t}`);
  });
  // Low: never stood up tall (the clip's stance has the hips some .7 m up).
  assert.ok(f.over('pelvis')>.25&&f.over('pelvis')<.55,`hips at ${f.over('pelvis').toFixed(2)} at ${t}`);
 }
});

test('the knees never go through the deck and the head stays up, looking down the line',async()=>{
 const f=await fixture();
 for(const t of TIMES){
  f.sample(t);
  for(const s of ['l','r'])assert.ok(f.over(`calf_${s}`)>.06,`knee_${s} in the deck at ${t}: ${f.over(`calf_${s}`).toFixed(3)}`);
  if(t>=.46&&t<=.7){const face=new T.Vector3(0,0,1).transformDirection(f.model.getObjectByName('Head')!.matrixWorld);assert.ok(face.x>.5,`looking at the deck at ${t}: ${face.toArray().map(v=>v.toFixed(2))}`);}
 }
});

test('off the rails the front knee bends in toward the back knee, knock-kneed, and the back leg is as it was',async()=>{
 // (User, Nov 9 2026: "knock the front knee backward more so its not so poo-man stnace", "the front knee needs to bend
 // so the surfer is more knock-kneed", "back legs is fine dont mess with it or the back knee or back foot".)
 const f=await fixture(),front=(POPUP_KEYS as unknown as {name:string;knees:unknown[]}[]).filter(k=>['release','drop'].includes(k.name));
 const legs=(t:number)=>{f.sample(t);return {ankle:f.at('foot_l'),knee:f.at('calf_l'),rear:['thigh_r','calf_r','foot_r'].map(n=>f.at(n)),kneeOver:f.over('calf_l')};};
 // (Off the rails, POPUP_TIMING.released, as his hips come up off it toward the drop's crouch and the clip's stance
 // takes over: 1-1.4 s of the 1.95 s pop-up, .68-.76 s since the user's Nov 14 2026 "its a very fast process irl".
 // At the release key itself, hips lowest, they're .52 m apart, as they were at .92 s.)
 for(const t of [POPUP_TIMING.released+.08,POPUP_TIMING.released+.12,POPUP_TIMING.released+.16]){
  const now=legs(t);
  // Was some 11 cm out ahead of the front foot with the knees .67 m apart, a squat.
  assert.ok(now.knee.x-now.ankle.x<-.05,`front knee not behind the front foot at ${t}: ${(now.knee.x-now.ankle.x).toFixed(3)}`);
  assert.ok(now.knee.distanceTo(now.rear[1])<.5,`knees ${now.knee.distanceTo(now.rear[1]).toFixed(2)} m apart at ${t}`);
  assert.ok(now.kneeOver>.2,`front knee down at the deck at ${t}: ${now.kneeOver.toFixed(3)}`);
  // The back leg doesn't see the front knee's bend: the same with the old one.
  const was=front.map(k=>k.knees[0]);front.forEach(k=>k.knees[0]=[.7,.2,.7]);
  try{const old=legs(t);old.rear.forEach((p,i)=>assert.ok(p.distanceTo(now.rear[i])<1e-9,`back leg moved at ${t}`));}finally{front.forEach((k,i)=>k.knees[0]=was[i]);}
 }
});

test('the front foot lands square across the board, 90° to the stringer, as he rides',async()=>{
 // (User, Nov 9 2026: "the front foot should be perpendicular to the rail at 90 degrees to the direction of travel"; it
 // was turned 26° to the nose.)
 const f=await fixture();
 for(const t of TIMES.filter(t=>t>=.46&&t<=POPUP_TIMING.out[0]+1e-9)){
  f.sample(t);const toe=f.at('ball_l').sub(f.at('foot_l'));
  const yaw=Math.atan2(toe.x,Math.abs(toe.z))*180/Math.PI;
  assert.ok(Math.abs(yaw)<4,`front foot turned ${yaw.toFixed(1)}° to the nose at ${t}`);
 }
});

test('the pop-up pose turns joints only, and leaves nothing behind',async()=>{
 const f=await fixture();
 const names=['spine_01','spine_02','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'];
 const lengths=()=>names.map(n=>f.at(n).distanceTo(f.at(f.model.getObjectByName(n)!.parent!.name)));
 f.sample(0);const rest=lengths();
 for(const t of [.3,.5,.9])f.sample(t),lengths().forEach((l,i)=>assert.ok(Math.abs(l-rest[i])<1e-4,`${names[i]} stretched at ${t}`));
 f.sample(.5);f.popup.restore();f.paddle.restore();const after=names.map(f.at);
 f.sample(.5,{...createPaddleEntry(),phase:'missed',popupTime:.5,wipedOut:true});names.forEach((n,i)=>assert.ok(f.at(n).distanceTo(after[i])<1e-6,`${n} moved with no pop-up`));
 assert.equal(f.popup.metrics.weight,0);
});
