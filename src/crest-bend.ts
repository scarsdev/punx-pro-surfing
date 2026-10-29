/** Breaks whose crest bends around at the end of the reef (the user, Oct 29 2026, with drone stills of Teahupoʻo: "it
 * bends around"; then "are you sure the shoulders bending out to sea and not toward land"): past the reef's corner the
 * swell runs on into the deep pass faster than over the reef, so the shoulder wraps in toward land, into the channel.
 * From `from` m short of the ride's end it starts to turn shoreward, turning harder and harder (the user: "the outer
 * shoulder needs to be more and more bending toward beach"), to `angle` (radians) off the reef's line by `ramp` m further
 * on. Fixed by the reef, every wave wrapping alike as it breaks (wave.ts: the set's lines out the back come in straight,
 * or their bent ends swung in across the ridden wave). Its cross-sections stretch as it turns (crestBendSlope),
 * so across the crest the face keeps its full shape rather than being sheared thin. It turns from 60 m short of the
 * ride's end, 40 m further up the point than it first did (the user: "the bowl section bending is the fun part of the
 * wave ... shift it all back 40m up the point so that the user gets to enjoy the bending teahupoo barrel moreso than it
 * gets bendy and then its wave over"), so the barrel itself bends through the last of the ride (break-profile.ts
 * TEAHUPOO_END_HEIGHT builds the bowl there; the judges' tower stands in it, reef-judging-towers.ts). The final super air
 * flies through it holding its offset from the lip in the wave's own metres (surf-aerial.ts lipOffsetZ). */
export const CREST_BEND:Readonly<Partial<Record<string,{from:number;ramp:number;angle:number}>>>={teahupoo:{from:-60,ramp:80,angle:1.13}};
/** Metres toward land the crest stands `along` m past the ride's end (CREST_BEND): its angle eases in, so the crest
 * curves rather than kinks. */
export function crestBendOffset(b:{from:number;ramp:number;angle:number},along:number){
 const a=Math.max(0,along-b.from),q=Math.min(1,a/b.ramp);
 return Math.tan(b.angle)*(b.ramp*(q*q*q-q*q*q*q/2)+Math.max(0,a-b.ramp));
}
/** The bending crest's slope (metres toward land per metre along) `along` m past the ride's end: crestBendOffset's. */
export function crestBendSlope(b:{from:number;ramp:number;angle:number},along:number){
 const q=Math.max(0,Math.min(1,(along-b.from)/b.ramp));return Math.tan(b.angle)*q*q*(3-2*q);
}
