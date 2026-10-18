import assert from 'node:assert/strict';
import test from 'node:test';
import {createFlowTransferTiming,flowHitSound,FLOW_HIT_SOUND} from './surf-flowmeter-timing';

test('reduced motion keeps a brief visible score-to-gauge transfer before absorption',()=>{
 const timing=createFlowTransferTiming(0,true);
 assert.equal(timing.update(.65).absorb,false,'score remains visible before the short flight begins');
 assert.equal(timing.update(.20).absorb,false,'the orb gets a short travel window');
 const arrival=timing.update(.05);
 assert.equal(arrival.absorb,true,'the short transfer then reaches the gauge');
 assert.equal(arrival.cue,true,'arrival cue lands with the orb');
});

test('the meter hit is louder and deeper for big fills, quieter and brighter for small ones, never identical',()=>{
 const small=flowHitSound(1.5,.5),mid=flowHitSound(10,.5),big=flowHitSound(25,.5),huge=flowHitSound(80,.5);
 assert.ok(small.gain<mid.gain&&mid.gain<big.gain,'louder as the fill grows');assert.equal(big.gain,1);assert.equal(huge.gain,1,'never past the set level');
 assert.ok(small.gain>=FLOW_HIT_SOUND.quietest&&small.gain<.6,'small hits clearly quieter yet audible');
 assert.ok(small.rate>1&&big.rate<1,'big hits deeper, small brighter');
 assert.notEqual(flowHitSound(10,0).rate,flowHitSound(10,1).rate,'a little random pitch between hits');
 assert.ok(Math.abs(flowHitSound(10,1).rate/mid.rate-1)<=FLOW_HIT_SOUND.jitter+1e-9);
});
