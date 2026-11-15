import assert from 'node:assert/strict';
import test from 'node:test';
import {createFlowTransferTiming,flowFlightPull,flowFlightVisible,flowHitSound,FLOW_FLIGHT,FLOW_HIT_SOUND} from './surf-flowmeter-timing';

test('reduced motion keeps a brief visible score-to-gauge transfer before absorption',()=>{
 const timing=createFlowTransferTiming(0,true);
 assert.equal(timing.update(.65).absorb,false,'score remains visible before the short flight begins');
 assert.equal(timing.update(.20).absorb,false,'the orb gets a short travel window');
 const arrival=timing.update(.05);
 assert.equal(arrival.absorb,true,'the short transfer then reaches the gauge');
 assert.equal(arrival.cue,true,'arrival cue lands with the orb');
});

test('the points fireball leaves in sight, crosses most of the screen unseen and reappears just before the meter',()=>{
 assert.equal(flowFlightPull(0).pull,0);assert.equal(flowFlightPull(1).pull,1);
 let last=-1;for(let i=0;i<=200;i++){const p=i/200,{pull}=flowFlightPull(p);assert.ok(pull>=last-1e-12,'never turns back');last=pull;}
 // Seen leaving and arriving, hidden for the middle: most of the way is unseen.
 assert.ok(flowFlightVisible(0)&&flowFlightVisible(.2)&&!flowFlightVisible(.5)&&flowFlightVisible(.95));
 assert.ok(FLOW_FLIGHT.arriveReach-FLOW_FLIGHT.departReach>.5,'unseen for over half the way');
 assert.ok(1-FLOW_FLIGHT.arriveReach<=.25&&FLOW_FLIGHT.departReach<=.25,'seen only near the score and near the meter');
 // Continuous where it is seen (no jump on reappearing) and faster while hidden.
 assert.ok(Math.abs(flowFlightPull(FLOW_FLIGHT.arrive-1e-9).pull-flowFlightPull(FLOW_FLIGHT.arrive).pull)<1e-6);
 assert.ok(flowFlightPull(.5).rate>flowFlightPull(.2).rate&&flowFlightPull(.5).rate>flowFlightPull(.9).rate);
});

test('the meter hit is clearly louder and deeper for big fills, quieter and brighter for small ones, never identical',()=>{
 const db=(points:number)=>20*Math.log10(flowHitSound(points,.5).gain);
 assert.ok(Math.abs(db(1.5)+FLOW_HIT_SOUND.range)<1e-9,'the smallest fill sits the whole range down');
 assert.equal(flowHitSound(FLOW_HIT_SOUND.full,.5).gain,1);assert.equal(flowHitSound(80,.5).gain,1,'never past the set level');
 // Typical fills (3-16 units) spread well apart: each doubling of the fill is several dB louder.
 for(const p of [3,5,8])assert.ok(db(p*2)-db(p)>=4,`${p} → ${p*2} units: ${(db(p*2)-db(p)).toFixed(1)} dB`);
 assert.ok(db(16)-db(3)>=12,'small and big hits are far apart');
 const small=flowHitSound(1.5,.5),big=flowHitSound(25,.5);
 assert.ok(small.rate>1&&big.rate<1,'big hits deeper, small brighter');
 assert.notEqual(flowHitSound(10,0).rate,flowHitSound(10,1).rate,'a little random pitch between hits');
 assert.ok(Math.abs(flowHitSound(10,1).rate/flowHitSound(10,.5).rate-1)<=FLOW_HIT_SOUND.jitter+1e-9);
});
