import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Quaternion,Vector3} from 'three';
import {BOARD} from './surf-board';
import {FACE_MAX,faceContact} from './surf-contact';
import {ridingDefaults} from './wave';
import {createLipCarveState,LIP_MAX_EXPOSURE,stepLipCarve} from './surf-lip-carve';
import {planingBoardContact} from './surf-planing-contact';

const input=(velocityAcross:number)=>({attemptedU:FACE_MAX,velocityAcross,speed:9,bank:.5,power:1,grab:0,grounded:true,lipExtension:true});

test('lip continuation is gated by bullet-time eligibility and accepts Circle grab as the committed input',()=>{
 const squareOff=createLipCarveState();
 for(let i=0;i<30;i++)stepLipCarve(squareOff,{...input(5),lipExtension:false},1/60);
 assert.equal(squareOff.active,false);assert.equal(squareOff.exposure,0);
 const circle=createLipCarveState();
 for(let i=0;i<10;i++)stepLipCarve(circle,{...input(3),power:0,grab:1},1/60);
 assert.equal(circle.active,true);assert.ok(circle.exposure>0);
});

test('committed upper-lip travel exposes a measured board fraction and re-enters continuously at 60/120Hz',t=>{
 const traces=[];
 for(const hz of [60,120]){
  const state=createLipCarveState(),dt=1/hz;
  // Arm and clear roughly half a board length. This uses velocity in metres,
  // not a direct u mutation, and leaves a partial support patch.
  for(let i=0;i<Math.round(.48*BOARD.length*hz/5);i++)stepLipCarve(state,input(5),dt);
  assert.equal(state.active,true);assert.equal(state.contact,'partial');
  assert.ok(state.exposure>.44&&state.exposure<.52,`measured exposure ${state.exposure}`);
  assert.ok(state.support>.4&&state.support<.6);assert.ok(state.ghostHeight>.08&&state.ghostHeight<.11);
  const held=state.exposure;
  for(let i=0;i<Math.round(held*BOARD.length*hz/5)+2;i++)stepLipCarve(state,input(-5),dt);
  assert.equal(state.active,false);assert.equal(state.contact,'face');assert.ok(state.exposure<.01,'inward travel consumes the extension');
  traces.push({hz,held,after:state.exposure});
 }
 t.diagnostic(JSON.stringify(traces));
 assert.ok(Math.abs(traces[0].held-traces[1].held)<.01,'60/120Hz exposure is stable');
});

test('outer support boundary stays bounded and recoverable instead of wiping out',()=>{
 const state=createLipCarveState();
 for(let i=0;i<20&&!state.overrun;i++)stepLipCarve(state,input(10),1/60);
 assert.equal(state.overrun,true);assert.equal(state.active,true);assert.equal(state.contact,'partial');
 assert.ok(state.support>0);
 for(let i=0;i<100;i++)stepLipCarve(state,input(10),1/60);
 assert.equal(state.exposure,LIP_MAX_EXPOSURE,'holding outward cannot expand the invisible surface');
 assert.equal(state.exposure,LIP_MAX_EXPOSURE);assert.equal(state.edgeU,FACE_MAX);
});

test('partial lip contact uses the real board station and bounded virtual tangent support',t=>{
 const c=faceContact(24,.28,12,ridingDefaults),forward=c.along.clone(),side=new Vector3().crossVectors(forward,c.normal).normalize();
 const orientation=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward,c.normal,side));
 const state=createLipCarveState();for(let i=0;i<10;i++)stepLipCarve(state,input(3),1/60);
 const base=planingBoardContact(c,orientation,12,ridingDefaults,.8);
 const lip=planingBoardContact(c,orientation,12,ridingDefaults,.8,undefined,state);
 t.diagnostic(JSON.stringify({exposure:state.exposure,support:lip.support,ghostRise:lip.ghostRise,station:lip.supportedStation,baseLift:base.lift,lipLift:lip.lift,railGap:lip.railGap,noseGap:lip.noseGap}));
 assert.equal(lip.support, state.support);assert.ok(lip.exposure>0);
 assert.ok(lip.supportedStation<-.28,'wet station moves toward the measured tail footprint');
 assert.ok(lip.ghostRise>=0&&lip.ghostRise<=.15*4.5,'virtual support stays within 15% local face height');
 assert.ok(lip.noseGap>.003&&lip.railGap<.02,'nose clears while the partial rail remains near water');
});

test('real Square and Circle controls clear the lip and return at 60/120 Hz without the old edge redirect',async t=>{
 const {startDynamicRide,stepDynamicRide}=await import('./surf-dynamics');
 const {createSurfClock,SURF_STEP}=await import('./surf-motion');
 const results=[];
 for(const mode of ['square','circle'])for(const hz of [60,120]){
  const m=startDynamicRide(30,ridingDefaults);m.x+=10;m.u=.276;
  m.heading=m.course=mode==='square'?.6:.35;m.speed=12;
  m.velocityAlong=12*Math.cos(m.heading);m.velocityAcross=12*Math.sin(m.heading);
  const clock=createSurfClock();
  let entered=false,returned=false,max=0,maxHeight=0,prior=0,maxStep=0;
  for(let i=0;i<hz*1.2&&!m.reason;i++)clock.advance(1/hz,()=>{
   const held=m.age<.65;
   stepDynamicRide(m,held?-.6:.4,SURF_STEP,30+m.age,ridingDefaults,.7,.6,mode==='square'&&held?1:0,mode==='circle'&&held?1:0,0,undefined,undefined,held);
   entered ||= m.lipCarve.active;returned ||= entered&&!m.lipCarve.active;
   max=Math.max(max,m.lipCarve.exposure);maxHeight=Math.max(maxHeight,m.lipCarve.ghostHeight);
   maxStep=Math.max(maxStep,Math.abs(m.lipCarve.exposure-prior)*BOARD.length);prior=m.lipCarve.exposure;
   // An over-committed Square carve now blasts (tail flair 'blast'), which rides
   // the crest line itself (FACE_MAX = 2/7), still never the folded roof.
   assert.ok(m.u<=(m.tailFlair.mode==='blast'&&m.tailFlair.phase!=='idle'?2/7+1e-9:.28),'never sample the folded roof');
  });
  assert.ok(entered&&returned,`${mode}/${hz} real controls must enter and return`);
  assert.equal(m.reason,'');assert.ok(max>.1);assert.ok(maxHeight<=.150001);
  assert.ok(maxStep<.12,`continuous extension travel: ${maxStep}`);
  results.push({mode,hz,max,maxHeight,maxStep});
 }
 t.diagnostic(JSON.stringify(results));
 for(const mode of ['square','circle']){
  const pair=results.filter(r=>r.mode===mode);
  assert.ok(Math.abs(pair[0].max-pair[1].max)<.035,'similar physical extent across frame rates');
 }
});

test('other inputs, aerial state and disabled bullet time cannot initiate ghost support',()=>{
 for(const overrides of [{power:0,grab:0},{lipExtension:false},{grounded:false}]){
  const state=createLipCarveState();
  for(let i=0;i<10;i++)stepLipCarve(state,{...input(3),...overrides},1/60);
  assert.equal(state.active,false);assert.equal(state.exposure,0);
 }
 const returning=createLipCarveState();
 for(let i=0;i<10;i++)stepLipCarve(returning,input(3),1/60);
 const before=returning.exposure;
 stepLipCarve(returning,{...input(-3),power:0,lipExtension:false},1/120);
 assert.ok(returning.active&&returning.exposure>0&&returning.exposure<before,'release consumes travel, never teleports back');
});

test('committed apex turns reach the extension boundary without an automatic wipeout and recover on release',async()=>{
 const {startDynamicRide,stepDynamicRide}=await import('./surf-dynamics');
 for(const mode of ['square','circle'])for(const heading of [.6,.9]){
  const m=startDynamicRide(30,ridingDefaults);m.x+=10;m.u=.276;
  m.heading=m.course=heading;m.speed=12;
  m.velocityAlong=12*Math.cos(heading);m.velocityAcross=12*Math.sin(heading);
  let entered=false,returned=false,maxExposure=0;
  for(let i=0;i<240;i++){
   const held=m.age<.65;
   stepDynamicRide(m,held?-.6:.4,1/120,30+m.age,ridingDefaults,.7,.6,mode==='square'&&held?1:0,mode==='circle'&&held?1:0,0,undefined,{stall:0,armDrag:0},held);
   entered ||= m.lipCarve.active;returned ||= entered&&!m.lipCarve.active;
   maxExposure=Math.max(maxExposure,m.lipCarve.exposure);
   assert.equal(m.reason,'',`${mode}, heading ${heading}, at ${m.age}s: apex must remain recoverable`);
  }
  assert.ok(entered&&returned,`${mode}/${heading} must return to the real face`);
  assert.ok(maxExposure>.1);assert.ok(m.u<.28);
 }
});
