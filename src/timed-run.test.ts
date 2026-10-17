import test from 'node:test';
import assert from 'node:assert/strict';
import {TIMED_RUN,comboBonusPoints,createTimedRun,readRunRecords,runReference,runTargets,saveRunRecord,RUN_RECORDS_KEY} from './timed-run';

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

test('the score is every wave banked plus the one being ridden, and each target is called once',()=>{
 const run=createTimedRun('snapper',120,targets);
 assert.equal(run.reached(500).length,0);
 assert.deepEqual(run.reached(1200).map(t=>t.id),['grom']);assert.equal(run.reached(1200).length,0,'once');
 run.bankWave(1200);run.bankWave(0);run.bankWave(NaN);assert.equal(run.score(),1200);assert.equal(run.scoringWaves,1);
 assert.deepEqual(run.reached(9000).map(t=>t.id),['ripper','qs','ct']);
 assert.equal(run.score(-50),1200,'a wave never takes points off the run');
});

test('the next target and where its bar starts; none once CT is beaten',()=>{
 const run=createTimedRun('snapper',120,targets);
 assert.deepEqual(run.next(),{target:targets[0],from:0});
 run.bankWave(1500);assert.deepEqual(run.next(),{target:targets[1],from:1000});
 assert.equal(run.next(9000),undefined);
});

test('the horn\'s wave banks once at the finish; a finished run takes nothing more; C-O-M-B-O counts once',()=>{
 const run=createTimedRun('snapper',120,targets);
 run.bankWave(2500);assert.ok(run.completeCombo());assert.ok(!run.completeCombo());
 const summary=run.finish(4000);
 assert.equal(summary.score,6500);assert.deepEqual(summary.tiers,['grom','ripper','qs']);assert.equal(summary.combo,true);
 assert.equal(summary.bestWave,4000);assert.equal(summary.scoringWaves,2);
 run.bankWave(9999);run.step(10);assert.equal(run.finish(5000).score,6500,'over is over');assert.ok(!run.completeCombo());
});

test('records keep each break\'s best score, its highest tier and C-O-M-B-O once done',()=>{
 const storage=memory(),run=(score:number,combo=false)=>{const r=createTimedRun('jbay',120,targets);if(combo)r.completeCombo();return r.finish(score);};
 const first=saveRunRecord(storage,run(6500,true));
 assert.ok(first.newBest);assert.deepEqual(first.record,{best:6500,tier:'qs',combo:true,runs:1});
 const worse=saveRunRecord(storage,run(1500));
 assert.ok(!worse.newBest);assert.deepEqual(worse.record,{best:6500,tier:'qs',combo:true,runs:2});
 const better=saveRunRecord(storage,run(12000));assert.ok(better.newBest);assert.equal(better.record.tier,'ct');
 assert.equal(readRunRecords(storage).jbay.best,12000);assert.equal(saveRunRecord(storage,run(0)).newBest,false);
 const junk=memory();junk.setItem(RUN_RECORDS_KEY,JSON.stringify({__proto__:{best:5},snapper:{best:-1},lowers:{best:900,tier:'nope',combo:'yes'}}));
 assert.deepEqual(readRunRecords(junk),{lowers:{best:900,combo:false,runs:1}});
 const broken=memory();broken.setItem(RUN_RECORDS_KEY,'{not json');assert.deepEqual(readRunRecords(broken),{});
 assert.deepEqual(readRunRecords(undefined),{});
});
