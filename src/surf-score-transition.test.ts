import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldSmashScoreStamp} from './surf-score-transition';
test('a newly banked trick replaces a visible banked score once',()=>{
 assert.equal(shouldSmashScoreStamp('7-banked','8-banked',true),true);
 assert.equal(shouldSmashScoreStamp('8-banked','8-banked',true),false);
});
test('first display, expired cards, provisional scores and bailouts do not smash',()=>{
 for(const [previous,next,visible] of [['','8-banked',false],['7-banked','8-banked',false],['live-air','8-banked',true],['7-banked','live-air',true],['7-banked','8-bailed',true],['7-bailed','8-banked',true]] as const){
  assert.equal(shouldSmashScoreStamp(previous,next,visible),false,`${previous} -> ${next}`);
 }
});
