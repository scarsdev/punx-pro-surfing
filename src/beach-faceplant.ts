/** The end of a ride carried in to the beach (main.ts closeout carry): where the water gets too shallow for the fins
 * (wave-closeout.ts CLOSEOUT_SHORE_DEPTH) they dig into the sand, the board stops dead and the rider is thrown on
 * over its nose, face first into the sand, and lies there (the user, Oct 27 2026: "make the surfer at pipe actually
 * stop when his fins hit the dry sand and jump face first into the sand. Standing there like a robot looks stupid").
 * His body plays the pop-up clip backwards (PaddleToStand: standing → crouched → hands down → prone). */
/** Within reach of the sand when the ride ends, he rides on in to it at his own pace, angled in, not slowed and
 * turned straight in (the user: "dont slow him down and go straight like a robot let him hi the dry sand at full
 * pace -its an arcade game"): the slowest he rides in (m/s), the furthest off straight in he angles (rad), the
 * seconds he takes to turn to it, and how far off the sand (m, along the wave's travel) the ride may end. */
export const SHORE_RUN={speed:9,angle:.5,turn:.7,reach:60};
/** His heading `age` s into the run in: from `start` toward the beach (`straightIn`), stopping at SHORE_RUN.angle off it. */
export function shoreRunHeading(start:number,straightIn:number,age:number){
 const off=Math.atan2(Math.sin(start-straightIn),Math.cos(start-straightIn)),to=Math.max(-SHORE_RUN.angle,Math.min(SHORE_RUN.angle,off));
 return start+(to-off)*smooth(age/SHORE_RUN.turn);
}
export const FACEPLANT={
 /** Seconds the knees buckle as the board stops under him, and he pitches forward. */
 buckle:.14,
 /** Seconds in the air, diving on over the nose. */
 fly:.48,
 /** Seconds skidding on the sand after he hits it. */
 skid:.3,
 /** Metres on past where he stood: by the end of the buckle, the dive and the skid. */
 lean:.2,reach:1.75,slide:.3,
 /** Peak height (m) of the dive's hop. */
 hop:.3,
 /** The speed (m/s) those distances are for; faster, he flies and skids further, up to `fast` times as far. */
 pace:6,fast:2,
 /** How far (rad) he pitches head down past the clip's own pose mid-dive, and lying there: face in the sand, legs up. */
 dive:.38,slump:.2,
 /** Seconds he lies there before the page wipe takes the screen to the next wave (main.ts; the user: "after the
  * face-plant, end with the page wipe into paddling for the next wave, about 1.5 s after he lands"). */
 wipeAfter:1.5,
 /** Metres he sinks below the clip's prone pose, which lies on a board's deck propped on its arms: onto the sand. */
 sink:.17,
 /** PaddleToStand times: standing, end of the buckle, hands down on the sand, and lying there (elbows bent, chest
  * low). */
 clip:{stand:3.25,buckle:3.08,plant:2.62,lie:2.56},
} as const;
export interface FaceplantPose{
 /** Metres on over the nose from where he stood. */
 forward:number;
 /** Metres above the line from the deck down to the sand (the hop). */
 lift:number;
 /** 0-1: how far he has come down from deck height to the sand. */
 down:number;
 /** Metres sunk below the clip's prone pose, onto the sand. */
 sink:number;
 /** 0-1: his arms thrown out ahead to break the fall (the clip's reach for a board's rails would bury them). */
 brace:number;
 /** Radians pitched head down past the clip's pose. */
 pitch:number;
 /** PaddleToStand clip time. */
 clip:number;
 /** He has hit the sand (main.ts plays sfx:faceplant once, as it turns true). */
 landed:boolean;
}
function clamp01(v:number){return Math.max(0,Math.min(1,v));}
function smooth(v:number){const t=clamp01(v);return t*t*(3-2*t);}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Metres on over the nose he comes to rest, thrown off at `speed` m/s. */
export function faceplantReach(speed:number=FACEPLANT.pace){
 const k=Math.max(1,Math.min(FACEPLANT.fast,speed/FACEPLANT.pace));return (FACEPLANT.reach+FACEPLANT.slide)*k;
}
/** His pose `age` seconds after the fins dug in, thrown off at `speed` m/s. */
export function faceplantPose(age:number,speed:number=FACEPLANT.pace):FaceplantPose{
 const {buckle,fly,skid,dive,slump,sink,clip}=FACEPLANT,t=Math.max(0,Number.isFinite(age)?age:0);
 const fast=Math.max(1,Math.min(FACEPLANT.fast,speed/FACEPLANT.pace)),lean=FACEPLANT.lean*fast,reach=FACEPLANT.reach*fast,slide=FACEPLANT.slide*fast,hop=FACEPLANT.hop*Math.sqrt(fast);
 if(t<buckle){const k=smooth(t/buckle);return {forward:lean*k,lift:0,down:0,sink:0,brace:0,pitch:0,clip:lerp(clip.stand,clip.buckle,k),landed:false};}
 const a=t-buckle;
 if(a<fly){
  // Launched on over the nose: fast off the board, slowing as he comes down (ease out), one low hop.
  const s=a/fly,out=1-(1-s)*(1-s);
  return {forward:lerp(lean,reach,out),lift:4*hop*s*(1-s),down:smooth(s),sink:sink*smooth(s),brace:smooth(s/.7),pitch:dive*Math.sin(Math.PI*s),clip:lerp(clip.buckle,clip.plant,smooth(s)),landed:false};
 }
 const g=a-fly,k=1-Math.exp(-3*g/skid);
 return {forward:reach+slide*k,lift:0,down:1,sink,brace:1,pitch:slump*smooth(g/skid),clip:lerp(clip.plant,clip.lie,clamp01(g/skid)),landed:true};
}
