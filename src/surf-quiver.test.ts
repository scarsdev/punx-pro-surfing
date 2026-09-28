import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_IDS,getBoardHandling,boardVisualPoint,boardFlexAmount,type BoardId} from './surf-quiver';
import {defaults,ridingDefaults,peelPosition,waveLifecycle} from './wave';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch} from './surf-aerial';
import {createSurfBoard} from './surf-board-visual';

test('default shortboard keeps the exact baseline solver result',()=>{
 const run=(equipment?:BoardId)=>{const s={...defaults,equipment},m=startDynamicRide(26,s);for(let n=0;n<60;n++)stepDynamicRide(m,.3,1/120,26+n/120,s);return m;};
 assert.deepEqual(run(),run('shortboard'));
});
test('fish drive and gun inertia make measurable differences in the shared solver',()=>{
 const run=(equipment:BoardId,rail:number)=>{const s={...defaults,equipment},m=startDynamicRide(26,s);m.heading=m.course=0;m.velocityAlong=8;m.velocityAcross=0;for(let n=0;n<45;n++)stepDynamicRide(m,rail,1/120,26+n/120,s);return m;};
 const straight=BOARD_IDS.map(id=>run(id,0));assert.ok(straight[1].velocityAlong>straight[0].velocityAlong,'fish builds down-line speed');
 const turns=BOARD_IDS.map(id=>run(id,.6));assert.ok(Math.abs(turns[2].heading)<Math.abs(turns[0].heading),'gun draws a longer turn');
 assert.ok(Math.abs(turns[1].x-turns[0].x)>.03,'fish carries a different line through the same carve');
 const torque=BOARD_IDS.map(equipment=>{const s={...defaults,equipment},m=startDynamicRide(26,s);m.bank=.4;m.lean=.57;m.pressure=.6;stepDynamicRide(m,.6,1/120,26,s);return Math.abs(m.yawRate);});
 assert.ok(torque[2]<torque[0]&&torque[1]>torque[0],'gun resists and fish releases yaw for an identical initial load');
 for(const m of [...straight,...turns]){assert.equal(m.reason,'');assert.ok(Number.isFinite(m.speed));}
});
test('gun holds its tube line and loses less speed to the same deep turbulence',()=>{
 const deltas=BOARD_IDS.map(equipment=>{
  const run=(inside:boolean)=>{const s={...defaults,equipment},m=startDynamicRide(26,s);
   m.x=peelPosition(waveLifecycle(26,s).peelTime,s)-5;m.u=.189;m.heading=m.course=0;m.velocityAlong=10;m.velocityAcross=.4;m.barrel.inside=inside;m.barrel.depth=.9;
   stepDynamicRide(m,0,1/120,26,s);assert.equal(m.reason,'');return m;
  };
  const tube=run(true),face=run(false);return {loss:face.velocityAlong-tube.velocityAlong,across:tube.velocityAcross};
 });
 assert.ok(deltas[2].loss<deltas[0].loss&&deltas[0].loss<deltas[1].loss);
 assert.ok(deltas[2].across<deltas[0].across);
});
test('fish and gun launch lower than shortboard after the same valid lip approach',()=>{
 const lifts=BOARD_IDS.map(equipment=>{
  const s={...ridingDefaults,height:2,equipment},time=16.8,m=startDynamicRide(time,s);
  Object.assign(m,{x:30,u:.24,heading:Math.atan2(12,8),course:Math.atan2(12,8),velocityAlong:8,velocityAcross:12,speed:Math.hypot(8,12)});
  m.aerial.charge=.4;m.aerial.wasHeld=true;m.aerial.carry.enabled=false;
  assert.ok(tryAerialLaunch(m,false,1/120,time,s),equipment);return m.aerial.launchVy;
 });
 assert.ok(lifts[0]>lifts[1]&&lifts[1]>lifts[2]);
});
test('quiver cannot authorize a flat-water air or bypass the pitching lip',()=>{
 for(const equipment of BOARD_IDS){
  const s={...defaults,height:2,equipment},m=startDynamicRide(26,s);m.u=.06;m.aerial.charge=.5;m.aerial.wasHeld=true;
  assert.equal(tryAerialLaunch(m,false,1/120,26,s),false);
  m.x=peelPosition(waveLifecycle(26,s).peelTime,s)-5;m.u=.206;m.compression=.4;
  for(let i=0;i<10&&!m.reason;i++)stepDynamicRide(m,0,1/120,26,s);
  assert.ok(m.reason,'the same body/lip contact remains mandatory');
 }
});
test('silhouettes and flex preserve the central stance and return exactly to rest',()=>{
 for(const id of BOARD_IDS){assert.deepEqual(boardVisualPoint(.2,.04,.1,id,.013),[.2,.04,.1]);}
 assert.ok(boardVisualPoint(.93,.1,0,'gun')[0]>.93);assert.ok(boardVisualPoint(.93,.1,0,'fish')[0]<.93);
 assert.ok(boardFlexAmount('shortboard',{speed:14,compression:.9,bank:.6,grounded:true,time:5})>0);
 assert.equal(boardFlexAmount('gun',{speed:14,compression:.9,bank:.6,grounded:false,time:5}),0);
 const visual=createSurfBoard();try{
  const hull=visual.root.getObjectByName('shaped-fiberglass-hull') as any,rest=Array.from(hull.geometry.attributes.position.array);
  visual.updateHandlingVisual('gun',{speed:15,compression:1,bank:.5,grounded:true,time:5});assert.notDeepEqual(Array.from(hull.geometry.attributes.position.array),rest);
  visual.updateHandlingVisual('shortboard');assert.ok(Array.from(hull.geometry.attributes.position.array).every((v,i)=>v===rest[i]),'rest vertices restored without accumulated deformation');
  visual.setFinish(0x113344);assert.equal(hull.material.color.getHex(),0x113344);
 }finally{visual.dispose();}
});
