import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {CLOSEOUT_CUE,closeoutCue,closeoutCueWeight,closeoutSeconds} from './closeout-cue';
import {SurfCameraRig,type SurfCameraInput} from './surf-camera';
import {GameCameraRig,type GameCameraInput} from './game-camera';
import {defaults,sampleTravellingWave} from './wave';
import {AUDIO_EVENTS} from './audio-allocations';

test('the closeout cue turns the camera a few seconds out, holds, eases most of the way back, and lets go once shut',()=>{
 const c=CLOSEOUT_CUE;
 assert.equal(closeoutCueWeight(Infinity),0,'no closeout, no cue');
 assert.equal(closeoutCueWeight(c.lead+.1),0,'not yet');
 assert.ok(closeoutCueWeight(c.lead-c.turn/2)>.3&&closeoutCueWeight(c.lead-c.turn/2)<.7,'turning');
 assert.equal(closeoutCueWeight(c.lead-c.turn-c.hold/2),1,'held on the wall');
 assert.ok(Math.abs(closeoutCueWeight(.2)-c.rest)<1e-9,'eased back, still keeping an eye on it');
 assert.ok(closeoutCueWeight(-c.fade/2)<c.rest&&closeoutCueWeight(-c.fade-.01)===0,'let go once the wave has shut down');
 // Never a jump: the weight changes smoothly through the whole cue.
 let last=0;for(let s=c.lead+.5;s>-c.fade-.5;s-=1/120){const w=closeoutCueWeight(s);assert.ok(Math.abs(w-last)<.02,`smooth at ${s.toFixed(2)} s`);last=w;}
 // Time to react: the camera has turned well before the warning text's 45 m (closeouts.test.ts asserts > 2.5 s).
 assert.ok(c.lead-c.turn>2.5);
});

test('only a wave with a closeout coming cues it',()=>{
 assert.equal(closeoutSeconds(10,defaults),Infinity,'the open-ocean wave has none');
 assert.equal(closeoutCue(10,defaults,0),undefined);
});

function surfInput(cue:number,h=-1):SurfCameraInput{
 const settings={...defaults,height:4.2},time=26,x=12;
 return {rider:new Vector3(...sampleTravellingWave(x,.19,time,settings)),crest:new Vector3(...sampleTravellingWave(x+3,5/7,time,settings)),
  ahead:new Vector3(...sampleTravellingWave(x+8,.24,time,settings)),lip:new Vector3(...sampleTravellingWave(x+3,3/7,time,settings)),
  closeout:new Vector3(...sampleTravellingWave(x+40,CLOSEOUT_CUE.u,time,settings)),closeoutCue:cue,
  height:4.2,speed:8,course:0,line:.19,airHeight:0,handedness:h,aspect:16/9,fov:48,style:'action'};
}
const yaw=(position:Vector3,target:Vector3,h:number)=>Math.atan2((position.x-target.x)*h,position.z-target.z);
const framed=(position:Vector3,target:Vector3,fov:number,aspect:number,p:Vector3,h:number)=>{
 const c=new PerspectiveCamera(fov,aspect,.1,3000);c.position.copy(position);c.lookAt(target);c.updateMatrixWorld();
 const q=new Vector3(p.x*h,p.y,p.z).project(c);return Math.abs(q.x)<.95&&Math.abs(q.y)<.95&&q.z<1;
};

test('the automatic camera swings round behind the rider toward the closeout, keeping the rider in frame',()=>{
 for(const h of [-1,1]){
  const plain=new SurfCameraRig(),cued=new SurfCameraRig(),a=surfInput(0,h),b=surfInput(1,h);
  plain.update(a,0,true);cued.update(b,0,true);
  assert.ok(yaw(cued.position,cued.target,h)<yaw(plain.position,plain.target,h)-.3,`turned round behind (${h})`);
  assert.ok(cued.target.x*h>plain.target.x*h+2,'aimed down the line toward the wall');
  assert.ok(framed(cued.position,cued.target,b.fov,b.aspect,b.rider,h),'the rider still in frame');
  // In the tube or in the air the barrel and air framing keep the lens.
  const tube=new SurfCameraRig(),t={...surfInput(1,h),tube:1},t0={...surfInput(0,h),tube:1},tube0=new SurfCameraRig();
  tube.update(t,0,true);tube0.update(t0,0,true);assert.ok(tube.position.distanceTo(tube0.position)<1e-6,'not in the tube');
 }
});

test('a closeout standing up behind a rider who ran on past it: the automatic camera looks back over their shoulder',()=>{
 for(const h of [-1,1]){
  const settings={...defaults,height:4.2},behind={...surfInput(1,h),closeout:new Vector3(...sampleTravellingWave(-10,CLOSEOUT_CUE.u,26,settings))};
  const plain=new SurfCameraRig(),cued=new SurfCameraRig();plain.update(surfInput(0,h),0,true);cued.update(behind,0,true);
  assert.ok(yaw(cued.position,cued.target,h)>yaw(plain.position,plain.target,h)+.3,`swung round ahead, looking back (${h})`);
  assert.ok(framed(cued.position,cued.target,behind.fov,behind.aspect,behind.rider,h),'the rider still in frame');
  // The follow cameras leave it be (they would have to turn right round).
  const make=(i:SurfCameraInput):GameCameraInput=>({...i,shore:new Vector3(0,5,200),shoulder:new Vector3(30,.1,20),time:20});
  const a=new GameCameraRig(),b=new GameCameraRig();a.update('follow-close',make(surfInput(0,h)),0);b.update('follow-close',make(behind),0);
  assert.ok(a.position.distanceTo(b.position)<1e-6);
 }
});

test('the follow cameras swing round behind the rider toward the closeout too',()=>{
 for(const preset of ['follow-close','follow-medium','kelly-follow'] as const)for(const h of [-1,1]){
  const make=(cue:number):GameCameraInput=>({...surfInput(cue,h),shore:new Vector3(0,5,200),shoulder:new Vector3(30,.1,20),time:20});
  const plain=new GameCameraRig(),cued=new GameCameraRig(),b=make(1);
  plain.update(preset,make(0),0);cued.update(preset,b,0);
  assert.ok(yaw(cued.position,cued.target,h)<yaw(plain.position,plain.target,h)-.3,`${preset} turned round (${h})`);
  assert.ok(framed(cued.position,cued.target,cued.fov,b.aspect,b.rider,h),`${preset}: the rider still in frame`);
 }
});

test('the closeout warning is a sound you can assign',()=>{
 const e=AUDIO_EVENTS.find(a=>a.id==='sfx:closeout-incoming');
 assert.ok(e&&e.category==='Ride & effects'&&/Silent until/.test(e.note??''));
});
