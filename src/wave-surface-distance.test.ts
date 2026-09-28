import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleWave,defaults} from './wave';
import {updateWaveSurfaceDistance,waveSurfaceSeamBlend} from './wave-surface-distance';

test('ripple coordinates stay monotonic and metre-scaled through the full folded wave',()=>{
 for(const stride of [1,2])for(const x of [-2,4,9]){
  const nu=280,positions=new Float32Array((nu+1)*3),distance=new Float32Array(nu+1);
  for(let j=0;j<=nu;j+=stride)positions.set(sampleWave(x,j/nu,0,defaults),j*3);
  updateWaveSurfaceDistance(positions,distance,0,nu,stride);
  assert.equal(distance[0],positions[2]);
  for(let j=stride;j<=nu;j+=stride){
   const k=j*3,p=(j-stride)*3;
   const length=Math.hypot(positions[k+1]-positions[p+1],positions[k+2]-positions[p+2]);
   assert.ok(distance[j]<distance[j-stride],`no reversal at x=${x}, u=${j/nu}`);
   assert.ok(Math.abs(distance[j-stride]-distance[j]-length)<.00001,'one texture metre per surface metre');
  }
 }
});

test('moving the wave shoreward preserves ripple scale and anchors the toe to the ocean',()=>{
 const nu=280,positions=new Float32Array((nu+1)*3),distance=new Float32Array(nu+1),shifted=new Float32Array(nu+1);
 for(let j=0;j<=nu;j++)positions.set(sampleWave(3,j/nu,0,defaults),j*3);
 updateWaveSurfaceDistance(positions,distance,0,nu);
 for(let j=0;j<=nu;j++)positions[j*3+2]+=300;
 updateWaveSurfaceDistance(positions,shifted,0,nu);
 for(let j=0;j<=nu;j++)assert.ok(Math.abs(shifted[j]-distance[j]-300)<.0002);
});

test('rendered wave seam feathers to the ocean around every mesh edge',()=>{
 const xStart=-604,xEnd=596;
 for(const [u,x] of [[0,0],[1,0],[.5,xStart],[.5,xEnd]] as const)
  assert.equal(waveSurfaceSeamBlend(u,x,xStart,xEnd),0);
 assert.ok(waveSurfaceSeamBlend(.05,0,xStart,xEnd)<waveSurfaceSeamBlend(.2,0,xStart,xEnd));
 assert.ok(waveSurfaceSeamBlend(.5,xStart+30,xStart,xEnd)<waveSurfaceSeamBlend(.5,0,xStart,xEnd));
 assert.equal(waveSurfaceSeamBlend(.5,0,xStart,xEnd),1);
 for(const u of [0,.03,.1,.25,.5,.9,.97,1])for(const x of [xStart,xStart+30,0,xEnd-30,xEnd])
  assert.ok(waveSurfaceSeamBlend(u,x,xStart,xEnd)>=0&&waveSurfaceSeamBlend(u,x,xStart,xEnd)<=1);
});
