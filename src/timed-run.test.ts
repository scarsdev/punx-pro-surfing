import test from 'node:test';
import assert from 'node:assert/strict';
import {TIMED_RUN,comboBonusPoints,createTimedRun,readRunRecords,runReference,runTargets,saveRunRecord,EVERY_WAVE_RUN_RECORDS_KEY,RUN_RECORDS_KEY} from './timed-run';

const memory=()=>{const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};};
const targets=[{id:'grom',label:'GROM',score:1000},{id:'ripper',label:'LOCAL RIPPER',score:3000},{id:'qs',label:'QS',score:6000},{id:'ct',label:'CT',score:10000}] as const;

test('targets climb GROM → LOCAL RIPPER → QS → CT, each a count of the break\'s own tour-pro waves',()=>{
 for(const id of ['snapper','teahupoo','lowers','beran']){
  const ref=runReference(id),t=runTargets(id);
  assert.ok(ref>0);assert.deepEqual(t.map(x=>x.label),['GROM','LOCAL RIPPER','QS','CT']);
  for(let i=1;i<t.length;i++)assert.ok(t[i].score>t[i-1].score);
  t.forEach((x,i)=>{
   assert.ok(Math.abs(x.score/ref-TIMED_RUN.tiers[i].waves)<.6,`${id} ${x.label} ${x.score} ≈ ${TIMED_RUN.tiers[i].waves} waves of ${ref}`);
   assert.equal(x.score%(x.score>=10000?1000:500),0,'reads like a target');
  });
  assert.ok(comboBonusPoints(id)>0);
 }
 assert.deepEqual(runTargets('wave-pool'),runTargets(TIMED_RUN.poolStandIn),'the pool borrows Lowers');
});

test('the clock runs two minutes and stops at the horn',()=>{
 const run=createTimedRun('snapper',TIMED_RUN.seconds,targets);
 assert.equal(run.remaining,120);run.step(NaN);run.step(-3);assert.equal(run.elapsed,0);
 run.step(119);assert.ok(!run.over);run.step(5);assert.ok(run.over);assert.equal(run.remaining,0);assert.equal(run.elapsed,120);
});

test('the score is the best two waves, the one being ridden among them, and each target is called once',()=>{
 const run=createTimedRun('snapper',120,targets);
 assert.equal(run.reached(500).length,0);
 assert.deepEqual(run.reached(1200).map(t=>t.id),['grom']);assert.equal(run.reached(1200).length,0,'once');
 run.bankWave(1200);run.bankWave(0);run.bankWave(NaN);assert.equal(run.score(),1200);assert.equal(run.scoringWaves,1,'a wave that scored nothing isn\'t one');
 assert.equal(run.score(-50),1200,'a wave never takes points off the run');
 assert.equal(run.score(800),2000,'one banked: the wave being ridden is the second');
 run.bankWave(800);assert.equal(run.score(500),2000,'under both: it doesn\'t count');
 assert.equal(run.score(1000),2200,'over the lower: it takes its place');assert.equal(run.score(5000),6200,'over both: it is the best');
 assert.deepEqual(run.reached(9000).map(t=>t.id),['ripper','qs','ct']);
});

test('six waves in a run: only the best two count, and the HUD knows which and what a new wave needs',()=>{
 const run=createTimedRun('snapper',120,targets),six=[900,2600,400,1800,2600,1100];
 for(const w of six)run.bankWave(w);
 assert.equal(six.reduce((a,b)=>a+b,0),9400,'every wave added up would be 9,400 (QS)');
 assert.equal(run.score(),5200,'the best two: 2,600 + 2,600');assert.equal(run.scoringWaves,6);assert.deepEqual([...run.waves],six);
 assert.deepEqual(run.counting(),[{wave:2,points:2600},{wave:5,points:2600}],'a tie goes to the earlier wave');
 assert.deepEqual(run.counting(3000),[{wave:7,points:3000,live:true},{wave:2,points:2600}],'the wave being ridden, at the top');
 assert.deepEqual(run.counting(2000),[{wave:2,points:2600},{wave:5,points:2600}],'under the lower: not counting');
 // QS is 6,000: the 2,600 stays, so a new wave needs 3,400 on its own.
 assert.deepEqual(run.needs(),{target:targets[2],points:3400});assert.deepEqual(run.needs(3400),{target:targets[3],points:7400},'made: on to CT');
 assert.equal(run.next()?.target.id,'qs');
 const summary=run.finish();
 assert.equal(summary.score,5200);assert.deepEqual(summary.tiers,['grom','ripper']);
 assert.deepEqual(summary.waves,six);assert.deepEqual(summary.counted,[1,4]);assert.equal(summary.bestWave,2600);assert.equal(summary.rule,'best-two');
 const fresh=createTimedRun('snapper',120,targets);assert.deepEqual(fresh.needs(),{target:targets[0],points:1000},'no waves yet: one wave the whole way');
 fresh.bankWave(20000);assert.equal(fresh.needs(),undefined,'nothing left to reach');
});

test('the next target and where its bar starts; none once CT is beaten',()=>{
 const run=createTimedRun('snapper',120,targets);
 assert.deepEqual(run.next(),{target:targets[0],from:0});
 run.bankWave(1500);assert.deepEqual(run.next(),{target:targets[1],from:1000});
 assert.equal(run.next(9000),undefined);
});

test('the horn\'s wave banks once at the finish; a finished run takes nothing more; C-O-M-B-O counts once',()=>{
 const run=createTimedRun('snapper',120,targets);
 run.bankWave(1000);run.bankWave(2500);assert.ok(run.completeCombo());assert.ok(!run.completeCombo());
 const summary=run.finish(4000);
 assert.equal(summary.score,6500);assert.deepEqual(summary.tiers,['grom','ripper','qs']);assert.equal(summary.combo,true);
 assert.equal(summary.bestWave,4000);assert.equal(summary.scoringWaves,3);assert.deepEqual(summary.counted,[2,1]);
 run.bankWave(9999);run.step(10);assert.equal(run.finish(5000).score,6500,'over is over');assert.ok(!run.completeCombo());
});

test('records keep each break\'s best score, its highest tier and C-O-M-B-O once done',()=>{
 const storage=memory(),run=(score:number,combo=false)=>{const r=createTimedRun('jbay',120,targets);if(combo)r.completeCombo();return r.finish(score);};
 const first=saveRunRecord(storage,run(6500,true));
 assert.ok(first.newBest);assert.deepEqual(first.record,{best:6500,tier:'qs',combo:true,runs:1,rule:'best-two'});
 const worse=saveRunRecord(storage,run(1500));
 assert.ok(!worse.newBest);assert.deepEqual(worse.record,{best:6500,tier:'qs',combo:true,runs:2,rule:'best-two'});
 const better=saveRunRecord(storage,run(12000));assert.ok(better.newBest);assert.equal(better.record.tier,'ct');
 assert.equal(readRunRecords(storage).jbay.best,12000);assert.equal(saveRunRecord(storage,run(0)).newBest,false);
 const junk=memory();junk.setItem(RUN_RECORDS_KEY,JSON.stringify({__proto__:{best:5,rule:'best-two'},snapper:{best:-1,rule:'best-two'},lowers:{best:900,tier:'nope',combo:'yes',rule:'best-two'}}));
 assert.deepEqual(readRunRecords(junk),{lowers:{best:900,combo:false,runs:1,rule:'best-two'}});
 const broken=memory();broken.setItem(RUN_RECORDS_KEY,'{not json');assert.deepEqual(readRunRecords(broken),{});
 assert.deepEqual(readRunRecords(undefined),{});
});

test('a best made while every wave added up stands apart: kept as it was, never the best a best-two run has to beat',()=>{
 assert.notEqual(RUN_RECORDS_KEY,EVERY_WAVE_RUN_RECORDS_KEY);
 const storage=memory(),old=JSON.stringify({duranbah:{best:220669,tier:'ct',combo:true,runs:5}});
 storage.setItem(EVERY_WAVE_RUN_RECORDS_KEY,old);
 assert.deepEqual(readRunRecords(storage),{},'not read as a best');
 const r=createTimedRun('duranbah',120,targets);r.bankWave(30000);r.bankWave(9000);r.bankWave(20000);
 const saved=saveRunRecord(storage,r.finish());
 assert.ok(saved.newBest,'the first best-two run is the first best');assert.deepEqual(saved.record,{best:50000,tier:'ct',combo:false,runs:1,rule:'best-two'});
 assert.equal(storage.getItem(EVERY_WAVE_RUN_RECORDS_KEY),old,'the old records untouched');
 const untagged=memory();untagged.setItem(RUN_RECORDS_KEY,JSON.stringify({duranbah:{best:220669,combo:false,runs:5}}));
 assert.deepEqual(readRunRecords(untagged),{},'a record without the rule\'s tag is not one of its bests');
});
