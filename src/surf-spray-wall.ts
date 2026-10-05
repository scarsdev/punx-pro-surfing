import * as T from 'three';
import {effectLight} from './effect-light';

/** The wall of spray a hard lip move throws (the snap to tail release's clip):
 * one continuous, thick white sheet, not separate droplets. Each step the tail
 * throws a strip of water fanned from across the face (low) up to near vertical
 * (high), all rows leaving the tail together; the strip then flies, drags and
 * falls on its own, and consecutive strips join into one sheet that sweeps
 * round as the board rotates. Billowing white, breaking up into holes as it
 * ages, so it reads as aerated water rather than a pane of glass. */
export const SPRAY_WALL_COLUMNS=160,SPRAY_WALL_ROWS=11,SPRAY_WALL_STEP=1/60;
export interface SprayWallEmit {
 /** Tail contact point (same frame as the board). */
 point:T.Vector3;
 /** Unit directions: across the face (where the low edge of the fan goes),
  * up the face (the high edge; tangent to it, or the water hides the sheet),
  * and out of the face (the lean that keeps it in front of the water). */
 across:T.Vector3;up:T.Vector3;out:T.Vector3;
 /** 0-1 how hard it is thrown (opacity and speed). */
 strength:number;
}
/** Throw speeds (m/s) at the fan's low and high edges, the fan's angle range
 * from the across direction (rad; past vertical so it arcs over him toward the
 * shoulder too, the clip's half-circle wall as the tail sweeps round), the throw out from the face (m/s: the face
 * curls toward the viewer, so a sheet up its own plane went behind the curl),
 * life (s), drag (1/s) and the share of gravity the aerated water feels. */
export const SPRAY_WALL={speedLow:11,speedHigh:12,angleLow:-.2,angleHigh:2.7,outSpeed:9,life:1.35,drag:1.05,gravity:.55,
 /** The fan's height against its width: a broad, low arch across the face (the clip), not a tower. */upScale:.55,
 /** Strips over which each end of a wall fades in. */feather:6};

export function createSprayWall(){
 const C=SPRAY_WALL_COLUMNS,K=SPRAY_WALL_ROWS,V=C*K;
 const origin=new Float32Array(C*3),vel=new Float32Array(V*3),born=new Float32Array(C).fill(-1e9),strength=new Float32Array(C),seq=new Int32Array(C).fill(-9);
 const pos=new Float32Array(V*3),uv=new Float32Array(V*2),alpha=new Float32Array(V),ageA=new Float32Array(V);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aAlpha',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aAge',new T.BufferAttribute(ageA,1).setUsage(T.DynamicDrawUsage));
 const index=new T.BufferAttribute(new Uint32Array((C-1)*(K-1)*6),1).setUsage(T.DynamicDrawUsage);geometry.setIndex(index);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{effectLight},
  vertexShader:`attribute float aAlpha,aAge;varying vec2 vUv;varying float vA,vAge;varying vec3 vWorld;void main(){vUv=uv;vAge=aAge;
   vec4 world=modelMatrix*vec4(position,1.);vWorld=world.xyz;vec4 mv=viewMatrix*world;
   // Fade right at the lens so a sheet wrapping the camera never reads as a flat pane.
   vA=aAlpha*smoothstep(1.,4.,-mv.z);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 effectLight;varying vec2 vUv;varying float vA,vAge;varying vec3 vWorld;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.07+vec2(1.7,9.2);a*=.5;}return s;}
   void main(){
    // Billows in the sheet's own coordinates (across the fan, along the throw)
    // plus a little world space, so it tumbles as it flies.
    vec2 q=vec2(vUv.x*5.,vUv.y*.55)+vWorld.xy*.35+vec2(0.,vAge*1.3);
    float b=fbm(q),fine=fbm(q*3.1+5.3);
    // Dense and white near the tail; it breaks into holes as it ages and thins.
    float open=.02+.45*vAge;
    float body=smoothstep(open,open+.3,b*.75+fine*.25);
    // Ragged fan edges: no straight line at the low or high edge of the throw.
    float edge=smoothstep(0.,.3,vUv.x+(b-.5)*.3)*(1.-smoothstep(.55,.97,vUv.x+(fine-.5)*.35));
    float a=vA*body*edge;
    if(a<.01)discard;
    vec3 c=mix(vec3(.88,.93,.96),vec3(1.),.5+.5*b)*effectLight;
    gl_FragColor=vec4(c,min(.97,a*1.45));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 material.allowOverride=false;
 const mesh=new T.Mesh(geometry,material);mesh.name='Lip move spray wall';mesh.frustumCulled=false;mesh.renderOrder=5;mesh.visible=false;
 let next=0,clock=0,carry=0,count=0,run=0;const v=new T.Vector3(),dir=new T.Vector3();
 function emit(e:SprayWallEmit){
  const i=next,s=Math.min(1,e.strength);next=(next+1)%C;
  // Leaves just off the face, so the root isn't buried in the water surface.
  origin[i*3]=e.point.x+e.out.x*.3;origin[i*3+1]=e.point.y+e.out.y*.3;origin[i*3+2]=e.point.z+e.out.z*.3;
  for(let k=0;k<K;k++){
   const f=k/(K-1),angle=SPRAY_WALL.angleLow+(SPRAY_WALL.angleHigh-SPRAY_WALL.angleLow)*f;
   dir.copy(e.across).multiplyScalar(Math.cos(angle)).addScaledVector(e.up,Math.sin(angle)*SPRAY_WALL.upScale);
   v.copy(dir).multiplyScalar((SPRAY_WALL.speedLow+(SPRAY_WALL.speedHigh-SPRAY_WALL.speedLow)*f)*(.65+.35*s)).addScaledVector(e.out,SPRAY_WALL.outSpeed*(.65+.35*s));
   vel[(i*K+k)*3]=v.x;vel[(i*K+k)*3+1]=v.y;vel[(i*K+k)*3+2]=v.z;
  }
  born[i]=clock;strength[i]=s;seq[i]=run;
 }
 function reset(){born.fill(-1e9);seq.fill(-9);run+=2;count=0;carry=0;mesh.visible=false;geometry.setDrawRange(0,0);}
 return {mesh,material,reset,
  update(dt:number,e:SprayWallEmit|undefined){
   if(!(dt>0)||!Number.isFinite(dt))return;dt=Math.min(dt,.1);clock+=dt;
   if(e&&e.strength>.05){carry+=dt;while(carry>=SPRAY_WALL_STEP){carry-=SPRAY_WALL_STEP;emit(e);run++;}}else{carry=0;run+=2;}
   let live=false;const L=SPRAY_WALL.life,c=SPRAY_WALL.drag,g=9.81*SPRAY_WALL.gravity;
   for(let i=0;i<C;i++){
    const a=clock-born[i],u=a/L;
    for(let k=0;k<K;k++){
     const j=i*K+k,f=k/(K-1);
     if(u<0||u>=1){alpha[j]=0;continue;}
     const d=(1-Math.exp(-c*a))/c;
     pos[j*3]=origin[i*3]+vel[j*3]*d;pos[j*3+1]=origin[i*3+1]+vel[j*3+1]*d-.5*g*a*a;pos[j*3+2]=origin[i*3+2]+vel[j*3+2]*d;
     // Kept small: the shader's sine hash loses all precision on large inputs
     // (the noise went flat and every pixel was discarded).
     uv[j*2]=f;uv[j*2+1]=(seq[i]*.21)%23;ageA[j]=u;
     // White right at the tail (the clip's wall is solid round the board).
     alpha[j]=strength[i]*Math.min(1,a*25)*Math.pow(1-u,1.1);live=true;
    }
   }
   // Feather both ends of every wall over a few strips (no hard straight edge).
   const alive=(i:number)=>clock-born[i]>=0&&clock-born[i]<L;
   for(let i=0;i<C;i++){
    if(!alive(i))continue;let before=0,after=0;
    for(let s=1;s<=SPRAY_WALL.feather;s++){const p=(i-s+C)%C;if(seq[p]!==seq[i]-s||!alive(p))break;before++;}
    for(let s=1;s<=SPRAY_WALL.feather;s++){const q=(i+s)%C;if(seq[q]!==seq[i]+s||!alive(q))break;after++;}
    const edge=Math.min(1,(Math.min(before,after)+.5)/(SPRAY_WALL.feather+.5));
    for(let k=0;k<K;k++)alpha[i*K+k]*=edge*edge*(3-2*edge);
   }
   // Join only strips thrown on consecutive steps of one wall.
   const idx=index.array as Uint32Array;count=0;
   for(let i=0;i<C;i++){
    const nx=(i+1)%C;if(seq[nx]!==seq[i]+1||!alive(i)||!alive(nx))continue;
    for(let k=0;k<K-1;k++){const a=i*K+k,b=nx*K+k;idx[count++]=a;idx[count++]=b;idx[count++]=a+1;idx[count++]=a+1;idx[count++]=b;idx[count++]=b+1;}
   }
   index.needsUpdate=true;geometry.setDrawRange(0,count);
   for(const k of ['position','uv','aAlpha','aAge'])geometry.attributes[k].needsUpdate=true;
   mesh.visible=live&&count>0;
  },
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
