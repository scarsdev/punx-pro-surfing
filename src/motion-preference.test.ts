import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOTION_KEY,motionReduced} from './motion-preference';

const store=(saved:string|null)=>({getItem:(k:string)=>k===MOTION_KEY?saved:null});
test('the game\'s MOTION setting: the player\'s choice wins over the system\'s reduce motion',()=>{
 // (user, Oct 2026: macOS Reduce Motion on, MOTION ON in the game, and the broadcast stingers never swept.)
 assert.equal(motionReduced(store('full'),()=>true),false,'MOTION ON with the system reducing: the motion plays');
 assert.equal(motionReduced(store('reduced'),()=>false),true,'MOTION OFF holds it back');
 assert.equal(motionReduced(store(null),()=>true),true,'no choice yet: the system\'s setting');
 assert.equal(motionReduced(store(null),()=>false),false);
 assert.equal(motionReduced(undefined,()=>true),true,'no storage');
 assert.equal(motionReduced({getItem:()=>{throw new Error('blocked');}},()=>false),false,'storage blocked');
});
