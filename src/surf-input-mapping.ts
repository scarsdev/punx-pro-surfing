/** Convert the existing left-hander control convention into wave-local rail
 * pressure. Reflecting both wave X and the camera reverses screen-space
 * handedness; human steering needs one sign reversal, authored demos do not.
 * The standard-pad reader already applies its calibrated horizontal inversion.
 */
export function handedRail(rail:number,handedness:number){
 if(!Number.isFinite(rail))return 0;
 return Math.max(-1,Math.min(1,rail))*(handedness<0?-1:1)||0;
}
