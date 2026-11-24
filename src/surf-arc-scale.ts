import {localWaveSettings,type WaveSettings} from './wave';

/** Carves drawn to the wave's size (the player, Nov 11 2026: "when done on a 1m its a tight arc at lowers and when
 * done on a 5m wave at Sunset it's a more drawn out arc same turn same style just tighten or drawn out more"). The
 * Square face carve, the Circle cutback and its double-tapped speed carve keep their shape, pose and timing shape;
 * only how long they take (and with it their radius) follows the face they are carved on.
 *
 * The time scales with the root of the face height, as a turn does that keeps its shape on a bigger wave (gravity
 * sets the pace: time as the root of the size, the speed it carries too, the radius as the size itself). The game's
 * own wave (`ridingDefaults`, its 4.2 m face, the size the moves were tuned on) is the reference: within `same` of
 * it (a share of its height) every carve rides exactly as it was tuned, easing into the scale by `full`. The scale
 * eases into its bounds (a soft clamp, smooth through them) rather than stopping at a corner: `low` on a ~1 m wave,
 * `high` on the biggest. */
export const ARC_SCALE={reference:4.2,same:.06,full:.2,low:.6,high:1.4};

const smoothstep=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

/** How drawn out (over 1) or tightened (under 1) a carve is on a face this high (m). */
export function waveArcScale(faceHeight:number){
 const A=ARC_SCALE;
 if(!(faceHeight>0))return 1;
 // The root of the size (half its log), held at the reference near it and easing to the full root by `full`.
 const r=.5*Math.log(faceHeight/A.reference),near=.5*Math.log(1+A.same),far=.5*Math.log(1+A.full),x=r*smoothstep(near,far,Math.abs(r));
 if(x===0)return 1;
 const bound=x<0?-Math.log(A.low):Math.log(A.high);
 return Math.exp(bound*Math.tanh(x/bound));
}

/** The carve scale for the wave here: its face height at x (the break's section, the session's swell). */
export function rideArcScale(s:WaveSettings,x:number){
 return waveArcScale(localWaveSettings(s,x).height);
}
