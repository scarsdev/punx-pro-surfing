import * as T from 'three';
import {effectLight} from './effect-light';

/** The spray a hard carve throws off the tail (the snap to tail release's
 * clip): a mass of thrown water, not a sheet and not single droplets. Every
 * splash leaves the rail along the way the tail is sweeping at that instant
 * (round the turn, on top of the board's own travel) and a little out off
 * the face, so as the board rotates the throw sweeps round with it: back
 * toward the pocket through the snap, straight up as it is thrown at the
 * crest, across toward the shoulder as the nose comes down. That sweep builds
 * the clip's crescent arching over him; one fixed fan read as a blowhole going
 * straight up.
 *
 * Each splash is drawn streaky and see-through like a bottom turn's spray,
 * stretched along the way it is flying, only swelling a little as it hangs:
 * round lit balls read as cotton-wool cloud.
 *
 * Splashes fly on the GPU from their launch state; the CPU only writes the new
 * ones. */
export const SPRAY_CLOUD={capacity:2400,
 /** Splashes a second at full strength. */rate:1200,
 /** Seconds a splash lives; its drag (1/s: aerated water stops fast and hangs)
  * and share of gravity. */life:1.6,drag:1.8,gravity:.4,
 /** Launch radius (m), and how far it swells as it flies (multiples of that). */size:.22,grow:1.6,
 /** How long it draws along its flight per m/s (times its radius), at most
  * `streakMax` (longer read as hair, or comic speed lines). */streak:.1,streakMax:2.2,
 /** Fan (rad either side of the sweep, in the face plane), the throw off the
  * face (m/s), the sweep speed scale and floor (m/s). */spread:.5,out:3,speed:1.45,minSpeed:7,maxSpeed:18};
export interface SprayCloudEmit {
 /** Where the tail's rail meets the water (the move's frame). */
 point:T.Vector3;
 /** Velocity (m/s) the rail throws the water at: the tail's sweep round the turn. */
 sweep:T.Vector3;
 /** Velocity (m/s) the water already has, carried unspread: the tail's own
  * travel through the world (the wave carries the board toward the beach). */
 carry:T.Vector3;
 /** Out of the face (unit). */
 out:T.Vector3;
 /** 0-1.5 how hard it is thrown (count and speed). */
 strength:number;
 /** Emission rate multiplier (default 1): a burst throws more than full strength's count. */
 density?:number;
}
export function createSprayCloud(){
 const C=SPRAY_CLOUD,N=C.capacity;
 const quad=new T.PlaneGeometry(1,1),geometry=new T.InstancedBufferGeometry();
 geometry.index=quad.index;geometry.setAttribute('position',quad.getAttribute('position'));geometry.instanceCount=N;
 const origin=new Float32Array(N*3),velocity=new Float32Array(N*3),info=new Float32Array(N*4).fill(-1e9);
 const aOrigin=new T.InstancedBufferAttribute(origin,3).setUsage(T.DynamicDrawUsage),aVel=new T.InstancedBufferAttribute(velocity,3).setUsage(T.DynamicDrawUsage),aInfo=new T.InstancedBufferAttribute(info,4).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('aOrigin',aOrigin);geometry.setAttribute('aVel',aVel);geometry.setAttribute('aInfo',aInfo);
 const uniforms={uTime:{value:0},uLife:{value:C.life},uDrag:{value:C.drag},uGravity:{value:9.81*C.gravity},uGrow:{value:C.grow},uStreak:{value:C.streak},uStreakMax:{value:C.streakMax},effectLight};
 // Double sided: the billboards face the camera after the wave world's mirror
 // (scale.x -1 on lefts), which flips the culled side for everything under it.
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
  vertexShader:`attribute vec3 aOrigin,aVel;attribute vec4 aInfo;uniform float uTime,uLife,uDrag,uGravity,uGrow,uStreak,uStreakMax;
   varying vec2 vUv;varying float vA,vSeed,vAge;
   void main(){
    // aInfo: born (s), launch radius (m), seed, strength.
    float age=uTime-aInfo.x,u=age/uLife;
    if(age<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
    float d=(1.-exp(-uDrag*age))/uDrag;
    vec3 p=aOrigin+aVel*d;p.y-=.5*uGravity*age*age;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    // Swelling a little as it hangs.
    float size=aInfo.y*(1.+uGrow*(1.-exp(-age*2.4))+age*.3);
    // Drawn along the way it is flying (on screen), longer the faster: streaks
    // of thrown water, not balls.
    vec3 vel=aVel*exp(-uDrag*age);vel.y-=uGravity*age;
    vec2 fly=(mat3(modelViewMatrix)*vel).xy;float speed=length(fly);
    vec2 along=speed>1e-4?fly/speed:vec2(0.,1.),across=vec2(-along.y,along.x);
    float stretch=1.+min(uStreakMax,speed*uStreak);
    mv.xy+=(across*position.x+along*position.y*stretch)*size*2.;
    vUv=position.xy*2.;vSeed=aInfo.z;vAge=u;
    // In fast, out slowly at the end; never a sheet across the lens.
    vA=aInfo.w*smoothstep(0.,.03,age)*(1.-smoothstep(.6,1.,u))*smoothstep(.8,3.,-mv.z);
    gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 effectLight;varying vec2 vUv;varying float vA,vSeed,vAge;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
   void main(){
    // x across the splash, y along its flight.
    vec2 q=vUv;float r=length(q);
    vec2 o=vec2(vSeed*37.,vSeed*91.);
    // Fine streaks running along the flight, broken up along it, as in a
    // bottom turn's curtain; a ragged edge, never a clean disc.
    float streak=n(vec2(q.x*7.+o.x,q.y*1.3+o.y+vAge*3.))*.6+n(vec2(q.x*17.+o.y,q.y*2.6+o.x))*.4;
    float lines=smoothstep(.38,.8,streak);
    float rag=fbm(q*2.4+o);
    float edge=1.-smoothstep(.35,1.,r+(rag-.5)*.55);
    float a=vA*edge*(.2+.8*lines);
    if(a<.01)discard;
    // The curtain's water colour: white streaks over a pale blue-white body,
    // greyer underneath and as it ages.
    vec3 c=mix(vec3(.78,.86,.92),vec3(1.),.35+.65*lines)*mix(1.,.86,clamp(-q.y*.3+vAge*.6,0.,1.))*effectLight;
    gl_FragColor=vec4(c,min(1.,a*.78));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 material.allowOverride=false;
 // Always in the scene (dead puffs are clipped in the vertex shader): its
 // shader compiles with the first frames, not mid-move.
 const mesh=new T.Mesh(geometry,material);mesh.name='Lip move spray cloud';mesh.frustumCulled=false;mesh.renderOrder=5;
 let next=0,clock=0,carry=0;
 const dir=new T.Vector3(),side=new T.Vector3();
 const attributes=[aOrigin,aVel,aInfo];
 function emitOne(e:SprayCloudEmit,speed:number){
  const i=next;next=(next+1)%N;
  // Spread round the sweep in the face plane, a little off it too.
  const a=(Math.random()-.5)*2*C.spread,v=speed*(.7+.6*Math.random());
  side.crossVectors(e.out,dir);
  const vx=dir.x*Math.cos(a)+side.x*Math.sin(a),vy=dir.y*Math.cos(a)+side.y*Math.sin(a),vz=dir.z*Math.cos(a)+side.z*Math.sin(a),off=C.out*(.4+1.2*Math.random());
  velocity[i*3]=vx*v+e.out.x*off+e.carry.x;velocity[i*3+1]=vy*v+e.out.y*off+Math.random()*1.5+e.carry.y;velocity[i*3+2]=vz*v+e.out.z*off+e.carry.z;
  const j=(Math.random()-.5)*.25;
  origin[i*3]=e.point.x+e.out.x*.2+j;origin[i*3+1]=e.point.y+e.out.y*.2+Math.abs(j);origin[i*3+2]=e.point.z+e.out.z*.2-j;
  info[i*4]=clock-Math.random()*.016;info[i*4+1]=C.size*(.65+.7*Math.random());info[i*4+2]=Math.random();info[i*4+3]=Math.min(1,e.strength)*(.75+.25*Math.random());
 }
 return {mesh,material,
  reset(){info.fill(-1e9);for(const a of attributes)a.needsUpdate=true;carry=0;},
  update(dt:number,e:SprayCloudEmit|undefined){
   if(!(dt>0)||!Number.isFinite(dt))return;dt=Math.min(dt,.1);clock+=dt;uniforms.uTime.value=clock;
   if(!e||e.strength<=.03){carry=0;return;}
   const speed=Math.min(C.maxSpeed,Math.max(C.minSpeed,e.sweep.length()*C.speed));
   dir.copy(e.sweep).addScaledVector(e.out,-e.sweep.dot(e.out));if(dir.lengthSq()<1e-6)dir.set(0,1,0);dir.normalize();
   carry+=C.rate*Math.min(1.5,e.strength)*(e.density??1)*dt;
   let count=0;while(carry>=1&&count<N){carry-=1;emitOne(e,speed*(.8+.2*Math.min(1.5,e.strength)));count++;}
   if(count>0)for(const a of attributes)a.needsUpdate=true;
  },
  dispose(){mesh.removeFromParent();geometry.dispose();quad.dispose();material.dispose();}};
}
