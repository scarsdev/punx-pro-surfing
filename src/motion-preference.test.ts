import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MOTION_KEY,motionReduced} from './motion-preference';

const store=(saved:string|null)=>({getItem:(k:string)=>k===MOTION_KEY?saved:null});
test('the game\'s MOTION setting: ON until the player turns it off, whatever the system\'s reduce motion says',()=>{
 // (user, Oct 2026: macOS Reduce Motion on, and the broadcast stingers and the wipeout's page wipe never showed.)
 assert.equal(motionReduced(store('full')),false,'MOTION ON: the motion plays');
 assert.equal(motionReduced(store('reduced')),true,'MOTION OFF holds it back');
 assert.equal(motionReduced(store(null)),false,'no choice yet: ON');
 assert.equal(motionReduced(undefined),false,'no storage');
 assert.equal(motionReduced({getItem:()=>{throw new Error('blocked');}}),false,'storage blocked');
});
