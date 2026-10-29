/** Breaks whose crest bends around at the end of the reef (the user, Oct 29 2026, with drone stills of Teahupoʻo: "it
 * bends around"; then "are you sure the shoulders bending out to sea and not toward land"): past the reef's corner the
 * swell runs on into the deep pass faster than over the reef, so the shoulder wraps in toward land, into the channel.
 * From `from` m short of the ride's end it starts to turn shoreward, turning harder and harder (the user: "the outer
 * shoulder needs to be more and more bending toward beach"), to `angle` (radians) off the reef's line by `ramp` m further
 * on. Fixed by the reef, every wave wrapping alike as it breaks (wave.ts: the set's lines out the back come in straight,
 * or their bent ends swung in across the ridden wave). Its cross-sections stretch as it turns (crestBendSlope),
 * so across the crest the face keeps its full shape rather than being sheared thin. It turns from 100 m short of the
 * ride's end, gently at first, over 150 m: ~20° 40 m short, ~50° by the end (it turned over 80 m from 60 m short, "quite
 * hard and unsmooth towards the end of the wave"; from 20 m short before the user asked: "the bowl section bending is the fun part of the
 * wave ... shift it all back 40m up the point so that the user gets to enjoy the bending teahupoo barrel moreso than it
 * gets bendy and then its wave over"), so the barrel itself bends through the last of the ride (break-profile.ts
 * TEAHUPOO_END_HEIGHT builds the bowl there; the judges' tower stands in it, reef-judging-towers.ts). The final super air
 * flies through it holding its offset from the lip in the wave's own metres (surf-aerial.ts lipOffsetZ). */
export const CREST_BEND:Readonly<Partial<Record<string,{from:number;ramp:number;angle:number}>>>={teahupoo:{from:-100,ramp:150,angle:1.13}};
/** The crest's heading off the reef's line (radians) `a` m into its turn (CREST_BEND): a smootherstep up to its `angle`,
 * so the turn tightens and eases off again smoothly (the user, of a sharper ramp: "bend quite hard and unsmooth towards
 * the end of the wave"). */
const crestHeading=(b:{ramp:number;angle:number},a:number)=>{const q=Math.max(0,Math.min(1,a/b.ramp));return b.angle*q*q*q*(q*(6*q-15)+10);};
/** Its offsets every STEP m along the turn (summed by trapezoids of the slope), per bend. */
const STEP=.25,offsets=new WeakMap<object,Float64Array>();
function offsetTable(b:{ramp:number;angle:number}){
 let t=offsets.get(b);if(t)return t;
 const n=Math.ceil(b.ramp/STEP);t=new Float64Array(n+1);
 for(let i=1;i<=n;i++)t[i]=t[i-1]+STEP*(Math.tan(crestHeading(b,(i-1)*STEP))+Math.tan(crestHeading(b,i*STEP)))/2;
 offsets.set(b,t);return t;
}
/** Metres toward land the crest stands `along` m past the ride's end (CREST_BEND). */
export function crestBendOffset(b:{from:number;ramp:number;angle:number},along:number){
 const a=Math.max(0,along-b.from),t=offsetTable(b),n=t.length-1;
 if(a>=n*STEP)return t[n]+Math.tan(b.angle)*(a-n*STEP);
 // (Between samples, a cubic matching the slope at both: no kinks.)
 const i=Math.floor(a/STEP),u=a/STEP-i,s0=Math.tan(crestHeading(b,i*STEP))*STEP,s1=Math.tan(crestHeading(b,(i+1)*STEP))*STEP;
 return (2*u**3-3*u*u+1)*t[i]+(u**3-2*u*u+u)*s0+(-2*u**3+3*u*u)*t[i+1]+(u**3-u*u)*s1;
}
/** The bending crest's slope (metres toward land per metre along) `along` m past the ride's end: crestBendOffset's. */
export function crestBendSlope(b:{from:number;ramp:number;angle:number},along:number){
 return Math.tan(crestHeading(b,along-b.from));
}
