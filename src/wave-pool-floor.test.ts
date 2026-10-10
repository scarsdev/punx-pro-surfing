import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WAVE_POOL_BREAK_Z,WAVE_POOL_DEEP,WAVE_POOL_HALF_WIDTH,WAVE_POOL_SHELF,wavePoolDepth} from './wave-pool-floor';
import {defaults,peelPosition,sampleTravellingWave,waveLifecycle} from './wave';

test('the pool floor is deep under the shoulder, shoals through the break line, a shelf under the whitewater',()=>{
 const hand=-1,pocket=-hand*-WAVE_POOL_BREAK_Z; // z of the break line for this hand (-11)
 assert.ok(Math.abs(wavePoolDepth(pocket+30,hand)-WAVE_POOL_DEEP)<.05,'deep under the shoulder');
 const atPocket=wavePoolDepth(pocket,hand);assert.ok(atPocket>1.6&&atPocket<2.4,`about 2 m at the pocket, ${atPocket}`);
 assert.ok(Math.abs(wavePoolDepth(pocket-20,hand)-WAVE_POOL_SHELF)<.1,'the whitewater shelf');
 for(let z=-(WAVE_POOL_HALF_WIDTH-13);z<pocket+20;z+=1)assert.ok(wavePoolDepth(z+1,hand)>=wavePoolDepth(z,hand)-1e-9,`shoals toward the whitewater at ${z}`);
 assert.ok(Math.abs(wavePoolDepth(WAVE_POOL_HALF_WIDTH,hand)-1.2)<1e-9&&Math.abs(wavePoolDepth(-WAVE_POOL_HALF_WIDTH,hand)-1.2)<1e-9,'rises to the walls');
 for(const z of [-40,-11,0,25])assert.equal(wavePoolDepth(z,1),wavePoolDepth(-z,-1),'mirrors with the handedness');
});

test('the break line is where the pool wave pocket runs, at every height and either hand',()=>{
 // Mirrors wave-pool-stage.ts update(): the pool lies along the pocket's track.
 for(const height of [1.5,3,4.2,6])for(const hand of [-1,1]){
  const settings={...defaults,height};
  const entryTime=Math.min(45,40/(settings.waveSpeed/3.6)+29/settings.speed),midpoint=entryTime+90;
  const centre=sampleTravellingWave(peelPosition(waveLifecycle(midpoint,settings).peelTime,settings)+12,.2,midpoint,settings);
  const root=new THREE.Object3D();root.position.set(hand*centre[0],0,centre[2]);root.rotation.y=-Math.atan2(settings.waveSpeed/3.6,hand*settings.speed);root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert();
  for(const t of [midpoint-60,midpoint,midpoint+60]){
   const p=sampleTravellingWave(peelPosition(waveLifecycle(t,settings).peelTime,settings),.2,t,settings);
   const local=new THREE.Vector3(hand*p[0],p[1],p[2]).applyMatrix4(inverse);
   assert.ok(Math.abs(local.z-hand*WAVE_POOL_BREAK_Z)<1.5,`H${height} hand ${hand} t${(t-midpoint).toFixed(0)}: pocket at z ${local.z.toFixed(2)}`);
  }
 }
});
