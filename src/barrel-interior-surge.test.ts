import test from 'node:test';
import {BREAK_IDS,createBreakProfile} from './break-profile';
import assert from 'node:assert/strict';
import {INTERIOR_BURSTS,INTERIOR_LOBES,INTERIOR_SURGE_COUNT,interiorSurgeEnergy,interiorSurgeClock,interiorSurgeBirth,interiorSurgeParticle} from './barrel-interior-surge';
import {ridingDefaults,sampleTravellingWave,impactAge,peelPosition,waveLifecycle,barrelDimensions,type WaveSettings} from './wave';

const settings:WaveSettings={...ridingDefaults,height:12,throw:3.6,speed:16,secret:{origin:30,epoch:10,offset:-57.6,seed:1}};
test('internal impact intensity grows behind the landing edge and stays bounded',()=>{
 let previous=0;
 for(let d=-10;d<=100;d+=.1){const e=interiorSurgeEnergy(d,38);assert.ok(e>=previous-1e-10&&e>=0&&e<=1);previous=e;}
 assert.equal(interiorSurgeEnergy(-5,38),0);
 assert.ok(interiorSurgeEnergy(34,38)>interiorSurgeEnergy(6,38)*3);
});
test('deep bursts carry more whitewater while retaining repeatable continuous motion',()=>{
 let shallow=0,deep=0;
 for(let t=30;t<35;t+=.07)for(let i=0;i<INTERIOR_SURGE_COUNT;i++){
  const p=interiorSurgeParticle(i,t,settings),next=interiorSurgeParticle(i,t+.001,settings);
  assert.deepEqual(p,interiorSurgeParticle(i,t,settings));
  assert.ok([p.x,p.y,p.z,p.width,p.height,p.alpha].every(Number.isFinite));
  assert.ok(p.alpha>=0&&p.alpha<=.9&&p.width>0&&p.height>0);
  if(Math.abs(p.age-next.age)<.01)assert.ok(Math.abs(p.x-next.x)<.15&&Math.abs(p.z-next.z)<.15);
  const volume=p.alpha*p.width*p.height;
  if(p.burst<5)shallow+=volume;
  if(p.burst>=INTERIOR_BURSTS-5)deep+=volume;
 }
 assert.ok(deep>shallow*1.5,`deep ${deep} / shallow ${shallow}`);
});
test('bursts follow the secret wave offset without changing its contact surface',()=>{
 const before=sampleTravellingWave(160,.2,30,settings);
 for(let i=0;i<INTERIOR_SURGE_COUNT;i++){
  const p=interiorSurgeParticle(i,30,settings),q=interiorSurgeParticle(i,30,{...settings,secret:{...settings.secret!,offset:-87.6}});
  assert.ok(Math.abs(q.z-p.z+30)<1e-8);
 }
 assert.deepEqual(sampleTravellingWave(160,.2,30,settings),before);
});
test('bursts have staggered clocks, invisible rebirths and equivalent cached anchors',()=>{
 const periods=new Set<number>();
 for(let burst=0;burst<INTERIOR_BURSTS;burst++){
  const c=interiorSurgeClock(burst,30,1);periods.add(c.period);
  const origin=interiorSurgeBirth(burst,c.launch,settings);
  for(let lobe=0;lobe<INTERIOR_LOBES;lobe++){
   const i=burst*INTERIOR_LOBES+lobe;
   assert.deepEqual(interiorSurgeParticle(i,30,settings,origin),interiorSurgeParticle(i,30,settings));
   assert.ok(interiorSurgeParticle(i,c.launch+.0001,settings).alpha<.001);
   assert.ok(interiorSurgeParticle(i,c.launch+c.period-.0001,settings).alpha<.001);
  }
 }
 assert.equal(periods.size,INTERIOR_BURSTS);
});

// The silhouette, including the width of each billboard, must never lead the
// lip strike. This catches a burst whose centre is legal but whose edge is not.
test('dense rebound stays inside the landed barrel throughout every burst',()=>{
 for(const speed of [8,16,24])for(const seed of [1,7]){
  const s={...settings,speed,secret:{...settings.secret!,seed}};
  for(let t=30;t<35;t+=.13)for(let i=0;i<INTERIOR_SURGE_COUNT;i++){
   const p=interiorSurgeParticle(i,t,s),radius=Math.hypot(p.width,p.height)*.5;
   if(p.alpha<.001)continue;
   const strike=peelPosition(waveLifecycle(t,s).peelTime,s)-barrelDimensions(s).contact;
   assert.ok(p.x+radius<=strike-1.4,`wash escaped beyond its strike: ${i}`);
   assert.ok(impactAge(p.x+radius,t,s)>.02);
   const c=interiorSurgeClock(p.burst,t,seed);
   const born=interiorSurgeBirth(p.burst,c.launch,s);
   assert.ok(impactAge(born.x,c.launch,s)>.12,'source must have already landed');
  }
 }
});
test('no internal explosion before the wave starts striking the flat',()=>{
 for(let t=0;t<6;t+=.17)for(let i=0;i<INTERIOR_SURGE_COUNT;i++)assert.equal(interiorSurgeParticle(i,t,settings).alpha,0);
});

test('wash silhouettes and proportions vary between lobes and successive strikes',()=>{
 const shapes=new Set<number>(),proportions=new Set<number>();let renewed=0;
 for(let i=0;i<INTERIOR_SURGE_COUNT;i++){
  const p=interiorSurgeParticle(i,30,settings),clock=interiorSurgeClock(p.burst,30,1);
  const next=interiorSurgeParticle(i,30+clock.period,settings);
  shapes.add(p.variant);proportions.add(Math.round(p.width/p.height*100));
  assert.ok(Number.isInteger(p.variant)&&p.variant>=0&&p.variant<5);
  if(p.variant!==next.variant)renewed++;
 }
 assert.equal(shapes.size,5,'all distinct splash silhouettes are used');
 assert.ok(proportions.size>50,'lobes must not share one stretched outline');
 assert.ok(renewed>INTERIOR_SURGE_COUNT*.5,'a new strike must not replay the old formation');
});

test('normal barrels use varied, size-scaled wash after impact at every break',()=>{
 for(const id of BREAK_IDS)for(const height of [2,4.2,7]){
  const s={...ridingDefaults,height,profile:createBreakProfile(id,3)};let visible=0;const variants=new Set<number>();
  for(const t of [15,25,40])for(let i=0;i<INTERIOR_SURGE_COUNT;i++){
   const p=interiorSurgeParticle(i,t,s),radius=Math.hypot(p.width,p.height)*.5;
   assert.ok([p.x,p.y,p.z,p.width,p.height,p.alpha].every(Number.isFinite));
   assert.deepEqual(p,interiorSurgeParticle(i,t,s));
   if(p.alpha>.01){
    visible++;variants.add(p.variant);
    assert.ok(impactAge(p.x+radius,t,s)>0,`${id}: no wash ahead of contact`);
   }
  }
  assert.ok(visible>30,`${id} ${height}m: ordinary barrels must actually emit wash`);
  assert.equal(variants.size,5);
 }
});
test('ordinary-wave spray follows the profiled peel, stays smaller than a giant set and rewinds cleanly',()=>{
 const s={...ridingDefaults,height:4.2,profile:createBreakProfile('hts',2)};let small=0,large=0;
 for(let i=0;i<INTERIOR_SURGE_COUNT;i++){
  const p=interiorSurgeParticle(i,30,s),giant=interiorSurgeParticle(i,30,settings);
  small+=p.width*p.height;large+=giant.width*giant.height;
  const c=interiorSurgeClock(p.burst,30,s.profile.seed),birth=interiorSurgeBirth(p.burst,c.launch,s);
  assert.deepEqual(interiorSurgeParticle(i,30,s,birth),p);
  const next=interiorSurgeParticle(i,30.001,s);
  if(Math.abs(next.age-p.age)<.01)assert.ok(Math.abs(next.x-p.x)<.1,'smooth travel through local peel speeds');
  assert.equal(interiorSurgeParticle(i,3,s).alpha,0);
 }
 assert.ok(small<large*.4,'normal tubes should not inherit the giant-sized burst volume');
});
