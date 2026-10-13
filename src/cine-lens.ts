/** Cinematic lens effects for the filmed views (the player, Oct 13: "add anamorphic flares and vignette to the
 * jetski and filmer views"): the three jetskis and the two beach filmers (from the beach, a filmer on the sand;
 * the beach filmer's zoom), not the follow cameras the game is played from.
 * - Anamorphic flares: the frame's brightest highlights (sun glints off the water, spray in the sun: the glare
 *   pass's extract, clearwater-glare.ts) smeared into long horizontal streaks, tinted the blue of an anamorphic
 *   lens: `flare` their strength, reaching `reach` of the frame's width either side, `tint` their colour.
 * - Vignette: the frame darkening toward its corners, by `vignette` at the very corner, starting `inner` of the
 *   way out from the centre.
 * Eased in and out over `ease` s as the view changes. */
export const CINE_LENS={views:['jetski','shoulder-jetski','set-jetski','beach-filmer','beach-follow'] as readonly string[],
 flare:.55,reach:.38,tint:[.25,.55,1.3] as const,vignette:.6,inner:.3,ease:.4};
export interface CineLens {flare:number;vignette:number}
export const createCineLens=():CineLens=>({flare:0,vignette:0});
/** Whether a view is filmed through the cinematic lens. */
export const filmedView=(view:string|undefined)=>!!view&&CINE_LENS.views.includes(view);
/** Ease the lens toward this view's (in place, no allocation). `on`: a filmed view with a ride on. */
export function advanceCineLens(lens:CineLens,on:boolean,dt:number){
 const k=dt>0&&Number.isFinite(dt)?1-Math.exp(-Math.min(dt,.1)/CINE_LENS.ease):0;
 lens.flare+=((on?CINE_LENS.flare:0)-lens.flare)*k;lens.vignette+=((on?CINE_LENS.vignette:0)-lens.vignette)*k;
 if(lens.flare<1e-4)lens.flare=0;if(lens.vignette<1e-4)lens.vignette=0;
 return lens;
}
/** GLSL: the flares and vignette over linear scene colour `c` at vUv (tBright: the glare pass's quarter-size
 * extract of the brightest light; aspect: the frame's width over its height). */
export const CINE_LENS_GLSL=`uniform float cineFlare,cineVignette,cineAspect;
vec3 cineLens(vec3 c,vec2 uv,sampler2D bright){
 if(cineFlare>0.){
  vec3 streak=vec3(0.);float weight=0.;
  for(int i=-16;i<=16;i++){
   // (A long faint tail rather than a hard bar: the streak fades from the source out.)
   float f=float(i)/16.,w=exp(-abs(f)*2.2);
   streak+=texture2D(bright,vec2(uv.x+f*${CINE_LENS.reach.toFixed(3)},uv.y)).rgb*w;weight+=w;
  }
  // Blue, as an anamorphic lens draws it, whatever the light's colour.
  float energy=dot(streak/weight,vec3(.2126,.7152,.0722));
  c+=energy*vec3(${CINE_LENS.tint.map(v=>v.toFixed(3)).join(',')})*cineFlare*1.6;
 }
 if(cineVignette>0.){
  float r=length((uv-.5)*vec2(cineAspect,1.))/length(vec2(cineAspect,1.)*.5);
  c*=1.-cineVignette*smoothstep(${CINE_LENS.inner.toFixed(3)},1.,r);
 }
 return c;
}
`;
