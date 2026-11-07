import * as THREE from 'three';
import {createWater,setWaterSeeThrough,type createLightingUniforms,type OpenWaterModels,type SeeThroughMode} from './water';
import {WATER_RENDER_ORDER} from './screen-refraction';
import type {ClearwaterUniforms} from './clearwater-detail';
import {barrelOpticsBounds} from './barrel-optics';
import {barrelDimensions,localWaveSettings,oceanSwell,peelPosition,sampleTravellingWave,sampleTravellingWaveAt,smooth,travellingFoamAt,travellingFoamColumn,travellingWaveColumn,waveLifecycle,type WaveSettings} from './wave';
import {updateWaveSurfaceDistance} from './wave-surface-distance';
import {computeVertexNormalsFast} from './fast-normals';
import {createWhitewater} from './whitewater';
import {POOL_WEDGE,poolSideWaveSettings,poolWaveClock,poolWedgeCrossing} from './wave-pool-wedge';

/**
 * The wave pool's wedge drawn (wave-pool-wedge.ts): the side wave sent in at 45° to the ridden one, coming in from down
 * the line ahead of it, its face turned toward the surfer, a soft swell rising toward where it runs up onto the ridden
 * wave's face, crumbling white along its crest there.
 *
 * It is the lab wave itself, smaller and soft and peeling out along it from the crossing, drawn in its own frame (x
 * along its crest, z the way it travels) turned 45° into the ridden wave's: the same water (water.ts) and the same
 * whitewater (whitewater.ts) as the ridden wave. Only the part still ahead of the ridden wave is drawn, from where they
 * cross out to its far end, which sinks into the flat. Visual only, like the rest of the set (lineup-waves.ts): the ramp
 * it makes on the ridden wave's face is wave-pool-wedge.ts poolWedgeRamp.
 */
const NX=64,NU=32,U0=.08,U1=.83;
const crestTop=(x:number,t:number,s:WaveSettings)=>{let best=sampleTravellingWave(x,.2,t,s);for(let u=.22;u<=.7;u+=.02){const p=sampleTravellingWave(x,u,t,s);if(p[1]>best[1])best=p;}return best;};
type Frame={side:WaveSettings;tc:number;k:number;kc:number;tx:number;tz:number;zs:number;zm:number};
const frames=new Map<string,Frame>();
/** A wedge's side wave in the ridden wave's frame, fixed for the wave: x = tx + kc x' - k z', z = tz + k x' + kc z' (k, kc
 * the sine and cosine of its angle): its crest, x', runs out down the line and shoreward from where they cross; it
 * travels, z', up the line and shoreward. At the clap the crossing is at the curl, on the ridden wave's crest, and on its
 * own behind its break, which started there `crumble` s before and has drawn ahead of it since at its pace less the
 * crossing's. */
function sideFrame(s:WaveSettings,clap:{x:number;peelTime:number}):Frame{
 const key=`${s.speed}|${s.waveSpeed}|${s.height}|${s.hollow}|${s.throw}|${s.steepness}|${clap.x}`,hit=frames.get(key);if(hit)return hit;
 const P=POOL_WEDGE,c=s.waveSpeed/3.6,side=poolSideWaveSettings(s),tc=poolWaveClock(s,clap.peelTime),k=Math.sin(P.angle),kc=Math.cos(P.angle);
 const slide=c*(1-kc)/k,curl=peelPosition(waveLifecycle(tc,side).peelTime,side),meet=curl-Math.max(0,P.peel-slide)*P.crumble;
 const zs=crestTop(meet+4,tc,side)[2],zm=crestTop(clap.x,tc,s)[2];
 const f={side,tc,k,kc,tx:clap.x-kc*meet+k*zs,tz:zm-k*meet-kc*zs,zs,zm};
 if(frames.size>32)frames.clear();frames.set(key,f);return f;
}
/** The side wave in at the ridden wave's clock `time`: its frame, how far up and gone it is, where it crosses the
 * ridden wave now along its own crest (`along`, its x') and along the ridden wave's (`x`). */
export function poolSideWaveAt(s:WaveSettings,time:number){
 const c=s.waveSpeed/3.6,w=poolWedgeCrossing(s,time-40/c-29/s.speed);if(!w)return undefined;
 const f=sideFrame(s,w.clap),dt=time-f.tc;
 // Both crests run in at c: where they cross now, along its crest.
 return {...f,fade:w.fade,x:w.x,along:(f.zm+c*dt-f.tz-f.kc*(f.zs+c*dt))/f.k};
}
type Options={time:number;seaLevel:number;style:number;clarity:number;wind:THREE.Vector2;transmission:number;seeThrough:SeeThroughMode;thickness:number;
 pixelScale:number;mistStyle:number;enhanced:boolean;show:boolean};
export function createPoolSideWave(lighting:ReturnType<typeof createLightingUniforms>,experiment?:ClearwaterUniforms,foamTint={value:new THREE.Color(0xffffff)},nagi?:OpenWaterModels){
 const P=POOL_WEDGE;
 const root=new THREE.Group();root.name='Wave pool side wave (the wedge)';root.matrixAutoUpdate=false;root.visible=false;
 const g=new THREE.BufferGeometry(),n=(NX+1)*(NU+1),p=new Float32Array(n*3),foam=new Float32Array(n),flow=new Float32Array(n*3),distance=new Float32Array(n),alongAttr=new Float32Array(n);
 for(let i=0;i<=NX;i++)for(let j=0;j<=NU;j++)flow[(i*(NU+1)+j)*3+1]=U0+(U1-U0)*j/NU;
 g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
 g.setAttribute('foamWeight',new THREE.BufferAttribute(foam,1).setUsage(THREE.DynamicDrawUsage));
 g.setAttribute('surfaceFlow',new THREE.BufferAttribute(flow,3).setUsage(THREE.DynamicDrawUsage));
 g.setAttribute('surfaceDistance',new THREE.BufferAttribute(distance,1).setUsage(THREE.DynamicDrawUsage));
 g.setAttribute('surfaceAlong',new THREE.BufferAttribute(alongAttr,1).setUsage(THREE.DynamicDrawUsage));
 const index:number[]=[];
 for(let i=0;i<NX;i++)for(let j=0;j<NU;j++){const a=i*(NU+1)+j,b=a+NU+1;index.push(a,b,a+1,b,b+1,a+1);}
 g.setIndex(index);
 const water=createWater(lighting,experiment,undefined,nagi);
 const mesh=new THREE.Mesh(g,water.material);mesh.name='Wave pool side wave';mesh.frustumCulled=false;mesh.renderOrder=WATER_RENDER_ORDER;root.add(mesh);
 // Its broken water behind its curl, the same billows as the ridden wave's.
 const whitewater=createWhitewater({count:7000,exterior:false});whitewater.material.uniforms.foamTint=foamTint;root.add(whitewater.mesh);
 return {root,water,whitewater,mesh,
  /** Each frame, after the ridden wave (`s`) is set for its clock `o.time`. */
  update(s:WaveSettings,o:Options){
   const f=o.show?poolSideWaveAt(s,o.time):undefined;
   if(!f||f.fade<=0){root.visible=false;return;}
   root.visible=true;
   const {side,fade,tx,tz,k,kc}=f;
   root.matrix.set(kc,0,-k,tx, 0,1,0,0, k,0,kc,tz, 0,0,0,1);root.matrixWorldNeedsUpdate=true;
   const t=o.time,state=waveLifecycle(t,side),pocket=peelPosition(state.peelTime,side);
   const start=f.along-.5,end=start+P.length;
   for(let i=0;i<=NX;i++){
    const x=start+(end-start)*i/NX,column=travellingWaveColumn(x,t,side,state),foamColumn=travellingFoamColumn(x,t,side,state);
    // (Its far end sinks into the flat; where it crosses the ridden wave it runs into its face at full height.)
    const along=(1-smooth(end-P.rise,end,x))*fade;
    for(let j=0;j<=NU;j++){
     const r=j/NU,u=U0+(U1-U0)*r,v=i*(NU+1)+j,q=sampleTravellingWaveAt(column,u);
     // (The sea's ripples where it is in the ridden wave's frame; its edges just under the flat sea, so they never fight it.)
     const mx=tx+kc*q[0]-k*q[2],mz=tz+k*q[0]+kc*q[2],seaY=oceanSwell(mx,mz,t)*.5+o.seaLevel-.03;
     const w=smooth(0,.12,Math.min(r,1-r))*along;
     p[v*3]=q[0];p[v*3+1]=seaY+(q[1]-seaY)*w;p[v*3+2]=q[2];
     foam[v]=travellingFoamAt(foamColumn,u)*w;flow[v*3]=x;flow[v*3+2]=w;
    }
   }
   updateWaveSurfaceDistance(p,distance,NX,NU,1,undefined,alongAttr);
   for(const name of ['position','foamWeight','surfaceFlow','surfaceDistance','surfaceAlong'])g.attributes[name].needsUpdate=true;
   computeVertexNormalsFast(g);
   const m=water.material as THREE.MeshPhysicalMaterial;
   water.clock.value=t;water.lipState.value.set(pocket,smooth(.96,1,state.breaking));
   water.barrelBounds.value.set(...barrelOpticsBounds(localWaveSettings(side,pocket)));
   water.surfaceStyle.value=o.style;water.waveClarity.value=o.clarity;water.surfaceWind.value.copy(o.wind);
   setWaterSeeThrough(m,o.transmission,o.seeThrough);m.thickness=o.thickness;
   // Its broken water, crumbling on its crest: from its curl's landing back to where they cross.
   const contact=barrelDimensions(side).contact,edge=pocket-contact;
   if(fade>.3&&edge>start+.5)whitewater.update(t,side,o.pixelScale,undefined,o.mistStyle,o.enhanced,{edge,dir:1,since:Math.max(0,edge-start)/P.peel,reach:edge-start});
   else whitewater.mesh.visible=false;
  },
  /** Dev readout: where it is now. */
  frame(s:WaveSettings,time:number){const f=poolSideWaveAt(s,time);return f&&{fade:+f.fade.toFixed(2),along:+f.along.toFixed(1),x:+f.x.toFixed(1),tc:+f.tc.toFixed(2)};},
  dispose(){g.dispose();water.material.dispose();whitewater.dispose();root.removeFromParent();},
 };
}
