import {Matrix4,Quaternion,Vector3} from 'three';
import {BOARD,boardBottom} from './surf-board';
import {projectToFace,type FaceContact} from './surf-contact';
import type {WaveSettings} from './wave';
import type {TailFlairState} from './surf-tail-flair';
import {REO} from './surf-backside-reo';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const smooth=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
/** How the board sits through a reo. The usual ride frame builds the deck from
 * world up, which flips it into the wave once the face at the lip passes
 * vertical; the reo instead keeps the deck facing out of the face. */
export const REO_FRAME={
 /** The face plane used: the real face, until it turns over past vertical
  * (normal y below this, ~87 deg); a steeper clamp tilted the board off a
  * near-vertical wall and buried its lower end. */
 minNormalY:.05,
 /** Toe-rail roll (rad) at the hit, and flatter while the tail skates. */
 rail:.4,slideRail:.12,
 /** Board station (m from centre toward the nose) under the front foot: the
  * pivot the tail lifts about. */
 pivotStation:.25,
 /** Hull height kept over the water at the ends and under the feet (m; a
  * little negative: the planing bottom sits just in it). */
 clearance:-.015,
};
/** The rider through a reo: the share of the way his torso bends from the
 * board's up back toward world up (at the hips; feet stay on the deck). */
export const REO_BODY={upright:.55};
/** 0-1: how fully the reo frame owns the board (eased in off the lip, handed
 * back to the ride frame through the end of the recovery). */
export function backsideReoFrameWeight(f:TailFlairState){
 if(f.phase==='pivot')return smooth(f.time/.06);
 if(f.phase==='slide')return 1;
 // Held through the drop (the ride frame sank the board into a steep face),
 // handed back just before the landing.
 if(f.phase==='reentry')return 1-smooth((f.time/REO.recover-.8)/.2);
 return 0;
}
/** Board orientation and centre for the reo at contact c. Nose along the
 * wave-local heading in the face plane, toe rail engaged through the hit (the
 * board's +Z edge is the toe side for a backside rider), and the tail lifting
 * clear about the front foot as it comes out of the top. */
export function backsideReoFrame(c:FaceContact,f:TailFlairState,time:number,s:WaveSettings,surface?:(point:Vector3,hint:number)=>{position:Vector3;normal:Vector3}|undefined){
 const up=new Vector3(0,1,0),along=c.along.clone().normalize(),normal=c.normal.clone();
 if(normal.y<REO_FRAME.minNormalY){
  const out=new Vector3(normal.x,0,normal.z);if(out.lengthSq()<1e-8)out.copy(c.across).multiplyScalar(-1).setY(0);
  out.normalize().multiplyScalar(Math.sqrt(1-REO_FRAME.minNormalY**2));normal.copy(out).addScaledVector(up,REO_FRAME.minNormalY);
 }
 normal.addScaledVector(along,-normal.dot(along)).normalize();
 const across=new Vector3().crossVectors(normal,along).normalize(),h=f.heading??0;
 const nose=along.clone().multiplyScalar(Math.cos(h)).addScaledVector(across,Math.sin(h)).normalize();
 const side=new Vector3().crossVectors(nose,normal).normalize();
 const base=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(nose,normal,side));
 const rail=f.phase==='pivot'?REO_FRAME.rail*(1-.45*f.weight):f.phase==='slide'?REO_FRAME.slideRail:REO_FRAME.slideRail*(1-smooth(f.time/.2));
 base.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),rail));
 // Seat the board on the face at its centre, then keep the hull out of the
 // water: the face curls over toward the lip, so whichever end points up it
 // (the nose at 12 o'clock, the tail once round) pitches out about the front
 // foot until it clears, and the whole board lifts if the front is still under.
 const q=base.clone(),position=c.position.clone().sub(new Vector3(0,boardBottom(0),0).applyQuaternion(q));
 const pivot=new Vector3(REO_FRAME.pivotStation,boardBottom(REO_FRAME.pivotStation),0);
 const gap=(x:number)=>{const local=new Vector3(x,boardBottom(x),0),p=local.applyQuaternion(q).add(position),w=surface?.(p,c.u)??projectToFace(p,c.u,time,s);return p.sub(w.position).dot(w.normal);};
 for(const end of [BOARD.tail+.08,BOARD.nose-.08]){
  for(let i=0;i<4;i++){
   const under=REO_FRAME.clearance-gap(end);if(under<=.004)break;
   const arm=Math.abs(end-REO_FRAME.pivotStation),angle=Math.asin(clamp(under/arm,0,.6))*(end<0?-1:1);
   const before=pivot.clone().applyQuaternion(q);q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,1),angle));position.add(before.sub(pivot.clone().applyQuaternion(q)));
  }
 }
 const sunk=REO_FRAME.clearance-Math.min(gap(REO_FRAME.pivotStation),gap(0));if(sunk>0)position.addScaledVector(normal,sunk);
 return {orientation:q,position,normal,gaps:{tail:gap(BOARD.tail+.08),centre:gap(0),nose:gap(BOARD.nose-.08)}};
}
