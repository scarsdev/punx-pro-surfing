/**
 * The wave pool's floor shape, so the bottom appears to make the wave peel, as a real pool's does: deep
 * under the unbroken shoulder, shoaling up through the line the pocket runs along, a shallow shelf under
 * the whitewater, rising to the banks at both edges. Pool-local metres: x along the pool, z across it; the
 * pocket runs at z = -WAVE_POOL_BREAK_Z * hand (wave-pool-stage.ts aligns the pool with the pocket's track
 * for the pool's wave settings), the whitewater on the far side of it from the centre.
 */
export const WAVE_POOL_BREAK_Z=11;
/** The pool (as its map plate has it: 746 x 145 m, corners rounded 9 m). */
export const WAVE_POOL_HALF_LENGTH=373,WAVE_POOL_HALF_WIDTH=72.5,WAVE_POOL_CORNER=9;
export const WAVE_POOL_DEEP=3.4,WAVE_POOL_SHELF=1;
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Floor depth (m, positive) at pool-local z for the pool's handedness. */
export function wavePoolDepth(z:number,hand:number){
 // Metres from the break line toward the shoulder.
 const q=-Math.sign(hand||1)*z+WAVE_POOL_BREAK_Z;
 // A ramp about 16 m wide, the pocket a third of the way up it, so the line it breaks along reads from the deck.
 let depth=WAVE_POOL_SHELF+(WAVE_POOL_DEEP-WAVE_POOL_SHELF)*smooth(-6,10,q);
 depth-=.2*smooth(-20,-45,q);
 return depth+(1.2-depth)*smooth(WAVE_POOL_HALF_WIDTH-12,WAVE_POOL_HALF_WIDTH,Math.abs(z));
}
/** The same in GLSL: needs reefShape (its z is the pool's handedness) declared. */
export const wavePoolDepthGLSL=`
float wavePoolDepth(vec2 pool){
 float q=-(reefShape.z<0.?-1.:1.)*pool.y+${WAVE_POOL_BREAK_Z}.;
 float depth=${WAVE_POOL_SHELF}.+${WAVE_POOL_DEEP-WAVE_POOL_SHELF}*smoothstep(-6.,10.,q);
 depth-=.2*smoothstep(-20.,-45.,q);
 return mix(depth,1.2,smoothstep(${WAVE_POOL_HALF_WIDTH-12},${WAVE_POOL_HALF_WIDTH},abs(pool.y)));
}
/** How far (m) a pool-local point is outside the pool's rounded rectangle (negative inside): water beyond it is discarded. */
float wavePoolOutside(vec2 pool){
 vec2 q=abs(pool)-vec2(${WAVE_POOL_HALF_LENGTH-WAVE_POOL_CORNER}.,${WAVE_POOL_HALF_WIDTH-WAVE_POOL_CORNER});
 return length(max(q,0.))+min(max(q.x,q.y),0.)-${WAVE_POOL_CORNER}.;
}
`;
