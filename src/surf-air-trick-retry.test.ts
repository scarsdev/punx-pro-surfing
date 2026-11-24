import {isExitAir,airTrickBinding,airTrickKeyboardKeys,keyboardAirTrick as mappedKeyboard} from './surf-air-tricks';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion} from 'three';
import {AIR_TRICKS,isExtensionAir,airTrickLastChance,airTrickReady,airTrickTimingValue,createAirTrick,stepAirTrick,type AirTrickId,type AirTrickInput,type AirTrickState} from './surf-air-tricks';
import {airTrickCue,paintAirTrickMeter} from './surf-air-trick-cue';
import {airTrickRotation} from './surf-air-trick-transform';
import {airTrickPoseAmount} from './surf-air-trick-pose';
import {createBreakProfile} from './break-profile';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createSurfScoring,type TrickScore} from './surf-scoring';
import {superAirDemoHeld,superAirPracticeSetup} from './surf-super-air-practice';
import {defaults,ridingDefaults} from './wave';
import {createSurfGamepad} from './surf-gamepad';
import {isAirborne} from './surf-aerial';
import {setSuperAirGrade} from './surf-super-air';
// (Multi-flip and linked-special super airs: the pro grade's long flight, surf-super-air.ts SUPER_AIR_GRADES, kept for the
// unlock to come; a learner's flies 1.5x an ordinary air.)
setSuperAirGrade('pro');

const dt=1/120,full=2*Math.PI;
const release:AirTrickInput={held:false,id:null};
// (Exits, never land: they end the ride on purpose; surf-auto-air.test.ts covers them.)
const ids=(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(id=>!isExitAir(id));
function tick(t:AirTrickState,input=release,step=dt,time=5,height=5){stepAirTrick(t,input,step,1,height,false,time);}
function miss(id:AirTrickId='backflip',degrees=90){
 const t=createAirTrick(true,'manual');
 Object.assign(t,{id,phase:'executing',rotation:degrees*Math.PI/180,heldTime:.18,weight:1});
 tick(t);assert.equal(t.phase,'failed');return t;
}
function catchIt(t:AirTrickState){
 while(airTrickTimingValue(t)<335)tick(t);
 tick(t,{id:null,held:true});assert.equal(t.phase,'recovering');
 tick(t,release,.24);assert.equal(t.phase,'caught');
}

test('last chance: immediate right-to-left rebound with mirrored catch bands, continuous pose and no automatic catch',()=>{
 for(const id of ids)for(const degrees of isExtensionAir(id)?[0]:[90,179,225,450]){
  const t=miss(id,degrees),q=airTrickRotation(t);
  assert.equal(t.rotation,degrees*Math.PI/180,'no orientation teleport on release');
  assert.equal(airTrickCue(t).progress,1);assert.equal(airTrickCue(t).stage,'retry');
  assert.equal(airTrickLastChance(t),true);assert.equal(airTrickReady(t),false);
  const properties=new Map<string,string>(),attributes=new Map<string,string>();
  const meter={style:{setProperty:(k:string,v:string)=>properties.set(k,v)},dataset:{},setAttribute:(k:string,v:string)=>attributes.set(k,v)} as unknown as HTMLElement;
  paintAirTrickMeter(meter,t);
  assert.equal(properties.get('--catch-progress'),'100%');assert.equal(attributes.get('aria-valuenow'),'0');
  assert.equal(meter.dataset.direction,'reverse');
  assert.ok(parseFloat(properties.get('--clean-start')!)<6);
  assert.ok(parseFloat(properties.get('--perfect-start')!)<12);
  let previous=q,previousAmount=airTrickPoseAmount(t);
  let previousProgress=1;
  for(let frame=0;frame<200&&airTrickTimingValue(t)<335;frame++){
   tick(t);const next=airTrickRotation(t),amount=airTrickPoseAmount(t);
   assert.ok(previous.angleTo(next)<.8,'bounded frame-to-frame recovery');
   assert.ok(Number.isFinite(amount)&&Math.abs(amount-previousAmount)<.2,'no pose snap');
   previous=next;previousAmount=amount;
   assert.equal(airTrickReady(t),false,'neutral recovery is not a scored catch');
   assert.deepEqual(t.completed,[]);assert.equal(t.timing,undefined);
   assert.ok(airTrickCue(t).progress<previousProgress,'needle runs automatically on the very next frame');
   previousProgress=airTrickCue(t).progress;
  }
  assert.equal(t.phase,'retry');assert.equal(t.weight,0);
  assert.ok(airTrickRotation(t).angleTo(new Quaternion())<1e-8);
  assert.match(airTrickCue(t).label,/PRESS [□△] NOW/);
  const before=t.rotation;catchIt(t);
  assert.equal(t.completed?.length,1);assert.equal(t.weight,0);
  assert.ok(Math.abs(t.rotation-before)<.01);
 }
});

test('last chance: a second click judges the return sweep; holding or clicking early cannot auto-save',()=>{
 for(const multi of [false,true]){
  const t=miss();t.multi=multi;
  for(let i=0;i<100;i++)tick(t,{id:'backflip',held:true});
  assert.equal(t.phase,'failed');assert.equal(t.retryUsed,true);
  for(let i=0;i<100;i++){tick(t);tick(t,{id:'rodeo',held:true});}
  assert.equal(t.phase,'failed','no unlimited fumble/reset spam');assert.deepEqual(t.completed,[]);
 }
 const t=miss();catchIt(t);
 assert.equal(airTrickLastChance(t),false);tick(t,{id:'shoveit',held:true});
 assert.equal(t.id,'backflip');assert.equal(t.completed?.length,1);
 assert.equal(createAirTrick(false,'manual').retryUsed,undefined,'next flight replenishes retry');
});

test('last chance: offer requires return-sweep time plus a physical catch, with grace respected',()=>{
 for(const id of ids)for(const grace of [false,true]){
  const rotation=isExtensionAir(id)?0:310*Math.PI/180;
  const duration=.48/(grace?.9:1),required=duration*(320/360)+.24;
  for(const [time,allowed] of [[required-1e-6,false],[required,true],[NaN,false]] as const){
   const t=createAirTrick(true,'manual');
   Object.assign(t,{id,phase:'executing',rotation,heldTime:.30,weight:1,mermaidGrace:grace});
   stepAirTrick(t,release,dt,1,5,grace,time);
   assert.equal(!!t.retryReset,allowed);assert.equal(airTrickLastChance(t),allowed);
   if(allowed)assert.equal(t.retryReset?.duration,duration);
   else assert.match(t.message,/No airtime/);
  }
 }
});

test('last chance: pause freezes reset and completed history survives until a real second catch',()=>{
 const t=miss();t.multi=true;t.completed=[{id:'shoveit',turns:2,timing:'sloppy'}];
 for(const invalid of [0,-1,NaN,Infinity]){const before=structuredClone(t);tick(t,release,invalid);assert.deepEqual(t,before);}
 tick(t);assert.deepEqual(t.completed,[{id:'shoveit',turns:2,timing:'sloppy'}]);
 catchIt(t);
 assert.deepEqual(t.completed,[{id:'shoveit',turns:2,timing:'sloppy'},{id:'backflip',turns:1,timing:'clean'}]);
});

test('last chance: return-sweep click retains clean, sloppy and perfect grades with a frozen needle',()=>{
 for(const [value,grade] of [[319,null],[320,'sloppy'],[340,'clean'],[360,'perfect'],[390,'sloppy'],[401,null]] as const){
  const t=miss(),reset=t.retryReset!;
  reset.elapsed=(value-1)/360*reset.duration;
  tick(t,{held:true,id:null},reset.duration/360);
  assert.equal(t.phase,grade?'recovering':'failed');assert.equal(t.timing,grade??undefined);
  const frozen=airTrickCue(t).progress;
  for(let i=0;i<40;i++)tick(t);
  assert.equal(airTrickCue(t).progress,frozen);
  assert.equal(t.completed?.length,grade?1:0);
 }
});

/** Full launches and catches use real DualSense inputs at the physics boundary.
 * A prior completed-turn fixture exercises the combo observer, not flight. */
function fly(id:AirTrickId,breakId:'cloudbreak'|'jbay',hz=120,mode:'retry'|'second-miss'|'none'|'late'='retry',normal=false){
 const s=normal?defaults:{...ridingDefaults,profile:createBreakProfile(breakId)};
 const setup=normal?{time:26.125,x:startDynamicRide(26.125,s).x,u:.202,speed:8.8,heading:1.05,course:1.05,velocityAlong:8.8*Math.cos(1.05),velocityAcross:8.8*Math.sin(1.05)}:superAirPracticeSetup(s,24)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.trick.catchMode='manual';
 // Super-air practice fills the Flowmeter (main.ts); since Flowmeter gating superAirReady defaults to false.
 m.aerial.superAirReady=!normal;
 const score=createSurfScoring(),events:TrickScore[]=[],trace:number[][]=[];
 const prior=startDynamicRide(setup.time,s);
 // (A face carve to open the combo: a bottom turn is the join between moves, not a move.)
 Object.assign(prior,{u:.2,bank:.5,pressure:.8,speed:12,heading:0,course:0});
 for(let i=0;i<140;i++){prior.age+=dt;prior.heading=prior.course+=.012;score.step(prior,dt);}
 prior.pressure=0;for(let i=0;i<20;i++){prior.age+=dt;score.step(prior,dt);}
 const bankedBefore=score.total;assert.ok(bankedBefore>0);assert.equal(score.combo.count,1);
 const pad={index:0,id:'DualSense last chance',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const reader=createSurfGamepad({chords:true}),binding=airTrickBinding(id);
 let launched=false,missed=false,retried=false,landedAt:number|undefined,bankedAt:number|undefined;
 for(let frame=0;frame<hz*8&&!m.reason&&!events.some(e=>e.kind==='air');frame++){
  const a=m.aerial,t=a.trick;
  let held=false;
  if(t.phase==='idle'&&a.flightTime>(mode==='late'?3.1:.20)&&a.height>.8)held=true;
  else if(t.phase==='retry'&&mode!=='none')held=mode==='second-miss'||airTrickTimingValue(t)>=340;
  else if(t.phase==='executing')held=isExtensionAir(id)?t.heldTime<.30:t.rotation<310*Math.PI/180;
  pad.buttons[0].pressed=normal?a.landings===0&&a.phase==='grounded'&&m.u<.234:superAirDemoHeld(m);
  pad.buttons[2].pressed=held&&(binding?.family==='square'||binding?.family==='square-triangle');pad.buttons[3].pressed=held&&(binding?.family==='triangle'||binding?.family==='circle-triangle'||binding?.family==='square-triangle');
  // (The chord airs: two-button chords, ○ + △ and ✕ + ○.)
  pad.buttons[1].pressed=held&&(binding?.family==='circle-triangle'||binding?.family==='cross-circle');if(held&&binding?.family==='cross-circle')pad.buttons[0].pressed=true;pad.axes=held&&binding&&t.phase!=='retry'?[binding.x,binding.y,0,0]:[0,0,0,0];
  const mapped=reader.read([pad],true,isAirborne(a));
  if(!binding)mapped.trick=mappedKeyboard(new Set(held?airTrickKeyboardKeys(id):[]));
  stepDynamicRide(m,mapped.rail,1/hz,setup.time+m.age,s,0,0,mapped.power,0,0,{held:mapped.aerial,trick:mapped.trick},{stall:0,armDrag:0});
  const e=score.step({...m,age:m.age+prior.age},1/hz);events.push(...e);
  if(a.phase==='launch'||a.phase==='flight'){
   launched=true;
   if(a.phase==='flight')trace.push([...a.position,...a.velocity]);
   missed||=t.phase==='failed';retried||=!!t.retryReset;
   assert.equal(score.combo.phase,'linking','a fumble must not break the live combo');
   assert.equal(score.combo.multiplier,1);assert.equal(score.total,bankedBefore);
   assert.equal(e.some(e=>e.status==='bailed'),false);
  }
  if(a.phase==='landing'&&landedAt===undefined)landedAt=m.age;
  if(e.some(e=>e.kind==='air'&&e.status==='banked'))bankedAt=m.age;
 }
 return {m,score,events,trace,launched,missed,retried,landedAt,bankedAt,bankedBefore};
}

for(const id of ids)for(const b of ['cloudbreak','jbay'] as const)for(const hz of [60,120]){
 test(`last chance: ${b} ${id} ${hz}Hz retries and banks only the successful attempt after ride-out`,()=>{
  const f=fly(id,b,hz);
  assert.ok(f.launched&&f.missed&&f.retried);assert.equal(f.m.aerial.trick.phase,'caught');
  assert.equal(f.events.at(-1)?.status,'banked',f.m.aerial.failure);
  assert.equal(f.m.aerial.moves.length,1);assert.equal(f.m.aerial.trick.completed?.length,1);
  assert.ok(f.bankedAt!-f.landedAt!>=.75-1/hz-1e-6);
  assert.equal(f.events.filter(e=>e.kind==='air').length,1);
  assert.equal(f.score.combo.count,2);assert.equal(f.score.combo.multiplier,1.5);
 });
}

test('last chance: ordinary airs can retry too, without granting multi-special permission',()=>{
 for(const id of ids){const f=fly(id,'cloudbreak',120,'retry',true);assert.equal(f.score.last?.status,'banked',id);assert.equal(f.m.aerial.trick.multi,false);assert.equal(f.m.aerial.moves.length,1);}
});

test('last chance: no second catch / insufficient time still bails and breaks combo only at touchdown',()=>{
 for(const mode of ['none','second-miss','late'] as const){
  const f=fly('backflip','cloudbreak',120,mode);
  assert.equal(f.m.aerial.phase,'wipeout');assert.equal(f.score.last?.status,'bailed');
  assert.equal(f.score.combo.phase,'broken');assert.equal(f.score.total,f.bankedBefore);assert.equal(f.m.aerial.moves.length,0);
  if(mode==='late')assert.equal(f.retried,false);
 }
});

test('last chance: reset and retry add neither velocity nor height while airborne',()=>{
 const retry=fly('backflip','cloudbreak'),unretried=fly('backflip','cloudbreak',120,'none');
 assert.ok(retry.trace.length>100&&unretried.trace.length>100);
 // Compare identical flight steps before landing assistance can intentionally
 // distinguish a caught board from an unmade trick approaching the surface.
 assert.deepEqual(retry.trace.slice(0,200),unretried.trace.slice(0,200));
});
