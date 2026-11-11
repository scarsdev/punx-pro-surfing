import * as THREE from 'three';
import {createWater,setWaterSeeThrough,type createLightingUniforms,type OpenWaterModels,type SeeThroughMode} from './water';
import {WATER_RENDER_ORDER} from './screen-refraction';
import type {ClearwaterUniforms} from './clearwater-detail';
import {barrelOpticsBounds} from './barrel-optics';
import {localWaveSettings,barrelDimensions,travellingWaveColumn,sampleTravellingWaveAt,travellingFoamColumn,travellingFoamAt,peelPosition,waveLifecycle,oceanSwell,smooth,type WaveSettings} from './wave';
import {crestSampleX} from './wave-detail';
import {updateWaveSurfaceDistance,waveSurfaceSeamAlong,type SurfaceCrestFrame} from './wave-surface-distance';
import {computeVertexNormalsFast} from './fast-normals';
import {breakPosition,breakShoreZ,upThePoint,type BreakId} from './break-profile';
import {breakArchetype} from './surf-session-conditions';
import type {SwellTrainFrame} from './ocean-swell-train';
import {createLineupWhitewater,ANCHOR_ROWS} from './lineup-whitewater';

/**
 * The rest of the set, breaking: at every break the ridden wave never comes alone. Besides it, the waves of the set
 * ahead of it (already broken: peeling down the line inside, or rolling in to the beach as whitewater) and behind it
 * (out the back, then standing up and peeling behind the rider). Snapper's lines stack four deep down the point. Each is the ridden wave itself one or more set
 * spacings earlier or later: it follows the ride's own path along the coast, and out the back it is one of
 * the open sea's swell lines (ocean-swell-train.ts), which make way for it as it stands up (`quiet`).
 * Visual only: a lighter mesh than the ridden wave's (2.7k vertices, not 112k; at 60 m and more away), each
 * reshaped every other frame or less often far off, with its broken water's billows (lineup-whitewater.ts);
 * nothing surfable.
 */
/** Which waves of the set are drawn breaking, in set spacings from the ridden one: + ahead, - behind. */
export const LINEUP_WAVES:Partial<Record<BreakId,readonly number[]>>={snapper:[1,2,3,4,-1,-2,-3,-4]};
/** Elsewhere: the two waves of the set before the ridden one (the player sees them break and roll in while paddling
 * for theirs; without them the lineup was a flat sea with one wave in it) and the next one standing up behind. */
export const LINEUP_DEFAULT:readonly number[]=[1,2,-1];
export const lineupFor=(id:BreakId)=>LINEUP_WAVES[id]??LINEUP_DEFAULT;
/** Breaks where the waves of the set behind the ridden one stay unbroken swell lines while they are drawn: they only
 * break once they reach the reef's ledge, as the ridden one did, and by then the ridden wave is done and they are the
 * next one ridden. Teahupoʻo's reef falls away into deep water right off its rim (the user, Oct 29 2026: "the background
 * swell lines look like a pointbreak - all those 3 waves breaking in the background are breaking where its 200m deep
 * water"). */
export const LINEUP_UNBROKEN_BEHIND:readonly BreakId[]=['teahupoo'];
/** The lifecycle the set's wave `n` places from the ridden one is drawn with: one behind it at those breaks unbroken. */
export function lineupState(s:WaveSettings,n:number,t:number){
 const state=waveLifecycle(t,s);
 return n<0&&s.profile&&LINEUP_UNBROKEN_BEHIND.includes(s.profile.id)?{...state,breaking:0}:state;
}
/** Whether the set runs out past the end of the ride: down a point there is no more wave, and over a reef with no
 * beach mapped behind it anywhere along the ride (breakShoreZ: none) the whitewater has nowhere to land. Elsewhere
 * the waves ahead roll on as whitewater until they die on the sand (wave.ts waveLandfall), or, where the beach is
 * out of their reach or not mapped (G-Land's is a kilometre in; Sunset's is too at the takeoff, ~150 m at the ride's end), in the deeper water inside
 * (LINEUP_INSIDE). */
export function lineupRunsOut(s:WaveSettings){
 if(!s.profile)return true;
 if(breakArchetype(s.profile.id)==='point')return true;
 const end=breakPosition(s.profile,1);
 for(let x=breakPosition(s.profile,0);x<=end;x+=20)if(breakShoreZ(s.profile,x)<Infinity)return false;
 return true;
}
/** Whether the set's wave `n` places from the ridden one (ahead, inshore: positive) is drawn (LineupWaveOptions.ahead). */
export const lineupWaveDrawn=(n:number,ahead:boolean|undefined)=>n<=0||ahead!==false;
/** How far inside the break line (m of travel) a wave's whitewater dies short of the beach, and over how far. */
export const LINEUP_INSIDE=[220,120] as const;

/** The crests of the set's waves ahead of the ridden one (already broken, rolling in toward the beach) at x,
 * as wave-local (z, height) pairs: what a camera on the beach side has to see over to film the rider
 * (game-camera.ts, the shoreline drone). The same clock and fades as the drawn waves below; `ahead` (s)
 * looks that far into the future, as the lines roll shoreward. */
export function lineupCrestsAhead(s:WaveSettings,frame:SwellTrainFrame|undefined,x:number,ahead=0,out:number[]=[]):number[]{
 out.length=0;
 if(!frame||!s.profile||s.secret)return out;
 const c=s.waveSpeed/3.6,end=breakPosition(s.profile,1),runsOut=lineupRunsOut(s),id=s.profile.id;
 for(const n of lineupFor(id)){
  if(n<=0)continue;
  const travel=frame.crestZ+c*ahead+n*frame.spacing,t=(travel+48)/c,state=waveLifecycle(t,s),pocket=peelPosition(state.peelTime,s);
  const fade=smooth(.02,.25,state.build)*(runsOut?1-smooth(end+40,end+160,pocket):1);
  const dies=runsOut?1:1-smooth(LINEUP_INSIDE[0],LINEUP_INSIDE[0]+LINEUP_INSIDE[1],state.travel);
  const along=upThePoint(id,x)*(dies<1&&breakShoreZ(s.profile,x)>LINEUP_INSIDE[0]+LINEUP_INSIDE[1]?dies:1);
  // (Only where the wave is drawn: its mesh spans crestSampleX's range around its pocket.)
  if(fade*along<=0||x<crestSampleX(0,NX,pocket)||x>crestSampleX(NX,NX,pocket))continue;
  const column=travellingWaveColumn(x,t,s,state);
  let top=-Infinity,z=0;
  for(let j=0;j<=24;j++){const q=sampleTravellingWaveAt(column,U0+(U1-U0)*j/24);if(q[1]>top){top=q[1];z=q[2];}}
  // Its broken water's billows stand above the surface (lineup-whitewater.ts): a quarter of the wave's height.
  out.push(z,top*fade*along+.25*localWaveSettings(s,x).height*smooth(.96,1,state.breaking)*fade*along);
 }
 return out;
}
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
 style:number;clarity:number;wind:THREE.Vector2;transmission:number;seeThrough:SeeThroughMode;thickness:number;
 /** Screen pixels per metre at 1 m away, as for the ridden wave's whitewater. */
 pixelScale:number;
 show:boolean;
 /** false: the set's waves ahead of the ridden one, rolling in between the beach and the rider, are not drawn
  * (the beach cameras). The user, Oct 2026: "everytime theres a wave in front of the camera for the first 40% of
  * the wave"; drawn see-through instead (Oct 12), they still hid the rider and broke up into blocky pixels, and
  * the user asked for them off in those two views (Oct 13). */
 ahead?:boolean;
}

export function createLineupWaves(lighting:ReturnType<typeof createLightingUniforms>,experiment?:ClearwaterUniforms,foamTint={value:new THREE.Color(0xffffff)},nagi?:OpenWaterModels){
 const root=new THREE.Group();root.name='Lineup · the rest of the set, breaking';root.visible=false;
 const whitewater=createLineupWhitewater(MAX,NX,foamTint);root.add(whitewater.mesh);
 const index:number[]=[];
 for(let i=0;i<NX;i++)for(let j=0;j<NU;j++){const a=i*(NU+1)+j,b=a+NU+1;index.push(a,b,a+1,b,b+1,a+1);}
 const indexAttribute=new THREE.Uint16BufferAttribute(index,1);
 const waves=Array.from({length:MAX},(_,k)=>{
  const g=new THREE.BufferGeometry(),n=(NX+1)*(NU+1),p=new Float32Array(n*3),foam=new Float32Array(n),flow=new Float32Array(n*3),distance=new Float32Array(n),along=new Float32Array(n);
  // (Where its crest bends round, its surface pattern follows it: wave-surface-distance.ts.)
  const frame:SurfaceCrestFrame={refZ:0,hand:1,bend:new Float32Array(NX+1),stretch:new Float32Array(NX+1).fill(1),sin:new Float32Array(NX+1),arc:new Float32Array(NX+1)};
  for(let i=0;i<=NX;i++)for(let j=0;j<=NU;j++)flow[(i*(NU+1)+j)*3+1]=U0+(U1-U0)*j/NU;
  g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('foamWeight',new THREE.BufferAttribute(foam,1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('surfaceFlow',new THREE.BufferAttribute(flow,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('surfaceDistance',new THREE.BufferAttribute(distance,1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('surfaceAlong',new THREE.BufferAttribute(along,1).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(indexAttribute);
  const water=createWater(lighting,experiment,undefined,nagi);
  // (Its sun glints spread wide: seen from behind against the sun they stood in flecks and streaks down its back.)
  water.material.defines={...water.material.defines,CW_SOFT_GLINT:'.15'};
  const mesh=new THREE.Mesh(g,water.material);mesh.name=`Lineup wave ${k+1}`;mesh.frustumCulled=false;mesh.renderOrder=WATER_RENDER_ORDER;mesh.visible=false;root.add(mesh);
  return {g,p,foam,flow,distance,along,frame,water,mesh};
 });
 const frustum=new THREE.Frustum(),viewProjection=new THREE.Matrix4(),box=new THREE.Box3(),eye=new THREE.Vector3();
 /** The open sea's swell lines where a wave of the set stands up (centre z, half-width, weight): the line
  * makes way as the wave rises out of it. From the last update (the sea is shaped before the waves). */
 const quiet:number[]=[];let frameNo=0;
 return {root,waters:waves.map(w=>w.water),quiet,whitewater,
  update(s:WaveSettings,frame:SwellTrainFrame|undefined,o:LineupWaveOptions){
   const list=o.show&&frame&&s.profile&&!s.secret?lineupFor(s.profile.id):undefined;
   quiet.length=0;root.visible=!!list;
   if(!list||!frame||!s.profile){for(const w of waves)w.mesh.visible=false;return;}
   const c=s.waveSpeed/3.6,end=breakPosition(s.profile,1),id=s.profile.id,anchors=whitewater.anchors,runsOut=lineupRunsOut(s);frameNo++;
   whitewater.update(o.time,o.pixelScale);
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(o.camera.projectionMatrix,o.camera.matrixWorldInverse),o.camera.coordinateSystem,o.camera.reversedDepth);
   o.world.worldToLocal(o.camera.getWorldPosition(eye));
   waves.forEach((w,k)=>{
    const n=list[k];if(n===undefined||!lineupWaveDrawn(n,o.ahead)){w.mesh.visible=false;whitewater.show(k,false);return;}
    // This wave's own clock: the set's lines are a spacing apart and travel at the wave's speed.
    const travel=frame.crestZ+n*frame.spacing,t=(travel+48)/c,state=lineupState(s,n,t);
    if(n<0&&state.build>0)quiet.push(travel,Math.min(40,frame.spacing*.32),smooth(0,.35,state.build)); // (clear of the next line)
    const pocket=peelPosition(state.peelTime,s);
    // Out the back it is still a swell line (the open sea's); past the end of a point it has run out.
    const fade=smooth(.02,.25,state.build)*(runsOut?1-smooth(end+40,end+160,pocket):1);
    const dies=runsOut?1:1-smooth(LINEUP_INSIDE[0],LINEUP_INSIDE[0]+LINEUP_INSIDE[1],state.travel);
    const inside=(x:number)=>dies<1&&s.profile&&breakShoreZ(s.profile,x)>LINEUP_INSIDE[0]+LINEUP_INSIDE[1]?dies:1;
    if(fade<=0){w.mesh.visible=false;whitewater.show(k,false);return;}
    const xStart=crestSampleX(0,NX,pocket),xEnd=crestSampleX(NX,NX,pocket);
    box.min.set(xStart,-4,travel-70);box.max.set(xEnd,s.height*2.5+4,travel+60);box.applyMatrix4(o.world.matrixWorld);
    if(!frustum.intersectsBox(box)){w.mesh.visible=false;whitewater.show(k,false);return;}
    // (Reshaped every other frame, every third or fourth far off (0.2-0.4 m of travel between, a fraction of a
    // pixel at that range); one coming into view is shaped at once.)
    const far=Math.hypot(Math.max(0,xStart-eye.x,eye.x-xEnd),eye.z-travel,eye.y),every=far<220?2:far<480?3:4;
    if(w.mesh.visible&&(frameNo+k)%every)return;
    w.mesh.visible=true;whitewater.show(k,true);whitewater.texture.needsUpdate=true;
    const landed=smooth(.96,1,state.breaking);
    for(let i=0;i<=NX;i++){
     const x=crestSampleX(i,NX,pocket),column=travellingWaveColumn(x,t,s,state),foamColumn=travellingFoamColumn(x,t,s,state);
     w.frame.bend[i]=column.bend;w.frame.stretch[i]=column.stretch;w.frame.sin[i]=column.crestSin;w.frame.arc[i]=column.crestArc;
     // (Up the point, behind the takeoff, it gives way to the sea: upThePoint.)
     const along=waveSurfaceSeamAlong(x,xStart,xEnd)*upThePoint(id,x)*inside(x);
     for(let j=0;j<=NU;j++){
      const r=j/NU,u=U0+(U1-U0)*r,v=i*(NU+1)+j,q=sampleTravellingWaveAt(column,u);
      // (Its edges meet the open sea as the ridden wave's do.)
      const seam=smooth(0,.12,Math.min(r,1-r))*along,seaY=oceanSwell(x,q[2],o.time)*.5+o.seaLevel;
      w.p[v*3]=q[0];w.p[v*3+1]=seaY+(q[1]*fade-seaY)*seam;w.p[v*3+2]=q[2];
      // (Its back is clear water below the lip's landing edge (u 4/7): seen from behind, as the player waiting
      // outside sees the set ahead, the whitewater's foam run down the back stood in white streaks like a comb.)
      const back=smooth(0,.1,r)*(1-smooth(.58,.68,u));
      w.foam[v]=travellingFoamAt(foamColumn,u)*fade*along*back;w.flow[v*3]=x;w.flow[v*3+2]=seam;
     }
     // Its broken water, for the billows: the bore's front, top and back, the height of the wave, the
     // barrel's depth (where the lip's landing turns into the rolling bore) and how strongly it is breaking.
     const row=(NX+1)*4,a=(k*ANCHOR_ROWS*(NX+1)+i)*4;
     for(let m=0;m<ANCHOR_ROWS;m++){
      const q=sampleTravellingWaveAt(column,m===0?.19:m===1?3/7:.6),o4=a+m*row,seaY=oceanSwell(x,q[2],o.time)*.5+o.seaLevel;
      anchors[o4]=q[0];anchors[o4+1]=seaY+(q[1]*fade-seaY)*along;anchors[o4+2]=q[2];
     }
     anchors[a+3]=landed*fade*along;anchors[a+row+3]=localWaveSettings(s,x).height*fade;anchors[a+2*row+3]=barrelDimensions(s,x).depth;
    }
    // (Mirrored as the world draws it: the pattern's x is the drawn x.)
    w.frame.refZ=state.z;w.frame.hand=Math.sign(o.world.matrixWorld.elements[0])||1;updateWaveSurfaceDistance(w.p,w.distance,NX,NU,1,w.frame,w.along);
    for(const name of ['position','foamWeight','surfaceFlow','surfaceDistance','surfaceAlong'])w.g.attributes[name].needsUpdate=true;
    computeVertexNormalsFast(w.g);
    const water=w.water,m=water.material as THREE.MeshPhysicalMaterial;
    water.clock.value=t;water.lipState.value.set(pocket,smooth(.96,1,state.breaking));
    water.barrelBounds.value.set(...barrelOpticsBounds(localWaveSettings(s,pocket)));
    water.surfaceStyle.value=o.style;water.waveClarity.value=o.clarity;water.surfaceWind.value.copy(o.wind);
    setWaterSeeThrough(m,o.transmission,o.seeThrough);
    m.thickness=o.thickness;
   });
  },
  dispose(){for(const w of waves){w.g.dispose();w.water.material.dispose();}whitewater.dispose();root.removeFromParent();}
 };
}
