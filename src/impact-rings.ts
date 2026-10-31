import * as THREE from 'three';

/** Ripple rings where something hits the water: a landing, a wipeout, a whale or orca breaching, the kayakers'
 * drenching. After Ultra-Water (MIT, github.com/Humpalumps/Ultra-Water; THIRD_PARTY_NOTICES/ultra-water.md):
 *  - a point impulse's Cauchy-Poisson waves: by stationary phase those at radius r, t seconds on, have wavenumber
 *    k = g t²/(4r²) and phase k r, so the long ones race ahead and the short ones trail inside;
 *  - a splash of size L excites them as ~(kL)² exp(-(kL)²), and k is held under what the pixel resolves.
 * Measured along the surface's own tangent plane, so the rings stay round on a steep face. Normals only, in
 * Clearwater's shading (models B-E: the wave, and the sea around it). */
export const IMPACT_RINGS={slots:8,life:6,fade:1.5};
export type ImpactKind='landing'|'wipeout'|'breach'|'spray';
/** Each kind's splash size L (m) and wave height (m); an impact's strength 0-1 scales the height. L sets the waves
 * it makes (strongest near k = 1/L): the board's and body's splash rings a metre or two long, steepest close in
 * (slope ~ height/(L+r), ~.3 a metre out for a landing); a whale's whole splash at L 3.5 m made only 20 m swells no
 * one could see, and slopes of .1 were lost in the chop. */
export const IMPACT_LOOK:Record<ImpactKind,{size:number;height:number}>={
 landing:{size:.25,height:.3},wipeout:{size:.35,height:.4},breach:{size:1.6,height:1},spray:{size:.18,height:.08}};

export function impactRingUniforms(){
 return {cwImpacts:{value:Array.from({length:IMPACT_RINGS.slots},()=>new THREE.Vector4())},
  cwImpactLook:{value:Array.from({length:IMPACT_RINGS.slots},()=>new THREE.Vector2())},cwImpactCount:{value:0}};
}
export type ImpactRingUniforms=ReturnType<typeof impactRingUniforms>;

/** The rings' height at radius r (m), t seconds after an impact of size L and height h; CPU twin of the GLSL. */
export function impactHeight(r:number,t:number,L:number,h:number,kMax=Infinity){
 const k=9.81*t*t/(4*r*r),kl2=k*k*L*L;
 return h*2.72*kl2*Math.exp(-kl2-(k*k)/(kMax*kMax)-.12*t)*L/(L+r)*Math.cos(k*r);
}

export function createImpactRings(u:ImpactRingUniforms){
 const slots=Array.from({length:IMPACT_RINGS.slots},()=>({at:new THREE.Vector3(),start:-Infinity,size:0,height:0}));
 let next=0;
 return {
  /** An impact at world `at` (the oldest ring makes way); `now` on the game's clock, so rings hold while paused. */
  add(at:THREE.Vector3,kind:ImpactKind,now:number,strength=1){
   const s=slots[next];next=(next+1)%slots.length;
   s.at.copy(at);s.start=now;s.size=IMPACT_LOOK[kind].size;s.height=IMPACT_LOOK[kind].height*THREE.MathUtils.clamp(strength,0,1);
  },
  update(now:number){
   let live=0;
   slots.forEach((s,i)=>{
    const age=now-s.start,on=age>=0&&age<IMPACT_RINGS.life,fade=on?Math.min(1,(IMPACT_RINGS.life-age)/IMPACT_RINGS.fade):0;
    u.cwImpacts.value[i].set(s.at.x,s.at.y,s.at.z,Math.max(0,age));u.cwImpactLook.value[i].set(s.size,s.height*fade);
    if(on&&s.height>0)live++;
   });
   u.cwImpactCount.value=live;
  },
  clear(){for(const s of slots)s.start=-Infinity;next=0;u.cwImpactCount.value=0;},
  get live(){return u.cwImpactCount.value;},
 };
}

export const IMPACT_RINGS_GLSL=`
uniform vec4 cwImpacts[${IMPACT_RINGS.slots}];uniform vec2 cwImpactLook[${IMPACT_RINGS.slots}];uniform float cwImpactCount;
// Slope (world, along the surface) of the impact rings at P on a surface of normal N; kMax the finest wavenumber
// the pixel resolves (impact-rings.ts).
vec3 cwImpactSlope(vec3 P,vec3 N,float kMax){
 vec3 g=vec3(0.);
 for(int i=0;i<${IMPACT_RINGS.slots};i++){
  vec2 look=cwImpactLook[i];
  if(look.y<=0.)continue;
  vec4 e=cwImpacts[i];vec3 d=P-e.xyz;d-=N*dot(d,N);
  float r=length(d)+1e-3,L=look.x,t=e.w,k=9.81*t*t/(4.*r*r),kl2=k*k*L*L;
  float amp=look.y*2.72*kl2*exp(-kl2-k*k/(kMax*kMax)-.12*t)*L/(L+r);
  g-=d/r*(amp*k*sin(k*r));
 }
 return g;
}
`;
