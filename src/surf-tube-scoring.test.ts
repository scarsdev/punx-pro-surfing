import test from 'node:test';
import {formulaPoints} from './surf-score-formula';
import assert from 'node:assert/strict';
import {createSurfScoring,scoreBarrel} from './surf-scoring';
import {startDynamicRide} from './surf-dynamics';
import {stepBarrel} from './surf-barrel';
import {defaults,peelPosition,waveLifecycle} from './wave';

test('tube discipline rewards depth and technique independently of time',()=>{
 const base={duration:5,danger:.1,slip:.1,exitSpeed:10,clean:true,exitQuality:.8};
 const shallow=scoreBarrel({...base,depth:.2}),deep=scoreBarrel({...base,depth:.8}),technical=scoreBarrel({...base,depth:.8,stallTime:.8,pumpCycles:3});
 assert.equal(shallow.name,'Barrel ride');assert.equal(deep.name,'Deep barrel');
 assert.ok(deep.points>shallow.points);assert.ok(technical.points>deep.points);
 assert.match(technical.detail,/80% deep.*0.8 s precision stall.*3 pumps.*Clean exit/);
 assert.ok(scoreBarrel({...base,depth:.8,exitQuality:.9}).points>scoreBarrel({...base,depth:.8,exitQuality:.35}).points);
});

test('clean tube score uses final exit telemetry, banks once, and later failed cover cannot replay it',()=>{
 const time=26,dt=1/120,m=startDynamicRide(time,defaults),scoring=createSurfScoring();
 const peel=peelPosition(waveLifecycle(time,defaults).peelTime,defaults);
 m.x=peel-5;m.u=.189;m.heading=m.course=0;
 const step=()=>{m.age+=dt;stepBarrel(m.barrel,m,dt,time,defaults);return scoring.step(m,dt);};
 for(let i=0;i<300;i++)step();
 assert.equal(scoring.total,0);assert.equal(scoring.active?.status,'building');
 m.barrel.maxDepth=.8;m.barrel.stallTime=.8;m.barrel.pumpCycles=3;m.x=peel+2;
 const events=step(),exit=m.barrel.lastExit!;
 assert.equal(events.length,1);assert.equal(events[0].status,'banked');assert.equal(events[0].duration,exit.time);
 assert.match(events[0].detail,/80% deep.*0.8 s precision stall.*3 pumps/);
 assert.equal(events[0].factors?.difficulty,exit.points);assert.equal(events[0].factors?.section,1.65);assert.equal(events[0].points,Math.round(formulaPoints(events[0].factors!)));const banked=scoring.byKind.barrel;
 assert.deepEqual(step(),[]);
 m.x=peel-5;for(let i=0;i<100;i++)step();
 m.reason='Foamball caught the board';const bail=step();
 assert.equal(bail[0]?.status,'bailed');assert.equal(scoring.byKind.barrel,banked);
 assert.deepEqual(step(),[]);
});
