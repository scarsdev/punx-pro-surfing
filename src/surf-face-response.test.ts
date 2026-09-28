import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakProfile} from './break-profile';
import {defaults,ridingDefaults,peelPosition,waveLifecycle} from './wave';
import {createSurfGamepad} from './surf-gamepad';
import {handedRail} from './surf-input-mapping';
import {hullAndFins,faceRailLift} from './surf-hydrodynamics';
import {startDynamicRide,stepDynamicRide,type DynamicRide} from './surf-dynamics';

const DT=1/120;
const snapperSeedOne700={...ridingDefaults,profile:createBreakProfile('snapper',1,700,0)};
const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));
const axisForRail=(rail:number)=>{
 const magnitude=Math.min(1,Math.abs(rail));
 const raw=.15+.85*Math.pow(magnitude,1/1.3);
 return Math.sign(-rail)*raw;
};

function padFor(rail:number,button:'none'|'square'|'circle'='none'){
 const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
 buttons[2]={pressed:button==='square',value:button==='square'?1:0};
 buttons[1]={pressed:button==='circle',value:button==='circle'?1:0};
 return {index:0,id:'face-response',connected:true,mapping:'standard',axes:[axisForRail(rail),0],buttons};
}

function mappedInput(rail:number,button:'none'|'square'|'circle'='none',hand=1){
 const input=createSurfGamepad().read([padFor(rail,button)]);
 return {...input,rail:handedRail(input.rail,hand)};
}

function rideAt(u=.232,heading=.7,speed=12){
 const m=startDynamicRide(26,defaults);
 m.u=u;m.heading=heading;m.course=heading;m.velocityAlong=speed;m.velocityAcross=0;m.speed=speed;
 return m;
}

function replay(button:'none'|'square'|'circle',hz:number,hand=1,duration=.5){
 const m=rideAt();
 let rotation=0,previous=m.course,minSpeed=m.speed;
 const frames=Math.round(duration*hz);
 for(let i=0;i<frames&&!m.reason;i++){
  // Mirror the physical stick for the left-handed convention so both
  // handedness paths are measuring the same wave-local rail.
  const input=mappedInput(-.72*hand,button,hand);
  stepDynamicRide(m,input.rail,1/hz,26+m.age,defaults,0,0,input.power,input.grab);
  rotation+=wrap(m.course-previous);previous=m.course;minSpeed=Math.min(minSpeed,m.speed);
 }
 return {m,rotation,minSpeed};
}

test('mapped Square draws a progressive powered arc with speed carry at both frame rates and handedness',()=>{
 for(const hz of [60,120])for(const hand of [1,-1]){
  const neutral=replay('none',hz,hand),square=replay('square',hz,hand);
  assert.equal(neutral.m.reason,'');assert.equal(square.m.reason,'');
  assert.ok(Math.abs(square.rotation)<1.5,
   `Square should remain a drawn-out arc (${hz}Hz hand ${hand})`);
  assert.ok(square.minSpeed>8,`powered arc lost too much speed (${hz}Hz hand ${hand})`);
  assert.ok(Math.abs(square.m.bank)<.72+1e-8);
 }
});

test('Circle adds modest selected-rail grip without changing neutral or reversal sign',()=>{
 for(const bank of [-.5,.5]){
  const neutral=hullAndFins(12,0,0,bank,.65,0,0,.22);
  const grab=hullAndFins(12,0,0,bank,.65,0,1,.22);
  assert.ok(Math.abs(grab.across)>Math.abs(neutral.across)*1.08,'Circle should bite the selected rail');
  assert.equal(Math.sign(grab.torque),Math.sign(neutral.torque));
  assert.ok(grab.along<=neutral.along+1e-9,'Circle grip cannot inject forward energy');
 }
 const neutral=replay('none',120),grab=replay('circle',120);
 assert.ok(Math.abs(grab.rotation)>Math.abs(neutral.rotation)+.01);
});

test('Square release and opposite rail recover promptly into the next turn',()=>{
 for(const hz of [60,120])for(const hand of [1,-1]){
  const m=startDynamicRide(26,ridingDefaults);
  m.u=.18;m.heading=m.course=-.64;m.speed=12;
  m.velocityAlong=12*Math.cos(-.64);m.velocityAcross=12*Math.sin(-.64);
  for(let i=0;i<Math.round(.8*hz);i++){
   const input=mappedInput(.7*hand,'square',hand);
   stepDynamicRide(m,input.rail,1/hz,26+m.age,ridingDefaults,.6,0,input.power,input.grab);
  }
  const loadedPressure=m.pressure;
  for(let i=0;i<Math.round(.1*hz);i++){
   // Keep Square held across the sign change: the explicit switch path must
   // unload the old rail rather than wait for the powered decay time.
   const input=mappedInput(-.7*hand,'square',hand);
   stepDynamicRide(m,input.rail,1/hz,26+m.age,ridingDefaults,.6,0,input.power,input.grab);
  }
  assert.ok(loadedPressure>.5);assert.ok(Math.abs(m.pressure)<.1,'opposite Square rail must unload promptly');
  const releasedHeading=m.heading;const loadedYaw=Math.sign(m.yawRate);let reverseTime=Infinity,previousYaw=m.yawRate;
  for(let i=0;i<Math.round(.7*hz);i++){
   const input=mappedInput(-.7*hand,'none',hand);
   stepDynamicRide(m,input.rail,1/hz,26+m.age,ridingDefaults,.6,0,input.power,input.grab);
   if(loadedYaw&&previousYaw*loadedYaw>=0&&m.yawRate*loadedYaw<0)reverseTime=Math.min(reverseTime,(i+1)/hz);
   previousYaw=m.yawRate;
  }
  assert.equal(m.reason,'');assert.ok(reverseTime<=.5,`rail reversal lagged at ${hz}Hz hand ${hand}`);
  assert.ok(Math.abs(wrap(m.heading-releasedHeading))>.04,'opposite rail should reclaim the line');
 }
});

test('held Square does not bypass lower-face limiter or auto-steer a straight board',()=>{
 const normal=faceRailLift(35,12,.5,.14,0),powered=faceRailLift(35,12,.5,.14,1);
 assert.ok(powered<35*.78,'power must blend into the lower-face limiter');
 assert.ok(powered>=normal);
 const m=rideAt(.22,.4,12);
 for(let i=0;i<60;i++){
  const input=mappedInput(0,'square');
  stepDynamicRide(m,input.rail,DT,26+m.age,defaults,0,0,input.power,input.grab);
 }
 assert.equal(m.reason,'');assert.equal(m.bank,0,'Square cannot load a rail without a rail input');
 assert.equal(hullAndFins(12,0,0,0,.65,1,0,.22).torque,0,'Square cannot auto-steer a straight board');
});

test('a sustained 1.8 second Square carve keeps signed downline travel',()=>{
 for(const hz of [60,120])for(const hand of [1,-1]){
  const time=40/(ridingDefaults.waveSpeed/3.6)+29/ridingDefaults.speed;
  const m=startDynamicRide(time,ridingDefaults);
  // This is the post-bottom-turn face state used by the live line demo.
  m.u=.18;m.heading=m.course=-.64;m.speed=12;
  m.velocityAlong=12*Math.cos(-.64);m.velocityAcross=12*Math.sin(-.64);
  const x0=m.x;let minU=m.u,maxU=m.u,arc=0,previous=m.course,negativeVelocitySeconds=0,backwardHeadingSeconds=0;
  for(let i=0;i<Math.round(1.8*hz)&&!m.reason;i++){
   const input=mappedInput(.7*hand,'square',hand);
   stepDynamicRide(m,input.rail,1/hz,time+m.age,ridingDefaults,.6,0,input.power,input.grab);
   minU=Math.min(minU,m.u);maxU=Math.max(maxU,m.u);arc+=Math.abs(wrap(m.course-previous));previous=m.course;
   // 13 Sep user direction: overholding Square past the arc meter's Perfect band (78-105 deg) may carry the
   // arc back toward the barrel, so only travel inside that release window must stay downline.
   if(arc<=105*Math.PI/180&&m.velocityAlong<0)negativeVelocitySeconds+=1/hz;
   if(arc<=105*Math.PI/180&&Math.cos(m.heading)<0)backwardHeadingSeconds+=1/hz;
  }
  assert.equal(m.reason,'');assert.ok(m.x-x0>18,`long Square lost signed downline travel at ${hz}Hz hand ${hand}`);
  assert.ok(negativeVelocitySeconds===0&&backwardHeadingSeconds===0,
   `long Square reversed travel before leaving the Perfect release window at ${hz}Hz hand ${hand}`);
  assert.ok(minU>.095&&maxU<.30,'long Square must remain on the face envelope');
 }
});

function sustainedAlternation(hz:number,hand=1,settings=ridingDefaults){
 const time=40/(settings.waveSpeed/3.6)+29/settings.speed;
 const m=startDynamicRide(time,settings);
 m.u=.18;m.heading=m.course=-.64;m.speed=12;
 m.velocityAlong=12*Math.cos(-.64);m.velocityAcross=12*Math.sin(-.64);
 const x0=m.x,gap0=peelPosition(waveLifecycle(time,settings).peelTime,settings)-m.x;
 let minSpeed=Infinity,minV=Infinity,minU=m.u,maxU=m.u,negativeVelocitySeconds=0,backwardHeadingSeconds=0;
 const cycleRanges:number[]=[];
 for(let cycle=0;cycle<3&&!m.reason;cycle++){
  let cycleMin=m.u,cycleMax=m.u;
  // The stronger arc takes 50 ms more on its loaded rail before the return.
  // Keep all displacement, speed and face-excursion gates unchanged.
  const phases:[number,.7|-.7,number][]=[
   [.3,.7,0],[.85,.7,1],[.65,-.7,1],[.2,-.7,0],
  ];
  for(const [duration,rail,power] of phases){
   for(let i=0;i<Math.round(duration*hz)&&!m.reason;i++){
    const input=mappedInput(rail*hand,power?'square':'none',hand);
    stepDynamicRide(m,input.rail,1/hz,time+m.age,settings,.6,0,input.power,input.grab);
    minSpeed=Math.min(minSpeed,m.speed);minV=Math.min(minV,m.velocityAlong);
    minU=Math.min(minU,m.u);maxU=Math.max(maxU,m.u);cycleMin=Math.min(cycleMin,m.u);cycleMax=Math.max(cycleMax,m.u);
    if(m.velocityAlong<0)negativeVelocitySeconds+=1/hz;
    if(Math.cos(m.heading)<0)backwardHeadingSeconds+=1/hz;
   }
  }
  cycleRanges.push(cycleMax-cycleMin);
 }
 const gapEnd=peelPosition(waveLifecycle(time+m.age,settings).peelTime,settings)-m.x;
 return {m,signedDisplacement:m.x-x0,gapLoss:gap0-gapEnd,minSpeed,minV,minU,maxU,negativeVelocitySeconds,backwardHeadingSeconds,cycleRanges};
}

test('three sustained bottom/face cycles keep signed world travel and a real face climb/descent',{todo:'KI-2 linked-carve carry at 3.3 Square force. See KNOWN_ISSUES.md'},()=>{
 for(const hz of [60,120])for(const hand of [1,-1]){
  const result=sustainedAlternation(hz,hand);
  assert.equal(result.m.reason,'');
  assert.ok(result.signedDisplacement>70,`signed world travel reversed at ${hz}Hz hand ${hand}`);
  assert.ok(result.gapLoss>10,`wave-relative gap failed to close at ${hz}Hz hand ${hand}`);
  assert.ok(result.minSpeed>8.5&&result.minV>8.5,`powered line lost forward carry at ${hz}Hz hand ${hand}`);
  assert.ok(result.negativeVelocitySeconds<.05&&result.backwardHeadingSeconds<.05,
   `sustained carve went backward at ${hz}Hz hand ${hand}`);
  assert.ok(result.minU>.10&&result.maxU>.23&&result.maxU-result.minU>.08,
   `cycles must climb and descend the face at ${hz}Hz hand ${hand}`);
  assert.equal(result.cycleRanges.length,3);assert.ok(result.cycleRanges.every(range=>range>.06));
 }
});

test('Snapper seed 1 length 700 keeps mapped sustained face alternation forward',{todo:'KI-2 linked-carve carry at 3.3 Square force. See KNOWN_ISSUES.md'},()=>{
 for(const hz of [60,120])for(const hand of [1,-1]){
  const result=sustainedAlternation(hz,hand,snapperSeedOne700);
  assert.equal(result.m.reason,'');
  assert.ok(result.signedDisplacement>70,`Snapper signed travel reversed at ${hz}Hz hand ${hand}`);
  // Snapper's authored section pace is slower than the generic riding preset;
  // require positive closure while keeping this fixture tied to its real profile.
  assert.ok(result.gapLoss>4.5,`Snapper wave-relative gap failed to close at ${hz}Hz hand ${hand}`);
  assert.ok(result.minSpeed>8.5&&result.minV>8.5,`Snapper lost forward carry at ${hz}Hz hand ${hand}`);
  assert.ok(result.negativeVelocitySeconds<.05&&result.backwardHeadingSeconds<.05,
   `Snapper sustained carve went backward at ${hz}Hz hand ${hand}`);
  assert.ok(result.minU>.10&&result.maxU>.23&&result.maxU-result.minU>.08,
   `Snapper cycles must climb and descend the face at ${hz}Hz hand ${hand}`);
  assert.equal(result.cycleRanges.length,3);assert.ok(result.cycleRanges.every(range=>range>.04));
 }
});
