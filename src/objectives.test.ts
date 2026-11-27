import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GOAL_TAPES,TIER_TAPES,tapeFor,type TapeGoal} from './career-ladder';
import {hintParts,nextObjective,objectiveCount,objectiveText} from './objectives';

const goal=(o:Partial<TapeGoal>):TapeGoal=>({id:'g',label:'A goal',target:1,mode:'wave',read:()=>0,...o});

test('the next objective is the first not made in tape order, the hidden goal last, nothing once the tape is done',()=>{
 const tape=tapeFor('duranbah');
 assert.equal(nextObjective(tape,{})?.id,tape[0].id);
 const made=Object.fromEntries(tape.slice(0,2).map(g=>[g.id,{value:1,done:true}]));
 assert.equal(nextObjective(tape,made)?.id,tape[2].id);
 const allButHidden=Object.fromEntries(tape.filter(g=>!g.hidden).map(g=>[g.id,{value:1,done:true}]));
 assert.equal(nextObjective(tape,allButHidden)?.hidden,true);
 assert.equal(nextObjective(tape,Object.fromEntries(tape.map(g=>[g.id,{value:1,done:true}]))),undefined);
});

test('outside a heat a wave goal comes before one only a heat or an event can make',()=>{
 const heatOnly=goal({id:'heat',read:undefined,readHeat:()=>1}),wave=goal({id:'wave'});
 assert.equal(nextObjective([heatOnly,wave],{})?.id,'wave');
 assert.equal(nextObjective([heatOnly,wave],{},true)?.id,'heat');
 assert.equal(nextObjective([heatOnly],{})?.id,'heat');
});

test('a label with a short title before its colon splits into a title and a task',()=>{
 assert.deepEqual(objectiveText(goal({label:'Pump for speed: six pumps in one wave'})),{title:'Pump for speed',task:'Six pumps in one wave'});
 assert.deepEqual(objectiveText(goal({label:'Grab an Indy'})),{title:'',task:'Grab an Indy'});
 assert.equal(objectiveText(goal({label:'Secret',hidden:true})).task,'Find the hidden objective');
 // Every real goal reads as a task of its own, with no stray colon left at its start.
 for(const tape of [...Object.values(GOAL_TAPES),...Object.values(TIER_TAPES).flatMap(t=>Object.values(t!))])for(const g of tape!){
  const {task}=objectiveText(g);assert.ok(task.length>2&&!task.startsWith(':'),g.id);
 }
});

test('counts read like Shredders: measures keep their unit, counts of things drop it, one-offs show none',()=>{
 assert.equal(objectiveCount(goal({target:6,unit:'pumps'}),{value:2,done:false}),'(2/6)');
 assert.equal(objectiveCount(goal({target:250,unit:'m'}),{value:120,done:false}),'(120/250 m)');
 assert.equal(objectiveCount(goal({target:.6,unit:'s stalled'}),{value:.25,done:false}),'(0.3/0.6 s stalled)');
 assert.equal(objectiveCount(goal({target:3}),undefined),'(0/3)');
 assert.equal(objectiveCount(goal({target:1}),undefined),'');
 assert.equal(objectiveCount(goal({target:8,unit:'/ 10'}),{value:6.5,done:false}),'(6.5 / 10)');
 assert.equal(objectiveCount(goal({target:8,unit:'/ 10'}),undefined),'');
 assert.equal(objectiveCount(goal({target:3,hidden:true}),{value:1,done:false}),'');
});

test('button hints cut into words and chips: face symbols, shoulder buttons and a keyboard key',()=>{
 assert.deepEqual(hintParts('□ at the lip'),[{glyph:'□',kind:'face',face:'square'},{text:' at the lip'}]);
 assert.deepEqual(hintParts('L1 / R1 spin'),[{glyph:'L1',kind:'shoulder'},{text:' / '},{glyph:'R1',kind:'shoulder'},{text:' spin'}]);
 assert.deepEqual(hintParts('R3 (N) in the tube'),[{glyph:'R3',kind:'shoulder'},{text:' '},{glyph:'N',kind:'key'},{text:' in the tube'}]);
 assert.deepEqual(hintParts('weave rail to rail'),[{text:'weave rail to rail'}]);
 assert.deepEqual(hintParts(''),[]);
});

test('a left-and-right goal says which way is still to get',()=>{
 const g=tapeFor('duranbah').find(x=>x.id==='dbah-sides')!;
 assert.equal(objectiveCount(g,undefined),'(0/2)');
 assert.equal(objectiveCount(g,{value:1,tokens:['left'],done:false}),'(1/2 · need a right)');
 assert.equal(objectiveCount(g,{value:1,tokens:['right'],done:false}),'(1/2 · need a left)');
});
