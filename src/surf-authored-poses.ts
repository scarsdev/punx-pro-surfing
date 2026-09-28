// Hand offsets in chest-local metres: shoulder axis, chest-forward, torso-up.
// Authored trim / loaded toe-side / heel-side carve silhouettes, not mocap.
const trim=[[-.20,.14,-.38],[.18,.26,-.27]];
const bottom=[[-.29,.08,-.34],[.24,.37,-.20]];
const carve=[[-.25,.29,-.25],[.30,.16,-.16]];
export function authoredHands(lean:number){
 const amount=Math.min(1,Math.abs(lean)/.8),w=amount*amount*(3-2*amount),target=lean>=0?bottom:carve;
 return trim.map((hand,i)=>hand.map((v,j)=>v+(target[i][j]-v)*w));
}
