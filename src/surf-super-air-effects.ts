import * as T from 'three';
import {BOARD,boardWidth,boardDeck} from './surf-board';
import type {AerialState} from './surf-aerial';
import {superAirFlameIntensity,type SuperAirReward} from './surf-super-air';

const SEGMENTS=56,LAYERS=8,EMBERS=12,TRAIL_SEGMENTS=24;
const fract=(n:number)=>n-Math.floor(n);
const seed=(n:number)=>fract(Math.sin(n*127.1+19.7)*43758.5453);

/** Tail-heavy rail fire and crossed, tapered wake surfaces. +X is the nose.
 * The wake follows inverse flight velocity, not board rotation: a flipping or
 * spinning board still streams fire behind its travel. Analytic simulation-time
 * motion has no spawn accumulator, wall clock, textures or per-update allocations. */
export function createSuperAirFlames(){
 const railVertices=2*(SEGMENTS+1)*(LAYERS+1),trailStart=railVertices+EMBERS*6;
 const count=trailStart+2*(TRAIL_SEGMENTS+1)*3;
 const positions=new Float32Array(count*3),uv=new Float32Array(count*2);
 const life=new Float32Array(count),kind=new Float32Array(count),seeds=new Float32Array(count),indices:number[]=[];
 const roots=new Float32Array(2*(SEGMENTS+1)*3);
 for(let rail=0;rail<2;rail++)for(let station=0;station<=SEGMENTS;station++){
  const u=station/SEGMENTS,t=.025+.94*u,x=BOARD.tail+BOARD.length*t,z=(rail?1:-1)*boardWidth(t)*.98;
  const root=rail*(SEGMENTS+1)+station;
  roots.set([x,boardDeck(x,z)+.012,z],root*3);
  for(let layer=0;layer<=LAYERS;layer++){
   const vertex=root*(LAYERS+1)+layer;
   uv.set([u,layer/LAYERS],vertex*2);seeds[vertex]=rail*.47;
   if(station<SEGMENTS&&layer<LAYERS){
    const next=vertex+LAYERS+1;
    indices.push(vertex,next,vertex+1,vertex+1,next,next+1);
   }
  }
 }
 // A fixed pool of trailing sparks stays readable without billboarding.
 for(let ember=0;ember<EMBERS;ember++){
  const base=railVertices+ember*6;
  for(let j=0;j<6;j++){kind[base+j]=1;seeds[base+j]=seed(ember+4);}
  for(let j=0;j<4;j++){
   const a=base+2+j,b=base+2+(j+1)%4;
   indices.push(base,a,b,base+1,b,a);
  }
 }
 // Two intersecting wake surfaces keep the trail visible through rolls.
 for(let plane=0;plane<2;plane++)for(let station=0;station<=TRAIL_SEGMENTS;station++)for(let edge=0;edge<3;edge++){
  const vertex=trailStart+(plane*(TRAIL_SEGMENTS+1)+station)*3+edge;
  uv.set([station/TRAIL_SEGMENTS,edge/2],vertex*2);kind[vertex]=2;seeds[vertex]=plane*.47;
  if(station<TRAIL_SEGMENTS&&edge<2)indices.push(vertex,vertex+3,vertex+1,vertex+1,vertex+3,vertex+4);
 }
 const geometry=new T.BufferGeometry();geometry.setIndex(indices);
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
 // Keep aLife and Mesh<BufferGeometry> for the existing effect diagnostics.
 geometry.setAttribute('aLife',new T.BufferAttribute(life,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aKind',new T.BufferAttribute(kind,1));
 geometry.setAttribute('aSeed',new T.BufferAttribute(seeds,1));
 geometry.setDrawRange(0,0);
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:true,blending:T.NormalBlending,
  // The soft-water depth prepass uses a scene override. Fire is translucent,
  // not an opaque obstacle: never stamp its full ribbon triangles into depth.
  allowOverride:false,
  toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{uTime:{value:0},uIntensity:{value:1},uAlpha:{value:1}},
  vertexShader:`
   attribute float aLife; attribute float aKind; attribute float aSeed;
   varying vec2 vUv; varying float vLife; varying float vKind; varying float vSeed;
   void main(){
    vUv=uv; vLife=aLife; vKind=aKind; vSeed=aSeed;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
   }`,
  fragmentShader:`
   uniform float uTime; uniform float uIntensity; uniform float uAlpha;
   varying vec2 vUv; varying float vLife; varying float vKind; varying float vSeed;
   float hash21(vec2 p){
    p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);
   }
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x),
     mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x),f.y);
   }
   void main(){
    if(vLife<=0.0)discard;
    vec3 color; float alpha; float rocket=uIntensity-1.0;
    if(vKind>1.5){
     float age=vUv.x,across=abs(vUv.y*2.0-1.0);
     // Advect bright knots away from the tail into a ragged orange wake.
     float n=noise(vec2(age*10.0-uTime*5.0+vSeed*7.0,vUv.y*3.0+uTime))*0.65
      +noise(vec2(age*24.0-uTime*9.0,vUv.y*5.0+vSeed))*0.35;
     float width=(0.72+0.28*n)*(1.0-smoothstep(0.65,1.0,age));
     float edge=1.0-smoothstep(width*0.35,width,across);
     float breakup=mix(1.0,smoothstep(0.30,0.67,n),smoothstep(0.06,0.60,age));
     alpha=edge*breakup*vLife*(0.60+0.34*n);
     float core=(1.0-across)*(1.0-smoothstep(0.0,0.65,age));
     color=mix(vec3(1.15,0.075,0.003),vec3(1.55,0.46,0.015),n);
     color=mix(color,vec3(1.6,1.08,0.36),smoothstep(0.28,0.9,core));
     // A blue exhaust core with travelling compression diamonds, surrounded
     // by the established orange/gold flame instead of a solid neon ribbon.
     float blue=rocket*(1.0-smoothstep(0.42,0.9,across))*(1.0-smoothstep(0.50,0.95,age));
     float diamonds=pow(max(0.0,cos(age*46.0-uTime*2.0)),10.0)*(1.0-across);
     color=mix(color,mix(vec3(0.015,0.12,1.55),vec3(0.18,0.50,1.65),core+diamonds*0.35),blue);
    }else if(vKind>0.5){
     color=mix(vec3(1.0,0.32,0.025),vec3(1.0,0.89,0.49),vLife);
     color=mix(color,vec3(0.22,0.72,1.6),rocket*step(0.55,vSeed));
     alpha=sqrt(vLife)*0.94;
    }else{
     float y=vUv.y;
     // Increasing phase moves features toward decreasing U: toward the tail.
     vec2 p=vec2(vUv.x*14.0+uTime*2.7+vSeed*11.0,y*3.8-uTime*3.6);
     float warp=noise(p*0.67+vec2(0.0,uTime*0.55));
     float n=noise(p+vec2(warp*1.4,-warp));
     n=n*0.72+noise(p*2.13+7.1)*0.28;
     // A substantial hot root and saturated body survive the chase camera.
     // Keep eroded tips and moving gaps so this reads as fire, not a ribbon.
     float rootBand=1.0-smoothstep(0.035,0.18,y);
     float tongue=0.52+n*0.46;
     float edge=1.0-smoothstep(tongue-0.20,tongue,y);
     float wisps=mix(1.0,smoothstep(0.25,0.56,n),smoothstep(0.18,0.50,y));
     float ends=smoothstep(0.0,0.055,vUv.x)*(1.0-smoothstep(0.91,1.0,vUv.x));
     float body=edge*wisps*(0.82+0.18*n)*(1.0-smoothstep(0.58,1.0,y));
     alpha=max(rootBand*0.96,body)*ends*sqrt(vLife);
     float heat=rootBand*0.8+pow(1.0-y,1.5)*(0.46+0.34*n);
     color=mix(vec3(1.0,0.045,0.002),vec3(1.65,0.28,0.006),smoothstep(0.08,0.57,heat));
     color=mix(color,vec3(1.5,0.75,0.07),smoothstep(0.50,0.84,heat));
     color=mix(color,vec3(1.6,1.3,0.72),smoothstep(0.87,1.3,heat));
     color=mix(color,vec3(0.12,0.62,1.65),rocket*rootBand*0.75);
    }
    alpha*=uAlpha;
    if(alpha<0.012)discard;
    gl_FragColor=vec4(color*uIntensity,alpha);
    #include <colorspace_fragment>
   }`,
 });
 const mesh=new T.Mesh(geometry,material);
 mesh.name='super-air-rail-flames';mesh.frustumCulled=false;mesh.visible=false;
 const inverse=new T.Quaternion(),flow=new T.Vector3(),emberAxis=new T.Vector3();
 const wakeDirection=new T.Vector3(),wakeSide=new T.Vector3(),wakeUp=new T.Vector3(),wakeCenter=new T.Vector3();
 let lastTime:number|undefined,lastIntensity=1,lastSize=1,disposed=false;
 function reset(){
  positions.fill(0);life.fill(0);geometry.setDrawRange(0,0);
  geometry.attributes.position.needsUpdate=true;geometry.attributes.aLife.needsUpdate=true;
  material.uniforms.uTime.value=0;material.uniforms.uIntensity.value=1;lastIntensity=1;mesh.visible=false;lastTime=undefined;
  mesh.position.set(0,0,0);mesh.quaternion.identity();
 }
 return {mesh,reset,update(a:{superAir:Pick<SuperAirReward,'waveOrdinal'>|null;phase:AerialState['phase'];velocity:AerialState['velocity'];/** 0-1: a smaller fire for a high standard air (no super air). */fireScale?:number}|undefined,position:T.Vector3,orientation:T.Quaternion,time:number){
  if(disposed)return;
  const size=a?.superAir?1:Math.max(0,Math.min(1,a?.fireScale??0));
  const active=size>0&&(a!.phase==='launch'||a!.phase==='flight');
  if(!active||!Number.isFinite(time)||!Number.isFinite(position.x+position.y+position.z)
   ||!Number.isFinite(orientation.lengthSq())||orientation.lengthSq()<1e-8){reset();return;}
  // No shader, transform or buffer writes while paused. Inactive states above
  // still clear immediately, even when the simulation clock has not advanced.
  const intensity=superAirFlameIntensity(a?.superAir),rocket=intensity-1;
  if(time===lastTime&&intensity===lastIntensity&&size===lastSize)return;lastSize=size;
  if(lastTime!==undefined&&time<lastTime)reset();
  mesh.position.copy(position);mesh.quaternion.copy(orientation).normalize();
  inverse.copy(mesh.quaternion).invert();
  flow.fromArray(a!.velocity);
  if(!Number.isFinite(flow.lengthSq()))flow.set(0,0,0);
  const speed=flow.length(),wakeLength=T.MathUtils.clamp(speed*.25,.7,3.8)*(1+rocket*.55)*size;
  flow.applyQuaternion(inverse);
  wakeDirection.copy(flow).multiplyScalar(-1);
  if(wakeDirection.lengthSq()<.01)wakeDirection.set(-1,0,0);
  wakeDirection.normalize();
  wakeUp.set(0,1,0).applyQuaternion(inverse);wakeSide.crossVectors(wakeDirection,wakeUp);
  if(wakeSide.lengthSq()<.01){wakeUp.set(0,0,1).applyQuaternion(inverse);wakeSide.crossVectors(wakeDirection,wakeUp);}
  wakeSide.normalize();wakeUp.crossVectors(wakeSide,wakeDirection).normalize();
  // Rail tongues lie down in the slipstream. The separate tail wake retains
  // full 3D velocity, including the downward trail during an upward launch.
  flow.multiplyScalar(-.044).clampLength(0,.75);
  flow.x-=.24;flow.y=T.MathUtils.clamp(flow.y,-.085,.085);flow.z=T.MathUtils.clamp(flow.z,-.24,.24);
  material.uniforms.uTime.value=time;material.uniforms.uIntensity.value=intensity;lastIntensity=intensity;
  material.uniforms.uAlpha.value=a!.superAir?1:.55+.35*size;
  for(let rail=0;rail<2;rail++)for(let station=0;station<=SEGMENTS;station++){
   const u=station/SEGMENTS,side=rail?1:-1,root=rail*(SEGMENTS+1)+station;
   const burn=1-T.MathUtils.smoothstep(u,.14,.72);
   const phase=u*33+time*8.1+rail*4.7;
   const tongue=.5+.30*Math.sin(phase)+.20*Math.sin(u*71+time*13.7+rail*2.1);
   // Travelling, independently born tendrils alternate short/long reach.
   // Their envelope is in aLife so geometry diagnostics can detect a return
   // to opaque sheets. Cell boundaries have zero body alpha, not hard seams.
   const strand=u*11+time*.9+rail*.37,cell=Math.floor(strand),h=seed(cell+rail*71);
   const cycle=fract(time*(1.65+h*.65)+h*7);
   const pulse=cycle<.92?.16+.84*Math.sin(cycle/.92*Math.PI)**2:0;
   const height=(cell%2===0?1:.66)*(.84+.16*h);
   const across=Math.abs(fract(strand)-.5)*2;
   for(let layer=0;layer<=LAYERS;layer++){
    const v=layer/LAYERS,reach=v*v*(.55+.45*tongue)*size,vertex=root*(LAYERS+1)+layer;
    const flutter=Math.sin(phase+v*7.0)*v*v;
    positions[vertex*3]=roots[root*3]+flow.x*reach*(.6+burn*.9)+.02*flutter*burn;
    positions[vertex*3+1]=roots[root*3+1]+(.065+.15*tongue)*size*Math.sin(v*Math.PI*.72)*burn+flow.y*reach*burn;
    positions[vertex*3+2]=roots[root*3+2]+side*(.09*Math.sin(v*Math.PI*.85)+.06*v)*burn+flow.z*reach*.65*burn+side*.018*flutter*burn;
    const width=.97*Math.pow(Math.max(0,1-v/height),.5);
    const tendril=v<height?1-T.MathUtils.smoothstep(across,width*.3,width):0;
    const rootBand=1-T.MathUtils.smoothstep(v,.035,.18);
    life[vertex]=Math.max(rootBand*.96,pulse*tendril*(1-T.MathUtils.smoothstep(v,.25,height)))*burn*burn;
   }
  }
  const tailY=boardDeck(BOARD.tail)+.045;
  for(let station=0;station<=TRAIL_SEGMENTS;station++){
   const age=station/TRAIL_SEGMENTS;
   wakeCenter.set(BOARD.tail,tailY,0).addScaledVector(wakeDirection,wakeLength*age);
   wakeCenter.addScaledVector(wakeSide,Math.sin(age*12-time*8)*age*.16);
   wakeCenter.addScaledVector(wakeUp,Math.sin(age*9-time*6)*age*.13);
   const billow=.20+.08*Math.sin(age*13-time*7)+.05*Math.sin(age*29+time*4);
   const width=billow*Math.pow(1-age,.55)*(1+rocket*.40)*size;
   for(let plane=0;plane<2;plane++)for(let edge=0;edge<3;edge++){
    const vertex=trailStart+(plane*(TRAIL_SEGMENTS+1)+station)*3+edge,axis=plane?wakeUp:wakeSide;
    positions[vertex*3]=wakeCenter.x+axis.x*(edge-1)*width;
    positions[vertex*3+1]=wakeCenter.y+axis.y*(edge-1)*width;
    positions[vertex*3+2]=wakeCenter.z+axis.z*(edge-1)*width;
    life[vertex]=Math.pow(1-age,.65);
   }
  }
  emberAxis.copy(wakeDirection).multiplyScalar(.065*(1+rocket*.5));
  for(let ember=0;ember<EMBERS;ember++){
   const h=seed(ember+4),cycle=fract(time*(2.1+h*.7)+h),age=cycle/.55;
   const brightness=age<1?Math.sin(age*Math.PI):0,side=ember%2?1:-1;
   // Sparks leave the tail along the same airflow as the fiery wake.
   wakeCenter.set(BOARD.tail,tailY,0).addScaledVector(wakeDirection,wakeLength*(.08+Math.min(age,1)*1.05));
   wakeCenter.addScaledVector(wakeSide,side*(.035+age*.10)).addScaledVector(wakeUp,Math.sin(time*5+h*8)*age*.12);
   const cx=wakeCenter.x,cy=wakeCenter.y,cz=wakeCenter.z;
   const radius=.015*(1-Math.min(age,1)*.55)*(1+rocket*.5)*size,base=railVertices+ember*6;
   for(let j=0;j<6;j++){
    const axis=j<2?(j===0?1:-1):0;
    positions[(base+j)*3]=brightness>0?cx+axis*emberAxis.x:0;
    positions[(base+j)*3+1]=brightness>0?cy+axis*emberAxis.y+(j===2?radius:j===4?-radius:0):0;
    positions[(base+j)*3+2]=brightness>0?cz+axis*emberAxis.z+(j===3?radius:j===5?-radius:0):0;
    life[base+j]=brightness;
   }
  }
  geometry.attributes.position.needsUpdate=true;geometry.attributes.aLife.needsUpdate=true;
  geometry.setDrawRange(0,indices.length);mesh.visible=true;lastTime=time;
 },dispose(){
  if(disposed)return;
  reset();disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();
 }};
}
