/** Breaks whose crest bends around at the end of the reef (the user, Oct 29 2026, with drone stills of Teahupoʻo: "it
 * bends around"; then "are you sure the shoulders bending out to sea and not toward land"): past the reef's corner the
 * swell runs on into the deep pass faster than over the reef, so the shoulder wraps in toward land, into the channel.
 * From `from` m short of the ride's end it starts to turn shoreward, turning harder and harder (the user: "the outer
 * shoulder needs to be more and more bending toward beach"), to `angle` (radians) off the reef's line by `ramp` m further
 * on. Fixed by the reef, every wave wrapping alike as it breaks (wave.ts: the set's lines out the back come in straight,
 * or their bent ends swung in across the ridden wave). Its cross-sections stretch as it turns (crestBendSlope),
 * so across the crest the face keeps its full shape rather than being sheared thin. It turns through the West Bowl,
 * the last 200 m of the ride (the user, Oct 29 2026: "i really want to extend the bending barrel section much more even
 * if it makes teahupoo not exactly like the real wave ... super bendy super hollow extracurricula activities on the west
 * bowl"; before that "shift it all back 40m up the point so that the user gets to enjoy the bending teahupoo barrel" and
 * "bend quite hard and unsmooth towards the end of the wave"): ~5° 150 m short of its end, ~25° at 100 m, ~55° at 50 m,
 * ~70° by the end, at most 0.6° a metre. Much past 70° its cross-sections, standing along z, skew the barrel along the
 * crest. break-profile.ts TEAHUPOO_END_HEIGHT builds the end bowl in it; the judges' tower stands where it gets going
 * (reef-judging-towers.ts). The final super air flies through it holding its offset from the lip in the wave's own
 * metres (surf-aerial.ts lipOffsetZ). */
export const CREST_BEND:Readonly<Partial<Record<string,{from:number;ramp:number;angle:number;share:number}>>>={teahupoo:{from:-200,ramp:230,angle:1.22,share:2/3}};
/** A break's bend on a ride `length` m long: it starts no further up than `share` of the ride from its end, so a short
 * ride keeps a straight start (one per length, so its offset table is built once). */
const forLength=new Map<string,{from:number;ramp:number;angle:number}>();
export function crestBendFor(id:string,length:number){
 const b=CREST_BEND[id];if(!b)return undefined;
 const key=id+':'+length;let r=forLength.get(key);
 if(!r){r={from:Math.max(b.from,-b.share*length),ramp:b.ramp,angle:b.angle};forLength.set(key,r);}
 return r;
}
/** The crest's heading off the reef's line (radians) `a` m into its turn (CREST_BEND): a smootherstep up to its `angle`,
 * so the turn tightens and eases off again smoothly (the user, of a sharper ramp: "bend quite hard and unsmooth towards
 * the end of the wave"). */
const crestHeading=(b:{ramp:number;angle:number},a:number)=>{const q=Math.max(0,Math.min(1,a/b.ramp));return b.angle*q*q*q*(q*(6*q-15)+10);};
/** Its offsets every STEP m along the turn, and how much further the crest has run than its x by then (both summed by
 * trapezoids), per bend. */
const STEP=.25,tables=new WeakMap<object,{offset:Float64Array;arc:Float64Array}>();
function bendTable(b:{ramp:number;angle:number}){
 let t=tables.get(b);if(t)return t;
 const n=Math.ceil(b.ramp/STEP),offset=new Float64Array(n+1),arc=new Float64Array(n+1);
 for(let i=1;i<=n;i++){const h0=crestHeading(b,(i-1)*STEP),h1=crestHeading(b,i*STEP);
  offset[i]=offset[i-1]+STEP*(Math.tan(h0)+Math.tan(h1))/2;arc[i]=arc[i-1]+STEP*(1/Math.cos(h0)+1/Math.cos(h1)-2)/2;}
 t={offset,arc};tables.set(b,t);return t;
}
/** Metres toward land the crest stands `along` m past the ride's end (CREST_BEND). */
export function crestBendOffset(b:{from:number;ramp:number;angle:number},along:number){
 const a=Math.max(0,along-b.from),t=bendTable(b).offset,n=t.length-1;
 if(a>=n*STEP)return t[n]+Math.tan(b.angle)*(a-n*STEP);
 // (Between samples, a cubic matching the slope at both: no kinks.)
 const i=Math.floor(a/STEP),u=a/STEP-i,s0=Math.tan(crestHeading(b,i*STEP))*STEP,s1=Math.tan(crestHeading(b,(i+1)*STEP))*STEP;
 return (2*u**3-3*u*u+1)*t[i]+(u**3-2*u*u+u)*s0+(-2*u**3+3*u*u)*t[i+1]+(u**3-u*u)*s1;
}
/** Metres further the crest has run along its bend than along x, `along` m past the ride's end (its arc length less
 * its x): the water's surface pattern follows the crest by it (wave-surface-distance.ts). */
export function crestBendArcExcess(b:{from:number;ramp:number;angle:number},along:number){
 const a=Math.max(0,along-b.from),t=bendTable(b).arc,n=t.length-1;
 if(a>=n*STEP)return t[n]+(1/Math.cos(b.angle)-1)*(a-n*STEP);
 const i=Math.floor(a/STEP),u=a/STEP-i;return t[i]+(t[i+1]-t[i])*u;
}
/** The bending crest's slope (metres toward land per metre along) `along` m past the ride's end: crestBendOffset's. */
export function crestBendSlope(b:{from:number;ramp:number;angle:number},along:number){
 return Math.tan(crestHeading(b,along-b.from));
}
