import test from 'node:test';
import assert from 'node:assert/strict';
import {CREST_MIST,createCrestMist,crestTop,mistLife,mistPuff} from './crest-mist';
import {createBreakProfile,breakPosition,breakPeelTime} from './break-profile';
import {ridingDefaults,peelPosition,waveLifecycle} from './wave';

// (The user, Oct 2026, of Louis Vuitton's SS27 wave: "add the inner wall scales and the crest mist too".)
const p=createBreakProfile('pipeline',1),s={...ridingDefaults,profile:p},x0=breakPosition(p,.3),t0=breakPeelTime(p,x0,s.speed);

test('V4 crest mist: puffs are deterministic, born on the crest along the wave by the curl, and drift back off it as they rise',()=>{
 let shown=0;
 for(let i=0;i<CREST_MIST.count;i+=3){
  const a=mistPuff(i,t0,s);assert.deepEqual(a,mistPuff(i,t0,s));
  assert.ok(Object.values(a).every(Number.isFinite));assert.ok(a.alpha>=0&&a.alpha<=CREST_MIST.alpha);
  if(a.alpha<.02)continue;shown++;
  // (By the curl as it was when the puff was born: it peels on meanwhile.)
  const e=mistLife(i,t0),then=peelPosition(waveLifecycle(e.birth,s).peelTime,s);
  assert.ok(a.x>then-CREST_MIST.behind-3&&a.x<then+CREST_MIST.ahead+3,`along the wave by the curl: ${(a.x-then).toFixed(1)}`);
  // Relative to the crest it was born on, as the wave carries it: back (seaward, -z) and up.
  const birth=crestTop(a.x,e.birth,s),now=crestTop(a.x,t0,s);
  assert.ok(a.y>birth[1],'above the crest it left');
  assert.ok(a.z-now[2]<.6+.2,'never ahead of the crest (it streams back off it)');
 }
 assert.ok(shown>CREST_MIST.count/3*.4,`${shown} puffs showing along the crest`);
});

test('V4 crest mist: none before the wave breaks, none on the secret set, and its buffers are released',()=>{
 for(let i=0;i<CREST_MIST.count;i+=7)assert.equal(mistPuff(i,0,s).alpha,0);
 const secret={...s,secret:{seed:3} as never};
 for(let i=0;i<CREST_MIST.count;i+=7)assert.equal(mistPuff(i,t0,secret).alpha,0);
 const mist=createCrestMist(),position=mist.mesh.geometry.attributes.position;
 mist.update(t0,s);mist.update(t0+.5,s);
 assert.equal(mist.mesh.geometry.attributes.position,position);
 assert.ok(Array.from(position.array).every(Number.isFinite));
 let releases=0;mist.mesh.geometry.addEventListener('dispose',()=>releases++);mist.material.addEventListener('dispose',()=>releases++);
 mist.dispose();assert.equal(releases,2);
});
