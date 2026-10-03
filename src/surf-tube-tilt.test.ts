import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {capBoardTilt} from './surfer-lab';

test('a covered board never tips past the tube tilt cap, keeps its heading and leaves mild tilts alone',()=>{
 const max=Math.PI/3;
 for(const heading of [0,.4,-.7])for(const roll of [.2,1.2,1.9,2.6,-1.4,-2.4]){
  const forward=new T.Vector3(Math.cos(heading),0,Math.sin(heading)).normalize();
  const up=new T.Vector3(0,1,0).applyAxisAngle(forward,roll),before=up.clone();
  capBoardTilt(up,forward,max);
  assert.ok(Math.abs(up.dot(forward))<1e-6,'still a valid board up (perpendicular to the nose)');
  assert.ok(Math.abs(up.length()-1)<1e-6);
  if(Math.abs(roll)<=max)assert.ok(up.distanceTo(before)<1e-9,'mild tilts are untouched');
  else{assert.ok(Math.abs(up.y-Math.cos(max))<1e-6,'clamped exactly to the cap');assert.ok(Math.sign(up.dot(new T.Vector3().crossVectors(forward,new T.Vector3(0,1,0))))===Math.sign(before.dot(new T.Vector3().crossVectors(forward,new T.Vector3(0,1,0)))),'keeps the same rail down');}
 }
});

import {backsideDropGrab} from './surfer-lab';
test('backside heavy-reef late drop: only under the throwing lip, gripped through the drop, released by the bottom turn',()=>{
 const late=21,popup=(t:number,gap=18)=>backsideDropGrab({phase:'popup',popupTime:t,plantedAge:0,entryGap:gap},0,late);
 const riding=(after:number)=>backsideDropGrab({phase:'riding',popupTime:1.95,plantedAge:10,entryGap:18},10+after,late);
 assert.equal(popup(.3),0);assert.ok(popup(1.2)>.99,'folded on the rail through the drop');
 assert.ok(popup(2.3)<.01||riding(.35)<.01,'let go by the start of the bottom turn');assert.equal(riding(1),0);
 assert.equal(popup(1.2,26),0,'a shoulder takeoff is an easy drop, no rail grab');
 assert.equal(backsideDropGrab(undefined,0),0);assert.equal(backsideDropGrab({phase:'paddling',popupTime:0,plantedAge:0},0),0);
});
import {deckTowardViewer} from './surfer-lab';
test('a covered board rolls just enough that its deck faces a low camera',()=>{
 const f=new T.Vector3(1,0,0);
 const up=new T.Vector3(0,Math.cos(.7),Math.sin(.7)),cam=new T.Vector3(-6,-1,-4); // camera low and on the other side
 deckTowardViewer(up,f,cam);
 const t=cam.clone().setX(0).normalize();assert.ok(up.dot(t)>=.25-1e-9,'deck toward the lens');assert.ok(Math.abs(up.dot(f))<1e-9);
 const ok=new T.Vector3(0,1,0),before=ok.clone();deckTowardViewer(ok,f,new T.Vector3(0,5,-3));assert.ok(ok.distanceTo(before)<1e-9,'already visible: untouched');
});
