import * as THREE from 'three';
import {createWater,type createLightingUniforms} from './water';
import type {ClearwaterUniforms} from './clearwater-detail';
import type {NagiOceanUniforms} from './nagi-ocean';
import type {NagiPrograms} from './nagi-ocean-shader';
import {barrelOpticsBounds} from './barrel-optics';
import {localWaveSettings,travellingWaveColumn,sampleTravellingWaveAt,travellingFoamColumn,travellingFoamAt,peelPosition,waveLifecycle,smooth,type WaveSettings} from './wave';
import {faceContact} from './surf-contact';
import {updateWaveSurfaceDistance} from './wave-surface-distance';
import {createHiddenFoamTrail} from './hidden-foam-trail';
import {HIDDEN_ENTRY_RADIUS,type HiddenPath} from './surf-hidden-path';
import {deformLipSurface,refineLipSampleX,type LipDeformationImpact} from './surf-lip-deformation';
import {computeVertexNormalsFast} from './fast-normals';

/** Offshore big set, using the same water optics and selected break sampler as
 * the main wave. Opaque depth keeps the rider correctly behind a throwing lip. */
export function createHiddenPathVisual(lighting:ReturnType<typeof createLightingUniforms>,experiment?:ClearwaterUniforms,nagi?:{uniforms:NagiOceanUniforms;programs:NagiPrograms}){
 const root=new THREE.Group();root.name='Local break · 12 metre hidden set';root.visible=false;
 const nx=360,nu=140,g=new THREE.BufferGeometry(),p=new Float32Array((nx+1)*(nu+1)*3);
 g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
 const indices:number[]=[];
 for(let i=0;i<nx;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+nu+1;indices.push(a,b,a+1,b,b+1,a+1);}
 g.setIndex(indices);
 const water=createWater(lighting,experiment,undefined,nagi);
 // The roof occludes the open sky. Keep the shared ripple/reflection model,
 // but absorb more light through the deep inner wall than through the lip.
 const compile=water.material.onBeforeCompile,key=water.material.customProgramCacheKey;
 water.material.onBeforeCompile=(shader,renderer)=>{
  compile(shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('cwMicro*=vec3(gain,gain,gain*gain);',
   'cwMicro*=vec3(gain*.34,gain*.34,gain*gain*.116);');
  // Unwrapped metre coordinates carry the flow continuously around the roof.
  shader.vertexShader=(shader.vertexShader.includes('attribute float surfaceDistance;')?'':'attribute float surfaceDistance;\n')+
   'varying float vTubeArc;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTubeArc=surfaceDistance;');
  shader.fragmentShader='varying float vTubeArc;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('vec2(waterWorld.x,vSurfaceDistance)',
   'vec2(waterWorld.x,vSurfaceDistance+waveTime*1.65)');
  // Visual froth on the tube floor, separate from the dangerous breaking lip
  // and foam ball. Shading only: it cannot add turbulence or a collision.
  shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb=mix(depthColor,vec3(.83,.91,.87),foam);',`
   float tubeDistance=lipState.x-vFlow.x;
   float floorBand=smoothstep(.012,.045,vFlow.y)*(1.-smoothstep(.155,.19,vFlow.y));
   float tubeFloor=smoothstep(-12.,3.,tubeDistance)*(1.-smoothstep(38.,70.,tubeDistance))*floorBand;
   vec2 frothUV=vec2(vFlow.x*1.9,vTubeArc*2.4+waveTime*1.8);
   frothUV+=vec2(fbm(frothUV*.27),fbm(frothUV*.31+17.))*3.1;
   float frothField=fbm(frothUV);
   float edgeAA=max(.007,fwidth(frothField));
   float frothLace=1.-smoothstep(.008+edgeAA,.028+edgeAA,abs(frothField-.51));
   float frothPatch=smoothstep(.56,.75,fbm(frothUV*.38+11.));
   float broken=smoothstep(.36,.68,fbm(frothUV*.22+31.));
   float floorFroth=tubeFloor*clamp((frothLace*.42+frothPatch*.58)*broken,0.,.62);
   foam=max(foam,floorFroth);
   diffuseColor.rgb=mix(depthColor,vec3(.83,.91,.87),foam);`);
  shader.fragmentShader=shader.fragmentShader.replace('outgoingLight=mix(opticalWater,whitewater,foam);',`
   float innerWall=smoothstep(.09,.18,vFlow.y)*(1.-smoothstep(.40,.55,vFlow.y));
   float deepShade=mix(.78,.3,smoothstep(1.,14.,waterWorld.y));
   opticalWater*=mix(vec3(1.),vec3(.12,.34,.46),innerWall*deepShade);
   float ceiling=smoothstep(.22,.31,vFlow.y)*(1.-smoothstep(.42,.55,vFlow.y));
   opticalWater*=mix(vec3(1.),vec3(.22,.50,.60),ceiling*.85);
   opticalWater+=vec3(.004,.034,.043)*ceiling*(1.-fresnel);
   outgoingLight=mix(opticalWater,whitewater,foam);`);
 };
 water.material.customProgramCacheKey=()=>key()+'-giant-cavity-flow-v3';
 const foamWeights=new Float32Array((nx+1)*(nu+1)),flow=new Float32Array(p.length),surfaceDistance=new Float32Array(foamWeights.length);
 g.setAttribute('surfaceDistance',new THREE.BufferAttribute(surfaceDistance,1));
 g.setAttribute('foamWeight',new THREE.BufferAttribute(foamWeights,1));g.setAttribute('surfaceFlow',new THREE.BufferAttribute(flow,3));
 const mesh=new THREE.Mesh(g,water.material);mesh.frustumCulled=false;root.add(mesh);
 const trail=createHiddenFoamTrail(lighting);root.add(trail.root);
 // Three chevrons lie on the actual upper face where the charged air can
 // launch. The marker disappears at takeoff; no new ramp or collision mesh.
 const markerGeometry=new THREE.BufferGeometry(),markerPositions=new Float32Array(3*12*3);
 markerGeometry.setAttribute('position',new THREE.BufferAttribute(markerPositions,3));
 const markerMaterial=new THREE.MeshBasicMaterial({color:0xffda6a,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});
 const marker=new THREE.Mesh(markerGeometry,markerMaterial);marker.name='Secret transfer · gold lip arrows';marker.frustumCulled=false;root.add(marker);
 const arrow=[[-1.5,.231],[0,.248],[1.5,.231],[1.15,.227],[0,.240],[-1.15,.227]];
 const arrowTriangles=[0,1,4,0,4,5,1,2,3,1,3,4];
 return {root,water,trail:trail.root,marker,
  update(t:number,path:HiddenPath,riderX:number,main?:WaveSettings,lipImpact?:LipDeformationImpact){
   const s=path.branch;root.visible=!!s&&path.visibility>0;if(!s||!root.visible)return;
   marker.visible=!!main&&(path.phase==='forming'||path.phase==='open');
   if(marker.visible&&main){
    let k=0;
    for(const offset of [-HIDDEN_ENTRY_RADIUS*.6,0,HIDDEN_ENTRY_RADIUS*.6])for(const index of arrowTriangles){
     const [dx,u]=arrow[index],c=faceContact(path.entrance+offset+dx,u,t,main),point=c.position.addScaledVector(c.normal,.075);
     markerPositions[k++]=point.x;markerPositions[k++]=point.y;markerPositions[k++]=point.z;
    }
    markerGeometry.attributes.position.needsUpdate=true;
    markerMaterial.opacity=path.visibility*(.7+.16*Math.sin(t*5));
   }
   const pocket=peelPosition(waveLifecycle(t,s).peelTime,s);
   const focus=path.phase==='riding'||path.phase==='returning'||path.phase==='failed'?riderX:path.entrance;
   const center=(pocket+focus)*.5,visibility=smooth(0,1,path.visibility);
   trail.update(t,s,focus,visibility);
   water.clock.value=t;water.lipState.value.set(pocket,1);water.barrelBounds.value.set(...barrelOpticsBounds({...localWaveSettings(s,pocket),secret:s.secret}));
   const frameState=waveLifecycle(t,s);
   for(let i=0;i<=nx;i++){
    // Dense around the pocket, long shoulders beyond it: no isolated dome or
    // cropped-off wall beside the rider on a face of this size.
    const q=i/nx,r=q*2-1,baseX=center+90*r+550*r*r*r,x=lipImpact?refineLipSampleX(baseX,lipImpact):baseX;
    // Column-constant terms once per crest sample (bit-identical to per-vertex sampling).
    const waveColumn=travellingWaveColumn(x,t,s,frameState),foamColumn=travellingFoamColumn(x,t,s,frameState);
    const edge=smooth(0,.07,q)*(1-smooth(.93,1,q));
    for(let j=0;j<=nu;j++){
     const u=j/nu,k=(i*(nu+1)+j)*3,pos=sampleTravellingWaveAt(waveColumn,u);
     if(lipImpact)deformLipSurface(pos,u,lipImpact,pos);
     p[k]=pos[0];p[k+1]=pos[1]*visibility*edge-.025;p[k+2]=pos[2];
     foamWeights[k/3]=travellingFoamAt(foamColumn,u);flow[k]=x;flow[k+1]=u;flow[k+2]=1;
    }
   }
   updateWaveSurfaceDistance(p,surfaceDistance,nx,nu);g.attributes.surfaceDistance.needsUpdate=true;
   g.attributes.foamWeight.needsUpdate=true;g.attributes.surfaceFlow.needsUpdate=true;g.attributes.position.needsUpdate=true;computeVertexNormalsFast(g);
  },
  dispose(){trail.dispose();g.dispose();water.material.dispose();markerGeometry.dispose();markerMaterial.dispose();root.removeFromParent();}
 };
}
