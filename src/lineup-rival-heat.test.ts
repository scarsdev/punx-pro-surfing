import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newSurfHeat,enableHeatPriority,advanceSurfHeat,rivalTakesWave,nextRivalRide,restoreSurfHeat,heatStandings} from './surf-heat';
import {contestPlan,judgeContestRide} from './contest-plan';

test('the rival, holding priority, takes the player\'s wave: his next scheduled ride begun now, scored once, sooner',()=>{
 let seed=1;while(contestPlan('duranbah',seed,1).rides[0].start<6)seed++;
 const heat=newSurfHeat('duranbah',1,seed),p=enableHeatPriority(heat),plan=contestPlan('duranbah',seed,1);
 const first=plan.rides[0];
 // (The player first in the queue: the rival cannot take a wave.)
 if(p.queue[0]!=='cpu-0'){p.queue=['player','cpu-0'];}
 assert.equal(rivalTakesWave(heat,0,2),undefined);
 p.queue=['cpu-0','player'];
 const at=2,ride=rivalTakesWave(heat,0,at)!;assert.equal(ride.id,first.id);assert.equal(heat.early![ride.id],at);
 assert.equal(p.queue[0],'player','priority passes to the player');assert.equal(p.claims[ride.id],'cpu-0');
 assert.notEqual(nextRivalRide(heat,0)?.id,ride.id);
 const span=ride.end-ride.start;
 advanceSurfHeat(heat,at+span-.01);assert.equal(heat.entrants[1].waves.length,0);
 advanceSurfHeat(heat,.02);assert.deepEqual(heat.entrants[1].waves[0],{...judgeContestRide(ride),id:ride.id,number:1});
 // Past its scheduled time it is not ridden or scored again; a reload keeps it.
 const back=restoreSurfHeat(JSON.stringify(heat))!;assert.equal(back.early![ride.id],at);
 advanceSurfHeat(back,ride.end+5-back.elapsed);assert.equal(back.entrants[1].waves.filter(w=>w.id===ride.id).length,1);
 advanceSurfHeat(back,180);assert.equal(new Set(back.entrants[1].waves.map(w=>w.id)).size,back.entrants[1].waves.length);
 assert.ok(heatStandings(back).standings.find(e=>e.computer)!.total>0);
});
test('no wave taken that cannot finish before the horn, or with none left',()=>{
 const heat=newSurfHeat('duranbah',1,5),p=enableHeatPriority(heat);p.queue=['cpu-0','player'];
 advanceSurfHeat(heat,175);p.queue=['cpu-0','player'];delete p.riding['cpu-0'];
 assert.equal(rivalTakesWave(heat,0,176),undefined);
});
