import {test} from 'node:test';
import assert from 'node:assert/strict';
import {barrelDimensions,barrelFoamPulse,defaults,peelPosition,surfaceFoam} from './wave';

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

test('barrel face foam is one tongue from the back of the tube that breathes toward the mouth, never an island',()=>{
 const s=defaults,b=barrelDimensions(s),fronts:number[]=[];
 for(let k=0;k<80;k++){
  const t=k*.37;let front=Infinity,seen=false;
  for(let d=b.contact;d<=b.closure+b.closureLength;d+=.5){
   // The band wanders a little up and down the face; read its strongest point.
   let foam=0;for(let u=.16;u<=.25;u+=.005)foam=Math.max(foam,surfaceFoam(peelPosition(t,s)-d,u,t,s));
   if(foam>.5&&!seen){seen=true;front=d;}
   if(seen)assert.ok(foam>.45,`t=${t.toFixed(2)}: foam broke into an island at ${d} m (${foam.toFixed(2)})`);
  }
  assert.ok(seen&&front<=b.closure+.5,`t=${t.toFixed(2)}: always present deep in the barrel`);
  fronts.push(front);
 }
 const spread=Math.max(...fronts)-Math.min(...fronts);
 assert.ok(spread>5,`the front extends and draws back (${spread.toFixed(1)} m)`);
 assert.ok(fronts.filter(f=>f<b.contact+4).length<fronts.length/2,'it mostly stays back in the tube');
});
