import test from 'node:test';
import assert from 'node:assert/strict';
import {JUDGE_COUNTRIES,judgePanelForHeat} from './surf-judge-panel';
import {newSurfHeat,heatStandings,recordHeatWave,restoreSurfHeat} from './surf-heat';
import {averageJudgeCards} from './surf-wave-judging';
test('five distinct judge countries stay fixed through scoring and heat restore',()=>{
 const heat=newSurfHeat('cloudbreak',3,42),before=heatStandings(heat).judges;
 assert.equal(before.length,5);assert.equal(new Set(before.map(c=>c.code)).size,5);
 recordHeatWave(heat,averageJudgeCards([9,8.8,8.7,9.3,8.9]),'first');
 assert.deepEqual(heatStandings(heat).judges,before);
 assert.deepEqual(heatStandings(restoreSurfHeat(JSON.stringify(heat))!).judges,before);
});
test('the configured country pool includes exactly the seven requested nations',()=>{
 assert.deepEqual(JUDGE_COUNTRIES.map(c=>c.code),['USA','AUS','JPN','NZL','RSA','FRA','IDN']);
 const used=new Set(Array.from({length:30},(_,seed)=>judgePanelForHeat(seed)).flat().map(c=>c.code));assert.equal(used.size,7);
});
