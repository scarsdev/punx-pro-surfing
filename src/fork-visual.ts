import * as THREE from 'three';
import {createWater,type createLightingUniforms} from './water';
import {WATER_RENDER_ORDER} from './screen-refraction';
import type {ClearwaterUniforms} from './clearwater-detail';
import type {NagiOceanUniforms} from './nagi-ocean';
import type {NagiPrograms} from './nagi-ocean-shader';
import {barrelOpticsBounds} from './barrel-optics';
import {localWaveSettings,travellingWaveColumn,sampleTravellingWaveAt,travellingFoamColumn,travellingFoamAt,peelPosition,waveLifecycle,smooth} from './wave';
import {updateWaveSurfaceDistance} from './wave-surface-distance';
import {computeVertexNormalsFast} from './fast-normals';
import type {WaveForkState} from './wave-fork';

/** The inside branch of a forking wave (wave-fork.ts), drawn beside the main
 * wave with the same water: from the split it rises out of the main wave as
 * its crest bends away toward the beach, so the two read as one wave
 * splitting into two. It shows for the whole wave: the swell's crest line
 * splits ahead of the break, so the rider sees the fork coming. Gameplay rides
 * the same surface (sampleTravellingWave with the branch's settings). */
export const FORK_VISUAL={
 /** Metres past the split over which the branch rises out of the main wave, and its length drawn. */
 rise:30,length:320,
};
export function createForkVisual(lighting:ReturnType<typeof createLightingUniforms>,experiment?:ClearwaterUniforms,nagi?:{uniforms:NagiOceanUniforms;programs:NagiPrograms}){
 const root=new THREE.Group();root.name='Pipeline · the fork’s inside branch';root.visible=false;
 const nx=240,nu=120,g=new THREE.BufferGeometry(),p=new Float32Array((nx+1)*(nu+1)*3);
 g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
 const indices:number[]=[];
 for(let i=0;i<nx;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+nu+1;indices.push(a,b,a+1,b,b+1,a+1);}
 g.setIndex(indices);
 const water=createWater(lighting,experiment,undefined,nagi);
 const foamWeights=new Float32Array((nx+1)*(nu+1)),flow=new Float32Array(p.length),surfaceDistance=new Float32Array(foamWeights.length);
 g.setAttribute('surfaceDistance',new THREE.BufferAttribute(surfaceDistance,1));
 g.setAttribute('foamWeight',new THREE.BufferAttribute(foamWeights,1));g.setAttribute('surfaceFlow',new THREE.BufferAttribute(flow,3));
 const mesh=new THREE.Mesh(g,water.material);mesh.frustumCulled=false;mesh.renderOrder=WATER_RENDER_ORDER;root.add(mesh);
 return {root,water,
  update(t:number,fork:WaveForkState){
   const s=fork.branch,f=fork.fork;
   const pocket=s?peelPosition(waveLifecycle(t,s).peelTime,s):0;
   root.visible=!!s&&!!f;if(!s||!f)return;
   water.clock.value=t;water.lipState.value.set(pocket,1);
   water.barrelBounds.value.set(...barrelOpticsBounds(localWaveSettings(s,Math.max(pocket,f.origin))));
   const frameState=waveLifecycle(t,s);
   for(let i=0;i<=nx;i++){
    // Denser near the split, where the two waves part.
    const q=i/nx,x=f.origin+FORK_VISUAL.length*q*q;
    const waveColumn=travellingWaveColumn(x,t,s,frameState),foamColumn=travellingFoamColumn(x,t,s,frameState);
    // Inside the main wave at the split, rising clear of it as the crests part; fading at the far end.
    const rise=smooth(0,FORK_VISUAL.rise,x-f.origin)*(1-smooth(.92,1,q));
    for(let j=0;j<=nu;j++){
     const u=j/nu,k=(i*(nu+1)+j)*3,pos=sampleTravellingWaveAt(waveColumn,u);
     p[k]=pos[0];p[k+1]=pos[1]*rise-.025;p[k+2]=pos[2];
     foamWeights[k/3]=travellingFoamAt(foamColumn,u)*rise;flow[k]=x;flow[k+1]=u;flow[k+2]=1;
    }
   }
   updateWaveSurfaceDistance(p,surfaceDistance,nx,nu);g.attributes.surfaceDistance.needsUpdate=true;
   g.attributes.foamWeight.needsUpdate=true;g.attributes.surfaceFlow.needsUpdate=true;g.attributes.position.needsUpdate=true;computeVertexNormalsFast(g);
  },
  dispose(){g.dispose();water.material.dispose();root.removeFromParent();}
 };
}
