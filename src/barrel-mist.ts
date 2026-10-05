import * as T from 'three';

/** Nature mode: mist and fine spray blowing past you in the barrel. The tube's
 * collapse pushes air (and the spit) out toward the mouth faster than the
 * rider travels, so droplets overtake the lens and stream away toward the
 * exit, swirling with the throw. World-space particles in the tube around the
 * camera; droplets are drawn as short motion streaks, mist as soft puffs. */

export const MIST_BEHIND=5,MIST_AHEAD=16;
/** Spit speed (m/s, relative to the rider) for a barrel depth 0..1. */
export function spitSpeed(depth:number){return 3+9*Math.max(0,Math.min(1,depth));}
/** Fade near the volume's ends so particles never pop in or out of view. */
export function mistEdgeFade(along:number){
 const a=Math.max(0,Math.min(1,(along+MIST_BEHIND)/2)),b=Math.max(0,Math.min(1,(MIST_AHEAD-along)/5));return a*b;
}

export interface BarrelMistInput {
 /** 0..1 how much mist (0 hides it). */
 intensity:number;
 /** World direction along the tube toward the mouth (unit, horizontal). */
 axis:T.Vector3;
 /** A point on the tube's axis (world). */
 centre:T.Vector3;
 /** Tube radius (m). */
 radius:number;
 /** How deep in the barrel (0..1): more spit, faster. */
 depth:number;
 /** The wave's own travel (world m/s): the tube moves shoreward. */
 carry:T.Vector3;
 /** Light on the spray (scene sun/sky colour). */
 light?:T.Color;
 /** Drawing-buffer size in device pixels. */
 viewport:T.Vector2;
}

export function createBarrelMist(options:{drops?:number;puffs?:number;random?:()=>number}={}){
 const random=options.random??Math.random,drops=options.drops??1000,puffs=options.puffs??170,count=drops+puffs;
 const pos=new Float32Array(count*3),vel=new Float32Array(count*3),relVel=new Float32Array(count*3),size=new Float32Array(count),alpha=new Float32Array(count),seed=new Float32Array(count),kind=new Float32Array(count);
 const base=new Float32Array(count),age=new Float32Array(count),swirl=new Float32Array(count);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aVel',new T.BufferAttribute(relVel,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aSize',new T.BufferAttribute(size,1));
 geometry.setAttribute('aAlpha',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('aSeed',new T.BufferAttribute(seed,1));
 geometry.setAttribute('aKind',new T.BufferAttribute(kind,1));
 const uniforms={uScale:{value:600},uViewport:{value:new T.Vector2(1280,720)},uShutter:{value:1/60},uMaxPx:{value:260},uTint:{value:new T.Color(.86,.93,.97)},uIntensity:{value:0}};
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:`attribute vec3 aVel;attribute float aSize,aAlpha,aSeed,aKind;uniform float uScale,uShutter,uMaxPx,uIntensity;uniform vec2 uViewport;
   varying float vA,vKind,vSeed,vLen;varying vec2 vDir;
   void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);vec4 clip=projectionMatrix*mv;
    // Motion streak: where this droplet was a shutter-time ago, in pixels.
    vec4 prev=projectionMatrix*(modelViewMatrix*vec4(position-aVel*uShutter,1.));
    float depth=max(.05,-mv.z);
    vec2 a=clip.xy/max(.05,clip.w),b=prev.xy/max(.05,prev.w);
    vec2 px=(a-b)*.5*uViewport;
    float streak=aKind<.5?min(length(px),uMaxPx*.6):0.;
    float dotPx=aSize*uScale/depth;
    float s=clamp(max(dotPx,1.6)+streak,1.,uMaxPx);
    gl_PointSize=s;gl_Position=clip;
    vDir=streak>.5?normalize(px):vec2(1.,0.);vLen=streak/s;
    // Fade right at the lens and in the distance.
    float near=smoothstep(.12,.55,depth)*(aKind>.5?smoothstep(.8,2.2,depth):1.);
    vA=aAlpha*uIntensity*near*(dotPx<1.6&&aKind<.5?dotPx/1.6:1.);vKind=aKind;vSeed=aSeed;
   }`,
  fragmentShader:`uniform vec3 uTint;varying float vA,vKind,vSeed,vLen;varying vec2 vDir;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){
    vec2 p=gl_PointCoord-.5;p.y=-p.y;float a;
    if(vKind<.5){
     // Capsule along the streak: distance to a segment through the centre.
     float hl=vLen*.5;float t=clamp(dot(p,vDir),-hl,hl);float d=length(p-vDir*t);
     float r=max(.5-hl,.06);a=smoothstep(r,r*.35,d);a*=1.-vLen*.55;
    }else{
     float r=length(p)*2.;if(r>1.)discard;
     float f=n(gl_PointCoord*3.+vSeed)*.6+n(gl_PointCoord*7.-vSeed)*.4;
     a=(1.-r)*(1.-r)*(.5+.5*f);
    }
    a*=vA;if(a<.003)discard;
    gl_FragColor=vec4(uTint*(vKind<.5?1.08:.95),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
 const points=new T.Points(geometry,material);points.name='Barrel mist';points.frustumCulled=false;points.visible=false;points.renderOrder=8;
 let live=false,primed=false,level=0;
 const axis=new T.Vector3(1,0,0),centre=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(0,1,0),cam=new T.Vector3(),camPrev=new T.Vector3(),camVel=new T.Vector3(),tmp=new T.Vector3();
 let camAlong=0,radius=2.5;
 for(let i=0;i<count;i++){seed[i]=random()*100;kind[i]=i<drops?0:1;}

 /** Put particle i somewhere in the tube's air pocket, `along` metres from the camera. */
 function place(i:number,along:number){
  const ang=random()*Math.PI*2,r=radius*Math.sqrt(random())*(kind[i]?.85:.95);
  const ox=Math.cos(ang)*r,oy=Math.sin(ang)*r;
  pos[i*3]=centre.x+axis.x*(camAlong+along)+side.x*ox;pos[i*3+1]=centre.y+oy;pos[i*3+2]=centre.z+axis.z*(camAlong+along)+side.z*ox;
  if(kind[i]){size[i]=.6+1.3*random();base[i]=.1+.13*random();}else{size[i]=.006+.016*random();base[i]=.35+.5*random();}
  swirl[i]=(random()-.5)*1.2;age[i]=0;
 }
 return {points,
  /** Advance the mist. Pass intensity 0 when not in a barrel; it fades out. */
  update(dt:number,camera:T.PerspectiveCamera,input:BarrelMistInput){
   const target=Math.max(0,Math.min(1,input.intensity));
   level+=(target-level)*(1-Math.exp(-Math.max(0,dt)*(target>level?4:2.2)));
   uniforms.uIntensity.value=level;
   if(level<.01&&target===0){points.visible=false;live=false;primed=false;return;}
   points.visible=true;
   cam.copy(camera.position);
   if(dt>0&&primed){tmp.subVectors(cam,camPrev).divideScalar(dt);if(tmp.lengthSq()<50*50)camVel.lerp(tmp,1-Math.exp(-dt*6));}
   camPrev.copy(cam);
   axis.copy(input.axis).setY(0).normalize();side.crossVectors(up,axis).normalize();
   centre.copy(input.centre);radius=Math.max(1.2,Math.min(4.5,input.radius));
   camAlong=(cam.x-centre.x)*axis.x+(cam.z-centre.z)*axis.z;
   uniforms.uViewport.value.copy(input.viewport);
   uniforms.uScale.value=input.viewport.y/(2*Math.tan(camera.fov*Math.PI/360));
   uniforms.uMaxPx.value=Math.max(60,input.viewport.y*.32);
   if(input.light)uniforms.uTint.value.copy(input.light);
   if(!live||!primed){for(let i=0;i<count;i++){place(i,-MIST_BEHIND+random()*(MIST_BEHIND+MIST_AHEAD));age[i]=1;}live=true;primed=true;camVel.set(0,0,0);}
   if(dt<=0)return;
   // Air in the tube: the camera's own run along the axis plus the spit, with
   // the whole tube carried shoreward by the wave.
   const camAxial=camVel.x*axis.x+camVel.z*axis.z,spit=spitSpeed(input.depth);
   const k=Math.min(.1,dt),t=performance.now()*.001;
   for(let i=0;i<count;i++){
    const ix=i*3;
    const rx=pos[ix]-centre.x,ry=pos[ix+1]-centre.y,rz=pos[ix+2]-centre.z;
    const along=rx*axis.x+rz*axis.z-camAlong,acrossX=rx*side.x+rz*side.z;
    const flow=camAxial+spit*(kind[i]?.7:1)*(.75+.5*Math.sin(seed[i]));
    // Swirl round the axis (the throw spins the air), plus gentle turbulence.
    const w=(.6+swirl[i])*(1+input.depth),tx=-ry*w,ty=acrossX*w;
    const gust=Math.sin(t*1.7+seed[i])*.6;
    vel[ix]=axis.x*flow+side.x*(tx+gust)+input.carry.x;
    vel[ix+1]=ty+Math.cos(t*1.3+seed[i]*1.7)*.4-(kind[i]?0:.8);
    vel[ix+2]=axis.z*flow+side.z*(tx+gust)+input.carry.z;
    pos[ix]+=vel[ix]*k;pos[ix+1]+=vel[ix+1]*k;pos[ix+2]+=vel[ix+2]*k;
    relVel[ix]=vel[ix]-camVel.x;relVel[ix+1]=vel[ix+1]-camVel.y;relVel[ix+2]=vel[ix+2]-camVel.z;
    age[i]+=k;
    // Overtook the volume: recycle behind the camera (out of view); fell
    // behind: recycle far ahead, faded in.
    if(along>MIST_AHEAD)place(i,-MIST_BEHIND+random()*1.5);
    else if(along< -MIST_BEHIND)place(i,MIST_AHEAD-random()*3);
    const r=Math.hypot(acrossX,ry);
    if(r>radius*1.1){pos[ix]-=side.x*acrossX*.1;pos[ix+1]-=ry*.1;pos[ix+2]-=side.z*acrossX*.1;}
    alpha[i]=base[i]*mistEdgeFade(along)*Math.min(1,age[i]/.6);
   }
   geometry.attributes.position.needsUpdate=true;geometry.attributes.aVel.needsUpdate=true;geometry.attributes.aAlpha.needsUpdate=true;geometry.attributes.aSize.needsUpdate=true;
  },
  get status(){return {visible:points.visible,level,particles:count,radius};},
  dispose(){geometry.dispose();material.dispose();points.removeFromParent();},
 };
}
