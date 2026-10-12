import test from 'node:test';
import assert from 'node:assert/strict';
import {isExitAir,AIR_TRICKS,isExtensionAir,AIR_TRICK_CATCH_TIME,airTrickTimingGrade,airTrickTimingWindow,createAirTrick,stepAirTrick,airTrickDemoInput,type AirTrickId,type AirTrickDemoTiming} from './surf-air-tricks';
import {airTrickCue,paintAirTrickMeter} from './surf-air-trick-cue';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createBreakProfile} from './break-profile';
import {ridingDefaults} from './wave';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {createSurfScoring,type TrickScore} from './surf-scoring';
import {aerialSoundSnapshot,aerialSoundEvents} from './surf-action-audio';

// (Exits, ?motion=ksps, have no catch to time: they end the ride on purpose.)
const ids=(Object.keys(AIR_TRICKS) as AirTrickId[]).filter(id=>!isExitAir(id));
test('clean band stays 335–385, 15 degree buffers make, only the narrow centre is perfect',()=>{
 for(const id of ids.filter(id=>!isExtensionAir(id))){
  const t=createAirTrick(false,'manual');t.id=id;t.phase='executing';
  for(const [value,grade] of [[319.99,null],[320,'sloppy'],[334.99,'sloppy'],[335,'clean'],[355.99,'clean'],[356,'perfect'],[360,'perfect'],[364,'perfect'],[364.01,'clean'],[385,'clean'],[385.01,'sloppy'],[400,'sloppy'],[400.01,null],[720,null],[NaN,null],[Infinity,null]] as const){
   t.rotation=value*Math.PI/180;assert.equal(airTrickTimingGrade(t),grade,`${id} ${value}`);
   assert.equal(airTrickCue(t).stage==='ready',grade!==null);
  }
 }
 assert.equal(airTrickTimingGrade(createAirTrick(false,'manual')),null);
});

test('Christ extension has both sloppy margins, a narrow centre, and never over-rotates',()=>{
 const t=createAirTrick(false,'manual');t.id='christ';t.phase='executing';
 for(const [value,grade] of [[.3199,null],[.32,'sloppy'],[.3799,'sloppy'],[.38,'clean'],[.4479,'clean'],[.448,'perfect'],[.46,'perfect'],[.472,'perfect'],[.4721,'clean'],[.54,'clean'],[.5401,'sloppy'],[.60,'sloppy'],[2,'sloppy'],[NaN,null]] as const){
  t.heldTime=value;assert.equal(airTrickTimingGrade(t),grade,`${value}`);
 }
});

test('only release locks a grade; recovery freezes the needle at the actual release instead of upgrading to perfect',()=>{
 for(const degree of [325,340,360,392,410]){
  const t=createAirTrick(true,'manual');t.id='backflip';t.phase='executing';t.rotation=degree*Math.PI/180;t.weight=1;
  const expected=airTrickTimingGrade(t);assert.equal(t.timing,undefined);
  const before=airTrickCue(t).progress;
  stepAirTrick(t,{held:false,id:null},1/120,2,3);
  assert.equal(t.timing,expected??undefined);
  assert.equal(t.phase,expected?'recovering':'failed');
  for(let i=0;i<Math.ceil(AIR_TRICK_CATCH_TIME*120)+1;i++)stepAirTrick(t,{held:false,id:null},1/120,2,3);
  assert.equal(t.phase,expected?'caught':'retry');assert.equal(t.timing,expected??undefined);
  if(expected){
   assert.equal(airTrickCue(t).progress,before,'needle must preserve the judged input');
   assert.match(airTrickCue(t).label,new RegExp(expected.toUpperCase()));
  }else assert.ok(airTrickCue(t).progress<before,'a miss immediately offers the return sweep, without auto-grading');
 }
});

test('drawn windows use exactly the same bounds as the judge and match progress for both meter types',()=>{
 for(const id of ['rodeo','christ'] as const){
  const style=new Map<string,string>(),attributes=new Map<string,string>();
  const track={style:{setProperty:(k:string,v:string)=>style.set(k,v)},dataset:{},setAttribute:(k:string,v:string)=>attributes.set(k,v)};
  const t=createAirTrick(false,'manual');t.id=id;t.phase='executing';t.rotation=2*Math.PI;t.heldTime=.46;
  paintAirTrickMeter(track as unknown as HTMLElement,t);
  const w=airTrickTimingWindow(id),percent=(key:string)=>parseFloat(style.get(`--${key}`)!)/100*w.max;
  assert.ok(Math.abs(percent('clean-start')-w.cleanMin)<1e-9);
  assert.ok(Math.abs(percent('clean-width')-(w.cleanMax-w.cleanMin))<1e-9);
  assert.ok(Math.abs(percent('early-start')-(w.cleanMin-w.buffer))<1e-9);
  assert.ok(Math.abs(percent('late-start')-w.cleanMax)<1e-9);
  assert.ok(Math.abs(percent('perfect-start')+percent('perfect-width')/2-(w.cleanMin+w.cleanMax)/2)<1e-9);
  assert.ok(percent('perfect-width')<percent('clean-width')*.2);
  assert.equal(attributes.get('aria-valuemax'),String(w.max));
 }
});

test('double/triple meter wraps only after a buffer and freezes at the graded release within that cycle',()=>{
 for(const turns of [2,3] as const){
  const t=createAirTrick(true,'manual');Object.assign(t,{multi:true,id:'rodeo',phase:'executing',rotation:(turns*360-2)*Math.PI/180,weight:1});
  assert.equal(airTrickCue(t).label,'PERFECT · RELEASE NOW');
  assert.ok(Math.abs(airTrickCue(t).progress-358/405)<1e-9);
  const style=new Map<string,string>(),attributes=new Map<string,string>();
  const track={style:{setProperty:(k:string,v:string)=>style.set(k,v)},dataset:{} as Record<string,string>,setAttribute:(k:string,v:string)=>attributes.set(k,v)};
  paintAirTrickMeter(track as unknown as HTMLElement,t);
  assert.equal(track.dataset.turns,String(turns));assert.ok(Math.abs(Number(attributes.get('aria-valuenow'))-358)<1e-9);
  stepAirTrick(t,{held:false,id:null},1/120,2,6);
  stepAirTrick(t,{held:false,id:null},.24,2,6);
  assert.equal(t.catchTurns,turns);assert.ok(Math.abs(airTrickCue(t).progress-358/405)<1e-9);
 }
});

test('all grades use real catch/landing/ride-out on both breaks; one perfect cheer edge per flight',()=>{
 for(const hz of [60,120])for(const breakId of ['cloudbreak','jbay'] as const)for(const id of ids)for(const timing of ['sloppy-early','clean','perfect','sloppy-late'] as AirTrickDemoTiming[]){
  const s={...ridingDefaults,profile:createBreakProfile(breakId)},setup=superAirPracticeSetup(s)!;
  const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.trick.catchMode='manual';
  // Super-air practice fills the Flowmeter (main.ts); since Flowmeter gating superAirReady defaults to false.
  m.aerial.superAirReady=true;
  const score=createSurfScoring(),events:TrickScore[]=[];let cheers=0,landedAt=0;
  for(let i=0;i<hz*8&&!m.reason&&!events.some(e=>e.kind==='air');i++){
   const before=aerialSoundSnapshot(m.aerial);
   stepDynamicRide(m,0,1/hz,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),trick:airTrickDemoInput(id,m.aerial.trick,m.aerial.flightTime,m.aerial.height,timing)},{stall:0,armDrag:0});
   cheers+=aerialSoundEvents(before,aerialSoundSnapshot(m.aerial)).filter(e=>e==='perfect').length;
   if(m.aerial.phase==='landing'&&!landedAt)landedAt=m.age;
   const next=score.step(m,1/hz);events.push(...next);
   if(m.aerial.trick.phase==='recovering')assert.equal(score.count,0,'timing alone never banks');
  }
  const label=`${breakId} ${id} ${timing} ${hz}Hz`,expected=timing.startsWith('sloppy')?'sloppy':timing;
  assert.equal(score.last?.status,'banked',label);assert.equal(score.last?.timing,expected,label);
  assert.equal(cheers,expected==='perfect'?1:0,label);
  assert.ok(m.age-landedAt>=.75-1/hz-1e-6,label);assert.equal(events.filter(e=>e.kind==='air').length,1);
 }
});

test('perfect timing followed by a failed landing never banks or preserves points',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('cloudbreak')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.trick.catchMode='manual';const score=createSurfScoring();
 for(let i=0;i<600&&m.aerial.trick.phase!=='caught';i++){
  stepDynamicRide(m,0,1/120,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),trick:airTrickDemoInput('backflip',m.aerial.trick,m.aerial.flightTime,m.aerial.height,'perfect')});score.step(m,1/120);
 }
 assert.equal(m.aerial.trick.timing,'perfect');assert.equal(score.total,0);
 m.reason='Lost landing';m.age+=1/120;score.step(m,1/120);
 assert.equal(score.last?.status,'bailed');assert.equal(score.total,0);
});
