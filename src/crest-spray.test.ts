import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crestEmission,createCrestSpray,lipSprayAnchor} from './crest-spray';
import {defaults,peelPosition,waveLifecycle,sampleTravellingWave} from './wave';

test('spray originates on the falling outside tip, not the crest roof',()=>{
 for(const height of [2,4.2,6])for(const time of [8.2,9,15]){
  const s={...defaults,height},x=peelPosition(waveLifecycle(time,s).peelTime,s)-2;
  const anchor=lipSprayAnchor(x,time,s),tip=sampleTravellingWave(x,4/7,time,s),roof=sampleTravellingWave(x,5/7,time,s);
  assert.equal(anchor[1],tip[1]);assert.ok(Math.abs(anchor[2]-tip[2]-.08)<1e-8);
  assert.ok(anchor[1]<roof[1]-.3,'emitter follows the lowered leading lip');
 }
});

test('feathering starts before impact but excludes offshore swell and collapsed bore',()=>{
 const s=defaults,t=8.2,p=peelPosition(waveLifecycle(t,s).peelTime,s);
 assert.equal(crestEmission(p,0,s),0);
 assert.ok(crestEmission(p-2,t,s)>.1);
 assert.equal(crestEmission(p+30,t,s),0);
 assert.ok(crestEmission(p-60,t,s)>.1);
 assert.equal(crestEmission(p-60,12,s),0);
});
test('upper lip remains clear while final descent feathers at different wave heights',()=>{
 for(const height of [2,4.2,6]){
  const s={...defaults,height},t=12,p=peelPosition(waveLifecycle(t,s).peelTime,s);
  assert.equal(crestEmission(p+4,t,s),0);
  assert.ok(crestEmission(p-3,t,s)>.5);
 }
});
test('crest spray is pooled, finite, deterministic and freezes with the timeline',()=>{
 const spray=createCrestSpray();spray.update(8.2,defaults,900);
 const pos=spray.mesh.geometry.attributes.position;
 const before=Array.from(pos.array);
 assert.ok(before.every(Number.isFinite));
 assert.ok(Array.from(spray.mesh.geometry.attributes.sprayAlpha.array).some(a=>a>0));
 spray.update(8.2,defaults,900);assert.deepEqual(Array.from(pos.array),before);
 spray.update(8.4,defaults,900);assert.notDeepEqual(Array.from(pos.array),before);
 spray.update(0,defaults,900);assert.ok(Array.from(spray.mesh.geometry.attributes.sprayAlpha.array).every(a=>a===0));
 spray.mesh.geometry.dispose();spray.mesh.material.dispose();
});
