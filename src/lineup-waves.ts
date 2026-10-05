import * as THREE from 'three';
import {createWater,type createLightingUniforms} from './water';
import type {ClearwaterUniforms} from './clearwater-detail';
import {barrelOpticsBounds} from './barrel-optics';
import {localWaveSettings,travellingWaveColumn,sampleTravellingWaveAt,travellingFoamColumn,travellingFoamAt,peelPosition,waveLifecycle,oceanSwell,smooth,type WaveSettings} from './wave';
import {crestSampleX} from './wave-detail';
import {updateWaveSurfaceDistance,waveSurfaceSeamAlong} from './wave-surface-distance';
import {computeVertexNormalsFast} from './fast-normals';
import {breakPosition,type BreakId} from './break-profile';
import type {SwellTrainFrame} from './ocean-swell-train';

/**
 * A long point break's set, breaking (Snapper's lines stacked down the point). Besides the ridden wave, the
 * waves of the set ahead of it (already peeling down the line, inside) and behind it (out the back, then
 * standing up at the point and peeling behind the rider). Each is the ridden wave itself one or more set
 * spacings earlier or later: it follows the ride's own path along the coast, and out the back it is one of
 * the open sea's swell lines (ocean-swell-train.ts), which make way for it as it stands up (`quiet`).
 * Visual only: a lighter mesh than the ridden wave's (2.7k vertices, not 112k; at 60 m and more away), each
 * reshaped every other frame or less often far off; nothing surfable.
 */
/** Which waves of the set are drawn breaking, in set spacings from the ridden one: + ahead, - behind. */
export const LINEUP_WAVES:Partial<Record<BreakId,readonly number[]>>={snapper:[1,2,3,4,-1,-2,-3,-4]};
// (Only the wave itself, from its trough's run-in to the foot of its back: the flat sea either side, which the
// ridden wave's mesh carries 26 m and 30 m out, is the sea's. Close-set lines, 63 m apart at Snapper, would
// overlap there.)
const NX=80,NU=32,MAX=8,U0=.08,U1=.83;

export interface LineupWaveOptions {
 /** The ridden wave's time (the sea's ripples run on it). */
 time:number;camera:THREE.Camera;
 /** The group the waves are drawn in (mirrored for left-handers). */
 world:THREE.Object3D;seaLevel:number;
 /** As the ridden wave's water: surface style, lip clarity, wind, transmission, thickness. */
 style:number;clarity:number;wind:THREE.Vector2;transmission:number;thickness:number;
 show:boolean;
}

export function createLineupWaves(lighting:ReturnType<typeof createLightingUniforms>,experiment?:ClearwaterUniforms){
 const root=new THREE.Group();root.name='Lineup · the rest of the set, breaking';root.visible=false;
 const index:number[]=[];
 for(let i=0;i<NX;i++)for(let j=0;j<NU;j++){const a=i*(NU+1)+j,b=a+NU+1;index.push(a,b,a+1,b,b+1,a+1);}
 const indexAttribute=new THREE.Uint16BufferAttribute(index,1);
 const waves=Array.from({length:MAX},(_,k)=>{
  const g=new THREE.BufferGeometry(),n=(NX+1)*(NU+1),p=new Float32Array(n*3),foam=new Float32Array(n),flow=new Float32Array(n*3),distance=new Float32Array(n);
  for(let i=0;i<=NX;i++)for(let j=0;j<=NU;j++)flow[(i*(NU+1)+j)*3+1]=U0+(U1-U0)*j/NU;
  g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('foamWeight',new THREE.BufferAttribute(foam,1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('surfaceFlow',new THREE.BufferAttribute(flow,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('surfaceDistance',new THREE.BufferAttribute(distance,1).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(indexAttribute);
  const water=createWater(lighting,experiment);
  const mesh=new THREE.Mesh(g,water.material);mesh.name=`Lineup wave ${k+1}`;mesh.frustumCulled=false;mesh.visible=false;root.add(mesh);
  return {g,p,foam,flow,distance,water,mesh};
 });
 const frustum=new THREE.Frustum(),viewProjection=new THREE.Matrix4(),box=new THREE.Box3(),eye=new THREE.Vector3();
 /** The open sea's swell lines where a wave of the set stands up (centre z, half-width, weight): the line
  * makes way as the wave rises out of it. From the last update (the sea is shaped before the waves). */
 const quiet:number[]=[];let frameNo=0;
 return {root,waters:waves.map(w=>w.water),quiet,
  update(s:WaveSettings,frame:SwellTrainFrame|undefined,o:LineupWaveOptions){
   const list=o.show&&frame&&s.profile&&!s.secret?LINEUP_WAVES[s.profile.id]:undefined;
   quiet.length=0;root.visible=!!list;
   if(!list||!frame||!s.profile){for(const w of waves)w.mesh.visible=false;return;}
   const c=s.waveSpeed/3.6,end=breakPosition(s.profile,1);frameNo++;
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(o.camera.projectionMatrix,o.camera.matrixWorldInverse));
   o.world.worldToLocal(o.camera.getWorldPosition(eye));
   waves.forEach((w,k)=>{
    const n=list[k];if(n===undefined){w.mesh.visible=false;return;}
    // This wave's own clock: the set's lines are a spacing apart and travel at the wave's speed.
    const travel=frame.crestZ+n*frame.spacing,t=(travel+48)/c,state=waveLifecycle(t,s);
    if(n<0&&state.build>0)quiet.push(travel,Math.min(40,frame.spacing*.32),smooth(0,.35,state.build)); // (clear of the next line)
    const pocket=peelPosition(state.peelTime,s);
    // Out the back it is still a swell line (the open sea's); past the end of the point it has run out.
    const fade=smooth(.02,.25,state.build)*(1-smooth(end+40,end+160,pocket));
    if(fade<=0){w.mesh.visible=false;return;}
    const xStart=crestSampleX(0,NX,pocket),xEnd=crestSampleX(NX,NX,pocket);
    box.min.set(xStart,-4,travel-70);box.max.set(xEnd,s.height*2.5+4,travel+60);box.applyMatrix4(o.world.matrixWorld);
    if(!frustum.intersectsBox(box)){w.mesh.visible=false;return;}
    // (Reshaped every other frame, every third or fourth far off (0.2-0.4 m of travel between, a fraction of a
    // pixel at that range); one coming into view is shaped at once.)
    const far=Math.hypot(Math.max(0,xStart-eye.x,eye.x-xEnd),eye.z-travel,eye.y),every=far<220?2:far<480?3:4;
    if(w.mesh.visible&&(frameNo+k)%every)return;
    w.mesh.visible=true;
    for(let i=0;i<=NX;i++){
     const x=crestSampleX(i,NX,pocket),column=travellingWaveColumn(x,t,s,state),foamColumn=travellingFoamColumn(x,t,s,state);
     const along=waveSurfaceSeamAlong(x,xStart,xEnd);
     for(let j=0;j<=NU;j++){
      const r=j/NU,u=U0+(U1-U0)*r,v=i*(NU+1)+j,q=sampleTravellingWaveAt(column,u);
      // (Its edges meet the open sea as the ridden wave's do.)
      const seam=smooth(0,.12,Math.min(r,1-r))*along,seaY=oceanSwell(x,q[2],o.time)*.5+o.seaLevel;
      w.p[v*3]=q[0];w.p[v*3+1]=seaY+(q[1]*fade-seaY)*seam;w.p[v*3+2]=q[2];
      w.foam[v]=travellingFoamAt(foamColumn,u)*fade;w.flow[v*3]=x;w.flow[v*3+2]=seam;
     }
    }
    updateWaveSurfaceDistance(w.p,w.distance,NX,NU);
    for(const name of ['position','foamWeight','surfaceFlow','surfaceDistance'])w.g.attributes[name].needsUpdate=true;
    computeVertexNormalsFast(w.g);
    const water=w.water,m=water.material as THREE.MeshPhysicalMaterial;
    water.clock.value=t;water.lipState.value.set(pocket,smooth(.96,1,state.breaking));
    water.barrelBounds.value.set(...barrelOpticsBounds(localWaveSettings(s,pocket)));
    water.surfaceStyle.value=o.style;water.waveClarity.value=o.clarity;water.surfaceWind.value.copy(o.wind);
    if(m.transmission!==o.transmission){if((m.transmission>0)!==(o.transmission>0))m.needsUpdate=true;m.transmission=o.transmission;}
    m.thickness=o.thickness;
   });
  },
  dispose(){for(const w of waves){w.g.dispose();w.water.material.dispose();}root.removeFromParent();}
 };
}
