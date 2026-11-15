/** Air gravity with game feel, and smooth: strong while the rider moves fast (a quick launch off the lip, a slam back
 * into the face), easing toward the apex so he slows to a stop, turns over and starts to fall gently, then pulls harder
 * the faster he falls. Gravity is a smooth function of vertical speed, `hang` at rest rising (smoothstep) to `strong`
 * at `band` m/s and beyond: no plateau and no switch point. (The user, Oct 19 2026: the old stepped profile, 0.35 g
 * inside |vy| < 1.8 m/s, "hang[s] there stationary almost at apex height" with a brake into it and a drop out of it;
 * Sep 30: the plain 9.81 m/s² lob was "like the moon".)
 *
 * Each air gets its own profile at launch: the launch speed is raised so the apex matches the plain 9.81 m/s² arc, and
 * the strong gravity is chosen so the total airtime matches it too (an ordinary learner's air: about 3.3 g out of the
 * lip, launched ~1.6x faster; 0.45 g over the top; a steady 2 g down, landing ~1.4x faster). Tricks, carry and the peeling lip keep their timing; only the shape of the flight changes.
 * Tiny hops stay plain. The rider's Air rating sets how floaty (the user, Oct 19 2026: "pro riders should get less time
 * in the air ... as they're more efficient. Learners should be more lofty and floaty as they need more time to learn"):
 * a learner's apex is softest, a pro's firmest, and a pro's whole flight quicker (rider-upgrades.ts airFloat,
 * airTimeScale). `scale` stretches airtime (> 1 the super air) or shortens it (< 1 a pro) by scaling the whole curve.
 *
 * The fall is heavier than a plain lob (the user, Nov 1 2026: "too lofty like our gravity fall back to the wave isn't
 * real or heavy and fast enough"), but honest: past a short soft zone over the top it settles into a steady AIR_FALL_G
 * and holds it to the face, the way a skater drops back to the concrete. The solve for the plain arc's airtime gives
 * the launch and the top what the fall saves; the hang itself is the air clock's (surf-carve-time.ts airPeak).
 *
 * Since gravity depends on vertical speed (and which way he moves) alone, each profile's rise and fall are tabulated
 * once: the height and the time from a vertical speed to the apex (H, T). Stepping, apex height, time to a drop and the
 * launch and landing speeds are exact lookups. */
/** The pull at the apex: a learner's (floaty) and a pro's (firm). The pull is `strong` from AIR_BLEND x the plain launch
 * speed up. */
export const AIR_G=9.81,AIR_G_APEX_LEARNER=.45*AIR_G,AIR_G_APEX_PRO=.55*AIR_G,AIR_BLEND=1.1;
/** The blend never spans more than this (m/s): a towering super air eases over the top and speeds into the face like any
 * other, but comes in at ~1.25x the plain arc's speed, not an ordinary air's ~1.6x (30 m/s off a 4 s air). */
export const AIR_BAND_MAX=14;
export interface AirProfile {strong:number;/** gravity at the apex */hang:number;/** |vy| (m/s) where the pull is `strong` */band:number;
 /** The fall's strong pull, times `strong` (1: the fall mirrors the rise). */fall?:number;
 /** The fall's soft zone past the apex, a share of `band`. */delay?:number;
 /** A steady pull on the way down (m/s²) in place of `fall`: reached AIR_FALL_BLEND m/s past the soft zone. */fallPull?:number}
export const PLAIN_AIR:AirProfile={strong:AIR_G,hang:AIR_G,band:0};
const smoothstep=(t:number)=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x);};
/** The pull rising (v > 0) or falling at speed v. */
/** How far past the apex (a share of the blend's speed) the fall keeps the apex's soft pull before it builds (the user,
 * Nov 1 2026: "delaying the fall back down later"): he floats on over the top, then the slam takes him. */
export const AIR_FALL_DELAY=.05;
/** The fall's steady pull (g) and how quickly past the soft zone it gets there (m/s): a heavy, honest fall (the user,
 * Nov 1 2026, of a pull that built to ~20 g at touchdown: "too much like a magnetic pull ... All we are trying to do is
 * mimic skate 4's gravity to realistic skater slam back to the concrete after an air"). */
export const AIR_FALL_G=2,AIR_FALL_BLEND=3;
/** The steady pull on the way down: what the fall settles into within AIR_FALL_BLEND m/s once past the apex's soft zone. */
const fallPullOf=(p:AirProfile)=>p.fallPull??p.strong*(p.fall??1);
const gravityAt=(v:number,p:AirProfile)=>{
 if(v>=0||p.fallPull===undefined){
  const strong=v<0?p.strong*(p.fall??1):p.strong;if(!(p.band>0))return strong;
  const x=Math.abs(v)/p.band,d=v<0?(p.delay??0):0;
  return p.hang+(strong-p.hang)*smoothstep(d>0?(x-d)/(1-d):x);
 }
 const soft=(p.delay??0)*p.band;
 return p.hang+(p.fallPull-p.hang)*smoothstep((-v-soft)/AIR_FALL_BLEND);
};

/** Height (H) and time (T) from vertical speed v up to the apex, sampled every DV m/s up to VMAX. */
const DV=.01,VMAX=80;
/** One way's table (`strong` its strong pull, for speeds past the table). */
interface Table {H:Float64Array;T:Float64Array;dv:number;strong:number}
const tables=new WeakMap<AirProfile,{rise:Table;fall:Table}>();
function buildTable(p:AirProfile,sign:1|-1,dv=DV,vmax=VMAX):Table{
 const n=Math.ceil(vmax/dv),H=new Float64Array(n+1),T=new Float64Array(n+1);
 let gPrev=gravityAt(0,p);
 for(let i=1;i<=n;i++){const v=i*dv,g=gravityAt(sign*v,p);H[i]=H[i-1]+(v/g+(v-dv)/gPrev)*dv/2;T[i]=T[i-1]+(1/g+1/gPrev)*dv/2;gPrev=g;}
 return {H,T,dv,strong:sign>0?p.strong:fallPullOf(p)};
}
function tablesOf(p:AirProfile){let t=tables.get(p);if(!t){t={rise:buildTable(p,1),fall:buildTable(p,-1)};tables.set(p,t);}return t;}
/** A table's height or time at speed |v| (beyond it, carried on at the strong pull). */
function at(t:Table,v:number,kind:'H'|'T'){
 const arr=t[kind],x=Math.abs(v)/t.dv,i=Math.floor(x),n=arr.length-1;
 if(i>=n){const vmax=n*t.dv,dv=Math.abs(v)-vmax;return kind==='H'?arr[n]+(vmax*dv+dv*dv/2)/t.strong:arr[n]+dv/t.strong;}
 return arr[i]+(arr[i+1]-arr[i])*(x-i);
}
/** The speed at which a table reaches `value` (monotone: binary search). */
function speedFor(t:Table,value:number,kind:'H'|'T'){
 const arr=t[kind],n=arr.length-1;
 if(value<=0)return 0;
 if(value>=arr[n]){const vmax=n*t.dv,rest=value-arr[n];return kind==='H'?Math.sqrt(vmax*vmax+2*t.strong*rest):vmax+t.strong*rest;}
 let lo=0,hi=n;while(hi-lo>1){const mid=(lo+hi)>>1;if(arr[mid]<value)lo=mid;else hi=mid;}
 return (lo+(value-arr[lo])/Math.max(1e-12,arr[hi]-arr[lo]))*t.dv;
}
/** Height and time between vertical speed v (rising > 0, falling < 0) and the apex. */
const way=(v:number,p:AirProfile)=>v<0?tablesOf(p).fall:tablesOf(p).rise;
const H=(v:number,p:AirProfile)=>at(way(v,p),v,'H'),T=(v:number,p:AirProfile)=>at(way(v,p),v,'T');
/** The speed (unsigned) `h` metres or `t` seconds from the apex, rising or falling. */
const speedAtHeight=(h:number,p:AirProfile,falling:boolean)=>speedFor(falling?tablesOf(p).fall:tablesOf(p).rise,h,'H');
const speedAtTime=(t:number,p:AirProfile,falling:boolean)=>speedFor(falling?tablesOf(p).fall:tablesOf(p).rise,t,'T');

/** Vertical launch speed reaching the same apex as `v0` under plain gravity (at any `scale`: both stretch alike). */
export function profiledLaunchSpeed(v0:number,p:AirProfile,_scale=1){
 if(v0<=0)return v0;
 return speedAtHeight(v0*v0/(2*AIR_G),p,false);
}
/** How fast (m/s, downward) that air comes back through its launch height: the plain arc's `v0` times the slam. */
export function profiledLandingSpeed(v0:number,p:AirProfile){
 if(v0<=0)return Math.abs(v0);
 return speedAtHeight(v0*v0/(2*AIR_G),p,true);
}
/** The profile for a lip air launched at `v0` (plain-arc vertical speed); `float` 1 a learner's soft apex (the default),
 * 0 a pro's firm one (rider-upgrades.ts airFloat). */
export function airProfile(v0:number,float=1):AirProfile{
 if(v0<=2)return PLAIN_AIR;
 const target=2*v0/AIR_G,height=v0*v0/(2*AIR_G),band=Math.min(AIR_BLEND*v0,AIR_BAND_MAX),hang=AIR_G_APEX_PRO+(AIR_G_APEX_LEARNER-AIR_G_APEX_PRO)*Math.max(0,Math.min(1,float));
 // Airtime falls as the strong pull rises (a coarse table is plenty to solve for it).
 const airtime=(strong:number)=>{const p={strong,hang,band,delay:AIR_FALL_DELAY,fallPull:AIR_FALL_G*AIR_G},up=buildTable(p,1,.05),down=buildTable(p,-1,.05);return at(up,speedFor(up,height,'H'),'T')+at(down,speedFor(down,height,'H'),'T');};
 let lo=.4*AIR_G,hi=20*AIR_G;
 if(airtime(lo)<target)return PLAIN_AIR;
 for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(airtime(mid)>target)lo=mid;else hi=mid;}
 return {strong:(lo+hi)/2,hang,band,delay:AIR_FALL_DELAY,fallPull:AIR_FALL_G*AIR_G};
}
export function airGravity(vy:number,p:AirProfile,scale=1){return gravityAt(vy,p)/scale;}
/** One step of the profile, exact: the flight's clock runs from the apex (negative rising); height and speed are read
 * off the profile's table. */
export function stepAirVertical(y:number,vy:number,dt:number,p:AirProfile,scale=1):[number,number]{
 if(!(dt>0))return [y,vy];
 const tau=(vy>0?-T(vy,p):T(vy,p))*scale+dt;
 const v=tau<0?speedAtTime(-tau/scale,p,false):-speedAtTime(tau/scale,p,true);
 return [y+(H(vy,p)-H(v,p))*scale,v];
}
/** Time until a body at vertical speed `vy` is `height` metres below where it is now (on the way down). */
export function airTimeToDrop(vy:number,height:number,p:AirProfile,scale=1){
 const below=H(vy,p)*scale+height;// how far below the apex it ends
 if(below<0)return Infinity;
 const fall=T(-speedAtHeight(below/scale,p,true),p)*scale;
 return vy>0?T(vy,p)*scale+fall:fall-T(vy,p)*scale;
}
/** Apex height above launch for vertical speed `vy` (inverse of profiledLaunchSpeed). */
export function airApexHeight(vy:number,p:AirProfile,scale=1){return vy<=0?0:H(vy,p)*scale;}
