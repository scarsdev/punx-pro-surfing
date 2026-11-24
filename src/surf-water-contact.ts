import {Quaternion,Ray,Triangle,Vector3} from 'three';
import {GIANT_LIP_LEAD,barrelDimensions,breakDistance,localWavePitch,localWaveSettings,waveLifecycle,oceanSwell,sampleTravellingWave,travellingWaveSampler,type WaveSettings} from './wave';
import {FACE_MAX,type FaceContact} from './surf-contact';
import {BOARD,boardBottom,boardWidth} from './surf-board';

const FULL_SURFACE_SAMPLES=112;
const ROOT_ITERATIONS=16;
const NEAREST_SURFACE_TOLERANCE=.7;

/** Sweep the board underside through the actual falling lip and outer roof.
 * In (height, world-Z, step-fraction) space, each moving profile segment is a
 * pair of triangles. Intersecting the whole trajectory catches thin lips even
 * when both frame endpoints miss them; there is no nearest-water fallback.
 * X follows the rider over this physics step, so the peel moves with the mesh. */
export function sweptBarrelLipContact(old:Vector3,next:Vector3,time:number,dt:number,s:WaveSettings){
 if(dt<=0||!formedBarrelLip(old.x,time,s)&&!formedBarrelLip(next.x,time+dt,s))return undefined;
 const hit=sweptLipSurfaceContact(old,next,time,dt,s,3/7,5/7,.04);
 return hit?{...hit,position:old.clone().lerp(next,hit.fraction)}:undefined;
}

function formedBarrelLip(x:number,t:number,s:WaveSettings){
 const wave=waveLifecycle(t,s),shape=barrelDimensions(s,x),d=breakDistance(x,wave.peelTime,s);
 return wave.breaking>.96&&localWaveSettings(s,x).hollow>.15&&localWavePitch(s,x)>.7&&d>-(s.secret?GIANT_LIP_LEAD:16)&&d<shape.closure+shape.closureLength*.45;
}

/** Exact crossing of the lip mesh band. Unlike proximity to the crest or an
 * enabled assist, this proves that water passed through a moving board point. */
export function sweptLipSurfaceContact(old:Vector3,next:Vector3,time:number,dt:number,s:WaveSettings,lo=2/7,hi=5/7,clearance=0){
 if(dt<=0)return undefined;
 const ray=new Ray(new Vector3(old.y-clearance,old.z,0),new Vector3(next.y-old.y,next.z-old.z,1).normalize());
 // (The two ends' crest columns built once each: travellingWaveSampler.)
 const before=travellingWaveSampler(time,s),after=travellingWaveSampler(time+dt,s);
 const point=(x:number,u:number,t:number,f:number)=>{
  const p=t===time?before(x,u):t===time+dt?after(x,u):sampleTravellingWave(x,u,t,s);return new Vector3(p[1],p[2],f);
 };
 const intersection=new Vector3(),weights=new Vector3();let first=Infinity,hitU=lo;
 const consider=(a:Vector3,b:Vector3,c:Vector3,ua:number,ub:number,uc:number)=>{
  if(ray.intersectTriangle(a,b,c,false,intersection)&&intersection.z>=-1e-8&&intersection.z<=1+1e-8&&intersection.z<first){
   first=Math.max(0,intersection.z);Triangle.getBarycoord(intersection,a,b,c,weights);hitU=weights.x*ua+weights.y*ub+weights.z*uc;
  }
 };
 let previousU=lo,a=point(old.x,lo,time,0),b=point(next.x,lo,time+dt,1);
 for(let i=1;i<=48;i++){
  const u=lo+(hi-lo)*i/48,c=point(old.x,u,time,0),d=point(next.x,u,time+dt,1);
  consider(a,b,c,previousU,previousU,u);consider(b,d,c,previousU,u,u);a=c;b=d;previousU=u;
 }
 if(!Number.isFinite(first))return undefined;
 const position=old.clone().lerp(next,first);position.y-=clearance;
 const hit=travellingWaveSampler(time+dt*first,s),at=(x:number,u:number)=>new Vector3(...hit(x,u));
 const along=at(position.x+.02,hitU).sub(at(position.x-.02,hitU));
 const across=at(position.x,Math.min(1,hitU+.0001)).sub(at(position.x,Math.max(0,hitU-.0001)));
 const normal=along.cross(across).normalize();
 return {fraction:first,position,normal,u:hitU};
}

const lipFootprint=[BOARD.tail+.06,0,BOARD.nose-.06].flatMap(x=>{
 const width=boardWidth((x-BOARD.tail)/BOARD.length)*.85;
 return [-width,0,width].map(z=>new Vector3(x,boardBottom(x,z),z));
});
/** A rail/nose/tail may cut the thin lip as the centre catches the open face.
 * This only classifies spray; the fatal barrel-roof sweep still owns safety. */
export function sweptBoardLipCrossing(old:Vector3,next:Vector3,oldRotation:Quaternion,rotation:Quaternion,time:number,dt:number,s:WaveSettings){
 let first:ReturnType<typeof sweptLipSurfaceContact>;
 for(const local of lipFootprint){
  const a=local.clone().applyQuaternion(oldRotation).add(old),b=local.clone().applyQuaternion(rotation).add(next);
  const hit=sweptLipSurfaceContact(a,b,time,dt,s,3/7,5/7);
  if(!hit||hit.u<=3/7+1e-5||hit.u>=5/7-1e-5)continue;
  const hitTime=time+dt*hit.fraction;
  // Only the thin attached crest may brush a rail on a valid face catch.
  // The lower falling sheet / barrel roof never becomes a cosmetic re-entry.
  const crown=new Vector3(...sampleTravellingWave(hit.position.x,5/7,hitTime,s));
  if(formedBarrelLip(hit.position.x,hitTime,s)&&(hit.normal.y<=.35||hit.position.distanceTo(crown)>.35))continue;
  const before=new Vector3(...sampleTravellingWave(a.x,hit.u,time,s));
  const after=new Vector3(...sampleTravellingWave(b.x,hit.u,time+dt,s));
  const relative=b.clone().sub(a).sub(after.sub(before));
  if(relative.dot(hit.normal)>=-1e-5)continue; // no tangent graze / emergence
  if(!first||hit.fraction<first.fraction)first=hit;
 }
 return first;
}

/**
 * Sample the same full folded profile that the water mesh draws. The normal
 * is oriented toward the air so the waiting board can remain on the visible
 * outer roof/backside after the front-face-only aerial query has no root.
 *
 * This is deliberately a bounded one-dimensional query at a fixed world-Z:
 * it does not move the rider or invent a second wave surface. Exact roots are
 * preferred; a nearby profile point is retained for the small tessellation
 * gaps at a folded join and only within a short Z tolerance.
 */
/** Z extent of one physical cross-section band. Keep this separate from a
 * nearest-point query: the extent tells gameplay when the rendered face has
 * actually reached or passed a fixed board world-Z. */
export interface RenderedSurfaceBandExtent {minZ:number;maxZ:number;centerZ:number}
export function renderedSurfaceBandExtent(x:number,time:number,s:WaveSettings,lo=0,hi=1,samples=56):RenderedSurfaceBandExtent{
 const start=Math.max(0,Math.min(1,lo)),end=Math.max(start,Math.min(1,hi));
 const count=Math.max(2,Math.floor(samples));
 let minZ=Infinity,maxZ=-Infinity;const sample=travellingWaveSampler(time,s);
 for(let i=0;i<=count;i++){
  const u=start+(end-start)*i/count,z=sample(x,u)[2];
  if(z<minZ)minZ=z;if(z>maxZ)maxZ=z;
 }
 return {minZ,maxZ,centerZ:(minZ+maxZ)/2};
}

/** Query one bounded part of the rendered profile. Bounds are in the same
 * u-coordinate as the mesh, so callers can choose the catchable face without
 * accidentally accepting the forewater or backside roots. */
export function renderedSurfaceContact(x:number,z:number,time:number,s:WaveSettings,lo=0,hi=1):FaceContact|undefined{
 const start=Math.max(0,Math.min(1,lo)),end=Math.max(start,Math.min(1,hi));
 if(end<=start)return undefined;
 const sample=travellingWaveSampler(time,s),at=(xx:number,u:number)=>new Vector3(...sample(xx,u));
 const frame=(u:number):FaceContact|undefined=>{
  const clamped=Math.max(0,Math.min(1,u)),position=at(x,clamped);
  const along=at(x+.02,clamped).sub(at(x-.02,clamped)).normalize();
  const du=.0005,acrossTangent=at(x,Math.min(1,clamped+du)).sub(at(x,Math.max(0,clamped-du)));
  const normal=new Vector3().crossVectors(along,acrossTangent);
  if(normal.lengthSq()<1e-8)return undefined;
  normal.normalize();
  if(normal.y<0)normal.negate();
  const across=new Vector3().crossVectors(normal,along).normalize();
  return {position,normal,along,across,u:clamped,distance:Math.abs(position.z-z),valid:true};
 };
 let previousU=start,previous=at(x,start),best:FaceContact|undefined,nearest:FaceContact|undefined;
 let nearestError=Infinity;
 const consider=(u:number)=>{
  const contact=frame(u);if(!contact)return;
  const error=Math.abs(contact.position.z-z);
  if(error<nearestError){nearestError=error;nearest=contact;}
  // Prefer the highest upward-facing root. A board on a folded profile must
  // see the roof/backside rather than the lower inner-face branch.
  if(error<1e-4&&(!best||contact.position.y>best.position.y))best=contact;
 };
 const samples=Math.max(8,Math.ceil(FULL_SURFACE_SAMPLES*(end-start)));
 for(let i=1;i<=samples;i++){
  const u=start+(end-start)*i/samples,current=at(x,u),a=previous.z-z,b=current.z-z;
  if(Math.abs(a)<1e-4)consider(previousU);
  if(a*b<0||Math.abs(b)<1e-4){
   let lo=previousU,hi=u,za=a;
   for(let j=0;j<ROOT_ITERATIONS;j++){
    const mid=(lo+hi)/2,zm=at(x,mid).z-z;
    if(za*zm<=0)hi=mid;else{lo=mid;za=zm;}
   }
   consider((lo+hi)/2);
  }
  consider(u);
  previousU=u;previous=current;
 }
 if(best)return best;
 if(nearest&&nearestError<=NEAREST_SURFACE_TOLERANCE){nearest.distance=nearestError;return nearest;}
 return undefined;
}

/**
 * Find the smallest rigid lift that keeps the paddle board's hull above the
 * same rendered profile used by the waiting surfer. The waiting pose is
 * tangent-aligned to one cross-section root, so its rocker and nose/tail can
 * otherwise cut through the rising face even though the centre root is right.
 * This helper samples the longitudinal centreline and both rails at each
 * station, then
 * raises the whole carrier along the visible contact normal. It does not alter
 * the board orientation or the standing planing solver.
 */
export interface RenderedBoardSupport {
 lift:number;
 minGap:number;
 tailGap:number;
 centerGap:number;
 noseGap:number;
 railGap:number;
}
const BOARD_SUPPORT_TARGET=.006;
const BOARD_SUPPORT_MAX_LIFT=.24;
const boardSupportSamples=(()=>{
 const stations=[['tail' as const,BOARD.tail+.055],['center' as const,0],['nose' as const,BOARD.nose-.055] ] as const;
 return stations.flatMap(([name,x])=>{
  const rail=boardWidth((x-BOARD.tail)/BOARD.length)*.88;
  return [{name,x,z:0,rail:false},{name,x,z:rail,rail:true},{name,x,z:-rail,rail:true}];
 });
})();

// Board support asks for the same full folded profile as renderedSurfaceContact,
// but it needs nine contacts on every carrier update. Keep the bounded root
// scan exact while deferring vector/frame construction until the winning root;
// constructing a normal for every scan point was the dominant cost here.
const supportSurfaceContact=(x:number,z:number,time:number,s:WaveSettings,uMin=0,uMax=1):FaceContact|undefined=>{
 const at=travellingWaveSampler(time,s);
 const frame=(u:number):FaceContact|undefined=>{
  const clamped=Math.max(0,Math.min(1,u)),raw=at(x,clamped);
  const position=new Vector3(raw[0],raw[1],raw[2]);
  const plus=at(x+.02,clamped),minus=at(x-.02,clamped);
  const along=new Vector3(plus[0]-minus[0],plus[1]-minus[1],plus[2]-minus[2]).normalize();
  const du=.0005,high=at(x,Math.min(1,clamped+du)),low=at(x,Math.max(0,clamped-du));
  const normal=new Vector3().crossVectors(along,new Vector3(high[0]-low[0],high[1]-low[1],high[2]-low[2]));
  if(normal.lengthSq()<1e-8)return undefined;
  normal.normalize();
  if(normal.y<0)normal.negate();
  const across=new Vector3().crossVectors(normal,along).normalize();
  return {position,normal,along,across,u:clamped,distance:Math.abs(position.z-z),valid:true};
 };
 // (Bounded to [uMin, uMax]: a scan of just that stretch of the profile.)
 const samples=FULL_SURFACE_SAMPLES,first=Math.max(0,Math.floor(uMin*samples)),last=Math.min(samples,Math.ceil(uMax*samples));
 let previousU=first/samples,previous=at(x,previousU),bestU=-1,bestY=-Infinity,nearestU=0,nearestError=Infinity;
 const consider=(u:number,p:[number,number,number])=>{
  if(u<uMin||u>uMax)return;
  const error=Math.abs(p[2]-z);
  if(error<nearestError){nearestError=error;nearestU=u;}
  // Prefer the highest upward-facing root, matching renderedSurfaceContact.
  if(error<1e-4&&p[1]>bestY){bestY=p[1];bestU=u;}
 };
 for(let i=first+1;i<=last;i++){
  const u=i/samples,current=at(x,u),a=previous[2]-z,b=current[2]-z;
  if(Math.abs(a)<1e-4)consider(previousU,previous);
  if(a*b<0||Math.abs(b)<1e-4){
   let lo=previousU,hi=u,za=a,midPoint: [number,number,number]=current;
   for(let j=0;j<ROOT_ITERATIONS;j++){
    const mid=(lo+hi)/2;midPoint=at(x,mid);const zm=midPoint[2]-z;
    if(za*zm<=0)hi=mid;else{lo=mid;za=zm;}
   }
   consider((lo+hi)/2,midPoint);
  }
  consider(u,current);
  previousU=u;previous=current;
 }
 if(bestU>=0){
  const best=frame(bestU);
  if(best)return best;
 }
 if(nearestError<=NEAREST_SURFACE_TOLERANCE){
  const nearest=frame(nearestU);
  if(nearest){nearest.distance=nearestError;return nearest;}
 }
 return undefined;
};

/** How far round the profile (in u) either side of the board's own face its hull's water is looked for (renderedBoardSupport). */
const SUPPORT_FACE_WINDOW=.06;
/** The water under a hull point: the drawn profile's highest root there or, given the face the board is on (its u), the
 * highest on that face near it. Up a steep face the highest root over the hull is the back of the wave, metres overhead:
 * held up against that, the pop-up's board floated at the support's cap. */
const paddleWaterAt=(point:Vector3,time:number,s:WaveSettings,faceU?:number)=>{
 const rendered=(faceU!==undefined?supportSurfaceContact(point.x,point.z,time,s,Math.max(0,faceU-SUPPORT_FACE_WINDOW),Math.min(FACE_MAX,faceU+SUPPORT_FACE_WINDOW)):undefined)??supportSurfaceContact(point.x,point.z,time,s);
 if(rendered)return rendered;
 return {position:new Vector3(point.x,oceanSwell(point.x,point.z,time)*.5,point.z),normal:new Vector3(0,1,0)};
};

/** `faceU`: the hull's water is on the face at that u (see paddleWaterAt), not whatever water is highest over it. */
export function renderedBoardSupport(anchor:FaceContact,orientation:Quaternion,time:number,s:WaveSettings,faceU?:number):RenderedBoardSupport{
 const liftDirection=anchor.normal.clone().normalize();
 const samples=boardSupportSamples;
 let lift=0;
 const gaps=new Map<string,number>();
 for(let iteration=0;iteration<3;iteration++){
  let required=lift;
  for(const sample of samples){
   const local=new Vector3(sample.x,boardBottom(sample.x,sample.z),sample.z);
   const point=local.applyQuaternion(orientation).add(anchor.position).addScaledVector(liftDirection,lift);
   const water=paddleWaterAt(point,time,s,faceU);
   const gap=point.clone().sub(water.position).dot(water.normal);
   gaps.set(sample.name,Math.min(gaps.get(sample.name)??Infinity,gap));
   if(sample.rail)gaps.set('rail',Math.min(gaps.get('rail')??Infinity,gap));
   const response=Math.max(.35,liftDirection.dot(water.normal));
   required=Math.max(required,lift+(BOARD_SUPPORT_TARGET-gap)/response);
  }
  const next=Math.min(BOARD_SUPPORT_MAX_LIFT,Math.max(0,required));
  if(next-lift<.0005){lift=next;break;}
  lift=next;
 }
 // Re-evaluate once at the final lift. Apart from making the returned values
 // useful to diagnostics, this catches a cross-section whose Z changed while
 // the carrier was raised along a steep normal.
 gaps.clear();
 for(const sample of samples){
  const local=new Vector3(sample.x,boardBottom(sample.x,sample.z),sample.z);
  const point=local.applyQuaternion(orientation).add(anchor.position).addScaledVector(liftDirection,lift);
  const water=paddleWaterAt(point,time,s,faceU);
  const gap=point.clone().sub(water.position).dot(water.normal);
  gaps.set(sample.name,Math.min(gaps.get(sample.name)??Infinity,gap));
  if(sample.rail)gaps.set('rail',Math.min(gaps.get('rail')??Infinity,gap));
 }
 const tailGap=gaps.get('tail')??BOARD_SUPPORT_TARGET;
 const centerGap=gaps.get('center')??BOARD_SUPPORT_TARGET;
 const noseGap=gaps.get('nose')??BOARD_SUPPORT_TARGET;
 const railGap=gaps.get('rail')??BOARD_SUPPORT_TARGET;
 return {lift,minGap:Math.min(tailGap,centerGap,noseGap,railGap),tailGap,centerGap,noseGap,railGap};
}

/** Query the same folded cross-section used to draw the wave. Bounds select
 * the inner face or roof explicitly, so a hand cannot jump to the outer lip. */
export function nearestWater(point:Vector3,time:number,s:WaveSettings,lo=1/7,hi=2/7){
 const sample=travellingWaveSampler(time,s),error=(u:number)=>new Vector3(...sample(point.x,u)).distanceToSquared(point);
 const step=(hi-lo)/20;let best=lo,score=Infinity;
 for(let i=0;i<=20;i++){const u=lo+i*step,e=error(u);if(e<score){best=u;score=e;}}
 let a=Math.max(lo,best-step),b=Math.min(hi,best+step);
 for(let i=0;i<12;i++){const l=a+(b-a)/3,r=b-(b-a)/3;if(error(l)<error(r))b=r;else a=l;}
 const u=(a+b)/2,position=new Vector3(...sample(point.x,u));
 return {u,position,distance:point.distanceTo(position)};
}

/** Metre-based body clearance against the moving inner roof/curtain, not a
 * face-u limit. A conservative crouched torso/head proxy is used without rig
 * feedback. The board's support surface is deliberately excluded. */
export function barrelBodyClearance(x:number,u:number,time:number,s:WaveSettings,compression=.65){
 const board=new Vector3(...sampleTravellingWave(x,u,time,s));
 const height=1.35-.5*Math.max(0,Math.min(1,compression));
 const head=board.clone().add(new Vector3(0,height,.12));
 const chest=board.clone().add(new Vector3(0,height*.62,.12));
 return {head:nearestWater(head,time,s,2/7,4/7).distance-.16,chest:nearestWater(chest,time,s,2/7,4/7).distance-.20};
}

/** Clearance feeds warnings and immediate head/torso collision checks. */
export function barrelClearance(x:number,u:number,time:number,s:WaveSettings,compression=.65){
 const body=barrelBodyClearance(x,u,time,s,compression);
 return Math.min(body.head,body.chest);
}

/** Small palm-sized wet tolerance, with no residual brake once contact is lost. */
export function handWetness(gap:number){return Math.max(0,Math.min(1,(.075-gap)/.045));}
