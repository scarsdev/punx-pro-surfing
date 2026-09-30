/** How much the rendered rail roll of the authored carve clip is amplified,
 * so board and rider lay over into a turn like Kelly Slater's Pro Surfer
 * (board near 70-80 deg on rail at the top of a power carve). Direction always
 * comes from the clip; this only scales it. */
export function carveRollGain(power:number,blast:boolean,lean:number){
 const p=Math.max(0,Math.min(1,power)),l=Math.max(0,Math.min(1,(lean-.25)/.45));
 return 1+Math.max(.6*p,.25*l)*(blast?0:1); // no extra roll in a blast: it laid the rider flat
}
