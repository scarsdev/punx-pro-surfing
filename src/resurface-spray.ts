import * as T from 'three';
import {followLight} from './effect-light';

/**
 * The spray still coming down from the wave that just went over him, as the lens comes up out of the water after a
 * hold-down (the user, Nov 1 2026, with their clip of a lens surfacing behind a passing wave: "the mist and spray drops
 * still falling from the wave that just passed, the one he fell off, drifting down around him as he comes up"). Two
 * layers, as in the clip: fine drops raining down through the air around him and on out to the lens, drawn out by the
 * shutter into thin streaks and leaning seaward on the wind off the wave's back; and a veil of mist hanging over the
 * wave's back and drifting out over him, sinking as it thins. The veil is many large faint soft puffs that only ever read
 * as one (no clumps: the user dislikes cotton wool and cauliflowers in the water's white).
 * Drawn on the GPU from its age alone (each drop's fall in closed form): nothing is written per frame, and it's hidden,
 * not drawn, but for the few seconds after a surfacing.
 */
export const RESURFACE_SPRAY={
 /** How long it shows (s), fading out over the last `fade` s; it had been coming down `lead` s when the lens broke the
  * surface. */
 seconds:6.5,fade:2.2,lead:2.5,
 /** The drops, through what the lens sees: how many; the lens `lens` m out to sea of him (the hold-down's), the drops from
  * `near` to `far` m in front of it (crowded close, where they show), across as wide as its view there (`spread` m each
  * side a metre out) and from `up` m to as high as it sees (`rise` m a metre out), so they fall into view; when they
  * start (s after the lead: most of them early, the wave's spray thinning as it goes); their fall and their drift seaward
  * (m/s); the shutter (s: the streak each draws, long as in the clip); their width (m), and how much wider, softer, one
  * a metre from the lens shows (out of focus, m); how solid. All of it leans along the line on a cross wind (m/s, either
  * way): the clip's slanting rain. */
 lean:[.7,1.6] as const,
 drops:{count:1500,lens:3.4,near:.6,far:38,spread:.95,up:[1,2] as const,rise:.7,born:4.5,fall:[3,6.5] as const,drift:[.6,2.4] as const,
  shutter:.06,width:[.006,.015] as const,blur:.02,alpha:.7},
 /** The mist: how many puffs; across (m, as they start, growing to `grown` times); where they start (m shoreward of him:
  * the small low ones round him, the big ones over the wave's back; and up; along the line either side); when (s after
  * the lead); their drift seaward and sink (m/s); how solid each. */
 mist:{count:46,along:16,size:[3,14] as const,grown:1.7,shore:[-2,36] as const,up:[1.6,10] as const,born:2.5,drift:[.8,2] as const,
  sink:.3,alpha:.13},
} as const;

const between=(r:readonly [number,number],t:number)=>r[0]+(r[1]-r[0])*t;

export function createResurfaceSpray(random:()=>number=Math.random){
 const S=RESURFACE_SPRAY,D=S.drops,M=S.mist;
 const uniforms={uAge:{value:0},uFade:{value:1},uPixel:{value:.001},uOrigin:{value:new T.Vector3()},uAlong:{value:new T.Vector3(1,0,0)},
  uShore:{value:new T.Vector3(0,0,1)},uLean:{value:0}};
 const instanced=(count:number)=>{
  const quad=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry();g.index=quad.index;g.setAttribute('position',quad.getAttribute('position'));
  const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4),b=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  g.setAttribute('aPlace',a);g.setAttribute('aMove',b);g.instanceCount=0;quad.dispose();return {g,a,b};
 };
 // The drops: aPlace along, shoreward, height they start at, number; aMove when they start, fall, drift, width.
 const drops=instanced(D.count),mist=instanced(M.count);
 const dropMaterial=followLight(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...uniforms,uShutter:{value:D.shutter},uAlpha:{value:D.alpha},uBlur:{value:D.blur}},
  vertexShader:`attribute vec4 aPlace,aMove;uniform float uAge,uFade,uPixel,uShutter,uAlpha,uBlur,uLean;uniform vec3 uOrigin,uAlong,uShore;
  varying vec2 vUv;varying float vA;
  void main(){
   float t=uAge-aMove.x,h=aPlace.z-aMove.y*t;
   if(t<0.||h<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   vec3 vel=uAlong*uLean-uShore*aMove.z-vec3(0.,aMove.y,0.),p=uOrigin+uAlong*(aPlace.x+uLean*t)+uShore*(aPlace.y-aMove.z*t)+vec3(0.,h,0.);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   // A streak from where it was a shutter ago to where it is, at least a pixel wide (the thinner, the fainter); close to
   // the lens, out of focus: wider and softer.
   vec3 v=mat3(modelViewMatrix)*vel;float speed=length(v.xy),depth=max(.1,-mv.z),w=max(aMove.w+uBlur*max(0.,2.5-depth),uPixel*depth);
   vec2 along=speed>1e-4?v.xy/speed:vec2(0.,-1.),across=vec2(-along.y,along.x);
   mv.xyz-=v*uShutter*.5;mv.xy+=across*position.x*w+along*position.y*(speed*uShutter+w);
   vUv=position.xy*2.;
   // (In over a moment where it starts; never across the lens.)
   vA=uAlpha*uFade*aMove.w/w*smoothstep(0.,.15,t)*smoothstep(.35,.9,depth)*min(1.,h*4.);
   gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vUv;varying float vA;
  void main(){
   // Thin water: bright down its middle, soft at its sides and ends.
   float a=vA*(1.-smoothstep(.15,1.,abs(vUv.x)))*(1.-smoothstep(.55,1.,abs(vUv.y)));
   if(a<.003)discard;
   gl_FragColor=vec4(.93,.96,1.,a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 // The mist: aPlace along, shoreward, up, number; aMove when it starts, across (m), drift, how solid.
 const mistMaterial=followLight(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...uniforms,uGrown:{value:M.grown},uSink:{value:M.sink}},
  vertexShader:`attribute vec4 aPlace,aMove;uniform float uAge,uFade,uGrown,uSink,uLean;uniform vec3 uOrigin,uAlong,uShore;
  varying vec2 vUv;varying float vA,vSeed;
  void main(){
   float t=uAge-aMove.x;
   if(t<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
   float size=aMove.y*(1.+(uGrown-1.)*(1.-exp(-t/2.5)));
   // (Sinking, but never into the water: a puff's foot cut by the sea would draw a hard line.)
   vec3 p=uOrigin+uAlong*(aPlace.x+uLean*t)+uShore*(aPlace.y-aMove.z*t)+vec3(0.,max(aPlace.z-uSink*t,.45*size),0.);
   vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=position.xy*size;
   vUv=position.xy*2.;vSeed=aPlace.w;
   vA=aMove.w*uFade*smoothstep(0.,.8,t)*smoothstep(1.5,6.,-mv.z);
   gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vUv;varying float vA,vSeed;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){
   // Soft all through, a little uneven (wisps, never a ball's edge).
   float r=dot(vUv,vUv),a=vA*exp(-3.2*r)*(1.-smoothstep(.5,1.,r))*(.7+.6*n(vUv*1.7+vSeed*13.));
   if(a<.002)discard;
   gl_FragColor=vec4(.95,.97,1.,a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 dropMaterial.allowOverride=mistMaterial.allowOverride=false;
 const dropMesh=new T.Mesh(drops.g,dropMaterial),mistMesh=new T.Mesh(mist.g,mistMaterial);
 dropMesh.name='Resurface spray drops';mistMesh.name='Resurface spray mist';
 dropMesh.renderOrder=7;mistMesh.renderOrder=6;
 const group=new T.Group();group.name='Resurface spray';group.add(mistMesh,dropMesh);group.visible=false;
 for(const m of [dropMesh,mistMesh])m.frustumCulled=false;
 const size=new T.Vector2();
 dropMesh.onBeforeRender=(renderer,_s,camera)=>{const c=camera as T.PerspectiveCamera;renderer.getDrawingBufferSize(size);
  if(c.isPerspectiveCamera)uniforms.uPixel.value=2*Math.tan(c.fov*Math.PI/360)/Math.max(1,size.y);};
 let age=-1;
 return {group,
  /** Showing now (false: hidden and not drawn). */
  get active(){return age>=0;},
  /** Seconds since the lens came up (-1: not showing). */
  get age(){return age;},
  /** Readied for a surfacing soon (the hold-down has cut under): drawn with nothing in it, so its shaders are built now,
   * under a cut, not as the lens breaks the surface. */
  prepare(){if(age<0){drops.g.instanceCount=mist.g.instanceCount=0;group.visible=true;}},
  /** The lens has come up out of the water by him: `at` the water's surface where he is, `shore` toward the beach
   * (world; level), the spray then falling round him and drifting out to sea. */
  start(at:T.Vector3,shore:T.Vector3){
   uniforms.uOrigin.value.copy(at);uniforms.uShore.value.set(shore.x,0,shore.z).normalize();
   uniforms.uAlong.value.set(-uniforms.uShore.value.z,0,uniforms.uShore.value.x);uniforms.uLean.value=(random()<.5?-1:1)*between(S.lean,random());
   const p=drops.a.array as Float32Array,q=drops.b.array as Float32Array;
   for(let i=0;i<D.count;i++){
    const d=D.near+(D.far-D.near)*Math.pow(random(),1.8);
    p[i*4]=(random()*2-1)*(1+D.spread*d);p[i*4+1]=d-D.lens;p[i*4+2]=between(D.up,random())+D.rise*d*random();p[i*4+3]=random();
    q[i*4]=-S.lead+D.born*Math.pow(random(),1.7);q[i*4+1]=between(D.fall,random());q[i*4+2]=between(D.drift,random());q[i*4+3]=between(D.width,random());
   }
   const m=mist.a.array as Float32Array,n=mist.b.array as Float32Array;
   for(let i=0;i<M.count;i++){
    const far=random();
    // (Near him small and low, drifting down round him; out over the wave's back wide and high.)
    m[i*4]=(random()*2-1)*M.along;m[i*4+1]=between(M.shore,Math.pow(far,1.2));m[i*4+2]=between(M.up,far*.7+random()*.3);m[i*4+3]=random();
    n[i*4]=-S.lead+M.born*random();n[i*4+1]=between(M.size,far*.75+random()*.25);n[i*4+2]=between(M.drift,random());n[i*4+3]=M.alpha*(.6+.4*random());
   }
   for(const a of [drops.a,drops.b,mist.a,mist.b])a.needsUpdate=true;
   drops.g.instanceCount=D.count;mist.g.instanceCount=M.count;
   age=0;uniforms.uAge.value=0;uniforms.uFade.value=1;group.visible=true;
  },
  /** Where he is now (the water's surface by him, world): the spray falls round him as the water carries him in. */
  follow(at:T.Vector3){if(age>=0)uniforms.uOrigin.value.copy(at);},
  /** Advance by dt (s); hidden once it's over. */
  update(dt:number){
   if(age<0||!(dt>=0))return;
   age+=dt;
   if(age>=S.seconds){this.stop();return;}
   uniforms.uAge.value=age;uniforms.uFade.value=1-Math.max(0,Math.min(1,(age-(S.seconds-S.fade))/S.fade));
  },
  /** Gone (the next wave, a new ride). */
  stop(){if(age<0&&!group.visible)return;age=-1;group.visible=false;drops.g.instanceCount=mist.g.instanceCount=0;},
  dispose(){group.removeFromParent();drops.g.dispose();mist.g.dispose();dropMaterial.dispose();mistMaterial.dispose();},
 };
}
export type ResurfaceSpray=ReturnType<typeof createResurfaceSpray>;
