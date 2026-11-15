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

test('where the crest bends round, the surface pattern stays square on the face (user: "rigid ridges in the wave face ... need to be blended out of existence")',async()=>{
 const {createBreakProfile,breakPosition}=await import('./break-profile');
 const {ridingDefaults,peelPosition,waveLifecycle,travellingWaveColumn,sampleTravellingWaveAt}=await import('./wave');
 const s={...ridingDefaults,profile:createBreakProfile('teahupoo',2)},end=breakPosition(s.profile,1);
 let t=0;while(peelPosition(waveLifecycle(t,s).peelTime,s)<end-20)t+=.02;
 const state=waveLifecycle(t,s),pocket=peelPosition(state.peelTime,s),nx=60,nu=280,x0=pocket+5,dx=.5;
 const pos=new Float32Array((nx+1)*(nu+1)*3),dist=new Float32Array((nx+1)*(nu+1)),along=new Float32Array((nx+1)*(nu+1));
 const frame={refZ:state.z,hand:1,bend:new Float32Array(nx+1),stretch:new Float32Array(nx+1),sin:new Float32Array(nx+1),arc:new Float32Array(nx+1)};
 for(let i=0;i<=nx;i++){const c=travellingWaveColumn(x0+i*dx,t,s,state);frame.bend[i]=c.bend;frame.stretch[i]=c.stretch;frame.sin[i]=c.crestSin;frame.arc[i]=c.crestArc;
  for(let j=0;j<=nu;j++)pos.set(sampleTravellingWaveAt(c,j/nu),(i*(nu+1)+j)*3);}
 assert.ok(frame.sin[30]>.4,'in the bend');
 const ang=(a:number[],b:number[])=>Math.acos(a.reduce((m,q,k)=>m+q*b[k],0)/Math.hypot(...a)/Math.hypot(...b))*180/Math.PI;
 const worst=(withFrame:boolean)=>{
  if(withFrame)updateWaveSurfaceDistance(pos,dist,nx,nu,1,0,nx,frame,along);else{updateWaveSurfaceDistance(pos,dist,nx,nu);along.fill(0);}
  let skew=0;
  for(const j of [40,50,60,70]){const v=30*(nu+1)+j,P=(a:number)=>[pos[a*3],pos[a*3+1],pos[a*3+2]],T=(a:number)=>[pos[a*3]+along[a],dist[a]];
   const d=(f:(a:number)=>number[],a:number)=>f(a).map((q,k)=>q-f(v)[k]);
   skew=Math.max(skew,Math.abs(ang(d(P,v+nu+1),d(P,v+1))-ang(d(T,v+nu+1),d(T,v+1))));}
  return skew;
 };
 // (On the world's x and from the sheet's toe, the pattern's axes slanted across the turned face, its ripples sheared.)
 assert.ok(worst(false)>12,'unframed, it skewed');
 assert.ok(worst(true)<.5*worst(false)&&worst(true)<8,`framed, its axes keep the face's angle (${worst(true).toFixed(1)}° off)`);
 // Straight, the frame changes nothing.
 const flat={refZ:3,hand:1,bend:new Float32Array(nx+1),stretch:new Float32Array(nx+1).fill(1),sin:new Float32Array(nx+1),arc:new Float32Array(nx+1)},a=new Float32Array(dist.length),b=new Float32Array(dist.length);
 updateWaveSurfaceDistance(pos,a,nx,nu);updateWaveSurfaceDistance(pos,b,nx,nu,1,0,nx,flat,along);
 assert.ok(a.every((v,k)=>Math.abs(v-b[k])<1e-4)&&along.every(v=>v===0));
});
