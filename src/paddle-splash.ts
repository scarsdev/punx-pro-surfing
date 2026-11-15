import * as T from 'three';
import {createSurfSprayMaterial,sizeSurfSpray} from './surf-spray-material';

/** Splashes off the paddle-in (user, Nov 4 2026: "splashes from kicks during the paddling" and "stroke splashes also";
 * in their Backdoor clip each kick throws white water up behind his feet). Thrown where a foot slaps down on a kick
 * (surf-paddle-pose.ts), where a hand goes in at the catch, and off the hand as it comes out by his hip. Each is a burst
 * of drops falling back under gravity and a little white water hanging over the spot, left behind as he paddles on.
 * Per kind: drops and mist puffs; how fast up, back (along the board, tail-ward) and to either side (m/s); drop size
 * and puff size (m); how long they last (s); how solid. */
export const PADDLE_SPLASH={
 kick:{drops:70,mist:10,up:[2.2,4.4] as const,back:[.2,1.2] as const,side:1,size:[.02,.055] as const,puff:[.09,.2] as const,life:[.6,1.15] as const,alpha:1},
 in:{drops:22,mist:3,up:[.7,1.8] as const,back:[-.3,.3] as const,side:.8,size:[.016,.036] as const,puff:[.06,.13] as const,life:[.4,.75] as const,alpha:1},
 out:{drops:24,mist:3,up:[1,2.4] as const,back:[.8,2.2] as const,side:.6,size:[.016,.036] as const,puff:[.06,.12] as const,life:[.45,.8] as const,alpha:1},
 /** Points in the pool (the oldest go first). */
 capacity:2048,
} as const;
export type PaddleSplashKind=keyof Omit<typeof PADDLE_SPLASH,'capacity'>;
const GRAVITY=9.81;
const between=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;

export function createPaddleSplash(random:()=>number=Math.random){
 const n=PADDLE_SPLASH.capacity,geometry=new T.BufferGeometry();
 const position=new Float32Array(n*3),velocity=new Float32Array(n*3),strength=new Float32Array(n),radius=new Float32Array(n),mist=new Float32Array(n);
 for(const [name,array,size] of [['position',position,3],['velocity',velocity,3],['strength',strength,1],['radius',radius,1],['mist',mist,1]] as const)
  geometry.setAttribute(name,new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage));
 const material=createSurfSprayMaterial(),mesh=new T.Points(geometry,material);
 mesh.name='Paddle splash';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=4;sizeSurfSpray(mesh);
 // Each point: when it was thrown (NaN: free), from where, how fast, how long it lasts, how solid, its size, falling or a puff.
 // (The ride's clock in doubles: rounded to a float a throw's time could land after the frame it was thrown in, and
 // it was dropped there as not yet thrown, kicks coming and going from one run to the next.)
 const born=new Float64Array(n).fill(NaN),from=new Float32Array(n*3),speed=new Float32Array(n*3),carried=new Float32Array(n*3),life=new Float32Array(n),solid=new Float32Array(n),size=new Float32Array(n),puff=new Uint8Array(n);
 const up=new T.Vector3(0,1,0),v=new T.Vector3(),p=new T.Vector3(),normal=new T.Vector3(),along=new T.Vector3(),across=new T.Vector3();
 let next=0,live=0,last=-Infinity;
 const reset=()=>{born.fill(NaN);strength.fill(0);live=0;mesh.visible=false;last=-Infinity;};
 return {mesh,
  /** How many points are in the air now. */
  get live(){return live;},
  /** A splash of `kind` thrown at `time` from `at` (the water's surface, in the mesh's parent's frame), `back` toward the
   * board's tail and `side` across it (unit, same frame; level), `scale` how hard (0..1), carried at `carry` (m/s) with
   * the water it came out of (a face lifting him at metres a second swallowed splashes left standing in the air), and
   * thrown off the water along `off`, its normal there (up on flat water; on a steep face, out of it: thrown straight
   * up and back toward the tail, a kick's water flew into the face behind him and was gone). The white water hangs
   * low, so it rides `foam` (default `carry`) instead: about the board's own motion, trailing off his feet (carried off
   * with the water on a face drawing it up and out to sea, it sank into the face and showed through it, a grey smear). */
  throw(kind:PaddleSplashKind,at:T.Vector3,back:T.Vector3,side:T.Vector3,scale:number,time:number,carry?:T.Vector3,off?:T.Vector3,foam?:T.Vector3){
   const S=PADDLE_SPLASH[kind];if(!(scale>.02))return;
   normal.copy(off??up).normalize();along.copy(back).addScaledVector(normal,-back.dot(normal)).normalize();across.crossVectors(normal,along).normalize();
   if(across.dot(side)<0)across.negate();
   for(let i=0;i<S.drops+S.mist;i++){
    const k=next;next=(next+1)%n;const isPuff=i>=S.drops,r=()=>random();
    const lift=between(S.up,r())*(isPuff?.5:1)*(.55+.45*scale),aft=between(S.back,r())*(isPuff?.4:1),spread=(r()*2-1)*S.side*(isPuff?.5:1);
    const rides=isPuff?foam??carry:carry;
    v.copy(normal).multiplyScalar(lift).addScaledVector(along,aft).addScaledVector(across,spread);if(rides)v.add(rides);
    p.copy(at).addScaledVector(across,(r()*2-1)*.06).addScaledVector(along,(r()*2-1)*.05).addScaledVector(normal,.01);
    p.toArray(from,k*3);v.toArray(speed,k*3);if(rides)rides.toArray(carried,k*3);else carried.fill(0,k*3,k*3+3);born[k]=time;life[k]=between(S.life,r())*(isPuff?.9:1);
    // (White water soft and thin, many small puffs never one ball: the user dislikes cotton wool in the water's white.)
    solid[k]=S.alpha*(.6+.4*scale)*(isPuff?.5:1)*(.7+.3*r());size[k]=isPuff?between(S.puff,r()):between(S.size,r());puff[k]=isPuff?1:0;
   }
  },
  /** World up in the mesh's parent's frame (the drops fall along it). */
  setUp(u:T.Vector3){up.copy(u).normalize();},
  /** Places every point for `time` (s, the ride's clock); a clock run back (a new ride) clears them. */
  update(time:number){
   if(time<last)reset();last=time;live=0;
   for(let k=0;k<n;k++){
    const t0=born[k];if(Number.isNaN(t0)){strength[k]=0;continue;}
    const age=time-t0;if(age<0||age>=life[k]){born[k]=NaN;strength[k]=0;continue;}
    live++;
    // Drops fly and fall; the white water of a puff hangs low, spreading and thinning, barely falling.
    // (The water's own motion, carried, isn't slowed: only a puff's throw is.)
    const g=puff[k]?GRAVITY*.12:GRAVITY,drag=puff[k]?Math.exp(-age*3):1;
    for(let j=0;j<3;j++){const c=carried[k*3+j],thrown=speed[k*3+j]-c,v0=c*age+thrown*(puff[k]?(1-drag)/3:age);position[k*3+j]=from[k*3+j]+v0-up.getComponent(j)*.5*g*age*age;velocity[k*3+j]=c+thrown*drag-up.getComponent(j)*g*age;}
    // (A drop back down in the water is gone: the water as carried on, not where it was thrown from, or every drop off
    // a board dropping down a swell went under at once.)
    let fall=0;for(let j=0;j<3;j++)fall+=up.getComponent(j)*(position[k*3+j]-from[k*3+j]-carried[k*3+j]*age);
    const under=puff[k]?1:T.MathUtils.smoothstep(fall,-.04,.01);
    // (White water thins out fast: left to spread and fade slowly it read as a grey smudge on the water.)
    strength[k]=solid[k]*T.MathUtils.smoothstep(age,0,.03)*Math.pow(1-age/life[k],puff[k]?1.25:.8)*under;
    radius[k]=size[k]*(puff[k]?1+age*1.1:1);mist[k]=puff[k];
   }
   mesh.visible=live>0;
   if(live>0)for(const a of Object.values(geometry.attributes))a.needsUpdate=true;
  },
  reset,
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();},
 };
}
export type PaddleSplash=ReturnType<typeof createPaddleSplash>;
