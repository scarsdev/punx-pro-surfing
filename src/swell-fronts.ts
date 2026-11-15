/** Swell fronts over a seabed (the user, Oct 25 2026, of Angourie: "Swell liens must all come from ONE direction (in our
 * case the SE) and THEN they refract as they bend around the headlands"; "make sure you are using natures curves as per
 * the references i gave you on the maths behind refractionary curves": swell lines wrapping two islands, and long-period
 * swell over an undersea ridge). A straight swell from the sea is advanced over the depth at linear wave theory's speed
 * (the dispersion relation, w^2 = g k tanh(k h): a wave's speed is tanh(k h) of deep water's), as a travel-time field
 * (the eikonal |grad T| = 1/c, by fast sweeping). Its lines are that field's level sets: straight where the bottom is
 * even, bending where it shoals, wrapping round a point into the bays either side. Land is a wall the front goes round.
 *
 * The field is read back per column as a table: for a straight line that has come `base` m (wave-local z: where it would
 * be with no seabed), where the bent line is at that x. Out on the open floor the two are the same. */
export const SWELL_FRONTS={
 /** Grid cell (m), sweeps of the solver, the shallowest water (m) the front crosses (shallower is the shore). */
 cell:5,sweeps:4,shallowest:.3,
 /** A line is slowed no more than over this depth (m): a swell has broken by then, and slowed on to a standstill at the
  * rock its lines ran together into one (the user, Oct 25 2026: "close to the headland your swell lines get very messy
  * - keep them clean and seperated"). */
 slowest:9,
 /** How far out to sea (m) the straight front starts, past the nearest shore. */
 seaward:900,
 /** Where two fronts meet (a line wrapping in along a point's side and one running into the bay beyond) the first to
  * arrive turns in a sharp V, right up to the rock; a real swell spreads it over a wavelength or so. The travel time is
  * softened over the water by a gaussian this wide (m) before the lines are read off it (the user, Oct 25 2026: "we
  * still have one more agressive v shaped swell ridge that hasnt been smooted ... around middle of the break quite close
  * to the rocks"). */
 soften:12,
 /** How far off the land (m) a line breaks: when it gets there, per column (SwellFronts.breakBase; break-profile.ts
  * peels the ride's curl along it). The user, Oct 25 2026, of Angourie's curl: "it should stay within 28m of the racks
  * never above 30m"; "adjust peel speed to make it work"; "it can be slow peeling and just slowly bend around the
  * headland". */
 breakOff:28,
 /** Closer in from the takeoff along the rock of the point's flank (the ride's x up to `until` m), easing back out to
  * `breakOff` over `ease` m before the bay, so the closeout at Point Beach stays (the user, Oct 25 2026, of their clips
  * from the rocks at the tip: "note how close the waves were breaking out at the tip of the point"; "bring the curl in
  * to about 18 m off the rocks at the tip and along the north flank"). */
 breakNear:{off:18,until:140,ease:60} as {off:number;until:number;ease:number}|undefined,
 /** The sea floor the swell feels. The scene's seabed is laid for the breaking wave's look; out past the shallows it is a
  * flat stand-in for the open sea, as deep beside a headland as out at sea (the lines came past it straight), and its
  * sand flats in the bays held the lines back far out (the curl ran on across the bay in water too deep to break). So,
  * as the user laid it out (Oct 25 2026: "pretend the point is deep water any further away from the headland than 80m at
  * a tapered from the headland rate of shallowness so it gradually gets deeper and deeper the further you get away from
  * the rocks along the headland"): `deep` m beyond `reach` m from land, shoaling in toward every shore as
  * (distance / reach)^`power`. The scene's seabed only marks the land. Shoaling over 80 m, steepest at the rock, the
  * lines ran straight in and turned in sharp elbows at the rock ("We are refracting the swells but only for small
  * meterage and then the infamous straight lines are still there whereas they should be refracting less aggressively
  * than we do now closest to the headlands and more agressively on the straight outside swell ines"; "those sharp points
  * need to be removed"): an even slope over 300 m, and `slowest` 6 m, bends them from well out and gently at the rock. */
 floor:{deep:30,reach:300,power:1},
 /** Over how many metres the bending fades out toward the grid's ends along the line. */
 fade:100,
 /** How much further than the area is deep (m) a line is followed, for bays it crosses slowly (the user, Oct 25 2026:
  * "thsoe swell lines need to continue to the beach both sides of the headland"). */
 beyond:2000,
 /** Where two fronts bent over a seabed ridge meet they cross in a sharp V (the user: "whyisthere still a ridge in the
  * midddle"), which a real swell spreads out along itself; out at sea the bending is evened along the line (gaussian,
  * m), easing to none from `far` to `near` m off the shore, so a line's run in along the rocks is as solved. */
 even:{sigma:50,near:40,far:150,
  /** And everywhere still at sea, a light evening (m) of the grid's steps and corners, eased off over the last `shore` m
   * to the land: right up to it, the line was evened and the stretch already on the rock was not, a step where they met
   * (the user, Oct 25 2026: "the swell lines near the rocks are totally different and incorrectly amde"). */
  close:25,shore:30},
};
const G=9.81,clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
/** How far off the land a line breaks at the ride's x (SWELL_FRONTS breakOff, breakNear). */
export function breakOffAt(o:typeof SWELL_FRONTS,x:number){
 const n=o.breakNear;if(!n)return o.breakOff;const u=clamp((x-n.until)/n.ease,0,1);return n.off+(o.breakOff-n.off)*u*u*(3-2*u);
}
/** A wave's speed over depth `h` (m) as a share of deep water's: tanh(k h), k from the dispersion relation. */
export function depthSpeedShare(h:number,period:number){
 if(!(h>0))return 0;
 const w=2*Math.PI/period;let k=w*w/G;
 for(let i=0;i<40;i++)k=w*w/(G*Math.tanh(k*h));
 return Math.tanh(k*h);
}
export interface SwellFronts {
 /** Columns: x0 + i*step, i < nx. Bases: b0 + j*bstep, j < nb. `z[i*nb+j]`: the bent line's z for that base. */
 x0:number;step:number;nx:number;b0:number;bstep:number;nb:number;z:Float32Array;
 /** Per column, how fast (a share of the base's metres) a line goes on past the table. */
 beyond:Float32Array;
 /** Per column, the most the bending moves a line still at sea seaward (negative) and shoreward (m). */
 low:Float32Array;high:Float32Array;
 /** Per column, the base at which the line first comes within `breakOff` m of land (breakOffAt; NaN: never). */
 breakBase:Float32Array;
 /** And at `breakOff` all along, without `breakNear` (the same array when there is none): the peel's clock past the
  * tip eases back onto the one it keeps from these (break-profile.ts peelOnFronts). */
 breakBaseFar:Float32Array;
 /** The same over the whole table. */
 least:number;most:number;
}
/** Solves a swell of `period` s over the seabed `depth(x, z)` (water depth, m; undefined: no data, taken as the open
 * floor; <= `shallowest`: land) on the wave-local area x0..x1, z0..z1, the swell coming from -z. */
export function solveSwellFronts(depth:(x:number,z:number)=>number|undefined,area:{x0:number;x1:number;z0:number;z1:number},period:number,o=SWELL_FRONTS):SwellFronts{
 const s=o.cell,nx=Math.max(2,Math.ceil((area.x1-area.x0)/s)+1),nz=Math.max(2,Math.ceil((area.z1-area.z0)/s)+1);
 const h=new Float32Array(nx*nz);
 for(let i=0;i<nz;i++)for(let j=0;j<nx;j++){const d=depth(area.x0+j*s,area.z0+i*s);h[i*nx+j]=d===undefined?NaN:d;}
 // The distance to land (m; land and the wet edge, not missing data), by two chamfer passes over the grid.
 const near=new Float32Array(nx*nz),c1=s,c2=s*Math.SQRT2;
 for(let k=0;k<near.length;k++)near[k]=h[k]<=o.shallowest?0:Infinity;
 for(let i=0;i<nz;i++)for(let j=0;j<nx;j++){const k=i*nx+j;let d=near[k];if(d===0)continue;
  if(j>0)d=Math.min(d,near[k-1]+c1);if(i>0){d=Math.min(d,near[k-nx]+c1);if(j>0)d=Math.min(d,near[k-nx-1]+c2);if(j<nx-1)d=Math.min(d,near[k-nx+1]+c2);}near[k]=d;}
 for(let i=nz-1;i>=0;i--)for(let j=nx-1;j>=0;j--){const k=i*nx+j;let d=near[k];if(d===0)continue;
  if(j<nx-1)d=Math.min(d,near[k+1]+c1);if(i<nz-1){d=Math.min(d,near[k+nx]+c1);if(j<nx-1)d=Math.min(d,near[k+nx+1]+c2);if(j>0)d=Math.min(d,near[k+nx-1]+c2);}near[k]=d;}
 const fl=o.floor,share=depthSpeedShare(fl.deep,period),felt=(from:number)=>fl.deep*Math.pow(Math.min(1,from/fl.reach),fl.power);
 // Speed (a share of the open floor's); land and the wet edge are a wall.
 const F=new Float32Array(nx*nz);
 for(let k=0;k<F.length;k++)F[k]=h[k]>o.shallowest||Number.isNaN(h[k])?depthSpeedShare(Math.max(o.slowest,felt(near[k])),period)/share:0;
 const T=new Float64Array(nx*nz).fill(Infinity);for(let j=0;j<nx;j++)T[j]=0;
 const relax=(i:number,j:number)=>{
  const k=i*nx+j,f=F[k];if(f<=0)return;
  const a=Math.min(i>0?T[k-nx]:Infinity,i<nz-1?T[k+nx]:Infinity),b=Math.min(j>0?T[k-1]:Infinity,j<nx-1?T[k+1]:Infinity),step=s/f;
  const t=Math.abs(a-b)>=step?Math.min(a,b)+step:(a+b+Math.sqrt(Math.max(0,2*step*step-(a-b)*(a-b))))/2;
  if(t<T[k])T[k]=t;
 };
 for(let n=0;n<o.sweeps;n++){
  for(let i=1;i<nz;i++)for(let j=0;j<nx;j++)relax(i,j);
  for(let i=1;i<nz;i++)for(let j=nx-1;j>=0;j--)relax(i,j);
  for(let i=nz-1;i>=1;i--)for(let j=0;j<nx;j++)relax(i,j);
  for(let i=nz-1;i>=1;i--)for(let j=nx-1;j>=0;j--)relax(i,j);
 }
 // Softened (o.soften), over the water it reached only: along the rows, then the columns.
 if(o.soften>0){
  const n=Math.ceil(2.5*o.soften/s),kern=new Float64Array(2*n+1),tmp=new Float64Array(nx*nz);
  for(let c=-n;c<=n;c++)kern[c+n]=Math.exp(-.5*(c*s/o.soften)**2);
  // (A window even about each cell, cut short at the area's edge or the land on either side: one-sided, it tilted the
  // time where it rises steadily and moved the lines.)
  const pass=(from:Float64Array,to:Float64Array,along:number,count:number,lines:number,stride:number)=>{
   for(let l=0;l<lines;l++)for(let a=0;a<count;a++){
    const k=l*stride+a*along;if(!Number.isFinite(from[k])){to[k]=from[k];continue;}
    let m=0;while(m<n&&a-m-1>=0&&a+m+1<count&&Number.isFinite(from[k-(m+1)*along])&&Number.isFinite(from[k+(m+1)*along]))m++;
    let sum=0,w=0;for(let c=-m;c<=m;c++){sum+=kern[c+n]*from[k+c*along];w+=kern[c+n];}
    to[k]=sum/w;
   }
  };
  pass(T,tmp,1,nx,nz,nx);pass(tmp,T,nx,nz,nx,1);
  for(let j=0;j<nx;j++)T[j]=0;
 }
 // Per column, the level sets read back: base b (the straight line's z, z0 + its travel time in open-floor metres) ->
 // where in the column the front has come that far. From the sea in, the first crossing, to the shore, and on past it
 // at the shallows' own speed into the land (so the game's wave meets its sand and dies, wave.ts waveLandfall: held at
 // the water's edge, short of where the game's own shoreline is, it stood against the rock, the user, Oct 25 2026: "the
 // waves arent workign on the point"; on at the open sea's speed, each line raced ahead the last few metres to the rock,
 // hooked and streaked white along it: "the swell lines near the rocks are totally different and incorrectly amde");
 // past a headland standing in the column, the water behind it, as the front wraps round into it; off the area's
 // shoreward edge, on at the water's speed there. Followed until every line is ashore.
 let longest=0;for(let k=0;k<T.length;k++)if(Number.isFinite(T[k])&&T[k]>longest)longest=T[k];
 const nb=Math.max(2,Math.min(Math.ceil(longest/s)+2,nz+Math.ceil(o.beyond/s))),z=new Float32Array(nx*nb),shore=new Float32Array(nx*nb);
 const beyond=new Float32Array(nx),runs:number[]=[];
 for(let j=0;j<nx;j++){
  const t=(i:number)=>T[i*nx+j];
  runs.length=0;
  for(let i=0;i<nz;){if(!Number.isFinite(t(i))){i++;continue;}const a=i;let m=Infinity;while(i<nz&&Number.isFinite(t(i)))m=Math.min(m,t(i++));runs.push(a,i-1,m);}
  const top=runs.length?runs[runs.length-2]:-1;beyond[j]=top===nz-1?F[(nz-1)*nx+j]:runs.length?F[runs[runs.length-2]*nx+j]:1;
  let r=0,i=runs.length?runs[0]:0;
  for(let q=0;q<nb;q++){
   const target=q*s;let zz=area.z0+target,dist=runs.length?Infinity:0;
   if(runs.length){
    while(r+3<runs.length&&runs[r+5]<=target)r+=3;
    const a=runs[r],e=runs[r+1];
    let k:number,cross:number|undefined;
    if(r===0){while(i<e&&t(i+1)<target)i++;k=i;}
    else{
     // (Behind the land the front comes round from the side and can cross the column more than once: the crossing that
     // carries on the line in the column before; else the furthest in it has come.)
     k=a;for(let c=a;c<=e;c++)if(t(c)<=target)k=c;
     const prev=j>0?z[(j-1)*nb+q]:NaN;let best=Infinity;
     for(let c=a;c<e;c++){const t0=t(c),t1=t(c+1);if(t0!==t1&&(t0-target)*(t1-target)<=0){const zc=area.z0+(c+(target-t0)/(t1-t0))*s,dz=Math.abs(zc-prev);if(dz<best){best=dz;cross=zc;}}}
    }
    if(cross!==undefined)zz=cross;
    else if(k<e&&t(k+1)>t(k)&&target>=t(k))zz=area.z0+(k+Math.min(1,(target-t(k))/(t(k+1)-t(k))))*s;
    else if(k===nz-1&&target>t(k))zz=area.z0+k*s+(target-t(k))*F[k*nx+j];
    else{zz=area.z0+k*s;if(k===e&&target>t(k))zz=Math.min(zz+(target-t(k))*F[k*nx+j],r+3<runs.length?area.z0+runs[r+3]*s:Infinity);}
    if(e<nz-1)dist=zz>=area.z0+e*s?0:near[clamp(Math.round((zz-area.z0)/s),0,nz-1)*nx+j];
   }
   z[j*nb+q]=zz;shore[j*nb+q]=dist;
  }
 }
 // Evened along each line (o.even): lightly wherever it is still at sea, then out at sea a gaussian eased off toward the
 // shore.
 const ev=o.even,ease=(d:number)=>{const u=Math.max(0,Math.min(1,(d-ev.near)/(ev.far-ev.near)));return u*u*(3-2*u);};
 const shift=new Float32Array(nx),wt=new Float32Array(nx);
 const even=(sigma:number,weight:(d:number)=>number)=>{
  const n=Math.ceil(3*sigma/s),kern=new Float32Array(2*n+1);for(let c=-n;c<=n;c++)kern[c+n]=Math.exp(-.5*(c*s/sigma)**2);
  for(let q=0;q<nb;q++){
   const b=area.z0+q*s;
   for(let j=0;j<nx;j++){shift[j]=z[j*nb+q]-b;wt[j]=weight(shore[j*nb+q]);}
   for(let j=0;j<nx;j++){
    if(wt[j]<=0)continue;
    let sum=0,sw=0;for(let c=Math.max(0,j-n),c1=Math.min(nx-1,j+n);c<=c1;c++){const k=kern[c-j+n]*wt[c];sum+=k*shift[c];sw+=k;}
    if(sw>0)z[j*nb+q]=b+shift[j]+wt[j]*(sum/sw-shift[j]);
   }
  }
 };
 if(ev.close>0)even(ev.close,d=>{const u=Math.max(0,Math.min(1,d/ev.shore));return u*u*(3-2*u);});
 if(ev.sigma>0)even(ev.sigma,ease);
 // How far the bending moves a line still at sea (not yet ashore), per column and over all.
 const low=new Float32Array(nx),high=new Float32Array(nx);let least=0,most=0;
 for(let j=0;j<nx;j++){
  let lo=0,hi=0;
  for(let q=0;q<nb;q++){if(shore[j*nb+q]<=0)continue;const d=z[j*nb+q]-area.z0-q*s;if(d<lo)lo=d;if(d>hi)hi=d;}
  low[j]=lo;high[j]=hi;if(lo<least)least=lo;if(hi>most)most=hi;
 }
 // Per column, where the line breaks: the first z in from the sea within breakOff of land, and the base its line is there.
 const breaks=(offAt:(x:number)=>number)=>{const out=new Float32Array(nx).fill(NaN);
  for(let j=0;j<nx;j++){const off=offAt(area.x0+j*s);
   let i=0;while(i<nz&&near[i*nx+j]>off)i++;if(i>=nz)continue;
   const a=i>0?near[(i-1)*nx+j]:Infinity,b=near[i*nx+j],zc=area.z0+(i>0&&Number.isFinite(a)&&a>b?i-1+(a-off)/(a-b):i)*s;
   for(let q=1;q<nb;q++){const z0=z[j*nb+q-1],z1=z[j*nb+q];if(z1>=zc){out[j]=area.z0+(q-1+(z1>z0?(zc-z0)/(z1-z0):1))*s;break;}}
  }
  return out;};
 const breakBase=breaks(x=>breakOffAt(o,x)),breakBaseFar=o.breakNear?breaks(()=>o.breakOff):breakBase;
 return {x0:area.x0,step:s,nx,b0:area.z0,bstep:s,nb,z,beyond,low,high,least,most,breakBase,breakBaseFar};
}
/** The base at which the line at x breaks (SwellFronts.breakBase between its columns, `far`: breakBaseFar); NaN off the
 * table or where none. */
export function frontsBreakBase(f:SwellFronts,x:number,far=false){
 const fx=(x-f.x0)/f.step;if(!(fx>=0&&fx<=f.nx-1))return NaN;
 const B=far?f.breakBaseFar:f.breakBase,i=Math.min(f.nx-2,Math.floor(fx)),t=fx-i;return B[i]*(1-t)+B[i+1]*t;
}
/** The most the fronts move a line seaward (<= 0) and shoreward (>= 0) between x0 and x1. */
export function frontsBetween(f:SwellFronts,x0:number,x1:number):[number,number]{
 const a=Math.max(0,Math.floor((Math.min(x0,x1)-f.x0)/f.step)),b=Math.min(f.nx-1,Math.ceil((Math.max(x0,x1)-f.x0)/f.step));
 let lo=0,hi=0;for(let j=a;j<=b;j++){if(f.low[j]<lo)lo=f.low[j];if(f.high[j]>hi)hi=f.high[j];}
 return [lo,hi];
}
/** Where a straight line that has come `base` m is, bent, at x (SwellFronts table); `fade` m in from the grid's ends
 * the bending eases off; before the table's bases it is straight (out to sea), past them it goes on at its column's
 * `beyond` speed. */
export function frontZ(f:SwellFronts,x:number,base:number,fade=SWELL_FRONTS.fade){
 const fx=(x-f.x0)/f.step;if(!(fx>=0&&fx<=f.nx-1))return base;
 const i=Math.min(f.nx-2,Math.floor(fx)),tx=fx-i;
 const fb=(base-f.b0)/f.bstep;if(fb<=0)return base;
 const q=Math.min(f.nb-2,Math.floor(fb)),tb=fb-q;
 const at=(c:number)=>{const a=f.z[c*f.nb+q],b=f.z[c*f.nb+q+1];return tb<=1?a+(b-a)*tb:b+(tb-1)*f.bstep*f.beyond[c];};
 const z=at(i)*(1-tx)+at(i+1)*tx;
 const edge=Math.min(fx,f.nx-1-fx)*f.step,k=edge>=fade?1:Math.max(0,edge/fade);
 return base+(z-base)*k*k*(3-2*k);
}
