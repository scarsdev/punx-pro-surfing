import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPoseHandoff} from './surf-pose-handoff';

const Z=new T.Vector3(0,0,1),angle=(b:T.Object3D)=>2*Math.acos(Math.min(1,Math.abs(b.quaternion.w)));

test('pose hand-over: from the pose last shown to this frame\'s, eased; restore() gives the other layers their own pose back',()=>{
 const root=new T.Group(),hip=new T.Bone(),knee=new T.Bone();root.add(hip);hip.add(knee);
 // Each frame: the other layers pose the bones, the hand-over goes on last, and comes off first next frame.
 const frame=(a:number,y:number,dt:number)=>{h.restore();hip.position.set(0,y,0);hip.quaternion.setFromAxisAngle(Z,a);knee.quaternion.setFromAxisAngle(Z,-a);return h.update(dt);};
 const h=createPoseHandoff(root);
 h.start(.12);assert.equal(frame(1,1,1/60),1,'nothing shown yet, nothing to hand over from');
 frame(.2,1,1/60);
 h.start(.12);
 assert.equal(frame(1,.6,0),0);assert.ok(Math.abs(hip.position.y-1)<1e-9&&Math.abs(angle(hip)-.2)<1e-6&&Math.abs(angle(knee)-.2)<1e-6,'starts as last shown');
 h.restore();assert.ok(Math.abs(hip.position.y-.6)<1e-9&&Math.abs(angle(hip)-1)<1e-6,'restore: the layers\' own pose');
 assert.ok(Math.abs(frame(1,.6,.06)-.5)<1e-9);assert.ok(Math.abs(hip.position.y-.8)<1e-9&&Math.abs(angle(hip)-.6)<1e-6,'half way, half way between');
 assert.ok(Math.abs(frame(1,.6,.03)-.84375)<1e-9,'eased: quicker through the middle, gentle into the new pose');
 assert.equal(frame(1,.6,.03),1);assert.ok(Math.abs(hip.position.y-.6)<1e-9&&Math.abs(angle(hip)-1)<1e-6,'handed over');
 assert.equal(frame(.4,.7,1/60),1,'then nothing more');assert.ok(Math.abs(angle(hip)-.4)<1e-6);
 h.start(.12);h.clear();assert.equal(frame(.3,.5,1/60),1,'cleared: the frame\'s own pose');
});
