import test from 'node:test';
import assert from 'node:assert/strict';
import {createHighScoreWatch} from './surf-session-records';

test('a new high score sounds once a ride, the step the points pass the best, never against an empty record',()=>{
 const watch=createHighScoreWatch();watch.reset(12000);
 assert.equal(watch.check(9000,true),false);assert.equal(watch.check(12000,true),false,'equalling is not beating');
 assert.equal(watch.check(12001,true),true);assert.equal(watch.check(30000,true),false,'once a ride');
 watch.reset(30000);assert.equal(watch.check(31000,false),false,'practice and replays never count');assert.equal(watch.check(31000,true),true);
 watch.reset(0);assert.equal(watch.check(500,true),false,'a first ride beats nothing');
});
