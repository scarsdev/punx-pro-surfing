/** Cinematic lens effects for the filmed views (the player, Oct 13: "add anamorphic flares and vignette to the
 * jetski and filmer views"; then "flares look fake remove please and lets see how some film grain looks"): the
 * three jetskis and the two beach filmers (from the beach, a filmer on the sand; the beach filmer's zoom), not the
 * follow cameras the game is played from.
 * - Vignette: the frame darkening toward its corners, by `vignette` at the very corner, starting `inner` of the
 *   way out from the centre.
 * - Film grain: fine noise over the finished picture, new every frame, `size` screen points across (the page's own
 *   pixels, whatever the render resolution: at 1.5x on a 2x screen, render-pixel grain was smoothed away), `grain`
 *   its strength in the mid-tones (as film shows it), `shadows` and `highlights` of that in the blacks and the
 *   whites (the player, Oct 14: "turn up the film grain ... until its noticeable": 6%, 45% and 30% didn't show,
 *   14%, 65% and 60% was "too much"; "go middle of the road"). On the background only (the player, Oct 14:
 *   "adding to the foreground isnt needed"; there it softens distant scenery, Temae's Papeete across the channel,
 *   that read sharp and glitchy): none on the rider, his wave and the water between him and the camera; fading in
 *   from `behind` m beyond the rider (or `behindShare` of his distance from the camera, if more) over `ramp` m (or
 *   `rampShare`), the sky and the far coast in full.
 * Eased in and out over `ease` s as the view changes. */
export const CINE_LENS={views:['jetski','shoulder-jetski','set-jetski','beach-filmer','beach-follow'] as readonly string[],
 vignette:.6,inner:.3,grain:.1,size:1.6,shadows:.55,highlights:.45,behind:30,behindShare:.2,ramp:60,rampShare:.4,ease:.4};
/** `focus`: the rider's distance from the camera along its view (m), where the background begins behind him. */
export interface CineLens {vignette:number;grain:number;focus:number}
export const createCineLens=():CineLens=>({vignette:0,grain:0,focus:0});
/** How much of the grain a point at view depth `depth` (m) gets: 0 up to the background behind the rider, 1 well beyond. */
export function cineGrainShare(depth:number,focus:number){
 const L=CINE_LENS,from=focus+Math.max(L.behind,focus*L.behindShare),span=Math.max(L.ramp,focus*L.rampShare),t=Math.min(1,Math.max(0,(depth-from)/span));
 return t*t*(3-2*t);
}
/** Whether a view is filmed through the cinematic lens. */
export const filmedView=(view:string|undefined)=>!!view&&CINE_LENS.views.includes(view);
/** Ease the lens toward this view's (in place, no allocation). `on`: a filmed view with a ride on. */
export function advanceCineLens(lens:CineLens,on:boolean,dt:number){
 const k=dt>0&&Number.isFinite(dt)?1-Math.exp(-Math.min(dt,.1)/CINE_LENS.ease):0;
 lens.vignette+=((on?CINE_LENS.vignette:0)-lens.vignette)*k;lens.grain+=((on?CINE_LENS.grain:0)-lens.grain)*k;
 if(lens.vignette<1e-4)lens.vignette=0;if(lens.grain<1e-4)lens.grain=0;
 return lens;
}
/** GLSL: cineLens darkens linear scene colour `c` at vUv toward the corners (aspect: the frame's width over its
 * height); cineGrainAt adds the grain to the finished, display-ready colour at a fragment `depth` m from the camera
 * (cineFrame: a new seed every frame; cinePixel: render pixels per screen point; cineFocus: CineLens.focus). */
export const CINE_LENS_GLSL=`uniform float cineVignette,cineGrain,cineAspect,cineFrame,cinePixel,cineFocus;
vec3 cineLens(vec3 c,vec2 uv){
 if(cineVignette>0.){
  float r=length((uv-.5)*vec2(cineAspect,1.))/length(vec2(cineAspect,1.)*.5);
  c*=1.-cineVignette*smoothstep(${CINE_LENS.inner.toFixed(3)},1.,r);
 }
 return c;
}
float cineHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 cineGrainAt(vec3 c,vec2 fragCoord,float depth){
 // The background only (cineGrainShare).
 float from=cineFocus+max(${CINE_LENS.behind.toFixed(1)},cineFocus*${CINE_LENS.behindShare.toFixed(3)});
 float share=smoothstep(from,from+max(${CINE_LENS.ramp.toFixed(1)},cineFocus*${CINE_LENS.rampShare.toFixed(3)}),depth);
 if(cineGrain<=0.||share<=0.)return c;
 // Two octaves: the grain, and a softer clump of it, so it reads as emulsion rather than per-pixel static.
 vec2 p=floor(fragCoord/(${CINE_LENS.size.toFixed(2)}*cinePixel))+vec2(cineFrame*37.,cineFrame*91.);
 float n=(cineHash(p)-.5)*.75+(cineHash(floor(p*.5)+71.)-.5)*.5;
 float l=dot(c,vec3(.2126,.7152,.0722));
 float tone=mix(${CINE_LENS.shadows.toFixed(2)},1.,smoothstep(0.,.35,l))*mix(1.,${CINE_LENS.highlights.toFixed(2)},smoothstep(.6,1.,l));
 return clamp(c+n*cineGrain*tone*share,0.,1.);
}
`;
