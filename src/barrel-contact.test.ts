import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createBarrelState,stepBarrel,LIP_CONTACT_PENETRATION} from './surf-barrel';
import {defaults,peelPosition,waveLifecycle,sampleTravellingWave} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {barrelBodyClearance} from './surf-water-contact';

const contactTime=26,smallWave={...defaults,height:2};
function lipRider(u=.206,compression=.4){
 const p=peelPosition(waveLifecycle(contactTime,smallWave).peelTime,smallWave);
 return {x:p-5,u,course:0,reason:'',compression};
}

test('head contact wipes out on the first physics step at every step size',()=>{
 for(const dt of [1/240,1/120,1/60]){
  const m=lipRider(),b=createBarrelState();
  const body=barrelBodyClearance(m.x,m.u,contactTime,smallWave,m.compression);
  assert.ok(body.head<-LIP_CONTACT_PENETRATION&&body.chest>0,'head-only contact fixture');
  stepBarrel(b,m,dt,contactTime,smallWave);
  assert.match(m.reason,/Head hit the barrel lip/);
  assert.equal(b.lipContactTime,dt);assert.equal(b.danger,1);assert.equal(b.inside,false);
  assert.equal(b.result,m.reason);assert.equal(b.score,0);assert.equal(b.completed,0);
  assert.equal(b.foamRolled,false,'contact precedes the foamball lottery');
  const stopped=structuredClone(b);stepBarrel(b,m,dt,contactTime,smallWave);
  assert.deepEqual(b,stopped,'failure is terminal until restart');
 }
});

test('an active lucky foam push cannot protect against lip contact',()=>{
 const m=lipRider(),b=createBarrelState(7);
 b.inside=true;b.time=2;b.foamPush=.8;
 stepBarrel(b,m,1/120,contactTime,smallWave);
 assert.match(m.reason,/Head hit/);assert.equal(b.foamPush,0);assert.equal(b.score,0);
});

test('a close head miss can warn indefinitely but cannot accumulate a lip or foam wipeout',()=>{
 const m=lipRider(.205,.65),b=createBarrelState();
 for(let i=0;i<1800;i++)stepBarrel(b,m,1/120,contactTime,smallWave);
 assert.ok(b.headClearance>0&&b.headClearance<.1);
 assert.equal(m.reason,'');assert.ok(b.inside);assert.match(b.cue,/Lip close/);
 assert.equal(b.lipContactTime,0);assert.equal(b.foamDanger,0);assert.ok(b.danger<1);
});

test('less than one centimetre of proxy grazing is not a collision',()=>{
 const m=lipRider(.21,.65),b=createBarrelState();
 for(let i=0;i<1200;i++)stepBarrel(b,m,1/120,contactTime,smallWave);
 assert.ok(b.headClearance<0&&b.headClearance>-LIP_CONTACT_PENETRATION);
 assert.equal(b.lipContactTime,0);assert.equal(m.reason,'');
});

test('crouching before contact clears the head; wave height moves the collision too',()=>{
 for(const [compression,s] of [[.95,smallWave],[.65,defaults]] as const){
  const m=lipRider(.206,compression),b=createBarrelState();
  stepBarrel(b,m,1/120,contactTime,s);
  assert.ok(b.headClearance>0);assert.equal(m.reason,'');
 }
 const m=lipRider(),b=createBarrelState();
 stepBarrel(b,m,1/120,contactTime,defaults);assert.equal(m.reason,'');
 stepBarrel(b,m,1/120,contactTime,smallWave);assert.match(m.reason,/Head hit/);
});

test('chest contact also wipes out immediately and is not mislabelled as a head hit',()=>{
 const m=lipRider(.15,.65),b=createBarrelState();
 stepBarrel(b,m,1/120,contactTime,smallWave);
 assert.ok(b.clearance<0&&b.headClearance>0);
 assert.match(m.reason,/Body hit the barrel lip/);assert.equal(b.danger,1);
});

test('paused, airborne and unformed-wave states do not trigger a barrel head wipeout',()=>{
 for(const [dt,time,grounded] of [[0,contactTime,true],[1/120,contactTime,false],[1/120,0,true]] as const){
  const m=lipRider(),b=createBarrelState();b.inside=true;
  stepBarrel(b,m,dt,time,smallWave,grounded);
  assert.equal(m.reason,'');assert.equal(b.score,0);
 }
});

test('the normal dynamics path immediately wipes out with or without barrel controls',()=>{
 for(const control of [undefined,{stall:0,armDrag:0}]){
  const m=startDynamicRide(contactTime,smallWave);
  Object.assign(m,lipRider());m.heading=m.course=0;m.velocityAcross=0;
  stepDynamicRide(m,0,1/120,contactTime,smallWave,0,0,0,0,0,undefined,control);
  assert.match(m.reason,/Head hit/);assert.equal(m.barrel.score,0);
  const stopped=structuredClone(m);stepDynamicRide(m,0,1/120,contactTime,smallWave);
  assert.deepEqual(m,stopped);
 }
});

test('pause freezes a pending collision; restarting restores a fresh contact state',()=>{
 const m=lipRider(),b=createBarrelState(),before=structuredClone(b);
 stepBarrel(b,m,0,contactTime,smallWave);
 assert.deepEqual(b,before);assert.equal(m.reason,'');
 stepBarrel(b,m,1/120,contactTime,smallWave);assert.match(m.reason,/Head hit/);
 const fresh=startDynamicRide(contactTime,smallWave);
 assert.equal(fresh.reason,'');assert.equal(fresh.barrel.lipContactTime,0);assert.equal(fresh.barrel.foamDanger,0);
});

test('roomy tall barrel must not wipe out a straight rider far from the lip',()=>{
 const s={...defaults,height:9},time=26,p=peelPosition(waveLifecycle(time,s).peelTime,s);
 const m={x:p-5,u:.23,course:0,reason:''},b=createBarrelState();
 const board=new Vector3(...sampleTravellingWave(m.x,m.u,time,s));
 const lip=new Vector3(...sampleTravellingWave(m.x,3/7,time,s));
 assert.ok(board.distanceTo(lip)>3,'fixture is genuinely distant from the drawn lip');
 for(let n=0;n<360;n++)stepBarrel(b,m,1/120,time,s);
 assert.equal(m.reason,'','clear space must not have a hidden u-band wipeout');
});

test('arm-drag button alone cannot brake without visual hand contact',()=>{
 const m=startDynamicRide(26,defaults);m.heading=m.course=0;m.velocityAcross=0;
 const control={stall:0,armDrag:1,handContact:0};
 for(let n=0;n<30;n++)stepDynamicRide(m,0,1/120,26+n/120,defaults,0,0,0,0,0,undefined,control);
 assert.equal(m.barrel.drag,0,'reaching through air is not water resistance');
});
