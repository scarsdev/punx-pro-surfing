import {contestPlan} from './contest-plan';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {averageJudgeCards,judgeSurfWave} from './surf-wave-judging';
import {addInterference,enableHeatPriority,interferencePenalty,heatInterferenceTotal,INTERFERENCE,advanceSurfHeat,competitionRideAction,HEAT_SECONDS,heatStandings,newSurfHeat,recordHeatWave,restoreSurfHeat,scoreNeededToLead,simulateOpponentWave} from './surf-heat';
import {createSurfCombo} from './surf-combo';
import {scoreTurn} from './surf-scoring';
const wave=(n:number)=>averageJudgeCards([n,n,n,n,n]);

test('wave score is the mean of exactly the middle three judge cards',()=>{
 const result=averageJudgeCards([9,7,8,10,6]);assert.equal(result.score,8);assert.deepEqual(result.dropped,[4,3]);
 assert.equal(averageJudgeCards([7.1,7.2,7.2,7.3,7.5]).score,7.23);
 for(const n of [0,7,10]){const tied=wave(n);assert.equal(tied.score,n);assert.equal(new Set(tied.dropped).size,2);assert.equal(tied.cards.filter((_,i)=>!tied.dropped.includes(i)).length,3);}
 assert.throws(()=>averageJudgeCards([0,1,2,3,NaN]));assert.throws(()=>averageJudgeCards([0,1,2,3,11]));
});
test('judges only see banked maneuvers and ignore bonus multipliers',()=>{
 const turn={...scoreTurn({duration:2,arc:2.6,bank:.6,slip:.02,entrySpeed:12,exitSpeed:12,power:1,grab:0,minU:.18,maxU:.8}),status:'banked' as const};
 assert.deepEqual(judgeSurfWave([{...turn,status:'bailed'}]),wave(0));
 assert.deepEqual(judgeSurfWave([turn]),judgeSurfWave([{...turn,points:turn.points*3,multiplier:3}]));
 assert.deepEqual(judgeSurfWave([turn]),judgeSurfWave([turn,{...turn,status:'building'}]));
});
test('best two waves replace poorer waves and total at most twenty',()=>{
 const heat=newSurfHeat('cloudbreak',3,42);
 [6,8,7,4,9].forEach((score,i)=>recordHeatWave(heat,wave(score),String(i)));
 const player=heatStandings(heat).standings.find(e=>!e.computer)!;
 assert.deepEqual(player.best.map(w=>w.score),[9,8]);assert.equal(player.total,17);assert.equal(player.waves.length,5);
 assert(!recordHeatWave(heat,wave(10),'4'));assert.equal(heat.entrants[0].waves.length,5);
 assert(heat.entrants.slice(1).every(e=>e.waves.length===0),'CPU rides must not advance when the player retries');
});
test('one to three opponents surf independently on a three minute clock',()=>{
 for(const count of [1,2,3] as const){
  const heat=newSurfHeat('jbay',count,19);assert.equal(heat.entrants.length,count+1);
  const plan=contestPlan(heat.breakId,heat.seed,count),firstEnd=Math.min(...plan.rides.map(r=>r.end));
  advanceSurfHeat(heat,firstEnd-.01);assert(heat.entrants.slice(1).every(e=>e.waves.length===0));
  advanceSurfHeat(heat,.02);assert.equal(heat.entrants.slice(1).reduce((sum,e)=>sum+e.waves.length,0),1);
  advanceSurfHeat(heat,500);assert.equal(heat.elapsed,HEAT_SECONDS);assert.equal(heatStandings(heat).remaining,0);
  assert(heat.entrants.slice(1).every((e,index)=>e.waves.length===plan.rides.filter(r=>r.index===index).length&&e.waves.every(w=>w.score>=0&&w.score<=10)));
  const before=JSON.stringify(heat);for(const dt of [0,-1,NaN])advanceSurfHeat(heat,dt);assert.equal(JSON.stringify(heat),before);
  recordHeatWave(heat,wave(9),'final',{},true);assert(heat.finished);assert(!recordHeatWave(heat,wave(10),'late',{},true));
 }
});
test('heat clock gives the same result at thirty, sixty and one hundred twenty frames per second',()=>{
 for(const hz of [30,60,120]){const heat=newSurfHeat('jbay',1,7);for(let i=0;i<hz*180;i++)advanceSurfHeat(heat,1/hz);assert(Math.abs(heat.elapsed-180)<1e-7);assert(heatStandings(heat).remaining<1e-7);}
});
test('challenger learner waves are damped once and survive restore without changing Tour defaults',()=>{
 const tour=simulateOpponentWave(17,2,0),challenger=simulateOpponentWave(17,2,0,'challenger');
 assert(tour.score>0);assert(challenger.score>0&&challenger.score<tour.score);
 const heat=newSurfHeat('jbay',1,17,'cletus-rawlins','challenger'),tourHeat=newSurfHeat('jbay',1,17);
 advanceSurfHeat(heat,180);advanceSurfHeat(tourHeat,180);
 const restored=restoreSurfHeat(JSON.stringify(heat));assert.equal(restored?.difficulty,'challenger');
 assert.equal(restored?.entrants[1].waves.length,heat.entrants[1].waves.length);
 assert(restored!.entrants[1].waves[0].score<tourHeat.entrants[1].waves[0].score,'challenger heat has a bounded learner score');
});
test('heat report preserves best move and banked combo across waves and session restore',()=>{
 const heat=newSurfHeat('cloudbreak',2,77);
 recordHeatWave(heat,wave(8),'one',{move:{name:'Method 540',points:3400},combo:{name:'Carve + Method',points:5300}});
 recordHeatWave(heat,wave(7),'two',{move:{name:'Bottom turn',points:800},combo:{name:'Turn + turn',points:1400}});
 advanceSurfHeat(heat,180);recordHeatWave(heat,wave(9),'three',{},true);
 const report=heatStandings(heat);assert.equal(report.bestMove?.name,'Method 540');assert.equal(report.bestCombo?.points,5300);assert.equal(report.standings.find(e=>!e.computer)?.total,17);assert(report.complete);
 assert.deepEqual(restoreSurfHeat(JSON.stringify(heat)),heat);assert.equal(restoreSurfHeat('broken'),null);
 const altered=JSON.parse(JSON.stringify(heat));altered.entrants[0].waves[0].cards[0]=99;assert.equal(restoreSurfHeat(JSON.stringify(altered)),null);
});
test('equal totals share a rank instead of an invented tie winner',()=>{
 const heat=newSurfHeat('jbay',1);heat.entrants.forEach(e=>e.waves.push({...wave(8),id:e.id,number:1}));
 assert.deepEqual(heatStandings(heat).standings.map(e=>e.rank),[1,1]);
});
test('score needed replaces the lower counting wave, rather than showing the total gap',()=>{
 const heat=newSurfHeat('cloudbreak',1);
 const setScores=(ours:number[],rivals:number[])=>{[ours,rivals].forEach((scores,i)=>heat.entrants[i].waves=scores.map((n,j)=>({...wave(n),id:`${i}-${j}`,number:j+1})));return scoreNeededToLead(heatStandings(heat));};
 assert.deepEqual(setScores([],[]),{kind:'unscored'});
 assert.deepEqual(setScores([10,5.17],[8.5,8.37]),{kind:'one-wave',score:6.88});
 assert.deepEqual(setScores([8,6],[7,7]),{kind:'one-wave',score:6.01},'a tied total needs a higher score for outright first');
 assert.deepEqual(setScores([8],[9,9]),{kind:'two-waves'});
 assert.deepEqual(setScores([8,8],[7,7]),{kind:'leading'});
 assert.deepEqual(setScores([],[8]),{kind:'one-wave',score:8.01});
 assert.deepEqual(setScores([9],[9.5,9.5]),{kind:'two-waves'},'10.01 is not a possible wave');
 assert.deepEqual(setScores([9.01],[9.5,9.5]),{kind:'one-wave',score:10});
 assert.deepEqual(setScores([9.5,9.5],[10,10]),{kind:'perfect-tie'});
 assert.deepEqual(setScores([10,10],[10,10]),{kind:'tied'});
});
test('best combo survives the display timeout but excludes broken chains',()=>{
 const combo=createSurfCombo(),turn=scoreTurn({duration:2,arc:2,bank:.6,slip:0,entrySpeed:12,exitSpeed:12,power:1,grab:0,minU:.18,maxU:.8});
 for(let i=1;i<=4;i++)combo.add({...turn,id:i,name:`Move ${i}`,status:'banked'});
 combo.finish();const best=combo.best;assert.equal(best?.moves.length,4);assert.equal(best?.count,4);combo.step(10,null);assert.deepEqual(combo.best,best);
 combo.add({...turn,id:5,points:50000,status:'banked'});combo.add({...turn,id:6,points:50000,status:'banked'});combo.finish(true);assert.deepEqual(combo.best,best);combo.reset();assert.equal(combo.best,null);
});


test('completed waves keep one heat alive until the full three minutes at every frame rate',()=>{
 for(const hz of [30,60,120]){
  const heat=newSurfHeat('cloudbreak',1,42),seed=heat.seed;
  let judgesAt=0;
  for(let frame=1;frame<=187*hz;frame++){
   advanceSurfHeat(heat,1/hz);
   const waveEnded=frame%(31*hz)===0;
   const action=competitionRideAction(heat,{waveEnded,failed:false,settled:true,hasFailure:false,takeoffPhase:'riding'});
   if(action==='next-wave'){
    recordHeatWave(heat,wave(6+heat.entrants[0].waves.length*.4),String(frame));
    assert.equal(heat.finished,false);assert.equal(heat.seed,seed);
   }
   if(action==='judges'){judgesAt=frame/hz;recordHeatWave(heat,wave(8),'last',{},true);break;}
  }
  assert(judgesAt>=186&&judgesAt<=186+1/hz, 'The current wave outlasts the 180-second horn');
  assert(heat.finished);assert(heat.entrants[0].waves.length>=6);assert(heat.entrants[1].waves.length>0);
  assert.equal(heatStandings(heat).remaining,0);
 }
});

test('heat horn allows the whole current wave, including more airs after landing',()=>{
 const heat=newSurfHeat('cloudbreak');advanceSurfHeat(heat,179);
 const state={waveEnded:false,failed:false,settled:false,hasFailure:false,takeoffPhase:'riding' as const};
 assert.equal(competitionRideAction(heat,{...state,failed:true,hasFailure:true}),'next-wave');
 assert.equal(competitionRideAction(heat,{...state,waveEnded:true,settled:true}),'next-wave');
 advanceSurfHeat(heat,1);
 assert.equal(competitionRideAction(heat,state),'continue');
 assert.equal(competitionRideAction(heat,{...state,settled:true}),'continue');
 assert.equal(competitionRideAction(heat,{...state,settled:false}),'continue','Another air on the same wave remains playable');
 assert.equal(competitionRideAction(heat,{...state,waveEnded:true,settled:true}),'judges');
 assert.equal(competitionRideAction(heat,{...state,failed:true,hasFailure:true}),'judges');
});

test('wipeouts return to the next wave regardless of paddle entry; a missed swell keeps the manual retry',()=>{
 const heat=newSurfHeat('cloudbreak');advanceSurfHeat(heat,45);
 for(const takeoffPhase of [undefined,'riding'] as const)assert.equal(competitionRideAction(heat,{waveEnded:false,failed:true,settled:true,hasFailure:true,takeoffPhase}),'next-wave');
 assert.equal(competitionRideAction(heat,{waveEnded:false,failed:true,settled:true,hasFailure:true,takeoffPhase:'missed',missedEntry:true}),'retry');
});


test('the horn closes uncaught entries but retains waves already caught before the frame',()=>{
 const heat=newSurfHeat('cloudbreak');advanceSurfHeat(heat,179.99);
 const state={waveEnded:false,failed:false,settled:true,hasFailure:false};
 assert.equal(competitionRideAction(heat,{...state,takeoffPhase:'paddling'}),'continue');
 advanceSurfHeat(heat,.02);
 for(const takeoffPhase of ['paddling','missed'] as const)
  assert.equal(competitionRideAction(heat,{...state,takeoffPhase}),'judges');
 for(const takeoffPhase of [undefined,'popup','riding'] as const)
  assert.equal(competitionRideAction(heat,{...state,takeoffPhase}),'continue');
 assert.equal(competitionRideAction(heat,{...state,hasFailure:true,settled:false,takeoffPhase:'riding'}),'continue','Let the wipeout animation finish');
 assert.equal(competitionRideAction(heat,{...state,hasFailure:true,failed:true,takeoffPhase:'riding'}),'judges');
 assert.equal(heat.elapsed,180);assert(!heat.finished,'The last ride is not sealed at the horn');
 recordHeatWave(heat,wave(9),'last-wave-after-horn',{},true);
 assert(heat.finished);assert.equal(heat.entrants[0].waves[0].score,9,'Post-horn maneuvers still contribute to the wave');
});

test('an interference halves the second counting wave, a second leaves only the best; it survives a reload',()=>{
 assert.equal(heatInterferenceTotal([{score:8},{score:6}],0),14);
 assert.equal(heatInterferenceTotal([{score:8},{score:6}],INTERFERENCE.halve),11);
 assert.equal(heatInterferenceTotal([{score:8},{score:6}],INTERFERENCE.lose),8);
 const heat=newSurfHeat('snapper',1,7);
 heat.entrants[0].waves.push({cards:[8,8,8,8,8],dropped:[0,4],score:8,id:'a',number:1},{cards:[6,6,6,6,6],dropped:[0,4],score:6,id:'b',number:2});
 assert.equal(heatStandings(heat).standings.find(e=>e.id==='player')!.total,14);
 assert.equal(addInterference(heat,'player'),1);assert.equal(heatStandings(heat).standings.find(e=>e.id==='player')!.total,11);
 // (The player is no longer given one: a saved one is let go on a reload, a rival's kept.)
 const back=restoreSurfHeat(JSON.stringify(heat));assert.equal(back?.interference,undefined);assert.equal(heatStandings(back!).standings.find(e=>e.id==='player')!.total,14);
 assert.equal(restoreSurfHeat(JSON.stringify({...heat,interference:{'cpu-0':1}}))?.interference?.['cpu-0'],1);
 for(let i=0;i<5;i++)addInterference(heat,'player');assert.equal(heat.interference!.player,INTERFERENCE.max);
 const junk=restoreSurfHeat(JSON.stringify({...heat,interference:{player:'x',ghost:2,'cpu-0':-1}}));assert.equal(junk?.interference,undefined);
});
test('an interference is on the board: what of the second wave counts, and why',()=>{
 assert.equal(interferencePenalty({score:7.75},0),undefined);assert.equal(interferencePenalty(undefined,2),undefined);
 assert.deepEqual(interferencePenalty({score:7.75},1),{counts:3.88,note:'INTERFERENCE · 2ND WAVE HALVED'});
 assert.deepEqual(interferencePenalty({score:7.75},2),{counts:0,note:'INTERFERENCE ×2 · 2ND WAVE NOT COUNTED'});
 const heat=newSurfHeat('duranbah');for(const [i,score] of [8.05,7.75].entries())recordHeatWave(heat,{cards:[score,score,score,score,score],dropped:[0,4],score},`w${i}`);
 addInterference(heat,'player');addInterference(heat,'player');
 const me=heatStandings(heat).standings.find(e=>e.id==='player')!;assert.equal(me.interferences,2);assert.equal(me.total,8.05);
});

test('the horn with no wave of the player\'s still ends the heat on the final call',()=>{
 const heat=newSurfHeat('jbay');enableHeatPriority(heat);heat.elapsed=HEAT_SECONDS;
 assert.equal(recordHeatWave(heat,{cards:[0,0,0,0,0],dropped:[0,4],score:0},'unclaimed',{},true),false);
 assert.equal(heat.finished,true);assert.equal(heat.entrants[0].waves.length,0);
 const early=newSurfHeat('jbay');enableHeatPriority(early);early.elapsed=60;
 recordHeatWave(early,{cards:[0,0,0,0,0],dropped:[0,4],score:0},'unclaimed',{},false);assert.equal(early.finished,false);
});
