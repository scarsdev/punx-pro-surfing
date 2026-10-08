import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lineupFor} from './lineup-waves';
import {BREAK_IDS} from './break-profile';

test('every break draws the waves of the set ahead of the ridden one and the next behind it',()=>{
 for(const id of BREAK_IDS){
  const list=lineupFor(id);
  assert(list.filter(n=>n>0).length>=2,`${id}: ${list}`);
  assert(list.some(n=>n<0),`${id}: ${list}`);
  assert(list.length<=8,`${id}: at most MAX (8) waves`);
  assert(!list.includes(0),`${id}: the ridden wave is not one of them`);
 }
 assert.equal(lineupFor('snapper').length,8);
});
