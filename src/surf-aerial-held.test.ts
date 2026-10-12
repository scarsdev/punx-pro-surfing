import test from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide as startUnchargedRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial,LIP_AIR_U} from './surf-aerial';
import {AIR_G,airApexHeight} from './air-gravity';
import {defaults,ridingDefaults,sampleTravellingWave,type WaveSettings} from './wave';
import {createBreakProfile,breakPosition,breakPeelTime} from './break-profile';
import {breakOpportunities} from './break-cues';
import {superAirPracticeSetup} from './surf-super-air-practice';

const DT=1/120,TIME=26.125;
/** The rider's lift over the wave's own rise, as the plain 9.81 arc would launch it. */
const ownLift=(m:ReturnType<typeof loaded>)=>{const a=m.aerial,carry=a.velocity[1]-a.launchVy;return Math.sqrt(2*AIR_G*airApexHeight(a.velocity[1],a.airProfile!))-carry;};
function loaded(u=.25,s:WaveSettings=defaults,time=TIME){
 const m=startUnchargedRide(time,s);
 Object.assign(m,{u,heading:1.05,course:1.05,speed:9,velocityAlong:9*Math.cos(1.05),velocityAcross:9*Math.sin(1.05)});
 m.aerial.charge=.5;m.aerial.wasHeld=true;return m;
}

test('held X leaves the release window open then launches at half the timed-release height',()=>{
 const held=loaded(.248);
 assert.equal(tryAerialLaunch(held,true,DT,TIME,defaults),false);
 held.u=.25;const released=structuredClone(held);released.aerial.charge=Math.min(.7,held.aerial.charge+DT);
 assert.ok(tryAerialLaunch(held,true,DT,TIME,defaults));
 assert.ok(tryAerialLaunch(released,false,DT,TIME,defaults));
 assert.equal(held.aerial.phase,'launch');assert.equal(held.aerial.superAir,null);
 // The held penalty halves the rider's own lift height. The air-gravity profile
 // launches faster for the same apex, so compare the plain-arc lift it stands for.
 assert.ok(Math.abs(ownLift(held)**2/ownLift(released)**2-.5)<1e-9,'half ballistic apex height, not half velocity');
 assert.ok(released.aerial.launchVy-held.aerial.launchVy>2,'timing the release retains a noticeable pop advantage');
 assert.equal(held.aerial.velocity[0],released.aerial.velocity[0],'retain the same down-line momentum');
 assert.equal(held.aerial.velocity[2],released.aerial.velocity[2],'no extra beachward push');
 const vy=held.aerial.launchVy;
 assert.equal(tryAerialLaunch(held,false,DT,TIME,defaults),false,'late release in flight cannot add another impulse');
 assert.equal(held.aerial.launchVy,vy);
});

test('half-height penalty scales with approach speed and charge, including the normal pop caps',()=>{
 for(const speed of [5,9,15,24])for(const charge of [.15,.4,.7]){
  const held=loaded();Object.assign(held,{speed,velocityAlong:speed*Math.cos(1.05),velocityAcross:speed*Math.sin(1.05)});
  held.aerial.charge=charge;
  const released=structuredClone(held);released.aerial.charge=Math.min(.7,charge+DT);
  assert.ok(tryAerialLaunch(held,true,DT,TIME,defaults));
  assert.ok(tryAerialLaunch(released,false,DT,TIME,defaults));
  assert.ok(Math.abs(ownLift(held)**2/ownLift(released)**2-.5)<1e-9);
 }
});

test('held fallback still requires preparation, speed and an upward approach at the lip',()=>{
 for(const change of [{u:.18},{u:.258},{speed:2},{velocityAcross:1},{heading:-1}]){
  const m=Object.assign(loaded(),change);assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults),false);
 }
 const tap=loaded();tap.aerial.charge=0;assert.equal(tryAerialLaunch(tap,true,DT,TIME,defaults),false);
 const untouched=loaded();untouched.aerial.wasHeld=false;untouched.aerial.charge=0;
 assert.equal(tryAerialLaunch(untouched,false,DT,TIME,defaults),false);
});

test('holding at a qualified super-air wedge earns and consumes its reward once',()=>{
 for(const id of ['jbay','cloudbreak'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id)},op=breakOpportunities(s.profile).find(e=>e.kind==='air')!;
  const x=breakPosition(s.profile,op.progress),time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile,x-5,s.speed);
  const m=loaded(.25,s,time);m.aerial.superAirReady=true;Object.assign(m,{x,speed:12,velocityAlong:6,velocityAcross:10});
  const released=structuredClone(m);
  assert.ok(tryAerialLaunch(m,true,DT,time,s));assert.ok(m.aerial.superAir);
  assert.equal(m.aerial.spentSuperWedges.length,1);assert.equal(m.aerial.trick.multi,true);
  assert.ok(tryAerialLaunch(released,false,DT,time,s));assert.ok(released.aerial.superAir);
 }
});

test('empty flow retains the smaller basic held air on both breaks at 60/120 Hz',t=>{
 for(const id of ['jbay','cloudbreak'] as const)for(const hz of [60,120]){
  const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
  const m=startUnchargedRide(setup.time,s);Object.assign(m,setup);
  m.aerial.spentSuperWedges=breakOpportunities(s.profile).filter(op=>op.kind==='air').map(op=>`${s.profile.id}:${s.profile.seed}:${op.progress}`);
  let peak=0,crestClearance=-Infinity,launches=0,beachwardDrift=0;
  for(let f=0;f<hz*4&&!m.reason;f++){
   const before=m.aerial.phase;
   stepDynamicRide(m,0,1/hz,setup.time+m.age,s,1,0,0,0,0,{held:true});
   if(before==='grounded'&&m.aerial.phase==='launch')launches++;
   if(m.aerial.phase==='launch'||m.aerial.phase==='flight'){
    peak=Math.max(peak,m.aerial.height);
    const [x,,z]=m.aerial.position;
    const expected=sampleTravellingWave(x,m.aerial.lipU!,setup.time+m.age,s)[2]+m.aerial.lipOffsetZ;
    beachwardDrift=Math.max(beachwardDrift,Math.abs(z-expected));
    let crest=-Infinity;
    for(let j=0;j<=32;j++)crest=Math.max(crest,sampleTravellingWave(x,.20+j*(2/7-.20)/32,setup.time+m.age,s)[1]);
    crestClearance=Math.max(crestClearance,m.aerial.position[1]-crest);
   }
  }
  assert.equal(launches,1);assert.equal(m.aerial.landings,1);assert.equal(m.reason,'');
  assert.ok(crestClearance>1&&crestClearance<3,'a visible but smaller basic air above the actual crest');
  assert.ok(beachwardDrift<1e-8);assert.equal(m.aerial.superAir,null);
  assert.equal(m.aerial.armed,false,'continuing to hold after landing cannot auto-hop');
  t.diagnostic(JSON.stringify({id,hz,peak,crestClearance,flightTime:m.aerial.flightTime,beachwardDrift}));
 }
});

test('a fresh hold after release can launch again, while holding through recovery cannot',()=>{
 const m=loaded();assert.ok(tryAerialLaunch(m,true,DT,TIME,defaults));
 m.aerial.phase='landing';stepAerial(m,0,.8,TIME,defaults);
 assert.equal(m.aerial.phase,'grounded');
 for(let f=0;f<80;f++)assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults),false);
 assert.equal(tryAerialLaunch(m,false,DT,TIME,defaults),false);
 assert.equal(m.aerial.armed,true);m.u=.23;
 for(let f=0;f<30;f++)assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults),false);
 m.u=.25;assert.ok(tryAerialLaunch(m,true,DT,TIME,defaults));
});


test('held X launches on every climb through the lip window, at any step rate or climb speed',()=>{
 // A fast climb on a coarse step can cross the whole held window between two checks; it must still launch.
 for(const id of ['jbay','cloudbreak','snapper'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
  for(const hz of [30,60,120])for(const across of [6,8,10,12,14,16])for(const along of [4,7]){
   const m=startUnchargedRide(setup.time,s),heading=Math.atan2(across,along),label=`${id} ${hz} Hz, climbing ${across} m/s, ${along} m/s along`;
   Object.assign(m,setup,{speed:Math.hypot(along,across),heading,course:heading,velocityAlong:along,velocityAcross:across});
   let reached=-1,launched=-1;
   for(let f=0;f<hz*2&&!m.reason&&launched<0;f++){
    if(reached<0&&m.u>=LIP_AIR_U.held)reached=f;
    stepDynamicRide(m,0,1/hz,setup.time+m.age,s,1,0,0,0,0,{held:true});
    if(m.aerial.phase!=='grounded')launched=f;
   }
   assert.ok(launched>=0,`${label}: never launched`);
   assert.equal(launched,reached,`${label}: launches on the first check at or past the held window`);
   assert.ok(m.aerial.lipU!>=LIP_AIR_U.held&&m.aerial.lipU!<=LIP_AIR_U.max,`${label}: leaves from inside the held window`);
  }
 }
});

test('a held climb swept past the window leaves where it entered it, but a stale check does not count',()=>{
 const m=loaded(.248);
 assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults),false);
 m.u=.258;const stale=structuredClone(m);
 assert.ok(tryAerialLaunch(m,true,DT,TIME+DT,defaults));
 assert.equal(m.aerial.lipU,LIP_AIR_U.held);assert.equal(m.u,LIP_AIR_U.held);
 // Steps skipped in between (an air, a tail flair, the lip in a tube) leave the old u behind.
 assert.equal(tryAerialLaunch(stale,true,DT,TIME+3*DT,defaults),false);assert.equal(stale.u,.258);
});

test('a late release on the step that carries the climb past the window still launches, at any step rate',()=>{
 // Held below the held window on one check, released on the next with the board already past .255.
 for(const id of ['jbay','cloudbreak','snapper'] as const){
  const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
  for(const hz of [30,60,120])for(const across of [6,10,14,20])for(const along of [4,7])for(const release of [.236,.24,.245,.248]){
   const m=startUnchargedRide(setup.time,s),heading=Math.atan2(across,along),label=`${id} ${hz} Hz, climbing ${across} m/s, released at ${release}`;
   Object.assign(m,setup,{speed:Math.hypot(along,across),heading,course:heading,velocityAlong:along,velocityAcross:across});
   for(let f=0;f<hz*2&&!m.reason&&m.aerial.phase==='grounded';f++)stepDynamicRide(m,0,1/hz,setup.time+m.age,s,1,0,0,0,0,{held:m.u<release});
   assert.notEqual(m.aerial.phase,'grounded',`${label}: never launched`);
   assert.ok(m.aerial.lipU!>=LIP_AIR_U.min&&m.aerial.lipU!<=LIP_AIR_U.max,`${label}: leaves from inside the release window`);
  }
 }
});

test('released on the check that overshoots the window, it leaves from where the climb entered it',()=>{
 const m=loaded(.248);
 assert.equal(tryAerialLaunch(m,true,DT,TIME,defaults),false);
 m.u=.258;const stale=structuredClone(m);
 assert.ok(tryAerialLaunch(m,false,DT,TIME+DT,defaults));
 assert.equal(m.aerial.lipU,.248);assert.equal(m.aerial.superAir,null);
 assert.ok(m.aerial.lastResult.startsWith('Lip launch'),'the timed release, full pop');
 assert.equal(tryAerialLaunch(stale,false,DT,TIME+3*DT,defaults),false,'not from a stale check');
});
