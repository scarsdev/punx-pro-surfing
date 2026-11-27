import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createRideFinish,eligibleForFinish,finishSummary,FINISH_CUT_SECONDS,FINISH_REVEAL_START,FINISH_RESULTS_SECONDS} from './ride-finish';
import {finishVenueYaw} from './finish-venue-profile';
import {sampleReef,reefLine} from './reef-topography';
import {tavaruaBeachHeight} from './tavarua-island';
import {dolphinFlight,createFinishDolphins} from './finish-dolphins';
import {scoreAir,scoreTurn} from './surf-scoring';
import {newSurfHeat,advanceSurfHeat,heatStandings,recordHeatWave} from './surf-heat';

test('finish gate waits for clean grounded completion and all secret transfers',()=>{
 assert(eligibleForFinish(481,480,false,true,false,'complete'));
 for(const phase of ['transfer','riding','returning'])assert(!eligibleForFinish(481,480,false,true,false,phase));
 assert(!eligibleForFinish(479,480,false,true,false,'idle'));
 assert(!eligibleForFinish(481,480,true,true,false,'idle'));
 assert(!eligibleForFinish(481,480,false,false,false,'idle'));
 assert(!eligibleForFinish(481,480,false,true,true,'idle'));
 assert(!eligibleForFinish(NaN,480,false,true,false,'idle'));
});
test('all six venues cut immediately to judging with no arrival movement, across frame rates',()=>{
 for(const id of ['jbay','cloudbreak','teahupoo','hts','desert-point','snapper'] as const)for(const hz of [30,60,120]){
  const f=createRideFinish(),start=new Vector3(500,0,reefLine(id,500)+8),result=finishSummary(0,0,[],true);
  assert(f.start(id,start,2.4,result));assert(!f.start(id,start,0,result));
  const target=f.target.clone();assert(!target.equals(start));assert.equal(f.phase,'cut');
  assert(f.sample().position.equals(target));assert.equal(f.sample().cutOpacity,1);
  for(let i=0;i<hz*4;i++){f.step(1/hz);const p=f.sample();assert(p.position.equals(target),'never travel across water or sand');assert(p.onFoot);assert.equal(p.standing,1);assert.equal(p.heading,finishVenueYaw(id));}
  assert.equal(f.phase,'celebration');assert.equal(f.sample().cutOpacity,0);assert.equal(f.sample().judging,1);
  if(id==='jbay'||id==='cloudbreak')assert.equal(target.y,id==='jbay'?sampleReef(id,target.x,target.z).height:tavaruaBeachHeight(0,0));
  f.step(NaN);assert(Number.isFinite(f.age));f.reset();assert.equal(f.phase,'idle');assert.equal(f.summary,undefined);assert(!f.sample().onFoot);assert.equal(f.sample().cutOpacity,0);
  assert(f.start(id,start,0,result));assert.equal(f.age,0);
 }
});
test('judging starts promptly after the cut and results are ready within three seconds',()=>{
 const f=createRideFinish();f.start('cloudbreak',new Vector3(),0,finishSummary(0,0,[],true));
 f.step(FINISH_CUT_SECONDS);assert.equal(f.sample().cutOpacity,0);
 f.step(FINISH_REVEAL_START-FINISH_CUT_SECONDS);assert.equal(f.phase,'judging');
 assert(FINISH_RESULTS_SECONDS<3);
 f.step(FINISH_RESULTS_SECONDS);assert.equal(f.sample().judging,1);
});
test('judges summarize only banked moves and do not change earned points',()=>{
 const turn={...scoreTurn({duration:2,arc:2.6,bank:.6,slip:.02,entrySpeed:12,exitSpeed:12,power:1,grab:0,minU:.18,maxU:.8}),status:'banked' as const};
 const air={...scoreAir({duration:4,height:5,spin:Math.PI*2,holds:{indy:1},landingAngle:0,impact:4,landed:true}),status:'banked' as const};
 const bail={...air,points:100000,status:'bailed' as const};
 const input=[turn,air,bail],before=JSON.stringify(input),total=turn.points+air.points;
 const result=finishSummary(total,2,input);assert.equal(result.total,total);assert.equal(JSON.stringify(input),before);assert.equal(result.cards.length,5);assert(result.cards.every(n=>n>=0&&n<=10));
 // The bail is one error to the judges (judging knocked back Oct 2026: a roundhouse and a big 360 is a good wave, not 7+).
 assert(result.judging.score>3);assert.equal(result.judging.errors,1);assert(result.judging.score<finishSummary(total,2,[turn,air]).judging.score);assert(!result.best.includes('100,000'));
 const preview=finishSummary(0,0,[],true);assert.deepEqual(preview.cards,[0,0,0,0,0]);assert.equal(preview.judging.score,0);assert.equal(preview.total,0);
});

test('the dolphin pod breaches above water and returns, with finite geometry',()=>{
 for(let i=0;i<3;i++){let high=0,wet=0;for(let t=0;t<20;t+=.05){const f=dolphinFlight(t,i);assert([f.x,f.y,f.z,f.pitch].every(Number.isFinite));if(f.visible&&f.y>2)high++;if(!f.visible)wet++;}assert(high>0&&wet>0);}
 const pod=createFinishDolphins(-1);pod.update(4);pod.root.traverse(o=>{if('geometry' in o){const mesh=o as import('three').Mesh;assert(mesh.geometry.attributes.position.count>0);for(const x of mesh.geometry.attributes.position.array)assert(Number.isFinite(x));}});pod.dispose();
});



test('a completed Cloudbreak wave cannot open judging before the full heat expires',()=>{
 const heat=newSurfHeat('cloudbreak'),f=createRideFinish();
 advanceSurfHeat(heat,45);
 const summary={...finishSummary(0,0,[]),heat:heatStandings(heat)};
 assert(eligibleForFinish(361,360,false,true,false,'idle'));
 assert.equal(f.start('cloudbreak',new Vector3(361,0,0),0,summary,360),false);
 assert.equal(f.active,false);assert.equal(heatStandings(heat).remaining,135);
 advanceSurfHeat(heat,135);recordHeatWave(heat,summary.judging,'last',{},true);
 assert(f.start('cloudbreak',new Vector3(361,0,0),0,{...summary,heat:heatStandings(heat)},360));
 f.step(4);assert.equal(f.phase,'celebration');
});
