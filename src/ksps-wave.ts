/** The KSPS wave model (`?wave=ksps`, ksps-modes.ts): the wave's shape comes from a breaking-cycle grid evaluated as a
 * spline surface, as in Kelly Slater's Pro Surfer (Treyarch, 2002). This file is a reimplementation of the idea from the
 * study (BreakwaterOPUS/research/ksps-re/WAVE-MODEL.md §2), not ported code. STAB's rendering, foam, spray and
 * gameplay systems stay as they are; only the surface the wave renders and rides on changes.
 *
 * The grid has 15 columns and 15 rows.
 * - Columns are one wave's breaking cycle laid out in order: flat sea, swell, the lip starting to throw and growing
 *   (2-8), landing (9), whitewater fading (10-13), flat (14). Each column has a position along the line (its "profile
 *   x"), in the grid's own units.
 * - Rows are one cross-section, in the same order as STAB's u: the flat on the beach side, the trough, up the face,
 *   along the tube's ceiling to the lip tip, back over the outer lip and crest, and down the back to the flat behind.
 *   Each row point has a height y and a cross-shore z. In the grid +z points out to sea; in STAB +z points at the beach.
 *
 * A column in STAB sits some distance behind the curl (wave.ts breakDistance). That distance places it on the grid's
 * breaking cycle, with the grid's own spacing scaled to the wave's size and its landing column anchored on STAB's lip
 * contact. A natural cubic spline along the cycle gives that column's 15 cross-section points. A Catmull-Rom curve
 * through them gives the surface at any u.
 *
 * The grids are not in the repo. In dev they're read from public/ksps-local/<NAME>.WAVE (git-excluded), extracted
 * from the user's own disc. Without one, a break keeps STAB's own shape. `?kspsGrid=NAME` tries any grid on any break. */
export interface KspsGrid {
 name:string;cols:number;rows:number;
 /** Each column's position along the breaking cycle (grid units). */
 x:Float64Array;
 /** Heights and cross-shore positions, [col*rows+row]. */
 y:Float64Array;z:Float64Array;
 /** The authored region code per point (face, ceiling, tip, whitewater…), [col*rows+row]. */
 region:Uint8Array;
 /** Second derivatives of the natural cubic spline along the cycle, per row, for y and z: [row*cols+col]. */
 my:Float64Array;mz:Float64Array;
 /** The grid's reference height (its tallest barrel column's crest) and crest z, which set scale and alignment. */
 height:number;crestZ:number;
}
/** Tunables, in one place. */
export const KSPS_WAVE={
 /** The grid column whose lip is landing, anchored on STAB's lip contact (barrelDimensions().contact). */
 anchorColumn:8.5,
 /** The barrel columns whose tallest crest is the grid's reference height. */
 barrelColumns:[5,8] as const,
 /** The crest row (outer lip top), whose z aligns with STAB's crown. */
 crestRow:11,
 /** STAB's u landmarks [0, 1/7 trough, 2/7 crown, 3/7 lip tip, 4/7 outer tip, 5/7 outer crown, 1] and the grid rows they sit on. */
 uKnots:[0,1/7,2/7,3/7,4/7,5/7,1] as const,rowKnots:[0,2,6,9,9.6,11,14] as const,
 /** Along the line, the grid is stretched by its height scale times this: 1 keeps KSPS's own proportions. */
 span:1,
 /** Before the wave breaks (lifecycle breaking < 1) no column is further along its cycle than this ('authentic' only). */
 swellColumn:1.5,
 /** 'fit' (default): KSPS's cross-sections on STAB's timeline, so the wave stays surfable. Ahead of where STAB's lip
  * starts to throw, and before the wave breaks, it's STAB's own wave; from there it blends into the grid, with the
  * grid's landing column on STAB's lip contact and its foam ball where STAB's tube closes. STAB's tube cover, foam
  * and catch rules then match what's drawn.
  * 'authentic' (`?kspsFit=authentic`): the grid's own spacing along the line, scaled by height. The lip starts throwing
  * ~40 m ahead, the wall dies down the line, and the swell before the break is low; it is hard to catch. */
 fit:'fit' as 'fit'|'authentic',
 /** 'fit': the grid columns and where they sit, as offsets from STAB's landmarks (m): `lip` is where STAB's lip starts
  * to throw (a negative distance), then the curl (0), the lip contact, the tube's closure and its closure length. */
 fitKnots:[
  {q:2,at:'lip',off:-8},{q:3,at:'lip',off:0},{q:5,at:'curl',off:0},{q:8,at:'contact',off:0},
  {q:9,at:'closure',off:0},{q:10,at:'closed',off:0},{q:12,at:'closed',off:60},{q:14,at:'closed',off:160},
 ] as const,
 /** 'fit': metres over which STAB's shoulder blends into the grid, ending where STAB's lip starts to throw. */
 blendIn:16,
 /** 'fit' scales each column to the wave's height, but none by more than its height over this share of the grid's
  * (the flat and fading columns stay low). */
 perColumnFloor:.6,
};
try{const v=typeof location==='undefined'?null:new URLSearchParams(location.search).get('kspsFit');if(v==='authentic')KSPS_WAVE.fit='authentic';}catch{/* keep 'fit' */}
/** STAB's landmarks along a column's distance behind the curl (m), for the 'fit' mapping. */
export interface KspsLandmarks {lip:number;contact:number;closure:number;closureLength:number}
/** 'fit': where a STAB column sits on the grid's cycle, by STAB's landmarks. */
export function kspsColumnFit(distance:number,l:KspsLandmarks,cols=15){
 const K=KSPS_WAVE.fitKnots,at=(k:typeof K[number])=>(k.at==='lip'?l.lip:k.at==='curl'?0:k.at==='contact'?l.contact:k.at==='closure'?l.closure:l.closure+l.closureLength)+k.off;
 if(distance<=at(K[0]))return K[0].q;
 for(let i=1;i<K.length;i++){const a=at(K[i-1]),b=at(K[i]);if(distance<=b)return K[i-1].q+(K[i].q-K[i-1].q)*(distance-a)/Math.max(1e-6,b-a);}
 return Math.min(cols-1,K[K.length-1].q);
}
/** 'fit': how far the column has gone over from STAB's own wave to the grid (0-1). */
export function kspsFitWeight(distance:number,lip:number,breaking:number){
 const t=Math.max(0,Math.min(1,(distance-(lip-KSPS_WAVE.blendIn))/KSPS_WAVE.blendIn)),b=Math.max(0,Math.min(1,(breaking-.9)/.1));
 return t*t*(3-2*t)*b*b*(3-2*b);
}
/** Which grid each break uses: a KSPS spot where there is one, the closest in character where there isn't. */
export const KSPS_BREAK_GRID:Readonly<Record<string,string>>={
 pipeline:'PIPELINE',teahupoo:'TEAHUPOO','g-land':'GLAND',jbay:'JEFFERSONBAY',lowers:'TRESTLES',
 snapper:'KIRRA',duranbah:'KIRRA',kirra:'KIRRA',waimea:'JAWS',sunset:'JAWS',macaronis:'GLAND','desert-point':'GLAND',
 hts:'GLAND',nias:'TEAHUPOO',beran:'TEAHUPOO',cloudbreak:'TEAHUPOO',temae:'TEAHUPOO','skeleton-bay':'JEFFERSONBAY',
};
const solveNatural=(f:ArrayLike<number>,n:number,out:Float64Array,o:number)=>{
 // Uniform knots: M[i-1] + 4 M[i] + M[i+1] = 6 (f[i+1] - 2 f[i] + f[i-1]), with M[0] = M[n-1] = 0 (Thomas algorithm).
 const c=new Float64Array(n),d=new Float64Array(n);
 out[o]=0;out[o+n-1]=0;
 for(let i=1;i<n-1;i++){
  const rhs=6*(f[i+1]-2*f[i]+f[i-1]),m=4-(i>1?c[i-1]:0);
  c[i]=1/m;d[i]=(rhs-(i>1?d[i-1]:0))/m;
 }
 for(let i=n-2;i>=1;i--)out[o+i]=d[i]-c[i]*(i<n-2?out[o+i+1]:0);
};
/** Parse a .WAVE text grid: `<hash>, <version>` / `<cols>, <rows>` / one `x, y, z, region, flag, r, g, b, a` line per
 * point, column by column. */
export function parseKspsWave(name:string,text:string):KspsGrid{
 const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 const [cols,rows]=lines[1].split(',').map(v=>parseInt(v,10));
 if(!(cols>=4&&rows>=4)||lines.length<2+cols*rows)throw new Error(`${name}: not a wave grid`);
 const n=cols*rows,x=new Float64Array(cols),y=new Float64Array(n),z=new Float64Array(n),region=new Uint8Array(n);
 for(let k=0;k<n;k++){
  const v=lines[2+k].split(',').map(Number),c=Math.floor(k/rows);
  if(k%rows===0)x[c]=v[0];
  y[k]=v[1];z[k]=v[2];region[k]=v[3]|0;
 }
 const my=new Float64Array(n),mz=new Float64Array(n),fy=new Float64Array(cols),fz=new Float64Array(cols);
 for(let r=0;r<rows;r++){
  for(let c=0;c<cols;c++){fy[c]=y[c*rows+r];fz[c]=z[c*rows+r];}
  solveNatural(fy,cols,my,r*cols);solveNatural(fz,cols,mz,r*cols);
 }
 const [b0,b1]=KSPS_WAVE.barrelColumns,crestRow=Math.min(rows-1,KSPS_WAVE.crestRow);
 let height=0,crestZ=0;
 for(let c=b0;c<=Math.min(b1,cols-1);c++)for(let r=0;r<rows;r++){const k=c*rows+r;if(y[k]>height){height=y[k];crestZ=z[c*rows+crestRow];}}
 return {name,cols,rows,x,y,z,region,my,mz,height:Math.max(.5,height),crestZ};
}
const grids=new Map<string,KspsGrid>();
export function registerKspsGrid(grid:KspsGrid){grids.set(grid.name,grid);}
export function clearKspsGrids(){grids.clear();}
let override:string|undefined;
try{override=typeof location==='undefined'?undefined:new URLSearchParams(location.search).get('kspsGrid')??undefined;}catch{override=undefined;}
/** The grid this break's wave uses, if it's loaded. */
export function kspsGridFor(breakId:string|undefined):KspsGrid|undefined{
 const name=override??(breakId?KSPS_BREAK_GRID[breakId]:undefined)??'PIPELINE';
 return grids.get(name);
}
/** Dev: fetch the local grids (public/ksps-local, git-excluded). Missing ones leave those breaks with STAB's shape. */
export async function loadKspsGrids(names:readonly string[]=[...new Set([...Object.values(KSPS_BREAK_GRID),...(override?[override]:[])])]){
 if(typeof fetch==='undefined')return 0;
 let loaded=0;
 await Promise.all(names.map(async name=>{
  try{const r=await fetch(`/ksps-local/${encodeURIComponent(name)}.WAVE`);if(!r.ok)return;registerKspsGrid(parseKspsWave(name,await r.text()));loaded++;}
  catch{/* a missing or malformed grid keeps STAB's shape for that break */}
 }));
 if(!loaded)console.warn('KSPS wave model: no grids in public/ksps-local; every break keeps its own shape.');
 return loaded;
}
/** Where a STAB column sits on the grid's breaking cycle (fractional column), from its distance behind the curl (m),
 * the wave's lip contact distance (m) and its height scale (m per grid unit). */
export function kspsColumnAt(g:KspsGrid,distance:number,contact:number,scale:number){
 const a=Math.max(0,Math.min(g.cols-1.001,KSPS_WAVE.anchorColumn)),ai=Math.floor(a);
 const anchorX=g.x[ai]+(g.x[ai+1]-g.x[ai])*(a-ai);
 const px=anchorX+(distance-contact)/(scale*KSPS_WAVE.span);
 if(px<=g.x[0])return 0;
 if(px>=g.x[g.cols-1])return g.cols-1;
 let lo=0,hi=g.cols-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(g.x[m]<=px)lo=m;else hi=m;}
 return lo+(px-g.x[lo])/Math.max(1e-6,g.x[hi]-g.x[lo]);
}
/** One STAB column's cross-section from the grid: 15 points (STAB cross-section metres, [z0,y0,z1,y1,…], +z at the
 * beach and the crest on z = 0), at fractional column q, for a wave `height` m tall. */
export function kspsSection(g:KspsGrid,q:number,height:number,out=new Float64Array(g.rows*2),perColumn=false){
 const n=g.cols,i=Math.max(0,Math.min(n-2,Math.floor(q))),b=Math.max(0,Math.min(1,q-i)),a=1-b;
 const ca=(a*a*a-a)/6,cb=(b*b*b-b)/6;
 let top=0;
 for(let r=0;r<g.rows;r++){
  const p0=i*g.rows+r,p1=(i+1)*g.rows+r,m=r*n+i;
  const y=a*g.y[p0]+b*g.y[p1]+ca*g.my[m]+cb*g.my[m+1];
  const z=a*g.z[p0]+b*g.z[p1]+ca*g.mz[m]+cb*g.mz[m+1];
  out[r*2]=z;out[r*2+1]=y;if(y>top)top=y;
 }
 // ('fit' scales each column to the wave's own height, so the grid's shape comes at STAB's size: its lip starts
 // throwing at full height instead of half, and the whitewater keeps its height until it fades. The flat ends stay low.)
 const k=height/(perColumn?Math.max(top,KSPS_WAVE.perColumnFloor*g.height):g.height);
 for(let r=0;r<g.rows;r++){out[r*2]=-(out[r*2]-g.crestZ)*k;out[r*2+1]*=k;}
 return out;
}
const U_KNOTS=KSPS_WAVE.uKnots,R_KNOTS=KSPS_WAVE.rowKnots,KNOT_COUNT=U_KNOTS.length;
/** The grid row (fractional) that STAB's u stands on. */
function rowOf(u:number){
 const v=u<0?0:u>1?1:u;
 let j=0;while(j<KNOT_COUNT-2&&v>U_KNOTS[j+1])j++;
 return R_KNOTS[j]+(R_KNOTS[j+1]-R_KNOTS[j])*(v-U_KNOTS[j])/(U_KNOTS[j+1]-U_KNOTS[j]);
}
const POINT:[number,number]=[0,0];
/** The cross-section point at u (STAB's 0-1 across the wave) through a column's 15 points: [z, y] (Catmull-Rom).
 * Pass `out` to keep it; without, a shared tuple is returned, valid until the next call. */
export function kspsPointAt(section:Float64Array,u:number,out:[number,number]=POINT):[number,number]{
 const last=section.length/2-1,f=Math.max(0,Math.min(last,rowOf(u))),j=Math.min(last-1,Math.floor(f)),t=f-j;
 const i0=(j>0?j-1:0)*2,i1=j*2,i2=(j+1)*2,i3=(j+2<=last?j+2:last)*2;
 const t2=t*t,t3=t2*t,w0=-.5*t3+t2-.5*t,w1=1.5*t3-2.5*t2+1,w2=-1.5*t3+2*t2+.5*t,w3=.5*t3-.5*t2;
 out[0]=w0*section[i0]+w1*section[i1]+w2*section[i2]+w3*section[i3];
 out[1]=w0*section[i0+1]+w1*section[i1+1]+w2*section[i2+1]+w3*section[i3+1];
 return out;
}
