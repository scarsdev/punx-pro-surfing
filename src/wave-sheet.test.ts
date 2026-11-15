import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferAttribute,BufferGeometry} from 'three';
import {breakProgress,breakWaveState,createBreakProfile,setBreakLandEnd,setBreakShoreline,setBreakVariant,setBreakWaveState,setWaveMoodOverride} from './break-profile';
import {ridingDefaults,sampleTravellingWave,waveLifecycle,peelPosition,type WaveSettings} from './wave';
import {buildWaveSheetColumn,sheetNormalsRange,type WaveSheetFrame} from './wave-sheet';
import {updateWaveSurfaceDistance} from './wave-surface-distance';
import {columnExtent,createWaveColumnCulling} from './wave-column-culling';
import {computeNormalsInto,computeVertexNormalsFast} from './fast-normals';
import {crestSampleX} from './wave-detail';

const bits=(a:Float32Array)=>Array.from(new Uint32Array(a.buffer,a.byteOffset,a.length));
const sheetFor=(s:WaveSettings,time:number,nx:number):WaveSheetFrame=>{
 const pocket=peelPosition(waveLifecycle(time,s).peelTime,s);
 return {stride:1,pocket,time,hiddenFocus:0,hiddenVisibility:0,xStart:crestSampleX(0,nx,pocket),xEnd:crestSampleX(nx,nx,pocket),lipImpact:undefined,frame:waveLifecycle(time,s),seaLevel:-.23};
};

test('a copy of a break set to its wave state (the sheet worker) draws the same wave',()=>{
 const a=createBreakProfile('angourie',1),b=createBreakProfile('angourie',1);
 setBreakVariant(a,123457);setBreakLandEnd(a,breakProgress(a,380));setBreakShoreline(a,{x0:-200,step:4,z:Float32Array.from({length:400},(_,i)=>260+Math.sin(i*.1)*12)});
 setWaveMoodOverride([{kind:'race',start:.3,end:.4}]);
 try{
  setBreakWaveState(b,structuredClone(breakWaveState(a)));
  const sa={...ridingDefaults,height:4,profile:a},sb={...ridingDefaults,height:4,profile:b};
  for(const time of [8,14,22])for(let x=-120;x<=420;x+=37)for(const u of [.1,.2,3/7,.6,.9])
   assert.deepEqual(sampleTravellingWave(x,u,time,sb),sampleTravellingWave(x,u,time,sa),`x ${x} u ${u} t ${time}`);
 }finally{setWaveMoodOverride(undefined);}
});

test('the shared sheet column builder writes the travelling wave, the same bits every time',()=>{
 const nx=40,nu=28,n=(nx+1)*(nu+1),s={...ridingDefaults,height:4,profile:createBreakProfile('snapper',1)},sheet=sheetFor(s,18,nx);
 const arrays=()=>({positions:new Float32Array(n*3),foamWeights:new Float32Array(n),surfaceFlow:new Float32Array(n*3),surfaceLead:new Float32Array(n)});
 const one=arrays(),two=arrays();
 for(let i=0;i<=nx;i++){buildWaveSheetColumn(i,nx,nu,s,sheet,one,{draw:0});buildWaveSheetColumn(i,nx,nu,s,sheet,two,{draw:0});}
 for(const k of ['positions','foamWeights','surfaceFlow','surfaceLead'] as const)assert.deepEqual(bits(two[k]),bits(one[k]));
 // Away from the sheet's edges (no blend into the sea) and above the forewater, a vertex is the wave itself.
 for(const i of [15,20,25])for(const j of [8,14,20]){
  const k=(i*(nu+1)+j)*3,x=crestSampleX(i,nx,sheet.pocket);if(one.surfaceFlow[k+2]<1)continue;
  const p=sampleTravellingWave(x,j/nu,18,s);
  assert.deepEqual([one.positions[k],one.positions[k+1],one.positions[k+2]],Array.from(Float32Array.from(p)));
 }
});

test('the column extent and normals on plain arrays match the culling record and the geometry path',()=>{
 const nx=12,nu=10,n=(nx+1)*(nu+1),positions=Float32Array.from({length:n*3},(_,k)=>Math.sin(k*1.7)*5+k*.01);
 const culling=createWaveColumnCulling(nx),out=new Float32Array(6);
 culling.record(3,positions,3*(nu+1)*3,(3*(nu+1)+nu+1)*3,3);columnExtent(positions,3*(nu+1)*3,(3*(nu+1)+nu+1)*3,3,out,0);
 const shared=new Float32Array((nx+1)*6).fill(NaN),viaShared=createWaveColumnCulling(nx,undefined,shared);
 columnExtent(positions,3*(nu+1)*3,(3*(nu+1)+nu+1)*3,3,shared,18);viaShared.recorded(3);
 assert.deepEqual(Array.from(shared.subarray(18,24)),Array.from(out));assert.equal(viaShared.minZ(),out[2]);
 const index:number[]=[];for(let i=0;i<nx;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+nu+1;index.push(a,b,a+1,b,b+1,a+1);}
 const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(positions,3));g.setIndex(index);computeVertexNormalsFast(g);
 const normals=new Float32Array(n*3);computeNormalsInto(positions,index,index.length,normals);
 assert.deepEqual(bits(normals),bits(g.attributes.normal.array as Float32Array));
});

test('the sheet workers\' shares of the normals and distances add up to the whole, bit for bit',()=>{
 const nx=24,nu=16,row=nu+1,n=(nx+1)*row,s={...ridingDefaults,height:4,profile:createBreakProfile('temae',1)},sheet=sheetFor(s,20,nx);
 const arrays={positions:new Float32Array(n*3),foamWeights:new Float32Array(n),surfaceFlow:new Float32Array(n*3),surfaceLead:new Float32Array(n)};
 for(const stride of [1,2]){
  sheet.stride=stride;for(let i=0;i<=nx;i+=stride)buildWaveSheetColumn(i,nx,nu,s,sheet,arrays,{draw:0});
  const index:number[]=[];for(let i=0;i<nx;i+=stride)for(let j=0;j<nu;j+=stride){const a=i*row+j,b=a+stride*row;index.push(a,b,a+stride,b,b+stride,a+stride);}
  const whole=new Float32Array(n*3),distance=new Float32Array(n);computeNormalsInto(arrays.positions,index,index.length,whole);updateWaveSurfaceDistance(arrays.positions,distance,nx,nu,stride);
  for(const parts of [1,2,3,5]){
   const shared=new Float32Array(n*3).fill(7),split=new Float32Array(n).fill(7);
   for(let k=0;k<parts;k++){const from=Math.round(k*(nx+1)/parts),to=Math.round((k+1)*(nx+1)/parts)-1;
    sheetNormalsRange(arrays.positions,index,nu,stride,shared,from,to);updateWaveSurfaceDistance(arrays.positions,split,nx,nu,stride,from,to);}
   assert.deepEqual(bits(shared),bits(whole),`normals, stride ${stride}, ${parts} parts`);
   for(let i=0;i<=nx;i+=stride)for(let j=0;j<=nu;j+=stride)assert.equal(split[i*row+j],distance[i*row+j]);
  }
 }
});
