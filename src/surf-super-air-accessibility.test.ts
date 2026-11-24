import test from 'node:test';
import assert from 'node:assert/strict';
import {ridingDefaults} from './wave';
import {createBreakProfile,type BreakId} from './break-profile';
import {startDynamicRide as startUnchargedRide,stepDynamicRide} from './surf-dynamics';
import {superAirOpportunity,superAirApproachRail} from './surf-super-air-approach';
import {superAirPracticeSetup} from './surf-super-air-practice';
import {keyboardAirTrick,createAirTrick,stepAirTrick} from './surf-air-tricks';
import {airTrickCue} from './surf-air-trick-cue';
import {createSurfScoring} from './surf-scoring';
import {createSurfGamepad,type SurfPad} from './surf-gamepad';
import {setSuperAirGrade} from './surf-super-air';
// (Four keyboard tricks and a controller's fifth in one super air: the pro grade's long flight, surf-super-air.ts
// SUPER_AIR_GRADES, kept for the unlock to come; a learner's flies 1.5x an ordinary air.)
setSuperAirGrade('pro');

function run(id:BreakId,hz:number,count:number,lateFifth=false,heading=-.28,controller=false){
 const dt=1/hz,s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);
 // Practice mode fills the Flowmeter (main.ts startSuperAirPractice), so the next air is a Super Air.
 m.aerial.superAirReady=true;
 // Start on the face, still travelling downwards. Only a held launch and neutral
 // steering turn this approach toward the ramp; no charge/reward is injected.
 // Since the 27 Sep barrel passes the hollow section covers the rider ~5 m behind the
 // practice point, and holding launch inside a tube deliberately disarms it (tube pump).
 // Start 4 m back so the approach begins on the open face.
 m.x-=4;m.heading=m.course=heading;m.velocityAlong=12*Math.cos(heading);m.velocityAcross=12*Math.sin(heading);
 assert.ok(superAirOpportunity(m,setup.time,s));
 const scoring=createSurfScoring(),emitted:any[]=[];
 const pad:SurfPad={index:0,id:'super-air hold test',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 const reader=createSurfGamepad();let fired=0,previousHeld=false,launches=0,warning=false,risk=false;
 for(let f=0;f<hz*10&&!m.reason;f++){
  const a=m.aerial,t=a.trick,inAir=a.phase==='launch'||a.phase==='flight';
  let press:boolean=inAir&&a.flightTime>.12&&!previousHeld&&(t.phase==='idle'||t.phase==='caught')&&fired<count;
  if(fired===4&&lateFifth)press=press&&(a.remainingTime??10)<.30;
  if(t.completed?.length===4&&t.phase==='caught')warning=airTrickCue(t).label.includes('RISK');
  if(press)fired++;
  // Alternate fast rotations and signatures through real key/controller mapping.
  const extension=fired%2===0;
  const keys=new Set(press?(extension?['AltLeft','Digit1']:['Digit4']):[]);
  pad.axes=press?(extension?[0,-1,0,0]:[1,0,0,0]):[0,0,0,0];
  pad.buttons[0].pressed=true;pad.buttons[2].pressed=press&&!extension;pad.buttons[3].pressed=press&&extension;
  const input=reader.read([pad],true,inAir);
  const before=a.phase;
  stepDynamicRide(m,0,dt,setup.time+m.age,s,0,0,0,0,0,{held:controller?input.aerial:true,spin:0,trick:controller?input.trick:keyboardAirTrick(keys)},{stall:0,armDrag:0});
  previousHeld=press;
  if(before==='grounded'&&a.phase!=='grounded'){launches++;assert.ok(a.superAir,JSON.stringify({id,hz,u:m.u,x:m.x}));}
  if(t.completed?.length===4&&t.phase==='executing')risk=true;
  emitted.push(...scoring.step(m,dt));
  if(a.phase==='landing'||a.phase==='wipeout')break;
 }
 return {m,launches,warning,risk,fired,emitted};
}
for(const id of ['snapper','cloudbreak','jbay'] as const)for(const hz of [30,60,120]){
 test(`${id} ${hz}Hz: hold-only assisted launch links four keyboard tricks and banks on landing`,()=>{
  const f=run(id,hz,4);assert.equal(f.launches,1);assert.equal(f.m.aerial.landings,1,f.m.aerial.failure);
  assert.equal(f.m.aerial.trick.completed?.length,4);assert.ok(f.emitted.some(e=>e.kind==='air'&&e.status==='banked'));
 });
 test(`${id} ${hz}Hz: controller fifth can land, a sixth cannot start`,()=>{
  const f=run(id,hz,6,false,-.28,true);assert.equal(f.m.aerial.landings,1,f.m.aerial.failure);
  assert.equal(f.m.aerial.trick.completed?.length,5);assert.ok(f.warning);assert.ok(f.risk);
 });
 test(`${id} ${hz}Hz: late fifth commits and wipes out instead of silently cancelling`,()=>{
  const f=run(id,hz,5,true);assert.equal(f.fired,5);assert.ok(f.warning);assert.ok(f.risk);
  assert.equal(f.m.aerial.phase,'wipeout');assert.equal(f.m.aerial.landings,0);assert.equal(f.m.aerial.trick.completed?.length,4);
  assert.equal(f.emitted.filter(e=>e.kind==='air'&&e.status==='banked').length,0);
 });
}
test('assist is opt-in, yields to steering, and ignores spent, airborne, secret and flat-water cases',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup,{heading:0});
 assert.ok(superAirApproachRail(m,0,true,setup.time,s)>0);
 assert.equal(superAirApproachRail(m,0,false,setup.time,s),0);
 assert.equal(superAirApproachRail(m,-.8,true,setup.time,s),-.8);
 assert.equal(superAirApproachRail(m,0,true,setup.time,{...s,profile:undefined}),0);
 m.u=.02;assert.equal(superAirApproachRail(m,0,true,setup.time,s),0);
 m.u=.17;m.aerial.phase='flight';assert.equal(superAirOpportunity(m,setup.time,s),null);
});
test('manual catch allows fourth and fifth, rejects sixth, and retains actual catch timing',()=>{
 const t=createAirTrick(false,'manual');t.multi=true;
 for(let i=0;i<5;i++){
  stepAirTrick(t,{held:true,id:'christ'},.4,1,4,false,5);
  stepAirTrick(t,{held:false,id:null},.01,1,4,false,5);
  stepAirTrick(t,undefined,.25,1,4,false,5);
  assert.equal(t.phase,'caught');assert.equal(t.completed?.length,i+1);
 }
 stepAirTrick(t,{held:true,id:'varial'},.1,1,4,false,5);
 assert.equal(t.phase,'caught');assert.equal(t.completed?.length,5);
});

// These fixtures exercise an already-earned Super Air.
function startDynamicRide(...args:Parameters<typeof startUnchargedRide>){const m=startUnchargedRide(...args);m.aerial.superAirReady=true;return m;}
