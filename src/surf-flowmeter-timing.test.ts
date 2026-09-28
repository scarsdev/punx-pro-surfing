import assert from 'node:assert/strict';
import test from 'node:test';
import {createFlowTransferTiming} from './surf-flowmeter-timing';

test('reduced motion keeps a brief visible score-to-gauge transfer before absorption',()=>{
 const timing=createFlowTransferTiming(0,true);
 assert.equal(timing.update(.65).absorb,false,'score remains visible before the short flight begins');
 assert.equal(timing.update(.20).absorb,false,'the orb gets a short travel window');
 const arrival=timing.update(.05);
 assert.equal(arrival.absorb,true,'the short transfer then reaches the gauge');
 assert.equal(arrival.cue,true,'arrival cue lands with the orb');
});
