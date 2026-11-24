import * as T from 'three';
import {effectLight} from './effect-light';
import {createSurfSprayMaterial,sizeSurfSpray} from './surf-spray-material';

/**
 * A jet ski's wake and spray (the user, Oct 24 2026: "jet ski needs a wake and splashes as it fwd projects through the
 * water", with a photo of a ski at speed: white sheets fanning off both sides of the hull from the bow back, falling
 * away behind it, and a trail of churned white water spreading out behind). Drawn each frame from where the ski is,
 * which way it heads and how fast, with no history kept, so a replay, a scrub back or an export draws it as live did.
 * Both are laid on the water the ski runs on (`WakeWater`: the face for the hurdles, flat water for the crew's ski).
 */
export const JET_SKI_WAKE={
 /** Its speed (m/s) for the full wake and spray; under `idle` there is none. */full:9,idle:1,
 /** The trail: seconds it lasts behind the ski (its length: this times the speed, up to `longest` m), its half width at
  * the stern (m), how fast its arms spread (m out each side per m behind) and how far the stern is behind the ski's
  * middle (m). */
 trail:{life:2.2,longest:24,stern:.5,spread:.17,behind:1.4},
 /** The spray: drops in flight at once; each one's seconds aloft; thrown out sideways and up (m/s, at full speed); the
  * share that is mist (bigger and softer), the drops' and the mist's size (m); the share thrown up off the stern instead
  * of the sides; and where along the hull the sheets leave it (m ahead of the middle, front to back) and how far out
  * to each side (m). */
 spray:{count:520,life:[.4,.8] as const,out:[1.6,3.4] as const,up:[2.2,4.4] as const,mist:.3,drop:[.07,.16] as const,
  cloud:[.12,.26] as const,stern:.08,from:[.3,-.8] as const,side:.45},
} as const;
/** A wake's look, as JET_SKI_WAKE's: the kook's board (wildlife-view.ts KOOK_WAKE) throws a smaller one. */
export interface WakeLook {full:number;idle:number;
 /** `opacity`: the foam's at its whitest (the ski's .62). */trail:{life:number;longest:number;stern:number;spread:number;behind:number;opacity?:number};
 spray:{count:number;life:readonly [number,number];out:readonly [number,number];up:readonly [number,number];mist:number;drop:readonly [number,number];
  cloud:readonly [number,number];stern:number;from:readonly [number,number];side:number}}

export interface JetSkiPose {
 /** The water under the ski's middle (the wave's frame), its way forward along the water and the water's up (unit). */
 at:T.Vector3;forward:T.Vector3;up:T.Vector3;
 /** m/s through the water (when stopped: the speed it had). */speed:number;
 /** How far it has run (m: any count that grows as it goes), so the trail's foam stays where it was laid on the water
  * (none: the clock times the speed). */travelled?:number;
 /** Seconds since it stopped (none: under way): no new spray, and the trail fades out. */stopped?:number;
}
/** The water `behind` m back along the ski's way and `across` m out to one side of it. */
export type WakeWater=(behind:number,across:number,out:T.Vector3)=>T.Vector3;

const STATIONS=28,COLUMNS=3;
const seed=(n:number)=>{const x=Math.sin(n*127.1+19.7)*43758.5453;return x-Math.floor(x);};
const lerp=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;
/** How much spray at this speed (0 under way slowly; past 1 over full speed). */
export const sprayAmount=(speed:number,look:WakeLook=JET_SKI_WAKE)=>T.MathUtils.clamp((speed-look.idle)/(look.full-look.idle),0,1.25);

export function createJetSkiWake(parent:T.Object3D,look:WakeLook=JET_SKI_WAKE){
 const group=new T.Group();group.name='Jet ski wake';parent.add(group);
 // The trail: a strip back along the ski's way, three columns across (its two arms and the middle).
 const geometry=new T.BufferGeometry(),positions=new Float32Array(STATIONS*COLUMNS*3),coords=new Float32Array(STATIONS*COLUMNS*2),shape=new Float32Array(STATIONS*COLUMNS*2);
 geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',new T.BufferAttribute(coords,2).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('wake',new T.BufferAttribute(shape,2).setUsage(T.DynamicDrawUsage));
 const index:number[]=[];
 for(let k=0;k<STATIONS-1;k++)for(let c=0;c<COLUMNS-1;c++){const a=k*COLUMNS+c,b=a+COLUMNS;index.push(a,b,a+1,a+1,b,b+1);}
 geometry.setIndex(index);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{effectLight,opacity:{value:look.trail.opacity??.62}},
  vertexShader:'attribute vec2 wake;varying vec2 vUv,vWake;void main(){vUv=uv;vWake=wake;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 effectLight;uniform float opacity;varying vec2 vUv,vWake;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){
  // uv: metres across (signed) and along the water the ski ran over; wake: the fade there and the half width.
  float a=abs(vUv.x),width=vWake.y;
  // Streaks stretched along its way, broken into patches: no cells or lace (white water, never a net on the sea), and
  // never one even white band.
  float s=noise(vec2(vUv.x*2.2,vUv.y*.16))*.6+noise(vec2(vUv.x*5.5,vUv.y*.42+7.))*.4,streak=smoothstep(.36,.82,s);
  float patches=smoothstep(.2,.7,noise(vec2(vUv.x*.9+3.,vUv.y*.08)));
  // The churned middle behind the pump, and the two arms where the side spray comes down, spreading.
  float wash=exp(-a*a/(.1+width*width*.05)),arm=(a-width*.8)/(.15+width*.08),arms=exp(-arm*arm);
  float foam=(wash*(.3+.7*streak)*(.5+.5*patches)+arms*streak*.6)*(1.-smoothstep(width*.84,width,a))*vWake.x;
  if(foam<.003)discard;
  gl_FragColor=vec4(effectLight*.94,min(1.,foam)*opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 // A transparent effect: never an opaque stand-in in a depth prepass.
 material.allowOverride=false;
 const trail=new T.Mesh(geometry,material);trail.name='Jet ski trail';trail.frustumCulled=false;trail.visible=false;group.add(trail);
 // The spray: the surfer's spray drops (surf-spray-material.ts), thrown off the hull's sides and its stern.
 const n=look.spray.count,sprayGeometry=new T.BufferGeometry();
 const at=new Float32Array(n*3),velocity=new Float32Array(n*3),strength=new Float32Array(n),radius=new Float32Array(n),mist=new Float32Array(n);
 for(const [name,array,size] of [['position',at,3],['velocity',velocity,3],['strength',strength,1],['radius',radius,1],['mist',mist,1]] as const)
  sprayGeometry.setAttribute(name,new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage));
 const spray=new T.Points(sprayGeometry,createSurfSprayMaterial());spray.name='Jet ski spray';spray.frustumCulled=false;spray.visible=false;sizeSurfSpray(spray);group.add(spray);
 const p=new T.Vector3(),q=new T.Vector3(),side=new T.Vector3(),lift=new T.Vector3(),v=new T.Vector3(),left=new T.Vector3();
 const trailNames=['position','uv','wake'],sprayNames=['position','velocity','strength','radius','mist'];
 // Flat water through the ski (its pose this frame).
 let now:JetSkiPose|undefined;
 const flat:WakeWater=(behind,across,out)=>out.copy(now!.at).addScaledVector(now!.forward,-behind).addScaledVector(left.crossVectors(now!.up,now!.forward).normalize(),across);
 function hide(){trail.visible=spray.visible=false;}
 return {
  group,
  /** Each frame: the ski as it is now on `water` (none: flat water through it), on `clock` (s, the clock it moves on). */
  update(clock:number,pose:JetSkiPose,water:WakeWater=flat){
   now=pose;
   const W=look,S=W.spray,R=W.trail,speed=Math.max(0,pose.speed),stopped=pose.stopped,k=sprayAmount(speed,look);
   if(k<=0||stopped!==undefined&&stopped>=R.life){hide();return;}
   const travelled=pose.travelled??clock*speed;
   // The trail: back from the stern, as long as it has run in its life; older foam fainter and spread wider.
   const length=Math.min(R.longest,speed*R.life);lift.copy(pose.up).multiplyScalar(.04);
   for(let s=0;s<STATIONS;s++){
    const off=length*(s/(STATIONS-1))**1.35,behind=R.behind+off,half=R.stern+off*R.spread,age=(stopped??0)+off/speed;
    const fade=Math.max(0,1-age/R.life)**2*Math.min(1,.2+off/.6)*Math.min(1,k*1.4);
    for(let c=0;c<COLUMNS;c++){
     const i=s*COLUMNS+c,across=(c-1)*half;water(behind,across,p).add(lift);
     positions[i*3]=p.x;positions[i*3+1]=p.y;positions[i*3+2]=p.z;coords[i*2]=across;coords[i*2+1]=travelled-behind;shape[i*2]=fade;shape[i*2+1]=half;
    }
   }
   for(const name of trailNames)geometry.getAttribute(name).needsUpdate=true;
   trail.visible=true;
   // The way out to its side, as the water lies (the face curves, so taken from the water itself).
   water(0,.5,side);side.sub(water(0,-.5,q)).normalize();
   for(let i=0;i<n;i++){
    const life=lerp(S.life,seed(i*3.1+1)),cycle=clock/life+seed(i*5.7+2),round=Math.floor(cycle),age=(cycle-round)*life;
    // Each throw of a drop its own: where on the hull, which side, how hard (so the sheets never repeat).
    const g1=seed(i*7.3+round*1.37+3),g2=seed(i*9.1+round*2.11+4),g3=seed(i*11.9+round*3.07+5),g4=seed(i*13.7+round*4.13+6);
    // Thrown since it stopped: none.
    if(stopped!==undefined&&age<stopped){strength[i]=0;continue;}
    const stern=seed(i+.5)<S.stern,way=stern?(g1-.5)*.6:g1<.5?-1:1,along=stern?-R.behind:lerp(S.from,g2);
    // Thrown from where the hull was then: it has run on since.
    const born=water(speed*(age-(stopped??0))-along,stern?way*.3:way*S.side,q);
    v.copy(side).multiplyScalar(way*(stern?.8:lerp(S.out,g3)*k));
    v.addScaledVector(pose.up,(stern?.5:1)*lerp(S.up,g4)*k*.6).y+=(stern?.5:1)*lerp(S.up,g4)*k*.4;
    v.addScaledVector(pose.forward,speed*(stern?-.25:.12));
    p.copy(born).addScaledVector(v,age);p.y-=4.9*age*age;
    // Back in the water: gone.
    if((p.x-born.x)*pose.up.x+(p.y-born.y)*pose.up.y+(p.z-born.z)*pose.up.z<-.02){strength[i]=0;continue;}
    const cloud=g4<S.mist,t=age/life;
    at[i*3]=p.x;at[i*3+1]=p.y;at[i*3+2]=p.z;velocity[i*3]=v.x;velocity[i*3+1]=v.y-9.8*age;velocity[i*3+2]=v.z;
    strength[i]=Math.min(1,k)*(1-t)**.8*(cloud?.3:.55+.45*g2);
    radius[i]=(cloud?lerp(S.cloud,g3):lerp(S.drop,g3))*(1+t*.8)*(stern?1.3:1);
    mist[i]=cloud?.7+.3*t:Math.min(1,t*.9);
   }
   for(const name of sprayNames)sprayGeometry.getAttribute(name).needsUpdate=true;
   spray.visible=true;
  },
  hide,
  dispose(){group.removeFromParent();geometry.dispose();material.dispose();sprayGeometry.dispose();(spray.material as T.Material).dispose();},
 };
}
export type JetSkiWake=ReturnType<typeof createJetSkiWake>;
