/** Unwrap each cross-section in metres, from the shoreward toe through the
 * face, curling lip and offshore shoulder. Unlike a world-plane projection,
 * distance never reverses as the surface curves. Rendering detail only. */
export function updateWaveSurfaceDistance(positions:Float32Array,distance:Float32Array,nx:number,nu:number,stride=1){
 for(let i=0;i<=nx;i+=stride){
  const row=i*(nu+1);let previous=row*3,travel=positions[previous+2];
  distance[row]=travel;
  for(let j=stride;j<=nu;j+=stride){
   const k=(row+j)*3;
   travel-=Math.hypot(positions[k+1]-positions[previous+1],positions[k+2]-positions[previous+2]);
   distance[row+j]=travel;previous=k;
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
