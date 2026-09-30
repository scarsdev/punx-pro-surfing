import * as T from 'three';
import type {AerialState} from './surf-aerial';

type Flight=Pick<AerialState,'superAir'|'phase'|'velocity'>&{launchVy?:number};
/** Ordinary airs launched at least this fast (timed releases, not held half
 * airs) get a lighter slipstream: fewer, thinner, fainter, cool-only streaks. */
export const NORMAL_AIR_SLIPSTREAM_LAUNCH=12;
const NORMAL_STREAMS=10;
const STREAMS=20,STEPS=12,STRIDE=(STEPS+1)*2;
const fract=(n:number)=>n-Math.floor(n);
const hash=(n:number)=>fract(Math.sin(n*127.1+19.7)*43758.5453);

/** Air dragged around the rider, in the flight-velocity frame. Unlike board
 * fire this surrounds the silhouette: long downward spray on ascent, then a
 * compressed leading edge and upward wake on descent. One pooled draw call. */
export function createSuperAirSlipstream(){
 const count=STREAMS*STRIDE,positions=new Float32Array(count*3),tangents=new Float32Array(count*3);
 const widths=new Float32Array(count),alpha=new Float32Array(count),uv=new Float32Array(count*2),indices:number[]=[];
 for(let line=0;line<STREAMS;line++)for(let j=0;j<=STEPS;j++)for(let side=0;side<2;side++){
  const i=line*STRIDE+j*2+side;uv.set([j/STEPS,side],i*2);
  if(j<STEPS&&side===0)indices.push(i,i+2,i+1,i+1,i+2,i+3);
 }
 const geometry=new T.BufferGeometry();geometry.setIndex(indices);
 for(const [name,array,size] of [['position',positions,3],['aTangent',tangents,3],['aWidth',widths,1],['aAlpha',alpha,1],['uv',uv,2]] as const)
  geometry.setAttribute(name,new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,allowOverride:false,
  blending:T.NormalBlending,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{uFall:{value:0}},
  vertexShader:`attribute vec3 aTangent; attribute float aWidth; attribute float aAlpha;
   varying vec2 vUv; varying float vAlpha;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    vec3 tangent=mat3(modelViewMatrix)*aTangent;
    vec2 across=vec2(-tangent.y,tangent.x);
    across=length(across)>.0001?normalize(across):vec2(1.,0.);
    p.xy+=across*(uv.y*2.-1.)*aWidth;
    gl_Position=projectionMatrix*p;vUv=uv;vAlpha=aAlpha;
   }`,
  fragmentShader:`uniform float uFall; varying vec2 vUv; varying float vAlpha;
   void main(){
    float edge=1.-smoothstep(.12,1.,abs(vUv.y*2.-1.));
    float ends=smoothstep(0.,.12,vUv.x)*(1.-smoothstep(.64,1.,vUv.x));
    float alpha=vAlpha*edge*ends;
    if(alpha<.006)discard;
    vec3 cool=mix(vec3(.30,.64,.82),vec3(.88,.98,1.),edge);
    vec3 hot=mix(vec3(1.,.28,.035),vec3(1.,.84,.43),edge);
    gl_FragColor=vec4(mix(cool,hot,uFall*(1.-smoothstep(.18,.68,vUv.x))*.72),alpha);
    #include <colorspace_fragment>
   }`,
 });
 const mesh=new T.Mesh(geometry,material);mesh.name='super-air-slipstream';mesh.frustumCulled=false;
 const axis=new T.Vector3(),direction=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),center=new T.Vector3(),point=new T.Vector3(),previous=new T.Vector3();
 const path=Array.from({length:STEPS+1},()=>new T.Vector3());
 const metrics={phase:'off' as 'off'|'rising'|'apex'|'falling',strength:0,verticalSpeed:0};
 let lastTime:number|undefined,disposed=false;
 function reset(){mesh.visible=false;geometry.setDrawRange(0,0);lastTime=undefined;metrics.phase='off';metrics.strength=0;metrics.verticalSpeed=0;}
 reset();
 return {mesh,metrics,reset,update(a:Flight|undefined,position:T.Vector3,time:number){
  if(disposed)return;
  const normal=!a?.superAir&&(a?.launchVy??0)>=NORMAL_AIR_SLIPSTREAM_LAUNCH;
  if(!a||!a.superAir&&!normal||!['launch','flight'].includes(a.phase)||!Number.isFinite(time)
   ||!Number.isFinite(position.x+position.y+position.z)||!a.velocity.every(Number.isFinite)){reset();return;}
  if(lastTime===time)return;
  direction.fromArray(a.velocity);const speed=direction.length();
  if(speed<.1){reset();return;}
  const vy=a.velocity[1],vertical=T.MathUtils.smoothstep(Math.abs(vy),1.5,17);
  const fall=T.MathUtils.smoothstep(-vy,1,10),strength=(normal?.6*vertical:.14+.86*vertical)*T.MathUtils.smoothstep(speed,1,12);
  metrics.phase=vy>2?'rising':vy< -2?'falling':'apex';metrics.strength=strength;metrics.verticalSpeed=vy;
  material.uniforms.uFall.value=normal?0:fall; // board fire colours are the super air's alone
  direction.normalize().negate();side.crossVectors(direction,axis.set(0,1,0));
  if(side.lengthSq()<.01)side.crossVectors(direction,axis.set(0,0,1));
  side.normalize();up.crossVectors(side,direction).normalize();
  mesh.position.copy(position);center.set(0,.65,0);
  const length=T.MathUtils.clamp(speed*.25,1.6,6.4),travel=time*(1.6+Math.min(speed,35)*.065);
  const lines=normal?NORMAL_STREAMS:STREAMS;
  for(let line=0;line<lines;line++){
   const h=hash(line+3),angle=h*Math.PI*2,cycle=fract(travel*(.8+h*.35)+hash(line+80));
   const bow=line<6,life=Math.sin(Math.PI*cycle)**2;
   const radius=.62+hash(line+20)*.82;
   for(let j=0;j<=STEPS;j++){
    const s=j/STEPS;
    // A few curved compression streaks turn around the leading surface. The
    // remainder rush from ahead of the rider into the trailing slipstream.
    const along=bow?-.85+s*length*.68:-1.6+cycle*3.0+s*length;
    const wrap=bow?Math.sqrt(Math.max(0,1-(1-s)**2)):1;
    const spread=(bow?.22+.9*wrap:radius)*(1+s*.32);
    const theta=angle+Math.sin(s*3.2+time*2+h*8)*.10;
    point.copy(center).addScaledVector(direction,along)
     .addScaledVector(side,Math.cos(theta)*spread).addScaledVector(up,Math.sin(theta)*spread);
    path[j].copy(point);
   }
   for(let j=0;j<=STEPS;j++){
    previous.copy(path[Math.min(STEPS,j+1)]).sub(path[Math.max(0,j-1)]).normalize();
    for(let edge=0;edge<2;edge++){
     const i=line*STRIDE+j*2+edge;path[j].toArray(positions,i*3);previous.toArray(tangents,i*3);
     widths[i]=(bow?.027:.012+h*.017)*(1+vertical*.45)*(normal?.75:1);
     alpha[i]=strength*(bow?.36+.32*fall:.22+.33*h)*(.3+.7*life);
    }
   }
  }
  for(const name of ['position','aTangent','aWidth','aAlpha'])geometry.attributes[name].needsUpdate=true;
  geometry.setDrawRange(0,lines*STEPS*6);mesh.visible=true;lastTime=time;
 },dispose(){if(disposed)return;reset();disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
