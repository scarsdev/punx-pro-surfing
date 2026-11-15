import test from 'node:test';
import assert from 'node:assert/strict';
import {isExitAir,AUTO_AIR,AIR_TRICKS,CHORD_AIR_SECONDS,airTrickBinding,automaticAirDuration,createAirTrick,selectAirTrick,stepAirTrick,type AirTrickId} from './surf-air-tricks';
import {startDynamicRide as startUnchargedRide,stepDynamicRide} from './surf-dynamics';
import {defaults,ridingDefaults} from './wave';
import {createBreakProfile,type BreakId} from './break-profile';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
import {createSurfScoring,type TrickScore} from './surf-scoring';

for(const hz of [30,60,120])test(`auto input ${hz}Hz: tap, hold, button-first, and early input each catch once`,()=>{
 const dt=1/hz;
 for(const gesture of ['tap','hold','button-first','early'] as const){
  const t=createAirTrick();
  for(let i=0;i<2*hz;i++){
   const age=i*dt;
   const held=gesture==='hold'?true:gesture==='button-first'?age<.13:i===0;
   const input=selectAirTrick(held,0,gesture==='button-first'&&age<.07?0:1);
   stepAirTrick(t,input,dt,gesture==='early'?age:.4+age,gesture==='early'?age*5:3,false,3-age);
  }
  assert.equal(t.phase,'caught',gesture);assert.equal(t.completed?.length,1,gesture);
  assert.equal(t.rotation,Math.PI*2);assert.equal(t.retryUsed,undefined);
 }
});

test('auto input expires instead of storing an indefinite takeoff request; too-late tricks do not spoil a catch',()=>{
 const t=createAirTrick(),dt=1/120;
 for(let i=0;i<120;i++)stepAirTrick(t,{id:'backflip',held:i===0},dt,0,0);
 stepAirTrick(t,{id:null,held:false},dt,.3,2);
 assert.equal(t.phase,'idle');assert.equal(t.queuedTrick,undefined);
 stepAirTrick(t,{id:'backflip',held:true},dt,.4,2,false,.15);
 assert.equal(t.phase,'idle');assert.match(t.message,/Too low/);
});

test('auto speed is independent of stick strength and release timing; manual catches still require release',()=>{
 for(const strength of [.45,1]){
  const t=createAirTrick();for(let i=0;i<120;i++)stepAirTrick(t,{id:'mctwist',held:i<2,strength},1/120,.4+i/120,3);
  assert.equal(t.phase,'caught');assert.equal(t.completed?.length,1);
 }
 const manual=createAirTrick(false,'manual');
 for(let i=0;i<160;i++)stepAirTrick(manual,{id:'backflip',held:true},1/120,.4,3);
 assert.equal(manual.phase,'executing');stepAirTrick(manual,{id:'backflip',held:false},1/120,2,3);
 assert.equal(manual.phase,'failed');
});

test('auto signatures extend while held and release for the landing; buffered second taps chain ordinary airs',()=>{
 const t=createAirTrick();
 for(let i=0;i<96;i++)stepAirTrick(t,{id:'rocket',held:true},1/120,.4+i/120,3,false,1);
 assert.equal(t.phase,'executing');
 for(let i=0;i<20;i++)stepAirTrick(t,{id:'rocket',held:true},1/120,1.3,1,false,.25);
 assert.equal(t.phase,'caught');assert.equal(t.completed?.length,1);
 const chain=createAirTrick();
 for(let i=0;i<160;i++){
  const age=i/120;
  stepAirTrick(chain,{id:i===72?'christ':'varial',held:i===0||i===72},1/120,.4+age,3,false,3-age);
 }
 assert.deepEqual(chain.completed?.map(x=>x.id),['varial','christ']);assert.notEqual(chain.multi,true);
});

// Since the 20 Sep immediate-lip-wipeout pass the falling lip is solid. A 1.05 rad
// launch on the default wave comes down onto it (the same reason Cloudbreak practice
// moved to 1.10). 1.13 rad clears it with margin (1.12-1.15 all land cleanly).
const BASIC_HEADING=1.13;
function fly(id:AirTrickId,breakId:BreakId|'basic',hz:number,gesture:'tap'|'hold'|'prelaunch'|'button-first'='tap',followThrough=true,forcedSpin=0){
 const dt=1/hz,s=breakId==='basic'?defaults:{...ridingDefaults,profile:createBreakProfile(breakId)};
 const setup=breakId==='basic'?{time:26.125,x:startDynamicRide(26.125,s).x,u:.202,speed:8.8,heading:BASIC_HEADING,course:BASIC_HEADING,velocityAlong:8.8*Math.cos(BASIC_HEADING),velocityAcross:8.8*Math.sin(BASIC_HEADING)}:superAirPracticeSetup(s,12)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);if(breakId==='basic')m.aerial.superAirReady=false;
 const scoring=createSurfScoring(),events:TrickScore[]=[];
 const pad:SurfPad={index:0,id:'auto flight',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const reader=createSurfGamepad({chords:true}),binding=airTrickBinding(id)!;
 let fired=false,gestureAge=0,landedAt:number|null=null,bankedAt:number|null=null,bankedPoints=0,peak=0;
 for(let frame=0;frame<hz*6&&!m.reason;frame++){
  const a=m.aerial,inAir=a.phase==='flight'||a.phase==='launch';
  const begin=!fired&&(gesture==='prelaunch'?a.phase==='grounded'&&m.u>=.231:inAir&&a.flightTime>=(gesture==='button-first'?.03:.10));
  if(begin){fired=true;gestureAge=0;}
  const held=fired&&(gesture==='hold'?gestureAge<2:gesture==='button-first'?gestureAge<.14:gestureAge<dt*.5);
  const direction=gesture!=='button-first'||gestureAge>=.07;
  pad.axes=direction?[binding.x,binding.y,0,0]:[0,0,0,0];
  pad.buttons[0].pressed=breakId==='basic'?a.landings===0&&a.phase==='grounded':superAirDemoHeld(m);
  pad.buttons[2].pressed=held&&(binding.family==='square'||binding.family==='square-triangle');pad.buttons[3].pressed=held&&(binding.family==='triangle'||binding.family==='circle-triangle'||binding.family==='square-triangle');
  // (The chord airs: two-button chords, ○ + △ and ✕ + ○.)
  pad.buttons[1].pressed=held&&(binding.family==='circle-triangle'||binding.family==='cross-circle');if(held&&binding.family==='cross-circle')pad.buttons[0].pressed=true;
  const input=reader.read([pad],true,inAir);
  // Grounded approach rail is part of the fixed setup; airborne input is the real mapping.
  stepDynamicRide(m,inAir?input.rail:0,dt,setup.time+m.age,s,0,0,0,0,0,{held:input.aerial,trick:input.trick,grab:input.aerialGrab,spin:forcedSpin&&a.flightTime>.85?forcedSpin:input.airSpin},{stall:0,armDrag:0});
  if(fired)gestureAge+=dt;peak=Math.max(peak,a.height);
  if(a.phase==='landing'&&landedAt===null)landedAt=m.age;
  const emitted=scoring.step(m,dt);events.push(...emitted);
  const bank=emitted.find(e=>e.kind==='air'&&e.status==='banked');if(bank){bankedAt=m.age;bankedPoints=bank.points;}
  if(landedAt!==null&&(!followThrough||m.age-landedAt>.95))break;
 }
 const detail=()=>JSON.stringify({id,breakId,hz,gesture,phase:m.aerial.phase,reason:m.reason,failure:m.aerial.failure,trick:m.aerial.trick,landedAt,bankedAt,score:scoring.last});
 return {m,scoring,events,landedAt,bankedAt,bankedPoints,peak,detail};
}

for(const hz of [30,60,120])for(const id of Object.keys(AIR_TRICKS).filter(id=>AIR_TRICKS[id as AirTrickId].family!=='legacy'&&!isExitAir(id as AirTrickId)) as AirTrickId[]){
 test(`auto flight: basic ${hz}Hz one tap ${id} catches, lands and banks at contact`,()=>{
  const f=fly(id,'basic',hz);
  assert.equal(f.m.aerial.landings,1,f.detail());assert.equal(f.m.aerial.trick.completed?.length,1,f.detail());
  assert.equal(f.bankedAt,f.landedAt,f.detail());assert.ok(f.bankedPoints>0,f.detail());
  assert.equal(f.events.filter(e=>e.kind==='air').length,1,f.detail());assert.equal(f.scoring.count,1);
 });
}
for(const breakId of ['cloudbreak','jbay','teahupoo'] as const)for(const gesture of ['tap','hold','prelaunch','button-first'] as const){
 test(`auto flight: ${breakId} ${gesture} backflip uses real launch, catches and banks without perfect timing`,()=>{
  const f=fly('backflip',breakId,60,gesture);
  assert.equal(f.m.aerial.landings,1,f.detail());assert.equal(f.m.aerial.trick.completed?.length,1,f.detail());
  assert.equal(f.bankedAt,f.landedAt,f.detail());assert.ok(f.bankedPoints>0,f.detail());
  assert.equal(f.m.aerial.perfectLandingRequired,false);
 });
}

test('auto landing banks once; optional ride-out adds only 10%, and later wipeouts cannot revoke either',()=>{
 const f=fly('backflip','cloudbreak',120);
 assert.ok(f.scoring.last?.rideOutBonus,f.detail());
 assert.equal(f.scoring.last!.rideOutBonus,Math.round(f.bankedPoints*AUTO_AIR.rideOutBonus));
 assert.equal(f.scoring.count,1);assert.equal(f.scoring.combo.count,1);
 const total=f.scoring.total;f.m.age+=.02;f.m.aerial.phase='wipeout';
 assert.deepEqual(f.scoring.step(f.m,.02),[]);assert.equal(f.scoring.total,total);
});

test('controller uses shoulders for spin, ignores selection yaw, and ignores R3 clicks',()=>{
 const p:SurfPad={index:0,id:'auto pad',mapping:'standard',connected:true,axes:[1,-1],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const reader=createSurfGamepad();
 for(const face of [1,2,3]){p.buttons[face].pressed=true;assert.equal(reader.read([p],true,true).airSpin,0);p.buttons[face].pressed=false;assert.equal(reader.read([p],true,true).rail,0);}
 p.buttons[4].pressed=true;assert.equal(reader.read([p],true,true).airSpin,-1);
 p.buttons[4].pressed=false;p.buttons[5].pressed=true;assert.equal(reader.read([p],true,true).airSpin,1);
 p.buttons[3].pressed=true;assert.equal(reader.read([p]).restart,false);
 p.buttons[11].pressed=true;assert.equal(reader.read([p]).restart,false);assert.equal(reader.read([p]).restart,false);
});


test('auto touchdown score survives an immediate wipeout; an unearned ride-out adds nothing',()=>{
 const f=fly('backflip','cloudbreak',60,'tap',false);
 assert.equal(f.bankedAt,f.landedAt);assert.ok(f.bankedPoints>0);assert.equal(f.scoring.last?.rideOutBonus,undefined);
 const total=f.scoring.total;f.m.age+=.02;f.m.aerial.phase='wipeout';
 assert.deepEqual(f.scoring.step(f.m,.02),[]);assert.equal(f.scoring.total,total);assert.equal(f.scoring.count,1);
});

test('auto catch still bails when deliberate spinning leaves the board sideways at contact',()=>{
 const f=fly('backflip','basic',60,'tap',false,1);
 assert.equal(f.m.aerial.trick.phase,'caught',f.detail());
 assert.equal(f.m.aerial.landings,0,f.detail());assert.equal(f.scoring.total,0,f.detail());
 assert.equal(f.m.aerial.phase,'wipeout',f.detail());
});

// These fixtures exercise an already-earned Super Air.
function startDynamicRide(...args:Parameters<typeof startUnchargedRide>){const m=startUnchargedRide(...args);m.aerial.superAirReady=true;return m;}
test('an exit (□ + △) ends the ride on purpose: into the water, the air banked, not a missed landing',()=>{
 for(const id of ['back-flop','nose-dive'] as const){
  const f=fly(id,'basic',60);
  assert.match(f.m.reason,new RegExp(`^Exit · ${AIR_TRICKS[id].name}`),f.detail());
  assert.ok(f.events.some(e=>e.kind==='air'&&e.status==='banked'),f.detail());
  assert.equal(f.events.some(e=>e.status==='bailed'),false,f.detail());
 }
});
test('chord airs play their whole STAB clip in an automatic catch, never sped up',()=>{
 const chord=(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(id=>['circle-triangle','cross-circle','square-triangle'].includes(AIR_TRICKS[id].family));
 assert.ok(chord.length>=24);
 for(const id of chord)assert.ok(automaticAirDuration(id)>=CHORD_AIR_SECONDS-1e-9,`${id} squeezed into ${automaticAirDuration(id)} s`);
 assert.equal(automaticAirDuration('heelflip'),CHORD_AIR_SECONDS);
 assert.ok(automaticAirDuration('backflip')<.8,'the square specials keep their own pace');
});
