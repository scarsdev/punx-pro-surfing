import test from 'node:test';
import assert from 'node:assert/strict';
import {createFlowmeter,flowZoneAt,takeoffLateness,FLOW,FLOW_DIFFICULTY,FLOW_STALL,FLOW_ZONES,type FlowEvent,type FlowStepInput} from './surf-flowmeter';
import {MANEUVER_BANDS,type Execution,type ManeuverClass} from './surf-wave-judging';
import type {TrickScore} from './surf-scoring';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {superAirPracticeSetup} from './surf-super-air-practice';
import {tryAerialLaunch} from './surf-aerial';
import {superAirApproachRail} from './surf-super-air-approach';
import {createBreakProfile} from './break-profile';
import {defaults,ridingDefaults} from './wave';

// Flow meter v2 (user's v1 scope, Oct 16 2026): the bar moves both ways and heats from how the wave is surfed, not from
// air-combo points. The old one-way meter's tests (point capacities, combo eligibility, emptied by a super air) went with it.
const KIND={rail:'turn',lip:'turn',air:'air',barrel:'barrel'} as const;
const move=(id:number,maneuver:ManeuverClass,execution:Execution,extra:Partial<TrickScore>={}):TrickScore=>({
 id,kind:KIND[MANEUVER_BANDS[maneuver].family],name:MANEUVER_BANDS[maneuver].label,points:500,quality:.8,tier:3,rating:'sick bruh',
 status:'banked',detail:'',duration:1,held:0,rotation:0,landingAngle:null,maneuver,execution,waveHeight:2,...extra});
const gain=(f:ReturnType<typeof createFlowmeter>,act:()=>unknown)=>{const before=f.ratio;act();return f.ratio-before;};
const kinds=(events:readonly FlowEvent[])=>events.map(e=>e.kind);
const ride=(over:Partial<FlowStepInput>={}):FlowStepInput=>({dt:.05,riding:true,grounded:true,inBarrel:false,speed:9,x:0,...over});
/** Ride for `seconds` at 20 Hz; every event the meter gives back. */
function rideFor(f:ReturnType<typeof createFlowmeter>,seconds:number,over:Partial<FlowStepInput>={}){
 const events:FlowEvent[]=[];for(let t=0;t<seconds-1e-9;t+=.05)events.push(...f.step(ride(over)));return events;
}

test('zones run COLD → WARM → HOT → ON FIRE: each hotter zone pays more points, tightens the perfect window and opens more',()=>{
 assert.deepEqual(FLOW_ZONES.map(z=>z.id),['cold','warm','hot','fire']);assert.equal(FLOW_ZONES[0].from,0);
 for(let i=1;i<FLOW_ZONES.length;i++){
  const a=FLOW_ZONES[i-1],b=FLOW_ZONES[i];
  assert.ok(b.from>a.from&&b.from<1);assert.ok(b.points>a.points);assert.ok(b.perfectWindow<a.perfectWindow&&b.perfectWindow>0);
  assert.equal(flowZoneAt(b.from).id,b.id);assert.equal(flowZoneAt(b.from-1e-6).id,a.id);
 }
 const f=createFlowmeter();
 assert.equal(f.zone.id,'cold');assert.equal(f.multiplier,1);assert.equal(f.perfectWindow,1);
 assert.equal(f.tubeStallUnlocked,false,'the tube stall needs WARM (user, Oct 16)');assert.equal(f.ready,false,'the super air needs HOT');
 f.fillForPractice();assert.equal(f.zone.id,'fire');assert.ok(f.tubeStallUnlocked);assert.ok(f.ready);
});

test('a perfect major heats it more than a clean one, sloppy airs cool it, and a bottom turn (a join, not a move) leaves it be',()=>{
 const perfect=createFlowmeter('medium'),clean=createFlowmeter('medium'),join=createFlowmeter('medium');
 const p=gain(perfect,()=>perfect.move(move(1,'re-entry','perfect'))),c=gain(clean,()=>clean.move(move(1,'re-entry','clean')));
 const b=gain(join,()=>join.move(move(1,'bottom-turn','perfect')));
 assert.ok(p>c&&c>0,`perfect ${p} > clean ${c} > 0`);assert.equal(b,0,`bottom turn ${b}`);
 const f=createFlowmeter('medium');f.fillForPractice();
 const events=f.move(move(2,'air-360','sloppy'));
 assert.ok(events.some(e=>e.kind==='sloppy'&&e.demerit));assert.ok(f.ratio<1);
 const carve=createFlowmeter('medium');carve.fillForPractice();carve.move(move(3,'cutback','sloppy'));
 assert.ok(carve.ratio>=f.ratio,'only a sloppy landing is a demerit; a sloppy turn just earns nothing');
});

test('the same move back to back cools it and earns nothing, a bottom turn between does not break the repeat, a new kind adds variety',()=>{
 const f=createFlowmeter();
 assert.ok(kinds(f.move(move(1,'re-entry','perfect'))).includes('variety'));
 f.move(move(2,'bottom-turn','clean'));
 const before=f.ratio,repeat=f.move(move(3,'re-entry','perfect'));
 assert.deepEqual(kinds(repeat),['repeat']);assert.ok(repeat[0].demerit);assert.ok(f.ratio<before);
 const next=f.move(move(4,'cutback','perfect'));assert.ok(kinds(next).includes('variety'));assert.ok(kinds(next).includes('perfect'));
 assert.ok(!kinds(f.move(move(5,'re-entry','perfect'))).includes('variety'),'a kind done earlier on the wave is not new');
});

test('each move counts once (a ride-out bonus re-sends the banked card) and building moves wait',()=>{
 const f=createFlowmeter();
 assert.equal(f.move(move(1,'snap','perfect',{status:'building'})).length,0);
 assert.ok(f.move(move(1,'snap','perfect')).length>0);
 const after=f.ratio;assert.equal(f.move(move(1,'snap','perfect',{points:900})).length,0);assert.equal(f.ratio,after);
});

test('a Lame is a demerit, bails that come with a wipeout are left to it, and a wipeout is a big cut once a wave, never all of it',()=>{
 const f=createFlowmeter('medium');f.fillForPractice();
 assert.equal(f.move(move(1,'air-180','clean',{status:'bailed'})).length,0);assert.equal(f.ratio,1);
 const lame=f.move(move(2,'cutback','sloppy',{status:'bailed',lame:true}));
 assert.deepEqual(kinds(lame),['lame']);assert.ok(Math.abs(f.ratio-(1-FLOW.sloppy))<1e-9);
 const wipe=f.wipeout();assert.deepEqual(kinds(wipe),['wipeout']);
 assert.ok(FLOW.wipeout>FLOW.sloppy&&FLOW.sloppy>FLOW.stall,'large, medium, small');
 assert.ok(f.ratio>0,'not a full reset');assert.equal(f.wipeout().length,0,'once a wave');
 f.nextWave();assert.equal(f.wipeout().length,1);
});

test('a demerit on an empty bar still shows',()=>{
 const f=createFlowmeter(),[wipe]=f.wipeout();
 assert.equal(wipe.amount,0);assert.equal(wipe.demerit,true);assert.equal(f.ratio,0);
});

test('linked sections: a move banked in a section with no stall in it heats it on into the next; a stall breaks the link',()=>{
 const f=createFlowmeter(),a={label:'Rock',flags:[]},b={label:'Superbank',flags:[]},c={label:'Kirra',flags:[]};
 rideFor(f,2,{section:a});f.move(move(1,'re-entry','clean'));
 assert.ok(kinds(f.step(ride({section:b}))).includes('linked'));
 // Back over the edge into the section already ridden: not a new one.
 f.move(move(2,'cutback','clean'));assert.ok(!kinds(f.step(ride({section:a}))).includes('linked'));
 const g=createFlowmeter();
 rideFor(g,2,{section:a});g.move(move(1,'re-entry','clean'));
 assert.ok(kinds(rideFor(g,FLOW_STALL.seconds+.1,{section:a,speed:2})).includes('stall'));
 assert.ok(!kinds(g.step(ride({section:b}))).includes('linked'),'stalled in it');
 assert.ok(!kinds(g.step(ride({section:c}))).includes('linked'),'nothing banked in it');
});

test('a speed stall cools it once until back up to speed, never in the tube, in the air or straight after the pop',()=>{
 const f=createFlowmeter();f.fillForPractice();
 assert.equal(rideFor(f,FLOW_STALL.grace-.1,{speed:1}).length,0,'just popped up');
 assert.deepEqual(kinds(rideFor(f,2,{speed:1})),['stall']);
 assert.equal(rideFor(f,1,{speed:(FLOW_STALL.speed+FLOW_STALL.rearm)/2}).length,0,'not rearmed below the rearm speed');
 assert.equal(rideFor(f,1,{speed:1}).length,0);
 rideFor(f,.2,{speed:FLOW_STALL.rearm+1});assert.deepEqual(kinds(rideFor(f,1,{speed:1})),['stall']);
 rideFor(f,.2,{speed:FLOW_STALL.rearm+1});
 assert.equal(rideFor(f,2,{speed:1,inBarrel:true}).length,0,'a tube stall is not a speed stall');
 assert.equal(rideFor(f,2,{speed:1,grounded:false}).length,0,'airborne');
 assert.equal(rideFor(f,2,{speed:1,riding:false}).length,0,'not riding');
});

test('a pump stroke that spends its load for nothing is a wasted pump; one that drives, or ends in the air, is not',()=>{
 const stroke=(f:ReturnType<typeof createFlowmeter>,work:number,end:Partial<FlowStepInput>={})=>{
  rideFor(f,FLOW_STALL.grace+.1);
  f.step(ride({drive:{releasing:false,charge:4,work:10}}));f.step(ride({drive:{releasing:true,charge:2,work:10}}));
  return kinds(f.step(ride({...end,drive:{releasing:false,charge:0,work:10+work}})));
 };
 assert.deepEqual(stroke(createFlowmeter(),.1),['mistimed-pump']);
 assert.deepEqual(stroke(createFlowmeter(),2),[]);
 assert.deepEqual(stroke(createFlowmeter(),0,{grounded:false}),[],'launched off the lip');
 assert.deepEqual(stroke(createFlowmeter(),0,{speed:13}),[],'topped out on speed');
});

test('a late drop heats it by how late: nothing at the sweet spot, the most at the latest pop, once a wave',()=>{
 const w={late:4,sweet:9};
 assert.equal(takeoffLateness(w.sweet,w),0);assert.equal(takeoffLateness(w.sweet+10,w),0);
 assert.equal(takeoffLateness(w.late,w),1);assert.equal(takeoffLateness((w.late+w.sweet)/2,w),.5);assert.equal(takeoffLateness(NaN,w),0);
 const latest=createFlowmeter(),middling=createFlowmeter(),early=createFlowmeter();
 assert.ok(gain(latest,()=>latest.takeoff(1))>gain(middling,()=>middling.takeoff(.5)));assert.ok(middling.ratio>0);
 assert.equal(early.takeoff(.1).length,0);assert.equal(latest.takeoff(1).length,0,'once a wave');
});

test('riding a closeout section under control heats it a little each second, capped each wave',()=>{
 const f=createFlowmeter('medium'),closeout={label:'Closeout',flags:['closeout']};
 const events=rideFor(f,20,{section:closeout});
 assert.ok(events.every(e=>e.kind==='closeout'));assert.ok(Math.abs(f.ratio-FLOW.closeoutPerWave)<1e-9);
 const slow=createFlowmeter();assert.ok(!kinds(rideFor(slow,1.2,{section:closeout,speed:2})).includes('closeout'));
});

test('the heat carries to the next wave and a new session starts COLD; move ids count again on a new wave',()=>{
 const f=createFlowmeter();f.move(move(1,'re-entry','perfect'));const heat=f.ratio;
 f.nextWave();assert.equal(f.ratio,heat);assert.ok(f.move(move(1,'re-entry','perfect')).length>0,'scoring ids restart each wave');
 f.reset();assert.equal(f.ratio,0);assert.equal(f.zone.id,'cold');
});

test('super air: HOT gives one, ON FIRE two in a row, COLD and WARM none',()=>{
 const f=createFlowmeter();assert.equal(f.consume(),false);
 f.fillForPractice();assert.equal(f.consume(),true);assert.ok(f.ready,'from ON FIRE still HOT');
 assert.equal(f.consume(),true);assert.equal(f.ready,false);assert.equal(f.zone.id,'warm');assert.equal(f.consume(),false);
 assert.equal(f.superAirsUsed,2);f.nextWave();assert.equal(f.superAirsUsed,0);
 assert.ok(Math.abs(f.ratio-(1-2*FLOW.superAirCost))<1e-9);
});

test('easy fills faster and cools slower than hard',()=>{
 const easy=createFlowmeter('easy'),hard=createFlowmeter('hard');
 assert.ok(gain(easy,()=>easy.move(move(1,'snap','perfect')))>gain(hard,()=>hard.move(move(1,'snap','perfect'))));
 easy.fillForPractice();hard.fillForPractice();
 assert.ok(gain(easy,()=>easy.wipeout())>gain(hard,()=>hard.wipeout()),'a smaller cut on easy');
 assert.ok(FLOW_DIFFICULTY.easy.fill>FLOW_DIFFICULTY.medium.fill&&FLOW_DIFFICULTY.medium.fill>FLOW_DIFFICULTY.hard.fill);
});

test('a clean tube exit heats it more the deeper it was ridden',()=>{
 const shallow=createFlowmeter(),deep=createFlowmeter();
 const s=shallow.move(move(1,'barrel','clean',{duration:2,depth:.2})),d=deep.move(move(1,'barrel','clean',{duration:2,depth:.9}));
 assert.ok(kinds(s).includes('tube-exit'));assert.ok(deep.ratio>shallow.ratio);assert.ok(kinds(d).includes('tube-exit'));
});

test('wildlife heats it; hazards and drop-ins cool it (their systems are still to come)',()=>{
 const f=createFlowmeter();f.fillForPractice();
 assert.ok(gain(f,()=>f.hazard())<0);assert.ok(gain(f,()=>f.dropIn())<-FLOW.hazard*FLOW_DIFFICULTY.easy.drain+1e-9);
 assert.ok(gain(f,()=>f.wildlife())>0);
});

for(const ready of [false,true])test(`physical apex launch ${ready?'spends ready permission':'cannot grant Super Air with a cold meter'}`,()=>{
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
for(const hz of [30,60,120])test(`a HOT meter produces one held-input Super Air at ${hz}Hz and spends a zone`,()=>{
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);
 const f=createFlowmeter();f.fillForPractice();
 let launched=false;
 for(let frame=0;frame<hz*4&&!m.reason;frame++){
  m.aerial.superAirReady=f.ready;const grounded=m.aerial.phase==='grounded';
  stepDynamicRide(m,0,1/hz,setup.time+m.age,s,0,0,0,0,0,{held:true});
  if(grounded&&m.aerial.superAir&&m.aerial.phase!=='grounded'){assert.equal(f.consume(),true);launched=true;break;}
 }
 assert.ok(launched);assert.ok(Math.abs(f.ratio-(1-FLOW.superAirCost))<1e-9);
});

// The next ordinary launch upgrades even without a named ramp/profile,
// below the former Super Air speed/load thresholds, or with a held basic pop.
for(const hz of [30,60,120])for(const held of [false,true])test(`a HOT meter upgrades the next ordinary ${held?'held':'released'} air at ${hz}Hz`,()=>{
 const time=26.125,dt=1/hz,m=startDynamicRide(time,defaults),f=createFlowmeter();
 // ON FIRE, one spent: HOT with one super air left.
 f.fillForPractice();f.consume();
 Object.assign(m,{u:.25,heading:1.05,course:1.05,speed:6,velocityAlong:6*Math.cos(1.05),velocityAcross:6*Math.sin(1.05)});
 m.aerial.superAirReady=f.ready;m.aerial.wasHeld=true;m.aerial.charge=.13;
 const ordinary=structuredClone(m);ordinary.aerial.superAirReady=false;
 assert.ok(tryAerialLaunch(ordinary,held,dt,time,defaults));assert.equal(ordinary.aerial.superAir,null);
 assert.ok(tryAerialLaunch(m,held,dt,time,defaults));assert.equal(m.aerial.superAir?.multiplier,2);assert.equal(m.aerial.trick.multi,true);
 assert.ok(m.aerial.launchVy>ordinary.aerial.launchVy);assert.equal(m.aerial.superAirReady,false);
 assert.equal(f.consume(),true);assert.equal(f.consume(),false);assert.equal(f.ready,false);
 const launchVy=m.aerial.launchVy;assert.equal(tryAerialLaunch(m,held,dt,time,defaults),false);assert.equal(m.aerial.launchVy,launchVy);
 // The subsequent launch is ordinary until the meter heats back up to HOT.
 const next=structuredClone(ordinary);next.aerial.phase='grounded';next.aerial.armed=true;next.aerial.wasHeld=true;next.aerial.charge=.13;next.aerial.superAirReady=f.ready;
 assert.ok(tryAerialLaunch(next,held,dt,time,defaults));assert.equal(next.aerial.superAir,null);
});

test('a reheated meter upgrades another air at a previously used ramp',()=>{
 const s={...ridingDefaults,profile:createBreakProfile('snapper')},setup=superAirPracticeSetup(s)!,f=createFlowmeter();
 const spent:string[]=[];
 for(let id=1;id<=2;id++){
  f.fillForPractice();const m=startDynamicRide(setup.time,s);Object.assign(m,setup);m.u=.242;
  Object.assign(m.aerial,{superAirReady:f.ready,wasHeld:true,charge:.45,spentSuperWedges:[...spent]});
  assert.ok(tryAerialLaunch(m,false,1/120,setup.time,s));assert.ok(m.aerial.superAir);assert.equal(f.consume(),true);
  spent.push(...m.aerial.spentSuperWedges);
 }
});

test('failed launches and untouched input preserve a ready meter',()=>{
 for(const invalid of [{u:.12},{speed:2},{velocityAcross:1},{heading:-1}]){
  const m=startDynamicRide(26.125,defaults);Object.assign(m,{u:.25,heading:1.05,course:1.05,speed:9,velocityAlong:4,velocityAcross:8},invalid);
  Object.assign(m.aerial,{superAirReady:true,wasHeld:true,charge:.5});
  assert.equal(tryAerialLaunch(m,false,1/120,26.125,defaults),false);assert.equal(m.aerial.superAirReady,true);assert.equal(m.aerial.superAir,null);
 }
 const untouched=startDynamicRide(26.125,defaults);Object.assign(untouched,{u:.25,heading:1.05,speed:9,velocityAcross:8});untouched.aerial.superAirReady=true;
 assert.equal(tryAerialLaunch(untouched,false,1/120,26.125,defaults),false);assert.equal(untouched.aerial.superAirReady,true);
});

test('only a super air marks a spend; resets and practice fills are distinct',()=>{
 const f=createFlowmeter();assert.equal(f.change,'reset');const initial=f.revision;
 assert.equal(f.consume(),false);assert.equal(f.revision,initial);
 f.fillForPractice();assert.equal(f.change,'practice');assert.equal(f.consume(),true);assert.equal(f.change,'spent');
 f.consume();const spent=f.revision;assert.equal(f.consume(),false);assert.equal(f.revision,spent);
 f.reset();assert.equal(f.change,'reset');f.fillForPractice();assert.equal(f.change,'practice');
});

test('a goal\'s bonus (C-O-M-B-O) heats it by its amount, nothing for none',()=>{
 const f=createFlowmeter('medium');
 assert.deepEqual(kinds(f.bonus('C-O-M-B-O',.2)),['bonus']);assert.ok(Math.abs(f.ratio-.2)<1e-9);
 assert.equal(f.bonus('x',0).length,0);assert.equal(f.bonus('x',NaN).length,0);assert.equal(f.bonus('x',-1).length,0);
});
