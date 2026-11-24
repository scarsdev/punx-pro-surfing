import test from 'node:test';
import assert from 'node:assert/strict';
import {newSurfHeat,advanceSurfHeat} from './surf-heat';
import {createHeatVersusGate,createVersusClock,VERSUS_SECONDS} from './heat-versus-state';

test('versus runs once for a new heat, not on its repeated starts or restored rides',()=>{
 const gate=createHeatVersusGate(),heat=newSurfHeat('cloudbreak',1);
 assert.equal(gate.claim(heat),true);assert.equal(gate.claim(heat),false);
 const resumed=newSurfHeat('cloudbreak',1);advanceSurfHeat(resumed,30);assert.equal(gate.claim(resumed),false);
 const next=newSurfHeat('jbay',1);assert.equal(gate.claim(next),true);
 const finished=newSurfHeat('jbay',1);finished.finished=true;assert.equal(gate.claim(finished),false);
});
test('intro clock pauses offscreen and completion does not touch the heat clock',()=>{
 const clock=createVersusClock(),heat=newSurfHeat('cloudbreak',1);clock.start();
 clock.step(2);clock.step(90,true);assert.equal(clock.age,2);assert.equal(heat.elapsed,0);
 assert.equal(clock.step(VERSUS_SECONDS-2),true);assert.equal(clock.age,VERSUS_SECONDS);
 clock.stop();assert.equal(clock.active,false);clock.start();assert.equal(clock.age,0);
});
test('real heat names match the versus matchup while retaining up to four surfers',()=>{
 const heat=newSurfHeat('cloudbreak',3);
 assert.deepEqual(heat.entrants.slice(0,2).map(e=>e.name),['Cletus Rawlins','Spike Dooley']);
 assert.equal(heat.entrants.length,4);assert.equal(heat.entrants[0].computer,false);
});
