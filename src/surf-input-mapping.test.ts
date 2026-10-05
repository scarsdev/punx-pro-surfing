import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {handedRail} from './surf-input-mapping';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {faceContact} from './surf-contact';
import {defaults} from './wave';

test('actual dynamic steering projects to the same side of neutral in both mirrored ride cameras',()=>{
 function response(hand:number,rail:number){
  const ride=startDynamicRide(26,defaults);
  for(let i=0;i<12;i++)stepDynamicRide(ride,handedRail(rail,hand),1/120,26+ride.age,defaults);
  const face=faceContact(ride.x,ride.u,26+ride.age,defaults);
  const forward=face.along.clone().multiplyScalar(Math.cos(ride.heading)).addScaledVector(face.across,Math.sin(ride.heading));
  const origin=face.position.clone();origin.x*=hand;
  const nose=face.position.clone().add(forward);nose.x*=hand;
  const camera=new T.PerspectiveCamera(44,16/9,.1,100);
  camera.position.copy(origin).add(new T.Vector3(4.8*hand,2.2,7.5));
  camera.lookAt(origin.clone().add(new T.Vector3(hand,.65,0)));camera.updateMatrixWorld(true);
  assert.ok([ride.bank,ride.heading,ride.yawRate].every(Number.isFinite));
  return nose.project(camera).x-origin.project(camera).x;
 }
 // A/D and the calibrated standard stick cover both signs of legacy rail.
 for(const rail of [-1,-.6,.6,1]){
  const original=response(1,rail)-response(1,0);
  const mirrored=response(-1,rail)-response(-1,0);
  assert.ok(Math.abs(original)>1e-6&&Math.abs(mirrored)>1e-6);
  assert.equal(Math.sign(mirrored),Math.sign(original));
 }
});

test('keyboard preserves original A/D rails and reverses exactly once for the mirrored right-hander',()=>{
 for(const rail of [-1,0,1]){
  assert.equal(handedRail(rail,1),rail);
  assert.equal(handedRail(rail,-1),-rail||0);
 }
});

test('standard PS5 stick retains its calibrated inversion and all other axes/buttons for both handers',()=>{
 const pad:SurfPad={index:0,id:'DualSense standard',mapping:'standard',connected:true,axes:[0,.6],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 pad.buttons[7].value=.7;pad.buttons[2].pressed=true;
 const reader=createSurfGamepad();
 for(const horizontal of [-1,-.6,0,.6,1]){
  pad.axes=[horizontal,.6];const input=reader.read([pad]);
  assert.equal(handedRail(input.rail,1),input.rail,'Original handedness changed');
  assert.equal(handedRail(input.rail,-1),-input.rail||0,'Right-hander must reverse the reader output only once');
  assert.equal(Math.sign(input.rail),-Math.sign(horizontal)||0);
  assert.ok(input.foreAft>0&&input.crouch>0&&input.power===1);
 }
 for(const input of [reader.read([]),reader.read([pad],false)])for(const hand of [-1,1])assert.equal(handedRail(input.rail,hand),0);
});

test('mirrored ride camera preserves each legacy control screen response after rail correction',()=>{
 // Actual focusSurfer camera offsets for imported and procedural ride views.
 // Reflection of scene X plus camera X reverses projected horizontal motion.
 function screenX(hand:number,rail:number,close:boolean){
  const camera=new T.PerspectiveCamera(44,16/9,.1,100);
  camera.position.set((close?4.8:6)*hand,close?2.2:3.3,close?7.5:10);
  camera.lookAt(hand,.65,0);camera.updateMatrixWorld(true);
  const origin=new T.Vector3(0,.65,0).project(camera);
  const displacement=new T.Vector3(.2*rail*hand,.65,.3*rail).project(camera);
  return displacement.x-origin.x;
 }
 for(const close of [true,false])for(const legacyRail of [-1,-.5,.5,1]){
  const original=screenX(1,legacyRail,close);
  const uncorrected=screenX(-1,legacyRail,close);
  const corrected=screenX(-1,handedRail(legacyRail,-1),close);
  assert.notEqual(Math.sign(original),0);
  assert.equal(Math.sign(uncorrected),-Math.sign(original),'Test must reproduce the mirrored reversal');
  assert.equal(Math.sign(corrected),Math.sign(original),'Corrected response must preserve original screen direction');
 }
});

test('neutral, invalid and out-of-range rails remain finite and bounded',()=>{
 for(const hand of [-1,1]){
  for(const rail of [0,-0,NaN,Infinity,-Infinity])assert.equal(handedRail(rail,hand),0);
  for(const rail of [-99,-.2,.2,99])assert.ok(Number.isFinite(handedRail(rail,hand))&&Math.abs(handedRail(rail,hand))<=1);
 }
});

test('live mapping runs once after pad arbitration and excludes authored demos',()=>{
 const main=readFileSync(new URL('./main.ts',import.meta.url),'utf8');
 assert.equal(main.match(/rail=handedRail\(rail,handedness\)/g)?.length,1);
 const arbitration=main.indexOf('rail=padInput.rail');
 // Tail-flair slide balance reads the unmapped stick by design (13 Sep tail flair), so the guard also excludes that phase.
 // The lip moves' own slide phase (the backside reo's hang and push) is an ordinary push and stays mapped (5 Oct).
 const mapping=main.indexOf("if(!carvingTest&&!(isDynamic(m)&&m.tailFlair.phase==='slide'&&!isLipBlast(m.tailFlair.mode)))rail=handedRail(rail,handedness)");
 const physics=main.indexOf('stepDynamicRide(m,rail');
 assert.ok(arbitration>=0&&mapping>arbitration&&physics>mapping);
});
