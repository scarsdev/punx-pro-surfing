import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {underwaterUniforms,updateUnderwater,waterAbove} from './underwater';

const sheet=(y:number)=>{const m=new T.Mesh(new T.PlaneGeometry(100,100,4,4).rotateX(-Math.PI/2),new T.MeshBasicMaterial({side:T.DoubleSide}));m.position.y=y;m.updateMatrixWorld();return m;};

test('under the water: an odd number of surfaces above (a lip and the back of the wave make two: the barrel is air)',()=>{
 const sea=sheet(0);
 assert.deepEqual(waterAbove(new T.Vector3(1,-3,1),[sea]),{under:true,level:0});
 assert.equal(waterAbove(new T.Vector3(1,2,1),[sea]).under,false,'above it');
 // Inside a tube: the lip overhead and the back of the wave above it, one sheet (as the wave's mesh is).
 const tube=new T.Mesh(mergeGeometries([new T.PlaneGeometry(100,100,4,4).rotateX(-Math.PI/2).translate(0,4,0),new T.PlaneGeometry(100,100,4,4).rotateX(-Math.PI/2).translate(0,6,0)]),new T.MeshBasicMaterial({side:T.DoubleSide}));
 assert.equal(waterAbove(new T.Vector3(1,2,1),[tube]).under,false);
 assert.equal(waterAbove(new T.Vector3(1,2,1),[sheet(4)]).under,true,'a single surface overhead is the sea');
 // The wave's sheet over the sea's plane: the sheet decides (one crossing of it: under; the plane below it too).
 assert.equal(waterAbove(new T.Vector3(1,-.5,1),[sheet(1),sheet(0)]).under,true);
 assert.equal(waterAbove(new T.Vector3(1,2,1),[sheet(4),sheet(0)]).under,true,'between them: under the sheet, the plane below not crossed');
 // A ray through an edge two triangles share counts once.
 assert.equal(waterAbove(new T.Vector3(0,-1,0),[sea]).under,true);
});

test('the sun comes down steeper under the surface, and nothing changes above it',()=>{
 const camera=new T.PerspectiveCamera(50,1,.1,2000);camera.position.set(0,-3,0);camera.updateMatrixWorld();
 const sun=new T.Vector3(1,.3,0).normalize();
 assert.equal(updateUnderwater(camera,{under:false,level:0},0,sun,0x123456,1),false);assert.equal(underwaterUniforms.uwOn.value,0);
 assert.equal(updateUnderwater(camera,{under:true,level:-.2},5,sun,0x123456,1),true);
 const s=underwaterUniforms.uwSun.value;
 assert.ok(s.y>sun.y,'steeper than in the air');assert.ok(Math.abs(s.length()-1)<1e-9);
 // Snell: sin in the water = sin in the air / 1.333.
 assert.ok(Math.abs(Math.hypot(s.x,s.z)-Math.hypot(sun.x,sun.z)/1.333)<1e-6);
 assert.equal(underwaterUniforms.uwLevel.value,-.2);
});
