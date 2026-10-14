import test from 'node:test';
import assert from 'node:assert/strict';
import {FREE_SURF_HEIGHTS} from './free-surf-height';
import {easeSwellWave,swellSpray,swellWaveLip,swellWavePath,swellWaveShape,SWELL_WAVE} from './free-surf-swell-wave';

test('the height picker draws a bigger, more curled wave at each size: a rounded swell to a barrel',()=>{
 const shapes=FREE_SURF_HEIGHTS.map(swellWaveShape);
 for(let i=1;i<shapes.length;i++){assert.ok(shapes[i].height>shapes[i-1].height);assert.ok(shapes[i].curl>shapes[i-1].curl);}
 assert.equal(shapes[0].curl,0);assert.equal(shapes.at(-1)!.curl,1);
 for(const size of FREE_SURF_HEIGHTS)for(const breath of [-1,0,1]){
  const path=swellWavePath(swellWaveShape(size),breath),numbers=path.match(/-?\d+(\.\d+)?/g)!.map(Number);
  assert.ok(numbers.every(Number.isFinite),`size ${size}`);
  assert.ok(numbers.every(n=>n>=-1&&n<=SWELL_WAVE.width+1),`size ${size} stays in its box`);
 }
 // The barrel's lip hangs out over a hollow: its tip in front of the tube's back wall, below its ceiling.
 const barrel=swellWaveLip(swellWaveShape(6));assert.ok(barrel.tip[0]>barrel.wall[0]+20);assert.ok(barrel.tip[1]>barrel.ceil[1]+15);
});

test('the wave grows into a new size in about half a second and only big waves throw spray',()=>{
 const wave={height:.04,curl:0},target=swellWaveShape(6);
 for(let t=0;t<.6;t+=1/60)easeSwellWave(wave,target,1/60);
 assert.ok(Math.abs(wave.height-target.height)<.1&&Math.abs(wave.curl-target.curl)<.1);
 assert.deepEqual(easeSwellWave({...wave},target,NaN),wave);
 assert.ok(swellSpray(swellWaveShape(2),1).every(d=>d.opacity===0));
 assert.ok(swellSpray(swellWaveShape(6),1).some(d=>d.opacity>.2));
});
