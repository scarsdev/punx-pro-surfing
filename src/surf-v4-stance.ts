import {MathUtils,type Object3D} from 'three';
import {RIDER_STANCE} from './surf-board';

/** Align the authored stance centre with the narrower board-space stance.
 * Foot IK then draws each leg inward without stretching bones or body scale. */
export const REAR_ANKLE_X=RIDER_STANCE.rearX;
export function stanceSettlement(clip:string,time:number){
 return clip==='Paddle'?0:clip==='PaddleToStand'?MathUtils.smoothstep(time,2.9,3.25)
  :clip==='PopUp'||clip==='TakeOff'?MathUtils.smoothstep(time,.55,.85):1;
}
export function placeV4Stance(root:Object3D,model:Object3D,clip:string,time:number){
 const settle=stanceSettlement(clip,time);
 root.position.x=settle===0?0:((RIDER_STANCE.frontX+RIDER_STANCE.rearX)/2+.16*model.scale.x)*settle;
 root.position.y=-.017;
 root.updateMatrixWorld(true);
}
