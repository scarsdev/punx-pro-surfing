import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FLY,createFlyControls,flyLook,stepFly,stick,type FlyInput,type FlyPose} from './fly-camera';

const still:FlyInput={forward:0,right:0,up:0,yaw:0,pitch:0,boost:1};
const pose=(yaw=0,pitch=0):FlyPose=>({position:new THREE.Vector3(0,10,0),velocity:new THREE.Vector3(),yaw,pitch});
const fly=(p:FlyPose,input:Partial<FlyInput>,seconds:number,speed=FLY.speed)=>{for(let t=0;t<seconds;t+=1/60)stepFly(p,{...still,...input},1/60,speed);return p;};

// The player (Oct 2026): a fly around option to look at the beach scenery against real life.
test('the lens looks where the pose says, as a three.js camera set from it does',()=>{
 for(const [yaw,pitch] of [[0,0],[.7,0],[-2.1,.4],[3,-.9]]){
  const camera=new THREE.PerspectiveCamera();camera.quaternion.setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));
  const seen=camera.getWorldDirection(new THREE.Vector3());
  assert.ok(seen.distanceTo(flyLook(yaw,pitch))<1e-9,`yaw ${yaw} pitch ${pitch}`);
 }
 assert.ok(flyLook(0,0).distanceTo(new THREE.Vector3(0,0,-1))<1e-12);
});

test('forward flies the way it looks, sideways level, up straight up; it glides up to speed, never past it',()=>{
 const ahead=fly(pose(.6,.3),{forward:1},4),look=flyLook(.6,.3);
 const moved=ahead.position.clone().sub(new THREE.Vector3(0,10,0));
 assert.ok(moved.clone().normalize().distanceTo(look)<1e-6,'along the look, climbing with it');
 assert.ok(Math.abs(ahead.velocity.length()-FLY.speed)<.01,`at cruising speed (${ahead.velocity.length().toFixed(2)})`);
 assert.ok(moved.length()<FLY.speed*4&&moved.length()>FLY.speed*3.5,'a glide up to it, not a jump');
 const side=fly(pose(.6,.3),{right:1},3);assert.ok(Math.abs(side.position.y-10)<1e-9,'sideways stays level');
 const up=fly(pose(1,0),{up:1},2);assert.ok(Math.abs(up.position.x)<1e-9&&Math.abs(up.position.z)<1e-9&&up.position.y>10+FLY.speed);
 const fast=fly(pose(),{forward:1,boost:FLY.fast},4);assert.ok(Math.abs(fast.velocity.length()-FLY.speed*FLY.fast)<.05);
 // Let go and it comes to rest.
 fly(fast,{},3);assert.ok(fast.velocity.length()<.1);
 // Corner input (W + D + E) is no faster than one key.
 const corner=fly(pose(),{forward:1,right:1,up:1},4);assert.ok(corner.velocity.length()<=FLY.speed+1e-6);
});

test('turning: yaw all the way round, pitch held short of straight up or down; no deeper than the floor',()=>{
 const p=fly(pose(),{yaw:1,pitch:1},4);
 assert.ok(Math.abs(p.yaw-4)<.05);assert.ok(p.pitch<Math.PI/2&&p.pitch>1.4,'just short of straight up');
 const down=fly(pose(0,-1.2),{forward:1,boost:FLY.fast},10);
 assert.equal(down.position.y,FLY.floor,'stops at the floor');assert.ok(down.velocity.y>=0);
 for(const k of ['x','y','z'] as const)assert.ok(Number.isFinite(down.position[k]));
 // Paused frames (no time) leave it be.
 const held=pose(.3,.2);stepFly(held,{...still,forward:1},0,FLY.speed);assert.equal(held.position.y,10);assert.equal(held.velocity.length(),0);
});

test('stick deadzone: nothing near centre, still full at full throw',()=>{
 assert.equal(stick(.1),0);assert.equal(stick(-.14),0);assert.equal(stick(1),1);assert.equal(stick(-1),-1);
 assert.ok(stick(.5)>0&&stick(.5)<.5);
});

// The same controls fly the replay studio's camera (replay-studio.ts).
test('fly controls: keys and the pad fly it, a drag turns it, the wheel sets the speed, held buttons wait',()=>{
 const controls=createFlyControls(),p=pose(0,0);
 assert.equal(controls.keydown('KeyW'),true);assert.equal(controls.keydown('KeyR'),false,'not a fly key');
 for(let i=0;i<120;i++)controls.fly(p,1/60);controls.keyup('KeyW');
 assert.ok(p.position.z< -FLY.speed*1.2,'W flew it forward (-z at yaw 0)');
 controls.drag(100,0);const turned=controls.fly(p,1/60);assert.ok(Math.abs(p.yaw+100*FLY.drag)<1e-9);assert.equal(turned.asked,true);
 assert.equal(controls.fly(p,1/60).asked,false,'nothing asked once let go');
 const wheel=createFlyControls();for(let i=0;i<40;i++)wheel.wheel(-1);assert.equal(wheel.speed,FLY.speeds[1]);for(let i=0;i<80;i++)wheel.wheel(1);assert.equal(wheel.speed,FLY.speeds[0]);
 // Tracking (look off): turning is left to the caller.
 const q=pose(.4,.1);controls.drag(50,50);controls.fly(q,1/60,undefined,false);assert.equal(q.yaw,.4);assert.equal(q.pitch,.1);
 // A pad: left stick flies; a button held from the menu counts only once it is let go, then once a press.
 const pad=(buttons:Record<number,number>={},axes=[0,0,0,0])=>({axes,buttons:Array.from({length:17},(_,i)=>({pressed:!!buttons[i],value:buttons[i]??0}))});
 const held=createFlyControls();held.hold(pad({1:1}));
 assert.equal(held.pressed(pad({1:1}),1),false);assert.equal(held.pressed(pad(),1),false);assert.equal(held.pressed(pad({1:1}),1),true);assert.equal(held.pressed(pad({1:1}),1),false);
 const r=pose();for(let i=0;i<60;i++)held.fly(r,1/60,pad({7:1},[0,-1,0,0]));assert.ok(r.position.z<-5&&r.position.y>11,'stick forward and R2 up');
});
