import test from 'node:test';
import assert from 'node:assert/strict';
import {moveFreeSurfMapSelection} from './free-surf-map-input';

const points=[[0,0],[100,0],[0,100],[100,100],[48,38]] as const;
const directionalPoints=[[0,0],[100,-1],[20,-80]] as const;

test('map navigation chooses the closest forward orb instead of menu order',()=>{
 assert.equal(moveFreeSurfMapSelection(0,{dx:1,dy:0},points),1);
 assert.equal(moveFreeSurfMapSelection(0,{dx:0,dy:1},points),2);
 assert.equal(moveFreeSurfMapSelection(1,{dx:-1,dy:0},points),0);
 assert.equal(moveFreeSurfMapSelection(2,{dx:1,dy:-1},points),4);
 assert.equal(moveFreeSurfMapSelection(0,{dx:0,dy:-1},directionalPoints),2);
});

test('map navigation remains usable at an edge and ignores a zero direction',()=>{
 assert.equal(moveFreeSurfMapSelection(0,{dx:0,dy:0},points),0);
 assert.notEqual(moveFreeSurfMapSelection(2,{dx:0,dy:1},points),2);
 assert.equal(moveFreeSurfMapSelection(-1,{dx:1,dy:0},points),1);
 assert.equal(moveFreeSurfMapSelection(99,{dx:-1,dy:0},points),0);
});
