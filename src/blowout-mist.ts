import * as T from 'three';

/**
 * The blowout plume: compressed air blasts spray out of the tube. A burst of
 * soft mist billows from behind the rider, races forward out of the barrel's
 * mouth and balloons up and seaward, hanging for a few seconds (reference:
 * Teahupoo blowouts, where the whole curl disappears in white).
 */
// Tuned to 3x the first pass (user: "amplify the mist factor by 3x").
// Blowhole jet: a concentrated cylinder of spray forced out of the barrel's
// mouth for ~1.5 s, then it falls apart quickly.
const COUNT=8500,LIFE=[1.6,2.8] as const,MIST=3.2,EMIT=2.6;
export function createBlowoutMist(){
 const geometry=new T.BufferGeometry();
 const seedA=new Float32Array(COUNT);for(let i=0;i<COUNT;i++)seedA[i]=Math.random()*100;
 const pos=new Float32Array(COUNT*3),vel=new Float32Array(COUNT*3),age=new Float32Array(COUNT),life=new Float32Array(COUNT),size=new Float32Array(COUNT),alpha=new Float32Array(COUNT),grow=new Float32Array(COUNT);
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('pSize',new T.BufferAttribute(size,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('pAlpha',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('pSeed',new T.BufferAttribute(seedA,1));
 // Opaque with dithered coverage: the wave's see-through curtain refracts only
 // opaque objects, so a transparent plume inside the tube was invisible.
 const material=new T.ShaderMaterial({transparent:false,depthWrite:true,uniforms:{scale:{value:600},tint:{value:new T.Color(1,1,1)}},
  vertexShader:`attribute float pSize,pAlpha,pSeed;uniform float scale;varying float vA,vS;void main(){vS=pSeed;vec4 mv=modelViewMatrix*vec4(position,1.);vA=pAlpha;gl_PointSize=clamp(pSize*scale/max(.5,-mv.z),1.,1600.);gl_Position=projectionMatrix*mv;}`,
  // Spray, not cotton: each billow is broken into streaky droplet clumps
  // with a bright aerated core and ragged edges.
  fragmentShader:`uniform vec3 tint;varying float vA,vS;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.;if(r>1.)discard;
    vec2 q=gl_PointCoord*4.+vS;float f=n(q)*.5+n(q*2.3+7.)*.3+n(q*5.1-3.)*.2;
    float drops=smoothstep(.72,.9,n(gl_PointCoord*18.+vS*3.));
    float body=smoothstep(.25+.55*r,.95,f+.15)+drops*.6*(1.-r);
    float a=clamp(body,0.,1.)*(1.-r*r);
    // Solid spray core (a clean cut, no dither speckle); it shrinks as the
    // billow ages so the soft mist layer below takes over: spray fades to mist.
    if(vA*a*1.8<.55)discard;
    gl_FragColor=vec4(tint*(.82+.26*f),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const points=new T.Points(geometry,material);points.name='Barrel blowout plume';points.frustumCulled=false;points.visible=false;points.renderOrder=6;
 // Soft mist layer over the same billows: feathered, transparent, a little larger.
 const mistMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:material.uniforms,
  vertexShader:`attribute float pSize,pAlpha,pSeed;uniform float scale;varying float vA,vS;void main(){vS=pSeed;vec4 mv=modelViewMatrix*vec4(position,1.);vA=pAlpha;gl_PointSize=clamp(pSize*1.35*scale/max(.5,-mv.z),1.,1800.);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 tint;varying float vA,vS;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.;if(r>1.)discard;
    float f=n(gl_PointCoord*3.+vS)*.6+n(gl_PointCoord*7.-vS)*.4;
    float a=(1.-r)*(1.-r)*(.55+.45*f)*vA*.42;if(a<.004)discard;
    gl_FragColor=vec4(tint*(.9+.12*f),a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 const mist=new T.Points(geometry,mistMaterial);mist.name='Barrel blowout mist';mist.frustumCulled=false;mist.renderOrder=7;points.add(mist);
 let live=0,seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 const centre=new T.Vector3(),axisO=new T.Vector3(),axisF=new T.Vector3(),axisOut=new T.Vector3();let cloud=0,cloudAge=99,radius=2,mouth=6;const carry=new T.Vector3();
 const along=new Float32Array(COUNT);
 return {points,
  /** Fire a plume inside the tube. The tube is a cylinder of `tubeRadius` along
   * `forward` (world, unit, toward the mouth) centred `tubeRadius` above the
   * rider; `out` points seaward. Mist is held inside that cylinder and only
   * erupts and spreads once it passes the mouth, `mouthAhead` m past the rider. */
  burst(rider:T.Vector3,forward:T.Vector3,out:T.Vector3,strength=1,tubeRadius=2,mouthAhead=6,waveVelocity?:T.Vector3){
   // The barrel travels shoreward with the wave: the plume (and its tube) ride with it.
   carry.copy(waveVelocity??carry.set(0,0,0));
   radius=tubeRadius;mouth=mouthAhead;axisF.copy(forward).normalize();axisOut.copy(out).normalize();
   axisO.copy(rider).addScaledVector(T.Object3D.DEFAULT_UP,tubeRadius*.85);
   centre.copy(rider).addScaledVector(axisF,mouthAhead);cloudAge=0;cloud=strength;live=COUNT;points.visible=true;
   for(let i=0;i<COUNT;i++){
    // Born through the compressed tube behind (and around) the rider.
    const back=-1-30*Math.pow(rnd(),.8),ang=rnd()*Math.PI*2,rr=radius*Math.sqrt(rnd());
    const ox=Math.cos(ang)*rr,oy=Math.sin(ang)*rr*.85;
    pos[i*3]=axisO.x+axisF.x*back+axisOut.x*ox;pos[i*3+1]=axisO.y+oy;pos[i*3+2]=axisO.z+axisF.z*back+axisOut.z*ox;
    const sp=(40+22*rnd())*strength;
    vel[i*3]=axisF.x*sp;vel[i*3+1]=0;vel[i*3+2]=axisF.z*sp;
    age[i]=-rnd()*EMIT; // fed continuously through the blast
life[i]=LIFE[0]+(LIFE[1]-LIFE[0])*rnd();size[i]=(.5+.9*rnd())*MIST;grow[i]=(.8+1.4*rnd())*MIST;alpha[i]=0;along[i]=back;
   }
  },
  /** 0..1 white-out: only when the camera itself is inside the barrel's cylinder. */
  density(camera:T.Vector3){
   if(cloudAge>4.5)return 0;
   const rx=camera.x-axisO.x,ry=camera.y-axisO.y,rz=camera.z-axisO.z,al=rx*axisF.x+rz*axisF.z;
   if(al>mouth)return 0;
   const cr=Math.hypot(rx-axisF.x*al,ry,rz-axisF.z*al);if(cr>radius)return 0;
   const fade=Math.min(1,cloudAge/.3)*Math.max(0,1-Math.max(0,cloudAge-2.5)/1.8);
   return cloud*fade*(1-cr/radius);
  },
  update(dt:number){
   if(!points.visible)return;cloudAge+=dt;
   axisO.addScaledVector(carry,dt);centre.addScaledVector(carry,dt);
   let any=false;
   for(let i=0;i<live;i++){
    pos[i*3]+=carry.x*dt;pos[i*3+1]+=carry.y*dt;pos[i*3+2]+=carry.z*dt;
    age[i]+=dt;const a=age[i];if(a<0){alpha[i]=0;any=true;continue;}
    if(a>life[i]){alpha[i]=0;continue;}any=true;
    // Drag slows the jet; the mist rises a little and spreads as it thins.
    // Position relative to the tube axis: how far along, and the offset across it.
    const rx=pos[i*3]-axisO.x,ry=pos[i*3+1]-axisO.y,rz=pos[i*3+2]-axisO.z;
    const al=rx*axisF.x+rz*axisF.z,inside=al<mouth;
    if(inside){
     // Inside the cylinder: driven along the axis, walls hold it in.
     const cx=rx-axisF.x*al,cz=rz-axisF.z*al,cr=Math.hypot(cx,ry,cz);
     if(cr>radius*.95){const k=radius*.95/cr;pos[i*3]=axisO.x+axisF.x*al+cx*k;pos[i*3+1]=axisO.y+ry*k;pos[i*3+2]=axisO.z+axisF.z*al+cz*k;
      const vr=(vel[i*3]*cx+vel[i*3+1]*ry+vel[i*3+2]*cz)/cr;if(vr>0){vel[i*3]-=cx/cr*vr;vel[i*3+1]-=ry/cr*vr;vel[i*3+2]-=cz/cr*vr;}}
    }else{
     // Out of the mouth it stays a column: slight cone spread, gentle drag, no billowing lift.
     const drag=Math.exp(-3.5*dt);vel[i*3]*=drag;vel[i*3+2]*=drag;
     const cx=rx-axisF.x*al,cz=rz-axisF.z*al,cr=Math.hypot(cx,ry,cz)||1,spread=9*dt;
     vel[i*3]+=cx/cr*spread;vel[i*3+1]+=ry/cr*spread-1.2*dt;vel[i*3+2]+=cz/cr*spread;
    }
    pos[i*3]+=vel[i*3]*dt;pos[i*3+1]+=vel[i*3+1]*dt;pos[i*3+2]+=vel[i*3+2]*dt;
    if(inside)size[i]=Math.min(size[i],radius*1.6);
    const past=al-mouth;
    const t=a/life[i];size[i]+=grow[i]*dt;alpha[i]=Math.min(1,a/.05)*(1-t*t*t)*(past>0?Math.max(0,1-past/8):1);if(past>8){age[i]=life[i]+1;alpha[i]=0;}
   }
   if(!any){points.visible=false;live=0;}
   for(const k of ['position','pSize','pAlpha'])geometry.attributes[k].needsUpdate=true;
  },
  /** Dev: live particle count, bounds and mean size. */
  stats(){let n=0,sz=0;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<live;i++){if(alpha[i]<=.01)continue;n++;sz+=size[i];for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],pos[i*3+k]);hi[k]=Math.max(hi[k],pos[i*3+k]);}}return {n,meanSize:n?sz/n:0,lo,hi,visible:points.visible,axis:axisO.toArray(),fwd:axisF.toArray(),radius,mouth,scale:material.uniforms.scale.value};},
  setLight(color:T.Color){material.uniforms.tint.value.copy(color);},
  dispose(){geometry.dispose();material.dispose();mistMaterial.dispose();}};
}
