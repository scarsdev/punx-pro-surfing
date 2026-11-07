import {breakPeelTime,closeoutStartX} from './break-profile';
import {peelPosition,resolveSessionWaveSettings,waveLineSections,type WaveSettings} from './wave';
import type {LineSectionKind} from './line-sections';

/**
 * The section warning (user, Oct 2026: "as a user of the game i have no idea that the section is incoming ... maybe
 * the camera should auto-rotate a little to let the user know theres something different approaching"; then, at
 * Temae on the Beach filmer, "i dont think the camera moved to alert me of the closeout section"). Whatever is
 * coming down the line that the rider must read: this wave's closeout (break-profile.ts closeoutSections) or a
 * section breaking ahead of the curl off the seabed's shoals (line-sections.ts: a backdoor to drive under, a fast
 * section to float or boost). As it comes the camera turns to show it and keeps it in view with the rider all the
 * way in (the user, Oct 2026: "cameras arent turning towards closeout section smartly yet": they turned, held a
 * second, then eased most of the way back while it was still coming), handing the view back over the last
 * `release` s before the rider gets there, so they play it in the usual frame:
 * - the automatic camera swings round behind the rider to look down the line at it (or, at a closeout standing up
 *   behind a rider who ran on past it, ahead of them looking back over their shoulder);
 * - the chase cameras (follows, drones, Down the line) aim between the rider and it and open the lens, or back off,
 *   until both share the frame (game-camera.ts); the follows swing round behind the rider too;
 * - the beach cameras, on a tripod, pan toward it and zoom out until rider and section share the frame.
 * Its sound plays as it starts (audio slots sfx:closeout-incoming and sfx:section-incoming).
 */
export const SECTION_CUE={
 /** Seconds ahead that the camera starts to turn: before a closeout shuts the wave down on the rider, and before
  * the rider reaches a section (not before it stands up: `pitch` s before it pitches. At 2 s a rider near the
  * curl was already on it: a section pitches only ~10 m ahead of the curl, and the turn came too late to see). */
 closeoutLead:5,sectionLead:5,pitch:5,
 /** Seconds to swing round; to hand the view back before the rider gets there; and to let go if it goes (a wipeout,
  * the wave over). */
 turn:1,release:1.1,fade:.6,
 /** The rider's speed down the line (m/s) a section's arrival is judged at, at the least (stalling or turning). */
 slowest:4,
 /** The point looked at: a closeout this far (m) ahead of the rider at least (behind them, half as far), at this
  * share up the face (the lip). */
 reach:12,u:4/7,
 /** Automatic camera: its orbit swings toward this yaw (rad; more negative is further round behind the rider,
  * looking down the line), rises this much (m), aims this share of the way to the section and keeps this share of
  * the way to it in frame (more pulls the camera far back and the rider gets small). */
 yaw:-1.15,lift:1.2,aim:.1,fit:.15,
 /** Follow cameras: their offset swings this far round behind the rider (rad). Chase cameras: they aim this share of
  * the way from the rider to it and fit both inside this share of the frame, opening the lens up to `chaseLens`
  * degrees, then backing off. */
 swing:.75,chaseAim:.45,chaseFrame:.82,chaseLens:68,
 /** The drones favour the rider (user, Oct 2026: "make the drone favour the rider more ... get closer in to the
  * surfer": backing off to fit the section left them tiny): they aim only this share of the way to it, open the lens
  * to `lens` at most and never back off, and lean in this share closer. */
 drone:{aim:.16,lens:60,closer:.3},
 /** Beach cameras: they aim this share of the way to the section and open the lens to fit it and the rider
  * inside this share of the frame. */
 pan:.5,frame:.8,
} as const;
export type SectionCueKind='closeout'|LineSectionKind;
/** Something coming down the line: an id for it, what it is, the wave x to look at, and the seconds until the rider
 * gets there (a closeout: until it shuts the wave down on them); `showing` once it is breaking, or about to. */
export interface SectionAhead {id:string;kind:SectionCueKind;x:number;due:number;showing:boolean}
const ease=(t:number)=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};
/** Seconds until this wave's closeout shuts it down on a rider at wave x `riderX` (the peel, at peel time
 * `peelTime`, runs into it, or on through it to the rider): Infinity if it has none. */
export function closeoutSeconds(peelTime:number,settings:WaveSettings,riderX=-Infinity){
 const s=resolveSessionWaveSettings(settings);
 if(!s.profile||s.secret)return Infinity;
 const x=closeoutStartX(s.profile);
 return Number.isFinite(x)?breakPeelTime(s.profile,Math.max(x,riderX),s.speed)-peelTime:Infinity;
}
/** What is coming down the line for a rider at wave x `riderX` travelling `speedAlong` m/s down it, at peel time
 * `peelTime`: this wave's closeout and its sections still ahead. */
export function sectionsAhead(peelTime:number,settings:WaveSettings,riderX:number,speedAlong:number):SectionAhead[]{
 const out:SectionAhead[]=[],s=resolveSessionWaveSettings(settings);
 // (The wave pool's wave has no break, so no closeout: only its fixed sections, wave-pool-sections.ts.)
 if(!(s.profile||s.pool)||s.secret)return out;
 const c=SECTION_CUE,cx=s.profile?closeoutStartX(s.profile):NaN;
 if(Number.isFinite(cx)){
  // Ahead: where it stands up, down the line. Behind: where it stands up, then its front racing at the rider.
  const x=cx>riderX?Math.max(cx,riderX+c.reach):Math.min(Math.max(cx,peelPosition(peelTime,settings)),riderX-c.reach/2);
  out.push({id:'closeout',kind:'closeout',x,due:closeoutSeconds(peelTime,settings,riderX),showing:true});
 }
 for(const sec of waveLineSections(settings)){
  if(sec.peak<riderX-2)continue;
  out.push({id:`${sec.kind}@${sec.peak.toFixed(1)}`,kind:sec.kind,x:sec.peak,due:(sec.peak-riderX)/Math.max(c.slowest,speedAlong),showing:sec.onset-peelTime<=c.pitch});
 }
 return out;
}
/** The camera's turn toward what is coming, one thing at a time: started as it comes within its lead (and is
 * showing), it swings round and holds on it while it comes, hands the view back over the last `release` s before
 * the rider gets there, and lets go then. */
export function createSectionCue(){
 let active:{id:string;kind:SectionCueKind;start:number;x:number;due:number;fading?:number;from?:number}|undefined,weight=0;
 const done=new Set<string>();
 const shape=(age:number,due:number)=>{const c=SECTION_CUE;return ease(age/c.turn)*ease(due/c.release);};
 return {
  /** 0-1: how far the camera is turned toward it now. */
  get weight(){return weight;},
  /** The wave x it looks at, and what it is (while turned). */
  get x(){return active?.x??NaN;},get kind(){return active?.kind;},
  reset(){active=undefined;done.clear();weight=0;},
  /** One step at game time `time` (s): returns what has just started to come (for its sound), if anything. */
  step(time:number,ahead:readonly SectionAhead[]):SectionCueKind|undefined{
   const c=SECTION_CUE;
   const now=active&&ahead.find(a=>a.id===active!.id);
   if(active){
    if(now){active.x=now.x;active.due=now.due;}
    // Gone (the wave over, or the rider past it), or there: let go.
    if(active.fading===undefined&&(!now||now.due<=0)){active.fading=time;active.from=weight;}
    if(active.fading!==undefined){
     weight=(active.from??0)*(1-ease((time-active.fading)/c.fade));
     if(time-active.fading>=c.fade){done.add(active.id);active=undefined;weight=0;}
     return undefined;
    }
    weight=shape(time-active.start,active.due);return undefined;
   }
   let pick:SectionAhead|undefined;
   for(const a of ahead)if(!done.has(a.id)&&a.showing&&a.due>0&&a.due<=(a.kind==='closeout'?c.closeoutLead:c.sectionLead)&&(!pick||a.due<pick.due))pick=a;
   if(!pick){weight=0;return undefined;}
   active={id:pick.id,kind:pick.kind,start:time,x:pick.x,due:pick.due};weight=0;
   return pick.kind;
  },
 };
}
