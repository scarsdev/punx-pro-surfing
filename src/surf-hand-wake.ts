import * as T from 'three';
import {effectLight} from './effect-light';
import {faceContact} from './surf-contact';
import type {WaveSettings} from './wave';

/** The trailing hand's own wake (the player, Oct 2026: on the backside cutback Andy's back hand "scrapes and leaves its
 * own wake from the moment it touches about 33% into the cutback and throughout"). A narrow foam line laid where the
 * hand meets the water, kept in wave coordinates (x along, u up the face) so it rides with the face as the board's wake
 * does, widening and fading as it is left behind. `from`/`to`: the cutback clip times (surf-cutback.ts cutbackClip) the
 * hand is on the water; `touch`: how close to the face (m) the fingers count as in it. */
export const HAND_WAKE={from:.34,to:1.12,touch:.1,life:1.6,width:[.09,.42] as const,lift:.02,every:.03,capacity:64};

export type HandTouch={x:number;u:number};
type Station={x:number;u:number;age:number;start:boolean};
const smooth=(e0:number,e1:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-e0)/(e1-e0)));return t*t*(3-2*t);};

export function createHandWake(){
 const N=HAND_WAKE.capacity,positions=new Float32Array(N*2*3),uvs=new Float32Array(N*2*2),alphas=new Float32Array(N*2);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',new T.BufferAttribute(uvs,2).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('strength',new T.BufferAttribute(alphas,1).setUsage(T.DynamicDrawUsage));
 const indices:number[]=[];for(let i=0;i<N-1;i++){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
 geometry.setIndex(indices);geometry.setDrawRange(0,0);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{effectLight},
  vertexShader:`attribute float strength;varying vec2 vUv;varying float vStrength;
   void main(){vUv=uv;vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  // Plain soft white foam, feathered at its edges (no lace pattern on the water).
  fragmentShader:`uniform vec3 effectLight;varying vec2 vUv;varying float vStrength;
   void main(){float edge=1.-abs(vUv.y*2.-1.);float a=vStrength*smoothstep(0.,.85,edge);if(a<.004)discard;
    gl_FragColor=vec4(vec3(.93,.97,1.)*effectLight,a*.6);}`});
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=3;mesh.name='hand-wake';
 const stations:Station[]=[];let touching=false;
 const p=new T.Vector3(),tangent=new T.Vector3(),side=new T.Vector3();
 return {mesh,
  get stations(){return stations.length;},
  clear(){stations.length=0;touching=false;geometry.setDrawRange(0,0);},
  /** Each frame: where the hand is on the water (or nothing), the ride's age (s), and the wave to lay it on. */
  update(touch:HandTouch|undefined,age:number,time:number,s:WaveSettings){
   if(touch){
    const last=stations[stations.length-1];
    if(!touching||!last||age-last.age>=HAND_WAKE.every)stations.push({x:touch.x,u:touch.u,age,start:!touching});
    else{last.x=touch.x;last.u=touch.u;}
    if(stations.length>N)stations.splice(0,stations.length-N);
   }
   touching=!!touch;
   while(stations.length&&age-stations[0].age>HAND_WAKE.life)stations.shift();
   const n=stations.length;if(n<2){geometry.setDrawRange(0,0);return;}
   const contacts=stations.map(st=>faceContact(st.x,st.u,time,s));
   for(let i=0;i<n;i++){
    const st=stations[i],c=contacts[i],next=contacts[Math.min(n-1,i+1)],prev=contacts[Math.max(0,i-1)];
    tangent.copy(next.position).sub(prev.position);if(tangent.lengthSq()<1e-10)tangent.copy(c.along);tangent.normalize();
    side.crossVectors(tangent,c.normal).normalize();
    const a=Math.max(0,age-st.age),w=HAND_WAKE.width[0]+(HAND_WAKE.width[1]-HAND_WAKE.width[0])*smooth(0,HAND_WAKE.life*.7,a);
    // Fresh at the fingers, gone by `life`; a lifted hand leaves a break, not a bridge to where it next touches.
    const broken=st.start||(i+1<n&&stations[i+1].start);
    const strength=broken?0:Math.pow(Math.max(0,1-a/HAND_WAKE.life),1.4)*smooth(0,.05,a+.02);
    for(let k=0;k<2;k++){
     p.copy(c.position).addScaledVector(c.normal,HAND_WAKE.lift).addScaledVector(side,(k?.5:-.5)*w);
     positions.set([p.x,p.y,p.z],(i*2+k)*3);uvs.set([i/(n-1),k],(i*2+k)*2);alphas[i*2+k]=strength;
    }
   }
   (['position','uv','strength'] as const).forEach(name=>geometry.getAttribute(name).needsUpdate=true);
   geometry.setDrawRange(0,(n-1)*6);
  },
 };
}
export type HandWake=ReturnType<typeof createHandWake>;
