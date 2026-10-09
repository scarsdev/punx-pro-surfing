import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {PovCameraRig,POV_CAMERA,POV_EYE_FORWARD,POV_EYE_UP,POV_ROLL_MAX,POV_WIDE_CAMERA,isPovCamera,povEyeLine,povLens,povPitch,type PovInput} from './pov-camera';
import {GAME_CAMERA_OPTIONS,isPlayerCameraView} from './game-camera';

const STEP=1/60;
function frame(over:Partial<PovInput>={}):PovInput{
 return {head:new Vector3(0,1.5,0),anchor:new Vector3(0,0,0),board:new Vector3(1,0,0),deck:new Vector3(0,1,0),speed:10,airborne:false,wipeout:false,tube:0,aspect:16/9,reducedMotion:false,...over};
}
/** Ride for `seconds` at velocity v (m/s), the head 1.5 m over the board. */
function ride(rig:PovCameraRig,v:Vector3,seconds:number,over:(t:number)=>Partial<PovInput>={}as never){
 const at=new Vector3();
 for(let t=0;t<seconds;t+=STEP){
  at.addScaledVector(v,STEP);
  const extra=typeof over==='function'?over(t):{};
  rig.update(frame({anchor:at.clone(),head:at.clone().add(new Vector3(0,1.5,0)),...extra}),STEP);
 }
 return at;
}
const yawOf=(rig:PovCameraRig)=>Math.atan2(rig.target.z-rig.position.z,rig.target.x-rig.position.x);

test('the camera is the eyes: at the head, looking along the ride, below the horizon',()=>{
 const rig=new PovCameraRig(),end=ride(rig,new Vector3(10,0,0),1.5);
 const head=end.clone().add(new Vector3(0,1.5,0));
 assert.ok(rig.position.distanceTo(head)<POV_EYE_FORWARD+POV_EYE_UP+.05,'eye stays at the head');
 assert.ok(Math.abs(yawOf(rig))<.05,'gaze along the line of travel');
 assert.ok(rig.target.y<rig.position.y,'eyes on the water ahead, so the board shows in the lower field');
});

test('popping up, the eyes follow the board nose even when the wave draws the board back out to sea',()=>{
 const rig=new PovCameraRig();
 // Travel points seaward (-x) while the nose points to shore (+x).
 ride(rig,new Vector3(-4,0,0),1,()=>({takeoff:true,board:new Vector3(1,0,0)}));
 assert.ok(Math.abs(yawOf(rig))<.1,`looking down the board, not backwards (yaw ${yawOf(rig)})`);
});

test('in the tube the gaze turns toward the exit and lifts to the lip',()=>{
 const open=new PovCameraRig(),tubed=new PovCameraRig(),v=new Vector3(8,0,6),exit=new Vector3(1,0,0);
 ride(open,v,1.5);ride(tubed,v,1.5,()=>({tube:1,exit}));
 assert.ok(Math.abs(yawOf(tubed))<Math.abs(yawOf(open)),'closer to the exit than the line of travel');
 assert.ok(povPitch(0,1,false)>povPitch(0,0,false),'eyes lift toward the lip and exit in the tube');
 assert.ok(povEyeLine(1)<povEyeLine(0)&&povEyeLine(1)>0,'less of the lower field in the tube, never none');
});

test('carving tilts the head a little, never past the limit, and not at all for reduced motion',()=>{
 const lean=new Vector3(0,Math.cos(1.2),Math.sin(1.2)); // deck rolled hard across the gaze
 const rig=new PovCameraRig(),calm=new PovCameraRig();
 ride(rig,new Vector3(10,0,0),1,()=>({deck:lean}));ride(calm,new Vector3(10,0,0),1,()=>({deck:lean,reducedMotion:true}));
 assert.ok(Math.abs(rig.roll)>.05&&Math.abs(rig.roll)<=POV_ROLL_MAX+1e-9);
 assert.equal(calm.roll,0);
 assert.ok(Math.abs(rig.up.length()-1)<1e-6&&rig.up.y>.9);
});

test('spinning in the air does not whip the view around: the eyes hold the flight path',()=>{
 const rig=new PovCameraRig();ride(rig,new Vector3(10,0,0),1);
 let worst=0;
 ride(rig,new Vector3(10,0,0),1,t=>{const a=t*Math.PI*2*1.5;worst=Math.max(worst,Math.abs(yawOf(rig)));return {airborne:true,board:new Vector3(Math.cos(a),0,Math.sin(a))};});
 assert.ok(worst<.15,`yaw stayed on the flight path (worst ${worst})`);
});

test('portrait screens widen the lens to keep peripheral vision; the lens stays in a sane range',()=>{
 const rig=new PovCameraRig(),landscape=new PovCameraRig();rig.update(frame({aspect:.5}),0,true);landscape.update(frame(),0,true);
 const across=2*Math.atan(Math.tan(rig.fov*Math.PI/360)*.5)*180/Math.PI;
 assert.ok(rig.fov>landscape.fov&&across>=70,`horizontal view ${across}`);
 const wide=new PovCameraRig();wide.update(frame({speed:30,tube:1}),0,true);
 assert.ok(wide.fov<=110&&wide.fov>=40);
});

test('the wide surfer\'s-eyes view: a player view whose lens is wider riding and opens right up in the tube',()=>{
 assert.ok(isPlayerCameraView(POV_WIDE_CAMERA)&&isPovCamera(POV_WIDE_CAMERA)&&isPovCamera(POV_CAMERA));
 assert.ok(GAME_CAMERA_OPTIONS.some(o=>o.value===POV_WIDE_CAMERA),'listed in the pause menu\'s game views');
 const settle=(view:string,tube:number)=>{const rig=new PovCameraRig();for(let i=0;i<180;i++)rig.update(frame({tube,lens:povLens(view)}),STEP);return rig.fov;};
 const riding=[settle(POV_CAMERA,0),settle(POV_WIDE_CAMERA,0)],tubed=[settle(POV_CAMERA,1),settle(POV_WIDE_CAMERA,1)];
 assert.ok(riding[1]>riding[0]+8,`riding: ${riding.map(v=>v.toFixed(1))}`);
 assert.ok(tubed[1]-riding[1]>tubed[0]-riding[0]+10,`the tube opens it up more: ${tubed.map(v=>v.toFixed(1))}`);
 assert.ok(tubed[1]<=110,'within the rig\'s widest lens');
});
