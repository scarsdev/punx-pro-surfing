import {test} from 'node:test';
import assert from 'node:assert/strict';
import {barrelSkillLevel,newTubeProgress,parseTubeProgress,recordTubeExit,readTubeProgress,saveTubeProgress,TUBE_PROGRESS_KEY} from './surf-tube-progress';
import type {BarrelExit} from './surf-barrel';
const exit=(overrides:Partial<BarrelExit>={}):BarrelExit=>({id:1,time:3.5,depth:.4,stallTime:0,pumpCycles:2,points:1400,exitQuality:.8,...overrides});
test('only clean exits record a separate tube PB and skill; duplicate frame delivery is harmless',()=>{
 const initial=newTubeProgress(),made=recordTubeExit(initial,'run-1',exit(),'teahupoo');
 assert.equal(initial.cleanExits,0);assert.equal(made.recorded,true);assert.equal(made.newBest,true);
 assert.deepEqual(made.unlocked,['tube-drive']);assert.equal(barrelSkillLevel(made.progress),1);
 assert.equal(made.progress.bestTime,3.5);assert.equal(made.progress.totalTime,3.5);
 assert.deepEqual(made.progress.byBreak.teahupoo,{bestTime:3.5,totalTime:3.5,cleanExits:1});
 const duplicate=recordTubeExit(made.progress,'run-1',exit(),'teahupoo');assert.equal(duplicate.recorded,false);assert.equal(duplicate.progress,made.progress);
 const another=recordTubeExit(made.progress,'run-2',exit({time:2,pumpCycles:0}),'desert-point');
 assert.equal(another.newBest,false);assert.equal(another.progress.totalTime,5.5);assert.equal(another.progress.cleanExits,2);
 assert.equal(recordTubeExit(initial,'preview',exit({exitQuality:0})).recorded,false);
});
test('advanced burst unlock needs depth, sustained cover, a controlled stall and a pump in the same made tube',()=>{
 const initial=newTubeProgress();
 for(const missed of [{time:4.99},{depth:.64},{stallTime:.59},{pumpCycles:0}]){
  const r=recordTubeExit(initial,'run',exit({time:5.2,depth:.8,stallTime:.8,...missed}));assert.ok(!r.progress.abilities.includes('foamball-burst'));
 }
 const r=recordTubeExit(initial,'run',exit({time:5.2,depth:.8,stallTime:.8}));assert.equal(barrelSkillLevel(r.progress),2);assert.deepEqual(r.unlocked,['tube-drive','foamball-burst']);
});
test('progress storage round-trips without import-time browser access and tolerates blocked or corrupt storage',()=>{
 const p=recordTubeExit(newTubeProgress(),'run',exit()).progress;let raw='';
 assert.equal(saveTubeProgress(p,{setItem(key,value){assert.equal(key,TUBE_PROGRESS_KEY);raw=value;}}),true);
 assert.deepEqual(readTubeProgress({getItem(){return raw;}}),p);
 for(const bad of ['',null,'{}','{bad',JSON.stringify({...p,totalTime:-1}),JSON.stringify({...p,abilities:['god-mode']}),JSON.stringify({...p,bestTime:NaN}),'{"version":1,"byBreak":{"__proto__":{}}}'])assert.deepEqual(parseTubeProgress(bad),newTubeProgress());
 assert.deepEqual(readTubeProgress({getItem(){throw Error('blocked');}}),newTubeProgress());assert.equal(saveTubeProgress(p,{setItem(){throw Error('blocked');}}),false);assert.equal(saveTubeProgress(p),false);
});
test('invalid input cannot poison records or create prototype properties',()=>{
 const p=newTubeProgress();for(const bad of [exit({time:Infinity}),exit({depth:-1}),exit({pumpCycles:2.1}),exit({stallTime:99}),exit({id:0})])assert.equal(recordTubeExit(p,'run',bad).recorded,false);
 assert.equal(recordTubeExit(p,'run',exit(),'__proto__').recorded,false);assert.equal(recordTubeExit(p,'',exit()).recorded,false);
});
