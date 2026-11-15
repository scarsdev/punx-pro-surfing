import test from 'node:test';
import assert from 'node:assert/strict';
import {choiceIndex,stepChoice,stepRange} from './brush-menu-steps';

const onOff=[{value:true,label:'On'},{value:false,label:'Off'}];
const speeds=[.75,.85,.925,1].map(value=>({value,label:String(value)}));

test('‹ › step a choice one place and hold at its ends; ✕ wraps',()=>{
 assert.equal(stepChoice(onOff,true,1),false);
 assert.equal(stepChoice(onOff,false,1),false,'held at the last option');
 assert.equal(stepChoice(onOff,true,-1),true,'held at the first option');
 assert.equal(stepChoice(onOff,false,1,true),true,'a press wraps round');
});

test('a number between options reads as the nearest one',()=>{
 assert.equal(choiceIndex(speeds,.9),2);
 assert.equal(stepChoice(speeds,.9,-1),.85);
 assert.equal(choiceIndex(onOff,'missing'),-1);
});

test('a slider steps on its grid and stays in its range',()=>{
 const level={min:0,max:100,step:5};
 assert.equal(stepRange(level,37,1),40,'snaps to the step grid');
 assert.equal(stepRange(level,100,1),100);
 assert.equal(stepRange(level,0,-1),0);
 assert.equal(stepRange({min:-3,max:3,step:.1},0,1),.1,'no float drift');
});
