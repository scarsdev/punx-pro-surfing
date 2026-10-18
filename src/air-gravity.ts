/** Air gravity with game feel, and smooth: strong while the rider moves fast (a quick launch off the lip, a slam back
 * into the face), easing toward the apex so he slows to a stop, turns over and starts to fall gently, then pulls harder
 * the faster he falls. Gravity is a smooth function of vertical speed, `hang` at rest rising (smoothstep) to `strong`
 * at `band` m/s and beyond: no plateau and no switch point. (The user, Oct 19 2026: the old stepped profile, 0.35 g
 * inside |vy| < 1.8 m/s, "hang[s] there stationary almost at apex height" with a brake into it and a drop out of it;
 * Sep 30: the plain 9.81 m/s² lob was "like the moon".)
 *
 * Each air gets its own profile at launch: the launch speed is raised so the apex matches the plain 9.81 m/s² arc, and
 * the strong gravity is chosen so the total airtime matches it too (about 2.6 g at the ends of an ordinary air,
 * launched ~1.4x faster). Tricks, carry and the peeling lip keep their timing; only the shape of the flight changes.
 * Tiny hops stay plain. The rider's Air rating sets how floaty (the user, Oct 19 2026: "pro riders should get less time
 * in the air ... as they're more efficient. Learners should be more lofty and floaty as they need more time to learn"):
 * a learner's apex is softest, a pro's firmest, and a pro's whole flight quicker (rider-upgrades.ts airFloat,
 * airTimeScale). `scale` stretches airtime (> 1 the super air) or shortens it (< 1 a pro) by scaling the whole curve.
 *
 * Since gravity depends on vertical speed alone, each profile's flight is tabulated once: the height and the time from
 * a vertical speed up to the apex (H, T). Stepping, apex height, time to a drop and the launch speed are exact lookups. */
/** The pull at the apex: a learner's (floaty) and a pro's (firm). The pull is `strong` from AIR_BLEND x the plain launch
 * speed up. */
export const AIR_G=9.81,AIR_G_APEX_LEARNER=.5*AIR_G,AIR_G_APEX_PRO=.7*AIR_G,AIR_BLEND=1.1;
/** The blend never spans more than this (m/s): a towering super air eases over the top and speeds into the face like any
 * other, but comes in at ~1.25x the plain arc's speed, not an ordinary air's ~1.6x (30 m/s off a 4 s air). */
export const AIR_BAND_MAX=10;
export interface AirProfile {strong:number;/** gravity at the apex */hang:number;/** |vy| (m/s) where the pull is `strong` */band:number}
export const PLAIN_AIR:AirProfile={strong:AIR_G,hang:AIR_G,band:0};
const smoothstep=(t:number)=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
const gravityAt=(v:number,p:AirProfile)=>p.band>0?p.hang+(p.strong-p.hang)*smoothstep(Math.abs(v)/p.band):p.strong;

/** Height (H) and time (T) from vertical speed v up to the apex, sampled every DV m/s up to VMAX. */
const DV=.01,VMAX=80;
interface Table {H:Float64Array;T:Float64Array;dv:number}
const tables=new WeakMap<AirProfile,Table>();
function buildTable(p:AirProfile,dv=DV,vmax=VMAX):Table{
 const n=Math.ceil(vmax/dv),H=new Float64Array(n+1),T=new Float64Array(n+1);
 let gPrev=gravityAt(0,p);
 for(let i=1;i<=n;i++){const v=i*dv,g=gravityAt(v,p);H[i]=H[i-1]+(v/g+(v-dv)/gPrev)*dv/2;T[i]=T[i-1]+(1/g+1/gPrev)*dv/2;gPrev=g;}
 return {H,T,dv};
}
function table(p:AirProfile){let t=tables.get(p);if(!t){t=buildTable(p);tables.set(p,t);}return t;}
/** A table's height or time at speed |v| (beyond it, carried on at the strong pull). */
function at(t:Table,v:number,p:AirProfile,kind:'H'|'T'){
 const arr=t[kind],x=Math.abs(v)/t.dv,i=Math.floor(x),n=arr.length-1;
 if(i>=n){const vmax=n*t.dv,dv=Math.abs(v)-vmax;return kind==='H'?arr[n]+(vmax*dv+dv*dv/2)/p.strong:arr[n]+dv/p.strong;}
 return arr[i]+(arr[i+1]-arr[i])*(x-i);
}
/** The speed at which a table reaches `value` (monotone: binary search). */
function speedFor(t:Table,value:number,p:AirProfile,kind:'H'|'T'){
 const arr=t[kind],n=arr.length-1;
 if(value<=0)return 0;
 if(value>=arr[n]){const vmax=n*t.dv,rest=value-arr[n];return kind==='H'?Math.sqrt(vmax*vmax+2*p.strong*rest):vmax+p.strong*rest;}
 let lo=0,hi=n;while(hi-lo>1){const mid=(lo+hi)>>1;if(arr[mid]<value)lo=mid;else hi=mid;}
 return (lo+(value-arr[lo])/Math.max(1e-12,arr[hi]-arr[lo]))*t.dv;
}
const H=(v:number,p:AirProfile)=>at(table(p),v,p,'H'),T=(v:number,p:AirProfile)=>at(table(p),v,p,'T');
const speedAtHeight=(h:number,p:AirProfile)=>speedFor(table(p),h,p,'H'),speedAtTime=(t:number,p:AirProfile)=>speedFor(table(p),t,p,'T');

/** Vertical launch speed reaching the same apex as `v0` under plain gravity (at any `scale`: both stretch alike). */
export function profiledLaunchSpeed(v0:number,p:AirProfile,_scale=1){
 if(v0<=0)return v0;
 return speedAtHeight(v0*v0/(2*AIR_G),p);
}
/** The profile for a lip air launched at `v0` (plain-arc vertical speed); `float` 1 a learner's soft apex (the default),
 * 0 a pro's firm one (rider-upgrades.ts airFloat). */
export function airProfile(v0:number,float=1):AirProfile{
 if(v0<=2)return PLAIN_AIR;
 const target=2*v0/AIR_G,height=v0*v0/(2*AIR_G),band=Math.min(AIR_BLEND*v0,AIR_BAND_MAX),hang=AIR_G_APEX_PRO+(AIR_G_APEX_LEARNER-AIR_G_APEX_PRO)*Math.max(0,Math.min(1,float));
 // Airtime falls as the strong pull rises (a coarse table is plenty to solve for it).
 const airtime=(strong:number)=>{const p={strong,hang,band},t=buildTable(p,.05);return 2*at(t,speedFor(t,height,p,'H'),p,'T');};
 let lo=AIR_G,hi=8*AIR_G;
 if(airtime(lo)<target)return PLAIN_AIR;
 for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(airtime(mid)>target)lo=mid;else hi=mid;}
 return {strong:(lo+hi)/2,hang,band};
}
export function airGravity(vy:number,p:AirProfile,scale=1){return gravityAt(vy,p)/scale;}
/** One step of the profile, exact: the flight's clock runs from the apex (negative rising); height and speed are read
 * off the profile's table. */
export function stepAirVertical(y:number,vy:number,dt:number,p:AirProfile,scale=1):[number,number]{
 if(!(dt>0))return [y,vy];
 const tau=(vy>0?-T(vy,p):T(vy,p))*scale+dt;
 const v=tau<0?speedAtTime(-tau/scale,p):-speedAtTime(tau/scale,p);
 return [y+(H(vy,p)-H(v,p))*scale,v];
}
/** Time until a body at vertical speed `vy` is `height` metres below where it is now (on the way down). */
export function airTimeToDrop(vy:number,height:number,p:AirProfile,scale=1){
 const below=H(vy,p)*scale+height;// how far below the apex it ends
 if(below<0)return Infinity;
 const fall=T(speedAtHeight(below/scale,p),p)*scale;
 return vy>0?T(vy,p)*scale+fall:fall-T(vy,p)*scale;
}
/** Apex height above launch for vertical speed `vy` (inverse of profiledLaunchSpeed). */
export function airApexHeight(vy:number,p:AirProfile,scale=1){return vy<=0?0:H(vy,p)*scale;}
