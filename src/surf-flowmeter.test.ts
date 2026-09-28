import test from 'node:test';
import assert from 'node:assert/strict';
import {createFlowmeter,FLOW_CAPACITIES,qualifiesForFlow} from './surf-flowmeter';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {superAirPracticeSetup} from './surf-super-air-practice';
import {tryAerialLaunch} from './surf-aerial';
import {superAirApproachRail} from './surf-super-air-approach';
import {createBreakProfile} from './break-profile';
import {defaults,ridingDefaults} from './wave';
const bank=(id:number,points:number)=>({id,points,status:'banked' as const,kind:'air' as const,rotation:0,moves:[{kind:'grab' as const,id:'indy' as const},{kind:'grab' as const,id:'melon' as const}]});
test('only landed combo points fill in exact proportion, capped at one charge',()=>{
 const f=createFlowmeter();assert.equal(f.ready,false);
 for(const status of ['building','bailed'] as const)assert.equal(f.award({...bank(1,40000),status}),0);
 for(const points of [NaN,Infinity,-1,0])assert.equal(f.award(bank(1,points)),0);
 assert.equal(f.award(bank(1,5000)),5000);assert.equal(f.ratio,1/3);
 f.award(bank(2,9999));assert.equal(f.ready,false);
 assert.equal(f.award(bank(3,6000)),1);assert.equal(f.ready,true);assert.equal(f.points,FLOW_CAPACITIES.easy);
});
test('one landed combo creates one charge and ignores later bonus updates, even after spending',()=>{
 const f=createFlowmeter();f.award(bank(1,10000));assert.equal(f.award(bank(1,10000)),0);
 assert.equal(f.award(bank(1,12000)),0);assert.equal(f.points,10000);assert.equal(f.award(bank(1,100)),0);
 f.award(bank(2,5000));assert.equal(f.consume(),true);assert.equal(f.points,0);
 assert.equal(f.consume(),false);assert.equal(f.award(bank(1,12000)),0);assert.equal(f.award(bank(2,5000)),0);
 assert.equal(f.award(bank(3,500)),500);
});
test('next wave retains earned energy but new session clears it and reused score IDs',()=>{
 const f=createFlowmeter();f.award(bank(1,800));f.nextWave();f.award(bank(1,700));assert.equal(f.points,1500);
 f.reset();assert.equal(f.points,0);assert.equal(f.award(bank(1,400)),400);
});
for(const ready of [false,true])test(`physical apex launch ${ready?'spends ready permission':'cannot grant Super Air with empty flow'}`,()=>{
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.u=.242;
 m.aerial.superAirReady=ready;m.aerial.wasHeld=true;m.aerial.charge=.45;
 assert.equal(tryAerialLaunch(m,false,1/120,setup.time,s),true);
 assert.equal(!!m.aerial.superAir,ready);assert.equal(m.aerial.superAirReady,false);
});
test('locked meter leaves steering untouched and holding on flats cannot consume flow',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);
 assert.equal(superAirApproachRail(m,0,true,setup.time,s),0);
 m.aerial.superAirReady=true;m.u=.12;m.aerial.charge=.7;
 assert.equal(tryAerialLaunch(m,true,1/120,setup.time,s),false);assert.equal(m.aerial.superAirReady,true);
});
for(const hz of [30,60,120])test(`earned charge produces one held-input Super Air at ${hz}Hz and drains`,()=>{
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);
 const f=createFlowmeter();for(let id=1;id<=5;id++)f.award(bank(id,5000));
 let launched=false;
 for(let frame=0;frame<hz*4&&!m.reason;frame++){
  m.aerial.superAirReady=f.ready;const grounded=m.aerial.phase==='grounded';
  stepDynamicRide(m,0,1/hz,setup.time+m.age,s,0,0,0,0,0,{held:true});
  if(grounded&&m.aerial.superAir&&m.aerial.phase!=='grounded'){assert.equal(f.consume(),true);launched=true;break;}
 }
 assert.ok(launched);assert.equal(f.points,0);assert.equal(f.ready,false);
});

for(const difficulty of ['easy','medium','hard'] as const)test(`${difficulty} unlocks only at its exact point target`,()=>{
 const f=createFlowmeter(difficulty),target=FLOW_CAPACITIES[difficulty];
 f.award(bank(1,target-1));assert.equal(f.ready,false);assert.equal(f.capacity,target);
 f.award(bank(2,1));assert.equal(f.ready,true);assert.equal(f.consume(),true);assert.equal(f.points,0);
});
test('difficulty changes preserve earned points, re-evaluate readiness and never rescale points',()=>{
 const f=createFlowmeter('easy');f.award(bank(1,15000));assert.ok(f.ready);
 f.setDifficulty('medium');assert.equal(f.points,15000);assert.equal(f.ready,false);
 f.setDifficulty('hard');assert.equal(f.ratio,.3);f.setDifficulty('easy');assert.ok(f.ready);
});


test('single moves remain score-only even at high values; real air combinations qualify',()=>{
 const f=createFlowmeter(),combo=bank(1,5000);
 for(const kind of ['turn','barrel'] as const)assert.equal(f.award({...combo,kind}),0);
 for(const move of [
  {...combo,moves:[],rotation:0},
  {...combo,moves:[],rotation:1080},
  {...combo,moves:[{kind:'grab' as const,id:'indy' as const}]},
  {...combo,moves:[{kind:'special' as const,id:'backflip' as const,turns:3 as const,timing:'perfect' as const}]},
 ])assert.equal(f.award(move),0);
 assert.equal(f.points,0);
 assert.equal(qualifiesForFlow({...combo,moves:[{kind:'grab',id:'indy'}],rotation:180}),true,'spin plus grab is a combo');
 assert.equal(qualifiesForFlow({...combo,moves:[{kind:'special',id:'superman',turns:1,timing:'clean'},{kind:'grab',id:'indy'}]}),true);
 assert.equal(f.award(combo),5000);
 // This is the reported sequence: a combo, a small turn, then a ride-out bonus.
 assert.equal(f.award({...bank(2,350),kind:'turn',moves:[]}),0);
 assert.equal(f.award({...combo,points:5500}),0);
 assert.equal(f.points,5000);
});

test('failed or provisional combinations never create energy, but can charge once successfully banked',()=>{
 const f=createFlowmeter(),combo=bank(4,7000);
 assert.equal(f.award({...combo,status:'building'}),0);
 assert.equal(f.award({...combo,status:'bailed'}),0);
 assert.equal(f.award(combo),7000);
 assert.equal(f.award(combo),0);
});

test('practice charge is explicit and does not let ordinary moves bypass combo eligibility',()=>{
 const f=createFlowmeter();f.fillForPractice();assert.equal(f.ready,true);
 assert.equal(f.consume(),true);
 assert.equal(f.award({...bank(1,400),kind:'turn',moves:[]}),0);
 assert.equal(f.points,0);
});

// The next ordinary launch consumes flow even without a named ramp/profile,
// below the former Super Air speed/load thresholds, or with a held basic pop.
for(const hz of [30,60,120])for(const held of [false,true])test(`full flow upgrades the next ordinary ${held?'held':'released'} air at ${hz}Hz`,()=>{
 const time=26.125,dt=1/hz,m=startDynamicRide(time,defaults),f=createFlowmeter();
 f.award(bank(1,f.capacity));
 Object.assign(m,{u:.25,heading:1.05,course:1.05,speed:6,velocityAlong:6*Math.cos(1.05),velocityAcross:6*Math.sin(1.05)});
 m.aerial.superAirReady=f.ready;m.aerial.wasHeld=true;m.aerial.charge=.13;
 const ordinary=structuredClone(m);ordinary.aerial.superAirReady=false;
 assert.ok(tryAerialLaunch(ordinary,held,dt,time,defaults));assert.equal(ordinary.aerial.superAir,null);
 assert.ok(tryAerialLaunch(m,held,dt,time,defaults));assert.equal(m.aerial.superAir?.multiplier,2);assert.equal(m.aerial.trick.multi,true);
 assert.ok(m.aerial.launchVy>ordinary.aerial.launchVy);assert.equal(m.aerial.superAirReady,false);
 assert.equal(f.consume(),true);assert.equal(f.consume(),false);assert.equal(f.points,0);
 const launchVy=m.aerial.launchVy;assert.equal(tryAerialLaunch(m,held,dt,time,defaults),false);assert.equal(m.aerial.launchVy,launchVy);
 // The subsequent launch is ordinary until another combo fills the meter.
 const next=structuredClone(ordinary);next.aerial.phase='grounded';next.aerial.armed=true;next.aerial.wasHeld=true;next.aerial.charge=.13;next.aerial.superAirReady=f.ready;
 assert.ok(tryAerialLaunch(next,held,dt,time,defaults));assert.equal(next.aerial.superAir,null);
});

test('recharged flow upgrades another air at a previously used ramp',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s)!,f=createFlowmeter();
 const spent:string[]=[];
 for(let id=1;id<=2;id++){
  f.award(bank(id,f.capacity));const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.u=.242;
  Object.assign(m.aerial,{superAirReady:f.ready,wasHeld:true,charge:.45,spentSuperWedges:[...spent]});
  assert.ok(tryAerialLaunch(m,false,1/120,setup.time,s));assert.ok(m.aerial.superAir);assert.equal(f.consume(),true);
  spent.push(...m.aerial.spentSuperWedges);
 }
});

test('failed launches and untouched input preserve a full meter',()=>{
 for(const invalid of [{u:.12},{speed:2},{velocityAcross:1},{heading:-1}]){
  const m=startDynamicRide(26.125,defaults);Object.assign(m,{u:.25,heading:1.05,course:1.05,speed:9,velocityAlong:4,velocityAcross:8},invalid);
  Object.assign(m.aerial,{superAirReady:true,wasHeld:true,charge:.5});
  assert.equal(tryAerialLaunch(m,false,1/120,26.125,defaults),false);assert.equal(m.aerial.superAirReady,true);assert.equal(m.aerial.superAir,null);
 }
 const untouched=startDynamicRide(26.125,defaults);Object.assign(untouched,{u:.25,heading:1.05,speed:9,velocityAcross:8});untouched.aerial.superAirReady=true;
 assert.equal(tryAerialLaunch(untouched,false,1/120,26.125,defaults),false);assert.equal(untouched.aerial.superAirReady,true);
});

test('only successful consumption marks a drain; resets and practice fills are distinct',()=>{
 const f=createFlowmeter();assert.equal(f.change,'reset');const initial=f.revision;
 assert.equal(f.consume(),false);assert.equal(f.revision,initial);
 f.fillForPractice();assert.equal(f.change,'practice');assert.equal(f.consume(),true);assert.equal(f.change,'spent');
 const spent=f.revision;assert.equal(f.consume(),false);assert.equal(f.revision,spent);
 f.reset();assert.equal(f.change,'reset');f.fillForPractice();assert.equal(f.change,'practice');
});
