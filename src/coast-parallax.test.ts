import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {COAST_PARALLAX,coastParallax} from './coast-parallax';
import {createBreakEnvironment} from './break-environment';
import {createReefUniforms} from './reef-optics';

test('at Duranbah the beach and hill draw closer, but by only part of the true distance',()=>{
 const p=COAST_PARALLAX.duranbah!;
 assert.ok(p.along>0&&p.along<1&&p.shoreward>0&&p.shoreward<1,'still closer, never frozen or receding faster than you ride');
 const [dx,dz]=coastParallax('duranbah',10,-20,210,80);
 assert.ok(dx>0&&dx<200&&dz>0&&dz<100);
 assert.deepEqual(coastParallax('duranbah',0,0,0,-30),[0,0],'never pulls the coast in toward the rider');
 assert.deepEqual(coastParallax('teahupoo',0,0,300,100),[0,0],'other breaks keep their true distances');
 assert.deepEqual(coastParallax(undefined,0,0,300,100),[0,0]);
});

test('the coast and its seabed shift together, and come back exactly',()=>{
 const env=createBreakEnvironment(),wave=createReefUniforms();env.bind(wave);env.configure('duranbah',390,-1);
 env.root.updateMatrixWorld(true);const before=new Vector3().setFromMatrixPosition(env.root.matrixWorld);
 env.setParallax(40,25);env.root.updateMatrixWorld(true);
 const moved=new Vector3().setFromMatrixPosition(env.root.matrixWorld);
 assert.ok(Math.abs(moved.x-before.x-40)<1e-9&&Math.abs(moved.z-before.z-25)<1e-9);
 assert.deepEqual(wave.reefParallax.value.toArray(),[40,25],'the water reads the bed where the coast now is');
 env.configure('duranbah',390,-1); // a frame's reconfigure keeps the offset
 assert.deepEqual(wave.reefParallax.value.toArray(),[40,25]);
 env.setParallax(0,0);env.root.updateMatrixWorld(true);
 assert.ok(new Vector3().setFromMatrixPosition(env.root.matrixWorld).distanceTo(before)<1e-9);
 env.dispose();
});
