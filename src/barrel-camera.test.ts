import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {BarrelCameraRig} from './barrel-camera';
import {GameCameraRig,GAME_CAMERA_PRESETS} from './game-camera';

test('barrel entry immediately frames behind the rider much closer than every selected camera',()=>{
 for(const preset of GAME_CAMERA_PRESETS)for(const h of [-1,1]){
  const rider=new Vector3(40,2,50),input={rider,crest:new Vector3(43,5,45),ahead:new Vector3(48,3,49),height:4,speed:12,course:0,airHeight:0,handedness:h,aspect:16/9,fov:48,shore:new Vector3(64,5,250),shoulder:new Vector3(54,.1,63),time:20,tube:1};
  const previous=new GameCameraRig();previous.update(preset.value,input,0);
  const close=new BarrelCameraRig();close.update(input);
  const worldRider=rider.clone();worldRider.x*=h;
  assert.ok((close.position.x-worldRider.x)*h<0);
  assert.ok(close.position.distanceTo(worldRider)<3.2);
  assert.ok(close.position.distanceTo(worldRider)<previous.position.distanceTo(worldRider)*.65);
  rider.x+=15;close.update(input);assert.equal(close.position.x,(rider.x-2.8)*h,'no entry easing or travel lag');
 }
});
test('tight barrel lens mirrors and frames head and board at portrait and landscape sizes',()=>{
 for(const h of [-1,1])for(const aspect of [.55,1,16/9]){
  const rider=new Vector3(20,1,30),rig=new BarrelCameraRig();rig.update({rider,handedness:h,aspect});
  const camera=new PerspectiveCamera(rig.fov,aspect,.1,1000);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
  for(const offset of [new Vector3(-1.1,0,0),new Vector3(1.1,0,0),new Vector3(0,1.9,0),new Vector3(0,1,.5)]){
   const p=rider.clone().add(offset);p.x*=h;p.project(camera);
   assert.ok(Math.abs(p.x)<.98&&Math.abs(p.y)<.98&&p.z>-1&&p.z<1,JSON.stringify({aspect,h,p}));
  }
 }
});
test('deep cover brings the lens closer while following the beachward board line',()=>{
 for(const hand of [-1,1]){
  const rig=new BarrelCameraRig(),rider=new Vector3(20,1,30),forward=new Vector3(.94,0,.34);
  rig.update({rider,handedness:hand,aspect:16/9,forward,depth:.6});
  const open=rig.position.distanceTo(new Vector3(rider.x*hand,rider.y,rider.z));
  rig.update({rider,handedness:hand,aspect:16/9,forward,depth:.96});
  assert.ok(rig.position.distanceTo(new Vector3(rider.x*hand,rider.y,rider.z))<open-.6);
  assert.ok((rig.position.x-rider.x*hand)*hand<0,'still behind');
  assert.ok(rig.position.z>rider.z,'lens stays inside the open side');
  // Leans toward the beachward drive but no longer aims 3.2 m down it: that swung the rider out of frame.
  assert.ok(rig.target.z>rider.z+.2,'leans toward beachward drive');
 }
});

test('the rider stays centre of frame when the board angles steeply across the face',()=>{
 // Measured in game at Snapper: board heading ~50° shoreward and pitched down.
 for(const hand of [-1,1])for(const aspect of [.55,1.19,16/9])for(const depth of [0,.96]){
  const rider=new Vector3(8.4,1,39.1),rig=new BarrelCameraRig();
  rig.update({rider,handedness:hand,aspect,forward:new Vector3(.59,-.35,.73),depth});
  const camera=new PerspectiveCamera(rig.fov,aspect,.1,1000);camera.position.copy(rig.position);camera.lookAt(rig.target);camera.updateMatrixWorld();
  for(const height of [.1,.9,1.6]){
   const p=rider.clone().add(new Vector3(0,height,0));p.x*=hand;p.project(camera);
   assert.ok(Math.abs(p.x)<.45&&Math.abs(p.y)<.8&&p.z<1,JSON.stringify({hand,aspect,depth,height,p}));
  }
 }
});

test('closing wave cannot sit between the tight camera and the rider',()=>{
 // A slanting back wall crosses the original chase line, with room shoreward.
 const vertices=new Float32Array([-4,0,1,-4,4,1, 1,0,-1,1,4,-1]);
 for(const hand of [-1,1]){
  const rider=new Vector3(0,0,0),rig=new BarrelCameraRig();
  rig.update({rider,handedness:hand,aspect:16/9});
  // This wall is intentionally across the sightline: the lens moves into
  // the opening while staying behind the surfer.
  rig.clearWave(vertices,1,1,1,rider,hand);
  assert.ok(rig.position.z>.52,'camera moved clear of the wall');
  assert.ok(rig.position.x*hand<0);
  assert.ok(rig.position.distanceTo(new Vector3(rider.x*hand,rider.y,rider.z))<3.7);
 }
});
