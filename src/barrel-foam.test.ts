import {test} from 'node:test';
import assert from 'node:assert/strict';
import {barrelFoamPulse,defaults,peelPosition,surfaceFoam} from './wave';

test('barrel foam expands, clears and returns without frame-random flicker',()=>{
 const pulses=Array.from({length:2400},(_,i)=>barrelFoamPulse(10,i*.025));
 assert.ok(pulses.some(p=>p.strength===0));
 assert.ok(pulses.some(p=>p.strength>.95));
 assert.ok(Math.max(...pulses.map(p=>p.width))-Math.min(...pulses.map(p=>p.width))>.025);
 for(let i=1;i<pulses.length;i++)assert.ok(Math.abs(pulses[i].strength-pulses[i-1].strength)<.25);
 assert.deepEqual(barrelFoamPulse(10,12),barrelFoamPulse(10,12));
 const foam=Array.from({length:600},(_,i)=>surfaceFoam(peelPosition(i*.1,defaults)-10,.19,i*.1,defaults));
 assert.ok(Math.min(...foam)<.01);assert.ok(Math.max(...foam)>.9);
});
