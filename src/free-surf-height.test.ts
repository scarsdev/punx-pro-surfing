import test from 'node:test';
import assert from 'node:assert/strict';
import {FREE_SURF_HEIGHTS,freeSurfHeight,freeSurfHeightName,stepFreeSurfHeight} from './free-surf-height';
import {createSelectPadInput} from './player-select-input';
test('Free Surf height defaults to 4m and accepts only whole metres from 2 to 6',()=>{
 for(const value of [null,'','bad','0','1','7','4.5','Infinity'])assert.equal(freeSurfHeight(value),4);
 for(const height of [2,3,4,5,6])assert.equal(freeSurfHeight(String(height)),height);
 assert.equal(stepFreeSurfHeight(2,-1),2);assert.equal(stepFreeSurfHeight(6,1),6);
 assert.equal(stepFreeSurfHeight(4,-1),3);assert.equal(stepFreeSurfHeight(4,1),5);
});
test('wave-height controller moves once per tap without held-direction repeat or held-confirm leakage',()=>{
 const input=createSelectPadInput({repeatDirections:false});
 const pad={axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
 pad.buttons[0].pressed=true;assert.equal(input.read(pad,0).confirm,false);
 pad.buttons[0].pressed=false;input.read(pad,10);
 pad.buttons[15].pressed=true;assert.equal(input.read(pad,20).dx,1);assert.equal(input.read(pad,2000).dx,0);
 pad.buttons[15].pressed=false;input.read(pad,2010);pad.buttons[15].pressed=true;assert.equal(input.read(pad,2020).dx,1);
 pad.buttons[0].pressed=true;assert.equal(input.read(pad,2030).confirm,true);assert.equal(input.read(pad,2040).confirm,false);
});
test('the picker names the swell, not metres, smallest to biggest',()=>{
 assert.deepEqual(FREE_SURF_HEIGHTS.map(freeSurfHeightName),['Kinda flat','Few little ones',"It's picking up",'Swells here','Grab your big board']);
 assert.equal(freeSurfHeightName(9),"It's picking up",'anything else reads as the default size');
});
