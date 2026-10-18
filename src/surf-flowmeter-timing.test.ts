import assert from 'node:assert/strict';
import test from 'node:test';
import {createFlowTransferTiming,FLIGHT_SHOW,flightShown} from './surf-flowmeter-timing';

test('reduced motion keeps a brief visible score-to-gauge transfer before absorption',()=>{
 const timing=createFlowTransferTiming(0,true);
 assert.equal(timing.update(.65).absorb,false,'score remains visible before the short flight begins');
 assert.equal(timing.update(.20).absorb,false,'the orb gets a short travel window');
 const arrival=timing.update(.05);
 assert.equal(arrival.absorb,true,'the short transfer then reaches the gauge');
 assert.equal(arrival.cue,true,'arrival cue lands with the orb');
});
test('the flying points show leaving the score and arriving at the meter, not crossing the screen',()=>{
 assert.equal(flightShown(0),1);assert.equal(flightShown(.1),1,'seen leaving the score');
 for(const pull of [.25,.4,.55,.65])assert.equal(flightShown(pull),0,`out of sight ${pull} of the way`);
 assert.equal(flightShown(.8),1);assert.equal(flightShown(1),1,'back in view to burst into the meter');
 assert.ok(FLIGHT_SHOW.arrive[0]-FLIGHT_SHOW.leave[1]>=.45,'gone for most of the way');
});
