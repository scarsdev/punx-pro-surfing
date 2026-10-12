import test from 'node:test';
import assert from 'node:assert/strict';
import {FACE_TRICKS,faceTrickEligible,selectFaceTrick,startFaceTrick,FACE_TRICK_U,type FaceTrickId} from './surf-face-trick';
import {createSurfGamepad} from './surf-gamepad';
import {createSurfScoring} from './surf-scoring';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {defaults} from './wave';

// (KSPS's face tricks, ?motion=ksps: the user, 12 Oct 2026, "add all the missing tricks".)
const riding=()=>{const m=startDynamicRide(26.125,defaults);Object.assign(m,{u:.205,speed:10,heading:.2,course:.2,velocityAlong:10*Math.cos(.2),velocityAcross:10*Math.sin(.2)});if(m.takeoff)m.takeoff.phase='riding';return m;};
test('each direction picks one face trick',()=>{
 const dirs=(Object.keys(FACE_TRICKS) as FaceTrickId[]).map(id=>FACE_TRICKS[id].direction);
 assert.equal(new Set(dirs).size,8);
 assert.equal(selectFaceTrick(0,-1),'hang-ten');assert.equal(selectFaceTrick(-1,0),'head-stand');assert.equal(selectFaceTrick(0,1),'sitter');
 assert.equal(selectFaceTrick(.1,.1),null,'no direction, no trick');
});
test('a face trick starts only trimming on the face, and is a lip-move mode',()=>{
 const m=riding();assert.ok(faceTrickEligible(m));
 assert.ok(startFaceTrick(m,'hang-ten'));assert.equal(m.tailFlair.mode,'face');assert.equal(m.tailFlair.faceTrick,'hang-ten');
 const high=riding();high.u=FACE_TRICK_U[1]+.01;assert.equal(startFaceTrick(high,'sitter'),false,'not up in the lip');
 const air=riding();air.aerial.phase='flight';assert.equal(startFaceTrick(air,'sitter'),false,'not in the air');
});
test('held for its animation, a face trick banks under its own name, and the board keeps riding meanwhile',()=>{
 const m=riding(),score=createSurfScoring(),dt=1/60;let banked:string|undefined;
 m.faceTrickRequest='head-stand';
 for(let i=0;i<Math.ceil(3.4/dt)&&!m.reason;i++){
  stepDynamicRide(m,0,dt,26.125+m.age,defaults,0,0,0,0,0,undefined,{stall:0,armDrag:0});m.faceTrickRequest=null;
  for(const e of score.step(m,dt))if(e.status==='banked')banked=e.name;
 }
 assert.equal(m.reason,'');assert.equal(m.tailFlair.phase,'landed');assert.equal(banked,'Head Stand');
});
test('on the face ○ + △ together is a face trick, not the rail grab or a △ move (only with KSPS chords)',()=>{
 const pad={index:0,id:'face',connected:true,mapping:'standard',axes:[0,-1,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===1||i===3,value:i===1||i===3?1:0}))};
 const on=createSurfGamepad({kspsChords:true}).read([pad],true,false);
 assert.equal(on.faceTrick,'hang-ten');assert.equal(on.triangle,0);assert.equal(on.grab,0);
 const off=createSurfGamepad({kspsChords:false}).read([pad],true,false);
 assert.equal(off.faceTrick,null);assert.equal(off.triangle,1);assert.equal(off.grab,1);
});
