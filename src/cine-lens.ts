import {REEF_GRADE,REEF_GRADE_GLSL} from './reef-look';
/** Cinematic lens effects for the filmed views (the player, Oct 13: "add anamorphic flares and vignette to the
 * jetski and filmer views"; then "flares look fake remove please and lets see how some film grain looks"): the
 * jetskis (the jetski filmer too) and the two beach filmers (from the beach, a filmer on the sand; the beach filmer's zoom), not the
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
 * - Background softening (the player, Oct 14: "soften the background slightly too"): the same background as the grain
 *   (cineBackgroundShare) slightly blurred, `soften` screen points across; samples from the rider, his wave and the
 *   water in front are left out of it, so nothing of them haloes into the soft background round his silhouette.
 * Eased in and out over `ease` s as the view changes. */
export const CINE_LENS={views:['jetski','shoulder-jetski','set-jetski','jetski-filmer','jetski-angled','trick-cam','drone-angled','beach-filmer','beach-follow','judges-tower','beach-zoom','carpark'] as readonly string[],
 vignette:.6,inner:.3,grain:.1,size:1.6,shadows:.55,highlights:.45,behind:30,behindShare:.2,ramp:60,rampShare:.4,soften:1.3,
 /** Further off the lens blurs more (depth of field): softer by this share from farFrom to farTo m (the user, Oct 14, of
  * Tahiti across the channel: "a tad more blur ... play it off as lens DOF"). */
 softenFar:1.1,farFrom:2500,farTo:12000,ease:.4};
/** `focus`: the rider's distance from the camera along its view (m), where the background begins behind him.
 * The wave pool's long lens (pool-lens.ts) rides along: `dof` its blur (0-1), `dofFrom` where that begins (m along the
 * view), `grainAll` its grain over the whole frame. */
export interface CineLens {vignette:number;grain:number;soften:number;focus:number;dof:number;dofFrom:number;grainAll:number;
 /** V6 · Reef's grade (reef-look.ts REEF_GRADE), 0-1, on every camera. */grade:number}
export const createCineLens=():CineLens=>({vignette:0,grain:0,soften:0,focus:0,dof:0,dofFrom:0,grainAll:0,grade:0});
/** How much of the background treatment (grain, softening) a point at view depth `depth` (m) gets: 0 up to the
 * background behind the rider, 1 well beyond. */
export function cineBackgroundShare(depth:number,focus:number){
 const L=CINE_LENS,from=focus+Math.max(L.behind,focus*L.behindShare),span=Math.max(L.ramp,focus*L.rampShare),t=Math.min(1,Math.max(0,(depth-from)/span));
 return t*t*(3-2*t);
}
/** Whether a view is filmed through the cinematic lens. */
export const filmedView=(view:string|undefined)=>!!view&&CINE_LENS.views.includes(view);
/** The pause menu's Film Grain and Depth Of Field (CAMERA tab), remembered; both on unless switched off (the user,
 * Oct 2026: "lets add on off switch for film grain and DOF effects in setting"). Depth Of Field takes out this lens's
 * background softening and the air lens's blur (air-lens.ts: big airs and the long-lens beach cameras). */
export type LensEffect='grain'|'dof';
export const LENS_EFFECT_STORAGE:Record<LensEffect,string>={grain:'breakwater.filmGrain',dof:'breakwater.depthOfField'};
export function readLensEffect(storage:Pick<Storage,'getItem'>|undefined,effect:LensEffect){
 try{return storage?.getItem(LENS_EFFECT_STORAGE[effect])!=='off';}catch{return true;}
}
export function saveLensEffect(storage:Pick<Storage,'setItem'>|undefined,effect:LensEffect,on:boolean){
 try{storage?.setItem(LENS_EFFECT_STORAGE[effect],on?'on':'off');}catch{}
}
/** Fly Around's own lens (the user, Oct 28 2026: "just for fly around i want ability to have blurred and grainy feel
 * for screengrabs or crystal clear for a different vibe also"), whatever Film Grain and Depth Of Field say:
 * - FILM: this lens in full (vignette, grain, softening) and a long lens's depth of field on the rider, `blur` of the
 *   air lens (as Temae's beach filmer), or the big air's focus pull held under the pause if more.
 * - CLEAR: none of it, nor the rider's trick blur or the air haze.
 * Switched while flying (F or Triangle) or in the pause menu; remembered, CLEAR at first. */
export type FlyLook='clear'|'film';
export const FLY_LOOK={storage:'breakwater.flyAroundLook',blur:.6};
export function readFlyLook(storage:Pick<Storage,'getItem'>|undefined):FlyLook{
 try{return storage?.getItem(FLY_LOOK.storage)==='film'?'film':'clear';}catch{return 'clear';}
}
export function saveFlyLook(storage:Pick<Storage,'setItem'>|undefined,look:FlyLook){
 try{storage?.setItem(FLY_LOOK.storage,look);}catch{}
}
/** Set `lens` to Fly Around's (in place): the held game doesn't ease the view's own. */
export function flyAroundLens(lens:CineLens,look:FlyLook,focus:number){
 const film=look==='film';
 lens.vignette=film?CINE_LENS.vignette:0;lens.grain=film?CINE_LENS.grain:0;lens.soften=film?CINE_LENS.soften:0;lens.focus=focus;
 return lens;
}
/** Ease the lens toward this view's (in place, no allocation). `on`: a filmed view with a ride on; `grain`, `soften`:
 * the player's Film Grain and Depth Of Field. */
export function advanceCineLens(lens:CineLens,on:boolean,dt:number,grain=true,soften=true){
 const k=dt>0&&Number.isFinite(dt)?1-Math.exp(-Math.min(dt,.1)/CINE_LENS.ease):0;
 lens.vignette+=((on?CINE_LENS.vignette:0)-lens.vignette)*k;lens.grain+=((on&&grain?CINE_LENS.grain:0)-lens.grain)*k;
 lens.soften+=((on&&soften?CINE_LENS.soften:0)-lens.soften)*k;
 if(lens.vignette<1e-4)lens.vignette=0;if(lens.grain<1e-4)lens.grain=0;if(lens.soften<1e-4)lens.soften=0;
 return lens;
}
/** Ease V6 · Reef's grade in or out (in place): `on`, the mode chosen and a ride drawn. */
export function advanceReefGrade(lens:CineLens,on:boolean,dt:number){
 const k=dt>0&&Number.isFinite(dt)?1-Math.exp(-Math.min(dt,.1)/REEF_GRADE.ease):0;
 lens.grade+=((on?1:0)-lens.grade)*k;if(lens.grade<1e-4)lens.grade=0;
 return lens;
}
/** GLSL: cineSoftAt softens linear scene colour `c` at vUv, `depth` m from the camera, on the background (needs the
 * glare pass's viewDepth); cineLens darkens it toward the corners (aspect: the frame's width over its height);
 * cineGrainAt adds the grain to the finished, display-ready colour (cineFrame: a new seed every frame; cinePixel:
 * render pixels per screen point; cineFocus: CineLens.focus; cineGrainAll: CineLens.grainAll). */
export const CINE_LENS_GLSL=REEF_GRADE_GLSL+`uniform float cineVignette,cineGrain,cineGrainAll,cineSoften,cineAspect,cineFrame,cinePixel,cineFocus;
// Where the background begins behind the rider (m from the camera), and how much of it a depth is (cineBackgroundShare).
float cineBackgroundFrom(){return cineFocus+max(${CINE_LENS.behind.toFixed(1)},cineFocus*${CINE_LENS.behindShare.toFixed(3)});}
float cineBackground(float depth){float from=cineBackgroundFrom();return smoothstep(from,from+max(${CINE_LENS.ramp.toFixed(1)},cineFocus*${CINE_LENS.rampShare.toFixed(3)}),depth);}
vec3 cineSoftAt(vec3 c,vec2 uv,float depth,sampler2D scene,sampler2D depthMap,vec2 texel){
 float share=cineBackground(depth);
 if(cineSoften<=0.||share<=0.)return c;
 // A small disc of samples (golden angle: no pattern), leaving out any from the foreground: no halo round the rider.
 float from=cineBackgroundFrom();vec3 sum=c;float weight=1.;
 // (Wider far off: the lens's depth of field, CINE_LENS.softenFar.)
 float radius=cineSoften*(1.+${CINE_LENS.softenFar.toFixed(3)}*smoothstep(${CINE_LENS.farFrom.toFixed(1)},${CINE_LENS.farTo.toFixed(1)},depth));
 for(int i=0;i<12;i++){
  float fi=float(i)+.5,a=fi*2.39996323;
  vec2 q=uv+vec2(cos(a),sin(a))*sqrt(fi/12.)*.5*radius*cinePixel*texel;
  float w=step(from,viewDepth(texture2D(depthMap,q).r));
  sum+=texture2D(scene,q).rgb*w;weight+=w;
 }
 return mix(c,sum/weight,share);
}
vec3 cineLens(vec3 c,vec2 uv){
 if(cineVignette>0.){
  float r=length((uv-.5)*vec2(cineAspect,1.))/length(vec2(cineAspect,1.)*.5);
  c*=1.-cineVignette*smoothstep(${CINE_LENS.inner.toFixed(3)},1.,r);
 }
 return c;
}
float cineHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 cineGrainAt(vec3 c,vec2 fragCoord,float depth){
 // The background only (but the whole frame at the wave pool: cineGrainAll, pool-lens.ts).
 float amount=max(cineGrain*cineBackground(depth),cineGrainAll);
 if(amount<=0.)return c;
 // Two octaves: the grain, and a softer clump of it, so it reads as emulsion rather than per-pixel static.
 vec2 p=floor(fragCoord/(${CINE_LENS.size.toFixed(2)}*cinePixel))+vec2(cineFrame*37.,cineFrame*91.);
 float n=(cineHash(p)-.5)*.75+(cineHash(floor(p*.5)+71.)-.5)*.5;
 float l=dot(c,vec3(.2126,.7152,.0722));
 float tone=mix(${CINE_LENS.shadows.toFixed(2)},1.,smoothstep(0.,.35,l))*mix(1.,${CINE_LENS.highlights.toFixed(2)},smoothstep(.6,1.,l));
 return clamp(c+n*amount*tone,0.,1.);
}
`;
