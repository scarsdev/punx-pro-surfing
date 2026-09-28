import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfScoring,type TrickScore} from './surf-scoring';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createBreakProfile} from './break-profile';
import {ridingDefaults} from './wave';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {airSequenceDemoInput} from './surf-air-sequence-demo';
import type {AirTrickId} from './surf-air-tricks';
import {createLandingImpactTracker,landingRotation,landingImpactFrame,LANDING_ROTATIONS,LANDING_IMPACTS} from './surf-landing-impact';
const score=(rotation=900,overrides:Partial<TrickScore>={}):TrickScore=>({id:1,kind:'air',name:'Air',points:5000,quality:1,tier:4,rating:'wow dawg',status:'banked',duration:4,held:0,rotation,landingAngle:0,detail:'Clean landing',...overrides});
test('only a successfully banked air qualifies, at completed rotation thresholds',()=>{
 for(const degrees of LANDING_ROTATIONS)assert.equal(landingRotation(score(degrees)),degrees);
 for(const status of ['building','bailed'] as const)assert.equal(landingRotation(score(1440,{status})),null);
 for(const kind of ['turn','barrel'] as const)assert.equal(landingRotation(score(1440,{kind})),null);
 assert.equal(landingRotation(score(1440,{points:0})),null);
 for(const degrees of [0,540,720,899.99,NaN,Infinity])assert.equal(landingRotation(score(degrees)),null);
 assert.equal(landingRotation(score(1240)),null,'Never display a different rotation from the scored value');
 assert.equal(landingRotation(score(1420)),null);
 assert.equal(landingRotation(score(1800)),null,'Do not label an 1800 as a 1440');
 assert.equal(landingRotation(score(-900)),900,'Either spin direction works');
});
test('specials never inflate the horizontal rotation displayed by scoring',()=>{
 for(const id of ['mctwist','backflip','madonna','christ'] as const){
  const moves=[{kind:'special' as const,id,turns:1 as const,timing:'clean' as const}];
  assert.equal(landingRotation(score(540,{moves})),null,`${id} + 540 is not a 900/1080`);
  for(const rotation of LANDING_ROTATIONS)assert.equal(landingRotation(score(rotation,{moves})),rotation);
 }
 assert.equal(landingRotation(score(0,{moves:Array.from({length:4},()=>({kind:'special',id:'backflip',turns:1,timing:'clean'}))})),null);
});
test('one celebration per banked landing, never again for ride-out points; restart re-arms IDs',()=>{
 const tracker=createLandingImpactTracker();
 assert.equal(tracker.consume(score(900,{status:'building'})),null);
 assert.equal(tracker.consume(score()),900);
 assert.equal(tracker.consume(score(900,{points:6000,rideOutBonus:1000})),null);
 assert.equal(tracker.consume(score(1440,{id:2})),1440);
 assert.equal(tracker.consume(score()),null,'An older score cannot be replayed');
 assert.equal(tracker.consume(score(1440,{id:3,status:'bailed'})),null);
 tracker.reset();assert.equal(tracker.consume(score()),900);
});
test('all bursts finish before the two-second replay cut; reduced motion removes shake and zoom',()=>{
 let previousShake=0,previousPower=0;
 for(const degrees of LANDING_ROTATIONS){
  const config=LANDING_IMPACTS[degrees];
  assert.ok(config.duration<2);assert.ok(config.shake>previousShake);assert.ok(config.power>previousPower);
  previousShake=config.shake;previousPower=config.power;
  assert.ok(landingImpactFrame(degrees,.2).active);
  assert.equal(landingImpactFrame(degrees,config.duration).active,false);
  assert.equal(landingImpactFrame(degrees,config.duration).opacity,0);
  for(const t of [0,.1,.5,1,10]){
   const frame=landingImpactFrame(degrees,t,true);
   assert.equal(frame.x,0);assert.equal(frame.y,0);assert.equal(frame.scale,1);assert.equal(frame.worldScale,1);
  }
 }
});
test('real linked Super Air flips do not manufacture a spin celebration',()=>{
 const sequences:AirTrickId[][]=[['mctwist','backflip'],['mctwist','mctwist'],['mctwist','mctwist','madonna'],['backflip','backflip','backflip','backflip']];
 for(const ids of sequences){
  const settings={...ridingDefaults,profile:createBreakProfile('cloudbreak')},setup=superAirPracticeSetup(settings)!;
  const m=startDynamicRide(setup.time,settings);Object.assign(m,setup);m.aerial.superAirReady=true;
  const scoring=createSurfScoring(),tracker=createLandingImpactTracker(),calls:number[]=[];
  for(let i=0;i<420&&!m.reason;i++){
   const input=airSequenceDemoInput({specials:ids.map(id=>({id,turns:1}))},m.aerial);
   stepDynamicRide(m,0,1/60,setup.time+m.age,settings,0,0,0,0,0,{catchMode:'auto',held:superAirDemoHeld(m),...input},{stall:0,armDrag:0});
   scoring.step(m,1/60);const call=tracker.consume(scoring.last);
   if(call){assert.ok(m.aerial.landings>0,'Never celebrate in flight');calls.push(call);}
   if(m.aerial.landings&&m.aerial.phase==='grounded')break;
  }
  assert.ok(m.aerial.landings>0);assert.equal(scoring.last?.status,'banked');
  assert.equal(scoring.last?.rotation,0);assert.deepEqual(calls,[],ids.join(' + '));
 }
});


test('scoring, combo labels and impact use the same banked rotation across consecutive airs',()=>{
 const m=startDynamicRide(60,ridingDefaults),scoring=createSurfScoring(),tracker=createLandingImpactTracker();
 m.aerial.trick.catchMode='auto';
 for(const rotation of [540,900,720,1080,1260,1440]){
  m.aerial.phase='flight';m.aerial.height=4;m.aerial.scoringSpin=rotation*Math.PI/180;
  m.aerial.trick.id='mctwist';m.aerial.trick.phase='caught';
  m.aerial.moves=[{kind:'special',id:'mctwist',turns:1,timing:'clean'}];
  m.age+=1/60;scoring.step(m,1/60);
  assert.equal(tracker.consume(scoring.active),null);
  m.aerial.phase='landing';m.aerial.landingAngle=0;m.aerial.impact=4;
  m.age+=1/60;scoring.step(m,1/60);
  const landed=scoring.last!;
  assert.equal(landed.status,'banked');assert.equal(landed.rotation,rotation);
  assert.ok(scoring.combo.moves.at(-1)?.endsWith(`${rotation}°`));
  assert.equal(tracker.consume(landed),rotation>=900?rotation:null);
  assert.equal(tracker.consume({...landed,points:landed.points+100,rideOutBonus:100}),null);
 }
});
