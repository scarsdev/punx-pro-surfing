// Far scattered plants thinned with distance, keeping the ground they cover (after Solstice's thin.rs, MIT,
// github.com/SamG-Coder/solstice, itself after Unreal's area-preserving Nanite foliage). Past `near` metres from the
// surf, each doubling of distance keeps about half the pieces, and every survivor is widened by as much as was taken
// away, so a far hillside is fewer, wider trees covering it as densely, not the same trees thinning out.
// Heights never change, so no skyline moves: a piece is only widened up to `maxAspect` times its height (from there it
// would read as a blob), and so is never thinned past what that width can make up for.
// Which pieces survive depends only on where each stands (a hash of its position), so the choice is the same whatever
// order they come in, and the same every visit.

export const DISTANCE_THINNING={
 /** Off (?thin=0) keeps every piece, to compare. */
 enabled:true,
 /** Metres from the surf within which every piece is kept. */
 near:1500,
 /** The widest a survivor may grow, as a share of its height. */
 maxAspect:1.25,
};

/** A piece's footing and size: crown width across, height up. */
export type ScatteredPiece={x:number;z:number;width:number;height:number};

/** 0-1 from a position, the same on every machine (integer hash of the centimetre grid). */
export function placementHash(x:number,z:number){
 let h=Math.imul(Math.round(x*100)|0,0x27d4eb2d)^Math.imul(Math.round(z*100)|0,0x165667b1);
 h=Math.imul(h^h>>>15,0x85ebca6b);h=Math.imul(h^h>>>13,0xc2b2ae35);h^=h>>>16;
 return (h>>>0)/4294967296;
}

/** The share of pieces kept at `distance` (m), for a piece `width` wide and `height` tall. */
export function keptShare(distance:number,width:number,height:number,o=DISTANCE_THINNING){
 if(!o.enabled||distance<=o.near)return 1;
 const widest=Math.max(width,height*o.maxAspect);
 return Math.min(1,Math.max(o.near/distance,width/widest));
}

/** The pieces kept, each with how much wider it's drawn (1: as it was). */
export function thinScattered<T>(items:readonly T[],piece:(t:T)=>ScatteredPiece,origin:readonly [number,number],o=DISTANCE_THINNING){
 const out:{item:T;widen:number}[]=[];
 for(const item of items){
  const p=piece(item),k=keptShare(Math.hypot(p.x-origin[0],p.z-origin[1]),p.width,p.height,o);
  if(k>=1)out.push({item,widen:1});
  else if(placementHash(p.x,p.z)<k)out.push({item,widen:1/k});
 }
 return out;
}
