import * as T from 'three';

/**
 * The props in the water heard where they are (user, Oct 2026: "lets add them see how they fit"): the filming drone's
 * buzz, the safety ski's engine, a jet ski hurdle's engine, the kayakers' paddles, the dinghy's outboard and the boats idling in
 * the channel. One loop per kind, on
 * the action mixer (surf-action-audio.ts: its unlock, mute, effects volume and tab suspension), each from its audio
 * library slot (audio-allocations.ts), its level from the camera's distance to the nearest one of its kind and the
 * safety ski's pitch from how fast it's going.
 */
export const PROP_LOOPS={
 drone:{event:'sfx:drone-loop',clip:'/audio/props/drone-buzz.wav',gain:.2,near:7,far:70},
 ski:{event:'sfx:safety-ski-loop',clip:'/audio/jetski-motor.mp3',gain:.24,near:9,far:130},
 jetski:{event:'sfx:jetski-loop',clip:'/audio/jetski-motor.mp3',gain:.3,near:7,far:110},
 // The other hurdles (user, Oct 2026: "add kayak paddle and dinghy outboard sounds too"): the kayakers' strokes full within
 // 12 m and over the drone's buzz ("kayak paddles are too quiet, turn them up"), the outboard's putter heard further off.
 kayak:{event:'sfx:kayak-loop',clip:'/audio/props/kayak-paddle.wav',gain:.7,near:12,far:80},
 dinghy:{event:'sfx:dinghy-loop',clip:'/audio/props/dinghy-outboard.wav',gain:.26,near:8,far:100},
 boat:{event:'sfx:boat-loop',clip:'/audio/props/boat-idle.wav',gain:.26,near:25,far:420},
 // The wildlife's calls (user, Oct 2026: "add whale and dolphin calls too"): heard underwater as well as up. The dolphins
 // chatter like TV dolphins, no sonar clicks.
 dolphins:{event:'sfx:dolphin-calls',clip:'/audio/wildlife/dolphin-calls.wav',gain:.3,near:10,far:110},
 whale:{event:'sfx:whale-song',clip:'/audio/wildlife/whale-song.wav',gain:.34,near:30,far:260},
 orca:{event:'sfx:orca-calls',clip:'/audio/wildlife/orca-calls.wav',gain:.3,near:20,far:200},
} as const;
/** The kinds heard wherever they are, seen or not (a whale under the water before it breaches). */
const UNSEEN:ReadonlySet<PropLoop>=new Set(['dolphins','whale','orca']);
export type PropLoop=keyof typeof PROP_LOOPS;
const KINDS=Object.keys(PROP_LOOPS) as PropLoop[];
/** The safety ski's pitch: idling out the back, up to `top` as it races in for a rider who's down (m/s at `fast`). */
export const SKI_PITCH={idle:.82,top:1.22,fast:12};
/** A loop's level at distance `d` (m): full within `near`, falling off as near/d past it, faded out by `far`. */
export function propLevel(d:number,near:number,far:number){
 if(!(d<far))return 0;
 return Math.min(1,near/Math.max(d,near))*Math.min(1,(far-d)/(far*.25));
}
/** The voices out on the water (the lifeguard yelling, the bikini girl calling out: surf-action-audio.ts), as loud as the
 * surfer is near whoever calls (the user, Oct 24 2026: "make sure the voices for the lifeguard and the bikini girls are
 * louder and quieter depending on surfers distance to them"; the lifeguard "seemed very loud and i couldnt see him"):
 * full within `near` m, as near/d past it (a shout from his ski out the back faint, not silent), gone by `far`. Full
 * out to 12 m since they ride along with him (the user, Nov 14 2026: "make it so the user hears the lifeguard more"; it
 * was 7: the girl chasing him a dozen metres up the line and over the lip fell to a third). */
export const VOICE_HEARD={near:12,far:120} as const;
/** A voice's level `d` m from the surfer (0-1). */
export const voiceLevel=(d:number)=>propLevel(d,VOICE_HEARD.near,VOICE_HEARD.far);
export interface PropMixer {
 startLoop(key:string,url:string,gain:number,eventId?:string,rate?:number):boolean;
 setLoop(key:string,gain:number,rate?:number):void;
 stopLoop(key:string,fade?:number):void;
}
/** What the props are this frame: reused by the caller, so a frame allocates nothing. */
export interface PropAudioView {
 dt:number;
 /** A ride is on and the game isn't paused: otherwise every loop fades out. */active:boolean;
 /** The camera (world space). */listener:T.Vector3;
 drone?:T.Object3D;ski?:T.Object3D;jetskis:readonly T.Object3D[];kayaks:readonly T.Object3D[];dinghies:readonly T.Object3D[];boats:readonly T.Object3D[];
 /** The wildlife that can be heard now (wildlife-view.ts audible). */dolphins:readonly T.Object3D[];whales:readonly T.Object3D[];orcas:readonly T.Object3D[];
}
const shown=(o:T.Object3D)=>{for(let p:T.Object3D|null=o;p;p=p.parent)if(!p.visible)return false;return true;};
export function createPropAudio(mixer:PropMixer){
 const at=new T.Vector3(),skiLast=new T.Vector3();
 const on:Record<PropLoop,boolean>={drone:false,ski:false,jetski:false,kayak:false,dinghy:false,boat:false,dolphins:false,whale:false,orca:false};
 let skiSpeed=0,skiPlaced=false;
 function nearest(objects:readonly (T.Object3D|undefined)[],listener:T.Vector3,unseen=false){
  let best=Infinity;
  for(const o of objects){if(!o||!unseen&&!shown(o))continue;o.getWorldPosition(at);best=Math.min(best,at.distanceTo(listener));}
  return best;
 }
 function set(kind:PropLoop,level:number,rate=1){
  const key=`prop:${kind}`,loop=PROP_LOOPS[kind];
  if(level>.002){
   if(!on[kind]){on[kind]=true;mixer.startLoop(key,loop.clip,loop.gain*level,loop.event,rate);}
   else mixer.setLoop(key,loop.gain*level,rate);
  }else if(on[kind]){on[kind]=false;mixer.stopLoop(key,.6);}
 }
 const one:(T.Object3D|undefined)[]=[undefined];
 /** A wildlife call: its level from the nearest of those that can be heard, seen or not. */
 const call=(kind:'dolphins'|'whale'|'orca',list:readonly T.Object3D[],listener:T.Vector3)=>set(kind,propLevel(nearest(list,listener,UNSEEN.has(kind)),PROP_LOOPS[kind].near,PROP_LOOPS[kind].far));
 return {
  update(v:PropAudioView){
   if(!v.active){for(const kind of KINDS)set(kind,0);skiPlaced=false;return;}
   one[0]=v.drone;set('drone',propLevel(nearest(one,v.listener),PROP_LOOPS.drone.near,PROP_LOOPS.drone.far));
   // The safety ski revs up as it moves (its speed from where it was last frame, eased).
   one[0]=v.ski;const skiDistance=nearest(one,v.listener);
   if(v.ski&&shown(v.ski)&&v.dt>0){v.ski.getWorldPosition(at);if(skiPlaced)skiSpeed+=(Math.min(30,at.distanceTo(skiLast)/v.dt)-skiSpeed)*Math.min(1,v.dt*2);skiLast.copy(at);skiPlaced=true;}
   const revs=Math.min(1,skiSpeed/SKI_PITCH.fast);
   set('ski',propLevel(skiDistance,PROP_LOOPS.ski.near,PROP_LOOPS.ski.far)*(.7+.3*revs),SKI_PITCH.idle+(SKI_PITCH.top-SKI_PITCH.idle)*revs);
   set('jetski',propLevel(nearest(v.jetskis,v.listener),PROP_LOOPS.jetski.near,PROP_LOOPS.jetski.far),1.08);
   set('kayak',propLevel(nearest(v.kayaks,v.listener),PROP_LOOPS.kayak.near,PROP_LOOPS.kayak.far));
   set('dinghy',propLevel(nearest(v.dinghies,v.listener),PROP_LOOPS.dinghy.near,PROP_LOOPS.dinghy.far));
   set('boat',propLevel(nearest(v.boats,v.listener),PROP_LOOPS.boat.near,PROP_LOOPS.boat.far));
   call('dolphins',v.dolphins,v.listener);call('whale',v.whales,v.listener);call('orca',v.orcas,v.listener);
  },
  /** Every loop off now (a new break, leaving the stage). */
  stop(){for(const kind of KINDS)set(kind,0);skiPlaced=false;skiSpeed=0;},
 };
}
export type PropAudio=ReturnType<typeof createPropAudio>;
