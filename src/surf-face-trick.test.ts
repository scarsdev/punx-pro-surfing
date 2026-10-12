import test from 'node:test';
import assert from 'node:assert/strict';
import {FACE_TRICKS,faceTrickEligible,selectFaceTrick,selectPoseTrick,startFaceTrick,stepFaceTrick,FACE_TRICK_U,type FaceTrickId} from './surf-face-trick';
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
 assert.deepEqual(on.poseChord?.family,'circle-triangle');assert.equal(on.triangle,0);assert.equal(on.grab,0);
 const off=createSurfGamepad({kspsChords:false}).read([pad],true,false);
 assert.equal(off.poseChord,null);assert.equal(off.triangle,1);assert.equal(off.grab,1);
});
test('in the tube the chords pick tube tricks: ○ + △ the showpieces and stances, ✕ + ○ the drags and cuts',()=>{
 assert.equal(selectPoseTrick('tube','circle-triangle',0,-1),'caveman');assert.equal(selectPoseTrick('tube','circle-triangle',0,1),'coffin');
 assert.equal(selectPoseTrick('tube','cross-circle',-1,0),'one-hand-drag');assert.equal(selectPoseTrick('face','cross-circle',-1,0),null,'✕ + ○ is nothing on the face');
 for(const [where,family] of [['face','circle-triangle'],['tube','circle-triangle'],['tube','cross-circle']] as const){
  const dirs=(Object.keys(FACE_TRICKS) as FaceTrickId[]).filter(id=>FACE_TRICKS[id].where===where&&FACE_TRICKS[id].family===family).map(id=>FACE_TRICKS[id].direction);
  assert.equal(new Set(dirs).size,dirs.length,`${where} ${family}: one trick per direction`);
 }
});
test('a held tube trick lasts while the chord is held in the tube, banking on release only if held long enough',()=>{
 const tube=()=>{const m=riding();m.barrel.inside=true;return m;};
 const run=(seconds:number,inside=true)=>{const m=tube(),f=m.tailFlair;assert.ok(startFaceTrick(m,'two-hand-drag'));
  for(let t=0;t<seconds;t+=1/60){f.time+=1/60;stepFaceTrick(m,f,'two-hand-drag');if(!inside)m.barrel.inside=false;}
  stepFaceTrick(m,f,null);return f.phase;};
 assert.equal(run(1.2),'landed');assert.equal(run(.3),'idle','too short to bank');
 const out=tube(),f=out.tailFlair;startFaceTrick(out,'two-hand-drag');f.time=.8;out.barrel.inside=false;stepFaceTrick(out,f,'two-hand-drag');
 assert.equal(f.phase,'landed','out of the tube, a long enough drag banks');
 const face=riding();assert.equal(startFaceTrick(face,'caveman'),false,'tube tricks need the tube');
});
test('✕ + ○ riding is a tube chord only in the tube (a crouch with the rail grab stays a rail grab on the face)',()=>{
 const pad={index:0,id:'tube',connected:true,mapping:'standard',axes:[-1,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===0||i===1,value:i===0||i===1?1:0}))};
 const inTube=createSurfGamepad({kspsChords:true}).read([pad],true,false,'classic',true);
 assert.equal(inTube.poseChord?.family,'cross-circle');assert.equal(inTube.grab,0);
 const face=createSurfGamepad({kspsChords:true}).read([pad],true,false,'classic',false);
 assert.equal(face.poseChord,null);assert.equal(face.grab,1);
});
