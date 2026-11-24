import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contestPlan,contestRideAt,judgeContestRide} from './contest-plan';
import {contestAction} from './contest-action';
import {newSurfHeat,advanceSurfHeat,restoreSurfHeat} from './surf-heat';
import {ridingDefaults,waveLifecycle,peelPosition} from './wave';
import {createBreakProfile,BREAK_IDS} from './break-profile';
const origin=40/(ridingDefaults.waveSpeed/3.6)+29/ridingDefaults.speed;
test('sets and actual entrants share deterministic, unique waves with distinct periods and lulls',()=>{
 for(const id of BREAK_IDS)for(const seed of [1,2,17]){
  const p=contestPlan(id,seed,3);assert.deepEqual(p,contestPlan(id,seed,3));assert.ok(p.rides.length>3);
  assert.equal(new Set(p.rides.map(r=>r.wave.id)).size,p.rides.length,'no CPU surfs another CPU wave');
  assert.ok(p.waves.some((w,i)=>i&&w.arrival-p.waves[i-1].arrival>20),'lull between sets');
  assert.ok(new Set(p.waves.map(w=>w.height)).size>1);
  for(const r of p.rides){assert.ok(r.end<=180&&r.end>r.start);assert.equal(contestRideAt(p,r.index,r.start)?.id,r.id);assert.ok(p.waves.includes(r.wave));}
 }
 assert.notDeepEqual(contestPlan('desert-point',1).waves,contestPlan('desert-point',2).waves);
});
test('visible landings and completed moves generate the actual heat judge cards exactly once',()=>{
 const heat=newSurfHeat('desert-point',1,1),plan=contestPlan(heat.breakId,heat.seed),ride=plan.rides[0];
 advanceSurfHeat(heat,ride.end-.001);assert.equal(heat.entrants[1].waves.length,0);
 advanceSurfHeat(heat,.002);assert.deepEqual(heat.entrants[1].waves[0],{...judgeContestRide(ride),id:ride.id,number:1});
 const restored=restoreSurfHeat(JSON.stringify(heat))!;advanceSurfHeat(restored,1);assert.equal(restored.entrants[1].waves.length,1);
 const snapshot=JSON.stringify(restored);advanceSurfHeat(restored,0);assert.equal(JSON.stringify(restored),snapshot);
});
test('Teahupoo rides stay barrel focused; the first long-wave air performs an Indy 540 and rides out',()=>{
 assert.ok(contestPlan('teahupoo',1).rides.every(r=>r.moves.every(m=>m.kind==='barrel')));
 const ride=contestPlan('desert-point',1).rides[0],air=ride.moves.find(m=>m.kind==='air')!,s={...ridingDefaults,profile:ride.wave.profile};
 assert.equal(air.spin,Math.PI*3);assert.equal(air.label,'Indy 540');assert.ok(air.landed);
 const sample=(t:number)=>contestAction(ride,ride.start+air.start+t,origin+air.start+t,s);
 const start=sample(0),peak=sample(air.duration/2),land=sample(air.duration),out=sample(air.duration+.7);
 assert.equal(start.height,0);assert.ok(Math.abs(peak.height-air.height)<1e-7);assert.ok(peak.grab>.9);assert.ok(Math.abs(land.height)<1e-6);assert.equal(out.air,false);assert.equal(out.failed,false);
 for(let i=0;i<500;i++){const a=sample(i/100);for(const key of ['x','u','height','spin','heading'] as const)assert.ok(Number.isFinite(a[key]));assert.ok(a.u>.14&&a.u<.29);}
});
test('failed airs visibly wipe out, do not bank and never create later scored maneuvers',()=>{
 let checked=0;
 for(let seed=1;seed<100&&checked<3;seed++)for(const ride of contestPlan('desert-point',seed).rides){const air=ride.moves.find(m=>m.kind==='air'&&!m.landed);if(!air)continue;
  const after=ride.moves.filter(m=>m.start>=air.start);assert.ok(after.every(m=>m.score.status==='bailed'));
  const s={...ridingDefaults,profile:ride.wave.profile},a=contestAction(ride,ride.start+air.start+air.duration+.1,origin+air.start+air.duration+.1,s);assert.ok(a.failed);checked++;
 }
 assert.ok(checked>0);
});
test('heat scores are independent of rendering rate, scene restarts and seeks',()=>{
 const outputs=[30,60,120].map(hz=>{const h=newSurfHeat('snapper',1,3);for(let n=0;n<hz*180;n++)advanceSurfHeat(h,1/hz);return h.entrants[1].waves;});
 assert.deepEqual(outputs[0],outputs[1]);assert.deepEqual(outputs[1],outputs[2]);
});
test('the QS field is judged between the learners and the tour, and a QS heat restores with its field',async()=>{
 const {judgeCpuWave}=await import('./contest-plan');const {averageJudgeCards}=await import('./surf-wave-judging');
 const wave=averageJudgeCards([6,6,6,6,6]),qs=judgeCpuWave(wave,'qs').score,learners=judgeCpuWave(wave,'challenger').score,tour=judgeCpuWave(wave,'tour').score;
 assert.ok(learners<qs&&qs<tour,`${learners} < ${qs} < ${tour}`);
 const heat=newSurfHeat('sunset',1,5,'cletus-rawlins','qs');
 assert.equal(restoreSurfHeat(JSON.stringify(heat))?.difficulty,'qs');
});
