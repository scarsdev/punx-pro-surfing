import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {createSurfScoring,scoreAir,type AirPerformance} from './surf-scoring';
import {formulaPoints} from './surf-score-formula';
import {createFlowmeter} from './surf-flowmeter';
import {setSuperAirGrade,superAirAirtimeScale,superAirFlameIntensity} from './surf-super-air';
import {createAerialState,tryAerialLaunch} from './surf-aerial';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {setRideSpeed} from './ride-pace';
import {createBreakProfile,type BreakId} from './break-profile';
import {ridingDefaults,defaults} from './wave';
import {superAirPracticeSetup,superAirDemoHeld} from './surf-super-air-practice';
import {createSuperAirFlames} from './surf-super-air-effects';
import {createSuperAirTape} from './super-air-replay';
import {MANEUVER_BANDS,type ManeuverClass} from './surf-wave-judging';
import type {TrickScore} from './surf-scoring';
const perfect=(id:number,maneuver:ManeuverClass):TrickScore=>({id,kind:MANEUVER_BANDS[maneuver].family==='air'?'air':'turn',name:MANEUVER_BANDS[maneuver].label,points:500,quality:.8,tier:3,rating:'sick bruh',
 status:'banked',detail:'',duration:1,held:0,rotation:0,landingAngle:null,maneuver,execution:'perfect',waveHeight:2});

// Flow meter v2 (Oct 16 2026): a super air spends about a zone, so ON FIRE gives two in a row and the third waits for the
// meter to heat back up to HOT. (It used to empty a full meter each time.)
test('ON FIRE gives two super airs in a row, the second the bigger repeat; the third waits for HOT again',()=>{
 const flow=createFlowmeter();
 const launch=()=>{
  const m=startDynamicRide(26.125,defaults);
  Object.assign(m,{u:.25,heading:1.05,course:1.05,speed:9,velocityAlong:4,velocityAcross:8});
  Object.assign(m.aerial,{superAirReady:flow.ready,nextSuperAir:flow.superAirsUsed+1,wasHeld:true,charge:.45});
  assert.ok(tryAerialLaunch(m,false,1/120,26.125,defaults));
  if(m.aerial.superAir)assert.ok(flow.consume());
  return m.aerial;
 };
 flow.fillForPractice();
 const first=launch();assert.equal(first.superAir?.waveOrdinal,1);assert.equal(first.superAir?.multiplier,2);assert.equal(flow.superAirsUsed,1);
 const second=launch();assert.equal(second.superAir?.waveOrdinal,2);assert.equal(second.superAir?.multiplier,3);
 assert.equal(superAirAirtimeScale(second.superAir),1.3);assert.equal(superAirFlameIntensity(second.superAir),2);
 assert.equal(flow.superAirsUsed,2);assert.equal(flow.ready,false);assert.equal(launch().superAir,null);assert.equal(flow.consume(),false);
 // Heat it back up to HOT with perfect moves of different kinds; a failed launch doesn't spend it.
 const kinds:ManeuverClass[]=['re-entry','cutback','snap','air-reverse','tail-release','floater'];
 for(let i=0;!flow.ready&&i<kinds.length;i++)flow.move(perfect(i+1,kinds[i]));
 assert.ok(flow.ready);
 const failed=startDynamicRide(26.125,defaults);
 Object.assign(failed.aerial,{superAirReady:flow.ready,nextSuperAir:3,wasHeld:true,charge:.45});
 failed.u=.1;assert.equal(tryAerialLaunch(failed,false,1/120,26.125,defaults),false);
 assert.equal(flow.superAirsUsed,2);assert.ok(flow.ready);
 const third=launch();
 assert.equal(third.superAir?.waveOrdinal,3);assert.equal(superAirAirtimeScale(third.superAir),1.3,'bonus never compounds');
 flow.fillForPractice();flow.nextWave();
 assert.ok(flow.ready,'carried heat is preserved');assert.equal(flow.superAirsUsed,0);
 const newWave=launch();assert.equal(superAirAirtimeScale(newWave.superAir),1,'new wave starts with a normal Super Air');assert.equal(newWave.superAir?.multiplier,2);
 flow.reset();assert.equal(flow.superAirsUsed,0);assert.equal(flow.points,0);
});

function fly(id:BreakId,ordinal:number,hz:number){
 const s={...ridingDefaults,profile:createBreakProfile(id)},setup=superAirPracticeSetup(s)!;
 const m=startDynamicRide(setup.time,s);Object.assign(m,setup);
 Object.assign(m.aerial,{superAirReady:true,nextSuperAir:ordinal});let peak=0;
 for(let frame=0;frame<hz*10&&!m.reason&&m.aerial.phase!=='landing'&&m.aerial.phase!=='wipeout';frame++){
  stepDynamicRide(m,0,1/hz,setup.time+m.age,s,0,0,0,0,0,{held:superAirDemoHeld(m),catchMode:'auto',carryAssist:true},{stall:0,armDrag:0});
  peak=Math.max(peak,m.aerial.height);
 }
 return {air:m.aerial,peak};
}
// (And at the game's RIDER SPEED, 90% since Oct 14: ride-pace.ts. At the pro grade's long flight, past the old five-second
// timeout, and a learner's, surf-super-air.ts SUPER_AIR_GRADES: from Snapper's practice launch a learner's ~2.6 s flight
// comes down as its lip pitches there, as does an ordinary air's at Cloudbreak and J-Bay, so it is left out.)
for(const grade of ['pro','grom'] as const)for(const speed of [1,.9])for(const hz of [30,120])for(const id of ['cloudbreak','jbay','snapper','teahupoo'] as const){
 if(grade==='grom'&&id==='snapper')continue;
 test(`${id} repeat air gives 30% more actual airtime and a physical landing at ${hz}Hz${speed<1?` at ${speed*100}% rider speed`:''}${grade==='pro'?'':' (a grom\'s super air)'}`,()=>{
  setRideSpeed(speed);setSuperAirGrade(grade);
  try{
  const first=fly(id,1,hz),second=fly(id,2,hz);
  assert.equal(first.air.phase,'landing');assert.equal(second.air.phase,'landing',second.air.failure);
  assert.ok(Math.abs(second.air.flightTime/first.air.flightTime-1.3)<.02,'moving-wave touchdown stays within 2% of the 30% arc extension');
  assert.ok(second.peak>first.peak*1.2);assert.ok(Math.abs(second.air.launchVy-first.air.launchVy)<1e-9,'sustain lift instead of increasing touchdown speed');
  // (Teahupoʻo's lands round its bending end bowl at about 5 s, the West Bowl of Oct 29 2026: the others fly on past it.)
  assert.equal(second.air.landings,1);if(grade==='pro'&&id!=='teahupoo')assert.ok(second.air.flightTime>5,'old five-second timeout cannot cut off the reward');
  }finally{setRideSpeed(1);setSuperAirGrade('grom');}
 });
}

test('repeat flame is twice as luminous with a larger wake, without extra meshes or live-state mutation',t=>{
 const normal=createSuperAirFlames(),repeat=createSuperAirFlames();t.after(()=>{normal.dispose();repeat.dispose();});
 const a=createAerialState();a.phase='flight';a.velocity=[15,4,2];a.superAir={wedge:'flow',multiplier:2,liftScale:1.22,waveOrdinal:1};
 const b=structuredClone(a);b.superAir!.waveOrdinal=2;const before=structuredClone(b),p=new Vector3(),q=new Quaternion();
 normal.update(a,p,q,2);repeat.update(b,p,q,2);
 assert.deepEqual(b,before);assert.equal(normal.mesh.material.uniforms.uIntensity.value,1);assert.equal(repeat.mesh.material.uniforms.uIntensity.value,2);
 assert.equal(repeat.mesh.geometry.attributes.position.count,normal.mesh.geometry.attributes.position.count);
 const tailExtent=(f:typeof normal)=>{
  const g=f.mesh.geometry;let max=0;
  for(let i=0;i<g.attributes.position.count;i++)if(g.attributes.aKind.getX(i)===2)max=Math.max(max,new Vector3().fromBufferAttribute(g.attributes.position,i).length());
  return max;
 };
 assert.ok(tailExtent(repeat)>tailExtent(normal)*1.35);
 const snapshot=Array.from(repeat.mesh.geometry.attributes.position.array);
 repeat.update(b,p,q,2);assert.deepEqual(Array.from(repeat.mesh.geometry.attributes.position.array),snapshot,'pause freezes the effect');
 repeat.update(a,p,q,2);assert.equal(repeat.mesh.material.uniforms.uIntensity.value,1,'seek to a first-air frame clears blue intensity at the same timestamp');
 assert.deepEqual(Array.from(repeat.mesh.geometry.attributes.position.array),Array.from(normal.mesh.geometry.attributes.position.array));
 repeat.reset();assert.equal(repeat.mesh.material.uniforms.uIntensity.value,1);assert.equal(repeat.mesh.visible,false);
});

test('replay preserves the earned flame tier on its source frames',()=>{
 const tape=createSuperAirTape<number>();tape.begin();
 for(let i=0;i<6;i++)tape.capture({time:i,height:i,pose:i,air:{age:i,velocity:[12,2,3],waveOrdinal:2}});
 tape.contact();tape.finish({outcome:'landed',name:'Super Air',points:2000,reason:''});
 for(let i=0;i<20;i++)tape.wait(.1);assert.ok(tape.start());
 const frame=tape.sample()!;assert.equal(superAirFlameIntensity(frame.a.air),2);assert.equal(superAirFlameIntensity(frame.b.air),2);
});

const airPerformance:AirPerformance={duration:1,height:6,spin:Math.PI*2,holds:{indy:.8},landingAngle:0,impact:7,landed:true};
test('second-air ×3 applies once to the full trick sequence; imperfect contact drops the bonus',()=>{
 const moves:AirPerformance['moves']=[{kind:'special',id:'backflip',turns:1,timing:'clean'},{kind:'grab',id:'indy'}];
 const p={...airPerformance,moves,trickCaught:true};
 const base=scoreAir(p),first=scoreAir({...p,superAir:true,superAirMultiplier:2}),second=scoreAir({...p,superAir:true,superAirMultiplier:3});
 assert.equal(second.multiplier,3);assert.ok(Math.abs(second.points-base.points*3)<=2);
 assert.ok(Math.abs(second.points-first.points*1.5)<=2);
 const sketchy=scoreAir({...p,superAir:true,superAirMultiplier:3,landingAngle:.7});
 assert.equal(sketchy.multiplier,1);assert.equal(sketchy.points,scoreAir({...p,landingAngle:.7}).points);
 assert.equal(scoreAir({...p,superAir:true,superAirMultiplier:3,trickCaught:false}).points,0);
 assert.equal(scoreAir({...p,superAir:false,superAirMultiplier:3}).points,base.points,'ordinary air cannot inherit the boost');
});
function scoreRepeat(catchMode:'auto'|'manual'){
 const m=startDynamicRide(26.125,defaults),score=createSurfScoring();
 Object.assign(m,{u:.22,speed:10,heading:0,course:0,pressure:0,bank:0});
 Object.assign(m.aerial,{phase:'flight',height:6,scoringSpin:Math.PI*2,superAir:{wedge:'flow',multiplier:3,liftScale:1.22,waveOrdinal:2}});
 m.aerial.trick.catchMode=catchMode;
 const tick=()=>{m.age+=1/120;return score.step(m,1/120);};
 for(let i=0;i<120;i++)tick();
 return {m,score,tick};
}
for(const mode of ['auto','manual'] as const)test(`second-air multiplier is captured at takeoff, displayed and banked once with ${mode} catch`,()=>{
 const {m,score,tick}=scoreRepeat(mode);
 assert.equal(score.active?.multiplier,3);assert.equal(score.total,0);assert.match(score.active!.detail,/×3.*provisional/);
 m.aerial.superAir!.multiplier=2; // A later live-state change must not rewrite this flight's reward.
 Object.assign(m.aerial,{phase:'landing',landingAngle:0,impact:7});
 const wait=mode==='auto'?0:89;
 for(let i=0;i<wait;i++){assert.equal(tick().length,0);assert.equal(score.total,0);}
 const events=tick();assert.equal(events.length,1);assert.equal(events[0].multiplier,3);assert.equal(events[0].status,'banked');
 // Since the scoring-refinement pass live airs bank formula factors from ride telemetry (commitment, speed/power/flow),
 // so compare against this flight's own factors (as surf-super-air.test.ts does) rather than the static fixture.
 const base=scoreAir({...airPerformance,holds:{}});assert.equal(events[0].factors?.difficulty,base.basis?.difficulty);assert.equal(events[0].points,Math.round(formulaPoints(events[0].factors!)*3));
 const total=score.total;m.reason='Later wipeout';tick();assert.equal(score.total,total);assert.equal(tick().length,0);
});
test('bailing a second Super Air loses its entire provisional ×3 score',()=>{
 const {m,score,tick}=scoreRepeat('auto');m.aerial.phase='wipeout';
 const events=tick();assert.equal(events.length,1);assert.equal(events[0].status,'bailed');assert.equal(events[0].points,0);assert.equal(score.total,0);
});
