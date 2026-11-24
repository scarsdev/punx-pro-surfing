import type {CineLens} from './cine-lens';

/** The wave pool's long lens (the user, Nov 5 2026: "can we also add a very strong DOF blur and grain to the wave pool
 * stage as the trees and building are very close and pixelated - this might help hide the shortcomings in our games
 * tree models etc"). The ranch's palms, plantation rows, berm and buildings stand 30-80 m off the rider, near enough to
 * read as low-poly; through this lens they melt into a heavy long-lens blur while the rider, his board and the wave
 * round him stay sharp, and a film grain sits over the whole frame. At every camera, focused on the rider as drawn.
 * - Focus: the rider's distance along the view, never nearer than `minFocus` m (POV's eye is on him: the wave ahead
 *   and the board under him stay sharp).
 * - Sharp to `band` m behind him (or `bandShare` of his distance, if more). Beyond, the blur grows as a lens's does,
 *   with 1 - from/depth, times `gain`: full a little short of twice that far, the land well inside it.
 * - Nearer than the rider stays sharp (a gather can't spill a blurred foreground over him).
 * - The widest blur, the disc's radius: `radius` of the frame's height (a 300 mm at f/2.8 throws ~2.5% on a rider
 *   40 m off; it was .035, ~4%, till the user found it "a tad too much", Nov 5: "ok can we reduce intensity of blur etc
 *   its tad too much", so a third less, the grain with it). Gathered at a quarter of the resolution from `taps` samples, as scattered: each counts where its own blur
 *   reaches, and never wider than the blur where it lands, so nearer land stays less blurred and no far blur spreads
 *   over it. Brightness is weighed down (`clamp`, and one over its luminance) so a glint on the water doesn't flash
 *   a disc of the samples' pattern.
 * - Grain: `grain` over the whole frame (the filmed views' own is on their background only, cine-lens.ts).
 * Eased in and out over `ease` s. */
export const POOL_LENS={minFocus:14,band:5,bandShare:.2,gain:2.2,radius:.024,taps:48,clamp:8,grain:.08,ease:.4};

/** Metres along the view where the blur begins behind a rider `focus` m off. */
export function poolBlurFrom(focus:number){
 const f=Math.max(POOL_LENS.minFocus,Number.isFinite(focus)?focus:0);
 return f+Math.max(POOL_LENS.band,f*POOL_LENS.bandShare);
}
/** How blurred (0 sharp, 1 the widest) a point `depth` m along the view is, the blur beginning at `from` m. */
export function poolBlurAmount(depth:number,from:number){
 return depth>from?Math.min(1,(1-from/depth)*POOL_LENS.gain):0;
}
/** Ease `lens` toward the wave pool's (in place, no allocation): `on` at the wave pool, `focus` the rider's distance
 * along this view; `grain`, `dof`: the player's Film Grain and Depth Of Field, where the game has those switches. */
export function advancePoolLens(lens:CineLens,on:boolean,focus:number,dt:number,grain=true,dof=true){
 const k=dt>0&&Number.isFinite(dt)?1-Math.exp(-Math.min(dt,.1)/POOL_LENS.ease):0;
 lens.dof+=((on&&dof?1:0)-lens.dof)*k;lens.grainAll+=((on&&grain?POOL_LENS.grain:0)-lens.grainAll)*k;
 if(lens.dof<1e-4)lens.dof=0;if(lens.grainAll<1e-4)lens.grainAll=0;
 lens.dofFrom=poolBlurFrom(focus);
 return lens;
}
/** The wave pool's lens at once, for a frame drawn outside the game's own (a replay): `focus` as advancePoolLens. */
export function holdPoolLens(lens:CineLens,focus:number,grain=true,dof=true){
 lens.dof=dof?1:0;lens.grainAll=grain?POOL_LENS.grain:0;lens.dofFrom=poolBlurFrom(focus);
 return lens;
}

/** The filmed views' own grain (CineLens.grain, on their background) under the wave pool's lens: no heavier than the
 * pool's grain, eased with it, so the grain is one even weight over the whole frame at every camera (left at the
 * filmed views' .1, their sky stayed as grainy after the user's "tad too much" as before). Elsewhere, grainAll 0: as is. */
export function poolFilmedGrain(lens:CineLens){
 const t=POOL_LENS.grain>0?Math.min(1,lens.grainAll/POOL_LENS.grain):0;
 return lens.grain+(Math.min(lens.grain,POOL_LENS.grain)-lens.grain)*t;
}

/** GLSL for the composite (clearwater-glare.ts): poolBlur, how blurred a depth is; poolDofAt, linear scene colour `c`
 * at uv, `depth` m off, through the lens (cineDof its strength, 0 off). tDof: the gathered blur (premultiplied by how
 * sure it is), dofTexel its texel. */
export const POOL_LENS_GLSL=`uniform float cineDof,cineDofFrom,dofRadius;uniform vec2 dofTexel;uniform sampler2D tDof,tDofSource;
float poolBlur(float depth){return depth>cineDofFrom?min(1.,(1.-cineDofFrom/depth)*${POOL_LENS.gain.toFixed(3)}):0.;}
vec3 poolDofAt(vec3 c,vec2 uv,float depth){
 if(cineDof<=0.)return c;
 float amount=poolBlur(depth);
 if(amount<=0.)return c;
 // Four bilinear taps a little apart: the quarter-resolution blur upsampled smoothly, filling between its samples.
 vec2 o=dofTexel*.75;
 vec4 b=(texture2D(tDof,uv+o)+texture2D(tDof,uv-o)+texture2D(tDof,uv+vec2(o.x,-o.y))+texture2D(tDof,uv-vec2(o.x,-o.y)))*.25;
 if(b.a<=1e-4)return c;
 return mix(c,b.rgb/b.a,cineDof*smoothstep(0.,.15,amount)*min(1.,b.a*4.));
}
`;
/** The first quarter-resolution pass's main(): each texel the background of its 4x4 scene pixels, premultiplied by
 * their mean blur (alpha), the sharp ones left out of its colour. Needs tScene, texel, viewDepth (clearwater-glare). */
export const POOL_DOF_PREFILTER=`void main(){vec3 sum=vec3(0.);float weight=0.,blur=0.;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++){
  vec2 uv=vUv+(vec2(float(x),float(y))-1.5)*texel;
  float a=poolBlur(viewDepth(texture2D(tDepth,uv).r));
  vec3 c=min(texture2D(tScene,uv).rgb,vec3(${POOL_LENS.clamp.toFixed(1)}));
  float w=a/(1.+dot(c,vec3(.2126,.7152,.0722)));
  sum+=c*w;weight+=w;blur+=a;
 }
 blur/=16.;
 gl_FragColor=vec4(weight>0.?sum/weight*blur:vec3(0.),blur);
}`;
/** The second: the disc gathered (golden-angle spiral, no pattern), as scattered. */
export const POOL_DOF_GATHER=`void main(){
 vec4 centre=texture2D(tDofSource,vUv);vec3 sum=centre.rgb;float weight=centre.a;
 for(int i=0;i<${POOL_LENS.taps};i++){
  float fi=float(i)+.5,r=sqrt(fi/${POOL_LENS.taps}.),a=fi*2.39996323;
  vec4 s=texture2D(tDofSource,vUv+vec2(cos(a),sin(a))*r*dofRadius*dofTexel);
  // (A tap counts where its own blur reaches here, and no further than the blur here: nearer land keeps its smaller
  // blur, and a far blur doesn't spread over it.)
  float cover=clamp((min(s.a,centre.a)-r)*dofRadius+1.,0.,1.);
  sum+=s.rgb*cover;weight+=s.a*cover;
 }
 float sure=min(1.,weight);
 gl_FragColor=vec4(weight>1e-4?sum/weight*sure:vec3(0.),sure);
}`;
