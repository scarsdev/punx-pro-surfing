/** Where the crest bends round (crest-bend.ts), each column's frame: the wave packet's z, and per column the crest's
 * offset (`bend`, m in z) and stretch across it, the sine of its turn, and how much further it has run along its bend
 * than its x (`arc`); `hand` mirrors x as the wave is drawn. */
export interface SurfaceCrestFrame {refZ:number;hand:number;bend:Float32Array;stretch:Float32Array;sin:Float32Array;arc:Float32Array}
/** Unwrap each cross-section in metres, from the shoreward toe through the
 * face, curling lip and offshore shoulder. Unlike a world-plane projection,
 * distance never reverses as the surface curves. Rendering detail only.
 * With a crest frame, where the crest bends round its cross-sections stand along z, slanting across the turned crest
 * and stretched: the distance is measured square to the crest instead, from the crest's own line, and `along` (added
 * to the drawn x) carries the water's surface pattern along the turned crest. On the world's x and the sheet's toe
 * the pattern's two axes stood up to 140° apart on a turned face, its ripples sheared into rigid ridges running up it
 * (the user, Oct 29 2026, in Teahupoʻo's bending barrel: "there are rigid ridges in the wave face (highly unnatural if
 * not impossible in nature) and those need to be blended out of existence"). Straight, it is the unwrap above. */
export function updateWaveSurfaceDistance(positions:Float32Array,distance:Float32Array,nx:number,nu:number,stride=1,from=0,to=nx,frame?:SurfaceCrestFrame,along?:Float32Array){
 // (from..to: a share of the columns, for one of the sheet's workers: wave-sheet-worker.ts.)
 for(let i=Math.ceil(from/stride)*stride;i<=to;i+=stride){
  const row=i*(nu+1),bend=frame?.bend[i]??0,stretch=frame?.stretch[i]??1,sin=frame?.sin[i]??0,arc=frame?.arc[i]??0,refZ=frame?.refZ??0,hand=frame?.hand??1;
  let previous=row*3,travel=frame?refZ+(positions[previous+2]-refZ-bend)/stretch:positions[previous+2];
  distance[row]=travel;if(along)along[row]=hand*(arc+(positions[previous+2]-refZ-bend)*sin);
  for(let j=stride;j<=nu;j+=stride){
   const k=(row+j)*3;
   travel-=Math.hypot(positions[k+1]-positions[previous+1],(positions[k+2]-positions[previous+2])/stretch);
   distance[row+j]=travel;if(along)along[row+j]=hand*(arc+(positions[k+2]-refZ-bend)*sin);previous=k;
  }
 }
}

function smoothstep(edge0:number,edge1:number,value:number){
 const t=Math.max(0,Math.min(1,(value-edge0)/(edge1-edge0)));
 return t*t*(3-2*t);
}

/** Feather only the rendered wave-sheet perimeter into the surrounding sea.
 * This keeps the folded face crisp while preventing a hard height/texture seam. */
export function waveSurfaceSeamBlend(u:number,x:number,xStart:number,xEnd:number){
 return waveSurfaceSeamEdge(u)*waveSurfaceSeamAlong(x,xStart,xEnd);
}
/** The across-the-face share of waveSurfaceSeamBlend (1 away from the sheet's crest and toe). */
export function waveSurfaceSeamEdge(u:number){return smoothstep(0,.1,Math.min(u,1-u));}
/** The crest-end share of waveSurfaceSeamBlend (1 away from the sheet's ends). */
export function waveSurfaceSeamAlong(x:number,xStart:number,xEnd:number){
 return smoothstep(xStart,xStart+60,x)*(1-smoothstep(xEnd-60,xEnd,x));
}
