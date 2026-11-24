import {MathUtils,Quaternion,Vector3} from 'three';
import {BOARD,boardBottom,boardWidth} from './surf-board';
import {projectToFace,type FaceContact} from './surf-contact';
import type {WaveSettings} from './wave';
import type {LipCarveState} from './surf-lip-carve';
/** Loaded-carve rail bite. Bank is measured as sin(angle) between the board's
 * side and the face normal: none below ~7 deg, full from ~40 deg. At full bite
 * the base under the fin cluster sits keelGap above the water, which buries
 * the inside rail ~10-14 cm and the inside/centre fins entirely. */
export const RAIL_BITE={from:.12,full:.64,keelX:BOARD.tail+.30,keelGap:.012,maxSink:.14} as const;
/** Grounded presentation support: the working planing patch enters the water.
 * Unlike whole-hull clearance this never lifts the wet rail to clear a dry edge.
 * The caller moves the board and rider rigidly; aerial trajectories are excluded. */
export function planingBoardContact(c:FaceContact,orientation:Quaternion,time:number,s:WaveSettings,load=0,surface?:(point:Vector3,hint:number)=>{position:Vector3;normal:Vector3}|undefined,lip?:LipCarveState,maxPitch=.12,supportStation?:number){
 const continuation=lip&&(lip.active||lip.overrun)?lip:undefined;
 const ghostOffset=c.across.clone().multiplyScalar(continuation?continuation.exposure*BOARD.length:0);
 // Keep a gentle upward continuation even where the visible crest flattens.
 ghostOffset.y=continuation?continuation.exposure*BOARD.length*Math.max(.2,c.across.y):0;
 const ghostRise=ghostOffset.y;
 const carrier=c.position.clone().add(ghostOffset);
 const blend=supportStation!==undefined?1:MathUtils.smoothstep(continuation?.exposure??0,0,.10);
 const project=(point:Vector3)=>{
  const physical=point.clone().sub(ghostOffset);
  // Where the lip curls over, the drawn sheet's nearest water can be another part of it (the curl, its normal facing
  // away from this face) rather than the water under the board: the face itself is that water then.
  const drawn=surface?.(physical,c.u),base=drawn&&drawn.normal.dot(c.normal)>0?drawn:projectToFace(physical,c.u,time,s);
  if(!continuation)return base;
  const tangent=physical.clone().addScaledVector(c.normal,-physical.clone().sub(c.position).dot(c.normal));
  return {...base,position:base.position.clone().lerp(tangent,blend).add(ghostOffset),normal:base.normal.clone().lerp(c.normal,blend).normalize()};
 };
 const q=orientation.clone(),forward=new Vector3(1,0,0).applyQuaternion(q);
 const pitch=Math.asin(MathUtils.clamp(forward.dot(c.normal),-1,1)),targetPitch=MathUtils.clamp(pitch,-.025,maxPitch);
 if(Math.abs(targetPitch-pitch)>1e-7){const tangent=forward.clone().addScaledVector(c.normal,-forward.dot(c.normal)).normalize();const target=tangent.multiplyScalar(Math.cos(targetPitch)).addScaledVector(c.normal,Math.sin(targetPitch));q.premultiply(new Quaternion().setFromUnitVectors(forward,target));}
 const side=new Vector3(0,0,1).applyQuaternion(q),bank=c.normal.dot(side),wetSide=-Math.sign(bank),railWeight=MathUtils.smoothstep(Math.abs(bank),.025,.18)*(continuation?.support??1);
 // As the board clears the lip, the remaining wet patch travels toward the
 // tail. This is a real board station measured from BOARD.length, rather than
 // an unrestricted face-u advance or a visual board translation.
 const exposure=continuation?.exposure??0;
 const station=supportStation??MathUtils.lerp(-.28,BOARD.tail+BOARD.length*(.36-.20*exposure),blend);
 const z=wetSide*boardWidth((station-BOARD.tail)/BOARD.length)*.85*railWeight;
 const working=new Vector3(station,boardBottom(station,z),z),nose=new Vector3(BOARD.nose-.03,boardBottom(BOARD.nose-.03),0);
 const keel=new Vector3(RAIL_BITE.keelX,boardBottom(RAIL_BITE.keelX),0);
 // (Water facing away from the face is never stepped toward along its normal: each step would overshoot more than the
 // last, and through the nose's re-solves the board ran off kilometres, seen at Snapper's lip line.)
 const offsetFor=(local:Vector3,gap:number,initial:number)=>{let lift=initial;const offset=local.clone().applyQuaternion(q).add(carrier);for(let i=0;i<3;i++){const p=offset.clone().addScaledVector(c.normal,lift),water=project(p),facing=c.normal.dot(water.normal);if(!(facing>0))break;lift+=(gap-p.sub(water.position).dot(water.normal))/Math.max(.5,facing);}return lift;};
 const immersion=(.012+.025*MathUtils.clamp(load,0,1))*(continuation?.support??1);
 const gapAt=(local:Vector3,lift:number)=>{const p=local.clone().applyQuaternion(q).add(carrier).addScaledVector(c.normal,lift),water=project(p);return p.sub(water.position).dot(water.normal);};
 // Rail bite: a loaded carve sinks the inside rail until the fin cluster's
 // stringer reaches the waterline, so the fins and tail half of the inside
 // rail sit in the water rather than skating on one buried edge. It fades out
 // as the board passes ~70 deg (thrown top turns) and on the lip continuation.
 const tilt=new Vector3(0,1,0).applyQuaternion(q).dot(c.normal);
 const bite=MathUtils.smoothstep(Math.abs(bank),RAIL_BITE.from,RAIL_BITE.full)*MathUtils.smoothstep(tilt,.3,.5)*(1-blend)*(continuation?.support??1);
 const supportLift=(initial:number)=>{const rail=offsetFor(working,-immersion,initial);return bite>0?Math.max(rail-RAIL_BITE.maxSink,Math.min(rail,MathUtils.lerp(rail,offsetFor(keel,RAIL_BITE.keelGap,rail),bite))):rail;};
 let lift=supportLift(0);
 // Pitch about the wet support until the nose clears curved water. Raising
 // the whole assembly here recreates the original floating-board defect.
 for(let i=0;i<12;i++){
  const gap=gapAt(nose,lift);if(gap>=.0035)break;
  const f=new Vector3(1,0,0).applyQuaternion(q),pitch=Math.asin(MathUtils.clamp(f.dot(c.normal),-1,1));
  const next=Math.min(1.15,pitch+MathUtils.clamp((.006-gap)/(BOARD.nose-station),.008,.18));if(next<=pitch)break;
  const tangent=f.clone().addScaledVector(c.normal,-f.dot(c.normal)).normalize();
  const target=tangent.multiplyScalar(Math.cos(next)).addScaledVector(c.normal,Math.sin(next));
  q.premultiply(new Quaternion().setFromUnitVectors(f,target));lift=supportLift(lift);
 }
 return {orientation:q,lift,ghostOffset,railGap:gapAt(working,lift),noseGap:gapAt(nose,lift),keelGap:gapAt(keel,lift),bite,support:continuation?.support??1,exposure,ghostRise,supportedStation:station};
}
