import {test} from 'node:test';
import assert from 'node:assert/strict';
import {barrelSpitEvent,createBarrelSpit} from './crest-spray';
import {defaults} from './wave';

test('spit has irregular bursts and quiet gaps, repeatable for paused playback',()=>{
 const times=Array.from({length:600},(_,i)=>i*.1);
 const active=times.filter(t=>barrelSpitEvent(t).strength>0);
 assert.ok(active.length>0&&active.length<times.length/2);
 const spit=createBarrelSpit();
 const t=active.find(t=>t>10&&barrelSpitEvent(t+.1).strength>0)!;
 assert.ok(t>10);spit.update(t,defaults,900);assert.ok(spit.mesh.visible);
 const before=Array.from(spit.mesh.geometry.attributes.position.array);
 assert.ok(before.every(Number.isFinite));
 spit.update(t,defaults,900);assert.deepEqual(Array.from(spit.mesh.geometry.attributes.position.array),before);
 spit.update(t+.1,defaults,900);assert.ok(spit.mesh.geometry.attributes.position.getX(0)>before[0]);
 spit.update(0,defaults,900);assert.equal(spit.mesh.visible,false);
 spit.mesh.geometry.dispose();spit.mesh.material.dispose();
});
