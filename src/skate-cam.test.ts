import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {GameCameraRig,GAME_CAMERA_PRESETS,keepsShotThroughTube,type GameCameraInput} from './game-camera';
import {filmedView} from './cine-lens';
import {GAME_VIEW_GROUPS} from './game-view-groups';
import {SKATE_CAM,SKATE_CAM_VIEW} from './skate-cam';

// (The user, Nov 10 2026, with two skateboarding-game frames: "directly behind at all times · doesnt rotate if skater
// rotates · slightly above".)
const C=SKATE_CAM;
function input(h=1,travel?:Vector3):GameCameraInput{
 return {rider:new Vector3(40,2,50),crest:new Vector3(43,5,45),ahead:new Vector3(48,3,49),height:4,speed:12,course:0,airHeight:0,handedness:h,aspect:16/9,fov:48,
  shore:new Vector3(64,5,250),shoulder:new Vector3(54,.1,63),time:20,travel};
}
/** The camera's place round the rider, wave-local: how far behind the line `along` (unit, level) and how far off it. */
function behind(rig:GameCameraRig,i:GameCameraInput,along:Vector3){
 const v=rig.position.clone();v.x*=i.handedness;v.sub(i.rider);
 return {back:-(v.x*along.x+v.z*along.z),aside:Math.abs(v.x*along.z-v.z*along.x),up:v.y};
}
const run=(rig:GameCameraRig,i:GameCameraInput,seconds:number,step?:(t:number)=>void)=>{for(let n=0;n<seconds*60;n++){step?.(n/60);rig.update(SKATE_CAM_VIEW,i,1/60);}};

test('Skate cam: a selectable view in the Follow family, played from (no film lens), handing the tube to the barrel camera',()=>{
 assert.ok(GAME_CAMERA_PRESETS.some(p=>p.value===SKATE_CAM_VIEW&&/^Skate cam/.test(p.label)));
 assert.ok(GAME_VIEW_GROUPS.find(g=>g.id==='follow')!.views.includes(SKATE_CAM_VIEW));
 assert.ok(!filmedView(SKATE_CAM_VIEW)&&!keepsShotThroughTube(SKATE_CAM_VIEW));
});

test('Skate cam sits directly behind the line of travel, a little above, looking on past him, on both breaks',()=>{
 for(const h of [-1,1]){
  const along=new Vector3(1,0,0),i=input(h,along.clone().multiplyScalar(12)),r=new GameCameraRig();r.update(SKATE_CAM_VIEW,i,0);
  const b=behind(r,i,along);
  assert.ok(Math.abs(b.back-C.back)<1e-9&&b.aside<1e-9,JSON.stringify(b));
  assert.ok(Math.abs(b.up-C.up)<1e-9,'slightly above');
  const t=r.target.clone();t.x*=h;assert.ok(t.x>i.rider.x&&t.y>i.rider.y&&t.y<r.position.y,'looks down on him and on past');
 }
});

test('Skate cam swings round behind a new line of travel (a bottom turn up the face), quickly but without a jolt',()=>{
 for(const h of [-1,1]){
  const i=input(h,new Vector3(12,0,0)),r=new GameCameraRig();r.update(SKATE_CAM_VIEW,i,0);
  // Up the face: across the water toward the crest (-z), 40 degrees off the line.
  const climb=new Vector3(Math.cos(.7),0,-Math.sin(.7));i.travel=climb.clone().multiplyScalar(12);
  let last=r.position.clone(),most=0;
  run(r,i,.05);const early=behind(r,i,climb);assert.ok(early.aside>1,'not snapped round at once');
  last=r.position.clone();
  run(r,i,1.5,()=>{most=Math.max(most,r.position.distanceTo(last));last.copy(r.position);});
  const b=behind(r,i,climb);
  assert.ok(Math.abs(b.back-C.back)<.02&&b.aside<.02,JSON.stringify(b));
  assert.ok(most<.25,`swings smoothly: ${most} m in a frame`);
 }
});

test('Skate cam never turns with the board: a spin on the face, an air with its rotations and a wipeout hold its line',()=>{
 for(const h of [-1,1]){
  const along=new Vector3(1,0,0),i=input(h,along.clone().multiplyScalar(12)),r=new GameCameraRig();r.update(SKATE_CAM_VIEW,i,0);
  // In the air (the rider spinning: only his body turns; the travel the game reports is held off), and its line held.
  i.airborne=true;i.airHeight=2;
  run(r,i,1,t=>{i.rider.set(40+12*t,2+4*Math.sin(t*Math.PI),50);i.travel=new Vector3(Math.cos(t*9),0,Math.sin(t*9)).multiplyScalar(12);});
  let b=behind(r,i,along);assert.ok(b.aside<1e-6&&Math.abs(b.back-C.back)<1e-6,JSON.stringify(b));
  // A wipeout (no travel): held.
  i.airborne=false;i.travel=undefined;run(r,i,1,t=>{i.rider.x+=.05;i.rider.z+=.03*Math.sin(t*20);});
  b=behind(r,i,along);assert.ok(b.aside<1e-6,JSON.stringify(b));
  // Paddling to a stop: travel too slow to read barely steers it.
  i.travel=new Vector3(0,0,.2);run(r,i,1);b=behind(r,i,along);assert.ok(b.aside<.05,JSON.stringify(b));
 }
});

test('Skate cam keeps over the water behind a drop, its sightline to him clear of the face, and settles back after',()=>{
 for(const h of [-1,1]){
  // Dropping down the face toward the beach (+z): behind him is up the face, a 6 m wall of water rising to the crest.
  const down=new Vector3(0,0,1),i=input(h,down.clone().multiplyScalar(10));
  const wall=(x:number,z:number)=>z<i.rider.z?Math.min(6,(i.rider.z-z)*1.4)+i.rider.y-.1:i.rider.y-.1;
  i.floor=wall;
  const r=new GameCameraRig();r.update(SKATE_CAM_VIEW,i,0);
  const p=r.position.clone();p.x*=h;
  assert.ok(p.y>wall(p.x,p.z)+C.clearance-1e-9,'over the water');
  const eye=i.rider.clone().add(new Vector3(0,C.aim,0));
  for(let k=1;k<10;k++){const q=p.clone().lerp(eye,k/10);assert.ok(q.y>wall(q.x,q.z),`sightline clear at ${k/10}`);}
  assert.ok(p.y<i.rider.y+C.up+C.most+1e-9);
  // The face gone (flat water again): eased back down to just above him.
  i.floor=()=>i.rider.y-.1;run(r,i,3);
  assert.ok(Math.abs(r.position.y-(i.rider.y+C.up))<.02,String(r.position.y));
 }
});
