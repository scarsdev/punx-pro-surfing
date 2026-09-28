import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Uint32BufferAttribute} from 'three';
import {setWaveDetailIndex,crestSampleX} from './wave-detail';
import {peelPosition,waveLifecycle,sampleTravellingWave,ridingDefaults} from './wave';
test('both directions of repeated detail switching invalidate index-version caches',()=>{
 const geometry=new BufferGeometry(),dense=new Uint32BufferAttribute([0,1,2,1,3,2],1),coarse=new Uint32BufferAttribute([0,2,4],1);
 geometry.setIndex(dense);let previous=0;
 for(const next of [coarse,dense,coarse,dense,dense,coarse]){
  setWaveDetailIndex(geometry,next);assert.equal(geometry.index,next);assert.ok(next.version>previous);previous=next.version;
 }
 geometry.dispose();
});

test('fine lip sampling follows the breaking pocket throughout a long lab ride',()=>{
 const s=ridingDefaults;
 for(const time of [12,19,34.7,55]){
  const pocket=peelPosition(waveLifecycle(time,s).peelTime,s);
  const x=(i:number)=>crestSampleX(i,400,pocket);
  for(let i=0;i<400;i+=2)assert.ok(x(i+2)>x(i),'grid remains ordered for contact queries');
  for(let target=pocket-5;target<=pocket+5;target+=.25){
   let i=0;while(i<398&&x(i+2)<target)i+=2;
   const a=x(i),b=x(i+2),mix=(target-a)/(b-a);
   assert.ok(b-a<1.15,'V5 lip stays in the fine grid even late in a ride');
   for(const u of [2.5/7,3/7,3.5/7,4/7]){
    const p=sampleTravellingWave(a,u,time,s),q=sampleTravellingWave(b,u,time,s),truth=sampleTravellingWave(target,u,time,s);
    const error=Math.hypot(p[1]+(q[1]-p[1])*mix-truth[1],p[2]+(q[2]-p[2])*mix-truth[2]);
    assert.ok(error<.06,`lip interpolation error ${error} at ${time}s`);
   }
  }
 }
});
