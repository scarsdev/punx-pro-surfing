import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('Free Surf scores: on unless turned off, remembered, and off hides every score readout',async()=>{
 const {readFreeSurfScores,saveFreeSurfScores,applyFreeSurfScores,FREE_SURF_SCORES_STORAGE}=await import('./free-surf-scores');
 const store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);}};
 assert.equal(readFreeSurfScores(storage),true,'scores on by default');
 saveFreeSurfScores(false,storage);assert.equal(store.get(FREE_SURF_SCORES_STORAGE),'off');assert.equal(readFreeSurfScores(storage),false);
 saveFreeSurfScores(true,storage);assert.equal(readFreeSurfScores(storage),true);
 assert.equal(readFreeSurfScores({getItem:()=>{throw Error('private');}}),true,'no storage: scores on');
 const classes=new Set<string>(),body={classList:{toggle:(n:string,f?:boolean)=>{if(f)classes.add(n);else classes.delete(n);}}};
 applyFreeSurfScores(false,body);assert.ok(classes.has('scores-off'));applyFreeSurfScores(true,body);assert.ok(!classes.has('scores-off'));
 const css=readFileSync(new URL('./free-surf-scores.css',import.meta.url),'utf8');
 for(const id of ['surf-score-hud','surf-combo-hud','surf-combo-chain','surf-judging-hud','flow-fx','flowmeter-hud','hold-gauge','recent-waves-hud','previous-wave','stack-bonus'])assert.match(css,new RegExp(`#${id}\\b`));
});
