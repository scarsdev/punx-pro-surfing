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
test('backside reef drop: the rail grab builds through the pop-up, holds through the bottom turn, then releases',()=>{
 const popup=(t:number)=>backsideDropGrab({phase:'popup',popupTime:t,plantedAge:0},0);
 const riding=(after:number)=>backsideDropGrab({phase:'riding',popupTime:1.95,plantedAge:10},10+after);
 assert.equal(popup(.3),0);assert.ok(popup(1.05)>.99,"folded on the rail from the plant through the drop");
 assert.ok(riding(1)>.99,'still folded on the rail through the bottom turn');
 assert.equal(riding(3),0,'released once the line is set');
 assert.equal(backsideDropGrab(undefined,0),0);assert.equal(backsideDropGrab({phase:'paddling',popupTime:0,plantedAge:0},0),0);
});
