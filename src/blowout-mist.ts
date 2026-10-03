import * as T from 'three';

/**
 * The blowout plume: compressed air blasts spray out of the tube. A burst of
 * soft mist billows from behind the rider, races forward out of the barrel's
 * mouth and balloons up and seaward, hanging for a few seconds (reference:
 * Teahupoo blowouts, where the whole curl disappears in white).
 */
// Tuned to 3x the first pass (user: "amplify the mist factor by 3x").
const COUNT=2400,LIFE=[3,5.2] as const,MIST=1.6;
export function createBlowoutMist(){
 const geometry=new T.BufferGeometry();
 const pos=new Float32Array(COUNT*3),vel=new Float32Array(COUNT*3),age=new Float32Array(COUNT),life=new Float32Array(COUNT),size=new Float32Array(COUNT),alpha=new Float32Array(COUNT),grow=new Float32Array(COUNT);
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('pSize',new T.BufferAttribute(size,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('pAlpha',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale:{value:600},tint:{value:new T.Color(1,1,1)}},
  vertexShader:`attribute float pSize,pAlpha;uniform float scale;varying float vA;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vA=pAlpha;gl_PointSize=clamp(pSize*scale/max(.5,-mv.z),1.,1600.);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 tint;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.;if(r>1.)discard;float soft=(1.-r)*(1.-r);gl_FragColor=vec4(tint,vA*soft);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const points=new T.Points(geometry,material);points.name='Barrel blowout plume';points.frustumCulled=false;points.visible=false;points.renderOrder=6;
 let live=0,seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 const centre=new T.Vector3();let cloud=0,cloudAge=99;
 return {points,
  /** Fire a plume at the rider (world), mouth direction `forward` (world, unit), seaward `out` (world, unit). */
  burst(rider:T.Vector3,forward:T.Vector3,out:T.Vector3,strength=1){
   centre.copy(rider);cloudAge=0;cloud=strength;live=COUNT;points.visible=true;
   for(let i=0;i<COUNT;i++){
    // Born through the whole compressed tube behind the rider (reference:
    // Teahupoo blowouts fill the curl and erupt out of the mouth, climbing to
    // about twice the wave height and whiting out the frame for seconds).
    const back=-1-34*Math.pow(rnd(),.8),side=(rnd()-.35)*7,up=.3+5*rnd();
    pos[i*3]=rider.x+forward.x*back+out.x*side;pos[i*3+1]=rider.y+up;pos[i*3+2]=rider.z+forward.z*back+out.z*side;
    const sp=(20+25*rnd())*strength,lift=(3+8*rnd())*strength,spread=(rnd()-.25)*12*strength;
    vel[i*3]=forward.x*sp+out.x*spread;vel[i*3+1]=lift;vel[i*3+2]=forward.z*sp+out.z*spread;
    age[i]=-rnd()*.35;life[i]=LIFE[0]+(LIFE[1]-LIFE[0])*rnd();size[i]=(1.5+2.5*rnd())*MIST;grow[i]=(4+6*rnd())*MIST;alpha[i]=0;
   }
  },
  /** 0..1 how deep the camera sits in the plume (for a white-out). */
  density(camera:T.Vector3){
   if(cloudAge>5.5)return 0;
   const fade=Math.min(1,cloudAge/.6)*Math.max(0,1-Math.max(0,cloudAge-1.6)/3.9);
   const ahead=centre.distanceTo(camera);
   return cloud*fade*Math.max(0,1-Math.max(0,ahead-10)/45);
  },
  update(dt:number){
   if(!points.visible)return;cloudAge+=dt;
   let any=false;
   for(let i=0;i<live;i++){
    age[i]+=dt;const a=age[i];if(a<0){alpha[i]=0;any=true;continue;}
    if(a>life[i]){alpha[i]=0;continue;}any=true;
    // Drag slows the jet; the mist rises a little and spreads as it thins.
    // Drag slows the jet as it balloons; the plume keeps climbing like an eruption.
    const drag=Math.exp(-1.2*dt);vel[i*3]*=drag;vel[i*3+2]*=drag;vel[i*3+1]=vel[i*3+1]*Math.exp(-.6*dt)+.4*dt;
    pos[i*3]+=vel[i*3]*dt;pos[i*3+1]+=vel[i*3+1]*dt;pos[i*3+2]+=vel[i*3+2]*dt;
    const t=a/life[i];size[i]+=grow[i]*dt;alpha[i]=.6*Math.min(1,a/.12)*(1-t)*(1-t*.5);
   }
   if(!any){points.visible=false;live=0;}
   for(const k of ['position','pSize','pAlpha'])geometry.attributes[k].needsUpdate=true;
  },
  setLight(color:T.Color){material.uniforms.tint.value.copy(color);},
  dispose(){geometry.dispose();material.dispose();}};
}
