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
 /** How far the reo's board lies over flat at the lip itself mid-hit: off (it
  * read as him standing on top of the wave; kept for tuning). */
 lipTop:0,
};
/** The rider through a shaped lip move: the share of the way his torso bends
 * from the board's up back toward world up (at the hips; feet stay on the deck).
 * The backside reo gets it only while the nose points up the face (the stab):
 * once the board comes round, world up points toward the flaring tail and it
 * stood him up tall and stiff, leaning back, where he should be compressed
 * over the front half of the board (user's reo photos; reoUprightShare). */
export const REO_BODY={upright:.55,
 /** The snap to tail release hardly at all: the correction straightens the
  * fold, and he stays folded right down through the control phase. */
 releaseUpright:.12};
/** Share of REO_BODY.upright for the backside reo, from `noseUp`, the world-up
 * component along the board's nose: all of it with the nose pointing up the
 * face, none once it points along the lip or down, tail flaring up. */
export function reoUprightShare(noseUp:number){return smooth((noseUp+.05)/.55);}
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
/** 0-1 how far the board rides up onto the top of the lip: most with it lying
 * along the lip (heading near 0), only through the hit (the pivot), faded in
 * off the face and back out as the nose comes down. */
export function lipTopWeight(f:TailFlairState){
 if(f.phase!=='pivot')return 0;
 const h=f.heading??0,along=Math.max(0,Math.cos(h));
 return REO_FRAME.lipTop*along*along*smooth(f.time/.08)*(1-smooth((f.time-.26)/.12));
}
/** The reo's toe-rail roll (rad): set through the hit, flatter hung in the lip,
 * level as it drops. */
export function backsideReoRail(f:TailFlairState){
 return f.phase==='pivot'?REO_FRAME.rail*(1-.45*f.weight):f.phase==='slide'?REO_FRAME.slideRail:REO_FRAME.slideRail*(1-smooth(f.time/.2));
}
/** Board orientation and centre for a shaped lip move (the backside reo, the
 * frontside snap to tail release) at contact c. Nose along the wave-local
 * heading in the face plane, rolled `rail` rad onto the top-turn rail (the
 * board's +Z edge, the down-face edge going down the line: the toes backside,
 * the heels frontside), and the hull kept clear of the curling lip; `top`
 * (0-1) lays it over at the lip itself instead of on the wall; `stand` (0-1)
 * rolls the deck about the board's own long axis that share of the way toward
 * world up (the crest turning over under a board along it), so a rider on the
 * heel rail of a near-vertical wall is not left hanging off a deck that faces
 * the water. `minDeckY`: the rail rolls the deck no further down than this
 * (world y of the deck's normal): on top of a near-vertical wall the face's
 * own tilt plus the full rail laid the board past vertical, its bottom to the
 * beach and the rider hanging off it (backside cutback, Oct 2026). */
export function lipMoveFrame(c:FaceContact,f:TailFlairState,time:number,s:WaveSettings,surface:((point:Vector3,hint:number)=>{position:Vector3;normal:Vector3}|undefined)|undefined,rail:number,top:number,stand=0,minDeckY?:number){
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
 if(minDeckY!==undefined){
  const deckY=(r:number)=>new Vector3(0,1,0).applyQuaternion(base.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),r))).y;
  if(deckY(rail)<minDeckY){let a=0,b=rail;if(deckY(0)<minDeckY)b=0;else for(let i=0;i<14;i++){const m=(a+b)/2;if(deckY(m)<minDeckY)b=m;else a=m;}rail=a;}
 }
 base.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),rail));
 if(stand>0){
  // Only about the nose axis, so the nose keeps its line on the face; none
  // with the nose straight up or down the wall (no "up" to roll toward).
  const deck=normal.clone().set(0,1,0).applyQuaternion(base),toUp=up.clone().addScaledVector(nose,-up.dot(nose)),reach=toUp.lengthSq();
  if(reach>1e-4){toUp.normalize();const roll=Math.atan2(new Vector3().crossVectors(deck,toUp).dot(nose),deck.dot(toUp));base.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),roll*stand*Math.min(1,reach*1.5)));}
 }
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
 const gaps={tail:gap(BOARD.tail+.08),centre:gap(0),nose:gap(BOARD.nose-.08)};
 // Through the middle of the hit, as the board swings along the lip, it lies
 // over at the lip itself, the top of the wave rather than the wall below: its
 // plane turns toward flat (in the clips it is seen edge-on there) while the
 // rail roll lays it hard over onto the top-turn rail, him driving into it.
 if(top>0){
  const flatAlong=along.clone().setY(0).normalize(),out=normal.clone().setY(0);out.addScaledVector(flatAlong,-out.dot(flatAlong));
  if(out.lengthSq()>1e-6){out.normalize();
   const flatNose=flatAlong.clone().multiplyScalar(Math.cos(h)).addScaledVector(out,-Math.sin(h)).normalize();
   const flatSide=new Vector3().crossVectors(flatNose,up).normalize();
   const flat=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(flatNose,up,flatSide)).multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),rail));
   q.slerp(flat,top);position.lerp(c.position.clone().sub(new Vector3(0,boardBottom(0),0).applyQuaternion(flat)),top);
  }
 }
 return {orientation:q,position,normal,gaps};
}
