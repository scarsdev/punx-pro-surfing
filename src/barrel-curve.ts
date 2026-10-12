/** The barrel as one continuous curve (`?barrel=curve`). It's an option alongside STAB's own cross-section, which
 * stays the default.
 *
 * The user (12 Oct 2026, after riding a KSPS-shaped wave): STAB's lip "projects from the face at almost right angles
 * to the wave face", while in nature, and in Kelly Slater's Pro Surfer, "it throws in one continuous curve". In
 * wave.ts sampleWaveAt the face (u 1/7-2/7) climbs nearly vertical to the crown, and the roof (u 2/7-3/7) leaves the
 * crown nearly level as a separate arc. The two meet over a short, tight bend, so the eye reads a wall and a ceiling.
 * KSPS draws each cross-section as one spline through its control points (BreakwaterOPUS/research/ksps-re/
 * WAVE-MODEL.md §2), so the face sweeps on into the lip.
 *
 * Here the inside of the tube is one logarithmic spiral round a centre inside it, in the cross-section's own (z
 * shoreward, y up) metres. It runs from the tube's floor up the wall, over the crest and down to STAB's lip tip, so
 * its curvature changes smoothly the whole way. Its centre height is solved so it does three things at once: touches
 * the floor at sea level under the centre, reaches STAB's crown height, and ends on STAB's tip. From the trough to that
 * bottom point the floor runs level. The wall then rises round off the floor, steep low down: a hollow face (user, 12 Oct
 * 2026, from inside the tube: "the lower face isn't curved and hollow but flattened").
 *
 * In the wave it shapes the face, the roof, the lip's nose and its outer side (u 1/7-5/7), easing back to STAB's just
 * before the crest line. The lip's outer side is the spiral pushed out by the lip's thickness and capped at STAB's crest
 * height, so the front-on silhouette stays STAB's. It eases in as the lip pitches (curl) and stays out of a crumbling
 * crest. */
export const BARREL_CURVE={
 /** The curl's centre: this share of the lip's reach shoreward of the crown line. Further out carries the crest forward
  * of the shoulder's, a bulge from in front (user, 12 Oct 2026); .1 keeps it within ~0.6 m. */
 centreReach:.1,
 /** The range the centre's height is solved in, as shares of the wave's height. */
 centreRange:[.2,.8] as const,
 /** Pitch (wave.ts curl) the curve needs to come in at all: an unpitched crest keeps STAB's face. (Where along the
  * shore it takes over is `handOver`.) */
 fadeIn:[0,.3] as const,
 /** Where along the shore the curve takes over from STAB's own shape, in lengths of the lip's build: -1 is where the lip
  * starts to pitch out on the shoulder, 0 the curl, positive inside the tube. The curve's wall stands 2-3 m further back
  * than STAB's low down; handed over with the pitch alone, that all happened in the few metres of the mouth and the wall
  * jutted out there: "a huge lump at the barrel exit region" (user, 12 Oct 2026). Spread from the shoulder into the tube,
  * the tube deepens gradually as you go in. */
 handOver:[-.8,.5] as const,
 /** Metres either side along the shore over which a down-the-line section's lead is averaged for the hand-over
  * (wave.ts easedBreakDistance): a section breaking within a couple of metres of the open shoulder otherwise brings
  * the curve in as a step. */
 handOverEase:6,
 /** How fully the curve replaces STAB's cross-section, from the trough over the face, the roof and the lip's nose to its
  * outer side, and the stretch (u) over which it eases back to STAB's just before the crest line. The lip's outer side
  * follows the same curve, pushed out by the lip's thickness, so the roof can't poke through it. It is capped at STAB's
  * crest height, so from in front the wave keeps STAB's silhouette with no hump (user, 12 Oct 2026). The crest line and
  * the back stay STAB's. (At 80%, with STAB's roof and outer lip kept, the curve's roof rose up to 0.6 m through STAB's
  * outer lip and STAB's corner still showed: "top of wave face to barrel curve is still looking pretty right-angled".) */
 strength:1,outerFade:[.66,5/7] as const,
 /** How square the floor-to-wall corner of the tube is: 1 is a level floor turning up into a round wall, 0 a straight
  * ramp from the trough to the face. The user found 1 "a tad too square like a floor and a wall" and asked for 20% less
  * (12 Oct 2026). Below 1, the corner is drawn that share of the way toward the straight line, easing back to the
  * spiral before the face. */
 square:.8,
 /** How far round the spiral the tip may sit, past the crown (radians): a lip curled further is held there. */
 tipSweep:[.15,Math.PI*1.1] as const,
 /** Points sampled along the trough-to-crown stretch to space it evenly (u follows the length along the curve, so the
  * floor and the spiral meet without the mesh bunching on one side of the join: a ridge in the shading). */
 spacing:32,
};
let enabled=(()=>{try{return typeof location!=='undefined'&&new URLSearchParams(location.search).get('barrel')==='curve';}catch{return false;}})();
export const barrelCurveEnabled=()=>enabled;
/** Tests and tools. */
export function setBarrelCurve(on:boolean){enabled=on;}
type P=[number,number];
export interface BarrelCurve {
 cz:number;cy:number;
 /** The spiral: r(φ) = cy·e^(k(-π/2-φ)), from the bottom (φ = -π/2, at sea level) past the crown (-3π/2) to the tip. */
 k:number;phiP:number;
 /** The level floor from the trough to the spiral's bottom. */
 trough:P;bottom:P;
 /** Where the face (φ = -π) sits in STAB's u. */
 uF:number;
 /** Trough to crown, spaced evenly: the raw position (0-1: floor up to `s1`, then the spiral) at evenly spaced shares
  * of its length. */
 s1:number;even:Float32Array;
 th:number;h:number;reach:number;
 /** How fully the curve has taken over from STAB's shape (0-1). */
 weight:number;
}
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const BOTTOM=-.5*Math.PI,CROWN=-1.5*Math.PI;
/** How much of the curve the wave takes at u (0-1), for a column whose curve has come in by `weight`. */
export function barrelCurveShare(weight:number,u:number){
 if(u<1/7||u>5/7)return 0;
 const [a,b]=BARREL_CURVE.outerFade,t=Math.max(0,Math.min(1,(u-a)/(b-a)));
 return weight*BARREL_CURVE.strength*(1-t*t*(3-2*t));
}
/** The tip's angle round a centre, unwrapped to lie past the crown (decreasing along the curve), within tipSweep. */
function tipAngle(tip:P,cz:number,cy:number){
 let phi=Math.atan2(tip[1]-cy,tip[0]-cz);while(phi>CROWN)phi-=2*Math.PI;while(phi<CROWN-2*Math.PI)phi+=2*Math.PI;
 return Math.max(CROWN-BARREL_CURVE.tipSweep[1],Math.min(CROWN-BARREL_CURVE.tipSweep[0],phi));
}
/** One column's curve from STAB's landmarks: the trough, the lip tip, the crown height `h`, the lip's thickness `th`,
 * how far the lip reaches shoreward of the crown, its pitch, and where the column sits along the shore in lengths of the
 * lip's build (BARREL_CURVE.handOver; by default read off the pitch) (wave.ts waveColumn). Undefined while STAB's shape
 * holds (no pitch, the shoulder, or a crumbling crest). */
export function barrelCurveFor(trough:P,tip:P,h:number,th:number,reach:number,curl:number,crumble=0,along=curl-1):BarrelCurve|undefined{
 const weight=smooth(BARREL_CURVE.fadeIn[0],BARREL_CURVE.fadeIn[1],curl)*smooth(BARREL_CURVE.handOver[0],BARREL_CURVE.handOver[1],along)*(1-crumble);
 if(weight<=0||h<=.1)return undefined;
 // (The centre moves out with the lip as it pitches, gently at first (pitch squared): the pitch builds smoothly along the
 // shore, so the crest eases shoreward with it instead of sliding along the shoulder and folding the face.)
 const cz=BARREL_CURVE.centreReach*Math.max(0,reach)*curl*curl;
 // The centre's height: the spiral touches sea level at the bottom (r = cy there), reaches the crown height (r = h - cy
 // half a turn on, so e^(kπ) = (h - cy)/cy) and ends on the tip. Solved by bisection on cy; where the tip's miss doesn't
 // change sign across the range, the end that misses least holds.
 const miss=(cy:number)=>{const k=Math.log((h-cy)/cy)/Math.PI,phi=tipAngle(tip,cz,cy);return cy*Math.exp(k*(BOTTOM-phi))-Math.hypot(tip[0]-cz,tip[1]-cy);};
 let lo=BARREL_CURVE.centreRange[0]*h,hi=BARREL_CURVE.centreRange[1]*h,mlo=miss(lo);const mhi=miss(hi);
 if(mlo*mhi>0){const end=Math.abs(mlo)<Math.abs(mhi)?lo:hi;lo=end;hi=end;}
 for(let i=0;i<40&&hi-lo>1e-5;i++){const m=(lo+hi)/2,mm=miss(m);if(mm*mlo>0){lo=m;mlo=mm;}else hi=m;}
 const cy=(lo+hi)/2,k=Math.log((h-cy)/cy)/Math.PI,phiP=tipAngle(tip,cz,cy);
 const bottom:P=[Math.min(trough[0],cz),trough[1]];
 const b:BarrelCurve={cz,cy,k,phiP,trough:[trough[0],trough[1]],bottom,uF:0,s1:0,even:new Float32Array(0),th,h,reach,weight};
 // (Trough to crown spaced evenly along its length: sample it, then invert the running length.)
 const n=BARREL_CURVE.spacing,len=new Float32Array(n+1),floorLen=trough[0]-bottom[0];
 const spiralLen=Math.PI*h/2;
 b.s1=floorLen/Math.max(1e-6,floorLen+spiralLen);
 let prev=lowerPoint(b,0);
 for(let i=1;i<=n;i++){const q=lowerPoint(b,i/n);len[i]=len[i-1]+Math.hypot(q[0]-prev[0],q[1]-prev[1]);prev=q;}
 const total=len[n]||1,even=new Float32Array(n+1);
 for(let i=0,j=0;i<=n;i++){const target=i/n*total;while(j<n-1&&len[j+1]<target)j++;even[i]=(j+Math.max(0,Math.min(1,(target-len[j])/Math.max(1e-9,len[j+1]-len[j]))))/n;}
 b.even=even;
 // (The face, a quarter turn up the spiral from the bottom, in u.)
 b.uF=1/7+(1/7)*(len[Math.round((b.s1+(1-b.s1)/2)*n)]/total);
 return b;
}
/** The curl's radius at angle φ on the spiral. */
export function barrelCurveRadius(b:BarrelCurve,phi:number){return b.cy*Math.exp(b.k*(BOTTOM-phi));}
const spiral=(b:BarrelCurve,phi:number,out=0):P=>{const r=barrelCurveRadius(b,phi)+out;return [b.cz+r*Math.cos(phi),b.cy+r*Math.sin(phi)];};
/** Trough to crown at raw position s (0-1): the level floor, then the spiral from the bottom up the wall to the crown. */
function lowerPoint(b:BarrelCurve,s:number):P{
 if(s<=b.s1){const t=b.s1>0?s/b.s1:1;return softenCorner(b,s,[b.trough[0]+(b.bottom[0]-b.trough[0])*t,b.trough[1]]);}
 // (A growing spiral bottoms out just past straight down, a few centimetres under the floor: held at sea level there.)
 const phi=BOTTOM+(s-b.s1)/Math.max(1e-9,1-b.s1)*(CROWN-BOTTOM),p=spiral(b,phi);
 if(phi>-Math.PI&&p[1]<b.trough[1])p[1]=b.trough[1];
 return softenCorner(b,s,p);
}
/** Below full squareness the floor-to-face corner is drawn part way toward the straight line from the trough to the face:
 * none at the trough (the floor stays level there), fully through the corner, easing back to the spiral before the
 * face. The face above, the roof and the lip are untouched (user: "just the floor to wave face curve"). */
function softenCorner(b:BarrelCurve,s:number,p:P):P{
 const pull=1-BARREL_CURVE.square,face=b.s1+(1-b.s1)/2;
 if(pull<=0||s>=face)return p;
 // (Only the corner: none at the trough, so the floor there stays level; fully through the corner; none at the face.)
 const t=s/face,st=(a:number,c:number)=>{const x=Math.max(0,Math.min(1,(t-a)/(c-a)));return x*x*(3-2*x);},w=pull*st(0,.35)*(1-st(.6,1));
 if(w<=0)return p;
 const f=spiral(b,-Math.PI),line:P=[b.trough[0]+(f[0]-b.trough[0])*t,b.trough[1]+(f[1]-b.trough[1])*t];
 return [p[0]+(line[0]-p[0])*w,p[1]+(line[1]-p[1])*w];
}
const bez=(a:P,c1:P,c2:P,d:P,t:number):P=>{const m=1-t,w0=m*m*m,w1=3*m*m*t,w2=3*m*t*t,w3=t*t*t;return [w0*a[0]+w1*c1[0]+w2*c2[0]+w3*d[0],w0*a[1]+w1*c1[1]+w2*c2[1]+w3*d[1]];};
/** The curve at STAB's u (1/7 trough, 2/7 crown, 3/7 inner tip, 4/7 outer tip, 5/7 outer crown): [z, y]. */
export function barrelCurvePoint(b:BarrelCurve,u:number):P{
 if(u<=2/7){
  // (Evenly spaced along its length: from the share of the trough-to-crown stretch to the raw position on it.)
  const n=b.even.length-1,f=Math.max(0,Math.min(1,(u-1/7)*7))*n,i=Math.min(n-1,Math.floor(f));
  return lowerPoint(b,b.even[i]+(b.even[i+1]-b.even[i])*(f-i));
 }
 if(u<=3/7)return spiral(b,CROWN+(u-2/7)*7*(b.phiP-CROWN));
 const c=Math.cos(b.phiP),s=Math.sin(b.phiP);
 // (The lip's outer side, and its nose, never rise above STAB's crest height: no hump from in front.)
 const top=b.h+b.th;
 if(u<=4/7){
  // The lip's nose: round from the inner tip out to the outer, carrying on along the curl's direction there.
  const n=b.th*.6,a=spiral(b,b.phiP),q=spiral(b,b.phiP,b.th);
  const p=bez(a,[a[0]+s*n,a[1]-c*n],[q[0]+s*n,q[1]-c*n],q,(u-3/7)*7);p[1]=Math.min(p[1],top);return p;
 }
 const p=spiral(b,b.phiP+(Math.min(5/7,u)-4/7)*7*(CROWN-b.phiP),b.th);p[1]=Math.min(p[1],top);return p;
}
/** Where the back of the wave starts from (the outer crown, u 5/7) on the curve. */
export const barrelCurveOuterCrown=(b:BarrelCurve):P=>[b.cz,b.h+b.th];
