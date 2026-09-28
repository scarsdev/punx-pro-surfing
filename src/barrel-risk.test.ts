import test from 'node:test';
import assert from 'node:assert/strict';
import {barrelDepthPressure,barrelRiskGauge,barrelRiskRate} from './barrel-risk';
import {barrelDimensions,defaults,peelPosition,waveLifecycle} from './wave';
import {createBarrelState,stepBarrel} from './surf-barrel';
import {startDynamicRide} from './surf-dynamics';
import {createSurfScoring,barrelRiskReward} from './surf-scoring';

test('depth gauge reserves its bottom for actual foamball or lip failure',()=>{
 assert.equal(barrelDepthPressure(0,12,8,0),0);
 assert.equal(barrelDepthPressure(12,12,8,0),.8);
 const pressures=[0,.3,.6,.9,1].map(p=>barrelDepthPressure(14,12,8,p));
 for(let i=1;i<pressures.length;i++)assert.ok(pressures[i]>=pressures[i-1]);
 assert.ok(pressures[3]<1);assert.equal(pressures[4],1);
 const b={...createBarrelState(),inside:true,depthPressure:.5};
 assert.equal(barrelRiskGauge(b).zone,'safe');
 b.clearance=.01;assert.equal(barrelRiskGauge(b).label,'LOW ROOF · TUCK');assert.ok(barrelRiskGauge(b).value<1);
 b.clearance=-.02;assert.equal(barrelRiskGauge(b).zone,'wipeout');assert.equal(barrelRiskGauge(b).value,1);
 b.clearance=1;b.foamDanger=1;assert.equal(barrelRiskGauge(b).value,1);
});
test('risk reward rate increases near the red end without awarding on the failure boundary',()=>{
 assert.equal(barrelRiskRate(.5),0);assert.ok(barrelRiskRate(.95)>barrelRiskRate(.8)*3);
 assert.equal(barrelRiskRate(1),0);
});
function fixture(flow=false){
 const time=26,dt=1/120,m=startDynamicRide(time,defaults),score=createSurfScoring(()=>undefined,()=>flow);
 const peel=peelPosition(waveLifecycle(time,defaults).peelTime,defaults),shape=barrelDimensions(defaults,peel);
 m.u=.189;m.heading=m.course=0;m.speed=10;
 const step=(distance:number)=>{m.x=peel-distance;m.age+=dt;stepBarrel(m.barrel,m,dt,time,defaults);return score.step(m,dt);};
 return {m,score,step,shape,dt};
}
test('time near the red zone accumulates, stays provisional, and pays once after a clean exit in both plans',()=>{
 for(const flow of [false,true]){
  const f=fixture(flow);for(let i=0;i<240;i++)f.step(f.shape.closure*.98);
  assert.equal(f.m.reason,'');assert.ok(f.m.barrel.riskSeconds>1.9);assert.ok(f.m.barrel.riskPoints>200);
  assert.equal(f.score.total,0);assert.ok(barrelRiskReward(f.score.active)>0);
  const risk=f.m.barrel.riskPoints;stepBarrel(f.m.barrel,f.m,0,26,defaults);assert.equal(f.m.barrel.riskPoints,risk,'paused physics does not farm risk');
  const events=f.step(-2);assert.equal(events[0]?.status,'banked');assert.ok(barrelRiskReward(events[0])>0);
  assert.equal(f.m.barrel.lastExit?.riskPoints,risk);assert.equal(f.m.barrel.lastExit?.riskSeconds,f.m.barrel.riskSeconds);
  f.score.finishRide();const total=f.score.total;assert.ok(total>0);f.step(-3);f.score.finishRide();assert.equal(f.score.total,total);
 }
});
test('foamball wipeout and leaving cover lose all accumulated risk points',()=>{
 for(const flow of [false,true])for(const wipeout of [false,true]){
  const f=fixture(flow);for(let i=0;i<240;i++)f.step(f.shape.closure*.98);
  assert.ok(f.m.barrel.riskPoints>0);
  if(wipeout){while(!f.m.reason&&f.m.age<8)f.step(f.shape.closure+2.5);assert.match(f.m.reason,/foamball|lip/);}
  else {f.m.u=.1;f.step(5);}
  f.score.finishRide();assert.equal(f.score.byKind.barrel,0);assert.equal(barrelRiskReward(f.score.last),0);
  assert.equal(f.m.barrel.completed,0);assert.equal(f.m.barrel.lastExit,null);
 }
});
test('a longer hold near the limit earns more than a brief deep touch at equal tube time',()=>{
 const values=[30,180].map(held=>{const f=fixture();for(let i=0;i<240;i++)f.step(f.shape.closure*(i<held?.98:.3));f.step(-2);return f.score.last!;});
 assert.ok(values[1].points>values[0].points);assert.ok(barrelRiskReward(values[1])>barrelRiskReward(values[0])*4);
});
