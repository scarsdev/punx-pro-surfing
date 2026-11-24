// The hang ten's arms (the user, 6 Nov 2026: "did a hang ten and the arms are going wild"): its shipped clip on the
// driver rig, against the chest, all the way up the board, hung on the nose and back.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {loadDriver} from '../tools/mocap/driver';
import {FACE_TRICK_HANDOFF,faceTrickHandoff} from './surf-face-trick';

test('the hang ten carries its arms loose and low: hands under the chest, elbows soft, palms in, never flung', async()=>{
 const {model}=await loadDriver();model.updateMatrixWorld(true);
 const bones=['spine_03','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r'];
 const bind=new Map(bones.map(n=>[n,model.getObjectByName(n)!.getWorldQuaternion(new T.Quaternion())]));
 const pack=JSON.parse(readFileSync(new URL('../public/assets/surfer-tricks/clips.json',import.meta.url),'utf8'));
 const clip=T.AnimationClip.parse(pack.clips.find((c:{name:string})=>c.name==='FaceTrick_hang-ten'));
 clip.tracks=clip.tracks.filter(t=>!t.name.startsWith('root.')); // (the game takes the root as the board's tilt)
 const mixer=new T.AnimationMixer(model);mixer.clipAction(clip).play();
 const bone=(n:string)=>model.getObjectByName(n)!,turn=(n:string)=>bone(n).getWorldQuaternion(new T.Quaternion()),at=(n:string)=>bone(n).getWorldPosition(new T.Vector3());
 let last:T.Quaternion[]|undefined,fastest=0;
 for(let i=0;i<=Math.round(clip.duration*60);i++){
  mixer.setTime(i/60);model.updateMatrixWorld(true);
  const chest=turn('spine_03').multiply(bind.get('spine_03')!.clone().invert()).invert();
  const arms=['upperarm_l','lowerarm_l','upperarm_r','lowerarm_r'].map(n=>chest.clone().multiply(turn(n)));
  if(last)arms.forEach((q,k)=>fastest=Math.max(fastest,q.angleTo(last![k])*180/Math.PI*60));last=arms;
  for(const side of ['l','r']){
   const shoulder=at('upperarm_'+side),elbow=at('lowerarm_'+side),wrist=at('hand_'+side),t=(i/60).toFixed(2);
   // (Keyed at shoulder height out along the board they rode up by his ears, the palms turned up.)
   assert.ok(shoulder.y-wrist.y>.25,`${side} hand hangs well under the shoulder at ${t} s (${(shoulder.y-wrist.y).toFixed(2)} m)`);
   const bend=180-shoulder.sub(elbow).angleTo(wrist.sub(elbow))*180/Math.PI;
   assert.ok(bend>15&&bend<60,`${side} elbow soft, neither locked nor folded, at ${t} s (${bend.toFixed(0)} deg)`);
   const palm=new T.Vector3(0,-1,0).applyQuaternion(turn('hand_'+side).multiply(bind.get('hand_'+side)!.clone().invert())).applyQuaternion(chest);
   assert.ok(palm.y<0,`${side} palm faces in and down, not up, at ${t} s`);
  }
 }
 // (Swapped between poses across a single step, they swung at up to 680 deg/s against the chest.)
 assert.ok(fastest<250,`arms never fling: fastest arm bone ${fastest.toFixed(0)} deg/s against the chest`);
});

test('the hang ten is handed into and out of, eased from the pose on screen; the other face tricks are not', ()=>{
 assert.ok((FACE_TRICK_HANDOFF['hang-ten']??0)>=.3);
 assert.equal(faceTrickHandoff('FaceTrick_hang-ten'),FACE_TRICK_HANDOFF['hang-ten']);
 for(const clip of ['FaceTrick_sitter','FaceTrick_cheaters-five','FaceTrick_gouge_bs','Trim','BacksideReo'])assert.equal(faceTrickHandoff(clip),undefined,clip);
});
