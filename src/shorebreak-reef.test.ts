import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {brkStageJS} from './vendor/shorebreak/stage';
import {breakerElevation,breakerLip,createShoreBreakReef} from './shorebreak-reef';
import {makeFoamNoise} from './vendor/shorebreak/foam-noise';

test('ShoreBreak crest steepens and its thrown lip falls into the trough',()=>{
 const swell=brkStageJS(-1.4),crest=brkStageJS(-.4),collapse=brkStageJS(.6);
 assert.ok(crest.ya>swell.ya);assert.ok(crest.lf<swell.lf*.25);assert.ok(collapse.ya<crest.ya*.05);
 const tip=breakerLip(-.1,brkStageJS(-.1),4,1),root=breakerLip(-.1,brkStageJS(-.1),4,0);
 assert.ok(tip[0]>root[0],'lip throws shoreward');assert.ok(tip[1]<root[1],'tip descends below its root');
 for(let t=-6;t<=1;t+=.025){const g=brkStageJS(t);for(const q of [-5,-.1,0,g.lf*.02,g.lf*.5,g.lf,4])assert.ok(Number.isFinite(breakerElevation(g,q)));}
});
test('reef placement preserves angle and local transform; looping geometry stays finite and releases only owned resources',()=>{
 const borrowed=new T.MeshBasicMaterial(),water=createShoreBreakReef({xMin:-235,xMax:88,height:2.35,seaLevel:-1,material:borrowed,place:(x,q,set,out)=>out.set(x,0,-180-set*102+x*.12+q)});
 let geometryDisposed=0,materialDisposed=0;borrowed.addEventListener('dispose',()=>materialDisposed++);
 const meshes=water.root.children as T.Mesh[];meshes.forEach(m=>m.geometry.addEventListener('dispose',()=>geometryDisposed++));
 for(const t of [0,1,7,19,24,47.99,48,1000]){water.update(t);for(const mesh of meshes){for(const attr of ['position','normal','foamAmount'])assert.ok(Array.from(mesh.geometry.getAttribute(attr).array).every(Number.isFinite));for(const v of mesh.geometry.attributes.foamAmount.array)assert.ok(v>=0&&v<=1);}}
 water.update(0);const first=Array.from(meshes[0].geometry.attributes.position.array);water.update(48);const loop=Array.from(meshes[0].geometry.attributes.position.array);assert.deepEqual(first,loop);
 const p=meshes[0].geometry.attributes.position;assert.equal(p.getX(0),-235);assert.equal(p.getX(p.count-1),88);
 water.dispose();water.dispose();assert.equal(geometryDisposed,2);assert.equal(materialDisposed,0);borrowed.dispose();
});
test('cellular foam is deterministic, tileable and explicitly non-color data',()=>{
 const a=makeFoamNoise(32),b=makeFoamNoise(32);assert.deepEqual(a.image.data,b.image.data);assert.equal(a.wrapS,T.RepeatWrapping);assert.equal(a.wrapT,T.RepeatWrapping);assert.equal(a.colorSpace,T.NoColorSpace);assert.equal(a.generateMipmaps,true);assert.ok(new Set(a.image.data).size>128);a.dispose();b.dispose();
});
