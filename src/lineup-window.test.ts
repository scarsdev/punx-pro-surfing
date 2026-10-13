import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LINEUP_WINDOW,aimLineupWindow,createLineupWindow} from './lineup-window';
import {createLineupWhitewater} from './lineup-whitewater';

const cameraAt=(fov:number)=>{const c=new THREE.PerspectiveCamera(fov,16/9,.1,2000);c.position.set(0,2,0);c.lookAt(0,2,-100);c.updateMatrixWorld();return c;};

test('the beach cameras\' window opens on the rider and only in front of him; closed without one',()=>{
 const w=createLineupWindow(),camera=cameraAt(10),rider=new THREE.Vector3(3,2-LINEUP_WINDOW.lift,-80);
 aimLineupWindow(w,camera,rider);
 const v=w.ghostWindow.value,on=rider.clone().setY(2).project(camera);
 assert.ok(Math.abs(v.x-on.x)<1e-6&&Math.abs(v.y-on.y)<1e-6,'centred on him (on his body, above the board)');
 assert.ok(Math.abs(v.w-80)<1e-6,'only what is nearer the camera than him (his depth, m)');
 assert.equal(w.ghostAspect.value,16/9);assert.ok(w.ghostProjection.value.equals(camera.projectionMatrix));
 aimLineupWindow(w,camera,null);assert.equal(w.ghostWindow.value.z,0,'no rider: closed');
 aimLineupWindow(w,camera,new THREE.Vector3(0,2,30));assert.equal(w.ghostWindow.value.z,0,'behind the camera: closed');
});

test('the window is sized to the rider at his distance, never a pinhole nor the whole frame',()=>{
 const w=createLineupWindow(),r=(fov:number,far:number)=>{aimLineupWindow(w,cameraAt(fov),new THREE.Vector3(0,1,-far));return w.ghostWindow.value.z/2;};
 const zoomed=r(6,120),wide=r(45,120),close=r(6,8);
 assert.ok(zoomed>wide,'the long lens frames him bigger, so a bigger window');
 for(const share of [zoomed,wide,close])assert.ok(share>=LINEUP_WINDOW.min-1e-9&&share<=LINEUP_WINDOW.max+1e-9,`share of the frame ${share.toFixed(3)}`);
});

test('the set\'s whitewater shares the window',()=>{
 const w=createLineupWindow(),ww=createLineupWhitewater(2,4,{value:new THREE.Color()},w);
 const u=(ww.mesh.material as THREE.ShaderMaterial).uniforms;
 assert.equal(u.ghostWindow,w.ghostWindow);assert.match((ww.mesh.material as THREE.ShaderMaterial).fragmentShader,/ghostWindowAlpha\(ghostAt\.xy,ghostAt\.z\)/);
});
