import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {RESURFACE_SPRAY,createResurfaceSpray} from './resurface-spray';

const instances=(s:ReturnType<typeof createResurfaceSpray>)=>s.group.children.map(m=>((m as T.Mesh).geometry as T.InstancedBufferGeometry).instanceCount);

test('nothing drawn till the lens comes up; readied under a cut without drawing any',()=>{
 const spray=createResurfaceSpray();
 assert.equal(spray.group.visible,false);assert.equal(spray.active,false);spray.update(1);assert.equal(spray.active,false);
 spray.prepare();assert.equal(spray.group.visible,true,'built now');assert.deepEqual(instances(spray),[0,0],'but empty');
 spray.stop();assert.equal(spray.group.visible,false);
});

test('falls round him for a few seconds as the lens comes up, then gone',()=>{
 // (Its own numbers, so the count below is the same every run.)
 let seed=7;const spray=createResurfaceSpray(()=>(seed=(seed*16807)%2147483647)/2147483647),S=RESURFACE_SPRAY;
 spray.start(new T.Vector3(5,.2,-3),new T.Vector3(0,.3,2));
 assert.ok(spray.active&&spray.group.visible);assert.deepEqual(instances(spray),[S.mist.count,S.drops.count]);
 const drops=(spray.group.children[1] as T.Mesh).geometry as T.InstancedBufferGeometry,move=drops.getAttribute('aMove'),place=drops.getAttribute('aPlace');
 let falling=0;
 for(let i=0;i<move.count;i++){const born=move.getX(i),h=place.getZ(i)-move.getY(i)*(0-born);if(born<0&&h>0)falling++;}
 assert.ok(falling>S.drops.count*.15,`already coming down as the lens breaks the surface (${falling})`);
 const mat=(spray.group.children[1] as T.Mesh).material as T.ShaderMaterial;
 assert.ok(Math.abs(mat.uniforms.uShore.value.length()-1)<1e-9&&mat.uniforms.uShore.value.y===0,'toward the beach, level');
 spray.update(S.seconds-S.fade*.5);assert.ok(mat.uniforms.uFade.value>.4&&mat.uniforms.uFade.value<.6,'thinning out');
 spray.update(S.fade);assert.equal(spray.active,false);assert.equal(spray.group.visible,false,'gone: not drawn');
});
