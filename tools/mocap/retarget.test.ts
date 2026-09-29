// Round-trip check: authored driver poses → 22 SMPL-style joints → retarget →
// the same limb directions and pelvis height must come back.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {loadDriver} from './driver';
import {createRetargeter,samplePose,toFeetFrame,captureLegLength} from './retarget';
const MAP=['pelvis','thigh_l','thigh_r','spine_01','calf_l','calf_r','spine_02','foot_l','foot_r','spine_03','ball_l','ball_r','neck_01','clavicle_l','clavicle_r','Head','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r'];
const CHAINS=[['thigh_l','calf_l'],['calf_l','foot_l'],['thigh_r','calf_r'],['calf_r','foot_r'],['spine_01','spine_02'],['spine_02','spine_03'],['spine_03','neck_01'],['upperarm_l','lowerarm_l'],['lowerarm_l','hand_l'],['upperarm_r','lowerarm_r'],['lowerarm_r','hand_r'],['foot_l','ball_l'],['foot_r','ball_r']];
test('retarget reproduces authored poses (limb directions within 3°, pelvis within 3 cm)',async()=>{
 const {model,clips}=await loadDriver();
 const P=(n:string)=>model.getObjectByName(n)!.getWorldPosition(new T.Vector3());
 const reference=samplePose(model,clips.find(c=>c.name==='Trim')!,0);
 const r=createRetargeter(model,reference);
 for(const [clipName,time] of [['Trim',.8],['BottomTurn',1.2],['TopCarve',.9],['Pump',.5]] as const){
  const source=samplePose(model,clips.find(c=>c.name===clipName)!,time);
  r.applyPose(source);
  const joints=MAP.map(P),dirs=CHAINS.map(([a,b])=>P(b).sub(P(a)).normalize()),pelvisY=P('pelvis').y-(P('foot_l').y+P('foot_r').y)/2;
  const [frame]=toFeetFrame([joints],0);
  const solved=r.solve(frame,captureLegLength(frame));
  r.applyPose(solved);
  // Compare in the feet frame: the solved pose is feet-relative by construction.
  const [back]=toFeetFrame([MAP.map(P)],0);
  const [ref]=toFeetFrame([joints],0);
  const idx=(n:string)=>MAP.indexOf(n);
  CHAINS.forEach(([a,b])=>{
   const got=back[idx(b)].clone().sub(back[idx(a)]).normalize(),want=ref[idx(b)].clone().sub(ref[idx(a)]).normalize();
   const deg=got.angleTo(want)*180/Math.PI;assert.ok(deg<3,`${clipName} ${a}->${b} off by ${deg.toFixed(1)}°`);
  });
  const gotY=P('pelvis').y-(P('foot_l').y+P('foot_r').y)/2;
  assert.ok(Math.abs(gotY-pelvisY)<.03,`${clipName} pelvis height ${gotY.toFixed(3)} vs ${pelvisY.toFixed(3)}`);
  void dirs;
 }
});
test('levelFeet removes board pitch: ankles level, body tilted with the board',()=>{
 // A rider on a board pitched 50° nose-up: the ankle line climbs, the body stays perpendicular to it.
 const pitch=T.MathUtils.degToRad(50),rot=new T.Matrix4().makeRotationZ(pitch);
 const joints=Array.from({length:22},()=>new T.Vector3(0,1,0));
 joints[7]=new T.Vector3(.3,0,0);joints[8]=new T.Vector3(-.3,0,0);joints[0]=new T.Vector3(0,.9,0);
 const tilted=joints.map(p=>p.clone().applyMatrix4(rot));
 const [gravity]=toFeetFrame([tilted],0),[level]=toFeetFrame([tilted],0,true);
 assert.ok(Math.abs(gravity[7].y-gravity[8].y)>.4,'gravity frame keeps the pitch');
 assert.ok(Math.abs(level[7].y-level[8].y)<1e-6,'level frame puts both ankles at the same height');
 assert.ok(level[0].distanceTo(new T.Vector3(0,.9,0))<1e-6,'pelvis is back above the feet');
});
