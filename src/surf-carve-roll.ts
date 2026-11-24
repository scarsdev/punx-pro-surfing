/** How much the rendered rail roll of the authored carve clip is amplified,
 * so board and rider lay over into a turn like the classic console surf game
 * (board near 70-80 deg on rail at the top of a power carve). Direction always
 * comes from the clip; this only scales it. */
export function carveRollGain(power:number,blast:boolean,lean:number){
 const p=Math.max(0,Math.min(1,power)),l=Math.max(0,Math.min(1,(lean-.25)/.45));
 return 1+Math.max(.45*p,.2*l)*(blast?0:1); // 1.6x laid the rider flat past vertical // no extra roll in a blast: it laid the rider flat
}
