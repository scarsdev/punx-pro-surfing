import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createSuperAirApproachCue,SUPER_AIR_WARNING_SECONDS} from './surf-super-air-approach';
import {createBreakProfile,breakPosition,breakPeelTime,setBreakVariant,type BreakId} from './break-profile';
import {breakOpportunities,breakCueAt} from './break-cues';
import {ridingDefaults,type WaveSettings} from './wave';
import {startDynamicRide as startUnchargedRide,stepDynamicRide} from './surf-dynamics';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {SURF_ACTION_SOUNDS} from './surf-action-audio';

function fixture(id:BreakId='jbay',seed=1,index=0,variant=0){
 const s:WaveSettings={...ridingDefaults,profile:createBreakProfile(id,seed)};setBreakVariant(s.profile!,variant);
 const op=breakOpportunities(s.profile!).filter(e=>e.kind==='air')[index];
 const apex=breakPosition(s.profile!,op.progress);
 const arrival=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile!,apex-5,s.speed);
 const m=startDynamicRide(arrival-3,s);m.x=apex-30;m.velocityAlong=10;
 return {s,op,apex,arrival,m,observer:createSuperAirApproachCue()};
}

test('warning asset is the supplied MP3, unchanged',()=>{
 const asset=readFileSync(new URL(`../public${SURF_ACTION_SOUNDS.superAirApproach.url}`,import.meta.url));
 assert.equal(createHash('sha256').update(asset).digest('hex'),'42cbd0610e7f40dbd2c12c620e7f28fbc941b1bb3a8c153c83c4bff464b465ad');
});

test('three-second threshold scales with forward speed, independent of charge and rail input',()=>{
 assert.equal(SUPER_AIR_WARNING_SECONDS,3);
 for(const speed of [2,6,10,16,24]){
  const f=fixture();f.m.velocityAlong=speed;
  f.m.x=f.apex-speed*3.01;
  assert.equal(f.observer.step(f.m,f.arrival-3.01,f.s),null);
  f.m.x=f.apex-speed*3;
  const before=structuredClone(f.m);
  assert.equal(f.observer.step(f.m,f.arrival-3,f.s)?.progress,f.op.progress);
  assert.deepEqual(f.m,before,'warning cannot grant speed, charge, a launch, or points');
 }
});

test('once per wedge across seeds; backtracking, pause and secret detours do not re-arm it',()=>{
 for(const id of ['jbay','cloudbreak'] as const)for(const seed of [1,2,6]){
  const f=fixture(id,seed),tick=()=>f.observer.step(f.m,f.arrival-3,f.s);
  assert.ok(tick(),`${id} ${seed}`);
  for(let i=0;i<300;i++)assert.equal(tick(),null);
  f.m.x=f.apex+1;assert.equal(tick(),null);
  f.m.x=f.apex-30;assert.equal(f.observer.step(f.m,f.arrival-3,{...f.s,profile:undefined,secret:{origin:0,epoch:0,offset:0,seed:1}}),null);
  assert.equal(f.observer.step(f.m,f.arrival-3,f.s,false),null);
  assert.equal(tick(),null);
  const next=fixture(id,seed,id==='jbay'?2:1);f.m.x=next.apex-30;
  assert.equal(f.observer.step(f.m,next.arrival-3,f.s)?.progress,next.op.progress,'later air wedges each announce once');
  f.observer.reset();f.m.x=f.apex-30;assert.ok(tick(),'new ride re-arms');
 }
});

test('no stale or impossible warning: original lab, disabled previews, retreat, flight, wipeout, spent wedge or unformed/expired wave',()=>{
 const f=fixture(),tick=()=>f.observer.step(f.m,f.arrival-3,f.s);
 assert.equal(f.observer.step(f.m,f.arrival-3,{...f.s,profile:undefined}),null);
 assert.equal(f.observer.step(f.m,f.arrival-3,f.s,false),null);
 for(const v of [0,-10,NaN]){f.m.velocityAlong=v;assert.equal(tick(),null);}f.m.velocityAlong=10;
 for(const phase of ['flight','launch','landing','wipeout'] as const){f.m.aerial.phase=phase;assert.equal(tick(),null);}f.m.aerial.phase='grounded';
 f.m.reason='Lost balance';assert.equal(tick(),null);f.m.reason='';
 f.m.aerial.transfer='return';assert.equal(tick(),null);f.m.aerial.transfer=undefined;
 f.m.aerial.spentSuperWedges=[`${f.s.profile!.id}:${f.s.profile!.seed}:${f.op.progress}`];assert.equal(tick(),null);f.m.aerial.spentSuperWedges=[];
 f.m.x=f.apex+1;assert.equal(tick(),null);f.m.x=f.apex-30;
 assert.equal(f.observer.step(f.m,NaN,f.s),null);
 assert.equal(f.observer.step(f.m,f.arrival-30,f.s),null);
 assert.equal(f.observer.step(f.m,f.arrival+30,f.s),null);
 assert.ok(tick(),'ignored states must not consume the warning');
});

test('changing break variation re-arms the approach observer',()=>{
 const a=fixture(),b=fixture('cloudbreak',3);assert.ok(a.observer.step(a.m,a.arrival-3,a.s));
 assert.ok(a.observer.step(b.m,b.arrival-3,b.s));
});

test('a barrel-dominant overlap is not advertised as a usable super-air apex',()=>{
 // Scattered barrels and rolling whitewater keep clear of air wedges (break-pacing.ts), so on every wave each
 // air wedge is an air section; the approach cue's own barrel check is the safety net behind that.
 for(const id of ['jbay','snapper','sunset'] as const)for(let variant=0;variant<=120;variant++){
  const p=createBreakProfile(id,1);setBreakVariant(p,variant);
  for(const op of breakOpportunities(p).filter(e=>e.kind==='air'))assert.equal(breakCueAt(p,breakPosition(p,op.progress))?.kind,'air',`${id} wave ${variant}: air wedge at ${op.progress.toFixed(3)} under a barrel`);
 }
});

test('real practice approach warns before launch once on both breaks at 60/120 Hz, without changing flight',()=>{
 for(const id of ['cloudbreak','jbay'] as const)for(const hz of [60,120]){
  const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
  const m=startDynamicRide(setup.time,s);Object.assign(m,setup);const baseline=structuredClone(m),observer=createSuperAirApproachCue();
  let warnings=0,warningAge=-1,launchAge=-1;
  for(let i=0;i<hz*5&&!m.reason;i++){
   if(observer.step(m,setup.time+m.age,s)){warnings++;warningAge=m.age;assert.equal(m.aerial.phase,'grounded');}
   for(const rider of [m,baseline])stepDynamicRide(rider,0,1/hz,setup.time+rider.age,s,0,0,0,0,0,{held:superAirDemoHeld(rider)},{stall:0,armDrag:0});
   if(launchAge<0&&m.aerial.superAir)launchAge=m.age;
  }
  assert.equal(warnings,1,`${id} ${hz}`);assert.ok(warningAge>=0&&launchAge>warningAge);
  assert.deepEqual(m,baseline);
 }
});

// These fixtures exercise an already-earned Super Air.
function startDynamicRide(...args:Parameters<typeof startUnchargedRide>){const m=startUnchargedRide(...args);m.aerial.superAirReady=true;return m;}
