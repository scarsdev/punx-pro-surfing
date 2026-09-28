import test from 'node:test';
import assert from 'node:assert/strict';
import {newCultureCareer,parseObjectiveCatalog,readCultureCareer,recordSurfEvidence,saveCultureCareer,type SurfEvidence} from './surf-career-progress';
const wave:SurfEvidence={id:'wave:1',kind:'wave',breakId:'jbay',difficulty:'easy',eligible:true,waveScore:6,tubeTime:4,rotation:360,priorityClean:true,flow:700};
const heat:SurfEvidence={...wave,id:'heat:1',kind:'heat',heatPlace:1};

test('the final wave and its heat award one wave and one heat win, not two wins',()=>{
 let career=newCultureCareer();career=recordSurfEvidence(career,{...wave,heatPlace:1}).career;
 assert.equal(career.waves,1);assert.equal(career.heatWins,0);assert.equal(career.stage,'local');
 career=recordSurfEvidence(career,heat).career;assert.equal(career.waves,1);assert.equal(career.heatWins,1);assert.equal(career.stage,'local');
 assert.equal(recordSurfEvidence(career,heat).career,career);assert.equal(recordSurfEvidence(career,wave).career,career);
});

test('legacy evidence without a kind remains a wave, never a finished heat result',()=>{
 const career=recordSurfEvidence(newCultureCareer(),{...wave,kind:undefined,heatPlace:1}).career;
 assert.equal(career.waves,1);assert.equal(career.heatWins,0);
});

test('heat placings only complete placing objectives after a finished heat event',()=>{
 let career=newCultureCareer();career.catalog=parseObjectiveCatalog([{id:'win-jbay',label:'Win at J-Bay',breakId:'jbay',difficulty:'easy',metric:'heatPlace',target:1}]);
 career=recordSurfEvidence(career,{...wave,heatPlace:1}).career;assert.deepEqual(career.completed,[]);
 career=recordSurfEvidence(career,heat).career;assert.deepEqual(career.completed,['win-jbay']);
 assert.deepEqual(recordSurfEvidence(career,{...heat,id:'heat:2'}).unlocked,[],'objective does not award again');
});

test('old completed heat cannot count again after more than512 newer waves or a save reload',()=>{
 let career=recordSurfEvidence(newCultureCareer(),heat).career;
 for(let n=0;n<530;n++)career=recordSurfEvidence(career,{...wave,id:`wave:later-${n}`}).career;
 assert.ok(!career.recent.includes(heat.id));assert.equal(career.heatWins,1);
 let stored='';assert.ok(saveCultureCareer(career,{setItem:(_key,value)=>{stored=value;}}));const restored=readCultureCareer({getItem:()=>stored});
 assert.equal(recordSurfEvidence(restored,heat).career,restored);assert.equal(restored.heatWins,1);assert.equal(restored.waves,530);
});

test('ineligible replay/practice evidence does not consume the event ID or grant progress',()=>{
 const career=newCultureCareer();assert.equal(recordSurfEvidence(career,{...heat,eligible:false}).career,career);
 const accepted=recordSurfEvidence(career,heat);assert.equal(accepted.career.heatWins,1);assert.equal(accepted.career.waves,0);
});

test('old saves migrate recent heat IDs into the durable heat ledger',()=>{
 const old=recordSurfEvidence(newCultureCareer(),heat).career;delete (old as Partial<typeof old>).heatResults;
 const restored=readCultureCareer({getItem:()=>JSON.stringify(old)});assert.deepEqual(restored.heatResults,['heat:1']);assert.equal(recordSurfEvidence(restored,heat).career,restored);
});
