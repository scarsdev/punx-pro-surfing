import type {HumanoidRideInput} from './humanoid-ride';
export type SurferStance='natural'|'goofy';
/** Selection has no wave reflection, so use the canonical left-hander frame.
 * The same bilateral mirror used in gameplay then makes a goofy rider's
 * right foot lead while retaining the authored pose and limb timing. */
export function selectionStanceSign(stance:SurferStance):1|-1 {
 return surferStanceSign(stance,1);
}
/** The wave parent reflects X. Compensate at the body (never the board)
 * so natural remains visually left-foot-forward on either wave direction.
 * Goofy deliberately selects the opposite body chirality/face direction. */
export function surferStanceSign(stance:SurferStance,handedness:number):1|-1 {
 return (handedness<0?-1:1)*(stance==='goofy'?-1:1) as 1|-1;
}
export function surferFacing(stance:SurferStance,handedness:number){
 return surferStanceSign(stance,handedness)<0?'Frontside':'Backside';
}
/** Express board-space input in the stance's reflected rig frame. Contact
 * targets and support must follow the same transform as the visible body. */
export function stanceRideInput(input:HumanoidRideInput,sign:1|-1):HumanoidRideInput {
 if(sign===1)return input;
 const r=input.reference;
 return {...input,lean:-input.lean,yawRate:-(input.yawRate??0),balanceRoll:-(input.balanceRoll??0),
  grabRail:input.grabRail===undefined?undefined:-input.grabRail,
  armDragSide:-(input.armDragSide??-1),
  armDragTarget:input.armDragTarget?[input.armDragTarget[0],input.armDragTarget[1],-input.armDragTarget[2]]:undefined,
  gravityUp:input.gravityUp?[input.gravityUp[0],input.gravityUp[1],-input.gravityUp[2]]:undefined,
  action:input.action?{...input.action,look:-input.action.look,side:-input.action.side}:undefined,
  reference:r?{...r,pelvis:[r.pelvis[0],r.pelvis[1],-.20-r.pelvis[2]],twist:-r.twist,
   // Live arms select anatomical targets before filtering, retaining the front
   // hand's lead and rear hand's follow-through in either stance.
   hands:r.handFrame==='anatomical'?r.hands:[[-r.hands[1][0],r.hands[1][1],r.hands[1][2]],[-r.hands[0][0],r.hands[0][1],r.hands[0][2]]]}:undefined};
}
