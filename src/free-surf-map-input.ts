export type SpatialMapPoint=readonly [number,number];
export type SpatialMapDirection={readonly dx:number;readonly dy:number};

/**
 * Move through the actual map layout in the requested direction. Candidates
 * must be in front of the current point and inside a broad directional cone;
 * lateral distance is weighted so a near-horizontal destination cannot beat a
 * clearly higher/lower point. At a map edge, the closest point in the
 * requested half-plane is used as a forgiving wrap instead of trapping the
 * controller on one orb.
 */
export function moveFreeSurfMapSelection(index:number,direction:SpatialMapDirection,points:readonly SpatialMapPoint[]):number{
 if(!points.length)return -1;
 const start=((Math.trunc(index)%points.length)+points.length)%points.length;
 const dx=Math.sign(direction.dx),dy=Math.sign(direction.dy);
 if(!dx&&!dy)return start;
 const [ox,oy]=points[start];
 let best=-1,bestScore=Infinity;
 for(let i=0;i<points.length;i++){
  if(i===start)continue;
  const [x,y]=points[i],vx=x-ox,vy=y-oy,forward=vx*dx+vy*dy;
  if(forward<=0)continue;
  const distance=Math.hypot(vx,vy),alignment=forward/Math.max(.0001,distance);
  if(alignment<.3)continue;
  const lateral=Math.abs(vx*dy-vy*dx);
  const score=distance+lateral*1.65-forward*.15;
  if(score<bestScore){best=i;bestScore=score;}
 }
 if(best>=0)return best;
 // No point lies strictly ahead (for example Down from the southernmost
 // island). Pick the nearest point while still preferring the requested edge.
 best=-1;bestScore=Infinity;
 for(let i=0;i<points.length;i++){
  if(i===start)continue;
  const [x,y]=points[i],vx=x-ox,vy=y-oy,forward=vx*dx+vy*dy;
  const distance=Math.hypot(vx,vy),edgePenalty=forward>0?0:Math.abs(forward)*.08;
  const score=distance+edgePenalty;
  if(score<bestScore){best=i;bestScore=score;}
 }
 return best<0?start:best;
}
