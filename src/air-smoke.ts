import * as T from 'three';
import {BOARD,boardDeck} from './surf-board';
import {followLight,effectLight} from './effect-light';

/** Smoke trailing a burning board: soft grey puffs shed from the tail in world
 * space while the fire burns, rising a little, swelling and fading so the
 * flight leaves a drifting trail. Pooled, one draw; driven by simulation time
 * (holds while paused, clears on rewind). */
export const SMOKE_PUFFS=160,SMOKE_LIFE=1.6,SMOKE_RATE=70;
const fract=(n:number)=>n-Math.floor(n);
const hash=(n:number)=>fract(Math.sin(n*127.1+19.7)*43758.5453);

export function createAirSmoke(){
 const positions=new Float32Array(SMOKE_PUFFS*3),born=new Float32Array(SMOKE_PUFFS).fill(-1e9),size=new Float32Array(SMOKE_PUFFS),strength=new Float32Array(SMOKE_PUFFS);
 const origin=new Float32Array(SMOKE_PUFFS*3),drift=new Float32Array(SMOKE_PUFFS*3);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aSize',new T.BufferAttribute(size,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aAlpha',new T.BufferAttribute(new Float32Array(SMOKE_PUFFS),1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aSeed',new T.BufferAttribute(Float32Array.from({length:SMOKE_PUFFS},(_,i)=>hash(i+3)),1));
 const material=followLight(new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixelScale:{value:700}},
  vertexShader:`attribute float aSize,aAlpha,aSeed;uniform float pixelScale;varying float vAlpha,vSeed;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(aSize*pixelScale/max(.5,-p.z),1.,160.);vAlpha=aAlpha;vSeed=aSeed;}`,
  fragmentShader:`varying float vAlpha,vSeed;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.||vAlpha<=.003)discard;
    float billow=.55+.45*n(p*2.6+vSeed*40.);
    float a=vAlpha*(1.-smoothstep(.25,1.,r))*billow;
    vec3 c=mix(vec3(.30,.29,.28),vec3(.62,.60,.58),billow*(1.-r*.5));
    gl_FragColor=vec4(c,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`}),effectLight);
 const mesh=new T.Points(geometry,material);mesh.name='air-smoke';mesh.frustumCulled=false;mesh.visible=false;
 const tail=new T.Vector3();let next=0,carry=0,lastTime:number|undefined,disposed=false;
 function reset(){born.fill(-1e9);strength.fill(0);(geometry.attributes.aAlpha.array as Float32Array).fill(0);geometry.attributes.aAlpha.needsUpdate=true;mesh.visible=false;lastTime=undefined;carry=0;}
 return {mesh,reset,
  /** `burning`: the board is alight; `intensity` its fire size (0-1). */
  update(burning:boolean,intensity:number,board:T.Vector3,orientation:T.Quaternion,time:number){
   if(disposed||!Number.isFinite(time))return;
   if(lastTime!==undefined&&time<lastTime)reset();
   if(time===lastTime)return;
   const dt=lastTime===undefined?0:Math.min(.1,time-lastTime);lastTime=time;
   if(burning&&Number.isFinite(board.x+board.y+board.z)){
    tail.set(BOARD.tail,boardDeck(BOARD.tail)+.05,0).applyQuaternion(orientation).add(board);
    carry+=SMOKE_RATE*(.6+.4*intensity)*dt;
    for(;carry>=1;carry--){
     const i=next;next=(next+1)%SMOKE_PUFFS;const r=hash(i*7.3+time*13.1),q=hash(i*3.1+time*5.7);
     born[i]=time-carry/(SMOKE_RATE*(.6+.4*intensity));strength[i]=.35+.3*intensity;
     origin[i*3]=tail.x+(r-.5)*.2;origin[i*3+1]=tail.y+(q-.5)*.2;origin[i*3+2]=tail.z+(hash(i+time)-.5)*.2;
     drift[i*3]=(r-.5)*.8;drift[i*3+1]=.5+q*.6;drift[i*3+2]=(q-.5)*.8;
    }
   }
   const alpha=geometry.attributes.aAlpha.array as Float32Array;let live=false;
   for(let i=0;i<SMOKE_PUFFS;i++){
    const age=time-born[i];
    if(age<0||age>SMOKE_LIFE){alpha[i]=0;continue;}
    const a=age/SMOKE_LIFE;live=true;
    positions[i*3]=origin[i*3]+drift[i*3]*age;positions[i*3+1]=origin[i*3+1]+drift[i*3+1]*age;positions[i*3+2]=origin[i*3+2]+drift[i*3+2]*age;
    size[i]=.35+1.5*Math.sqrt(a);
    alpha[i]=strength[i]*Math.min(1,a*8)*(1-a)*(1-a);
   }
   geometry.attributes.position.needsUpdate=true;geometry.attributes.aSize.needsUpdate=true;geometry.attributes.aAlpha.needsUpdate=true;
   mesh.visible=live;
  },
  dispose(){if(disposed)return;reset();disposed=true;mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
