import {Vector3} from 'three';
import {BOARD,boardDeck} from './surf-board';
import {authoredHands} from './surf-authored-poses';

// Shared with the hull: retain nose room and a tail-loaded, reachable stance.
// Visual KS-inspired proportions, not dimensions measured from video.
export const SURF_STANCE={tail:BOARD.tail,length:BOARD.length,rearFraction:.10,frontFraction:.60} as const;
const rearFoot=SURF_STANCE.tail+SURF_STANCE.length*SURF_STANCE.rearFraction;
const frontFoot=SURF_STANCE.tail+SURF_STANCE.length*SURF_STANCE.frontFraction;

/** Fixed-length two-bone solve; endpoints must be within the reach envelope. */
export function bendJoint(a:Vector3,b:Vector3,pole:Vector3,length=.43){
 const delta=b.clone().sub(a),distance=delta.length();
 const direction=delta.normalize();
 const bend=pole.clone().addScaledVector(direction,-pole.dot(direction));
 if(bend.lengthSq()<1e-8)bend.set(1,0,0).addScaledVector(direction,-direction.x);
 bend.normalize();
 return a.clone().add(b).multiplyScalar(.5).addScaledVector(bend,Math.sqrt(Math.max(0,length*length-distance*distance*.25)));
}

/** Original procedural stance: planted feet, fixed legs, load-driven crouch. */
export function surferPose(position:Vector3,forward:Vector3,normal:Vector3,side:Vector3,bank:number,compression:number,lean=bank,rearLoad=.5,grab=0){
 grab=Math.max(0,Math.min(1,grab));
 const lateral=side.clone();lateral.y=0;lateral.normalize();
 const up=new Vector3(0,1,0).addScaledVector(lateral,-Math.tan(lean)).normalize();
 const feet=[rearFoot,frontFoot].map((x,i)=>position.clone().addScaledVector(forward,x).addScaledVector(side,i===0?.045:-.045).addScaledVector(normal,boardDeck(x,.045)+.0275));
 const load=Math.max(.25,Math.min(.8,rearLoad));
 const balanceX=rearFoot*load+frontFoot*(1-load);
 const hip=position.clone().addScaledVector(up,.80-compression*.38-grab*.18).addScaledVector(forward,balanceX-compression*.05);
 // Both leg chains constrain the common pelvis. This avoids stretching a leg
 // when the front foot climbs higher than the back foot on a steep face.
 for(let pass=0;pass<12;pass++)feet.forEach((foot,i)=>{
  const socket=hip.clone().addScaledVector(forward,i===0?-.09:.09);
  const d=socket.clone().sub(foot),distance=d.length();
  if(distance>.82)hip.addScaledVector(d,-(distance-.82)/distance);
 });
 const sockets=feet.map((_,i)=>hip.clone().addScaledVector(forward,i===0?-.09:.09));
 const knees=feet.map((f,i)=>bendJoint(f,sockets[i],side.clone().multiplyScalar(-1).addScaledVector(forward,i===0?.48:-.12)));
 // Hinge over the toes rather than folding the torso along the board's nose.
 const torsoUp=up.clone().addScaledVector(lateral,-.16-compression*.30).addScaledVector(forward,.12).normalize();
 const chest=hip.clone().addScaledVector(torsoUp,.26);
 const neck=hip.clone().addScaledVector(torsoUp,.54);
 const head=hip.clone().addScaledVector(torsoUp,.69);
 // Arms anticipate the nose heading without extending along its vertical pitch.
 const horizontal=forward.clone();horizontal.y=0;if(horizontal.lengthSq()<.01)horizontal.set(1,0,0);horizontal.normalize();
 const shoulderAxis=horizontal.clone().applyAxisAngle(new Vector3(0,1,0),.18+lean*.55);
 shoulderAxis.addScaledVector(torsoUp,-shoulderAxis.dot(torsoUp)).normalize();
 const chestFacing=new Vector3().crossVectors(shoulderAxis,torsoUp).normalize();
 const shoulders=[-.205,.205].map(v=>hip.clone().addScaledVector(torsoUp,.425).addScaledVector(shoulderAxis,v));
 const handPose=authoredHands(lean);
 const chestForward=chestFacing.clone().negate();
 // The front hand leads the line; the trailing arm opens as a counterweight.
 // Targets stay in the torso frame and vary continuously through a rail change.
 const hands=shoulders.map((p,i)=>p.clone()
  .addScaledVector(shoulderAxis,handPose[i][0])
  .addScaledVector(chestForward,handPose[i][1])
  .addScaledVector(torsoUp,handPose[i][2]));
 // Front hand reaches toward the engaged rail; the other remains a counterweight.
 const railTarget=position.clone().addScaledVector(forward,balanceX+.17).addScaledVector(side,-Math.tanh(lean*5+.35)*.21).addScaledVector(normal,.025);
 hands[1].lerp(railTarget,grab);
 hands.forEach((hand,i)=>{const reach=hand.clone().sub(shoulders[i]);if(reach.length()>.54)hand.copy(shoulders[i]).add(reach.setLength(.54));});
 // Elbows bend down and outward, not both toward the same world-space side.
 // This maintains a readable upper arm / forearm hinge as the chest rotates.
 const elbows=shoulders.map((p,i)=>bendJoint(p,hands[i],
  new Vector3(0,-1,0).addScaledVector(shoulderAxis,i===0?-.3:.3)
   .addScaledVector(torsoUp,-.4).addScaledVector(chestForward,-.1),.29));
 // Both forearms lead the turn together, rather than fanning in opposite
 // directions. Keep the rear elbow's authored bend and exact forearm length;
 // a little asymmetry avoids a mechanically identical pair. Release this
 // relationship for rail grabs, where the front hand has a separate task.
 const frontForearm=hands[1].clone().sub(elbows[1]).normalize();
 const rearForearm=hands[0].clone().sub(elbows[0]).normalize();
 const alignedRear=frontForearm.multiplyScalar(.9).addScaledVector(rearForearm,.1).normalize();
 const rearDirection=alignedRear.lerp(rearForearm,grab).normalize();
 hands[0].copy(elbows[0]).addScaledVector(rearDirection,.29);
 // Contact orientation is independent of torso orientation. A planted foot
 // must not tip through the deck when the ribcage leans or rotates.
 const footDirections=feet.map((_,i)=>side.clone().negate().addScaledVector(forward,i===0?.08:.24).normalize());
 const footNormals=feet.map(()=>normal.clone());
 const handDirections=hands.map((hand,i)=>hand.clone().sub(elbows[i]).normalize());
 const handNormals=hands.map(()=>chestFacing.clone());
 return {feet,hip,sockets,knees,chest,neck,head,torsoUp,shoulderAxis,chestFacing,shoulders,hands,elbows,footDirections,footNormals,handDirections,handNormals};
}
