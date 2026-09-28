import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from './wave';
import {faceContact,projectToFace,FACE_MAX} from './surf-contact';
test('face projection is repeatable and cannot select barrel roof',()=>{
 for(const height of [2,4.2,6])for(const steepness of [.25,.75,1])for(const x of [-8,4,12])for(const u of [.16,.2,.25,.27]){
  const s={...defaults,height,steepness};const c=faceContact(x,u,26,s);
  const p=projectToFace(c.position,u,26,s);
  assert.ok(p.valid);assert.ok(p.u<=FACE_MAX);assert.ok(p.distance<.001);
  assert.ok(Math.abs(c.normal.length()-1)<1e-8);
  assert.ok(Math.abs(c.normal.dot(c.along))<1e-8);
  assert.deepEqual(p,projectToFace(c.position,u,26,s));
 }
});
test('distant query is invalid rather than silently treated as contact',()=>{
 const c=faceContact(4,.2,26,defaults);c.position.y+=10;
 assert.equal(projectToFace(c.position,.2,26,defaults).valid,false);
});
test('boundary parameters are clamped to front face',()=>{
 assert.equal(faceContact(4,1,26,defaults).u,FACE_MAX);
 assert.equal(faceContact(4,-1,26,defaults).u,0);
});
