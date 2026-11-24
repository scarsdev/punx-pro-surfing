import * as THREE from 'three';

/**
 * Touching a pickup as it is drawn takes it (user, Nov 2 2026: "many times ive been right next to it almost touchign it
 * and it didnt pick up"; "if my board or body touches a letter or stat point as it's drawn, I get it. Keep the current
 * zones too"). A C-O-M-B-O letter, a stat point or an IG boost is taken in its zone on the face (combo-letters.ts,
 * stat-points.ts) or wherever the rider as drawn touches the piece as drawn: a letter floats up to 6.5 m over its place
 * on the face, lifted straight up, so low on the face the C looked 3-4 m higher up it than the place that counted.
 * The piece is a ball round its middle as big as it is drawn (combo-letters-view.ts centre); the rider is his body's
 * box (his bones with his skin and clothes round them, surfer-lab.ts airCameraBounds) and his board, tail to nose.
 * The secret tapes keep their own tests (a deep tube's seconds): touching one is not finding it.
 */
export const PICKUP_TOUCH={
 /** Half the board's width (m), round the line from its tail to its nose. */boardHalfWidth:.25,
 /** With no body to measure (the rider's model not loaded yet): this tall and this far either side of the board (m). */
 stand:{height:1.7,half:.3},
} as const;

const along=new THREE.Vector3(),toPoint=new THREE.Vector3();
/** How far `point` is from the segment `a`-`b`. */
export function segmentDistance(point:THREE.Vector3,a:THREE.Vector3,b:THREE.Vector3){
 along.subVectors(b,a);toPoint.subVectors(point,a);
 const length=along.lengthSq(),t=length>1e-9?Math.max(0,Math.min(1,toPoint.dot(along)/length)):0;
 return toPoint.addScaledVector(along,-t).length();
}
/** Whether a piece drawn at `centre`, `radius` round it, touches the rider: his `body` box or his board from `tail` to
 * `nose` (one frame, all in the same metres). */
export function touchesPiece(centre:THREE.Vector3,radius:number,body:THREE.Box3|undefined,tail:THREE.Vector3,nose:THREE.Vector3){
 if(body&&!body.isEmpty()&&body.distanceToPoint(centre)<=radius)return true;
 return segmentDistance(centre,tail,nose)<=radius+PICKUP_TOUCH.boardHalfWidth;
}
/** His body's box with no model to measure: standing on the board at `board`, up the world's up. */
export function standingBody(board:THREE.Vector3,out:THREE.Box3){
 const S=PICKUP_TOUCH.stand;
 out.min.set(board.x-S.half,board.y,board.z-S.half);out.max.set(board.x+S.half,board.y+S.height,board.z+S.half);return out;
}
