/**
 * Where the beach cameras stand on a coast with no filming spots of its own (Snapper): at the water's edge, in front
 * of the beachfront buildings, not back among them (user, Oct 2026: "can we relocate the filmer so hes
 * on the shoreline not behind the buildings and then change his lens so it has the same effect as it looks now"; the
 * game's shoreline estimate put the tripod against an apartment block's wall). From that estimate the filmer walks
 * out toward the rider over the real ground to the waterline and a couple of steps into the shallows. Where the estimate
 * is already over the water (Sunset, Teahupoo: the real beach far in behind a lagoon or a wide reef) the spot stays
 * as it was: walking back to that beach put the filmer a kilometre off. The camera keeps its height above the sea, so
 * the view of the wave is the one it was; its zoom lens frames the rider at the same size from the nearer spot (game-camera.ts
 * sizes the lens from the distance).
 */
export const SHORELINE_SPOT={
 /** Ground this low (m above the sea) is the wet edge. */wet:.3,
 /** Steps (m) on from the edge into the shallows, as the Temae filmer stands (real-coast.ts beach): in front of what
  * stands on the sand by the water, a lifeguard hut, the first palms. */shallows:2,
 /** How far (m) out it looks for the edge (no edge that near: the spot stays as it was; the estimate sits 300 m and
  * more back from the water at Waimea, 500 at Duranbah). */reach:650,step:1,
 /** The sea's edge has open water beyond it for this far (m): a creek, a river mouth or a park at sea level behind the
  * beach (Duranbah, by the Tweed) isn't it. */open:30,
 /** The camera's height (m above the sea), as before; at least a standing eye above the ground. */height:5,eye:1.7,
 /** Where the estimate lies over water (Duranbah: the Tweed behind the beach), the beach is looked for in from the rider
  * instead, at most this far (m), on ground dry for `solid` m on (a bar or a rock awash isn't the beach). Breaks whose
  * real beach is far behind a lagoon or reef (Sunset, Teahupoo) find none this near and keep their spot. */
 fromRider:200,solid:10,
 /** Where there is no beach straight in from the rider (a river mouth), the nearest one along the coast, out to this
  * far (m) either side, in steps of `across` (m): looked for once, then held while the rider rides past. */
 aside:180,across:12,
};
// (Where between two steps the ground passes the wet height: the edge found to the centimetre, so the spot slides
// smoothly as the rider moves rather than jumping a step at a time, which the filmer takes for a new spot: a cut.)
const cross=(a:number,b:number)=>a===b?0:Math.min(1,Math.max(0,(a-SHORELINE_SPOT.wet)/(a-b)));
/** The spot's z and camera height along the line from `fromZ` (the shoreline estimate) toward `towardZ` (the rider),
 * `ground(z)` the land's height there (undefined: no real ground known, and nothing changes). */
export function shorelineSpot(ground:(z:number)=>number|undefined,fromZ:number,towardZ:number):{z:number;y:number}|undefined{
 const S=SHORELINE_SPOT,sea=Math.sign(towardZ-fromZ)||-1,start=ground(fromZ);
 if(start===undefined||!Number.isFinite(start))return undefined;
 if(start<=S.wet)return inFromRider(ground,towardZ,-sea);
 // Out toward the rider to the water's edge.
 let edge:number|undefined,last=start;
 const openBeyond=(s:number)=>{for(let k=5;k<=S.open;k+=5){const g=ground(fromZ+sea*(s+k));if(g!==undefined&&g>S.wet)return false;}return true;};
 for(let s=S.step;s<=Math.min(S.reach,Math.abs(towardZ-fromZ));s+=S.step){const g=ground(fromZ+sea*s);if(g===undefined)return undefined;
  if(g<=S.wet&&openBeyond(s)){edge=fromZ+sea*(s-S.step+S.step*cross(last,g));break;}last=g;}
 if(edge===undefined)return undefined;
 const z=edge+sea*S.shallows,g=Math.max(0,ground(z)??0);
 return {z,y:Math.max(S.height,g+S.eye)};
}
/** From the rider in (`landward`: +1 or -1 in z) to the first dry ground that stays dry for SHORELINE_SPOT.solid m,
 * within SHORELINE_SPOT.fromRider: the spot a couple of steps out from its edge, as shorelineSpot's. */
export function inFromRider(ground:(z:number)=>number|undefined,riderZ:number,landward:number):{z:number;y:number}|undefined{
 const S=SHORELINE_SPOT;let last=ground(riderZ);
 if(last===undefined||!Number.isFinite(last)||last>S.wet)return undefined;
 for(let s=S.step;s<=S.fromRider;s+=S.step){const z=riderZ+landward*s,g=ground(z);if(g===undefined)return undefined;
  if(g>S.wet){
   let dry=true;for(let k=2;k<=S.solid&&dry;k+=2){const h=ground(z+landward*k);dry=h!==undefined&&h>S.wet;}
   if(dry){const edge=z-landward*S.step*(1-cross(last,g)),spot=edge-landward*S.shallows;return {z:spot,y:Math.max(S.height,Math.max(0,ground(spot)??0)+S.eye)};}
  }
  last=g;
 }
 return undefined;
}
/** No beach straight in from the rider (a river mouth): the nearest one along the coast, `ground(x, z)` the land's
 * height, either side of `x` out to SHORELINE_SPOT.aside, the nearer first. */
export function nearestShoreSpot(ground:(x:number,z:number)=>number|undefined,x:number,riderZ:number,landward:number):{x:number;z:number;y:number}|undefined{
 const S=SHORELINE_SPOT;
 for(let d=0;d<=S.aside;d+=S.across)for(const side of d?[-1,1]:[1]){
  const at=x+side*d,spot=inFromRider(z=>ground(at,z),riderZ,landward);
  if(spot)return {x:at,...spot};
 }
 return undefined;
}
/** The beach filmer on these stands (beach-film.ts's rule, for a coast with no filming spots of its own: Snapper,
 * Duranbah): it stays put while it can see the rider, then cuts to a new stand down the beach, the first in sight from
 * `ahead` back to `nearest` m down the line of the rider every `step`, once the rider is `past` m past it down the line
 * or the land is in the way; with none in sight it keeps to a spot and looks again `retry` s on. (User, Oct 2026: at the
 * end of a Duranbah ride the filmer, still where the ride began, filmed 300 m down the shore through the training wall
 * and Point Danger's rocks: "couldn't see myself". A short ride keeps the one stand, as before.) */
export const FILMER_STAND={ahead:90,step:22,nearest:24,past:250,retry:1,
 /** Nor once the wave has come in to within this many metres of the stand (Pipeline, Oct 26 2026: its beach runs in to
  * meet the line, so the wave reaches the sand along it as the ride goes on; a filmer it had passed filmed its back,
  * the rider through the water): it moves on down the beach, to a stand the wave hasn't reached. */
 reached:25};
/** Whether the wave's crest, `crestZ` at the stand's x, has come in to within FILMER_STAND.reached m of the stand at
 * `standZ`, the swell travelling `landward` (+1 or -1 in z). */
export const waveReachedStand=(standZ:number,crestZ:number,landward:number)=>(crestZ-standZ)*landward>-FILMER_STAND.reached;
export function landClear(ground:(x:number,z:number)=>number|undefined,from:readonly number[],to:readonly number[],samples=24){
 for(let i=1;i<samples;i++){
  const t=i/samples,g=ground(from[0]+(to[0]-from[0])*t,from[2]+(to[2]-from[2])*t);
  if(g!==undefined&&g>from[1]+(to[1]-from[1])*t-.5)return false;
 }
 return true;
}
/** Whether the filmer keeps the stand at `stand` ([x, y, z]) for the rider at `rider`, `sees` whether it's in sight. */
export function keepsStand(stand:readonly number[],rider:readonly number[],sees:(from:readonly number[],to:readonly number[])=>boolean){
 return rider[0]-stand[0]<FILMER_STAND.past&&sees(stand,rider);
}
