// Micro-benchmark + equivalence check of the per-frame CPU wave rebuild (main.ts updateWave()).
// Usage: node --import tsx bench/wave-frame.bench.ts <stride 1|2> <scenario> <mode legacy|column> [dump.bin]
// For browser-like timings bundle first: esbuild bench/wave-frame.bench.ts --bundle --platform=node --format=esm --outfile=/tmp/bench.mjs
import * as THREE from 'three';
import {defaults,ridingDefaults,sampleTravellingWave,travellingFoam,travellingWaveColumn,sampleTravellingWaveAt,travellingFoamColumn,travellingFoamAt,oceanSwell,waveLifecycle,peelPosition,type WaveSettings} from '../src/wave';
import {createBreakProfile} from '../src/break-profile';
import {normalizeSessionConditions} from '../src/surf-session-conditions';
import {crestSampleX} from '../src/wave-detail';
import {computeVertexNormalsFast} from '../src/fast-normals';
import {updateWaveSurfaceDistance,waveSurfaceSeamBlend} from '../src/wave-surface-distance';
const nx=400,nu=280,stride=Number(process.argv[2]??2),scenario=process.argv[3]??'jbay',mode=process.argv[4]??'column',out=process.argv[5];
const scenarios:Record<string,WaveSettings>={
 jbay:{...ridingDefaults,profile:createBreakProfile('jbay')},
 'skeleton-bay':{...ridingDefaults,profile:createBreakProfile('skeleton-bay')},
 teahupoo:{...ridingDefaults,profile:createBreakProfile('teahupoo')},
 basic:defaults,
 secret:{...ridingDefaults,profile:createBreakProfile('cloudbreak'),secret:{origin:120,epoch:50,offset:-40,seed:7,sectionScale:1.4}},
 conditions:{...ridingDefaults,profile:createBreakProfile('snapper'),conditions:normalizeSessionConditions({seed:9,waveIndex:3,swellSize:1.4,wind:'onshore' as never,windStrength:.7,variability:.8,currentStrength:.5})},
};
const settings=scenarios[scenario];
const positions=new Float32Array((nx+1)*(nu+1)*3),foam=new Float32Array((nx+1)*(nu+1)),flow=new Float32Array((nx+1)*(nu+1)*3),dist=new Float32Array((nx+1)*(nu+1));
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3));
const idx:number[]=[];
if(stride===1){for(let i=0;i<nx;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+nu+1;idx.push(a,b,a+1,b,b+1,a+1);}}
else for(let i=0;i<nx;i+=2)for(let j=0;j<nu;j+=2){const a=i*(nu+1)+j,b=a+2*(nu+1);idx.push(a,b,a+2,b,b+2,a+2);}
g.setIndex(idx);
const t0=60;let shape=0,normals=0,frames=0;
for(let f=0;f<40;f++){
 const time=t0+f/30;
 const b=performance.now();
 const state=waveLifecycle(time,settings),pocket=peelPosition(state.peelTime,settings);
 const xStart=crestSampleX(0,nx,pocket),xEnd=crestSampleX(nx,nx,pocket);
 for(let i=0;i<=nx;i+=stride){const x=crestSampleX(i,nx,pocket);
  const wc=mode==='column'?travellingWaveColumn(x,time,settings,state):undefined,fc=mode==='column'?travellingFoamColumn(x,time,settings,state):undefined;
  for(let j=0;j<=nu;j+=stride){
  const u=j/nu,k=(i*(nu+1)+j)*3,p=wc?sampleTravellingWaveAt(wc,u):sampleTravellingWave(x,u,time,settings);
  const seam=waveSurfaceSeamBlend(u,x,xStart,xEnd),seaY=oceanSwell(x,p[2],time)*.5;
  foam[i*(nu+1)+j]=fc?travellingFoamAt(fc,u):travellingFoam(x,u,time,settings);
  positions[k]=p[0];positions[k+1]=seaY+(p[1]-seaY)*seam;positions[k+2]=p[2];flow[k]=x;flow[k+2]=seam;}}
 updateWaveSurfaceDistance(positions,dist,nx,nu,stride);
 const c=performance.now();shape+=c-b;
 if(mode==='column')computeVertexNormalsFast(g);else g.computeVertexNormals();
 normals+=performance.now()-c;frames++;
}
const r=(v:number)=>(v/frames).toFixed(2);
console.log(`${scenario} stride=${stride} ${mode}: wave shape ${r(shape)} ms | wave normals ${r(normals)} ms per frame`);
if(out){const fs=await import('node:fs');fs.writeFileSync(out,Buffer.concat([Buffer.from(positions.buffer),Buffer.from(foam.buffer),Buffer.from((g.attributes.normal.array as Float32Array).buffer),Buffer.from(dist.buffer)]));}
