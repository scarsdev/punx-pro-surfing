import {AIR_G,airApexHeight,stepAirVertical} from './air-gravity';
import {formulaPoints} from './surf-score-formula';
import test from 'node:test';
import assert from 'node:assert/strict';
import {setRideSpeed} from './ride-pace';
import {Vector3,Quaternion} from 'three';
import {SUPER_AIR,superAirAtLaunch,superAirLaunchLift,type SuperAirApproach} from './surf-super-air';
import {createBreakProfile,breakPosition,breakPeelTime} from './break-profile';
import {breakOpportunities} from './break-cues';
import {ridingDefaults,type WaveSettings} from './wave';
import {startDynamicRide as startUnchargedRide,stepDynamicRide} from './surf-dynamics';
import {tryAerialLaunch,stepAerial,createAerialState} from './surf-aerial';
import {createSurfScoring,scoreAir,type TrickScore} from './surf-scoring';
import {createSuperAirFlames} from './surf-super-air-effects';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';

const DT=1/120;
function fixture(id:'cloudbreak'|'jbay'='cloudbreak',seed=1,heading=1.05){
 const s:WaveSettings={...ridingDefaults,profile:createBreakProfile(id,seed)};
 const opportunity=breakOpportunities(s.profile!).find(e=>e.kind==='air')!;
 const x=breakPosition(s.profile!,opportunity.progress),time=40/(s.waveSpeed/3.6)+29/s.speed+breakPeelTime(s.profile!,x-5,s.speed);
 const approach:SuperAirApproach={x,u:.242,speed:12,across:10,heading,course:heading,charge:.45,releaseAge:DT};
 const m=startDynamicRide(time,s);m.aerial.trick.catchMode='manual';Object.assign(m,{x,u:approach.u,speed:12,heading,course:heading,velocityAcross:12*Math.sin(heading),velocityAlong:12*Math.cos(heading)});
 m.aerial.wasHeld=true;m.aerial.charge=.45;
 return {s,opportunity,x,time,approach,m};
}
test('both named breaks earn the apex reward across seeds; ordinary laboratory has none',()=>{
 for(const id of ['cloudbreak','jbay'] as const)for(let seed=1;seed<=8;seed++){
  const f=fixture(id,seed),reward=superAirAtLaunch(f.approach,f.time,f.s);
  assert.equal(reward?.multiplier,2,`${id} ${seed}`);
  assert.equal(superAirAtLaunch(f.approach,f.time,{...f.s,profile:undefined}),null);
  assert.equal(superAirAtLaunch(f.approach,f.time,f.s,[reward!.wedge]),null);
 }
});
test('early/late, off-apex, low-speed, weak-load, stale-release and sliding attempts do not earn flames',()=>{
 const f=fixture();
 for(const patch of [{x:f.x+12},{x:f.x-12},{u:.23},{u:.26},{speed:7},{across:2},{charge:.15},{releaseAge:.20},{course:0},{x:NaN}]){
  assert.equal(superAirAtLaunch({...f.approach,...patch},f.time,f.s),null,JSON.stringify(patch));
 }
 assert.equal(superAirAtLaunch(f.approach,f.time-12,f.s),null);
 assert.equal(superAirAtLaunch(f.approach,f.time+12,f.s),null);
 const barrel=breakOpportunities(f.s.profile!).find(e=>e.kind==='barrel')!;
 assert.equal(superAirAtLaunch({...f.approach,x:breakPosition(f.s.profile!,barrel.progress)},f.time,f.s),null);
});
test('physical launch gets bounded lift once; holding at a qualified ramp now launches',()=>{
 const f=fixture(),normal=structuredClone(f.m);normal.aerial.superAirReady=false;
 assert.ok(tryAerialLaunch(normal,false,DT,f.time,f.s));assert.equal(normal.aerial.superAir,null);
 assert.ok(tryAerialLaunch(f.m,false,DT,f.time,f.s));assert.equal(f.m.aerial.superAir?.multiplier,2);
 // Compare the plain-arc lift each stands for (the air-gravity profile launches faster for the same apex).
 const plainLift=(a:typeof f.m.aerial)=>{const carry=a.velocity[1]-a.launchVy;return Math.sqrt(2*AIR_G*airApexHeight(a.velocity[1],a.airProfile!))-carry;};
 assert.ok(Math.abs(plainLift(f.m.aerial)-superAirLaunchLift(plainLift(normal.aerial),f.m.speed,.45))<1e-9);
 const once=f.m.aerial.launchVy;assert.equal(tryAerialLaunch(f.m,false,DT,f.time,f.s),false);assert.equal(f.m.aerial.launchVy,once);
 assert.equal(f.m.aerial.spentSuperWedges.length,1);
 const held=fixture();assert.equal(tryAerialLaunch(held.m,true,DT,held.time,held.s),true);assert.ok(held.m.aerial.superAir);
});
test('super air uses the air-gravity flight and the existing swept landing solver',t=>{
 for(const id of ['cloudbreak','jbay'] as const){
  // The falling lip is solid since the immediate-lip-wipeout pass: a 1.05 rad launch comes down on it
  // (why Cloudbreak practice moved to 1.10). 1.12 rad lands on the face at both breaks (1.10-1.20 all clear).
  const f=fixture(id,1,1.12);assert.ok(tryAerialLaunch(f.m,false,DT,f.time,f.s));
  let peak=0;
  for(let i=0;i<500&&['launch','flight'].includes(f.m.aerial.phase);i++){
   const y=f.m.aerial.position[1],vy=f.m.aerial.velocity[1];stepAerial(f.m,0,DT,f.time+f.m.age,f.s);
   if(f.m.aerial.phase==='flight')assert.ok(Math.abs(f.m.aerial.position[1]-stepAirVertical(y,vy,DT,f.m.aerial.airProfile!)[0])<1e-8);
   peak=Math.max(peak,f.m.aerial.height);
  }
  t.diagnostic(JSON.stringify({id,phase:f.m.aerial.phase,peak,impact:f.m.aerial.impact,angle:f.m.aerial.landingAngle}));
  assert.equal(f.m.aerial.phase,'landing');assert.ok(peak>4.5);
 }
});

function scoringFixture(){
 const f=fixture(),score=createSurfScoring();f.m.aerial.superAir=superAirAtLaunch(f.approach,f.time,f.s);f.m.aerial.phase='flight';f.m.aerial.height=5;
 f.m.aerial.scoringSpin=Math.PI*2;f.m.pressure=0;f.m.bank=0;
 const tick=()=>{f.m.age+=DT;return score.step(f.m,DT);};
 for(let i=0;i<120;i++)tick();
 f.m.aerial.phase='landing';f.m.aerial.landingAngle=.1;f.m.aerial.impact=7;f.m.heading=f.m.course=0;f.m.u=.22;f.m.speed=10;
 return {...f,score,tick};
}
test('×2 belongs only to this air and banks once after .75 s controlled ride-out, never first contact',()=>{
 const f=scoringFixture();assert.equal(f.score.total,0);assert.equal(f.score.active?.multiplier,2);
 for(let i=0;i<89;i++)assert.equal(f.tick().length,0);assert.equal(f.score.total,0);assert.ok(f.score.awaitingRideOut);
 const result=f.tick();assert.equal(result.length,1);assert.equal(result[0].status,'banked');assert.equal(result[0].multiplier,2);
 const base=scoreAir({duration:1,height:5,spin:Math.PI*2,holds:{},landingAngle:.1,impact:7,landed:true});
 assert.equal(result[0].factors?.difficulty,base.basis?.difficulty);assert.equal(result[0].points,Math.round(formulaPoints(result[0].factors!)*2));assert.equal(f.score.total,result[0].points);
 for(let i=0;i<100;i++)assert.equal(f.tick().length,0);
 f.score.reset();assert.equal(f.score.total,0);assert.equal(f.score.awaitingRideOut,false);
 assert.equal(createAerialState().superAir,null);assert.deepEqual(createAerialState().spentSuperWedges,[]);
});
test('wipeout before or after touchdown loses the entire provisional air',()=>{
 for(const delay of [0,50]){
  const f=scoringFixture();for(let i=0;i<delay;i++)f.tick();f.m.aerial.phase='wipeout';
  const lost=f.tick();assert.equal(lost.length,1);assert.equal(lost[0].points,0);assert.equal(lost[0].status,'bailed');assert.equal(f.score.total,0);
  assert.equal(f.tick().length,0);
 }
});
test('imperfect but made contact loses ×2; unstable recovery times out without banking',()=>{
 const f=scoringFixture();f.m.aerial.landingAngle=.8;
 for(let i=0;i<90;i++)f.tick();assert.equal(f.score.last?.multiplier,1);assert.equal(f.score.last?.status,'banked');
 const g=scoringFixture();g.m.speed=2;
 for(let i=0;i<310;i++)g.tick();assert.equal(g.score.total,0);assert.equal(g.score.last?.status,'bailed');assert.match(g.score.last!.detail,/No controlled ride-out/);
});
test('recovery must be consecutive; pause, duplicate samples and a second launch cannot bank early',()=>{
 const f=scoringFixture();for(let i=0;i<60;i++)f.tick();
 const snapshot=JSON.stringify(f.score.active);f.score.step(f.m,0);f.score.step(f.m,DT);assert.equal(JSON.stringify(f.score.active),snapshot);
 f.m.slipTime=.3;f.tick();f.m.slipTime=0;for(let i=0;i<60;i++)f.tick();assert.equal(f.score.total,0);
 f.m.aerial.phase='launch';const result=f.tick();assert.equal(result[0].status,'bailed');assert.equal(f.score.total,0);
});
test('pooled rail flames attach to the board, freeze on pause and extinguish on contact/failure/reset',()=>{
 const f=fixture(),flames=createSuperAirFlames(),pos=new Vector3(2,5,8),q=new Quaternion();
 f.m.aerial.superAir=superAirAtLaunch(f.approach,f.time,f.s);f.m.aerial.phase='flight';
 flames.update(f.m.aerial,pos,q,1);flames.update(f.m.aerial,pos,q,1.1);assert.ok(flames.mesh.visible);
 const geometry=flames.mesh.geometry,before=Array.from(geometry.attributes.position.array),ages=Array.from(geometry.attributes.aLife.array);
 assert.ok(before.every(Number.isFinite));assert.ok(ages.some(n=>n>0));
 flames.update(f.m.aerial,pos,q,1.1);assert.deepEqual(Array.from(geometry.attributes.position.array),before);assert.deepEqual(Array.from(geometry.attributes.aLife.array),ages);
 for(const phase of ['landing','wipeout','grounded'] as const){f.m.aerial.phase=phase;flames.update(f.m.aerial,pos,q,1.2);assert.equal(flames.mesh.visible,false);}
 flames.update(undefined,pos,q,0);assert.equal(flames.mesh.visible,false);flames.dispose();
});
test('real held/released approach launches, lands and banks on both breaks; no seeded charge or forced landing',t=>{
 // (At full speed and at the game's RIDER SPEED, 90% since Oct 14: ride-pace.ts.)
 for(const speed of [1,.9])for(const id of ['cloudbreak','jbay'] as const){
  setRideSpeed(speed);
  const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
  const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.aerial.trick.catchMode='manual';const score=createSurfScoring(),phases=new Set<string>();
  const events:TrickScore[]=[];
  for(let i=0;i<700&&!m.reason&&!events.some(e=>e.kind==='air');i++){
   stepDynamicRide(m,0,DT,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m)},{stall:0,armDrag:0});
   phases.add(m.aerial.phase);events.push(...score.step(m,DT));
  }
  setRideSpeed(1);
  t.diagnostic(JSON.stringify({id,speed,phase:m.aerial.phase,age:m.age,events}));
  assert.ok(phases.has('flight')&&phases.has('landing'));assert.equal(events.length,1);assert.equal(events[0].status,'banked');assert.equal(events[0].multiplier,2,`${id} at ${speed*100}%`);
 }
});

// These fixtures exercise an already-earned Super Air.
function startDynamicRide(...args:Parameters<typeof startUnchargedRide>){const m=startUnchargedRide(...args);m.aerial.superAirReady=true;return m;}
