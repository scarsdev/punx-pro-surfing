/** Air gravity with game feel: a rocket out of the lip, a hang at the top, and
 * a fall that keeps accelerating. Gravity is strong while rising and falling,
 * and light (0.35 g) in a band around the apex (|vy| < 1.8 m/s): about a
 * second of hang on an ordinary air.
 *
 * Each air gets its own profile at launch: the launch speed is raised so the
 * apex matches the plain 9.81 m/s² arc, and the strong gravity is chosen so
 * the total airtime matches it too (about 3.5 g for an ordinary air, launched
 * ~1.8x faster; less for a towering super air). Tricks, carry and the peeling lip keep their timing;
 * only the shape of the flight changes. Tiny hops stay plain.
 * `scale` > 1 stretches airtime (super air) by weakening every band. */
export const AIR_G=9.81,AIR_G_HANG=.35*AIR_G,AIR_HANG_SPEED=1.8;
export interface AirProfile {strong:number;hang:number;/** |vy| below this hangs */band:number}
export const PLAIN_AIR:AirProfile={strong:AIR_G,hang:AIR_G,band:0};
/** The hang band grows with the air, so small airs are not over-shaped. */
const bandFor=(v0:number)=>Math.min(AIR_HANG_SPEED,.19*v0);

const hangHeight=(p:AirProfile)=>p.band**2/(2*p.hang);
/** Vertical launch speed reaching the same apex as `v0` under plain gravity. */
export function profiledLaunchSpeed(v0:number,p:AirProfile,scale=1){
 if(v0<=0)return v0;
 const height=v0*v0/(2*AIR_G/scale),hang=hangHeight(p)*scale;
 return height<=hang?Math.sqrt(2*p.hang/scale*height):Math.sqrt(2*p.strong/scale*(height-hang)+p.band**2);
}
const flightTime=(v0:number,p:AirProfile)=>{const v=profiledLaunchSpeed(v0,p);return v<=p.band?2*v/p.hang:2*(v-p.band)/p.strong+2*p.band/p.hang;};
/** The profile for a lip air launched at `v0` (plain-arc vertical speed). */
export function airProfile(v0:number):AirProfile{
 const target=2*v0/AIR_G,hang={strong:AIR_G,hang:AIR_G_HANG,band:bandFor(v0)};
 // Airtime falls as strong gravity rises; too small an air cannot fit a hang.
 let lo=AIR_G,hi=8*AIR_G;
 if(v0<=2||flightTime(v0,{...hang,strong:hi})>target)return PLAIN_AIR;
 for(let i=0;i<48;i++){const mid=(lo+hi)/2;if(flightTime(v0,{...hang,strong:mid})>target)lo=mid;else hi=mid;}
 return {...hang,strong:(lo+hi)/2};
}
export function airGravity(vy:number,p:AirProfile,scale=1){
 return (Math.abs(vy)<=p.band?p.hang:p.strong)/scale;
}
/** One step of the profile: exact within a band, splitting at band edges. */
export function stepAirVertical(y:number,vy:number,dt:number,p:AirProfile,scale=1):[number,number]{
 let left=dt;
 for(let guard=0;guard<4&&left>0;guard++){
  const g=airGravity(vy,p,scale);
  const edge=vy>p.band?p.band:vy>=-p.band?-p.band-1e-9:-Infinity;
  const toEdge=edge===-Infinity?Infinity:(vy-edge)/g,t=Math.min(left,Math.max(0,toEdge));
  y+=vy*t-.5*g*t*t;vy-=g*t;left-=t;
  if(t===0&&toEdge<=0)vy=Math.min(vy,edge);
 }
 return [y,vy];
}
/** Time until a body at vertical speed `vy` is `height` metres below where it is now. */
export function airTimeToDrop(vy:number,height:number,p:AirProfile,scale=1){
 let y=0,v=vy,t=0;
 for(let guard=0;guard<4;guard++){
  const g=airGravity(v,p,scale),edge=v>p.band?p.band:v>=-p.band?-p.band:-Infinity;
  const disc=v*v+2*g*(y+height),hit=disc>=0?(v+Math.sqrt(disc))/g:Infinity;
  const toEdge=edge===-Infinity?Infinity:Math.max(0,(v-edge)/g);
  if(hit<=toEdge)return t+hit;
  y+=v*toEdge-.5*g*toEdge*toEdge;v=edge-1e-9;t+=toEdge;
 }
 return t;
}
/** Apex height above launch for vertical speed `vy` (inverse of profiledLaunchSpeed). */
export function airApexHeight(vy:number,p:AirProfile,scale=1){
 if(vy<=0)return 0;
 const gh=p.hang/scale,gs=p.strong/scale;
 return vy<=p.band?vy*vy/(2*gh):(vy*vy-p.band**2)/(2*gs)+p.band**2/(2*gh);
}
