import test from 'node:test';
import assert from 'node:assert/strict';
import {startDynamicRide,stepDynamicRide} from './surf-dynamics';
import {stepAerial,wavePointVelocity} from './surf-aerial';
import {createSurfScoring} from './surf-scoring';
import {defaults,peelPosition,waveLifecycle,sampleTravellingWave} from './wave';

const TIME=26.125;
function lipDrop(u:number,dt:number){
 const m=startDynamicRide(TIME,defaults);
 m.x=peelPosition(waveLifecycle(TIME,defaults).peelTime,defaults)-5;
 const p=sampleTravellingWave(m.x,u,TIME,defaults),water=wavePointVelocity(m.x,u,TIME,defaults);
 Object.assign(m.aerial,{phase:'flight',flightTime:.8,launchVy:8,position:[p[0],p[1]+.06+6*dt,p[2]],velocity:[0,water.y-16,water.z],lipU:null});
 return m;
}

test('landing on the barrel roof or falling lip wipes out in the contact step in either catch mode',()=>{
 for(const dt of [1/240,1/120,1/60,1/30])for(const u of [3.6/7,4.3/7,4.7/7])for(const mode of ['auto','manual'] as const){
  const m=lipDrop(u,dt);m.aerial.trick.catchMode=mode;
  const scoring=createSurfScoring();scoring.step(m,dt);
  stepDynamicRide(m,0,dt,TIME,defaults);
  assert.equal(m.aerial.phase,'wipeout',`${mode} roof u=${u}, dt=${dt}`);
  assert.match(m.reason,/barrel lip/i,'no delayed failure or assisted catch');
  assert.equal(m.aerial.failure,m.reason);assert.equal(m.aerial.landings,0);
  assert.equal(m.aerial.landingAssist,0);assert.ok(!m.aerial.finishAirLanded);
  const events=scoring.step(m,dt);
  assert.ok(events.some(event=>event.status==='bailed'));assert.equal(scoring.total,0);
 }
});

test('a fast descent cannot tunnel through the lip and land on the face underneath',()=>{
 const dt=1/30,m=lipDrop(4.5/7,dt);
 m.aerial.position[1]+=1;m.aerial.velocity[1]=-250;
 const before=m.aerial.position[1];
 stepAerial(m,0,dt,TIME,defaults);
 assert.match(m.reason,/barrel lip/i);assert.equal(m.aerial.landings,0);
 assert.ok(m.aerial.position[1]>before-3,'stop at lip impact, not beneath the wave');
});

test('pause and an air clearing the roof do not trigger a lip landing',()=>{
 const dt=1/120,m=lipDrop(4.5/7,dt),before=structuredClone(m);
 stepAerial(m,0,0,TIME,defaults);assert.deepEqual(m,before);
 m.aerial.position[1]+=2;
 stepAerial(m,0,dt,TIME,defaults);
 assert.equal(m.reason,'');assert.equal(m.aerial.phase,'flight');
});
