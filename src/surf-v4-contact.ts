import * as T from 'three';
import {boardRidingSurface,framePadded,RIDER_STANCE} from './surf-board';
import {stanceSettlement} from './surf-v4-stance';

/** Final board-fit pass shared by the V3 procedural and V4 authored poses.
 * Keep the sampled knee plane/foot orientation; leave paddling and the early
 * pop-up slide untouched. A board-less call retains source-rig calibration. */
/** The riding stance's front foot (user, Nov 9 2026): square across the board, 90° to the direction of travel ("the front
 * foot should be perpendicular to the rail at 90 degrees to the direction of travel"; the clips turn it 26° to the nose),
 * and, on the water, planted `forward` (m) nose-ward of RIDER_STANCE.frontX ("the front foot is too far back it needs to
 * go forward more"; surfer-lab passes it, easing it out through an air, whose grabs are set on RIDER_STANCE). */
export const FRONT_FOOT={square:1,forward:.0508} as const;
export function createV4FootContact(model:T.Object3D,board?:T.Object3D){
 model.updateWorldMatrix(true,true);model.updateMatrixWorld(true);
 const chains=(['l','r'] as const).map(side=>{
  const thigh=model.getObjectByName(`thigh_${side}`),calf=model.getObjectByName(`calf_${side}`),foot=model.getObjectByName(`foot_${side}`);
  if(!thigh||!calf||!foot)throw new Error(`Missing v4 leg chain: ${side}`);
  const sole:T.Vector3[]=[];
  if(board){
   // Cache the real skin in ankle-local coordinates, not a guessed ankle height.
   // This lets the same stance remain planted as it moves onto the tail rocker.
   const footInverse=foot.matrixWorld.clone().invert();
   model.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh)||!o.geometry.attributes.skinIndex)return;
    o.skeleton.update();
    const skin=o.geometry.attributes.skinIndex,weights=o.geometry.attributes.skinWeight;
    for(let i=0;i<skin.count;i++){
     let weight=0;for(let k=0;k<4;k++)if([`foot_${side}`,`ball_${side}`].includes(o.skeleton.bones[skin.getComponent(i,k)].name))weight+=weights.getComponent(i,k);
     if(weight>.8)sole.push(o.getVertexPosition(i,new T.Vector3()).applyMatrix4(o.matrixWorld).applyMatrix4(footInverse));
    }
   });
  }
  return {thigh,calf,foot,ball:model.getObjectByName(`ball_${side}`),sole,target:new T.Vector3(side==='l'?.27:-.59,.148,side==='l'?-.015:.015)};
 });
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),target=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3(),knee=new T.Vector3(),current=new T.Vector3(),wanted=new T.Vector3();
 const inverse=new T.Matrix4(),relative=new T.Matrix4(),rotation=new T.Matrix4();
 const boardInverse=new T.Matrix4(),footToBoard=new T.Matrix4(),deckTarget=new T.Vector3(),deckAnkle=new T.Vector3(),solePoint=new T.Vector3();
 const point=(bone:T.Object3D,out:T.Vector3)=>bone.getWorldPosition(out).applyMatrix4(inverse);
 const orientation=(bone:T.Object3D,out:T.Quaternion)=>{bone.updateWorldMatrix(true,false);relative.multiplyMatrices(inverse,bone.matrixWorld);rotation.extractRotation(relative);return out.setFromRotationMatrix(rotation).normalize();};
 const q=new T.Quaternion(),parentQ=new T.Quaternion(),footQ=new T.Quaternion(),delta=new T.Quaternion();
 function aim(bone:T.Object3D,child:T.Object3D,destination:T.Vector3){
  point(bone,a);point(child,current);current.sub(a).normalize();wanted.copy(destination).sub(a).normalize();
  orientation(bone,q);delta.setFromUnitVectors(current,wanted);q.premultiply(delta);
  orientation(bone.parent!,parentQ);bone.quaternion.copy(parentQ.invert().multiply(q)).normalize();bone.updateWorldMatrix(false,true);
 }
 // The front foot turned about the deck's up until its toes point straight across the board, 90° to the stringer, by
 // `share` (FRONT_FOOT.square as he stands): before its footprint is fitted to the deck.
 const deckUp=new T.Vector3(),deckNose=new T.Vector3(),across=new T.Vector3(),toe=new T.Vector3(),turn=new T.Quaternion();
 function squareFoot(chain:typeof chains[number],share:number){
  if(!board||!chain.ball)return;
  deckUp.set(0,1,0).transformDirection(board.matrixWorld).transformDirection(inverse);
  deckNose.set(1,0,0).transformDirection(board.matrixWorld).transformDirection(inverse);deckNose.addScaledVector(deckUp,-deckNose.dot(deckUp)).normalize();
  point(chain.ball,toe).sub(point(chain.foot,c));toe.addScaledVector(deckUp,-toe.dot(deckUp));
  across.crossVectors(deckUp,deckNose).normalize();if(toe.dot(across)<0)across.negate();
  const yaw=Math.atan2(toe.dot(deckNose),toe.dot(across));if(Math.abs(yaw)<1e-6)return;
  turn.setFromAxisAngle(deckUp,-yaw*share);
  if(Math.abs(toe.clone().applyQuaternion(turn).dot(deckNose))>Math.abs(toe.dot(deckNose)))turn.setFromAxisAngle(deckUp,yaw*share);
  footQ.premultiply(turn);orientation(chain.foot.parent!,parentQ);chain.foot.quaternion.copy(parentQ.invert().multiply(footQ)).normalize();chain.foot.updateWorldMatrix(false,true);
 }
 return {update(clip:string,grab=0,time?:number,frontFootAdvance=0,frontFootSquare:number=FRONT_FOOT.square,frontFootForward=0){
  if(['Paddle','Wipeout'].includes(clip))return;
  const entry=['PopUp','PaddleToStand','TakeOff'].includes(clip);
  const weight=entry&&time!==undefined?stanceSettlement(clip,time):['PopUp','PaddleToStand'].includes(clip)?0:1;
  if(weight===0)return;
  model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();
  for(const chain of chains){
   point(chain.thigh,a);point(chain.calf,b);point(chain.foot,c);orientation(chain.foot,footQ);
   if(frontFootSquare>0&&chain.foot.name==='foot_l')squareFoot(chain,Math.min(1,frontFootSquare));
   target.copy(chain.target);
   if(board&&chain.sole.length){
    boardInverse.copy(board.matrixWorld).invert();
    deckTarget.copy(target).applyMatrix4(model.matrixWorld).applyMatrix4(boardInverse);
    footToBoard.multiplyMatrices(boardInverse,chain.foot.matrixWorld);deckAnkle.setFromMatrixPosition(footToBoard);
    deckTarget.x=chain.foot.name==='foot_l'?RIDER_STANCE.frontX+frontFootForward+T.MathUtils.clamp(frontFootAdvance,0,.1524):RIDER_STANCE.rearX;
    let minZ=Infinity,maxZ=-Infinity;
    for(const p of chain.sole){
     solePoint.copy(p).applyMatrix4(footToBoard).sub(deckAnkle);
     minZ=Math.min(minZ,solePoint.z);maxZ=Math.max(maxZ,solePoint.z);
    }
    // Centre the heel-to-toe footprint, not the off-centre ankle pivot. This
    // also handles mirrored natural/goofy stances without guessing a sign.
    deckTarget.z=-(minZ+maxZ)/2;
    let supportedY=-Infinity;const padded=framePadded(board); // (a longboard's bare deck)
    for(const p of chain.sole){
     solePoint.copy(p).applyMatrix4(footToBoard).sub(deckAnkle);
     supportedY=Math.max(supportedY,boardRidingSurface(deckTarget.x+solePoint.x,deckTarget.z+solePoint.z,padded)-solePoint.y);
    }
    deckTarget.y=supportedY+.001;
    target.copy(deckTarget).applyMatrix4(board.matrixWorld).applyMatrix4(inverse);
    // Finish the narrowing during the planted portion of the takeoff, not as
    // a one-frame ankle jump when the mixer changes to the riding clip.
    if(weight<1)target.lerpVectors(c,target,weight);
   }
   const upper=a.distanceTo(b),lower=b.distanceTo(c);
   axis.copy(target).sub(a);const dist=T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+1e-6,upper+lower-1e-6);axis.normalize();
   bend.copy(b).sub(a);bend.addScaledVector(axis,-bend.dot(axis));
   if(grab>0&&clip!=='TakeOff'){const pole=new T.Vector3(chain.thigh.name.endsWith('_l')?.50:.85,-.1,1);pole.addScaledVector(axis,-pole.dot(axis)).normalize();bend.normalize().lerp(pole,Math.min(1,grab/.5));}
   if(bend.lengthSq()<1e-10)continue;
   bend.normalize();const along=(upper*upper-lower*lower+dist*dist)/(2*dist);
   knee.copy(a).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-along*along)));
   aim(chain.thigh,chain.calf,knee);aim(chain.calf,chain.foot,target);
   orientation(chain.foot.parent!,parentQ);chain.foot.quaternion.copy(parentQ.invert().multiply(footQ)).normalize();chain.foot.updateWorldMatrix(false,true);
  }
 }};
}
