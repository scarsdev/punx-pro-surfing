import * as T from 'three';
import type {AerialState} from './surf-aerial';
import {CALM,windDrift,type WindVector} from './wind';
import {createSurfSprayMaterial,sizeSurfSpray} from './surf-spray-material';
/** Directional water-contact bursts; the flight phase never emits new spray. */
export function createAerialSplash(){
 const count=160,positions=new Float32Array(count*3),velocities=new Float32Array(count*3),alpha=new Float32Array(count),radius=new Float32Array(count),mist=new Float32Array(count),geometry=new T.BufferGeometry();
 for(const [name,array,itemSize] of [['position',positions,3],['velocity',velocities,3],['strength',alpha,1],['radius',radius,1],['mist',mist,1]] as const)geometry.setAttribute(name,new T.BufferAttribute(array,itemSize).setUsage(T.DynamicDrawUsage));
 const material=createSurfSprayMaterial(),mesh=new T.Points(geometry,material);mesh.name='Board contact splash';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=4;sizeSurfSpray(mesh);
 let birth=-Infinity,lastTime=0,lastPhase='grounded',lastLandings=0,strength=1,launch=false,pierce=false;
 const origin=new T.Vector3(),up=new T.Vector3(),forward=new T.Vector3(),side=new T.Vector3(),carry=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3();
 const random=(i:number)=>{const n=Math.sin(i*127.1+81.3)*43758.5453;return n-Math.floor(n);};
 return {mesh,update(a:AerialState|undefined,simTime:number,wind:WindVector=CALM,normal?:T.Vector3,direction?:T.Vector3){
  if(!a||simTime<lastTime){birth=-Infinity;lastPhase='grounded';lastLandings=0;pierce=false;}lastTime=simTime;
  if(!a){mesh.visible=false;return;}
  // Lip entry owns its delayed cavity-collapse plume. Do not overlay an
  // immediate, elevated generic splash before the water has drawn inward.
  if(a.landings>lastLandings&&a.pierceContact){birth=-Infinity;}
  else if((a.phase==='launch'&&lastPhase!=='launch')||a.landings>lastLandings){
   birth=simTime;launch=a.phase==='launch';pierce=!launch&&!!a.pierceLip;origin.fromArray(a.position);strength=(launch?.7:T.MathUtils.clamp(a.impact/6,.65,1.6))*(pierce?1.05:1);
   up.copy(normal??new T.Vector3(0,1,0)).normalize();forward.copy(direction??new T.Vector3(1,0,0)).addScaledVector(up,-(direction??new T.Vector3(1,0,0)).dot(up)).normalize();side.crossVectors(forward,up).normalize();carry.fromArray(a.velocity).multiplyScalar(.12);if(pierce)origin.addScaledVector(up,.82);
  }
  lastPhase=a.phase;lastLandings=a.landings;const age=simTime-birth;mesh.visible=age>=0&&age<(pierce?.9:1.05);if(!mesh.visible)return;
  for(let i=0;i<count;i++){
   const r=random(i),r2=random(i+213),fine=i>=120,sign=i%2?1:-1,life=fine?1.05:.45+r*.4;
   v.copy(carry).addScaledVector(side,sign*(pierce?1.05+r*2.2:.6+r*3.3)*strength).addScaledVector(forward,launch?-1.8:pierce?(r2-.5)*2.2:-.4+(r2-.5)*1.4).addScaledVector(up,(pierce?.65+r2*2.1:1.1+r2*2.8)*strength);
   p.copy(origin).addScaledVector(forward,pierce?-.12+r*.24:-.55+r*.65).addScaledVector(side,sign*(pierce?.11:.18)).addScaledVector(up,.025).addScaledVector(v,age);p.y-=4.905*age*age;
   const drift=windDrift(age,fine?.8:.25);p.x+=wind[0]*drift;p.z+=wind[1]*drift;p.toArray(positions,i*3);v.y-=9.81*age;v.toArray(velocities,i*3);
   const particleLife=pierce&&fine?.9:life;alpha[i]=T.MathUtils.smoothstep(age,0,.025)*Math.pow(Math.max(0,1-age/particleLife),.8)*(fine?.12:pierce?.82:.75);radius[i]=fine?.12+age*.25:pierce?.022+r*.045:.014+r*.033;mist[i]=fine?1:0;
  }
  for(const attribute of Object.values(geometry.attributes))attribute.needsUpdate=true;
 },dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
