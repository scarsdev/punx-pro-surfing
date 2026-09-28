import test from 'node:test';
import assert from 'node:assert/strict';
import {heatStandings,newSurfHeat,simulateOpponentWave} from './surf-heat';
import {resultReaction,sampleStageReaction} from './beach-stage-reaction';
test('only completed decisive heats trigger win/loss reactions',()=>{
 const h=newSurfHeat('desert-point');
 h.entrants[0].waves=[{...simulateOpponentWave(1,1,1),id:'w',number:1}];
 assert.equal(resultReaction(heatStandings(h)),'neutral');
 h.finished=true;assert.equal(resultReaction(heatStandings(h)),'win');
 h.entrants[1].waves=h.entrants[0].waves;assert.equal(resultReaction(heatStandings(h)),'neutral');
 h.entrants[0].waves=[];assert.equal(resultReaction(heatStandings(h)),'lose');
});
test('reaction loops settle to neutral without a seam jump',()=>{
 for(const kind of ['win','lose','neutral'] as const){
  for(const t of [0,11.99,12,24]){const p=sampleStageReaction(kind,t);assert.equal(p.win,0);assert.equal(p.lose,0);assert.ok(Math.abs(p.shake)<1e-8);}
 }
});
