/** The board's forward is +X, up is +Y and rail axis is +Z. Positive
 * heading/yaw turns toward -Z (across = normal × forward), so +Z is outside.
 * Prefer the actual arc over lean/input, which can oppose it during reversal.
 */
export function outsideGrabRail(lean:number,rail:number,yawRate=0):1|-1 {
 const direction=Number.isFinite(yawRate)&&Math.abs(yawRate)>.04?yawRate:
  Number.isFinite(lean)&&Math.abs(lean)>.1?lean:Number.isFinite(rail)?rail:0;
 return direction<0?-1:1;
}
/** Keep contact stable within one arc. To change rails, release the old hand
 * fully before reaching for the new outside rail, even with the button held. */
export function stepGrabRail(current:1|-1,amount:number,requested:number,lean:number,input:number,yawRate:number,pinnedRail?:1|-1){
 const outside=pinnedRail??outsideGrabRail(lean,input,yawRate);
 const rail=amount<.02?outside:current;
 return {rail,grab:outside===rail?requested:0};
}

/** A backside tube grab stays on the toe rail through steering corrections and
 * the exit. Release the button to resume a normal turn grab. Entry/air/bails
 * cannot inherit the latch. Sign +1 is backside in the reflected wave frame. */
export function wantsPigdog(held:boolean,input:{requested:number;stanceSign:1|-1;grounded:boolean;inside:boolean;ready:boolean}){
 return input.ready&&input.grounded&&input.stanceSign===1&&input.requested>.01&&(held||input.inside);
}
