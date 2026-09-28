import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurfScoring} from './surf-scoring';
import {startDynamicRide} from './surf-dynamics';
import {defaults} from './wave';
import {finishSummary} from './ride-finish';
import {newSurfHeat,advanceSurfHeat,recordHeatWave,HEAT_SECONDS,sealSurfHeat} from './surf-heat';

function bankTurn(scoring:ReturnType<typeof createSurfScoring>,m:ReturnType<typeof startDynamicRide>){
 m.u=.18;m.bank=.5;m.pressure=.8;m.speed=12;m.heading=m.course=0;m.power=0;
 for(let i=0;i<120;i++){m.age+=1/120;m.heading=m.course+=.012;scoring.step(m,1/120);}
 scoring.endSection();assert(scoring.total>0);assert.equal(scoring.completed.length,1);
}
test('a wipeout keeps finished maneuvers and their judged score, but never banks the failed turn',()=>{
 const scoring=createSurfScoring(),m=startDynamicRide(26.125,defaults);bankTurn(scoring,m);
 const banked=scoring.total,score=finishSummary(scoring.total,scoring.count,scoring.completed).judging.score;
 assert(score>0);
 for(let i=0;i<120;i++){m.age+=1/120;m.heading=m.course+=.012;scoring.step(m,1/120);}
 assert(scoring.active);m.reason='Lost balance';scoring.endSection(true);scoring.finishRide();
 assert.equal(scoring.total,banked);assert.equal(scoring.completed.length,1);assert.equal(scoring.last?.status,'bailed');
 const result=finishSummary(scoring.total,scoring.count,scoring.completed);assert.equal(result.judging.score,score);
 const heat=newSurfHeat('cloudbreak');advanceSurfHeat(heat,45);
 assert(recordHeatWave(heat,result.judging,'wiped-wave'));assert(!recordHeatWave(heat,result.judging,'wiped-wave'));
 scoring.reset();assert.equal(heat.entrants[0].waves[0].score,score,'next ride reset cannot erase the judged wave');
 assert.equal(heat.elapsed,45);assert(!heat.finished);
 advanceSurfHeat(heat,HEAT_SECONDS);sealSurfHeat(heat);assert.equal(heat.entrants[0].waves.length,1);
});
test('a failed air cannot erase earlier turns, and an empty wipeout still receives a zero score',()=>{
 const scoring=createSurfScoring(),m=startDynamicRide(26.125,defaults);bankTurn(scoring,m);const banked=scoring.total;
 m.aerial.phase='flight';m.aerial.height=5;
 for(let i=0;i<120;i++){m.age+=1/120;scoring.step(m,1/120);}
 assert.equal(scoring.active?.kind,'air');scoring.endSection(true);scoring.finishRide();
 assert.equal(scoring.total,banked);assert.equal(scoring.last?.status,'bailed');assert.equal(scoring.completed.length,1);
 scoring.reset();scoring.endSection(true);scoring.finishRide();
 const empty=finishSummary(scoring.total,scoring.count,scoring.completed);assert.equal(empty.judging.score,0);
 const heat=newSurfHeat('teahupoo');assert(recordHeatWave(heat,empty.judging,'early-wipeout'));assert.equal(heat.entrants[0].waves.length,1);
});
