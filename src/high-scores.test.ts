import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {HIGH_SCORES,breakHighScores,cleanRunScore,highScoreRank,mergeHighScores,type RunScore} from './high-score-table';
import {HIGH_SCORES_KEY,HIGH_SCORES_URL,readHighScores,recordRunScore,runScoreFrom,syncHighScores} from './high-scores';
import {TIMED_RUN,RUN_RECORDS_KEY,readRunRecords,saveRunRecord,type RunSummary} from './timed-run';
import {createHighScoreFile,runLogTable} from '../scripts/high-scores-plugin';

const memory=(seed:Record<string,string>={})=>{const data=new Map(Object.entries(seed));return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};};
const run=(score:number,more:Partial<RunScore>={}):RunScore=>({breakId:'beran',score,bestWave:Math.round(score*.7),waves:[Math.round(score*.7),Math.round(score*.3)],combo:false,at:'2026-11-15T04:03:29.228Z',rule:HIGH_SCORES.rule,...more});
const summary=(score:number,breakId='beran'):RunSummary=>({breakId,score,waves:[625820,score-625820,1000],counted:[0,1],scoringWaves:3,bestWave:625820,combo:false,tiers:['grom','ripper','qs','ct'],targets:[],seconds:120,rule:TIMED_RUN.rule});

test('the table keeps runs of the run\'s own score rule only',()=>{
 assert.equal(HIGH_SCORES.rule,TIMED_RUN.rule);
 assert.ok(cleanRunScore(run(858363)));
 assert.equal(cleanRunScore({...run(9e6),rule:'every-wave'}),undefined);
 assert.equal(cleanRunScore({...run(1),breakId:'__proto__'}),undefined);
 assert.equal(cleanRunScore({...run(1),at:'whenever'}),undefined);
 assert.equal(cleanRunScore({...run(1),score:-5}),undefined);
 assert.equal(cleanRunScore(run(0)),undefined);
});

test('a break keeps its best ten, best first, the same run once',()=>{
 const runs=Array.from({length:14},(_,i)=>run(1000*(i+1),{at:new Date(Date.UTC(2026,10,1,0,i)).toISOString()}));
 const t=mergeHighScores({runs:{beran:runs}},{runs:{beran:[runs[13],{...runs[12],at:'2026-11-20T00:00:00.000Z'}]}});
 const list=breakHighScores(t,'beran');
 assert.equal(list.length,HIGH_SCORES.kept);
 assert.deepEqual(list.slice(0,3).map(r=>r.score),[14000,13000,12000]);
 assert.equal(list[1].at,runs[12].at,'seen twice: the earlier time is kept');
 assert.equal(highScoreRank(t,runs[13]),0);assert.equal(highScoreRank(t,runs[0]),-1);
});

test('a best carried over from an old record gives way to the run itself',()=>{
 const carried=run(858363,{waves:[],bestWave:0,at:'2026-11-16T00:00:00.000Z'});
 assert.equal(breakHighScores(mergeHighScores({runs:{beran:[carried]}}),'beran').length,1);
 const t=mergeHighScores({runs:{beran:[carried]}},{runs:{beran:[run(858363)]}});
 assert.deepEqual(breakHighScores(t,'beran').map(r=>r.waves.length),[2]);
});

test('a finished run goes in the browser\'s table and the save file, and its place comes back',async()=>{
 const storage=memory();let posted:unknown;
 const fetch=(async(url:string,init:RequestInit)=>{assert.equal(url,HIGH_SCORES_URL);posted=JSON.parse(String(init.body));return new Response(JSON.stringify(mergeHighScores(posted,{runs:{beran:[run(900000,{at:'2026-11-01T00:00:00.000Z'})]}})));}) as typeof globalThis.fetch;
 const row=runScoreFrom(summary(858363),{surferId:'cletus-rawlins',board:'shortboard',height:4.0177,at:new Date('2026-11-15T04:03:29Z')})!;
 assert.equal(row.tier,'ct');assert.equal(row.height,4.02);
 const {rank,sent}=recordRunScore(storage,row,{server:true,fetch});
 assert.equal(rank,0);
 assert.equal(readRunRecords(storage).beran.best,858363,'the results\' BEST is the table\'s');
 await sent;
 assert.deepEqual(breakHighScores(posted as never,'beran').map(r=>r.score),[858363]);
 assert.deepEqual(breakHighScores(readHighScores(storage),'beran').map(r=>r.score),[900000,858363],'the file\'s runs come back');
});

test('on load the save file\'s bests count in a browser that never saw them (another port, cleared data)',async()=>{
 const storage=memory();
 const file=mergeHighScores({runs:{beran:[run(858363)],snapper:[run(120000,{breakId:'snapper',combo:true,tier:'qs'})]}});
 const fetch=(async(_url:string,init:RequestInit)=>new Response(JSON.stringify(mergeHighScores(JSON.parse(String(init.body)),file)))) as typeof globalThis.fetch;
 await syncHighScores(storage,{server:true,fetch});
 assert.equal(readRunRecords(storage).beran.best,858363);
 assert.deepEqual(readRunRecords(storage).snapper,{best:120000,tier:'qs',combo:true,runs:1,rule:TIMED_RUN.rule});
 // A lower run here is not a NEW BEST RUN.
 assert.equal(saveRunRecord(storage,summary(700000)).newBest,false);
});

test('a browser\'s old best (score only) goes into the table and on to the file',async()=>{
 const storage=memory({[RUN_RECORDS_KEY]:JSON.stringify({teahupoo:{best:300000,combo:false,runs:3,rule:TIMED_RUN.rule}})});
 let posted:unknown;
 const fetch=(async(_url:string,init:RequestInit)=>{posted=JSON.parse(String(init.body));return new Response(JSON.stringify(posted));}) as typeof globalThis.fetch;
 const t=await syncHighScores(storage,{server:true,fetch});
 assert.deepEqual(breakHighScores(t,'teahupoo').map(r=>r.score),[300000]);
 assert.deepEqual(breakHighScores(posted as never,'teahupoo').map(r=>r.score),[300000]);
 assert.equal(readRunRecords(storage).teahupoo.runs,3,'its run count is kept');
});

test('no dev server (the friends\' site): the browser\'s table is kept and nothing breaks',async()=>{
 const storage=memory();
 const failing=(async()=>{throw new TypeError('offline');}) as typeof globalThis.fetch;
 const {rank,sent}=recordRunScore(storage,run(50000),{server:true,fetch:failing});
 assert.equal(rank,0);assert.equal(await sent,undefined);
 await syncHighScores(storage,{server:true,fetch:failing});
 assert.deepEqual(breakHighScores(readHighScores(storage),'beran').map(r=>r.score),[50000]);
 storage.setItem(HIGH_SCORES_KEY,'{not json');
 assert.deepEqual(readHighScores(storage).runs,{});
});

test('the save file merges every save and keeps the last version beside it',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'stab-scores-'));
 try{
  const saves=createHighScoreFile(dir);
  await Promise.all([saves.add({runs:{beran:[run(858363)]}}),saves.add({runs:{beran:[run(57084)]}}),saves.add({runs:{snapper:[run(1,{breakId:'snapper'})]}})]);
  const saved=JSON.parse(await readFile(saves.file,'utf8'));
  assert.deepEqual(breakHighScores(saved,'beran').map((r:RunScore)=>r.score),[858363,57084]);
  assert.equal(breakHighScores(saved,'snapper').length,1);
  const previous=JSON.parse(await readFile(path.join(dir,'high-scores.previous.json'),'utf8'));
  assert.ok(breakHighScores(previous,'beran').length>=1);
  // A file cut short: the previous version is read instead.
  await writeFile(saves.file,'{"version":1,"ru');
  assert.ok(breakHighScores(await saves.read(),'beran').length>=1);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('the dev server\'s 2-minute run logs come into the table (best-two runs only)',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'stab-runs-'));
 try{
  await mkdir(dir,{recursive:true});
  await writeFile(path.join(dir,'2026-11-15T04-03-29-228Z.json'),JSON.stringify({...summary(858363),height:4.01,board:'shortboard',flow:'medium'}));
  await writeFile(path.join(dir,'2026-11-01T01-00-00-000Z.json'),JSON.stringify({...summary(2000000,'snapper'),rule:undefined}));
  await writeFile(path.join(dir,'notes.txt'),'x');
  const t=await runLogTable(dir);
  assert.deepEqual(Object.keys(t.runs),['beran']);
  const [r]=breakHighScores(t,'beran');
  assert.equal(r.score,858363);assert.equal(r.at,'2026-11-15T04:03:29.228Z');assert.equal(r.tier,'ct');assert.equal(r.board,'shortboard');
  // The same run, posted by the game a moment later, is one row.
  const game=runScoreFrom(summary(858363),{at:new Date('2026-11-15T04:03:30Z')})!;
  assert.equal(breakHighScores(mergeHighScores(t,{runs:{beran:[game]}}),'beran').length,1);
 }finally{await rm(dir,{recursive:true,force:true});}
});
