import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfScoring,scoreAir,scoreTurn,scoreBarrel,performanceTier,PERFORMANCE_RATINGS,type TrickScore} from './surf-scoring';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {createSurfLineDemo,startV4Ride} from './surf-line-demo';
import {stepBarrel} from './surf-barrel';
import {defaults,ridingDefaults,peelPosition,waveLifecycle} from './wave';

const DT=1/120,TIME=26.125;
const airExample={duration:2,height:4,spin:Math.PI*2,holds:{indy:1},landingAngle:0,impact:5,landed:true};
test('the exact five ratings are ordered by execution, not raw points',()=>{
 assert.deepEqual(PERFORMANCE_RATINGS,['kookin','who cares','yeah bruh','sick bruh','wow dawg']);
 assert.deepEqual([0,.2,.42,.65,.84,1].map(performanceTier),[0,1,2,3,4,4]);
 assert.equal(scoreAir({...airExample,spin:Math.PI*4,holds:{method:1.3}}).rating,'wow dawg');
 const poor=scoreAir({...airExample,spin:Math.PI*6,landingAngle:60*Math.PI/180,impact:11});
 assert.ok(poor.points>500);assert.ok(poor.tier<=1,'A large rotation cannot hide a sketchy landing');
});
test('held time, completed rotations and landing angle all affect air points',()=>{
 const short=scoreAir({...airExample,holds:{indy:.15}}),long=scoreAir(airExample);
 assert.ok(long.points>short.points);
 assert.ok(scoreAir({...airExample,spin:Math.PI*4}).points>long.points);
 assert.ok(scoreAir({...airExample,landingAngle:45*Math.PI/180}).points<long.points);
 assert.equal(scoreAir({...airExample,spin:Math.PI*1.8}).rotation,180,'Incomplete 360 is not rounded up');
 assert.equal(scoreAir({...airExample,spin:0,holds:{indy:.09}}).name,'Straight air','A tap is not a committed grab');
 const repeated=scoreAir({...airExample,holds:{indy:50}}),capped=scoreAir({...airExample,holds:{indy:2.5}});
 assert.equal(repeated.points,capped.points);
});
test('a sustained rail arc and speed retention improve turns; flat holding is bounded',()=>{
 const t={duration:1.2,arc:1.6,bank:.5,slip:.05,entrySpeed:12,exitSpeed:11.5,power:1,grab:0,minU:.195,maxU:.24};
 const good=scoreTurn(t);
 assert.equal(good.name,'Power carve');
 assert.ok(good.points>scoreTurn({...t,duration:.5,arc:.6}).points);
 assert.ok(good.quality>scoreTurn({...t,exitSpeed:5,slip:.65}).quality);
 assert.equal(scoreTurn({...t,power:0,grab:1,minU:.16}).name,'Grab-rail bottom turn');
 assert.equal(scoreTurn({...t,arc:3}).name,'Roundhouse cutback');
 assert.equal(scoreTurn({...t,duration:20,arc:20}).points,scoreTurn({...t,duration:5,arc:4.8}).points);
});
test('Square timing multiplies a committed power carve only at release',()=>{
 const t={duration:1.2,arc:Math.PI/2,bank:.5,slip:.05,entrySpeed:12,exitSpeed:11.5,power:1,grab:0,minU:.195,maxU:.24};
 const base=scoreTurn(t).points;
 assert.ok(scoreTurn({...t,timing:'perfect'}).points>base);
 assert.ok(scoreTurn({...t,timing:'good'}).points>base);
 assert.ok(scoreTurn({...t,timing:'sloppy'}).points<base);
 assert.equal(scoreTurn({...t,timing:'perfect'}).timing,'perfect');
});
test('barrels reward sustained cover and controlled exit',()=>{
 const b={duration:3,danger:.1,slip:.1,exitSpeed:11,clean:true};
 assert.ok(scoreBarrel({...b,duration:6}).points>scoreBarrel(b).points);
 assert.ok(scoreBarrel(b).quality>scoreBarrel({...b,danger:.85,slip:.7,exitSpeed:3}).quality);
});

function turnFixture(){
 const m=startDynamicRide(TIME,defaults),scoring=createSurfScoring();
 // (Up the face, a face carve: a bottom turn is no move of its own, below.)
 m.u=.2;m.bank=.5;m.pressure=.8;m.speed=12;m.heading=m.course=0;
 const tick=(delta=.012)=>{m.age+=DT;m.heading=m.course+=delta;return scoring.step(m,DT);};
 const release=()=>{m.pressure=0;const result:TrickScore[]=[];for(let i=0;i<20;i++)result.push(...tick(0));return result;};
 return {m,scoring,tick,release};
}
// (The user, Oct 26 2026: "lets not note bottom turns as a move at all".)
test('a bottom turn is the join between moves: banked for the judges, but no points, no count, no popup, no combo',()=>{
 const {m,scoring,tick,release}=turnFixture();m.u=.18;
 for(let i=0;i<140;i++)tick();assert.equal(scoring.active,null,'not shown while carving');
 const results=release();assert.equal(results.length,1);
 assert.equal(results[0].name,'Bottom turn');assert.equal(results[0].status,'banked');assert.ok(results[0].join);assert.equal(results[0].points,0);
 assert.equal(scoring.total,0);assert.equal(scoring.count,0);assert.equal(scoring.last,null);assert.equal(scoring.combo.count,0);
 assert.ok(scoring.judged.some(j=>j.maneuver==='bottom-turn'),'the judges still see it');
});
function poweredTurnFixture(){
 const m=startDynamicRide(TIME,defaults),scoring=createSurfScoring();
 m.u=.18;m.bank=.5;m.pressure=.8;m.speed=12;m.heading=m.course=0;m.power=1;
 const tick=(delta=.012,squareHeld=true)=>{m.age+=DT;m.heading=m.course+=delta;return scoring.step(m,DT,1,{squareHeld});};
 return {m,scoring,tick};
}
test('grounded Square meter follows course arc and one release enters the combo',()=>{
 const {m,scoring,tick}=poweredTurnFixture();
 for(let i=0;i<131;i++)tick();
 assert.equal(scoring.arcMeter.active,true);
 assert.ok(scoring.arcMeter.degrees>89&&scoring.arcMeter.degrees<91,`arc ${scoring.arcMeter.degrees}`);
 assert.equal(scoring.arcMeter.timing,'perfect');
 m.pressure=0;m.power=0;
 const events=tick(0,false);
 assert.equal(events.length,1);assert.equal(events[0].name,'Power carve');assert.equal(events[0].timing,'perfect');
 assert.equal(scoring.combo.count,1);assert.equal(scoring.arcMeter.active,false);
 assert.deepEqual(tick(0,false),[],'a held release cannot bank twice');
});
test('Square release uses the raw button state when filtered power is still damped',()=>{
 const {m,scoring,tick}=poweredTurnFixture();
 for(let i=0;i<90;i++)tick();
 assert.ok(scoring.arcMeter.active);
 m.power=1;m.pressure=0;
 const events=tick(0,false);
 assert.equal(events.length,1);assert.equal(events[0].status,'banked');
 assert.equal(events[0].timing,'good');
});
test('a held power carve bails immediately on lip contact without banking the turn',()=>{
 for(const hz of [60,120]){
  const time=40/(ridingDefaults.waveSpeed/3.6)+29/ridingDefaults.speed,dt=1/hz;
  const m=startDynamicRide(time,ridingDefaults),scoring=createSurfScoring();
  m.u=.233;m.heading=m.course=.9;m.speed=12;
  m.velocityAlong=12*Math.cos(.9);m.velocityAcross=12*Math.sin(.9);
  m.x-=7; // 21 Sep peel halved (was -=5); 1 Oct the Square sweep (3.5 rad/s) draws a wider arc, so start nearer the curl.
  let bailed=false;
  for(let i=0;i<8*hz&&!m.reason;i++){
   stepDynamicRide(m,-.6,dt,time+m.age,ridingDefaults,.72,.65,1);
   const events=scoring.step(m,dt,1,{squareHeld:true});
   if(!m.reason)assert.deepEqual(events,[],'held turn remains provisional before impact');
   else {assert.equal(events.length,1);assert.equal(events[0].status,'bailed');bailed=true;}
  }
  assert.match(m.reason,/barrel lip/);assert.ok(bailed);assert.equal(scoring.total,0);
 }
});

test('grounded Square arc stays provisional through the supported lip until one raw release',()=>{
 for(const hz of [60,120]){
  const dt=1/hz,m=startDynamicRide(TIME,defaults),scoring=createSurfScoring();
  m.u=.18;m.bank=.5;m.pressure=.8;m.speed=12;m.heading=m.course=0;m.power=1;
  const tick=(delta=.012,squareHeld=true)=>{m.age+=dt;m.heading=m.course+=delta;return scoring.step(m,dt,1,{squareHeld});};
  for(let i=0;i<Math.ceil(hz*1.2);i++)tick();
  const before=scoring.arcMeter.degrees;assert.ok(scoring.arcMeter.active,`${hz} Hz Square meter did not start`);
  m.u=.272;m.recovery='face';m.lipCarve={active:true,exposure:.4,support:.58,ghostHeight:.08,edgeU:2/7,reentryU:.27,contact:'partial',overrun:false};m.bank=0;m.pressure=0;m.power=0;
  for(let i=0;i<Math.ceil(hz*.35);i++){
   assert.deepEqual(tick(),[],`${hz} Hz lip extension banked before release`);
   assert.equal(scoring.arcMeter.active,true,`${hz} Hz lip extension hid the meter`);
  }
  assert.ok(scoring.arcMeter.degrees>before,`${hz} Hz lip extension stopped the physical arc`);
  const release=tick(0,false);assert.equal(release.length,1,`${hz} Hz lip release should settle once`);
  assert.equal(release[0].status,'banked');assert.equal(scoring.count,1);assert.equal(scoring.combo.count,1);
  assert.deepEqual(tick(0,false),[],`${hz} Hz lip release duplicated`);
 }
});
test('Circle lip continuation never opens the Square arc meter or timing grade',()=>{
 const m=startDynamicRide(TIME,defaults),scoring=createSurfScoring();
 m.u=.18;m.bank=.5;m.pressure=.8;m.speed=12;m.heading=m.course=0;m.power=0;m.grab=1;
 const tick=(delta=.012)=>{m.age+=DT;m.heading=m.course+=delta;return scoring.step(m,DT,1,{squareHeld:false});};
 for(let i=0;i<Math.ceil(1.2/DT);i++)tick();
 assert.equal(scoring.arcMeter.active,false);
 m.u=.272;m.recovery='face';m.lipCarve={active:true,exposure:.4,support:.58,ghostHeight:.08,edgeU:2/7,reentryU:.27,contact:'partial',overrun:false};m.bank=0;m.pressure=0;m.power=0;m.grab=1;
 const events:TrickScore[]=[];
 for(let i=0;i<Math.ceil(.35/DT);i++)events.push(...tick());
 assert.equal(scoring.arcMeter.active,false);
 assert.ok(events.every(event=>event.timing===undefined),'Circle extension leaked Square timing');
});
test('airborne Square input never starts or banks a turn meter',()=>{
 const {m,scoring,tick}=poweredTurnFixture();m.aerial.phase='flight';m.aerial.height=2;
 for(let i=0;i<160;i++)tick();
 assert.equal(scoring.arcMeter.active,false);assert.equal(scoring.last,null);assert.equal(scoring.count,0);
});
test('a turn previews then banks exactly once; pause, repeated samples and restart are safe',()=>{
 const {m,scoring,tick,release}=turnFixture();
 for(let i=0;i<140;i++)tick();assert.ok(scoring.active);assert.equal(scoring.total,0);
 const preview=scoring.active!.points;
 assert.deepEqual(scoring.step(m,DT),[]);assert.deepEqual(scoring.step(m,0),[]);assert.equal(scoring.active!.points,preview);
 const results=release();assert.equal(results.length,1);assert.equal(results[0].name,'Face carve');
 assert.equal(scoring.total,results[0].points);assert.equal(release().length,0);
 scoring.reset();assert.equal(scoring.total,0);assert.equal(scoring.active,null);assert.equal(scoring.last,null);assert.equal(scoring.count,0);
 m.age=0;m.pressure=.8;for(let i=0;i<140;i++)tick();assert.equal(release().length,1);
 m.age=0;tick(0);assert.equal(scoring.total,0,'Implicit rewind also resets');
});
test('course wrapping preserves the arc, and a reversal separates maneuvers',()=>{
 const {m,scoring,tick,release}=turnFixture();m.course=m.heading=3;
 for(let i=0;i<130;i++){m.course=Math.atan2(Math.sin(m.course),Math.cos(m.course));tick();}
 m.pressure=-.8;m.bank=-.5;const reversed=tick(-.02);
 assert.equal(reversed.length,1);assert.ok(reversed[0].rotation>80&&reversed[0].rotation<100);
 for(let i=0;i<100;i++)tick(-.012);release();assert.equal(scoring.count,2);
});
test('stationary inputs, flat-water spins, wiggles and trim do not farm points',()=>{
 for(const mode of ['stationary','flats','wiggle','trim']){
  const {m,scoring,tick,release}=turnFixture();
  if(mode==='stationary')m.speed=1;if(mode==='flats')m.u=.08;if(mode==='trim')m.pressure=0;
  for(let i=0;i<1200;i++)tick(mode==='wiggle'?(i%2?.01:-.01):.01);
  release();assert.equal(scoring.total,0,mode);assert.equal(scoring.last,null,mode);
 }
});
test('actual lip launch, held Indy and swept surface landing bank one air',()=>{
 const m=startDynamicRide(TIME,defaults),scoring=createSurfScoring(),results:TrickScore[]=[];
 m.u=.202;m.heading=m.course=1.05;m.speed=8.8;m.velocityAlong=8.8*Math.cos(m.heading);m.velocityAcross=8.8*Math.sin(m.heading);
 for(let i=0;i<650&&!m.reason;i++){
  stepDynamicRide(m,0,DT,TIME+m.age,defaults,0,0,0,0,0,{held:m.aerial.landings===0&&m.aerial.phase==='grounded'&&m.u<.234,grab:'indy'});
  results.push(...scoring.step(m,DT));
 }
 const airs=results.filter(r=>r.kind==='air');assert.equal(airs.length,1);
 assert.equal(airs[0].name,'Indy');assert.equal(airs[0].status,'banked');assert.ok(airs[0].held>.4);
 assert.equal(airs[0].rotation,0,'Landing assist must not create a rotation award');
 assert.ok(airs[0].landingAngle!==null&&airs[0].landingAngle<65);assert.ok(airs[0].points>500);
});
test('airborne preview never banks; failed landing loses only the current move',()=>{
 const {m,scoring,tick,release}=turnFixture();for(let i=0;i<140;i++)tick();release();const banked=scoring.total;
 m.aerial.phase='flight';m.aerial.height=4;m.aerial.grab.id='method';m.aerial.grab.weight=1;
 for(let i=0;i<100;i++){m.aerial.grab.heldTime+=DT;m.aerial.scoringSpin+=.05;tick(0);}
 assert.equal(scoring.total,banked);assert.ok(scoring.active!.points>0);
 m.aerial.phase='wipeout';assert.equal(tick(0)[0].rating,'kookin');assert.equal(scoring.total,banked);
 for(let i=0;i<100;i++)assert.deepEqual(tick(0),[]);
});
test('grab switching totals actual hold time without multiplying repeated names',()=>{
 const {m,scoring,tick}=turnFixture();m.aerial.phase='flight';m.aerial.height=4;
 for(const grab of ['indy','melon','indy'] as const){
  m.aerial.grab.id=grab;m.aerial.grab.heldTime=0;
  for(let i=0;i<60;i++){m.aerial.grab.heldTime+=DT;tick(0);}
 }
 assert.equal(scoring.active!.name,'Indy + Melon');assert.ok(Math.abs(scoring.active!.held-1.5)<.01);
 m.aerial.phase='landing';m.aerial.landingAngle=.1;m.aerial.impact=5;
 const result=tick(0);assert.equal(result.length,1);assert.equal(result[0].name,'Indy + Melon');
});
test('real barrel exit banks once and does not add the legacy tube score',()=>{
 const m=startDynamicRide(TIME,defaults),scoring=createSurfScoring();
 const peel=peelPosition(waveLifecycle(TIME,defaults).peelTime,defaults);
 m.x=peel-5;m.u=.189;m.heading=m.course=0;
 for(let i=0;i<300;i++){m.age+=DT;stepBarrel(m.barrel,m,DT,TIME,defaults);scoring.step(m,DT);}
 assert.ok(scoring.active?.kind==='barrel');assert.equal(scoring.total,0);
 m.x=peel+2;m.age+=DT;stepBarrel(m.barrel,m,DT,TIME,defaults);
 const events=scoring.step(m,DT);assert.equal(events.length,1);assert.equal(events[0].status,'banked');
 assert.equal(scoring.total,events[0].points);assert.equal(scoring.byKind.barrel,events[0].points);
 for(let i=0;i<30;i++){m.age+=DT;assert.deepEqual(scoring.step(m,DT),[]);}
});
test('leaving barrel cover without the clean exit does not bank provisional points',()=>{
 const {m,scoring,tick}=turnFixture();m.aerial.phase='grounded';m.barrel.inside=true;
 for(let i=0;i<240;i++)tick(0);m.barrel.inside=false;m.u=.12;
 const result=tick(0);assert.equal(result[0].status,'bailed');assert.equal(scoring.total,0);
});
test('the real linked-turn pilot earns both bottom and Square power carve scores',()=>{
 const s=ridingDefaults,t=40/(s.waveSpeed/3.6)+29/s.speed,m=startV4Ride(t,s),pilot=createSurfLineDemo(),scoring=createSurfScoring(),events:TrickScore[]=[];
 for(let i=0;i<1800&&!m.reason&&!pilot.finished;i++){
  const input=pilot.update(m,DT);stepDynamicRide(m,input.rail,DT,t+m.age,s,input.crouch,input.foreAft,input.power,input.grab);
  events.push(...scoring.step(m,DT));
 }
 assert.ok(events.some(e=>e.name==='Bottom turn'&&e.status==='banked'),JSON.stringify(events));
 assert.ok(events.some(e=>(e.name==='Power carve'||e.name==='Roundhouse cutback')&&e.status==='banked'),JSON.stringify(events));
});

test('judging history retains every banked move after the five-popup list rolls over',()=>{
 const {m,scoring,tick,release}=turnFixture();
 for(let n=0;n<8;n++){m.pressure=.8;for(let i=0;i<140;i++)tick();release();}
 assert.equal(scoring.count,8);assert.equal(scoring.recent.length,5);assert.equal(scoring.completed.length,8);assert(scoring.completed.every(m=>m.status==='banked'));
 scoring.reset();assert.equal(scoring.completed.length,0);
});
// (user, Oct 2026: past the last sloppy a gauged move is a Lame: points off, combo over.)
test('a Square carve held on past the last sloppy is a Lame: points off the ride and the combo ended',()=>{
 const {m,scoring,tick}=poweredTurnFixture();
 scoring.awardWaveBonus(1000);
 // ~0.012 rad a tick: past 200 deg after ~291 ticks, the gauge reading LAME before he lets go.
 let lameShown=false;for(let i=0;i<300;i++){tick();lameShown||=scoring.arcMeter.timing==='lame';}
 assert.ok(lameShown,'the gauge reads LAME past the last sloppy');
 assert.ok(scoring.arcMeter.bar&&scoring.arcMeter.at!==undefined,'drawn on the timing bar');
 m.pressure=0;m.power=0;
 const events=tick(0,false);
 assert.equal(events.length,1);assert.equal(events[0].name,'Lame');assert.ok(events[0].lame);
 assert.equal(events[0].lameOf,'Roundhouse cutback','which move was lame, for the HUD');
 assert.equal(events[0].points,-400);assert.equal(scoring.total,600);
 assert.equal(scoring.combo.count,0,'not in the combo');
});
