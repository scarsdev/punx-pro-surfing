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
 * Here the face, roof and lip are one curl around a centre inside the tube, in the cross-section's own (z shoreward, y
 * up) metres. It starts at STAB's trough leaving level and seaward. Its radius eases in to the face. From the face it
 * is a logarithmic spiral over the crest to STAB's lip tip, so the curvature changes smoothly the whole way. The spiral
 * is solved to pass through STAB's crown height at the top and STAB's tip, which keeps the landmarks the riding,
 * tube, foam and spray systems use.
 *
 * The outer side of the lip is the same spiral pushed out by the lip's thickness, from the tip back to the crest, where
 * the back of the wave carries on. It eases in as the lip pitches (curl) and stays out of a crumbling crest. */
export const BARREL_CURVE={
 /** The curl's centre: this share of the lip's reach shoreward of the crown line, and at this mix of the wave's height
  * and the tip's height (the middle of the tube). */
 centreReach:.5,centreHeight:.42,centreTip:.3,
 /** Pitch (wave.ts curl) over which the curve takes over from STAB's own shape: an unbroken shoulder keeps STAB's face. */
 fadeIn:[.15,.55] as const,
 /** How far round the spiral the tip may sit, past the crown (radians): a lip curled further is held there. */
 tipSweep:[.15,Math.PI*1.1] as const,
};
let enabled=(()=>{try{return typeof location!=='undefined'&&new URLSearchParams(location.search).get('barrel')==='curve';}catch{return false;}})();
export const barrelCurveEnabled=()=>enabled;
/** Tests and tools. */
export function setBarrelCurve(on:boolean){enabled=on;}
type P=[number,number];
export interface BarrelCurve {
 cz:number;cy:number;
 /** Angles round the centre (radians, decreasing along the curve): the crown (-3π/2) and the tip. */
 phiP:number;
 /** The spiral from the face (φ = -π): r = rM·e^(k(-π-φ)). */
 rM:number;k:number;
 /** Trough to face: a cubic Bézier, every control point at or above sea level, so the tube's floor never dips and
  * needs no clamp. It leaves the trough level and meets the spiral at the face in its direction. */
 b0:P;b1:P;b2:P;b3:P;
 /** Where the face (the Bézier's end) sits in STAB's u. */
 uF:number;
 th:number;h:number;reach:number;
 /** How fully the curve has taken over from STAB's shape (0-1). */
 weight:number;
}
const smooth=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const CROWN=-1.5*Math.PI,FACE=-Math.PI;
/** One column's curve from STAB's landmarks: the trough, the lip tip, the crown height `h`, the lip's thickness `th`,
 * how far the lip reaches shoreward of the crown, and its pitch (wave.ts waveColumn). Undefined while STAB's shape
 * holds (no pitch, or a crumbling crest). */
export function barrelCurveFor(trough:P,tip:P,h:number,th:number,reach:number,curl:number,crumble=0):BarrelCurve|undefined{
 const weight=smooth(BARREL_CURVE.fadeIn[0],BARREL_CURVE.fadeIn[1],curl)*(1-crumble);
 if(weight<=0||h<=.1)return undefined;
 // (The centre moves out with the lip as it pitches, gently at first (pitch squared): the pitch builds smoothly along the
 // shore, so the crest eases shoreward with it instead of sliding along the shoulder and folding the face.)
 const cz=BARREL_CURVE.centreReach*Math.max(0,reach)*curl*curl,cy=Math.min(h*.9,BARREL_CURVE.centreHeight*h+BARREL_CURVE.centreTip*Math.max(0,tip[1]));
 const rC=h-cy;
 // The tip's angle, unwrapped to lie past the crown (clockwise, in this frame decreasing), within tipSweep.
 let phiP=Math.atan2(tip[1]-cy,tip[0]-cz);while(phiP>CROWN)phiP-=2*Math.PI;while(phiP<CROWN-2*Math.PI)phiP+=2*Math.PI;
 phiP=Math.max(CROWN-BARREL_CURVE.tipSweep[1],Math.min(CROWN-BARREL_CURVE.tipSweep[0],phiP));
 const rP=Math.max(.05,Math.hypot(tip[0]-cz,tip[1]-cy));
 // Spiral through the crown height (a quarter turn past the face) and the tip.
 const sweep=FACE-phiP,k=sweep-Math.PI/2>.05?Math.log(rP/rC)/(sweep-Math.PI/2):0;
 const rM=rC*Math.exp(-k*Math.PI/2);
 // The face point and the spiral's direction there (moving on along the curve): (-k·rM, rM), normalised.
 const f:P=[cz-rM,cy],tl=Math.hypot(k*rM,rM),tz=-k*rM/tl,ty=rM/tl;
 const span=Math.hypot(f[0]-trough[0],f[1]-trough[1]);
 const b1:P=[trough[0]-.4*span,trough[1]];
 // (The last handle's length makes the Bézier's end bend equal the spiral's there, 1/(r·√(1+k²)), so the join is smooth
 // in bend as well as direction. A cubic's end bend is (2/3)·|t × (f - b1)| / L². Kept short enough that the handle
 // stays above sea level.)
 const bendF=1/(rM*Math.sqrt(1+k*k)),lever=Math.abs(tz*(f[1]-b1[1])-ty*(f[0]-b1[0]));
 const fit=Math.sqrt(2/3*lever/Math.max(1e-6,bendF));
 const back=Math.max(.1*span,Math.min(.6*span,fit,ty>.05?f[1]/ty*.95:.6*span));
 const b2:P=[f[0]-tz*back,f[1]-ty*back];
 // (The face's place in u: as far through the face band as it is round the curl from the trough to the crown.)
 let phiT=Math.atan2(trough[1]-cy,trough[0]-cz);if(phiT>0)phiT-=2*Math.PI;
 const toFace=Math.max(.2,phiT-FACE),toCrown=toFace+(FACE-CROWN);
 const uF=1/7+(1/7)*Math.max(.4,Math.min(.8,toFace/toCrown));
 return {cz,cy,phiP,rM,k,b0:[trough[0],trough[1]],b1,b2,b3:f,uF,th,h,reach,weight};
}
/** The curl's radius at angle φ on the spiral (the inner surface, from the face on). */
export function barrelCurveRadius(b:BarrelCurve,phi:number){return b.rM*Math.exp(b.k*(FACE-phi));}
const spiral=(b:BarrelCurve,phi:number,out=0):P=>{const r=barrelCurveRadius(b,phi)+out;return [b.cz+r*Math.cos(phi),b.cy+r*Math.sin(phi)];};
const bez=(a:P,c1:P,c2:P,d:P,t:number):P=>{const m=1-t,w0=m*m*m,w1=3*m*m*t,w2=3*m*t*t,w3=t*t*t;return [w0*a[0]+w1*c1[0]+w2*c2[0]+w3*d[0],w0*a[1]+w1*c1[1]+w2*c2[1]+w3*d[1]];};
/** The curve at STAB's u (1/7 trough, 2/7 crown, 3/7 inner tip, 4/7 outer tip, 5/7 outer crown): [z, y]. */
export function barrelCurvePoint(b:BarrelCurve,u:number):P{
 if(u<=b.uF)return bez(b.b0,b.b1,b.b2,b.b3,Math.max(0,(u-1/7)/(b.uF-1/7)));
 if(u<=2/7)return spiral(b,FACE+(u-b.uF)/(2/7-b.uF)*(CROWN-FACE));
 if(u<=3/7)return spiral(b,CROWN+(u-2/7)*7*(b.phiP-CROWN));
 const c=Math.cos(b.phiP),s=Math.sin(b.phiP);
 if(u<=4/7){
  // The lip's nose: round from the inner tip out to the outer, carrying on along the curl's direction there.
  const n=b.th*.6,a=spiral(b,b.phiP),q=spiral(b,b.phiP,b.th);
  return bez(a,[a[0]+s*n,a[1]-c*n],[q[0]+s*n,q[1]-c*n],q,(u-3/7)*7);
 }
 return spiral(b,b.phiP+(Math.min(5/7,u)-4/7)*7*(CROWN-b.phiP),b.th);
}
/** Where the back of the wave starts from (the outer crown, u 5/7) on the curve. */
export const barrelCurveOuterCrown=(b:BarrelCurve):P=>[b.cz,b.h+b.th];
