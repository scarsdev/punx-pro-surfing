import test from 'node:test';
import assert from 'node:assert/strict';
import {createHeatPriority,advancePriority,claimPriority,passPriority,releasePriority,restorePriority,priorityReason,interferePriority,NO_PRIORITY} from './surf-heat-priority';
import {advanceSurfHeat,enableHeatPriority,newSurfHeat,recordHeatWave,restoreSurfHeat} from './surf-heat';
import {averageJudgeCards} from './surf-wave-judging';
import {contestPlan} from './contest-plan';
const judged=(score=6)=>averageJudgeCards([score,score,score,score,score]);

test('a claimed wave cannot be stolen, repeated or scored twice under another ID',()=>{
 const heat=newSurfHeat('jbay'),p=enableHeatPriority(heat);
 assert.equal(recordHeatWave(heat,judged(),'uncaught'),false);
 assert.equal(claimPriority(p,'cpu-0','wave',20),false);
 assert.ok(claimPriority(p,'player','wave',190));assert.ok(claimPriority(p,'player','wave',190));assert.equal(p.attempts.player,1);
 assert.equal(claimPriority(p,'cpu-0','wave',20),false);
 assert.equal(recordHeatWave(heat,judged(),'unmatched-wave'),false);
 assert.ok(recordHeatWave(heat,judged(),'wave'));assert.equal(recordHeatWave(heat,judged(9),'another-id'),false);
 assert.equal(heat.entrants[0].waves.length,1);assert.equal(p.riding.player.recorded,true);
});

test('the tenth player wave scores but exhausted recovery cannot block the next surfer',()=>{
 const heat=newSurfHeat('jbay'),p=enableHeatPriority(heat);
 for(let n=1;n<=10;n++){
  if(p.queue[0]==='cpu-0')assert.ok(passPriority(p,'cpu-0'));
  assert.ok(claimPriority(p,'player',`player-${n}`,190));assert.ok(recordHeatWave(heat,judged(),`player-${n}`));
  heat.elapsed=n*4;advancePriority(p,heat.elapsed);
 }
 assert.equal(heat.entrants[0].waves.length,10);assert.equal(p.attempts.player,10);assert.equal(priorityReason(p,'player'),'Wave limit reached');assert.deepEqual(p.queue,['cpu-0']);
 assert.ok(claimPriority(p,'cpu-0','cpu-next',heat.elapsed+1));advancePriority(p,heat.elapsed+2);assert.ok(claimPriority(p,'cpu-0','cpu-after',heat.elapsed+3));
 assert.equal(claimPriority(p,'player','player-11',190),false);assert.equal(recordHeatWave(heat,judged(),'player-11'),false);
 assert.ok(restoreSurfHeat(JSON.stringify(heat)),'exhausted surfers are valid outside the lineup');
});

test('recoveries queue by return time even when one frame crosses several returns',()=>{
 const p=createHeatPriority(['player','cpu-0','cpu-1']);
 assert.ok(claimPriority(p,'player','p',30));assert.ok(claimPriority(p,'cpu-0','c0',20));assert.ok(claimPriority(p,'cpu-1','c1',10));
 advancePriority(p,31);assert.deepEqual(p.queue,['cpu-1','cpu-0','player']);
});

test('CPU priority claims and banked results are identical for large and fine clock steps',()=>{
 const run=(step:number)=>{const heat=newSurfHeat('jbay',3,19),p=enableHeatPriority(heat);claimPriority(p,'player','player-current-wave',190);while(heat.elapsed<180-1e-8)advanceSurfHeat(heat,Math.min(step,180-heat.elapsed));return heat;};
 const coarse=run(180),fine=run(.05);
 assert.deepEqual(coarse.priority,fine.priority);assert.deepEqual(coarse.entrants.map(e=>e.waves),fine.entrants.map(e=>e.waves));assert.ok(coarse.entrants.slice(1).every(e=>e.waves.length>1));
});

test('CPU cannot score missed opportunities while the player retains first choice',()=>{
 const heat=newSurfHeat('jbay',2,19),p=enableHeatPriority(heat);advanceSurfHeat(heat,180);
 assert.ok(heat.entrants.slice(1).every(e=>e.waves.length===0));assert.equal(Object.keys(p.claims).length,0);
 assert.equal(p.missed.length,contestPlan('jbay',19,2).rides.length);
});

test('a CPU claim scores exactly at ride completion and survives a mid-ride restore',()=>{
 const heat=newSurfHeat('jbay',1,19),p=enableHeatPriority(heat);assert.ok(passPriority(p,'player'));
 const first=contestPlan('jbay',19,1).rides[0];advanceSurfHeat(heat,first.start+.01);assert.equal(p.claims[first.id],'cpu-0');assert.equal(heat.entrants[1].waves.length,0);
 const restored=restoreSurfHeat(JSON.stringify(heat));assert.ok(restored);advanceSurfHeat(restored,first.end-restored.elapsed+.001);assert.equal(restored.entrants[1].waves.length,1);
 advanceSurfHeat(restored,.001);assert.equal(restored.entrants[1].waves.length,1);assert.equal(restored.entrants[1].waves[0].id,first.id);
});

test('malformed priority cannot silently restore as an unrestricted heat',()=>{
 const heat=newSurfHeat('jbay');enableHeatPriority(heat);
 const mutations=[
  (p:any)=>{p.claims.bad='unknown';},(p:any)=>{p.attempts.unknown=1;},(p:any)=>{p.queue=['player','player'];},
  (p:any)=>{p.riding.player=null;},(p:any)=>{p.riding.player={waveId:'unclaimed',returnAt:3};p.queue=['cpu-0'];},
  (p:any)=>{p.missed=[3];},(p:any)=>{p.attempts.player=1;},(p:any)=>{p.limit=100;},
 ];
 for(const mutate of mutations){const copy=JSON.parse(JSON.stringify(heat));mutate(copy.priority);assert.equal(restoreSurfHeat(JSON.stringify(copy)),null);assert.equal(restorePriority(copy.priority,['player','cpu-0']),undefined);}
 const copy=JSON.parse(JSON.stringify(heat));copy.priority=null;assert.equal(restoreSurfHeat(JSON.stringify(copy)),null);
});

test('restore rejects duplicate scored waves and results exceeding claimed attempts',()=>{
 const heat=newSurfHeat('jbay'),p=enableHeatPriority(heat);claimPriority(p,'player','wave',190);recordHeatWave(heat,judged(),'wave');
 const duplicate=JSON.parse(JSON.stringify(heat));duplicate.entrants[0].waves.push(duplicate.entrants[0].waves[0]);assert.equal(restoreSurfHeat(JSON.stringify(duplicate)),null);
 const mismatched=JSON.parse(JSON.stringify(heat));mismatched.entrants[0].waves[0].id='never-claimed';assert.equal(restoreSurfHeat(JSON.stringify(mismatched)),null);
 const extra=JSON.parse(JSON.stringify(heat));extra.entrants[0].waves.push({...extra.entrants[0].waves[0],id:'unclaimed'});assert.equal(restoreSurfHeat(JSON.stringify(extra)),null);
});

test('legacy heat history restores intact, but new waves respect the ten-wave limit',()=>{
 const heat=newSurfHeat('jbay');for(let n=0;n<10;n++)assert.ok(recordHeatWave(heat,judged(),`legacy-${n}`));
 assert.equal(recordHeatWave(heat,judged(),'eleventh'),false);
 // A save from the old unlimited mode remains readable without deleting a score.
 heat.entrants[0].waves.push({...judged(),id:'old-eleventh',number:11});
 const restored=restoreSurfHeat(JSON.stringify(heat))!;assert.equal(restored.entrants[0].waves.length,11);assert.equal(restored.priority,undefined);assert.equal(recordHeatWave(restored,judged(),'new'),false);
});

test('enabling priority mid-heat carries existing waves forward without replaying missed CPU starts',()=>{
 const heat=newSurfHeat('jbay',1,19);recordHeatWave(heat,judged(),'legacy-player');advanceSurfHeat(heat,22);
 const before=heat.entrants[1].waves.length,p=enableHeatPriority(heat);assert.equal(p.attempts.player,1);assert.equal(p.attempts['cpu-0'],before);
 advanceSurfHeat(heat,.1);assert.equal(heat.entrants[1].waves.length,before);assert.ok(restoreSurfHeat(JSON.stringify(heat)));
});

test('a drop-in: with no priority he can still go (an interference), never past the wave limit or before he is back',()=>{
 const p=createHeatPriority(['cpu-0','player']);
 assert.equal(priorityReason(p,'player'),NO_PRIORITY);
 assert.ok(interferePriority(p,'player','w1',30));assert.equal(p.claims.w1,'player');assert.equal(p.attempts.player,1);
 assert.ok(!interferePriority(p,'player','w2',30),'still riding his last wave');
 assert.ok(!interferePriority(p,'player','__proto__',30));
 assert.ok(claimPriority(p,'cpu-0','w3',40),'the surfer with priority keeps it');
 const full=createHeatPriority(['cpu-0','player'],1);full.attempts.player=1;assert.ok(!interferePriority(full,'player','w4',30),'out of waves');
});
